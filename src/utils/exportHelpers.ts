import { APAR_CHECK_ITEMS, APAR_FLOORS_ORDER, APAR_MONTHS } from '../data/aparSeed';
import { displayInvestigationUnit } from './unitLabels';

import {
  formatHydrantCheckSymbol,
  HYDRANT_CHECK_ITEMS,
  HYDRANT_DEFAULT_DEPARTMENT,
  HYDRANT_DOCUMENT_CODE,
  HYDRANT_FLOORS_ORDER,
} from '../data/hydrantConfig';
import {
  formatHydrantFlow,
  formatHydrantPressure,
  resolveHydrantTestData,
} from '../data/hydrantTestConfig';
import { SUMATO_FLOORS_ORDER } from '../data/sumatoSeed';
import { KOTAK_K3_FLOORS_ORDER, summarizeKotakK3Equipment } from '../data/kotakK3Seed';
import {
  EVACUATION_CATEGORY_META,
  summarizeEvacuationEquipment,
} from '../data/evacuationEquipmentSeed';
import {
  formatApdJumlah,
  formatApdKeterangan,
  summarizeApdInventory,
} from '../data/apdInventorySeed';
import { summarizeFireDrillReports } from '../data/fireDrillConfig';
import {
  FSRA_CATEGORY_MAP,
  computeFsraSummary,
  getFsraRatingLabel,
  type FsraCategoryCode,
  type FsraYearWorkbook,
} from '../data/fsraOfficial2026Data';
import { formatKgId, roundKg } from '../data/domesticWasteSeed';
import {
  FACILITY_TOUR_DOC_CODE,
  FACILITY_TOUR_SECTIONS,
  FACILITY_TOUR_TEMPLATE_ITEMS,
  computeFacilityTourCompliance,
  isFacilityTourAnswerCompliant,
  resolveFacilityTourData,
} from '../data/facilityTourConfig';
import { deriveFindingsFromLegacy } from '../data/facilityRoundAuto';
import {
  TENANT_AUDIT_SECTIONS,
  TENANT_AUDIT_TEMPLATE_ITEMS,
  computeTenantAuditCompliance,
  resolveTenantAuditData,
} from '../data/tenantAuditConfig';
import {
  PCRA_PARAMETER_MAP,
  computeContractorAuditSummary,
  computePcraDailyChecklistSummary,
  computePcraEvaluationSummary,
  computePcraParametersAverage,
  resolvePcraRiskRows,
} from '../data/constructionRenovationConfig';
import {
  LIMBAH_B3_CHECKLIST_TEMPLATE,
  computeLimbahB3ChecklistCompliance,
  evaluateLimbahB3StorageLimit,
  isLimbahB3ChecklistRecord,
  isLimbahB3MonitoringRecord,
  resolveLimbahB3Data,
} from '../data/limbahB3Config';
import {
  computeEnvReportPlatformSummary,
  evaluateEnvReportReminder,
  isEnvReportSimpelRecord,
  isEnvReportSklRecord,
  resolveEnvReportData,
} from '../data/envReportConfig';
import {
  B3_OFFICIAL_KESLING_EXT,
  B3_OFFICIAL_UPDATE_NOTE,
  GHS_PICTOGRAM_META,
  OFFICIAL_B3_UNIT_LIST,
  SPILL_KIT_CARD_DOC_CODE,
  buildInventoryMonitoringRows,
  computeInventoryChecklistSummary,
  computeSpillKitWeeklyCardSummary,
  createSpillKitBoxContents,
} from '../data/inventoryConfig';
import {
  PEST_MONTHLY_TARGET_MAX,
  buildPestMonthlyBreakdown,
  buildPestTypeBreakdown,
  buildPestUnitBreakdown,
  formatPestMonthLabel,
  getPestCaseCount,
  isPestComplaintRecord,
  isPestFindingRecord,
  isPestRcaRecord,
  type PestMonitoringFilter,
} from '../data/pestControlConfig';
import {
  IPAL_PERMIT_MAX_DEBIT_M3,
  buildWaterUnifiedMonitoringRows,
  computeWaterOperationalSummary,
  evaluateCleanWaterRoCompliance,
  evaluateWastewaterCompliance,
  isCleanWaterRoRecord,
  isRoSystemType,
  isWaterLabMeasurementRecord,
  isWastewaterDebitRecord,
  summarizeLabMeasurement,
} from '../data/waterManagementConfig';
import {
  buildWorkEnvPlanComparisons,
  computeWorkEnvErgonomicsSummary,
  computeWorkEnvSummary,
  evaluateErgonomicsRisk,
  evaluateRealizationTimeliness,
  getMonthLabel,
  isWorkEnvErgonomicsRecord,
  isWorkEnvPlanRecord,
  isWorkEnvRealizationRecord,
} from '../data/workEnvironmentConfig';
import {
  HVA_FMS_META,
  HVA_FMS_ORDER,
  type HvaFmsCategoryMeta,
  computeHvaCategoryStats,
  computeHvaEventRiskPct,
  computeHvaOverallSummary,
  getHvaRiskTier,
  type HvaFmsId,
  type HvaYearWorkbook,
} from '../data/hvaOfficial2026Data';
import {
  HSI_MODULES_META,
  HSI_MODULE_ORDER,
  computeHsiSummary,
  type HsiModuleId,
  type HsiRating,
  type HsiYearWorkbook,
} from '../data/hsiOfficial2026Data';
import type {
  AparMonthKey,
  AparSpareEntry,
  AparUnit,
  ChecklistDocumentationPhoto,
  ApdInventoryItem,
  ApdUsageRecord,
  DomesticWasteEntry,
  EvacuationEquipmentCategory,
  EvacuationEquipmentItem,
  EyeWashUnit,
  FireDrillReport,
  HseRecord,
  HydrantUnit,
  IncidentReport,
  KotakK3Unit,
  KotakP3kUnit,
  HydrantBeritaAcaraPayload,
  McfaBeritaAcaraPayload,
  DisasterDrillReportPayload,
  TanggaDaruratPayload,
  WorkPermitFormPayload,
  PascaBencanaFormPayload,
  PcraFrm021Kind,
  PcraFrm021Payload,
  EmergencyCallLiftPayload,
  MkkgAuditPayload,
  SpillKitWeeklyCardData,
  SumatoUnit,
} from '../types/hse';
import { EMBEDDED_K3_LOGO, EMBEDDED_MAYAPADA_LOGO_LIGHT } from './embeddedAssets';
import { buildMcfaFormSections } from './mcfaBeritaAcaraForm';
import { flattenWorkPermitForm, getWorkPermitFormDef } from '../data/workPermitForms';
import { buildWorkPermitFormMarkup } from './workPermitFormExport';
import {
  flattenPascaBencanaForm,
  getPascaBencanaFormDef,
} from '../data/pascaBencanaForms';
import {
  computeEmergencyCallLiftCompliance,
  getEmergencyCallLiftUnit,
} from '../data/emergencyCallLiftConfig';
import {
  buildEmergencyCallLiftMarkup,
  buildPascaBencanaFormMarkup,
} from './pascaBencanaFormExport';
import {
  flattenPcraFrm021Form,
  getPcraFrm021FormDef,
} from '../data/pcraFrm021Forms';
import { buildPcraFrm021FormMarkup } from './pcraFrm021Export';
import {
  DISASTER_DRILL_CONCLUSION_AREAS,
  DISASTER_DRILL_EVALUATION_AREAS,
  DISASTER_DRILL_EVALUATION_VALUES,
  DISASTER_DRILL_REPORT_FORM_CODE,
} from './disasterDrillReportForm';
import {
  TANGGA_DARURAT_FORM_CODE,
  computeTanggaDaruratCompliance,
  getTanggaDaruratUnit,
  tanggaDaruratPayloadFromRecord,
} from '../data/tanggaDaruratConfig';
import { MKKG_DOCUMENTS } from '../data/mkkgAuditDocuments';
import {
  buildHydrantHasilUji,
  buildHydrantParagrafPembuka,
  buildHydrantRekomendasiLainnya,
  buildHydrantRekomendasiTindakLanjut,
  buildHydrantTekananPompa,
  formatTanggalPanjangId,
} from './hydrantBeritaAcaraForm';
import {
  EYE_WASH_CHECKLIST_ITEMS,
  EYE_WASH_DOC_CODE,
  EYE_WASH_NOTES,
  EYE_WASH_WEEKS,
  getEyeWashBarcodeValue,
} from './eyeWashBarcode';
import {
  KOTAK_K3_CHECKLIST_DOC_CODE,
  KOTAK_K3_CHECKLIST_NOTES,
  KOTAK_K3_MONTHS,
  KOTAK_K3_STANDARD_EQUIPMENT_LIST,
  getKotakK3BarcodeValue,
} from './kotakK3Barcode';
import {
  KOTAK_P3K_DOC_SUBTITLE,
  KOTAK_P3K_MONTHS,
  KOTAK_P3K_TATA_CARA,
  KOTAK_P3K_TYPE_A_ITEMS,
  getKotakP3kBarcodeValue,
} from './kotakP3kBarcode';
import { getSpillKitBarcodeValue } from './spillKitBarcode';
import {
  DEFAULT_INSPECTOR_TITLE,
  DEFAULT_KEPALA_UNIT_RUANGAN_TITLE,
  DEFAULT_KOTAK_K3_INSPECTOR_TITLE,
  DEFAULT_UNIT_HEAD_HSE_TITLE,
  signerTitleOrDefault,
} from './signerTitles';
import { generateCsvContent } from './hseAnalytics';
import {
  formatIndonesianDateShort,
  formatVictimStatusLabel,
  resolveWorkAccidentFormData,
} from './workAccidentForm';
import {
  B3_SPILL_DOC_CODE,
  INCIDENT_TYPE_CATALOG,
  collectBloodCheckLabAttachments,
  evaluateBloodFollowUpStatus,
  normalizeBloodCheckRounds,
  resolveB3SpillFormData,
  resolveIncidentType,
  resolveInvestigationPdca,
} from './incidentWorkflow';
import {
  computeWorkAccident2026Stats,
  formatAccidentDayDateId,
  formatAccidentTimeId,
  resolveAccidentSeverityCode,
  resolveWorkerAgeLabel,
  resolveWorkerName,
  resolveWorkerRoleLabel,
} from './workAccidentStats';
import { readWorkAccidentWorkers } from './workAccidentWorkers';
// Pembungkus malas: pustaka docx hanya dimuat saat ekspor Word diminta.
export async function downloadB3SpillWordDocx(
  ...args: Parameters<typeof import('./wordExportHelpers').downloadB3SpillWordDocx>
): Promise<void> {
  const m = await import('./wordExportHelpers');
  return m.downloadB3SpillWordDocx(...args);
}

export async function downloadInvestigationWordDocx(
  ...args: Parameters<typeof import('./wordExportHelpers').downloadInvestigationWordDocx>
): Promise<void> {
  const m = await import('./wordExportHelpers');
  return m.downloadInvestigationWordDocx(...args);
}

export async function downloadWorkAccidentWordDocx(
  ...args: Parameters<typeof import('./wordExportHelpers').downloadWorkAccidentWordDocx>
): Promise<void> {
  const m = await import('./wordExportHelpers');
  return m.downloadWorkAccidentWordDocx(...args);
}

export type ReportTemplateStyle = 'lengkap' | 'ringkas' | 'lampiran';

export interface ReportSignatory {
  heading: string;
  name: string;
  role: string;
  signatureDataUrl?: string;
}

export interface PrintableReportData {
  title: string;
  subtitle: string;
  generatedAt: string;
  preparedBy: string;
  metaLines?: string[];
  summaryMetrics: { label: string; value: string }[];
  headers: string[];
  rows: string[][];
  filenameBase: string;
  signatories?: ReportSignatory[];
  /**
   * Sembunyikan catatan/bagian Pengesahan (kotak "Catatan Pengesahan
   * & Arsip Digital HSE" pada template Verifikasi). Dipakai laporan
   * Ronde Fasilitas: tanda tangannya berada di dalam formulir contoh.
   */
  hidePengesahan?: boolean;
  /** Sembunyikan blok penandatangan laporan (mis. Audit MKKG: blok "Jakarta, ... Fire Safety Manager" dihapus atas permintaan pengguna). Tanda tangan digital pengekspor/verifikator tetap tampil. */
  hideSignatories?: boolean;
  /** Tanda tangan digital pengekspor (dari langkah ekspor). */
  exporterSignature?: import('./exportSignature').ExportSignature | null;
  /** Tanda tangan verifikator (unduh final dari antrean). */
  verifierSignature?: import('./exportSignature').ExportSignature | null;
  /**
   * Data Berita Acara MCFA: bila ada, lembar export dirender persis
   * formulir MHKN/K3/033/2025-00 (kop logo + judul tengah + logo K3,
   * tabel A–D bergaris hitam, kotak pilihan, kode di kiri bawah,
   * kotak penandatangan), bukan kop/tabel generik.
   */
  mcfaBeritaAcara?: McfaBeritaAcaraPayload;
  /**
   * Data Laporan Drill Emergency Bencana: bila ada, lembar export
   * dirender persis formulir MHKN/K3/034/2025-00 (kop logo Mayapada
   * kiri + logo K3 kanan, judul serif tengah, Informasi Latar
   * Belakang, Evaluasi Simulasi berpita area hijau zaitun, SIMPULAN
   * DAN PERENCANAAN AKSI, penandatangan K3L / Kadept FMS-GA /
   * Hospital Director, kode formulir di kiri bawah tiap bagian),
   * bukan kop/tabel generik.
   */
  disasterDrillReport?: DisasterDrillReportPayload;
  /**
   * Data Pemantauan Tangga Darurat: bila ada, lembar export dirender
   * persis formulir MHKN/K3/031/2025-00 (logo Mayapada kiri, kotak
   * judul kanan, Lokasi/Tanggal Inspeksi, tabel 13 butir Penilaian
   * Ya/Tidak + Keterangan, Pelaksana Inspeksi, kode kiri bawah).
   */
  tanggaDarurat?: TanggaDaruratPayload;
  /**
   * Data Audit MKKG dokumen 1–11: bila ada, lembar export dirender
   * sebagai satu dokumen gabungan berurutan 1–11 mengikuti format
   * dokumen acuan pengguna (judul dokumen, bagian, tabel label:nilai,
   * tabel grid, data pendukung; tanpa blok penandatangan).
   */
  mkkgAudit?: MkkgAuditPayload;
  /**
   * Data Berita Acara Uji Fungsi Hydrant Indoor/Gedung: bila ada,
   * lembar export dirender persis dokumen acuan (logo Mayapada kiri
   * atas, judul BERITA ACARA tengah, Perihal/Lampiran, narasi hasil
   * uji dan rekomendasi bernomor, blok penandatangan, halaman
   * DOKUMENTASI foto dua kolom), bukan kop/tabel generik.
   */
  hydrantBeritaAcara?: HydrantBeritaAcaraPayload;
  /**
   * Data formulir izin kerja resmi (Hot Work Permit / Formulir Izin
   * Kerja umum / Working at Height Permit): lembar export dirender
   * mengikuti formulir unggahan pengguna, bukan kop/tabel generik.
   */
  workPermitForm?: WorkPermitFormPayload;
  /** Data lima dokumen pasca bencana: export mengikuti formulir unggahan. */
  pascaBencanaForm?: PascaBencanaFormPayload;
  /** Data formulir FRM/MHG/K3/021-00 PCRA: export mengikuti dokumen unggahan. */
  pcraFrm021Form?: PcraFrm021Payload;
  /** Data ceklis Emergency Call Lift bulanan: export mengikuti ceklis unggahan. */
  emergencyCallLift?: EmergencyCallLiftPayload;
  /** Nomor dokumen otomatis record (ditampilkan pada formulir izin kerja). */
  documentNumber?: string;
  /** Foto dokumentasi checklist: halaman DOKUMENTASI sesudah lembar checklist. */
  documentationPhotos?: (ChecklistDocumentationPhoto & { caption?: string })[];
}

export interface ReportExportOptions {
  customTitle?: string;
  customLogoUrl?: string | null;
  templateStyle?: ReportTemplateStyle;
  totalRowCount?: number;
}

export const REPORT_VERIFICATION_NOTE_TITLE = 'Catatan Pengesahan & Arsip Digital HSE';
export const REPORT_VERIFICATION_NOTE_BODY =
  'Dokumen ini diterbitkan secara resmi melalui Portal Health Safety Environment (HSE) Mayapada Hospital Kuningan (MHKN) dan telah melewati tahapan pencatatan serta verifikasi unit terkait (Human Capital, PPI, QR, dan FMSGA).';

export const DEFAULT_REPORT_SIGNATORIES: ReportSignatory[] = [
  { heading: 'Disusun Oleh,', name: 'Unit HSE', role: 'Mayapada Hospital Kuningan (MHKN)' },
  { heading: 'Diverifikasi Oleh,', name: 'Komite PPI / QR / FMSGA', role: 'Tim Verifikator HSE MHKN' },
  { heading: 'Mengetahui,', name: 'Ketua Komite K3 / Direktur RS', role: 'Mayapada Hospital Kuningan (MHKN)' },
];

export function triggerFileDownload(content: BlobPart, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsvReport(report: PrintableReportData): void {
  const csv = generateCsvContent(report.headers, report.rows);
  triggerFileDownload(csv, `${report.filenameBase}.csv`, 'text/csv;charset=utf-8;');
}

export function downloadJsonReport(payload: unknown, filenameBase: string): void {
  const json = JSON.stringify(payload, null, 2);
  triggerFileDownload(json, `${filenameBase}.json`, 'application/json;charset=utf-8;');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Neutralize potential Excel formula injection on untrusted string cells.
 */
function sanitizeExcelCell(value: string): string {
  const text = String(value ?? '');
  if (/^[\s]*[=+\-@\t\r]/.test(text)) {
    return `'${text}`;
  }
  return text;
}

/**
 * Resolves any logo URL or data URL into a crisp PNG data URL so it embeds reliably
 * across Preview, PDF, Microsoft Word (.doc), and Microsoft Excel (.xlsx).
 */
export async function resolvePngLogoDataUrl(src?: string | null): Promise<string> {
  const candidate = src?.trim() || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  if (candidate.startsWith('data:image/png;base64,')) {
    return candidate;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return EMBEDDED_MAYAPADA_LOGO_LIGHT;
  }

  try {
    let dataSrc = candidate;
    if (!candidate.startsWith('data:')) {
      const resp = await fetch(candidate);
      const blob = await resp.blob();
      dataSrc = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed reading logo blob'));
        reader.onloadend = () =>
          resolve(typeof reader.result === 'string' ? reader.result : EMBEDDED_MAYAPADA_LOGO_LIGHT);
        reader.readAsDataURL(blob);
      });
    }

    if (dataSrc.startsWith('data:image/png;base64,')) {
      return dataSrc;
    }

    return await new Promise<string>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, img.naturalWidth || img.width || 410);
        canvas.height = Math.max(1, img.naturalHeight || img.height || 110);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(EMBEDDED_MAYAPADA_LOGO_LIGHT);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(EMBEDDED_MAYAPADA_LOGO_LIGHT);
      img.src = dataSrc;
    });
  } catch {
    return EMBEDDED_MAYAPADA_LOGO_LIGHT;
  }
}

function splitColumnsEvenly(totalCols: number, count: number): Array<{ start: number; end: number }> {
  const safeCount = Math.max(1, Math.min(count, totalCols));
  const base = Math.floor(totalCols / safeCount);
  const rem = totalCols % safeCount;
  const spans: Array<{ start: number; end: number }> = [];
  let cursor = 1;
  for (let i = 0; i < safeCount; i++) {
    const width = base + (i < rem ? 1 : 0);
    spans.push({ start: cursor, end: cursor + width - 1 });
    cursor += width;
  }
  return spans;
}

function estimateRowHeight(row: string[], colWidths: number[], baseHeight = 20): number {
  let maxLines = 1;
  row.forEach((cell, idx) => {
    const text = String(cell ?? '');
    const width = Math.max(8, (colWidths[idx] ?? 14) - 2);
    const explicitLines = text.split('\n');
    let lines = 0;
    for (const part of explicitLines) {
      lines += Math.max(1, Math.ceil(part.length / width));
    }
    if (lines > maxLines) maxLines = lines;
  });
  return Math.max(baseHeight, maxLines * 14.5 + 8);
}

/**
 * Generates a fully styled Excel (.xlsx) workbook visually matching the ReportExportModal preview:
 * Mayapada Hospital Kuningan (MHKN) kop surat with embedded PNG logo, green accent bar,
 * report title, horizontal meta lines, #F4F8FC summary metric cards, #EEF5FC styled data table,
 * template notes (Ringkas / Verifikasi), and signatory approval block.
 */
export async function downloadExcelReport(
  report: PrintableReportData,
  customTitleOrOptions?: string | ReportExportOptions
): Promise<void> {
  const { default: ExcelJS } = await import('exceljs');
  const options: ReportExportOptions =
    typeof customTitleOrOptions === 'string'
      ? { customTitle: customTitleOrOptions }
      : customTitleOrOptions ?? {};

  const finalTitle = options.customTitle?.trim() || report.title;
  const templateStyle: ReportTemplateStyle = options.templateStyle ?? 'lengkap';
  const totalRowCount = options.totalRowCount ?? report.rows.length;
  const sigs = report.hideSignatories
    ? []
    : report.signatories && report.signatories.length > 0
      ? report.signatories
      : DEFAULT_REPORT_SIGNATORIES;

  const colCount = Math.max(report.headers.length, 6);
  const isWide = colCount > 7;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Portal HSE Mayapada Hospital Kuningan (MHKN)';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Laporan HSE', {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: isWide ? 'landscape' : 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    },
  });

  // Compute readable column widths so no date or header wraps awkwardly
  const colWidths = Array.from({ length: colCount }, (_, colIdx) => {
    const headerLen = String(report.headers[colIdx] ?? '').length;
    const maxCellLen = report.rows.reduce((max, row) => {
      const longestLine = String(row[colIdx] ?? '')
        .split('\n')
        .reduce((m, s) => Math.max(m, s.length), 0);
      return Math.max(max, Math.min(longestLine, 42));
    }, 0);
    const minW = colIdx === 0 ? 15 : 11;
    return Math.max(minW, Math.min(44, Math.max(headerLen + 4, maxCellLen + 3)));
  });

  sheet.columns = colWidths.map((w) => ({ width: w }));

  // 1. Official Kop Surat (Rows 1–3) with embedded PNG Mayapada logo
  const logoColSpan = Math.min(2, Math.max(1, colCount >= 8 ? 3 : 2));
  const textStartCol = Math.min(colCount, logoColSpan + 1);

  sheet.mergeCells(1, 1, 3, logoColSpan);
  sheet.mergeCells(1, textStartCol, 1, colCount);
  sheet.mergeCells(2, textStartCol, 2, colCount);
  sheet.mergeCells(3, textStartCol, 3, colCount);

  sheet.getRow(1).height = 17;
  sheet.getRow(2).height = 14;
  sheet.getRow(3).height = 14;

  const brandCell = sheet.getCell(1, textStartCol);
  brandCell.value = 'MAYAPADA HOSPITAL KUNINGAN (MHKN)';
  brandCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF0054A6' } };
  brandCell.alignment = { vertical: 'bottom', horizontal: 'left', indent: 1 };

  const unitCell = sheet.getCell(2, textStartCol);
  unitCell.value = 'Unit Health Safety Environment (HSE)';
  unitCell.font = { name: 'Calibri', size: 9, color: { argb: 'FF475569' } };
  unitCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  const addrCell = sheet.getCell(3, textStartCol);
  addrCell.value = 'Jl. H.R. Rasuna Said Kav. C-17, Karet Kuningan, Jakarta Selatan';
  addrCell.font = { name: 'Calibri', size: 8.5, color: { argb: 'FF64748B' } };
  addrCell.alignment = { vertical: 'top', horizontal: 'left', indent: 1 };

  // Subtle vertical divider between logo and hospital text + Mayapada blue bottom rule
  for (let r = 1; r <= 3; r++) {
    const leftDividerCell = sheet.getCell(r, textStartCol);
    leftDividerCell.border = {
      ...leftDividerCell.border,
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };
  }
  for (let c = 1; c <= colCount; c++) {
    const bottomCell = sheet.getCell(3, c);
    bottomCell.border = {
      ...bottomCell.border,
      bottom: { style: 'medium', color: { argb: 'FF0054A6' } },
    };
  }

  // Embed Mayapada PNG logo in top-left kop surat (proportional & compact)
  try {
    const pngDataUrl = await resolvePngLogoDataUrl(options.customLogoUrl);
    const base64 = pngDataUrl.replace(/^data:image\/png;base64,/, '');
    if (base64) {
      const imageId = workbook.addImage({ base64, extension: 'png' });
      sheet.addImage(imageId, {
        tl: { col: 0.1, row: 0.1 },
        ext: { width: 132, height: 36 },
        editAs: 'oneCell',
      });
    }
  } catch {
    // Continue cleanly if logo image cannot be embedded in a headless environment
  }

  // 2. Green Mayapada Accent Bar (Row 4)
  let rowIdx = 4;
  sheet.getRow(rowIdx).height = 4.5;
  const accentCols = Math.min(2, colCount);
  sheet.mergeCells(rowIdx, 1, rowIdx, accentCols);
  sheet.getCell(rowIdx, 1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF00A651' },
  };

  // Spacer row
  rowIdx = 5;
  sheet.getRow(rowIdx).height = 7;

  // 3. Report Title & Meta Lines
  rowIdx = 6;
  sheet.mergeCells(rowIdx, 1, rowIdx, colCount);
  const titleCell = sheet.getCell(rowIdx, 1);
  titleCell.value = sanitizeExcelCell(finalTitle);
  titleCell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  sheet.getRow(rowIdx).height = 20;

  if (report.metaLines && report.metaLines.length > 0) {
    rowIdx += 1;
    sheet.mergeCells(rowIdx, 1, rowIdx, colCount);
    const metaCell = sheet.getCell(rowIdx, 1);
    metaCell.value = sanitizeExcelCell(report.metaLines.join('    |    '));
    metaCell.font = { name: 'Calibri', size: 9.5, bold: false, color: { argb: 'FF334155' } };
    metaCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    sheet.getRow(rowIdx).height = Math.max(18, Math.ceil(metaCell.value.length / 95) * 15);
  }

  // Spacer before Data Table
  rowIdx += 1;
  sheet.getRow(rowIdx).height = 8;

  // 5. Data Table Header (#EEF5FC bg, #003B73 bold text, full grid borders, repeating print title row)
  rowIdx += 1;
  const headerRowIdx = rowIdx;
  sheet.pageSetup.printTitlesRow = `${headerRowIdx}:${headerRowIdx}`;
  const headerRow = sheet.getRow(rowIdx);
  headerRow.height = 26;
  report.headers.forEach((h, cIdx) => {
    const cell = headerRow.getCell(cIdx + 1);
    cell.value = sanitizeExcelCell(h);
    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF003B73' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF5FC' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF0054A6' } },
      bottom: { style: 'medium', color: { argb: 'FF0054A6' } },
      left: { style: 'thin', color: { argb: 'FF94A3B8' } },
      right: { style: 'thin', color: { argb: 'FF94A3B8' } },
    };
  });

  // 6. Data Table Body Rows (full horizontal & vertical grid lines)
  report.rows.forEach((row) => {
    rowIdx += 1;
    const dataRow = sheet.getRow(rowIdx);
    dataRow.height = estimateRowHeight(row, colWidths, 21);

    for (let cIdx = 0; cIdx < report.headers.length; cIdx++) {
      const cell = dataRow.getCell(cIdx + 1);
      cell.value = sanitizeExcelCell(row[cIdx] ?? '');
      cell.font =
        cIdx === 0
          ? { name: 'Consolas', size: 9.5, bold: true, color: { argb: 'FF0F172A' } }
          : { name: 'Calibri', size: 9.5, color: { argb: 'FF1E293B' } };
      cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
        left: { style: 'thin', color: { argb: 'FF94A3B8' } },
        right: { style: 'thin', color: { argb: 'FF94A3B8' } },
      };
    }
  });

  // 7. Ringkas truncation note (when templateStyle === 'ringkas' and rows truncated)
  if (templateStyle === 'ringkas' && totalRowCount > report.rows.length) {
    rowIdx += 1;
    sheet.mergeCells(rowIdx, 1, rowIdx, colCount);
    const noteCell = sheet.getCell(rowIdx, 1);
    noteCell.value = `Menampilkan ${report.rows.length} baris teratas dari ${totalRowCount} total data (pilih template Lengkap untuk seluruh baris).`;
    noteCell.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF64748B' } };
    noteCell.alignment = { vertical: 'middle', horizontal: 'left' };
    sheet.getRow(rowIdx).height = 18;
  }

  // 8. Verification / Lampiran Box (when templateStyle === 'lampiran')
  if (templateStyle === 'lampiran' && !report.hidePengesahan) {
    rowIdx += 2;
    const boxTitleRow = rowIdx;
    const boxBodyRow = rowIdx + 1;

    sheet.mergeCells(boxTitleRow, 1, boxTitleRow, colCount);
    sheet.mergeCells(boxBodyRow, 1, boxBodyRow, colCount);

    const tCell = sheet.getCell(boxTitleRow, 1);
    tCell.value = REPORT_VERIFICATION_NOTE_TITLE;
    tCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0054A6' } };
    tCell.alignment = { vertical: 'bottom', horizontal: 'left', indent: 1 };
    sheet.getRow(boxTitleRow).height = 20;

    const bCell = sheet.getCell(boxBodyRow, 1);
    bCell.value = REPORT_VERIFICATION_NOTE_BODY;
    bCell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF334155' } };
    bCell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true, indent: 1 };
    sheet.getRow(boxBodyRow).height = 34;

    for (let c = 1; c <= colCount; c++) {
      const topC = sheet.getCell(boxTitleRow, c);
      const botC = sheet.getCell(boxBodyRow, c);
      topC.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      botC.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      topC.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: c === 1 ? { style: 'thin', color: { argb: 'FFE2E8F0' } } : undefined,
        right: c === colCount ? { style: 'thin', color: { argb: 'FFE2E8F0' } } : undefined,
      };
      botC.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: c === 1 ? { style: 'thin', color: { argb: 'FFE2E8F0' } } : undefined,
        right: c === colCount ? { style: 'thin', color: { argb: 'FFE2E8F0' } } : undefined,
      };
    }

    rowIdx = boxBodyRow;
  }

  // 9. Signatory Approval Block
  rowIdx += 2;
  const headingRowIdx = rowIdx;
  const spaceRowIdx = rowIdx + 1;
  const lineRowIdx = rowIdx + 2;
  const nameRowIdx = rowIdx + 3;
  const roleRowIdx = rowIdx + 4;

  sheet.getRow(headingRowIdx).height = sigs.length > 0 ? 18 : 2;
  sheet.getRow(spaceRowIdx).height = sigs.length > 0 ? 46 : 2;
  sheet.getRow(lineRowIdx).height = sigs.length > 0 ? 10 : 2;
  sheet.getRow(nameRowIdx).height = sigs.length > 0 ? 19 : 2;
  sheet.getRow(roleRowIdx).height = sigs.length > 0 ? 17 : 2;

  const sigSpans = splitColumnsEvenly(colCount, sigs.length);
  sigs.forEach((sig, sIdx) => {
    const span = sigSpans[sIdx];
    if (!span) return;
    sheet.mergeCells(headingRowIdx, span.start, headingRowIdx, span.end);
    sheet.mergeCells(spaceRowIdx, span.start, spaceRowIdx, span.end);
    sheet.mergeCells(lineRowIdx, span.start, lineRowIdx, span.end);
    sheet.mergeCells(nameRowIdx, span.start, nameRowIdx, span.end);
    sheet.mergeCells(roleRowIdx, span.start, roleRowIdx, span.end);

    const hCell = sheet.getCell(headingRowIdx, span.start);
    hCell.value = sanitizeExcelCell(sig.heading);
    hCell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF475569' } };
    hCell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

    // Garis tanda tangan tiap orang terpisah jelas: garis digambar sebagai
    // deretan garis bawah terpusat selebar ±70% rentang kolomnya, sehingga
    // ada jarak kosong di kiri-kanan garis dan garis antarpenandatangan
    // tidak menyatu (border sel selebar rentang membuat garis menempel).
    const spanChars = colWidths
      .slice(span.start - 1, span.end)
      .reduce((sum, w) => sum + w, 0);
    const lineCell = sheet.getCell(lineRowIdx, span.start);
    lineCell.value = '_'.repeat(Math.max(10, Math.min(40, Math.round(spanChars * 0.7))));
    lineCell.font = { name: 'Calibri', size: 9, color: { argb: 'FF94A3B8' } };
    lineCell.alignment = { vertical: 'middle', horizontal: 'center' };

    const nCell = sheet.getCell(nameRowIdx, span.start);
    nCell.value = sanitizeExcelCell(sig.name);
    nCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    nCell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

    const rCell = sheet.getCell(roleRowIdx, span.start);
    rCell.value = sanitizeExcelCell(sig.role);
    rCell.font = { name: 'Calibri', size: 9, color: { argb: 'FF64748B' } };
    rCell.alignment = { vertical: 'top', horizontal: 'center', wrapText: true };
  });

  // 10. Tanda tangan pengekspor & verifikator (bila ditandatangani digital)
  const exportSignatureEntries: { role: string; sig: NonNullable<PrintableReportData['exporterSignature']> }[] = [];
  if (report.exporterSignature) {
    exportSignatureEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: report.exporterSignature });
  }
  if (report.verifierSignature) {
    exportSignatureEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: report.verifierSignature });
  }
  if (exportSignatureEntries.length > 0) {
    const { formatSignatureDateTime } = await import('./exportSignature');
    let sigRow = roleRowIdx + 2;
    for (const { role, sig } of exportSignatureEntries) {
      sheet.getCell(sigRow, 1).value = `${role}:`;
      sheet.getCell(sigRow, 1).font = { name: 'Calibri', size: 9.5, color: { argb: 'FF475569' } };
      sigRow += 1;
      if (sig.signatureDataUrl) {
        const base64 = sig.signatureDataUrl.split(',')[1] ?? '';
        if (base64) {
          const imageId = workbook.addImage({ base64, extension: 'png' });
          sheet.addImage(imageId, { tl: { col: 0, row: sigRow - 1 }, ext: { width: 200, height: 64 } });
        }
      }
      sigRow += 3;
      sheet.getCell(sigRow, 1).value = sig.name;
      sheet.getCell(sigRow, 1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
      sigRow += 1;
      if (sig.title) {
        sheet.getCell(sigRow, 1).value = sig.title;
        sheet.getCell(sigRow, 1).font = { name: 'Calibri', size: 9, color: { argb: 'FF64748B' } };
        sigRow += 1;
      }
      sheet.getCell(sigRow, 1).value = `Ditandatangani: ${formatSignatureDateTime(sig.signedAt)} WIB`;
      sheet.getCell(sigRow, 1).font = { name: 'Calibri', size: 9, color: { argb: 'FF64748B' } };
      sigRow += 2;
    }
  }

  // Sheet DOKUMENTASI: foto dokumentasi checklist ikut di Excel.
  const docPhotos = (report.documentationPhotos ?? []).filter((ph) => ph.dataUrl);
  if (docPhotos.length > 0) {
    const dokSheet = workbook.addWorksheet('Dokumentasi', {
      views: [{ showGridLines: false }],
      pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });
    dokSheet.columns = [{ width: 55 }, { width: 55 }];
    dokSheet.mergeCells(1, 1, 1, 2);
    const dokTitle = dokSheet.getCell(1, 1);
    dokTitle.value = 'DOKUMENTASI';
    dokTitle.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0F172A' } };
    dokTitle.alignment = { horizontal: 'center', vertical: 'middle' };
    dokSheet.mergeCells(2, 1, 2, 2);
    const dokSub = dokSheet.getCell(2, 1);
    dokSub.value = sanitizeExcelCell(`Foto dokumentasi pengisian checklist — ${finalTitle}`);
    dokSub.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF475569' } };
    dokSub.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    docPhotos.forEach((ph, idx) => {
      const col = idx % 2;
      const row = 3 + Math.floor(idx / 2) * 16;
      const match = /^data:image\/(png|jpe?g);base64,(.+)$/.exec(ph.dataUrl);
      if (match) {
        try {
          const imageId = workbook.addImage({
            base64: match[2],
            extension: match[1] === 'png' ? 'png' : 'jpeg',
          });
          dokSheet.addImage(imageId, {
            tl: { col: col + 0.05, row: row - 1 + 0.05 },
            ext: { width: 360, height: 250 },
            editAs: 'oneCell',
          });
        } catch {
          // Foto gagal disematkan: keterangan tetap ditulis di bawah.
        }
      }
      for (let r = row; r < row + 14; r++) dokSheet.getRow(r).height = 18;
      const capCell = dokSheet.getCell(row + 14, col + 1);
      capCell.value = sanitizeExcelCell(`${idx + 1}. ${ph.caption || ph.fileName || 'Foto dokumentasi'}`);
      capCell.font = { name: 'Calibri', size: 9, color: { argb: 'FF475569' } };
      capCell.alignment = { wrapText: true, vertical: 'top' };
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  triggerFileDownload(
    buffer,
    `${report.filenameBase}.xlsx`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
}

export interface MeasuredTableBand {
  tableTopPx: number;
  tableBottomPx: number;
  tableLeftPx: number;
  tableRightPx: number;
  theadTopPx: number;
  theadBottomPx: number;
}

export interface PdfPageSlicePlan {
  startY: number;
  endY: number;
  repeatedHeader?: {
    theadTopPx: number;
    theadHeightPx: number;
  };
  closingBorder?: {
    leftPx: number;
    rightPx: number;
  };
}

/**
 * Pure pagination planner for multi-page PDF canvas slicing:
 * - Breaks strictly on safe row/block boundaries (never cuts mid-row)
 * - Repeats the active table's <thead> strip at the top of every continuation page
 * - Ensures [repeatedHeader + bodySlice] never exceeds maxPageSlicePx
 * - Emits a clean closing border span whenever a page ends mid-table
 */
export function computePdfPageSlices(
  canvasHeight: number,
  maxPageSlicePx: number,
  safeCanvasBreaks: number[],
  tableBands: MeasuredTableBand[],
  forcedCanvasBreaks: number[] = []
): PdfPageSlicePlan[] {
  const slices: PdfPageSlicePlan[] = [];
  if (canvasHeight <= 0 || maxPageSlicePx <= 0) return slices;

  let offsetY = 0;
  let guard = 0;

  while (offsetY < canvasHeight - 2 && guard < 500) {
    guard += 1;

    // Detect if this continuation page starts inside a table body (below its thead)
    const activeTable = tableBands.find(
      (t) =>
        t.theadBottomPx > t.theadTopPx &&
        offsetY >= t.theadBottomPx - 2 &&
        offsetY < t.tableBottomPx - 4
    );

    let repeatedHeader: PdfPageSlicePlan['repeatedHeader'];
    if (activeTable) {
      const theadHeightPx = activeTable.theadBottomPx - activeTable.theadTopPx;
      if (theadHeightPx > 0 && theadHeightPx < maxPageSlicePx * 0.5) {
        repeatedHeader = {
          theadTopPx: activeTable.theadTopPx,
          theadHeightPx,
        };
      }
    }

    const availableBodyPx = repeatedHeader
      ? Math.max(80, maxPageSlicePx - repeatedHeader.theadHeightPx)
      : maxPageSlicePx;

    let endY = Math.min(canvasHeight, offsetY + availableBodyPx);
    const nextForced = forcedCanvasBreaks.find((y) => y > offsetY + 24 && y < canvasHeight - 4);
    if (nextForced !== undefined && nextForced < endY) {
      endY = nextForced;
    }

    if (endY < canvasHeight) {
      const minPreferredY = offsetY + Math.floor(availableBodyPx * 0.25);
      let bestBreak = -1;
      for (let i = safeCanvasBreaks.length - 1; i >= 0; i--) {
        const candidate = safeCanvasBreaks[i];
        if (candidate <= endY && candidate >= minPreferredY) {
          bestBreak = candidate;
          break;
        }
      }
      if (bestBreak < 0) {
        for (let i = safeCanvasBreaks.length - 1; i >= 0; i--) {
          const candidate = safeCanvasBreaks[i];
          if (candidate <= endY && candidate > offsetY + 24) {
            bestBreak = candidate;
            break;
          }
        }
      }
      if (bestBreak > offsetY) {
        endY = bestBreak;
      }
    }

    // Prevent zero progress on degenerate inputs
    if (endY <= offsetY) {
      endY = Math.min(canvasHeight, offsetY + availableBodyPx);
    }

    const splitTableAtEnd = tableBands.find(
      (t) => endY > t.theadBottomPx + 2 && endY < t.tableBottomPx - 2
    );

    slices.push({
      startY: offsetY,
      endY,
      repeatedHeader,
      closingBorder: splitTableAtEnd
        ? { leftPx: splitTableAtEnd.tableLeftPx, rightPx: splitTableAtEnd.tableRightPx }
        : undefined,
    });

    offsetY = endY;
  }

  return slices;
}

/**
 * Captures the exact white-paper preview DOM sheet at a consistent print-proportioned width
 * and saves it as a crisp PDF (.pdf) with:
 * - Zero clipping of wide tables (even when exported from a narrow mobile viewport)
 * - Smart single-page fit for compact reports (such as Kartu Pemeriksaan APAR)
 * - Row-boundary-aware pagination for long multi-page reports (never slices through text or boxes)
 * - Automatic repeating <thead> column headers on every continuation page for all tabular exports
 */
export async function downloadPdfFromPreviewElement(
  sheetElement: HTMLElement,
  filenameBase: string,
  columnCount: number,
  options?: { orientation?: 'landscape' | 'portrait'; format?: 'a4' | 'letter' }
): Promise<void> {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([
    import('html-to-image'),
    import('jspdf'),
  ]);
  const scrollables = Array.from(sheetElement.querySelectorAll<HTMLElement>('.overflow-x-auto'));
  const savedScrollStyles = scrollables.map((el) => ({
    el,
    overflow: el.style.overflow,
    overflowX: el.style.overflowX,
  }));

  const prevSheetStyles = {
    width: sheetElement.style.width,
    minWidth: sheetElement.style.minWidth,
    maxWidth: sheetElement.style.maxWidth,
    border: sheetElement.style.border,
    borderRadius: sheetElement.style.borderRadius,
    boxShadow: sheetElement.style.boxShadow,
    padding: sheetElement.style.padding,
  };

  try {
    const useLandscape = options?.orientation ? options.orientation === 'landscape' : columnCount > 7;
    const basePrintWidth = useLandscape ? 1040 : 760;

    scrollables.forEach((el) => {
      el.style.overflow = 'visible';
      el.style.overflowX = 'visible';
    });

    // Apply clean print-proportioned width so mobile & desktop produce identical, spacious layouts
    sheetElement.style.width = `${basePrintWidth}px`;
    sheetElement.style.minWidth = `${basePrintWidth}px`;
    sheetElement.style.maxWidth = 'none';
    sheetElement.style.border = 'none';
    sheetElement.style.borderRadius = '0';
    sheetElement.style.boxShadow = 'none';
    sheetElement.style.padding = '14px 18px';

    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));

    // If any table still exceeds basePrintWidth, expand smoothly so zero columns ever clip
    let requiredWidth = basePrintWidth;
    scrollables.forEach((el) => {
      const innerTable = el.querySelector<HTMLElement>('table');
      if (innerTable) {
        requiredWidth = Math.max(requiredWidth, innerTable.scrollWidth + 44);
      }
    });
    if (requiredWidth > basePrintWidth) {
      sheetElement.style.width = `${requiredWidth}px`;
      sheetElement.style.minWidth = `${requiredWidth}px`;
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    }

    // One more frame for finalized DOM measurements
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));

    const sheetRect = sheetElement.getBoundingClientRect();
    const renderWidth = Math.max(Math.ceil(sheetRect.width), sheetElement.scrollWidth);
    const renderHeight = Math.max(Math.ceil(sheetRect.height), sheetElement.scrollHeight);

    // Measure every table that has a <thead> so column headers repeat cleanly on every page
    const rawTableBands: {
      tableTop: number;
      tableBottom: number;
      tableLeft: number;
      tableRight: number;
      theadTop: number;
      theadBottom: number;
    }[] = [];

    sheetElement.querySelectorAll<HTMLTableElement>('table').forEach((table) => {
      const thead = table.querySelector<HTMLElement>('thead');
      if (!thead) return;
      const tRect = table.getBoundingClientRect();
      const hRect = thead.getBoundingClientRect();
      if (hRect.height <= 2 || tRect.height <= hRect.height + 4) return;
      rawTableBands.push({
        tableTop: tRect.top - sheetRect.top,
        tableBottom: tRect.bottom - sheetRect.top,
        tableLeft: tRect.left - sheetRect.left,
        tableRight: tRect.right - sheetRect.left,
        theadTop: hRect.top - sheetRect.top,
        theadBottom: hRect.bottom - sheetRect.top,
      });
    });

    // Collect safe break positions (bottom edges of sections and body rows, plus table tops)
    // Explicitly exclude <thead> rows so a column header is never orphaned at the bottom of a page
    const safeDomBreaks: number[] = [];
    rawTableBands.forEach((tb) => {
      if (tb.tableTop > 20 && tb.tableTop < renderHeight - 4) {
        safeDomBreaks.push(tb.tableTop);
      }
    });
    const blockNodes = sheetElement.querySelectorAll<HTMLElement>('[data-pdf-block], tr');
    blockNodes.forEach((node) => {
      if (node.tagName === 'TR' && node.closest('thead')) return;
      const rect = node.getBoundingClientRect();
      const bottomRel = rect.bottom - sheetRect.top;
      if (bottomRel > 20 && bottomRel < renderHeight - 4) {
        safeDomBreaks.push(bottomRel);
      }
    });
    safeDomBreaks.sort((a, b) => a - b);
    const forcedDomBreaks = Array.from(
      sheetElement.querySelectorAll<HTMLElement>('[data-pdf-page-break]')
    )
      .map((node) => node.getBoundingClientRect().top - sheetRect.top)
      .filter((y) => y > 20 && y < renderHeight - 4)
      .sort((a, b) => a - b);

    // Skip remote web-font CSS inlining so html-to-image never reads cross-origin CSSStyleSheet.cssRules
    const canvas = await toCanvas(sheetElement, {
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      width: renderWidth,
      height: renderHeight,
      skipFonts: true,
      cacheBust: false,
    });

    const pdf = new jsPDF({
      orientation: useLandscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: options?.format ?? 'a4',
      compress: true,
    });

    const pageWidthMm = pdf.internal.pageSize.getWidth();
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const marginMm = 8;
    const printableWidthMm = pageWidthMm - marginMm * 2;
    const printableHeightMm = pageHeightMm - marginMm * 2;

    const naturalHeightMm = (canvas.height / canvas.width) * printableWidthMm;

    // CASE 1: Compact 1-page report — fit cleanly onto 1 crisp A4 page with zero cuts
    if (forcedDomBreaks.length === 0 && naturalHeightMm <= printableHeightMm * 1.18) {
      const fitScale = naturalHeightMm > printableHeightMm ? printableHeightMm / naturalHeightMm : 1;
      const drawWidthMm = printableWidthMm * fitScale;
      const drawHeightMm = naturalHeightMm * fitScale;
      const offsetXMm = marginMm + (printableWidthMm - drawWidthMm) / 2;
      const imgData = canvas.toDataURL('image/png');
      pdf.addImage(imgData, 'PNG', offsetXMm, marginMm, drawWidthMm, drawHeightMm, undefined, 'FAST');
      pdf.save(`${filenameBase}.pdf`);
      return;
    }

    // CASE 2: Multi-page report — break at safe row boundaries & repeat <thead> on every page
    const pxPerMm = canvas.width / printableWidthMm;
    const maxPageSlicePx = Math.floor(printableHeightMm * pxPerMm);
    const scaleX = canvas.width / Math.max(1, renderWidth);
    const scaleY = canvas.height / Math.max(1, renderHeight);
    const safeCanvasBreaks = safeDomBreaks.map((y) => Math.round(y * scaleY));

    const tableBands: MeasuredTableBand[] = rawTableBands.map((tb) => ({
      tableTopPx: Math.max(0, Math.floor(tb.tableTop * scaleY)),
      tableBottomPx: Math.min(canvas.height, Math.ceil(tb.tableBottom * scaleY)),
      tableLeftPx: Math.max(0, Math.floor(tb.tableLeft * scaleX)),
      tableRightPx: Math.min(canvas.width, Math.ceil(tb.tableRight * scaleX)),
      theadTopPx: Math.max(0, Math.floor(tb.theadTop * scaleY) - 1),
      theadBottomPx: Math.min(canvas.height, Math.ceil(tb.theadBottom * scaleY)),
    }));

    const slices = computePdfPageSlices(
      canvas.height,
      maxPageSlicePx,
      safeCanvasBreaks,
      tableBands,
      forcedDomBreaks.map((y) => Math.round(y * scaleY))
    );

    slices.forEach((slice, pageIndex) => {
      const bodyHeightPx = Math.max(1, slice.endY - slice.startY);
      const headerHeightPx = slice.repeatedHeader ? slice.repeatedHeader.theadHeightPx : 0;
      const totalSliceHeightPx = headerHeightPx + bodyHeightPx;

      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = totalSliceHeightPx;
      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

        if (slice.repeatedHeader) {
          ctx.drawImage(
            canvas,
            0,
            slice.repeatedHeader.theadTopPx,
            canvas.width,
            headerHeightPx,
            0,
            0,
            canvas.width,
            headerHeightPx
          );
        }

        ctx.drawImage(
          canvas,
          0,
          slice.startY,
          canvas.width,
          bodyHeightPx,
          0,
          headerHeightPx,
          canvas.width,
          bodyHeightPx
        );

        // Close the bottom horizontal grid line cleanly when splitting mid-table
        if (slice.closingBorder) {
          ctx.fillStyle = '#94A3B8';
          ctx.fillRect(
            slice.closingBorder.leftPx,
            totalSliceHeightPx - 2,
            Math.max(1, slice.closingBorder.rightPx - slice.closingBorder.leftPx),
            2
          );
        }
      }

      if (pageIndex > 0) {
        pdf.addPage();
      }

      const sliceHeightMm = totalSliceHeightPx / pxPerMm;
      const imgData = pageCanvas.toDataURL('image/png');
      pdf.addImage(imgData, 'PNG', marginMm, marginMm, printableWidthMm, sliceHeightMm, undefined, 'FAST');
    });

    pdf.save(`${filenameBase}.pdf`);
  } finally {
    sheetElement.style.width = prevSheetStyles.width;
    sheetElement.style.minWidth = prevSheetStyles.minWidth;
    sheetElement.style.maxWidth = prevSheetStyles.maxWidth;
    sheetElement.style.border = prevSheetStyles.border;
    sheetElement.style.borderRadius = prevSheetStyles.borderRadius;
    sheetElement.style.boxShadow = prevSheetStyles.boxShadow;
    sheetElement.style.padding = prevSheetStyles.padding;
    savedScrollStyles.forEach(({ el, overflow, overflowX }) => {
      el.style.overflow = overflow;
      el.style.overflowX = overflowX;
    });
  }
}


/**
 * Markup lembar Berita Acara Kejadian Fire Alarm persis formulir
 * MHKN/K3/033/2025-00 unggahan pengguna (2 halaman A4): logo Mayapada
 * kecil kiri, judul tengah, logo K3 kanan; empat tabel terpisah A–D
 * bergaris hitam (No 4,5% / Uraian 37% / Detail Isian 58,5%), kotak
 * pilihan butir 5/11/14/16 tercentang sesuai isian, kode formulir di
 * kiri bawah, kotak penandatangan Dibuat/Diketahui/Disetujui Oleh
 * dengan Tanggal/Jam. Tanda tangan digital pengekspor/verifikator
 * tetap ditampilkan sesudah kotak (skema yang sudah ada).
 */
export function buildMcfaBeritaAcaraMarkup(
  report: PrintableReportData,
  customLogoUrl?: string | null,
  forWord = false
): string {
  const d = report.mcfaBeritaAcara;
  if (!d) return '';
  const logoSrc = customLogoUrl || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  const sigs =
    report.signatories && report.signatories.length > 0
      ? report.signatories
      : DEFAULT_REPORT_SIGNATORIES;
  const sections = buildMcfaFormSections(d);

  const sectionHtml = sections
    .map((sec, secIdx) => {
      const rows = sec.rows
        .map((row) => {
          const detail = row.options
            ? `<table class="mcfa-options">${row.options
                .map(
                  (opt) =>
                    `<tr><td>${opt.checked ? '☑' : '☐'} <span${opt.bold ? ' style="font-weight:bold;"' : ''}>${escapeHtml(opt.label)}</span>${opt.label === 'Lainnya' ? `: ${escapeHtml(opt.otherText ?? '')}` : ''}</td></tr>`
                )
                .join('')}</table>`
            : `<span class="mcfa-value">${row.valuePrefix ? `${escapeHtml(row.valuePrefix)} ` : ''}${escapeHtml(row.value ?? '')}</span>`;
          const minH = row.minHeightPx ? ` style="height:${row.minHeightPx}px;"` : '';
          return `<tr><td class="mcfa-no">${escapeHtml(row.no)}</td><td class="mcfa-label">${escapeHtml(row.label)}</td><td class="mcfa-detail"${minH}>${detail}</td></tr>`;
        })
        .join('');
      return `${secIdx === 3 ? `<p class="mcfa-code">${MCFA_BERITA_ACARA_FORM_CODE}</p><table class="mcfa-head" style="margin-top:18px;page-break-before:always;break-before:page;"><tr><td style="width:18%;"><img src="${escapeHtml(logoSrc)}" alt="Mayapada Hospital" style="height:20px;width:auto;max-width:96px;object-fit:contain;display:block;" /></td><td></td><td style="width:10%;text-align:right;"><img src="${EMBEDDED_K3_LOGO}" alt="Logo K3" style="height:25px;width:25px;object-fit:contain;" /></td></tr></table>` : ''}<p class="mcfa-section">${escapeHtml(sec.heading)}</p>
  <table class="mcfa-table">
    <thead><tr><th class="mcfa-no">No</th><th>Uraian</th><th>Detail Isian</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
    })
    .join('\n  ');

  const sigCells = sigs
    .map(
      (s) => `<td class="mcfa-sig">
        <p>${escapeHtml(s.heading)}</p>
        <div class="mcfa-sig-space">${s.signatureDataUrl ? `<img src="${s.signatureDataUrl}" style="max-height:52px;max-width:150px;object-fit:contain;" />` : ''}</div>
        <p>${escapeHtml(s.name)}</p>
        <p>${escapeHtml(s.role)}</p>
      </td>`
    )
    .join('');

  const exportEntries: { role: string; sig: NonNullable<PrintableReportData['exporterSignature']> }[] = [];
  if (report.exporterSignature) {
    exportEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: report.exporterSignature });
  }
  if (report.verifierSignature) {
    exportEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: report.verifierSignature });
  }
  const exportHtml =
    exportEntries.length === 0
      ? ''
      : `<div style="margin-top:20px;">
      <p style="font-weight:bold;font-size:10pt;">Tanda Tangan Export</p>
      ${exportEntries
        .map(
          ({ role, sig }) => `<div style="margin-top:12px;">
        <p style="font-size:9pt;">${escapeHtml(role)}:</p>
        ${sig.signatureDataUrl ? `<img src="${sig.signatureDataUrl}" style="width:190px;height:60px;object-fit:contain;" />` : '<div style="height:48px;"></div>'}
        <p style="border-top:1px solid #000;width:220px;padding-top:5px;font-weight:bold;font-size:9.5pt;">${escapeHtml(sig.name)}</p>
        ${sig.title ? `<p style="font-size:8.5pt;">${escapeHtml(sig.title)}</p>` : ''}
        <p style="font-size:8.5pt;">Ditandatangani: ${escapeHtml(sig.signedAt)}</p>
      </div>`
        )
        .join('')}
    </div>`;

  const htmlOpen = forWord
    ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">`
    : `<!doctype html>\n<html lang="id">`;

  return `${htmlOpen}
<head>
<meta charset="utf-8" />
<title>FORMULIR BERITA ACARA KEJADIAN FIRE ALARM — Mayapada Hospital Kuningan (MHKN)</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; color: #000; margin: ${forWord ? '0' : '24px'}; font-size: 9pt; background: #fff; }
  .mcfa-sheet { width: 72%; margin: 0 auto; }
  .mcfa-head { width: 100%; border-collapse: collapse; }
  .mcfa-head td { vertical-align: middle; padding: 0; }
  .mcfa-title { text-align: center; font-size: 11pt; font-weight: bold; margin: 0; }
  .mcfa-section { font-weight: bold; margin: 12px 0 2px 0; font-size: 9pt; }
  .mcfa-table { width: 100%; border-collapse: collapse; border: 1.5px solid #000; table-layout: fixed; }
  .mcfa-table th { border: 1px solid #000; text-align: center; font-weight: normal; padding: 2px 3px; }
  .mcfa-table tr { break-inside: avoid; page-break-inside: avoid; }
  .mcfa-table td { border: 1px solid #000; padding: 2px 3px; vertical-align: middle; white-space: pre-line; word-wrap: break-word; }
  .mcfa-table .mcfa-no { width: 4.5%; text-align: center; }
  .mcfa-table .mcfa-label { width: 37%; }
  .mcfa-table .mcfa-detail { width: 58.5%; padding: 0; vertical-align: top; }
  .mcfa-value { display: block; padding: 2px 3px; }
  .mcfa-options { width: 100%; border-collapse: collapse; }
  .mcfa-options td { border: none; border-bottom: 1px solid #000; padding: 3px; }
  .mcfa-options tr:last-child td { border-bottom: none; }
  .mcfa-code { font-size: 7.5pt; margin: 3px 0 0 0; }
  .mcfa-sigbox { width: 100%; border: 1px solid #999; border-collapse: collapse; margin-top: 10px; }
  .mcfa-sig { width: 33.33%; vertical-align: top; padding: 8px 12px 4px 12px; }
  .mcfa-sig p { margin: 0; }
  .mcfa-sig-space { height: 64px; display: flex; align-items: center; }
  .mcfa-datetime { padding: 6px 12px 14px 12px; }
  .mcfa-datetime p { margin: 0; }
</style>
</head>
<body>
<div class="Section1 mcfa-sheet">
  <table class="mcfa-head"><tr>
    <td style="width:18%;"><img src="${escapeHtml(logoSrc)}" alt="Mayapada Hospital" style="height:20px;width:auto;max-width:96px;object-fit:contain;display:block;" /></td>
    <td><p class="mcfa-title">FORMULIR BERITA ACARA KEJADIAN FIRE ALARM</p></td>
    <td style="width:10%;text-align:right;"><img src="${EMBEDDED_K3_LOGO}" alt="Logo K3" style="height:25px;width:25px;object-fit:contain;" /></td>
  </tr></table>
  ${sectionHtml}
  <table class="mcfa-sigbox">
    <tr>${sigCells}</tr>
    <tr><td class="mcfa-datetime" colspan="3">
      <p>Tanggal&nbsp;&nbsp;&nbsp;:&nbsp;${escapeHtml(d.tanggalTandaTangan || '')}</p>
      <p>Jam&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:&nbsp;${escapeHtml(d.jamTandaTangan || '')}</p>
    </td></tr>
  </table>
  <p class="mcfa-code">${MCFA_BERITA_ACARA_FORM_CODE}</p>
  ${exportHtml}
</div>
</body>
</html>`;
}


/**
 * Markup export gabungan Audit MKKG dokumen 1–11 mengikuti format
 * dokumen acuan unggahan pengguna: tiap dokumen mulai halaman baru,
 * judul dokumen, heading bagian, tabel label : nilai bergaris,
 * tabel grid (data pompa/valve/data pendukung). Blok penandatangan
 * "Jakarta, <tanggal>" + nama + Fire Safety Manager dihapus atas
 * permintaan pengguna (2026-12-22); tanda tangan digital
 * pengekspor/verifikator tetap sesudah dokumen 11.
 */
export function buildMkkgAuditMarkup(
  report: PrintableReportData,
  customLogoUrl?: string | null,
  forWord = false
): string {
  const d = report.mkkgAudit;
  if (!d) return '';
  const logoSrc = customLogoUrl || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  const docHtml = MKKG_DOCUMENTS.map((doc) => {
    const parts: string[] = [];
    let fieldRows: string[] = [];
    const flushFields = () => {
      if (fieldRows.length > 0) {
        parts.push(
          `<table class="mkkg-table" border="1" cellspacing="0" cellpadding="0"><colgroup><col style="width:45%;" /><col style="width:3%;" /><col style="width:52%;" /></colgroup><tbody>${fieldRows.join('')}</tbody></table>`
        );
        fieldRows = [];
      }
    };
    for (const block of doc.blocks) {
      if (block.kind === 'heading') {
        flushFields();
        parts.push(`<p class="mkkg-heading">${escapeHtml(block.text)}</p>`);
      } else if (block.kind === 'para') {
        flushFields();
        parts.push(`<p class="mkkg-para">${escapeHtml(block.text)}</p>`);
      } else if (block.kind === 'field') {
        fieldRows.push(
          `<tr><td class="mkkg-label${block.indent ? ' mkkg-indent' : ''}">${escapeHtml(block.label)}</td><td class="mkkg-colon">:</td><td class="mkkg-value">${escapeHtml(d.values[block.id] ?? '') || '&nbsp;'}</td></tr>`
        );
      } else {
        flushFields();
        const rows = d.grids[block.id] ?? block.defaultRows;
        const headerGrid = ['d4g1', 'd4g2', 'd4g3', 'd5g1', 'd5g2', 'd5g3'].includes(block.id);
        const colCount = Math.max(1, ...rows.map((r) => r.length));
        const firstColWidth = colCount === 1 ? 100 : colCount === 2 ? 50 : 28;
        const restColWidth = colCount > 1 ? (100 - firstColWidth) / (colCount - 1) : 0;
        const colgroup = `<colgroup>${Array.from({ length: colCount }, (_, ci) =>
          `<col style="width:${ci === 0 ? firstColWidth : restColWidth}%;" />`
        ).join('')}</colgroup>`;
        const renderRow = (r: string[], ri: number) =>
          `<tr>${r
            .map((c, ci) => {
              const cls =
                headerGrid && ri === 0
                  ? ' class="mkkg-grid-head"'
                  : ci === 0 && colCount > 2
                    ? ' class="mkkg-grid-label"'
                    : '';
              return `<td${cls}>${escapeHtml(c) || '&nbsp;'}</td>`;
            })
            .join('')}</tr>`;
        const headHtml =
          headerGrid && rows.length > 0 ? `<thead>${renderRow(rows[0], 0)}</thead>` : '';
        const bodyRows = (headerGrid ? rows.slice(1) : rows)
          .map((r, ri) => renderRow(r, headerGrid ? ri + 1 : ri))
          .join('');
        parts.push(
          `<table class="mkkg-grid" border="1" cellspacing="0" cellpadding="0">${colgroup}${headHtml}<tbody>${bodyRows}</tbody></table>`
        );
      }
    }
    flushFields();
    return `<div class="mkkg-doc">
  <table class="mkkg-head"><tr>
    <td style="width:20%;"><img src="${escapeHtml(logoSrc)}" alt="Mayapada Hospital" style="height:22px;width:auto;max-width:110px;object-fit:contain;display:block;" /></td>
    <td style="width:60%;"><p class="mkkg-title">${escapeHtml(doc.title)}</p><p class="mkkg-subtitle">Audit MKKG — Dokumen ${doc.no} dari 11</p></td>
    <td style="width:20%;text-align:right;"><img src="${EMBEDDED_K3_LOGO}" alt="Logo K3" style="height:28px;width:28px;object-fit:contain;" /></td>
  </tr></table>
  ${parts.join('\n  ')}
  <p class="mkkg-foot">Audit MKKG — Dokumen ${doc.no} dari 11: ${escapeHtml(doc.title)}</p>
</div>`;
  }).join('\n');

  const exportEntries: { role: string; sig: NonNullable<PrintableReportData['exporterSignature']> }[] = [];
  if (report.exporterSignature) {
    exportEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: report.exporterSignature });
  }
  if (report.verifierSignature) {
    exportEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: report.verifierSignature });
  }
  const exportHtml =
    exportEntries.length === 0
      ? ''
      : `<div style="margin-top:20px;">
      <p style="font-weight:bold;font-size:10pt;">Tanda Tangan Export</p>
      ${exportEntries
        .map(
          ({ role, sig }) => `<div style="margin-top:12px;">
        <p style="font-size:9pt;">${escapeHtml(role)}:</p>
        ${sig.signatureDataUrl ? `<img src="${sig.signatureDataUrl}" style="width:190px;height:60px;object-fit:contain;" />` : '<div style="height:48px;"></div>'}
        <p style="border-top:1px solid #000;width:220px;padding-top:5px;font-weight:bold;font-size:9.5pt;">${escapeHtml(sig.name)}</p>
        ${sig.title ? `<p style="font-size:8.5pt;">${escapeHtml(sig.title)}</p>` : ''}
        <p style="font-size:8.5pt;">Ditandatangani: ${escapeHtml(sig.signedAt)}</p>
      </div>`
        )
        .join('')}
    </div>`;

  const htmlOpen = forWord
    ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">`
    : `<!doctype html>\n<html lang="id">`;

  return `${htmlOpen}
<head>
<meta charset="utf-8" />
<title>Audit Manajemen Keselamatan Kebakaran Gedung (MKKG) — Mayapada Hospital Kuningan (MHKN)</title>
<style>
  @page { size: A4 portrait; margin: 12mm 13mm; }
  ${forWord ? '@page Section1 { size: 21.0cm 29.7cm; mso-page-orientation: portrait; margin: 1.2cm 1.3cm; } div.Section1 { page: Section1; }' : ''}
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #000; margin: ${forWord ? '0' : '24px'}; font-size: 9pt; background: #fff; }
  @media print { body { margin: 0; } }
  .mkkg-sheet { width: 100%; margin: 0 auto; }
  .mkkg-doc { page-break-before: always; break-before: page; }
  .mkkg-doc:first-child { page-break-before: auto; break-before: auto; }
  .mkkg-head { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .mkkg-head td { vertical-align: middle; padding: 0 0 6px 0; border-bottom: 2px solid #003B73; }
  .mkkg-title { text-align: center; font-size: 12pt; font-weight: bold; margin: 0; letter-spacing: .2px; }
  .mkkg-subtitle { text-align: center; font-size: 8pt; color: #444; margin: 2px 0 0 0; white-space: nowrap; }
  .mkkg-heading { font-weight: bold; margin: 8px 0 0 0; font-size: 9.5pt; background: #EAF1F8; border: 1px solid #000; padding: 3px 6px; page-break-after: avoid; break-after: avoid; }
  .mkkg-para { margin: 6px 0 3px 0; line-height: 1.3; page-break-after: avoid; break-after: avoid; }
  .mkkg-table { width: 100%; border-collapse: collapse; border: 1px solid #000; table-layout: fixed; margin: 0 0 2px 0; }
  .mkkg-heading + .mkkg-table, .mkkg-heading + .mkkg-grid { margin-top: -1px; }
  .mkkg-table tr { break-inside: avoid; page-break-inside: avoid; }
  .mkkg-table td { border: 1px solid #000; padding: 2px 5px; vertical-align: top; white-space: pre-line; word-wrap: break-word; line-height: 1.25; }
  .mkkg-label { background: #F7F9FB; }
  .mkkg-indent { padding-left: 20px !important; }
  .mkkg-colon { text-align: center; background: #F7F9FB; }
  .mkkg-value { }
  .mkkg-grid { width: 100%; border-collapse: collapse; border: 1px solid #000; margin: 2px 0 6px 0; table-layout: fixed; }
  .mkkg-grid thead { display: table-header-group; }
  .mkkg-grid tr { break-inside: avoid; page-break-inside: avoid; }
  .mkkg-grid td { border: 1px solid #000; padding: 2px 5px; vertical-align: top; white-space: pre-line; word-wrap: break-word; line-height: 1.25; }
  .mkkg-grid-head { font-weight: bold; text-align: center; background: #EAF1F8; }
  .mkkg-grid-label { background: #F7F9FB; }
  .mkkg-foot { margin-top: 12px; padding-top: 4px; border-top: 1px solid #999; font-size: 7.5pt; color: #555; page-break-before: avoid; break-before: avoid; }
</style>
</head>
<body>
<div class="Section1 mkkg-sheet">
${docHtml}
${exportHtml}
</div>
</body>
</html>`;
}

/** Laporan gabungan Audit MKKG dokumen 1–11 untuk Pratinjau & Export. */
export function buildMkkgAuditReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const d = record.mkkgAuditData;
  const rows: string[][] = [];
  if (d) {
    for (const doc of MKKG_DOCUMENTS) {
      rows.push([String(doc.no), doc.title, '']);
      for (const block of doc.blocks) {
        if (block.kind === 'heading') {
          rows.push(['', block.text, '']);
        } else if (block.kind === 'field') {
          rows.push([String(doc.no), block.label, d.values[block.id] ?? '']);
        } else if (block.kind === 'grid') {
          const gridRows = d.grids[block.id] ?? block.defaultRows;
          for (const r of gridRows) {
            rows.push([String(doc.no), r[0] ?? '', r.slice(1).join(' | ')]);
          }
        }
      }
    }
  } else {
    rows.push(['-', 'Data audit MKKG 1–11 tidak ditemukan pada record ini.', record.notes || '-']);
  }
  return {
    title: 'Audit Manajemen Keselamatan Kebakaran Gedung (MKKG)',
    subtitle: '',
    metaLines: [
      'Dokumen 1–11 : Data Bangunan s.d. Manajemen Keselamatan Kebakaran Gedung',
      `Tanggal Audit : ${d?.tanggalAudit || record.date}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `audit-mkkg-1-11-${(d?.tanggalAudit || record.date).replace(/[^0-9]+/g, '-')}`,
    summaryMetrics: [],
    headers: ['DOKUMEN', 'URAIAN', 'ISIAN'],
    rows,
    hidePengesahan: true,
    hideSignatories: true,
    mkkgAudit: d,
    signatories: [],
  };
}

/**
 * Lembar Pemantauan Tangga Darurat mengikuti persis formulir
 * MHKN/K3/031/2025-00 unggahan pengguna: logo Mayapada kiri atas,
 * kotak judul FORMULIR PEMANTAUAN TANGGA DARURAT kanan atas, Lokasi
 * dan Tanggal Inspeksi, tabel No / Uraian Inspeksi-Objek Penilaian /
 * Penilaian (Ya, Tidak) / Keterangan untuk 13 butir, Pelaksana
 * Inspeksi kanan bawah, kode formulir kiri bawah. Tanda tangan
 * digital pengekspor/verifikator tetap ditampilkan sesudahnya
 * (skema yang sudah ada).
 */
export function buildTanggaDaruratMarkup(
  report: PrintableReportData,
  customLogoUrl?: string | null,
  forWord = false,
  fragment = false
): string {
  const d = report.tanggaDarurat;
  if (!d) return '';
  const logoSrc = customLogoUrl || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  const tanggal = d.tanggalInspeksi
    ? new Date(`${d.tanggalInspeksi}T00:00:00`).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';
  const rows = d.items
    .map(
      (item, idx) => `<tr>
      <td class="td-no">${idx + 1}</td>
      <td class="td-label">${escapeHtml(item.label)}</td>
      <td class="td-mark">${item.penilaian === 'Ya' ? '✓' : ''}</td>
      <td class="td-mark">${item.penilaian === 'Tidak' ? '✓' : ''}</td>
      <td class="td-note">${escapeHtml(item.keterangan || '')}</td>
    </tr>`
    )
    .join('');
  const exportEntries: { role: string; sig: NonNullable<PrintableReportData['exporterSignature']> }[] = [];
  if (report.exporterSignature) {
    exportEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: report.exporterSignature });
  }
  if (report.verifierSignature) {
    exportEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: report.verifierSignature });
  }
  const exportHtml =
    exportEntries.length === 0
      ? ''
      : `<div style="margin-top:20px;">
      <p style="font-weight:bold;font-size:10pt;">Tanda Tangan Export</p>
      ${exportEntries
        .map(
          ({ role, sig }) => `<div style="margin-top:12px;">
        <p style="font-size:9pt;">${escapeHtml(role)}:</p>
        ${sig.signatureDataUrl ? `<img src="${sig.signatureDataUrl}" style="width:190px;height:60px;object-fit:contain;" />` : '<div style="height:48px;"></div>'}
        <p style="border-top:1px solid #000;width:220px;padding-top:5px;font-weight:bold;font-size:9.5pt;">${escapeHtml(sig.name)}</p>
        ${sig.title ? `<p style="font-size:8.5pt;">${escapeHtml(sig.title)}</p>` : ''}
        <p style="font-size:8.5pt;">Ditandatangani: ${escapeHtml(sig.signedAt)}</p>
      </div>`
        )
        .join('')}
    </div>`;
  const htmlOpen = forWord
    ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">`
    : `<!doctype html>\n<html lang="id">`;
  const tdCss = `
  body { font-family: Arial, Helvetica, sans-serif; color: #000; margin: ${forWord ? '0' : '24px'}; font-size: 10pt; background: #fff; }
  .td-sheet { width: 92%; margin: 0 auto; }
  .td-head { width: 100%; border-collapse: collapse; }
  .td-head td { vertical-align: middle; padding: 0; }
  .td-titlebox { border: 1px solid #999; border-radius: 12px; background: #f2f2f2; text-align: center; font-size: 13pt; font-weight: bold; padding: 10px 14px; line-height: 1.35; }
  .td-meta { margin: 14px 0 8px 0; font-weight: bold; }
  .td-meta p { margin: 2px 0; }
  .td-table { width: 100%; border-collapse: collapse; border: 1.5px solid #000; table-layout: fixed; }
  .td-table th { border: 1px solid #000; text-align: center; font-weight: bold; padding: 4px; }
  .td-table tr { break-inside: avoid; page-break-inside: avoid; }
  .td-table td { border: 1px solid #000; padding: 4px 6px; vertical-align: middle; word-wrap: break-word; }
  .td-table .td-no { width: 5%; text-align: center; }
  .td-table .td-label { width: 47%; }
  .td-table .td-mark { width: 8%; text-align: center; font-weight: bold; }
  .td-table .td-note { width: 32%; }
  .td-foot { width: 100%; border-collapse: collapse; margin-top: 26px; }
  .td-foot td { vertical-align: top; padding: 0; }
  .td-code { font-size: 9pt; }
  .td-sig { text-align: center; width: 34%; }
  .td-sig p { margin: 0; }
  .td-sig-space { height: 64px; }
`;
  const bodyInner = `
  <table class="td-head"><tr>
    <td style="width:46%;"><img src="${escapeHtml(logoSrc)}" alt="Mayapada Hospital" style="height:44px;width:auto;max-width:190px;object-fit:contain;display:block;" /></td>
    <td><div class="td-titlebox">FORMULIR PEMANTAUAN<br/>TANGGA DARURAT</div></td>
  </tr></table>
  <div class="td-meta">
    <p>Lokasi&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:&nbsp;${escapeHtml(d.lokasi || '')}</p>
    <p>Tanggal Inspeksi&nbsp;:&nbsp;${escapeHtml(tanggal)}</p>
  </div>
  <table class="td-table">
    <thead>
      <tr><th rowspan="2" style="width:5%;">No</th><th rowspan="2" style="width:47%;">Uraian Inspeksi/ Objek Penilaian</th><th colspan="2" style="width:16%;">Penilaian</th><th rowspan="2" style="width:32%;">Keterangan</th></tr>
      <tr><th class="td-mark">Ya</th><th class="td-mark">Tidak</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <table class="td-foot"><tr>
    <td><p class="td-code">${TANGGA_DARURAT_FORM_CODE}</p></td>
    <td class="td-sig">
      <p><strong>Pelaksana Inspeksi</strong></p>
      <div class="td-sig-space"></div>
      <p>(${escapeHtml(d.pelaksanaInspeksi || '…………………………')})</p>
    </td>
  </tr></table>
  ${exportHtml}`;
  if (fragment) {
    const scopedCss = tdCss.replace(
      /body \{[^}]*\}/,
      '.td-sheet { font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 10pt; background: #fff; text-align: left; }'
    );
    return `<style>${scopedCss}</style><div class="td-sheet">${bodyInner}</div>`;
  }
  return `${htmlOpen}
<head>
<meta charset="utf-8" />
<title>FORMULIR PEMANTAUAN TANGGA DARURAT — Mayapada Hospital Kuningan (MHKN)</title>
<style>${tdCss}</style>
</head>
<body>
<div class="Section1 td-sheet">${bodyInner}
</div>
</body>
</html>`;
}

/**
 * Markup lembar Laporan Drill Emergency Bencana persis formulir
 * MHKN/K3/034/2025-00 unggahan pengguna (4 halaman Letter): kop logo
 * Mayapada kiri + logo K3 hijau kanan pada tiap bagian halaman,
 * judul serif tebal tengah, tabel Informasi Latar Belakang (label
 * ±37% / isian), tabel Evaluasi Simulasi (Area Inti ±37% / Ya,
 * Lengkap / Sebagian / Tidak / N/A / Keterangan, pita area hijau
 * zaitun membentang penuh, garis hitam tipis) dengan pengulangan
 * kepala "Evaluasi Simulasi" sebelum Keamanan dan Keselamatan dan
 * sebelum "Apakah sistem akan memadai untuk 96 jam?" seperti
 * aslinya, tabel SIMPULAN DAN PERENCANAAN AKSI, penandatangan
 * Pembuat Laporan / Mengetahui dengan tiga garis tanda tangan
 * (K3L / Kadept FMS-GA / Hospital Director di bawah garis), dan
 * kode formulir di kiri bawah tiap bagian halaman. Pilihan
 * evaluasi ditandai ✓ pada kolom terpilih; pilihan latar belakang
 * (Aktual/Simulasi, Ya/Tidak) yang dipilih ditebalkan + ✓ dengan
 * urutan kata formulir dipertahankan. Tanda tangan digital
 * pengekspor/verifikator tetap ditampilkan sesudah blok
 * penandatangan (skema yang sama seperti MCFA).
 */
export function buildDisasterDrillReportMarkup(
  report: PrintableReportData,
  customLogoUrl?: string | null,
  forWord = false
): string {
  const d = report.disasterDrillReport;
  if (!d) return '';
  const logoSrc = customLogoUrl || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  const codeHtml = `<p class="dd-code">${DISASTER_DRILL_REPORT_FORM_CODE}</p>`;
  const kopHtml = (withTitle: boolean) => `<table class="dd-head"><tr>
    <td style="width:24%;"><img src="${escapeHtml(logoSrc)}" alt="Mayapada Hospital" style="height:38px;width:auto;max-width:168px;object-fit:contain;display:block;" /></td>
    <td></td>
    <td style="width:12%;text-align:right;"><img src="${EMBEDDED_K3_LOGO}" alt="Logo K3" style="height:50px;width:50px;object-fit:contain;" /></td>
  </tr></table>${withTitle ? '<p class="dd-title">Laporan Drill Emergency Bencana</p>' : ''}`;

  // Pilihan sebaris formulir ("Aktual / Simulasi", "Ya / Tidak"):
  // yang dipilih ditebalkan dan diberi ✓, urutan kata tetap.
  const choiceHtml = (options: string[], selected: string) =>
    options
      .map((opt) =>
        opt === selected
          ? `✓ <strong>${escapeHtml(opt)}</strong>`
          : escapeHtml(opt)
      )
      .join(' / ');
  const deskripsi = (d.deskripsiSimulasi || '').trim().replace(/^melibatkan\s+/i, '');
  const estimasiHtml = (estimasi: string, phrase: string, pukul: string) =>
    `${estimasi?.trim() ? `${escapeHtml(estimasi.trim())} · ` : ''}${phrase}${pukul?.trim() ? ` ${escapeHtml(pukul.trim())}` : ''}`;

  const latarRows: [string, string][] = [
    ['Tanggal simulasi', escapeHtml(d.tanggalSimulasi || '')],
    ['Koordinator simulasi', escapeHtml(d.koordinatorSimulasi || '')],
    [
      'Tipe dan deskripsi simulasi',
      choiceHtml(['Aktual', 'Simulasi'], d.tipeSimulasi || ''),
    ],
    ['', deskripsi ? `Melibatkan ${escapeHtml(deskripsi)}` : 'Melibatkan.....'],
    [
      '',
      `Melibatkan komunitas secara luas : ${choiceHtml(['Ya', 'Tidak'], d.melibatkanKomunitas || '')}`,
    ],
    [
      '',
      `Melibatkan pimpinan-pimpinan tertinggi : ${choiceHtml(['Ya', 'Tidak'], d.melibatkanPimpinan || '')}`,
    ],
    ['Lokasi', escapeHtml(d.lokasi || '')],
    ['Unit kerja yang terlibat', escapeHtml(d.unitKerjaTerlibat || '')],
    [
      'Estimasi waktu mulai simulasi',
      estimasiHtml(d.estimasiMulai, 'Simulasi dimulai pukul :', d.pukulMulai),
    ],
    [
      'Estimasi waktu selesai simulasi',
      estimasiHtml(d.estimasiSelesai, 'Simulasi selesai pukul :', d.pukulSelesai),
    ],
    ['Tujuan umum simulasi', escapeHtml(d.tujuanUmum || '')],
    ['Nama petugas pencatat', escapeHtml(d.namaPetugasPencatat || '')],
    ['Catatan-catatan penting', escapeHtml(d.catatanPenting || '')],
  ];
  const latarHtml = `<table class="dd-table dd-latar">
    <colgroup><col style="width:37%;" /><col style="width:63%;" /></colgroup>
    <tr><td class="dd-latar-head" colspan="2">Informasi Latar Belakang</td></tr>
    ${latarRows
      .map(
        ([label, value]) =>
          `<tr><td>${escapeHtml(label)}</td><td class="dd-value">${value}</td></tr>`
      )
      .join('\n    ')}
  </table>`;

  const evalHeadHtml = `<tr><td class="dd-eval-head" colspan="6">Evaluasi Simulasi</td></tr>
    <tr class="dd-colhead"><td>Area Inti</td>${DISASTER_DRILL_EVALUATION_VALUES.map(
      (v) => `<td>${escapeHtml(v)}</td>`
    ).join('')}<td>Keterangan</td></tr>`;
  const evalItemHtml = (itemId: string, label: string) => {
    const entry = d.evaluasi?.[itemId];
    const tall = /^hal-ha/i.test(label) ? ' style="height:42px;"' : '';
    return `<tr><td class="dd-item"${tall}>${escapeHtml(label)}</td>${DISASTER_DRILL_EVALUATION_VALUES.map(
      (v) => `<td class="dd-check">${entry?.value === v ? '✓' : ''}</td>`
    ).join('')}<td class="dd-ket">${escapeHtml(entry?.keterangan || '')}</td></tr>`;
  };

  // Evaluasi dirender per bagian halaman formulir asli: kop + kode
  // diulang sebelum Keamanan dan Keselamatan (halaman 2) dan
  // sebelum Manajemen Pasien (halaman 3); kepala Evaluasi Simulasi
  // diulang sebelum Keamanan dan Keselamatan dan sebelum butir
  // "Apakah sistem akan memadai untuk 96 jam?".
  const evalSegments: string[][] = [[evalHeadHtml]];
  for (const area of DISASTER_DRILL_EVALUATION_AREAS) {
    if (area.id === 'keamanan-dan-keselamatan') {
      evalSegments.push([evalHeadHtml]);
    } else if (area.id === 'manajemen-pasien') {
      evalSegments.push([]);
    }
    const rows = evalSegments[evalSegments.length - 1];
    // Baris "Evaluasi efektivitas perbaikan…" pada formulir asli
    // membentang penuh berlatar putih, bukan pita zaitun.
    const bandClass =
      area.id === 'evaluasi-efektivitas-perbaikan' ? 'dd-band dd-band-plain' : 'dd-band';
    rows.push(`<tr><td class="${bandClass}" colspan="6">${escapeHtml(area.label)}</td></tr>`);
    for (const item of area.items) {
      if (item.id === 'lain-lain-sistem-memadai-96-jam') {
        rows.push(evalHeadHtml);
      }
      rows.push(evalItemHtml(item.id, item.label));
    }
  }
  const evalColgroup = `<colgroup><col style="width:37%;" /><col style="width:14%;" /><col style="width:11%;" /><col style="width:8%;" /><col style="width:7%;" /><col style="width:23%;" /></colgroup>`;
  const evalHtml = evalSegments
    .map(
      (rows, segIdx) =>
        `${segIdx > 0 ? `${codeHtml}${kopHtml(false)}` : ''}<table class="dd-table dd-eval">${evalColgroup}${rows.join('\n    ')}</table>`
    )
    .join('\n  ');

  const simpulanHtml = `${codeHtml}${kopHtml(false)}<table class="dd-table dd-simpulan">
    <tr><td class="dd-simpulan-head">SIMPULAN DAN PERENCANAAN AKSI</td></tr>
    <tr><td class="dd-simpulan-box">Simpulan singkat dari simulasi kedaruratan:${d.simpulanSingkat?.trim() ? `\n${escapeHtml(d.simpulanSingkat.trim())}` : ''}</td></tr>
  </table>
  <table class="dd-table dd-aksi">
    <colgroup><col style="width:28%;" /><col style="width:25%;" /><col style="width:16%;" /><col style="width:13%;" /><col style="width:18%;" /></colgroup>
    <tr class="dd-aksi-head"><td>Isu / Konklusi</td><td>Rencana Tindak Lanjut</td><td>PIC</td><td>Deadline</td><td>Keterangan</td></tr>
    ${DISASTER_DRILL_CONCLUSION_AREAS.map((area) => {
      const plan = d.rencanaAksi?.[area.id];
      return `<tr><td class="dd-band" colspan="5">${escapeHtml(area.label)}</td></tr>
    <tr class="dd-aksi-row"><td>${escapeHtml(plan?.isu || '')}</td><td>${escapeHtml(plan?.rencana || '')}</td><td>${escapeHtml(plan?.pic || '')}</td><td>${escapeHtml(plan?.deadline || '')}</td><td>${escapeHtml(plan?.keterangan || '')}</td></tr>`;
    }).join('\n    ')}
  </table>`;

  const sigNames = [
    report.signatories?.[0]?.name || d.namaK3l?.trim() || 'K3L',
    report.signatories?.[1]?.name || d.namaKadeptFmsga?.trim() || 'Suwari',
    report.signatories?.[2]?.name ||
      d.namaHospitalDirector?.trim() ||
      'dr. Deasy Sugesty Muktiyani, MARS',
  ];
  const sigRoles = ['K3L', 'Kadept FMS-GA', 'Hospital Director'];
  const sigHtml = `<table class="dd-sigbox">
    <tr><td class="dd-sig-heading">Pembuat Laporan</td><td class="dd-sig-heading dd-sig-mengetahui" colspan="2">Mengetahui</td></tr>
    <tr>${sigNames
      .map((name, idx) => {
        const sigImg = report.signatories?.[idx]?.signatureDataUrl;
        return `<td class="dd-sig">
        <div class="dd-sig-space">${sigImg ? `<img src="${sigImg}" style="max-height:52px;max-width:150px;object-fit:contain;" />` : ''}</div>
        <p class="dd-sig-name">${escapeHtml(name)}</p>
        <div class="dd-sig-line"></div>
        <p class="dd-sig-role">${escapeHtml(sigRoles[idx])}</p>
      </td>`;
      })
      .join('')}</tr>
  </table>`;

  const exportEntries: { role: string; sig: NonNullable<PrintableReportData['exporterSignature']> }[] = [];
  if (report.exporterSignature) {
    exportEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: report.exporterSignature });
  }
  if (report.verifierSignature) {
    exportEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: report.verifierSignature });
  }
  const exportHtml =
    exportEntries.length === 0
      ? ''
      : `<div style="margin-top:20px;">
      <p style="font-weight:bold;font-size:10pt;">Tanda Tangan Export</p>
      ${exportEntries
        .map(
          ({ role, sig }) => `<div style="margin-top:12px;">
        <p style="font-size:9pt;">${escapeHtml(role)}:</p>
        ${sig.signatureDataUrl ? `<img src="${sig.signatureDataUrl}" style="width:190px;height:60px;object-fit:contain;" />` : '<div style="height:48px;"></div>'}
        <p style="border-top:1px solid #000;width:220px;padding-top:5px;font-weight:bold;font-size:9.5pt;">${escapeHtml(sig.name)}</p>
        ${sig.title ? `<p style="font-size:8.5pt;">${escapeHtml(sig.title)}</p>` : ''}
        <p style="font-size:8.5pt;">Ditandatangani: ${escapeHtml(sig.signedAt)}</p>
      </div>`
        )
        .join('')}
    </div>`;

  const htmlOpen = forWord
    ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">`
    : `<!doctype html>\n<html lang="id">`;
  const wordPageCss = forWord
    ? `@page Section1 { size: 8.5in 11.0in; mso-page-orientation: portrait; margin: 1.27cm 1.9cm; } div.Section1 { page: Section1; }`
    : '';

  return `${htmlOpen}
<head>
<meta charset="utf-8" />
<title>Laporan Drill Emergency Bencana — Mayapada Hospital Kuningan (MHKN)</title>
<style>
  ${wordPageCss}
  body { font-family: Calibri, Arial, Helvetica, sans-serif; color: #000; margin: ${forWord ? '0' : '24px'}; font-size: 9.5pt; background: #fff; }
  .dd-sheet { width: 88%; margin: 0 auto; }
  .dd-head { width: 100%; border-collapse: collapse; margin-top: 18px; break-after: avoid; page-break-after: avoid; }
  .dd-head td { vertical-align: middle; padding: 0; }
  .dd-sheet > .dd-head:first-child { margin-top: 0; }
  .dd-title { text-align: center; font-family: "Times New Roman", Times, serif; font-size: 16pt; font-weight: bold; margin: 4px 0 10px 0; }
  .dd-table { width: 100%; border-collapse: collapse; border: 1px solid #000; table-layout: fixed; }
  .dd-table td { border: 1px solid #000; padding: 2.5px 5px; vertical-align: middle; line-height: 1.25; word-wrap: break-word; }
  .dd-table tr { break-inside: avoid; page-break-inside: avoid; }
  .dd-latar { margin-bottom: 18px; }
  .dd-latar-head { text-align: center; font-size: 10pt; }
  .dd-value { white-space: pre-line; }
  .dd-eval-head { text-align: center; font-weight: bold; font-size: 10pt; }
  .dd-colhead td { font-weight: bold; }
  .dd-band { background: #C3BD96; font-weight: bold; }
  .dd-band-plain { background: #fff; font-weight: normal; }
  .dd-item { text-align: justify; }
  .dd-check { text-align: center; font-weight: bold; font-size: 11pt; }
  .dd-ket { vertical-align: top; white-space: pre-line; }
  .dd-simpulan { border-bottom: none; }
  .dd-simpulan-head { text-align: center; font-weight: bold; font-size: 10.5pt; }
  .dd-simpulan-box { height: 88px; vertical-align: top; white-space: pre-line; }
  .dd-aksi-row td { height: 26px; vertical-align: top; white-space: pre-line; }
  .dd-code { font-size: 8.5pt; margin: 14px 0 0 0; }
  .dd-sigbox { width: 100%; border-collapse: collapse; margin-top: 30px; table-layout: fixed; }
  .dd-sigbox td { vertical-align: top; padding: 0; }
  .dd-sig { width: 33.33%; }
  .dd-sig-heading { padding-left: 2%; }
  .dd-sig-mengetahui { padding-left: 27%; }
  .dd-sig-space { height: 58px; display: flex; align-items: center; justify-content: center; }
  .dd-sig-name { margin: 0; text-align: center; }
  .dd-sig-line { border-top: 1px solid #000; width: 72%; margin: 2px auto 0 auto; }
  .dd-sig-role { margin: 3px 0 0 0; text-align: center; }
</style>
</head>
<body>
<div class="Section1 dd-sheet">
  ${kopHtml(true)}
  ${latarHtml}
  ${evalHtml}
  ${simpulanHtml}
  ${sigHtml}
  ${codeHtml}
  ${exportHtml}
</div>
</body>
</html>`;
}

/**
 * Lembar Berita Acara Uji Fungsi Hydrant Indoor/Gedung persis dokumen
 * unggahan pengguna: logo Mayapada kecil kiri atas tiap halaman,
 * judul "BERITA ACARA" tengah, Perihal/Lampiran, paragraf pembuka,
 * hasil uji bernomor, rekomendasi HSE bernomor dengan rincian
 * tekanan pompa, penutup, blok penandatangan Pembuat Laporan /
 * Pelaksana Kegiatan / Mengetahui (nama tebal bergaris bawah), lalu
 * halaman DOKUMENTASI berisi tanggal dan foto dua kolom. Tanda
 * tangan digital pengekspor/verifikator tetap ditampilkan sesudah
 * blok penandatangan (skema yang sudah ada).
 */
export function buildHydrantBeritaAcaraMarkup(
  report: PrintableReportData,
  customLogoUrl?: string | null,
  forWord = false
): string {
  const d = report.hydrantBeritaAcara;
  if (!d) return '';
  const logoSrc = customLogoUrl || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  const hasil = buildHydrantHasilUji(d);
  const tekananPompa = buildHydrantTekananPompa(d);
  const tindakLanjut = buildHydrantRekomendasiTindakLanjut(d);
  const rekomendasiLainnya = buildHydrantRekomendasiLainnya(d);
  const foto = (d.dokumentasiFoto ?? []).filter(Boolean);

  const logoHtml = `<img src="${escapeHtml(logoSrc)}" alt="Mayapada Hospital" style="width:150px;height:44px;object-fit:contain;display:block;" />`;

  const sigCell = (
    nama: string,
    jabatan: string,
    signatureDataUrl?: string
  ): string => `<td class="hba-sig">
        <div class="hba-sig-space">${signatureDataUrl ? `<img src="${signatureDataUrl}" style="max-height:52px;max-width:150px;object-fit:contain;" />` : ''}</div>
        <p class="hba-sig-name">${escapeHtml(nama)}</p>
        <p>${escapeHtml(jabatan)}</p>
      </td>`;

  // Urutan signatories laporan: Pembuat, Pelaksana 1, Pelaksana 2,
  // Mengetahui 1, Mengetahui 2 (tanda tangan digital dari pratinjau).
  const sigs = report.signatories ?? [];
  const sigAt = (idx: number) => sigs[idx]?.signatureDataUrl;

  const exportEntries: { role: string; sig: NonNullable<PrintableReportData['exporterSignature']> }[] = [];
  if (report.exporterSignature) {
    exportEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: report.exporterSignature });
  }
  if (report.verifierSignature) {
    exportEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: report.verifierSignature });
  }
  const exportHtml =
    exportEntries.length === 0
      ? ''
      : `<div style="margin-top:20px;">
      <p style="font-weight:bold;font-size:10pt;">Tanda Tangan Export</p>
      ${exportEntries
        .map(
          ({ role, sig }) => `<div style="margin-top:12px;">
        <p style="font-size:9pt;">${escapeHtml(role)}:</p>
        ${sig.signatureDataUrl ? `<img src="${sig.signatureDataUrl}" style="width:190px;height:60px;object-fit:contain;" />` : '<div style="height:48px;"></div>'}
        <p style="border-top:1px solid #000;width:220px;padding-top:5px;font-weight:bold;font-size:9.5pt;">${escapeHtml(sig.name)}</p>
        ${sig.title ? `<p style="font-size:8.5pt;">${escapeHtml(sig.title)}</p>` : ''}
        <p style="font-size:8.5pt;">Ditandatangani: ${escapeHtml(sig.signedAt)}</p>
      </div>`
        )
        .join('')}
    </div>`;

  const htmlOpen = forWord
    ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">`
    : `<!doctype html>\n<html lang="id">`;

  return `${htmlOpen}
<head>
<meta charset="utf-8" />
<title>BERITA ACARA — ${escapeHtml(d.perihal || 'Uji Fungsi Hydrant Indoor/Gedung')} — Mayapada Hospital Kuningan (MHKN)</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; color: #000; margin: ${forWord ? '0' : '24px'}; font-size: 11pt; background: #fff; }
  .hba-sheet { width: 88%; margin: 0 auto; line-height: 1.55; }
  .hba-title { text-align: center; font-size: 12.5pt; font-weight: bold; margin: 26px 0 34px 0; }
  .hba-meta-line { margin: 0; }
  .hba-meta-label { display: inline-block; width: 92px; }
  .hba-p { text-align: justify; margin: 18px 0 0 0; }
  .hba-list { margin: 2px 0 0 0; padding-left: 22px; }
  .hba-list li { text-align: justify; margin: 1px 0; }
  .hba-sub { margin: 1px 0 1px 22px; }
  .hba-sigtable { width: 100%; border-collapse: collapse; margin-top: 8px; }
  .hba-sigtable td { vertical-align: top; padding: 0; }
  .hba-sig { text-align: center; }
  .hba-sig p { margin: 0; }
  .hba-sig-space { height: 72px; display: flex; align-items: center; justify-content: center; }
  .hba-sig-name { font-weight: bold; text-decoration: underline; }
  .hba-mengetahui { text-align: center; margin: 34px 0 0 0; }
  .hba-dok { page-break-before: always; break-before: page; margin-top: 36px; }
  .hba-dok-title { text-align: center; font-size: 12.5pt; font-weight: bold; margin: 26px 0 18px 0; }
  .hba-foto { width: 100%; border-collapse: collapse; table-layout: fixed; margin-top: 14px; }
  .hba-foto td { width: 50%; padding: 0; vertical-align: top; }
  .hba-foto img { width: 100%; max-width: 100%; height: 250px; object-fit: cover; display: block; }
</style>
</head>
<body>
<div class="Section1 hba-sheet">
  ${logoHtml}
  <p class="hba-title">BERITA ACARA</p>
  <p class="hba-meta-line"><span class="hba-meta-label">Perihal</span>: ${escapeHtml(d.perihal || '')}</p>
  <p class="hba-meta-line"><span class="hba-meta-label">Lampiran</span>: ${escapeHtml(d.lampiran || '')}</p>
  <p class="hba-p">${escapeHtml(buildHydrantParagrafPembuka(d))}</p>
  <p class="hba-p" style="margin-top:2px;">Berdasarkan hasil uji fungsi <i>hydrant Indoor</i>/Gedung dinyatakan:</p>
  <ol class="hba-list">
    ${hasil.map((line) => `<li>${escapeHtml(line)}</li>`).join('\n    ')}
  </ol>
  <p class="hba-p">Berdasarkan hasil uji fungsi tersebut, HSE Mayapada Hospital Kuningan merekomendasikan:</p>
  <ol class="hba-list">
    <li>${escapeHtml(d.rekomendasiStandar || '')}
      ${tekananPompa.map((row) => `<p class="hba-sub">- <b>${escapeHtml(row.label)}</b>&nbsp;&nbsp;: ${escapeHtml(row.nilai)}</p>`).join('\n      ')}
    </li>
    ${tindakLanjut ? `<li>${escapeHtml(tindakLanjut)}</li>` : ''}
    ${rekomendasiLainnya.map((line) => `<li>${escapeHtml(line)}</li>`).join('\n    ')}
  </ol>
  <p class="hba-p">Demikian berita acara ini dibuat untuk digunakan sebagaimana mestinya.</p>
  <p style="margin:2px 0 0 0;">${escapeHtml(d.kotaBeritaAcara || 'Jakarta')}, ${escapeHtml(formatTanggalPanjangId(d.tanggalBeritaAcara))}</p>
  <table class="hba-sigtable">
    <tr>
      <td style="width:33%;">Pembuat Laporan,</td>
      <td colspan="2" style="width:67%;text-align:center;">Pelaksana Kegiatan</td>
    </tr>
    <tr>
      ${sigCell(sigs[0]?.name || d.namaPembuatLaporan || '', sigs[0]?.role || d.jabatanPembuatLaporan || '', sigAt(0))}
      ${sigCell(sigs[1]?.name || d.namaPelaksana1 || '', sigs[1]?.role || d.jabatanPelaksana1 || '', sigAt(1))}
      ${sigCell(sigs[2]?.name || d.namaPelaksana2 || '', sigs[2]?.role || d.jabatanPelaksana2 || '', sigAt(2))}
    </tr>
  </table>
  <p class="hba-mengetahui">Mengetahui</p>
  <table class="hba-sigtable">
    <tr>
      ${sigCell(sigs[3]?.name || d.namaMengetahui1 || '', sigs[3]?.role || d.jabatanMengetahui1 || '', sigAt(3))}
      ${sigCell(sigs[4]?.name || d.namaMengetahui2 || '', sigs[4]?.role || d.jabatanMengetahui2 || '', sigAt(4))}
    </tr>
  </table>
  ${exportHtml}
  ${
    foto.length > 0
      ? `<div class="hba-dok">
    ${logoHtml}
    <p class="hba-dok-title">DOKUMENTASI</p>
    <p style="margin:0;">${escapeHtml(formatTanggalPanjangId(d.dokumentasiTanggal || d.tanggalUji))}</p>
    <table class="hba-foto">
      ${foto
        .map((src, idx) =>
          idx % 2 === 0
            ? `<tr><td><img src="${src}" alt="Dokumentasi uji hydrant ${idx + 1}" /></td><td>${foto[idx + 1] ? `<img src="${foto[idx + 1]}" alt="Dokumentasi uji hydrant ${idx + 2}" />` : ''}</td></tr>`
            : ''
        )
        .join('\n      ')}
    </table>
  </div>`
      : ''
  }
</div>
</body>
</html>`;
}


/** Halaman DOKUMENTASI foto checklist (sesudah lembar checklist). */
export function buildDocumentationPhotosHtml(report: PrintableReportData): string {
  const photos = (report.documentationPhotos ?? []).filter((ph) => ph.dataUrl);
  if (photos.length === 0) return '';
  const cells = photos
    .map(
      (ph, idx) => `<td style="width:50%;padding:6px;vertical-align:top;">
        <img src="${ph.dataUrl}" alt="Foto dokumentasi ${idx + 1}" style="width:100%;height:250px;object-fit:cover;display:block;border:1px solid #cbd5e1;" />
        <p style="margin:4px 0 0 0;font-size:8.5pt;color:#475569;">${idx + 1}. ${escapeHtml(ph.caption || ph.fileName || 'Foto dokumentasi')}</p>
      </td>`
    )
    .join('');
  const rows: string[] = [];
  const cellList = cells.split('</td>').filter(Boolean).map((c) => `${c}</td>`);
  for (let i = 0; i < cellList.length; i += 2) {
    rows.push(`<tr>${cellList[i]}${cellList[i + 1] ?? '<td style="width:50%;"></td>'}</tr>`);
  }
  return `<div style="page-break-before:always;break-before:page;margin-top:28px;font-family:Arial,Helvetica,sans-serif;color:#000;">
    <p style="text-align:center;font-size:12.5pt;font-weight:bold;margin:0 0 6px 0;">DOKUMENTASI</p>
    <p style="text-align:center;font-size:9pt;color:#475569;margin:0 0 12px 0;">Foto dokumentasi pengisian checklist — ${escapeHtml(report.title)}</p>
    <table style="width:100%;border-collapse:collapse;table-layout:fixed;">${rows.join('')}</table>
  </div>`;
}

function withDocumentationPhotos(html: string, report: PrintableReportData): string {
  const section = buildDocumentationPhotosHtml(report);
  if (!section) return html;
  return html.includes('</body>')
    ? html.replace('</body>', `${section}</body>`)
    : `${html}${section}`;
}

export function buildOfficialDocumentMarkup(
  report: PrintableReportData,
  customLogoUrl?: string | null,
  customTitle?: string,
  forWord = false,
  options?: {
    templateStyle?: ReportTemplateStyle;
    totalRowCount?: number;
  }
): string {
  if (report.mcfaBeritaAcara) {
    return buildMcfaBeritaAcaraMarkup(report, customLogoUrl, forWord);
  }
  if (report.disasterDrillReport) {
    return buildDisasterDrillReportMarkup(report, customLogoUrl, forWord);
  }
  if (report.tanggaDarurat) {
    return withDocumentationPhotos(buildTanggaDaruratMarkup(report, customLogoUrl, forWord), report);
  }
  if (report.mkkgAudit) {
    return buildMkkgAuditMarkup(report, customLogoUrl, forWord);
  }
  if (report.hydrantBeritaAcara) {
    return buildHydrantBeritaAcaraMarkup(report, customLogoUrl, forWord);
  }
  if (report.workPermitForm) {
    return buildWorkPermitFormMarkup(
      report.workPermitForm,
      report.documentNumber ?? '',
      customLogoUrl,
      { exporter: report.exporterSignature, verifier: report.verifierSignature },
      forWord
    );
  }
  if (report.pcraFrm021Form) {
    return buildPcraFrm021FormMarkup(
      report.pcraFrm021Form,
      report.documentNumber ?? '',
      customLogoUrl,
      { exporter: report.exporterSignature, verifier: report.verifierSignature },
      forWord
    );
  }
  if (report.pascaBencanaForm) {
    return buildPascaBencanaFormMarkup(
      report.pascaBencanaForm,
      report.documentNumber ?? '',
      customLogoUrl,
      { exporter: report.exporterSignature, verifier: report.verifierSignature },
      forWord
    );
  }
  if (report.emergencyCallLift) {
    const [py, pm] = report.emergencyCallLift.periode.split('-').map(Number);
    let verification: {
      verifiedBy?: string;
      verifiedAt?: string;
      unitHead?: { name: string; title: string; signedAt: string; signatureDataUrl?: string };
      kadept?: { name: string; title: string; signedAt: string; signatureDataUrl?: string };
    } | null = null;
    try {
      const raw =
        typeof window !== 'undefined'
          ? window.localStorage.getItem('mhkn_hse_portal_store_v1')
          : null;
      const parsed = raw ? (JSON.parse(raw) as { checklistVerifications?: Record<string, unknown> }) : null;
      const entry = parsed?.checklistVerifications?.[
        `emergency-call-lift:${py}-${pm}`
      ] as typeof verification;
      verification = entry ?? null;
    } catch {
      verification = null;
    }
    const staged = verification
      ? {
          unitHead: verification.unitHead
            ? {
                ...verification.unitHead,
                signedAt: new Date(verification.unitHead.signedAt).toLocaleString('id-ID'),
              }
            : verification.verifiedBy
              ? {
                  name: verification.verifiedBy,
                  title: 'Unit Head HSE',
                  signedAt: verification.verifiedAt ? new Date(verification.verifiedAt).toLocaleString('id-ID') : '',
                }
              : null,
          kadept: verification.kadept
            ? {
                ...verification.kadept,
                signedAt: new Date(verification.kadept.signedAt).toLocaleString('id-ID'),
              }
            : null,
        }
      : undefined;
    return withDocumentationPhotos(
      buildEmergencyCallLiftMarkup(
        report.emergencyCallLift,
        report.documentNumber ?? '',
        customLogoUrl,
        { exporter: report.exporterSignature, verifier: report.verifierSignature },
        forWord,
        staged
      ),
      report
    );
  }
  const finalTitle = customTitle?.trim() || report.title;
  const resolvedLogoSrc = customLogoUrl || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  const templateStyle: ReportTemplateStyle = options?.templateStyle ?? 'lengkap';
  const totalRowCount = options?.totalRowCount ?? report.rows.length;
  const sigs = report.hideSignatories
    ? []
    : report.signatories && report.signatories.length > 0
      ? report.signatories
      : DEFAULT_REPORT_SIGNATORIES;

  const isWide = report.headers.length > 7;
  const logoMarkup = `<img src="${escapeHtml(resolvedLogoSrc)}" alt="Logo Resmi Mayapada Hospital Kuningan (MHKN)" width="135" style="height:34px;width:auto;max-width:148px;object-fit:contain;display:block;" />`;

  const htmlOpen = forWord
    ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">`
    : `<!doctype html>\n<html lang="id">`;

  const wordPageCss = forWord
    ? isWide
      ? `@page Section1 { size: 29.7cm 21.0cm; mso-page-orientation: landscape; margin: 1.2cm; } div.Section1 { page: Section1; }`
      : `@page Section1 { size: 21.0cm 29.7cm; mso-page-orientation: portrait; margin: 1.3cm; } div.Section1 { page: Section1; }`
    : '';

  const metaHtml =
    report.metaLines && report.metaLines.length > 0
      ? `<p class="meta-strip">${report.metaLines
          .map((line) => `<span class="meta-item">${escapeHtml(line)}</span>`)
          .join('&nbsp;&nbsp;&nbsp;&nbsp;')}</p>`
      : '';

  const ringkasNoteHtml =
    templateStyle === 'ringkas' && totalRowCount > report.rows.length
      ? `<p class="ringkas-note">Menampilkan ${report.rows.length} baris teratas dari ${totalRowCount} total data (pilih template Lengkap untuk seluruh baris).</p>`
      : '';

  const exportSignatureEntriesHtml: { role: string; sig: NonNullable<PrintableReportData['exporterSignature']> }[] = [];
  if (report.exporterSignature) {
    exportSignatureEntriesHtml.push({ role: 'Di-export dan ditandatangani oleh', sig: report.exporterSignature });
  }
  if (report.verifierSignature) {
    exportSignatureEntriesHtml.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: report.verifierSignature });
  }
  const exportSignatureHtml =
    exportSignatureEntriesHtml.length === 0
      ? ''
      : `<div style="margin-top:28px;">
      <p style="font-weight:bold;color:#003B73;font-size:10.5pt;">Tanda Tangan Export</p>
      ${exportSignatureEntriesHtml
        .map(
          ({ role, sig }) => `<div style="margin-top:14px;">
        <p style="color:#475569;font-size:9pt;">${escapeHtml(role)}:</p>
        ${sig.signatureDataUrl ? `<img src="${sig.signatureDataUrl}" style="width:190px;height:60px;object-fit:contain;" />` : '<div style="height:48px;"></div>'}
        <p style="border-top:1px solid #94A3B8;width:220px;padding-top:5px;font-weight:bold;color:#0F172A;font-size:9.5pt;">${escapeHtml(sig.name)}</p>
        ${sig.title ? `<p style="color:#64748B;font-size:8.5pt;">${escapeHtml(sig.title)}</p>` : ''}
        <p style="color:#64748B;font-size:8.5pt;">Ditandatangani: ${escapeHtml(sig.signedAt)}</p>
      </div>`
        )
        .join('')}
    </div>`;

  const verificationBoxHtml =
    templateStyle === 'lampiran' && !report.hidePengesahan
      ? `<table class="verify-box">
          <tr>
            <td>
              <p class="verify-title">${escapeHtml(REPORT_VERIFICATION_NOTE_TITLE)}</p>
              <p class="verify-body">${escapeHtml(REPORT_VERIFICATION_NOTE_BODY)}</p>
            </td>
          </tr>
        </table>`
      : '';

  const sigColWidth = `${Math.floor(100 / Math.max(1, sigs.length))}%`;

  return withDocumentationPhotos(`${htmlOpen}
<head>
<meta charset="utf-8" />
<title>${escapeHtml(finalTitle)} — Mayapada Hospital Kuningan (MHKN)</title>
<style>
  ${wordPageCss}
  body { font-family: 'Public Sans', Calibri, Arial, sans-serif; color: #0f172a; margin: ${forWord ? '0' : '24px'}; font-size: 9.5pt; background: #ffffff; }
  table { border-collapse: collapse; width: 100%; }
  .letterhead { width: 100%; border-bottom: 2px solid #0054A6; margin-bottom: 0; }
  .brand-title { font-size: 10.5pt; font-weight: bold; color: #0054A6; text-transform: uppercase; letter-spacing: 0.3px; margin: 0; }
  .brand-sub { font-size: 8.5pt; color: #475569; margin: 1px 0 0 0; }
  .brand-addr { font-size: 8pt; color: #64748b; margin: 1px 0 0 0; }
  .accent-wrap { margin-top: 5px; margin-bottom: 8px; }
  .accent-bar { width: 80px; height: 3px; background-color: #00A651; border-radius: 3px; font-size: 1px; line-height: 3px; }
  .report-title { font-size: 12pt; font-weight: bold; color: #0f172a; margin: 0 0 3px 0; }
  .meta-strip { font-size: 8.5pt; font-weight: 500; color: #334155; margin: 0 0 6px 0; line-height: 1.35; }
  .meta-item { display: inline-block; margin-right: 12px; }
  .data-table { width: 100%; border-collapse: collapse; border: 1px solid #94A3B8; font-size: ${report.headers.length > 9 ? '8pt' : '8.8pt'}; margin-top: 6px; }
  .data-table thead { display: table-header-group; }
  .data-table tr { break-inside: avoid; page-break-inside: avoid; }
  .data-table th { background: #EEF5FC; color: #003B73; border: 1px solid #94A3B8; border-top: 1.5px solid #0054A6; border-bottom: 1.5px solid #0054A6; padding: ${report.headers.length > 9 ? '6px 5px' : '7px 6px'}; text-align: left; font-weight: bold; }
  .data-table td { border: 1px solid #94A3B8; padding: ${report.headers.length > 9 ? '5px 5px' : '6px 6px'}; vertical-align: top; color: #1E293B; white-space: pre-line; }
  .data-table td.first-col { font-family: Consolas, 'Courier New', monospace; font-weight: 600; white-space: nowrap; }
  .ringkas-note { font-size: 8.5pt; font-style: italic; color: #64748B; margin: 6px 0 0 0; }
  .verify-box { width: 100%; margin-top: 12px; background: #F8FAFC; border: 1px solid #E2E8F0; }
  .verify-box td { padding: 10px 12px; }
  .verify-title { font-size: 9pt; font-weight: bold; color: #0054A6; margin: 0 0 3px 0; }
  .verify-body { font-size: 8.5pt; color: #334155; margin: 0; line-height: 1.4; }
  .sigs-table { width: ${sigs.length === 2 ? '72%' : '100%'}; margin: 24px auto 0 auto; text-align: center; font-size: 8.8pt; }
  .sigs-table td { width: ${sigColWidth}; padding: 0 30px; vertical-align: top; }
  .sig-heading { color: #475569; margin: 0 10px; }
  .sig-space { height: 42px; }
  .sig-name { border-top: 1px solid #94A3B8; padding-top: 5px; font-weight: bold; color: #0F172A; margin: 0 10px; }
  .sig-role { color: #64748B; font-size: 8pt; margin: 2px 10px 0 10px; }
</style>
</head>
<body>
<div class="Section1">
  <table class="letterhead">
    <tr>
      <td style="width:155px;vertical-align:middle;padding-bottom:10px;">
        ${logoMarkup}
      </td>
      <td style="vertical-align:middle;border-left:1px solid #E2E8F0;padding-left:12px;padding-bottom:10px;">
        <p class="brand-title">Mayapada Hospital Kuningan (MHKN)</p>
        <p class="brand-sub">Unit Health Safety Environment (HSE)</p>
        <p class="brand-addr">Jl. H.R. Rasuna Said Kav. C-17, Karet Kuningan, Jakarta Selatan</p>
      </td>
    </tr>
  </table>
  <div class="accent-wrap"><div class="accent-bar">&nbsp;</div></div>
  <h2 class="report-title">${escapeHtml(finalTitle)}</h2>
  ${metaHtml}
  <table class="data-table">
    <thead>
      <tr>${report.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
    </thead>
    <tbody>
      ${report.rows
        .map(
          (r) =>
            `<tr>${r
              .map(
                (c, cIdx) =>
                  `<td${cIdx === 0 ? ' class="first-col"' : ''}>${escapeHtml(c)}</td>`
              )
              .join('')}</tr>`
        )
        .join('')}
    </tbody>
  </table>
  ${ringkasNoteHtml}
  ${verificationBoxHtml}
  <table class="sigs-table">
    <tr>
      ${sigs
        .map(
          (s) => `
      <td>
        <p class="sig-heading">${escapeHtml(s.heading)}</p>
        <div class="sig-space">&nbsp;</div>
        <p class="sig-name">${escapeHtml(s.name)}</p>
        <p class="sig-role">${escapeHtml(s.role)}</p>
      </td>`
        )
        .join('')}
    </tr>
  </table>
  ${exportSignatureHtml}
</div>
</body>
</html>`, report);
}

/**
 * Generate a genuine Microsoft Word (.docx) report visually matching the PDF preview.
 */
export async function downloadWordReport(
  report: PrintableReportData,
  customLogoUrl?: string | null,
  customTitle?: string,
  options?: {
    templateStyle?: ReportTemplateStyle;
    totalRowCount?: number;
  }
): Promise<void> {
  const pngLogo = await resolvePngLogoDataUrl(customLogoUrl);
  const { downloadGeneralReportDocx } = await import('./wordExportHelpers');
  await downloadGeneralReportDocx(report, pngLogo, {
    customTitle,
    templateStyle: options?.templateStyle,
    totalRowCount: options?.totalRowCount,
    defaultSignatories: DEFAULT_REPORT_SIGNATORIES,
    verificationTitle: REPORT_VERIFICATION_NOTE_TITLE,
    verificationBody: REPORT_VERIFICATION_NOTE_BODY,
  });
}

export async function downloadHtmlReport(
  report: PrintableReportData,
  customLogoUrl?: string | null,
  customTitle?: string,
  options?: {
    templateStyle?: ReportTemplateStyle;
    totalRowCount?: number;
  }
): Promise<void> {
  const pngLogo = await resolvePngLogoDataUrl(customLogoUrl);
  const html = buildOfficialDocumentMarkup(report, pngLogo, customTitle, false, options);
  triggerFileDownload(html, `${report.filenameBase}.html`, 'text/html;charset=utf-8;');
}

export function buildRecordsReport(
  title: string,
  subtitle: string,
  records: HseRecord[],
  preparedBy: string,
  filenameBase: string
): PrintableReportData {
  const compliantCount = records.filter((r) => r.status === 'Sesuai' || r.status === 'Selesai').length;
  const pct = records.length > 0 ? Math.round((compliantCount / records.length) * 100) : 100;

  return {
    title,
    subtitle,
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase,
    summaryMetrics: [
      { label: 'Total Data Tercatat', value: String(records.length) },
      { label: 'Status Sesuai / Selesai', value: String(compliantCount) },
      { label: 'Tingkat Kepatuhan', value: `${pct}%` },
    ],
    headers: [
      'Kode',
      'Kategori',
      'Judul Laporan / Kegiatan',
      'Lokasi / Unit',
      'Tanggal',
      'Status',
      'Nilai / Pengukuran',
      'PIC',
      'Penandatangan Pengisi',
      'Catatan',
    ],
    rows: records.map((r) => [
      r.code,
      r.subCategory,
      r.reportTitle || r.title,
      r.location,
      r.date,
      r.status,
      r.numericValue !== undefined
        ? `${r.numericValue} ${r.numericUnit ?? ''}${r.secondaryValue !== undefined ? ` (${r.secondaryLabel ?? 'Lainnya'}: ${r.secondaryValue})` : ''}`.trim()
        : '-',
      r.pic,
      r.pengisi?.name
        ? `${r.pengisi.name} — ${r.pengisi.unit}${r.pengisi.signatureDataUrl ? ' (bertanda tangan)' : ' (tanda tangan menyusul)'}`
        : '-',
      [r.attachment?.fileName ? `Lampiran: ${r.attachment.fileName}` : '', r.rcaSummary, r.notes]
        .filter(Boolean)
        .join(' | ') || '-',
    ]),
  };
}

export function buildIncidentsReport(
  incidents: IncidentReport[],
  preparedBy: string
): PrintableReportData {
  const closed = incidents.filter((i) => i.overallStatus === 'Terverifikasi Lengkap').length;
  const high = incidents.filter((i) => i.severity === 'Tinggi' || i.severity === 'Kritis').length;

  return {
    title: 'Laporan Kecelakaan Kerja (KAK) & Penyakit Akibat Kerja (PAK)',
    subtitle: '',
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `laporan-insiden-kak-pak-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Laporan Insiden', value: String(incidents.length) },
      { label: 'Terverifikasi Lengkap', value: String(closed) },
      { label: 'Keparahan Tinggi / Kritis', value: String(high) },
    ],
    headers: [
      'Kode Insiden',
      'Kategori',
      'Keparahan',
      'Judul Laporan Insiden',
      'Lokasi',
      'Pelapor & Unit',
      'Waktu Kejadian',
      'Status Keseluruhan',
      'Status Verifikasi Unit',
      'Tindakan Segera',
    ],
    rows: incidents.map((inc) => [
      inc.code,
      inc.category,
      inc.severity,
      inc.reportTitle || inc.title,
      inc.location,
      `${inc.reporterName} (${inc.unitPelapor})`,
      new Date(inc.occurredAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }),
      inc.overallStatus,
      inc.verifications.map((v) => `${v.unit}: ${v.status}`).join(' | '),
      inc.immediateAction,
    ]),
  };
}

export function buildSingleWorkAccidentReport(
  incident: IncidentReport,
  preparedBy: string
): PrintableReportData {
  const f = resolveWorkAccidentFormData(incident);
  // Penandatanganan PPI & QRM hanya untuk Pelaporan Insiden
  // Tertusuk Jarum; insiden umum cukup Diketahui Oleh Unit HSE.
  const isNeedlestick = resolveIncidentType(incident) === 'tertusuk_jarum';
  const slug = incident.code.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return {
    title: `FORMULIR PELAPORAN KECELAKAAN KERJA — ${incident.code}`,
    subtitle: `No. Dokumen: ${f.docCode} · Mayapada Hospital Kuningan (MHKN)`,
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `formulir-kecelakaan-kerja-${slug}`,
    summaryMetrics: [
      { label: 'No. Dokumen', value: f.docCode },
      { label: 'Kode Laporan', value: incident.code },
      { label: 'Kategori', value: incident.category },
      { label: 'Tingkat Keparahan', value: incident.severity },
    ],
    headers: ['Bagian', 'Uraian Formulir', 'Isian Laporan'],
    rows: [
      ['I. DATA UMUM', '1. Nama', f.nama || '-'],
      ['I. DATA UMUM', '2. Tempat & Tanggal Lahir', f.tempatTanggalLahir || '-'],
      ['I. DATA UMUM', '3. Jenis Kelamin', f.jenisKelamin || '-'],
      ['I. DATA UMUM', '4. Umur', f.umur || '-'],
      ['I. DATA UMUM', '5. Lama Kerja', f.lamaKerja || '-'],
      ['I. DATA UMUM', '6. Unit Kerja/Bagian', f.unitKerjaBagian || '-'],
      ['I. DATA UMUM', '7. Status Korban', formatVictimStatusLabel(f)],
      ['I. DATA UMUM', 'Pembiayaan', f.pembiayaan || '-'],
      [
        'RINCIAN KEJADIAN',
        '1a. Tanggal dan waktu lapor',
        `${formatIndonesianDateShort(f.tanggalLapor)}${f.jamLapor ? ` · Jam ${f.jamLapor}` : ''}`,
      ],
      [
        'RINCIAN KEJADIAN',
        '1b. Tanggal dan waktu kejadian',
        `${formatIndonesianDateShort(f.tanggalKejadian)}${f.jamKejadian ? ` · Jam ${f.jamKejadian}` : ''}`,
      ],
      ['RINCIAN KEJADIAN', '2. Lokasi kejadian kecelakaan', f.lokasiKejadian || '-'],
      ['RINCIAN KEJADIAN', '3. Jenis insiden/kecelakaan kerja', f.jenisInsidenLingkup || '-'],
      ['RINCIAN KEJADIAN', '4.I. Jenis pekerjaan (Kecelakaan Kerja)', f.jenisPekerjaanKecelakaan || '-'],
      ['RINCIAN KEJADIAN', '4.II. Bahan Paparan', f.bahanPaparan || '-'],
      ['RINCIAN KEJADIAN', '4.III. Sumber Paparan memiliki infeksi', f.sumberPaparanInfeksi || '-'],
      ['HALAMAN 2', '5. Kronologis insiden/kecelakaan kerja', f.kronologis || '-'],
      [
        'HALAMAN 2',
        '6. Orang pertama yang melaporkan insiden',
        [f.pelaporPertamaKategori, f.pelaporPertamaKeterangan].filter(Boolean).join(' — ') || '-',
      ],
      ['HALAMAN 2', '7a. Akibat pada Petugas', f.akibatPetugas || '-'],
      ['HALAMAN 2', '7b. Kerusakan asset (Gedung, peralatan, sarana prasarana)', f.kerusakanAsset || '-'],
      ['HALAMAN 2', '7c. Kerusakan lingkungan rumah sakit', f.kerusakanLingkungan || '-'],
      ['HALAMAN 2', '8a. Pertolongan pertama pada korban', f.pertolonganPertama || '-'],
      ['HALAMAN 2', '8b. Tindakan dilakukan oleh', f.tindakanOleh || '-'],
      ['HALAMAN 2', '8c. Hasil Tindakan yang dilakukan', f.hasilTindakan || '-'],
      ['HALAMAN 2', '9. Sering terjadi di unit kerja lain', f.seringTerjadiDiUnitLain || '-'],
      ['HALAMAN 2', '10. Next Follow Up', f.nextFollowUp || '-'],
      [
        'PENGESAHAN',
        'Pembuat laporan',
        `${f.pembuatLaporanNama || '-'} (TTD: ${f.pembuatLaporanTtd || '-'}, Tgl: ${formatIndonesianDateShort(f.pembuatLaporanTanggal)})`,
      ],
      [
        'PENGESAHAN',
        'Penerima laporan',
        `${f.penerimaLaporanNama || '-'} (TTD: ${f.penerimaLaporanTtd || '-'}, Tgl: ${formatIndonesianDateShort(f.penerimaLaporanTanggal)})`,
      ],
      [
        'PENGESAHAN',
        'Diketahui Oleh',
        `${f.kotaPengesahan || 'Jakarta'}, ${formatIndonesianDateShort(f.tanggalPengesahan)} — ${f.diketahuiOlehNama ? `${f.diketahuiOlehNama} (${f.diketahuiOlehJabatan || 'Unit Head HSE'})` : f.diketahuiOlehJabatan || 'Unit Head HSE'}`,
      ],
    ],
    signatories: [
      {
        heading: 'Pembuat laporan,',
        name: f.pembuatLaporanNama || incident.reporterName,
        role: f.unitKerjaBagian || incident.unitPelapor,
      },
      {
        heading: 'Penerima laporan,',
        name: f.penerimaLaporanNama || '....................................',
        role: 'Unit HSE / Penerima Laporan',
      },
      {
        heading: 'Diketahui Oleh (Unit HSE),',
        name: f.diketahuiOlehNama || '....................................',
        role: f.diketahuiOlehJabatan || 'Unit Head HSE',
        signatureDataUrl: f.diketahuiOlehTtd,
      },
      ...(isNeedlestick
        ? [
            {
              heading: 'Diketahui Oleh (Unit PPI),',
              name: f.ppiNama || '....................................',
              role: 'Unit PPI',
              signatureDataUrl: f.ppiTtd,
            },
            {
              heading: 'Diketahui Oleh (Unit QRM),',
              name: f.qrmNama || '....................................',
              role: 'Unit QRM',
              signatureDataUrl: f.qrmTtd,
            },
          ]
        : []),
    ],
  };
}

export function buildB3SpillReport(
  incident: IncidentReport,
  preparedBy: string
): PrintableReportData {
  const b3 = resolveB3SpillFormData(incident);
  const slug = incident.code.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const jenisKejadianText = [
    ...b3.jenisKejadian.filter((k) => k !== 'Lain-Lain'),
    b3.jenisKejadian.includes('Lain-Lain')
      ? `Lain-Lain${b3.jenisKejadianLainnya ? ` (${b3.jenisKejadianLainnya})` : ''}`
      : '',
  ]
    .filter(Boolean)
    .join(', ');

  return {
    title: `FORMULIR LAPORAN INVESTIGASI KEJADIAN TUMPAHAN B3 DAN LIMBAH B3 — ${incident.code}`,
    subtitle: `No. Dokumen: ${b3.docCode || B3_SPILL_DOC_CODE} · Mayapada Hospital Kuningan (MHKN)`,
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `formulir-tumpahan-b3-${slug}`,
    summaryMetrics: [
      { label: 'No. Dokumen', value: b3.docCode || B3_SPILL_DOC_CODE },
      { label: 'Kode Laporan', value: incident.code },
      { label: 'Nama B3 / Limbah B3', value: b3.namaB3Limbah || '-' },
      { label: 'Lokasi', value: b3.lokasi || incident.location },
    ],
    headers: ['Bagian', 'Uraian Formulir', 'Isian Laporan'],
    rows: [
      ['HEADER', 'Laporan Insiden Umum No.', b3.nomorInsidenUmum || '-'],
      ['DATA PELAPOR', 'Nama', b3.namaPelapor || '-'],
      ['DATA PELAPOR', 'Departemen/Unit', b3.departemenUnit || '-'],
      [
        'RINCIAN KEJADIAN',
        'Tanggal & Jam',
        `${formatIndonesianDateShort(b3.tanggal)}${b3.jam ? ` · Jam ${b3.jam}` : ''}`,
      ],
      ['RINCIAN KEJADIAN', 'Lokasi', b3.lokasi || '-'],
      ['RINCIAN KEJADIAN', 'Nama B3/Limbah B3', b3.namaB3Limbah || '-'],
      ['RINCIAN KEJADIAN', 'Jenis B3/Limbah B3', b3.jenisB3.join(', ') || '-'],
      ['RINCIAN KEJADIAN', 'Jenis Kejadian', jenisKejadianText || '-'],
      ['RINCIAN KEJADIAN', 'Apakah tumpahan mengenai seseorang', b3.mengenaiSeseorang || '-'],
      [
        'RINCIAN KEJADIAN',
        'Apakah kejadian pernah terjadi sebelumnya',
        b3.pernahTerjadiSebelumnya || '-',
      ],
      ['KRONOLOGIS', 'Uraian Kronologis', b3.kronologis || '-'],
      ['PENANGANAN KEJADIAN', 'Penanganan yang Dilakukan', b3.penangananKejadian || '-'],
    ],
    signatories: [
      {
        heading: 'Pembuat Laporan,',
        name: b3.pembuatNama || incident.reporterName,
        role: `Tanggal: ${formatIndonesianDateShort(b3.pembuatTanggal)}`,
      },
      {
        heading: 'Atasan Pelapor,',
        name: b3.atasanNama || '....................................',
        role: `Tanggal: ${formatIndonesianDateShort(b3.atasanTanggal)}`,
      },
      {
        heading: 'Penerima Laporan,',
        name: b3.penerimaNama || '....................................',
        role: `Tanggal: ${formatIndonesianDateShort(b3.penerimaTanggal)}`,
      },
      {
        heading: 'Mengetahui (Kepala Unit HSE),',
        name: b3.kepalaUnitHseNama || '....................................',
        role: 'Kepala Unit HSE',
        signatureDataUrl: b3.kepalaUnitHseTtd,
      },
      {
        heading: 'Mengetahui (Kepala Unit QRM),',
        name: b3.kepalaUnitQrmNama || '....................................',
        role: 'Kepala Unit QRM',
        signatureDataUrl: b3.kepalaUnitQrmTtd,
      },
    ],
  };
}

export function buildInvestigationDocumentReport(
  incident: IncidentReport,
  preparedBy: string
): PrintableReportData {
  const incType = resolveIncidentType(incident);
  const typeMeta = INCIDENT_TYPE_CATALOG[incType];
  const inv = incident.investigationReport;
  const slug = incident.code.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const rows: string[][] = [
    ['A. LAPORAN AWAL', 'Jenis Pelaporan Insiden', typeMeta.label],
    ['A. LAPORAN AWAL', 'Kode Insiden', incident.code],
    ['A. LAPORAN AWAL', 'Judul / Ringkasan Insiden', incident.reportTitle || incident.title],
    ['A. LAPORAN AWAL', 'Lokasi Kejadian', incident.location],
    ['A. LAPORAN AWAL', 'Pelapor & Unit', `${incident.reporterName} (${incident.unitPelapor})`],
    ['A. LAPORAN AWAL', 'Korban / Terdampak', incident.affectedPerson || '-'],
    [
      'A. LAPORAN AWAL',
      'Waktu Kejadian',
      new Date(incident.occurredAt).toLocaleString('id-ID', {
        dateStyle: 'long',
        timeStyle: 'short',
      }),
    ],
    ['A. LAPORAN AWAL', 'Kronologis Awal', incident.description],
    ['A. LAPORAN AWAL', 'Penanganan Awal di Lapangan', incident.immediateAction],
  ];

  if (incType === 'tertusuk_jarum' && incident.bloodCheck) {
    const bloodEval = evaluateBloodFollowUpStatus(incident.bloodCheck);
    const rounds = normalizeBloodCheckRounds(incident.bloodCheck);
    const labFiles = collectBloodCheckLabAttachments(incident.bloodCheck);
    rows.push([
      'B. CEK DARAH',
      'Pengecekan Darah Awal (Baseline)',
      `${incident.bloodCheck.initialCheckDone ? 'Selesai' : 'Belum'} (${formatIndonesianDateShort(incident.bloodCheck.initialCheckDate)}) — ${incident.bloodCheck.initialCheckResult || '-'}`,
    ]);
    for (const r of rounds) {
      rows.push([
        'B. CEK DARAH',
        r.label,
        r.resultStatus === 'Tidak Diperlukan'
          ? 'Tidak Diperlukan (Hasil Lab Sebelumnya Sudah Negatif)'
          : `Jadwal: ${formatIndonesianDateShort(r.dueDate)}${r.checkDate ? ` | Tgl Cek: ${formatIndonesianDateShort(r.checkDate)}` : ''} | Hasil: ${r.resultStatus}${r.resultNote ? ` — ${r.resultNote}` : ''}${r.labAttachment ? ` [Lab: ${r.labAttachment.fileName}]` : ''}`,
      ]);
    }
    rows.push(['B. CEK DARAH', 'Status Pemantauan Cek Darah', bloodEval.label]);
    if (incident.bloodCheck.k3NegativeVerified || incident.bloodCheck.k3EvaluationNote) {
      rows.push([
        'B. CEK DARAH',
        'Verifikasi & Evaluasi HSE (Hasil Negatif)',
        `${incident.bloodCheck.k3NegativeVerified ? `Terverifikasi oleh ${incident.bloodCheck.k3NegativeVerifiedBy || 'Unit HSE'}` : 'Belum Diverifikasi'}${incident.bloodCheck.k3EvaluationNote ? ` — ${incident.bloodCheck.k3EvaluationNote}` : ''}`,
      ]);
    }
    if (labFiles.length > 0) {
      rows.push([
        'B. CEK DARAH',
        'Lampiran Hasil Lab',
        labFiles.map((l) => `${l.roundLabel}: ${l.attachment.fileName}`).join('; '),
      ]);
    }
  }

  if (inv) {
    const pdca = resolveInvestigationPdca(inv);
    for (const f of inv.unitFindings) {
      rows.push([
        `C. INVESTIGASI ${displayInvestigationUnit(f.unit)}`,
        `Temuan ${displayInvestigationUnit(f.unit)} (${f.investigatorName})`,
        `${f.findings}${f.recommendation ? ` | Rekomendasi: ${f.recommendation}` : ''}`,
      ]);
    }
    rows.push(
      ['D. INVESTIGASI PDCA', '1. Plan (Perencanaan & Identifikasi Masalah)', pdca.plan || '-'],
      ['D. INVESTIGASI PDCA', '2. Do (Pelaksanaan Tindakan Perbaikan)', pdca.doAction || '-'],
      ['D. INVESTIGASI PDCA', '3. Check (Pemeriksaan & Evaluasi Efektivitas)', pdca.checkEvaluation || '-'],
      ['D. INVESTIGASI PDCA', '4. Action (Tindak Lanjut & Standardisasi)', pdca.actionFollowUp || '-']
    );
    if (inv.evidenceAttachments && inv.evidenceAttachments.length > 0) {
      rows.push([
        'D. BUKTI DOKUMENTASI',
        'Lampiran Foto / Bukti Investigasi',
        inv.evidenceAttachments.map((e) => e.caption || e.fileName).join('; '),
      ]);
    }
    rows.push([
      'E. VERIFIKASI HC',
      'Status Verifikasi Human Capital (HC)',
      `${inv.hcVerificationStatus}${inv.hcVerifiedBy ? ` oleh ${inv.hcVerifiedBy}` : ''}${inv.hcNote ? ` — ${inv.hcNote}` : ''}`,
    ]);
  }

  if (incident.investigationDeadline) {
    rows.unshift([
      'A. TENGGAT INVESTIGASI',
      'Deadline Tahap Investigasi (Unit HSE)',
      `${formatIndonesianDateShort(incident.investigationDeadline)}${incident.investigationDeadlineSetBy ? ` (Ditetapkan oleh ${incident.investigationDeadlineSetBy})` : ''}`,
    ]);
  }

  return {
    title: `LAPORAN HASIL INVESTIGASI — ${typeMeta.shortLabel.toUpperCase()} (${incident.code})`,
    subtitle: `No. Laporan Investigasi: ${inv?.reportNumber || `INV-${incident.code}`} · Tim Investigasi: ${typeMeta.investigatorsLabel}`,
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `laporan-investigasi-${slug}`,
    summaryMetrics: [
      { label: 'No. Laporan Investigasi', value: inv?.reportNumber || `INV-${incident.code}` },
      { label: 'Jenis Insiden', value: typeMeta.shortLabel },
      { label: 'Tim Investigasi', value: typeMeta.investigatorsLabel },
      {
        label: 'Status Verifikasi HC',
        value: inv?.hcVerificationStatus || 'Menunggu',
      },
    ],
    headers: ['Bagian', 'Uraian', 'Hasil & Keterangan'],
    rows,
    signatories: [
      {
        heading: 'Disusun oleh,',
        name: inv?.createdBy || incident.k3VerifiedBy || preparedBy,
        role: 'Unit Head HSE',
        signatureDataUrl: inv?.k3SignatureDataUrl,
      },
      // PPI hanya pada tertusuk jarum; QRM pada tertusuk jarum
      // (Unit QRM) dan tumpahan/paparan B3 (Kepala Unit QRM).
      ...(incType === 'tertusuk_jarum'
        ? [
            {
              heading: 'Mengetahui / Tim,',
              name: inv?.ppiSignedBy || '....................................',
              role: 'Unit PPI',
              signatureDataUrl: inv?.ppiSignatureDataUrl,
            },
          ]
        : []),
      ...(incType === 'tertusuk_jarum' || incType === 'tumpahan_b3'
        ? [
            {
              heading: 'Mengetahui / Tim,',
              name: inv?.qrmSignedBy || '....................................',
              role: incType === 'tumpahan_b3' ? 'Kepala Unit QRM' : 'Unit QRM',
              signatureDataUrl: inv?.qrmSignatureDataUrl,
            },
          ]
        : []),
      {
        heading: 'Diverifikasi oleh (Human Capital),',
        name: inv?.hcVerifiedBy || '....................................',
        role: `Human Capital (HC) · Status: ${inv?.hcVerificationStatus || 'Menunggu'}`,
        signatureDataUrl: inv?.hcSignatureDataUrl,
      },
    ],
  };
}

export function buildAparInventoryReport(
  units: AparUnit[],
  options: {
    floorLabel: string;
    preparedBy: string;
    /** Pengujian terakhir per id unit hydrant untuk kolom export. */
    latestTestByUnitId?: Record<string, string>;
  }
): PrintableReportData {
  const powder = units.filter((u) => u.jenis === 'POWDER').length;
  const co2 = units.filter((u) => u.jenis === 'CO2').length;
  const waterSpray = units.filter((u) => u.jenis === 'WATER SPRAY').length;
  const floorSlug = options.floorLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return {
    title:
      options.floorLabel === 'Semua Lantai'
        ? 'Data Inventaris APAR Mayapada Hospital Kuningan (MHKN)'
        : `Data Inventaris APAR MHKN — ${options.floorLabel}`,
    subtitle: '',
    metaLines: [
      'Unit : Proteksi Kebakaran (HSE)',
      `Cakupan : ${options.floorLabel}`,
      'PIC : Dedi Handoko',
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy: options.preparedBy,
    filenameBase: `data-inventaris-apar-${floorSlug}-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Unit APAR', value: String(units.length) },
      { label: 'POWDER / CO2', value: `${powder} / ${co2}` },
      { label: 'WATER SPRAY', value: String(waterSpray) },
    ],
    headers: ['NO', 'LANTAI', 'POSISI', 'JENIS', 'KAP (KG)', 'EXP', 'NOMOR', 'KETERANGAN'],
    rows: units.map((u, idx) => [
      String(idx + 1),
      u.lantai,
      u.posisi,
      u.jenis,
      String(u.kapasitasKg).replace('.', ','),
      u.expDate,
      u.nomor,
      u.keterangan?.trim() || '-',
    ]),
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildAparExpiryReport(
  items: {
    unit: AparUnit;
    formattedExp: string;
    countdownLabel: string;
    actionLabel: string;
  }[],
  options: {
    horizonLabel: string;
    preparedBy: string;
  }
): PrintableReportData {
  const powder = items.filter((i) => i.unit.jenis === 'POWDER').length;
  const co2 = items.filter((i) => i.unit.jenis === 'CO2').length;
  const waterSpray = items.filter((i) => i.unit.jenis === 'WATER SPRAY').length;

  return {
    title: `Daftar Pemantauan Kedaluwarsa & Jadwal Refill APAR (${options.horizonLabel})`,
    subtitle: '',
    metaLines: [
      'Unit : Proteksi Kebakaran (HSE)',
      `Rentang Pantau : ${options.horizonLabel}`,
      'PIC : Dedi Handoko',
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy: options.preparedBy,
    filenameBase: `jadwal-refill-apar-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Unit Dalam Pantauan', value: String(items.length) },
      { label: 'POWDER / CO2', value: `${powder} / ${co2}` },
      { label: 'WATER SPRAY', value: String(waterSpray) },
    ],
    headers: ['NO', 'NOMOR APAR', 'LANTAI / AREA', 'POSISI', 'JENIS', 'KAP (KG)', 'TGL EXP', 'SISA WAKTU', 'REKOMENDASI TINDAK LANJUT'],
    rows: items.map((item, idx) => [
      String(idx + 1),
      item.unit.nomor,
      item.unit.lantai,
      item.unit.posisi,
      item.unit.jenis,
      String(item.unit.kapasitasKg).replace('.', ','),
      item.formattedExp,
      item.countdownLabel,
      item.actionLabel,
    ]),
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildAparRekapReport(
  units: AparUnit[],
  preparedBy: string
): PrintableReportData {
  const rows: string[][] = APAR_FLOORS_ORDER.map((floor) => {
    const floorUnits = units.filter((u) => u.lantai === floor);
    const powder = floorUnits.filter((u) => u.jenis === 'POWDER').length;
    const co2 = floorUnits.filter((u) => u.jenis === 'CO2').length;
    const water = floorUnits.filter((u) => u.jenis === 'WATER SPRAY').length;
    const inspected = floorUnits.filter((u) => Object.keys(u.inspections ?? {}).length > 0).length;
    return [
      floor,
      String(floorUnits.length),
      String(powder),
      String(co2),
      String(water),
      `${inspected}/${floorUnits.length}`,
    ];
  });

  const totalPowder = units.filter((u) => u.jenis === 'POWDER').length;
  const totalCo2 = units.filter((u) => u.jenis === 'CO2').length;
  const totalWater = units.filter((u) => u.jenis === 'WATER SPRAY').length;
  const totalInspected = units.filter((u) => Object.keys(u.inspections ?? {}).length > 0).length;

  rows.push([
    'TOTAL',
    String(units.length),
    String(totalPowder),
    String(totalCo2),
    String(totalWater),
    `${totalInspected}/${units.length}`,
  ]);

  return {
    title: 'Rekapitulasi Inventaris APAR Mayapada Hospital Kuningan (MHKN)',
    subtitle: '',
    metaLines: ['Unit : Proteksi Kebakaran (HSE)', 'Tahun : 2026', 'PIC : Dedi Handoko'],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekapitulasi-apar-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Unit APAR', value: String(units.length) },
      { label: 'POWDER / CO2 / WATER SPRAY', value: `${totalPowder} / ${totalCo2} / ${totalWater}` },
      { label: 'Jumlah Area / Lantai', value: String(APAR_FLOORS_ORDER.length) },
    ],
    headers: ['LANTAI', 'JUMLAH APAR', 'POWDER', 'CO2', 'WATER SPRAY', 'TERINSPEKSI 2026'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildAparInspectionCardReport(
  unit: AparUnit,
  preparedBy: string
): PrintableReportData {
  const inspectedMonths = APAR_MONTHS.filter((m) => Boolean(unit.inspections?.[m]));
  const damagedCount = inspectedMonths.filter((m) => {
    const rec = unit.inspections?.[m];
    if (!rec) return false;
    return APAR_CHECK_ITEMS.some((item) => rec[item.key] === 'R');
  }).length;

  const tanggalRow = [
    'Tanggal Inspeksi',
    ...APAR_MONTHS.map((m) => unit.inspections?.[m]?.tanggalInspeksi || '-'),
  ];
  const itemRows = APAR_CHECK_ITEMS.map((item) => [
    item.label,
    ...APAR_MONTHS.map((m) => unit.inspections?.[m]?.[item.key] || '-'),
  ]);
  const parafRow = [
    'Petugas & TTD Digital',
    ...APAR_MONTHS.map((m) => {
      const rec = unit.inspections?.[m];
      if (!rec) return '-';
      const fullName = rec.inspectorName || rec.paraf || '-';
      const withTitle = `${fullName} — ${signerTitleOrDefault(rec.inspectorTitle)}`;
      return rec.signatureDataUrl ? `${withTitle} (TTD Digital)` : withTitle;
    }),
  ];
  const fotoRow = [
    'Bukti Foto',
    ...APAR_MONTHS.map((m) => (unit.inspections?.[m]?.evidencePhotoUrl ? 'Terlampir' : '-')),
  ];

  const nomorSlug = unit.nomor
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return {
    title: `Kartu Pemeriksaan APAR ${unit.year} — ${unit.nomor}`,
    subtitle: '',
    metaLines: [
      `Nomor : ${unit.nomor}`,
      `Barcode APAR : MHKN-APAR-${unit.nomor.trim().toUpperCase().replace(/\s+/g, '-')}`,
      `Jenis APAR : ${unit.jenis} (${unit.kapasitasKg} kg)`,
      `Lokasi : ${unit.posisi} - ${unit.lantai}`,
      `PIC : ${unit.pic}`,
      `Refill Date : ${unit.refillDate}`,
      `Exp Date : ${unit.expDate}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `kartu-pemeriksaan-apar-${nomorSlug}-${unit.year}`,
    summaryMetrics: [
      { label: 'Bulan Terinspeksi', value: `${inspectedMonths.length} / 12` },
      { label: 'Temuan Rusak (R)', value: String(damagedCount) },
      { label: 'Keterangan Tanda Cek', value: 'B=Baik · R=Rusak · T/A=Tidak Ada' },
    ],
    headers: ['ITEM CHECK', ...APAR_MONTHS],
    rows: [tanggalRow, ...itemRows, parafRow, fotoRow],
    documentationPhotos: APAR_MONTHS.flatMap((m) => {
      const rec = unit.inspections?.[m];
      if (!rec) return [];
      const list: (ChecklistDocumentationPhoto & { caption?: string })[] = [];
      if (rec.evidencePhotoUrl)
        list.push({ id: `apar-${m}-bukti`, fileName: rec.evidencePhotoName || 'Foto bukti', dataUrl: rec.evidencePhotoUrl, caption: `Bulan ${m} ${unit.year} — Foto bukti pemeriksaan APAR ${unit.nomor}` });
      for (const ph of rec.documentationPhotos ?? [])
        list.push({ ...ph, caption: `Bulan ${m} ${unit.year} — ${ph.fileName || 'Foto dokumentasi'}` });
      return list;
    }),
    signatories: [
      { heading: 'PIC Pemeriksaan,', name: unit.pic || 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildAparSpareInventoryReport(
  entries: AparSpareEntry[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...entries].sort((a, b) => a.no - b.no);
  const totalUnits = sorted.reduce((sum, e) => sum + e.jumlah, 0);
  const isiUnits = sorted
    .filter((e) => e.keterangan === 'ISI')
    .reduce((sum, e) => sum + e.jumlah, 0);
  const rusakUnits = sorted
    .filter((e) => e.keterangan === 'RUSAK')
    .reduce((sum, e) => sum + e.jumlah, 0);

  const rows: string[][] = sorted.map((e, idx) => [
    String(idx + 1),
    e.posisi,
    e.jenis,
    `${String(e.kapasitasKg).replace('.', ',')} KG`,
    e.expDate,
    String(e.jumlah),
    e.keterangan,
  ]);
  rows.push(['', 'TOTAL', '', '', '', String(totalUnits), `${isiUnits} ISI / ${rusakUnits} RUSAK`]);

  return {
    title: 'Data Inventaris APAR Cadangan (Gracia) — Mayapada Hospital Kuningan',
    subtitle: '',
    metaLines: [
      'Unit : Proteksi Kebakaran (HSE)',
      'Lokasi Penyimpanan : GWT BASEMEN',
      'PIC : Dedi Handoko',
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `data-inventaris-apar-cadangan-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total APAR Cadangan', value: String(totalUnits) },
      { label: 'Kondisi ISI (Siap Pakai)', value: String(isiUnits) },
      { label: 'Kondisi RUSAK', value: String(rusakUnits) },
    ],
    headers: ['NO', 'POSISI', 'JENIS', 'KAP (KG)', 'EXP', 'JUMLAH', 'KETERANGAN'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildHydrantInventoryReport(
  units: HydrantUnit[],
  options: {
    floorLabel: string;
    preparedBy: string;
  }
): PrintableReportData {
  const indoor = units.filter((u) => u.tipeBox === 'HYDRANT INDOOR').length;
  const outdoor = units.filter((u) => u.tipeBox === 'HYDRANT OUTDOOR').length;
  const floorSlug = options.floorLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return {
    title:
      options.floorLabel === 'Semua Lantai'
        ? 'Data Inventaris Hydrant Indoor dan Outdoor — Mayapada Hospital Kuningan'
        : `Data Inventaris Hydrant — ${options.floorLabel}`,
    subtitle: '',
    metaLines: [
      `Departemen : ${HYDRANT_DEFAULT_DEPARTMENT}`,
      `Kode Dokumen : ${HYDRANT_DOCUMENT_CODE}`,
      'Tahun : 2026',
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy: options.preparedBy,
    filenameBase: `data-inventaris-hydrant-${floorSlug}-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Unit Hydrant', value: String(units.length) },
      { label: 'Hydrant Indoor', value: String(indoor) },
      { label: 'Hydrant Outdoor', value: String(outdoor) },
    ],
    headers: ['NO', 'LANTAI / AREA', 'POSISI', 'JENIS', 'NOMOR', 'PIC', 'PENGUJIAN TERAKHIR', 'KETERANGAN'],
    rows: units.map((u, idx) => [
      String(idx + 1),
      u.lantai,
      u.lokasi,
      u.tipeBox,
      u.nomor,
      u.pic || 'Dedi Handoko',
      options.latestTestByUnitId?.[u.id] || 'Belum pernah diuji',
      u.keterangan?.trim() || '-',
    ]),
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildHydrantRekapReport(
  units: HydrantUnit[],
  preparedBy: string
): PrintableReportData {
  const rows: string[][] = HYDRANT_FLOORS_ORDER.map((floor) => {
    const floorUnits = units.filter((u) => u.lantai === floor);
    const indoor = floorUnits.filter((u) => u.tipeBox === 'HYDRANT INDOOR').length;
    const outdoor = floorUnits.filter((u) => u.tipeBox === 'HYDRANT OUTDOOR').length;
    const inspected = floorUnits.filter((u) => Object.keys(u.inspections ?? {}).length > 0).length;
    return [
      floor,
      String(indoor),
      String(outdoor),
      String(floorUnits.length),
      `${inspected}/${floorUnits.length}`,
    ];
  });

  const totalIndoor = units.filter((u) => u.tipeBox === 'HYDRANT INDOOR').length;
  const totalOutdoor = units.filter((u) => u.tipeBox === 'HYDRANT OUTDOOR').length;
  const totalInspected = units.filter((u) => Object.keys(u.inspections ?? {}).length > 0).length;

  rows.push([
    'TOTAL',
    String(totalIndoor),
    String(totalOutdoor),
    String(units.length),
    `${totalInspected}/${units.length}`,
  ]);

  return {
    title: 'Rekapitulasi Inventaris Hydrant Indoor & Outdoor — Mayapada Hospital Kuningan (MHKN)',
    subtitle: '',
    metaLines: [
      `Departemen : ${HYDRANT_DEFAULT_DEPARTMENT}`,
      `Kode Dokumen : ${HYDRANT_DOCUMENT_CODE}`,
      'Tahun : 2026',
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekapitulasi-hydrant-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Unit Hydrant', value: String(units.length) },
      { label: 'Indoor / Outdoor', value: `${totalIndoor} / ${totalOutdoor}` },
      { label: 'Jumlah Area / Lantai', value: String(HYDRANT_FLOORS_ORDER.length) },
    ],
    headers: ['LANTAI / AREA', 'INDOOR', 'OUTDOOR', 'JUMLAH', 'TERINSPEKSI 2026'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildHydrantInspectionCardReport(
  unit: HydrantUnit,
  preparedBy: string
): PrintableReportData {
  const inspectedMonths = APAR_MONTHS.filter((m) => Boolean(unit.inspections?.[m]));
  const damagedCount = inspectedMonths.filter((m) => {
    const rec = unit.inspections?.[m];
    if (!rec) return false;
    return HYDRANT_CHECK_ITEMS.some((item) => rec[item.key] === 'R');
  }).length;

  const tanggalRow = [
    'Tanggal Inspeksi',
    ...APAR_MONTHS.map((m) => unit.inspections?.[m]?.tanggalInspeksi || '-'),
  ];
  const itemRows = HYDRANT_CHECK_ITEMS.map((item) => [
    `${item.label} (${item.standard})`,
    ...APAR_MONTHS.map((m) => formatHydrantCheckSymbol(unit.inspections?.[m]?.[item.key]) || '-'),
  ]);
  const parafRow = [
    'Paraf & Nama (TTD Digital)',
    ...APAR_MONTHS.map((m) => {
      const rec = unit.inspections?.[m];
      if (!rec) return '-';
      const fullName = rec.inspectorName || rec.paraf || '-';
      const withTitle = `${fullName} — ${signerTitleOrDefault(rec.inspectorTitle)}`;
      return rec.signatureDataUrl ? `${withTitle} (TTD Digital)` : withTitle;
    }),
  ];
  const fotoRow = [
    'Bukti Foto',
    ...APAR_MONTHS.map((m) => (unit.inspections?.[m]?.evidencePhotoUrl ? 'Terlampir' : '-')),
  ];
  const ketRow = [
    'Keterangan',
    ...APAR_MONTHS.map((m) => unit.inspections?.[m]?.catatan?.trim() || '-'),
  ];

  const nomorSlug = unit.nomor
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return {
    title: `Checklist ${unit.tipeBox === 'HYDRANT INDOOR' ? 'Hydrant Box Indoor' : 'Hydrant Outdoor'} ${unit.year} — ${unit.nomor}`,
    subtitle: '',
    metaLines: [
      `Departemen : ${unit.departemen || HYDRANT_DEFAULT_DEPARTMENT}`,
      `Nomor : ${unit.nomor}`,
      `Barcode Hydrant : MHKN-HYD-${unit.nomor.trim().toUpperCase().replace(/\s+/g, '-')}`,
      `Lokasi : ${unit.lokasi}`,
      `Jenis : ${unit.tipeBox}`,
      `PIC : ${unit.pic}`,
      `Kode Dokumen : ${unit.documentCode || HYDRANT_DOCUMENT_CODE}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `checklist-hydrant-${nomorSlug}-${unit.year}`,
    summaryMetrics: [
      { label: 'Bulan Terinspeksi', value: `${inspectedMonths.length} / 12` },
      { label: 'Temuan Rusak (X)', value: String(damagedCount) },
      { label: 'Keterangan Tanda Cek', value: '✓=Kondisi Baik · X=Kondisi Rusak · T/A=Tidak Ada' },
    ],
    headers: ['ITEM CHECK (STANDAR)', ...APAR_MONTHS],
    rows: [tanggalRow, ...itemRows, parafRow, fotoRow, ketRow],
    documentationPhotos: APAR_MONTHS.flatMap((m) => {
      const rec = unit.inspections?.[m];
      if (!rec) return [];
      const list: (ChecklistDocumentationPhoto & { caption?: string })[] = [];
      if (rec.evidencePhotoUrl)
        list.push({ id: `hydrant-${m}-bukti`, fileName: rec.evidencePhotoName || 'Foto bukti', dataUrl: rec.evidencePhotoUrl, caption: `Bulan ${m} ${unit.year} — Foto bukti pemeriksaan Hydrant ${unit.nomor}` });
      for (const ph of rec.documentationPhotos ?? [])
        list.push({ ...ph, caption: `Bulan ${m} ${unit.year} — ${ph.fileName || 'Foto dokumentasi'}` });
      return list;
    }),
    signatories: [
      { heading: 'PIC Pemeriksaan,', name: unit.pic || 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildDomesticWasteLogbookReport(
  entries: DomesticWasteEntry[],
  options: {
    periodLabel: string;
    penanggungJawabTps: string;
    preparedBy: string;
  }
): PrintableReportData {
  const sum = (fn: (e: DomesticWasteEntry) => number | null) =>
    roundKg(entries.reduce((acc, e) => acc + (fn(e) ?? 0), 0));

  const totalKardus = sum((e) => e.kardusKg);
  const totalBotol = sum((e) => e.botolKg);
  const totalKertas = sum((e) => e.kertasKg);
  const totalLainnya = sum((e) => e.daurUlangLainnyaKg);
  const totalDaurUlang = roundKg(totalKardus + totalBotol + totalKertas + totalLainnya);
  const totalResidu = sum((e) => e.residuKg);
  const totalMudahTerurai = sum((e) => e.mudahTeruraiKg);
  const totalMasuk = roundKg(totalDaurUlang + totalResidu + totalMudahTerurai);
  const totalOlahDaurUlang = sum((e) => e.olahDaurUlangKg);
  const totalOlahResidu = sum((e) => e.olahResiduKg);
  const totalOlahMudahTerurai = sum((e) => e.olahMudahTeruraiKg);

  const periodSlug = options.periodLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const rows: string[][] = entries.map((e, idx) => [
    String(idx + 1),
    e.dateLabel,
    e.sumberSampah,
    formatKgId(e.kardusKg) || '-',
    formatKgId(e.botolKg) || '-',
    formatKgId(e.kertasKg) || '-',
    formatKgId(e.daurUlangLainnyaKg) || '-',
    formatKgId(e.residuKg) || '-',
    formatKgId(e.mudahTeruraiKg) || '-',
    e.petugas || '-',
    formatKgId(e.olahDaurUlangKg) || '-',
    formatKgId(e.olahResiduKg) || '-',
    formatKgId(e.olahMudahTeruraiKg) || '-',
  ]);

  rows.push([
    'TOTAL',
    `${entries.length} entri`,
    'Seluruh Sumber',
    formatKgId(totalKardus, false),
    formatKgId(totalBotol, false),
    formatKgId(totalKertas, false),
    formatKgId(totalLainnya, false),
    formatKgId(totalResidu, false),
    formatKgId(totalMudahTerurai, false),
    '-',
    formatKgId(totalOlahDaurUlang, false),
    formatKgId(totalOlahResidu, false),
    formatKgId(totalOlahMudahTerurai, false),
  ]);

  return {
    title: 'Formulir Pencatatan Harian Pengelolaan Sampah di TPS',
    subtitle: '',
    metaLines: [
      'Nama Perusahaan : Mayapada Hospital Kuningan (MHKN)',
      `Penanggung Jawab TPS : ${options.penanggungJawabTps || 'Unit Lingkungan (HSE)'}`,
      `Bulan dan Tahun : ${options.periodLabel}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy: options.preparedBy,
    filenameBase: `logbook-sampah-domestik-mhkn-${periodSlug || 'tps'}-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Sampah Masuk (Kg)', value: `${formatKgId(totalMasuk, false)} kg` },
      { label: 'Sampah Daur Ulang (Kg)', value: `${formatKgId(totalDaurUlang, false)} kg` },
      {
        label: 'Residu / Mudah Terurai (Kg)',
        value: `${formatKgId(totalResidu, false)} / ${formatKgId(totalMudahTerurai, false)} kg`,
      },
    ],
    headers: [
      'No (A)',
      'Hari & Tgl Masuk TPS (B)',
      'Sumber Sampah (C)',
      'Kardus Kg (D)',
      'Botol Kg (E)',
      'Kertas Kg (F)',
      'Daur Ulang Lainnya Kg (G)',
      'Residu Kg (H)',
      'Mudah Terurai Kg (I)',
      'Petugas Pencatat (J)',
      'Pengolahan Daur Ulang Kg (K)',
      'Pengolahan Residu Kg (L)',
      'Pengolahan Mudah Terurai Kg (M)',
    ],
    rows,
    signatories: [
      {
        heading: 'Penanggung Jawab TPS,',
        name: options.penanggungJawabTps || 'Unit Lingkungan',
        role: 'Unit Head HSE',
      },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSumatoInventoryReport(
  units: SumatoUnit[],
  options: { floorLabel: string; preparedBy: string }
): PrintableReportData {
  const totalKg = Math.round(units.reduce((acc, u) => acc + (u.kapasitasKg || 0), 0) * 100) / 100;
  const distinctFloors = new Set(units.map((u) => u.lantai)).size;
  const floorSlug = options.floorLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return {
    title:
      options.floorLabel === 'Semua Lantai'
        ? 'Data Inventaris APAR Sumato (SM-05) — Mayapada Hospital Kuningan'
        : `Data Inventaris APAR Sumato (SM-05) — ${options.floorLabel}`,
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) / FMSGA',
      `Cakupan Area : ${options.floorLabel}`,
      'Nama APAR & Media : SM-05 · Isi POWDER (0,5 kg)',
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy: options.preparedBy,
    filenameBase: `data-inventaris-apar-sumato-sm05-${floorSlug || 'mhkn'}-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Unit SM-05', value: String(units.length) },
      { label: 'Area / Lantai', value: String(distinctFloors) },
      {
        label: 'Total Kapasitas (POWDER)',
        value: `${totalKg.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} kg`,
      },
    ],
    headers: ['NO', 'LANTAI', 'POSISI', 'NAMA APAR', 'ISI / MEDIA', 'KAP (KG)', 'EXP', 'NOMOR', 'KETERANGAN'],
    rows: units.map((u, idx) => [
      String(idx + 1),
      u.lantai,
      u.posisi,
      u.namaApar?.trim() || 'SM-05',
      u.jenis && u.jenis !== 'SUMATO' ? u.jenis : 'POWDER',
      String(u.kapasitasKg),
      u.expDate || '-',
      u.nomor,
      u.keterangan?.trim() || '-',
    ]),
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSumatoRekapReport(
  units: SumatoUnit[],
  preparedBy: string
): PrintableReportData {
  const activeFloors = SUMATO_FLOORS_ORDER.filter((fl) => units.some((u) => u.lantai === fl));
  const extraFloors = Array.from(new Set(units.map((u) => u.lantai))).filter(
    (fl) => !activeFloors.includes(fl)
  );
  const floorList = [...activeFloors, ...extraFloors];

  const rows: string[][] = floorList.map((floor) => {
    const floorUnits = units.filter((u) => u.lantai === floor);
    const floorKg = Math.round(floorUnits.reduce((acc, u) => acc + (u.kapasitasKg || 0), 0) * 100) / 100;
    const expDates = Array.from(new Set(floorUnits.map((u) => u.expDate).filter(Boolean))).join(', ');
    return [
      floor,
      String(floorUnits.length),
      'SM-05 (POWDER)',
      `${floorKg.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} kg`,
      expDates || '-',
    ];
  });

  const totalKg = Math.round(units.reduce((acc, u) => acc + (u.kapasitasKg || 0), 0) * 100) / 100;
  rows.push([
    'TOTAL',
    String(units.length),
    'SM-05 (POWDER)',
    `${totalKg.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} kg`,
    '-',
  ]);

  return {
    title: 'Rekapitulasi Inventaris APAR Sumato (SM-05) — Mayapada Hospital Kuningan (MHKN)',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) / FMSGA',
      'Nama APAR & Media : SM-05 · Isi POWDER (0,5 kg)',
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekapitulasi-apar-sumato-sm05-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Unit SM-05', value: String(units.length) },
      { label: 'Jumlah Lantai / Area', value: String(floorList.length) },
      {
        label: 'Total Kapasitas (POWDER)',
        value: `${totalKg.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} kg`,
      },
    ],
    headers: ['LANTAI', 'JUMLAH UNIT', 'NAMA APAR & ISI', 'TOTAL KAPASITAS', 'MASA BERLAKU (EXP)'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildKotakK3InventoryReport(
  units: KotakK3Unit[],
  options: { floorLabel: string; preparedBy: string }
): PrintableReportData {
  const totalEquipmentQty = units.reduce(
    (sum, u) => sum + u.items.reduce((acc, it) => acc + it.jumlah, 0),
    0
  );
  const centralCount = units.filter((u) => u.jenisBox === 'BOX K3 CENTRAL').length;
  const issueItems = units.reduce(
    (sum, u) => sum + u.items.filter((it) => it.keterangan !== 'BAIK' || it.jumlah === 0).length,
    0
  );
  const floorSlug = options.floorLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const rows: string[][] = [];
  for (const unit of units) {
    unit.items.forEach((item, idx) => {
      rows.push([
        String(idx + 1),
        unit.lantai,
        unit.posisi,
        item.jenisAlat,
        unit.jenisBox,
        item.keterangan,
        String(item.jumlah),
        unit.nomor,
      ]);
    });
  }

  return {
    title:
      options.floorLabel === 'Semua Lantai'
        ? 'DATA INVENTARIS KOTAK K3 — MAYAPADA HOSPITAL KUNINGAN'
        : `DATA INVENTARIS KOTAK K3 MHKN — ${options.floorLabel}`,
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) / FMSGA',
      `Cakupan Area : ${options.floorLabel}`,
      'Tipe Proteksi : Kotak K3 Peralatan Tanggap Darurat (Inventaris)',
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy: options.preparedBy,
    filenameBase: `data-inventaris-kotak-k3-${floorSlug || 'mhkn'}-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Kotak K3', value: `${units.length} Box (${centralCount} Central)` },
      { label: 'Total Unit Peralatan', value: String(totalEquipmentQty) },
      { label: 'Item Kosong / Rusak', value: String(issueItems) },
    ],
    headers: ['NO', 'LANTAI', 'POSISI', 'JENIS ALAT', 'JENIS BOX', 'KET', 'JUMLAH', 'NOMOR'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildKotakK3RekapReport(
  units: KotakK3Unit[],
  preparedBy: string
): PrintableReportData {
  const summaryRows = summarizeKotakK3Equipment(units);
  const totalUnitAlat = summaryRows.reduce((acc, r) => acc + r.totalJumlah, 0);
  const activeFloors = KOTAK_K3_FLOORS_ORDER.filter((fl) => units.some((u) => u.lantai === fl));

  const rows: string[][] = summaryRows.map((row, idx) => [
    String(idx + 1),
    row.jenisAlat,
    String(row.boxCount),
    String(row.baikJumlah),
    row.issueCount > 0 ? `${row.issueCount} item kosong/rusak` : 'Semua Baik',
    String(row.totalJumlah),
  ]);

  rows.push([
    'TOTAL',
    `SELURUH PERALATAN (${units.length} KOTAK K3)`,
    String(units.length),
    String(summaryRows.reduce((acc, r) => acc + r.baikJumlah, 0)),
    '-',
    String(totalUnitAlat),
  ]);

  return {
    title: 'REKAPITULASI PERALATAN KOTAK K3 — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) / FMSGA',
      `Sebaran Area : ${activeFloors.length} Lantai / Area`,
      `Total Kotak K3 : ${units.length} Box`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekapitulasi-kotak-k3-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Kotak K3', value: `${units.length} Box` },
      { label: 'Jenis Peralatan', value: `${summaryRows.length} Jenis` },
      { label: 'Total Unit Peralatan', value: String(totalUnitAlat) },
    ],
    headers: ['NO', 'JENIS ALAT', 'JUMLAH BOX', 'KONDISI BAIK', 'CATATAN', 'TOTAL JUMLAH'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildWorkAccidentStats2026Report(
  incidents: IncidentReport[],
  preparedBy: string,
  year?: number
): PrintableReportData {
  // Jumlah pekerja per bulan dibaca sinkron dari store lokal agar ekspor
  // konsisten dengan tabel statistik di layar.
  const stats = computeWorkAccident2026Stats(
    incidents,
    readWorkAccidentWorkers(year),
    year
  );

  const rows: string[][] = stats.monthlyRows.map((row) => [
    row.monthUpper,
    String(row.workers),
    row.targetPctLabel,
    String(row.lr),
    String(row.lb),
    String(row.m),
    String(row.total),
    row.lrPctLabel,
    row.lbPctLabel,
    row.mPctLabel,
    row.totalPctLabel,
  ]);

  rows.push([
    'TOTAL',
    String(stats.totalWorkers),
    '0%',
    String(stats.lrCount),
    String(stats.lbCount),
    String(stats.mCount),
    String(stats.totalVictims),
    stats.lrPctLabel,
    stats.lbPctLabel,
    stats.mPctLabel,
    stats.totalPctLabel,
  ]);

  return {
    title: `LAPORAN STATISTIK KECELAKAAN KERJA ${stats.year} — P2K3 (Komite K3) MHKN`,
    subtitle: '',
    metaLines: [
      'Dokumen : Lampiran Form P2K3 (Komite K3) (Korban Kecelakaan Kerja)',
      `Periode : Januari – Desember ${stats.year}`,
      `Jumlah Pekerja : rata-rata ${stats.totalWorkers} orang per bulan (basis tahunan; rincian per bulan pada kolom JUMLAH PEKERJA) · Target : 0% (Zero Accident)`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `laporan-statistik-kecelakaan-kerja-${stats.year}-p2k3-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Korban', value: `${stats.totalVictims} orang (${stats.totalPctLabel})` },
      { label: 'Luka Ringan (LR)', value: `${stats.lrCount} (${stats.lrPctLabel})` },
      { label: 'Luka Berat (LB) / Meninggal (M)', value: `LB: ${stats.lbCount} · M: ${stats.mCount}` },
    ],
    headers: [
      'BULAN',
      'JUMLAH PEKERJA',
      'TARGET (%)',
      'LR',
      'LB',
      'M',
      'TOTAL',
      '% LR',
      '% LB',
      '% M',
      'HASIL',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildWorkAccidentVictimListReport(
  incidents: IncidentReport[],
  preparedBy: string
): PrintableReportData {
  const stats = computeWorkAccident2026Stats(
    incidents,
    readWorkAccidentWorkers()
  );

  const rows: string[][] = stats.chronologicalCases.map((inc, idx) => [
    String(idx + 1),
    resolveWorkerName(inc),
    resolveWorkerAgeLabel(inc),
    formatAccidentDayDateId(inc.occurredAt),
    formatAccidentTimeId(inc.occurredAt),
    resolveAccidentSeverityCode(inc),
    resolveWorkerRoleLabel(inc),
    inc.injuredBodyPart || '-',
    inc.treatmentFacility || inc.formData?.tindakanOleh || '-',
    inc.lostTimeLabel || '0',
  ]);

  return {
    title: `DAFTAR KORBAN KECELAKAAN KERJA ${stats.year} — MAYAPADA HOSPITAL KUNINGAN`,
    subtitle: '',
    metaLines: [
      'Dokumen : Lampiran Form P2K3 (Komite K3) (Daftar Korban & Kehilangan Jam Kerja)',
      `Periode : Januari – Desember ${stats.year}`,
      `Total Korban : ${stats.totalVictims} orang · LR: ${stats.lrCount} · LB: ${stats.lbCount} · M: ${stats.mCount}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `daftar-korban-kecelakaan-kerja-${stats.year}-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Korban', value: `${stats.totalVictims} orang` },
      { label: 'Komposisi Status', value: `LR ${stats.lrCount} · LB ${stats.lbCount} · M ${stats.mCount}` },
      { label: 'Total Lost Time', value: `${stats.totalLostTimeHours} jam kerja` },
    ],
    headers: [
      'NO',
      'NAMA PEKERJA',
      'UMUR',
      'HARI, TANGGAL',
      'JAM',
      'STATUS',
      'JABATAN',
      'BAGIAN TUBUH CEDERA',
      'TEMPAT PERAWATAN',
      'LOST TIME',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildEvacuationInventoryReport(
  items: EvacuationEquipmentItem[],
  options: {
    category: EvacuationEquipmentCategory | 'ALL';
    floorLabel: string;
    preparedBy: string;
  }
): PrintableReportData {
  const scoped =
    options.category === 'ALL'
      ? items
      : items.filter((item) => item.category === options.category);

  const summary = summarizeEvacuationEquipment(scoped);
  const meta = options.category === 'ALL' ? null : EVACUATION_CATEGORY_META[options.category];

  const rows: string[][] = scoped.map((item, idx) =>
    options.category === 'ALL'
      ? [
          String(idx + 1),
          EVACUATION_CATEGORY_META[item.category].shortLabel,
          item.lantai,
          item.posisi,
          item.jenis,
          String(item.jumlah),
          item.keterangan,
        ]
      : [
          String(idx + 1),
          item.lantai,
          item.posisi,
          item.jenis,
          String(item.jumlah),
          item.keterangan,
        ]
  );

  if (options.category === 'ALL') {
    rows.push([
      'TOTAL',
      'SELURUH ALAT EVAKUASI',
      `${summary.floorCount} Lantai`,
      `${summary.rowCount} Titik`,
      `${summary.byType.length} Jenis Alat`,
      String(summary.totalUnits),
      `${summary.layakUnits} Layak Pakai`,
    ]);
  } else {
    rows.push([
      'TOTAL',
      '-',
      'JUMLAH TOTAL',
      meta?.shortLabel || options.category,
      String(summary.totalUnits),
      `${summary.layakUnits} Layak Pakai`,
    ]);
    if (options.category === 'TANDU') {
      for (const t of summary.byType) {
        rows.push([
          '-',
          '-',
          `JUMLAH TOTAL ${t.jenis}`,
          t.jenis,
          String(t.totalJumlah),
          `${t.layakJumlah} Layak Pakai`,
        ]);
      }
    }
  }

  const catSlug =
    options.category === 'ALL'
      ? 'gabungan'
      : options.category.toLowerCase().replace(/_/g, '-');

  return {
    title: meta
      ? `${meta.documentTitle} — MAYAPADA HOSPITAL KUNINGAN`
      : 'REKAPITULASI INVENTARIS ALAT EVAKUASI (TANDU · BABEVAC · SKI SHEET) — MHKN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Kedaruratan & Bencana',
      `Cakupan Area : ${options.floorLabel}`,
      meta
        ? `Kategori : ${meta.shortLabel}`
        : 'Kategori : Tandu, Evakuasi Bayi (Babevac) & Ski Sheet Evacuation',
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy: options.preparedBy,
    filenameBase: `inventaris-alat-evakuasi-${catSlug}-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Unit Alat', value: `${summary.totalUnits} Unit` },
      { label: 'Kondisi Layak Pakai', value: `${summary.layakUnits} Unit` },
      { label: 'Sebaran Lokasi', value: `${summary.rowCount} Titik (${summary.floorCount} Lantai)` },
    ],
    headers:
      options.category === 'ALL'
        ? ['NO', 'KATEGORI', 'LANTAI', 'POSISI', 'JENIS', 'JUMLAH', 'KET']
        : ['NO', 'LANTAI', 'POSISI', 'JENIS', 'JUMLAH', 'KET'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildFireDrillReportsExport(
  reports: FireDrillReport[],
  preparedBy: string
): PrintableReportData {
  const summary = summarizeFireDrillReports(reports);
  const rows: string[][] = reports.map((r, idx) => [
    String(idx + 1),
    r.code,
    r.waktu ? `${r.tanggal} (${r.waktu})` : r.tanggal,
    r.judulKegiatan,
    r.skenario,
    r.lokasi,
    `${r.jumlahPeserta} org`,
    r.waktuEvakuasi || '-',
    r.document ? r.document.fileName : 'Belum ada file',
    r.status,
  ]);

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada dokumen laporan kegiatan Fire Drill.', '-', '-', '0 org', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI DOKUMEN LAPORAN KEGIATAN FIRE DRILL — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Proteksi Kebakaran',
      `Total Kegiatan Tercatat : ${summary.totalReports} Kegiatan (${summary.withDocuments} Dokumen Terunggah)`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `laporan-kegiatan-fire-drill-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Kegiatan Fire Drill', value: `${summary.totalReports} Kegiatan` },
      { label: 'Dokumen Terunggah', value: `${summary.withDocuments} File` },
      { label: 'Total Peserta Terlatih', value: `${summary.totalParticipants} Orang` },
    ],
    headers: [
      'NO',
      'KODE',
      'TANGGAL / WAKTU',
      'JUDUL KEGIATAN',
      'SKENARIO',
      'LOKASI',
      'PESERTA',
      'WAKTU EVAKUASI',
      'DOKUMEN LAPORAN',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildApdInventoryReport(
  items: ApdInventoryItem[],
  usages: ApdUsageRecord[],
  preparedBy: string,
  options?: {
    title?: string;
    filenameBase?: string;
    /** Status peminjaman per jenis APD (huruf kecil) untuk kolom Status Peminjaman. */
    statusPeminjamanByJenis?: Map<string, string>;
  }
): PrintableReportData {
  const summary = summarizeApdInventory(items, usages);
  const includeUsageColumn = usages.length > 0;
  const statusByJenis = options?.statusPeminjamanByJenis;
  const includeStatusColumn = Boolean(statusByJenis);
  const statusOf = (item: ApdInventoryItem) =>
    statusByJenis?.get(item.jenis.trim().toLowerCase()) ?? 'Tersedia';
  const borrowedCount = includeStatusColumn
    ? items.filter((item) => statusOf(item) !== 'Tersedia').length
    : 0;
  const rows: string[][] = items.map((item) => {
    if (!includeUsageColumn) {
      return [
        item.displayNo,
        item.posisi,
        item.jenis,
        formatApdJumlah(item),
        ...(includeStatusColumn ? [statusOf(item)] : []),
        formatApdKeterangan(item),
      ];
    }
    const inUse = summary.inUseByItemId[item.id] ?? 0;
    const avail = Math.max(0, item.jumlah - inUse);
    return [
      item.displayNo,
      item.posisi,
      item.jenis,
      formatApdJumlah(item),
      inUse > 0 ? `${avail} ${item.satuan} (${inUse} dipakai)` : `${avail} ${item.satuan}`,
      ...(includeStatusColumn ? [statusOf(item)] : []),
      formatApdKeterangan(item),
    ];
  });

  rows.push(
    includeUsageColumn
      ? [
          'TOTAL',
          `${summary.positionCount} Lokasi`,
          `${summary.itemTypes} Jenis APD`,
          `${summary.totalPcs} PCS · ${summary.totalPck} PCK`,
          `${summary.activeBorrowedQty} Sedang Dipakai`,
          ...(includeStatusColumn ? [`${borrowedCount} Sedang Dipinjam`] : []),
          `${summary.layakItems}/${summary.itemTypes} Layak Pakai`,
        ]
      : [
          'TOTAL',
          `${summary.positionCount} Lokasi`,
          `${summary.itemTypes} Jenis Item`,
          `${summary.totalPcs} PCS · ${summary.totalPck} PCK`,
          ...(includeStatusColumn ? [`${borrowedCount} Sedang Dipinjam`] : []),
          `${summary.layakItems}/${summary.itemTypes} Layak Pakai`,
        ]
  );

  return {
    title: options?.title ?? 'INVENTARIS KOTAK EMERGENCY — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Keselamatan Kerja',
      `Total Item : ${summary.itemTypes} Jenis Item (${summary.totalPcs} PCS, ${summary.totalPck} PCK)`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase:
      options?.filenameBase ??
      `inventaris-kotak-emergency-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Jenis Item', value: `${summary.itemTypes} Item` },
      { label: 'Total Stok Fisik', value: `${summary.totalPcs} PCS · ${summary.totalPck} PCK` },
      { label: 'Kondisi Layak Pakai', value: `${summary.layakItems}/${summary.itemTypes} Item` },
    ],
    headers: includeUsageColumn
      ? [
          'NO',
          'POSISI',
          'JENIS',
          'JUMLAH',
          'KETERSEDIAAN',
          ...(includeStatusColumn ? ['STATUS PEMINJAMAN'] : []),
          'KETERANGAN',
        ]
      : [
          'NO',
          'POSISI',
          'JENIS',
          'JUMLAH',
          ...(includeStatusColumn ? ['STATUS PEMINJAMAN'] : []),
          'KETERANGAN',
        ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildApdUsageReport(
  usages: ApdUsageRecord[],
  preparedBy: string
): PrintableReportData {
  const activeCount = usages.filter((u) => u.status === 'Sedang Dipakai').length;
  const returnedCount = usages.filter((u) => u.status === 'Dikembalikan').length;
  const consumableCount = usages.filter((u) => u.status === 'Habis Pakai').length;

  const rows: string[][] = usages.map((u, idx) => [
    String(idx + 1),
    u.code,
    u.waktuPakai ? `${u.tanggalPakai} ${u.waktuPakai}` : u.tanggalPakai,
    `${u.pemakaiNama} (${u.pemakaiUnit})`,
    u.apdJenis,
    `${u.jumlah} ${u.satuan}`,
    u.lokasiPekerjaan,
    u.keperluan,
    u.status === 'Dikembalikan' && u.tanggalKembali
      ? `Dikembalikan (${u.tanggalKembali}${u.kondisiKembali ? ` · ${u.kondisiKembali}` : ''})`
      : u.status,
  ]);

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada data pemakaian APD tercatat.', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'LAPORAN DATA PEMAKAIAN APD — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Keselamatan Kerja',
      `Ringkasan : ${usages.length} Pemakaian (${activeCount} Sedang Dipakai · ${returnedCount} Dikembalikan · ${consumableCount} Habis Pakai)`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `data-pemakaian-apd-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Log Pemakaian', value: `${usages.length} Catatan` },
      { label: 'Sedang Dipakai', value: `${activeCount} Catatan` },
      { label: 'Dikembalikan / Habis Pakai', value: `${returnedCount + consumableCount} Catatan` },
    ],
    headers: [
      'NO',
      'KODE',
      'TANGGAL PAKAI',
      'PEMAKAI / UNIT',
      'JENIS APD',
      'JUMLAH',
      'LOKASI PEKERJAAN',
      'KEPERLUAN',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildKdmMonitoringReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const kdmRecords = records.filter((r) => r.moduleId === 'ling_kdm');
  const byArea = new Map<string, HseRecord[]>();
  for (const rec of [...kdmRecords].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  )) {
    const key = rec.location.trim().toLowerCase();
    const list = byArea.get(key) ?? [];
    list.push(rec);
    byArea.set(key, list);
  }

  const rows: string[][] = [];
  let idx = 1;
  for (const areaRecords of byArea.values()) {
    const latest = areaRecords[0];
    const items = latest.checklist ?? [];
    const passed = items.filter((i) => i.checked).length;
    const pct =
      items.length > 0
        ? Math.round((passed / items.length) * 100)
        : typeof latest.numericValue === 'number'
          ? latest.numericValue
          : 100;
    const signageStatus =
      latest.kdmData?.signageStatus ??
      (items.find((i) => i.id === 'kdm-5')?.checked === false
        ? 'Perlu Perbaikan / Pudar'
        : 'Terpasang & Baik');
    const signageCount = latest.kdmData?.signageCount;
    const signageCell =
      typeof signageCount === 'number'
        ? `${signageStatus} (${signageCount} unit)`
        : signageStatus;

    let totalViolations = 0;
    let totalButts = 0;
    for (const r of areaRecords) {
      totalViolations += r.kdmData?.violationCount ?? 0;
      totalButts += r.kdmData?.cigaretteButtCount ?? 0;
    }

    const findingDetail =
      latest.kdmData?.violationNotes?.trim() ||
      (totalViolations > 0 || totalButts > 0
        ? `${totalViolations} pelanggaran, ${totalButts} puntung rokok`
        : 'Nihil pelanggaran & puntung rokok');

    const followUp = latest.kdmData?.followUpAction?.trim()
      ? `${latest.kdmData.followUpStatus}: ${latest.kdmData.followUpAction.trim()}`
      : latest.kdmData?.followUpStatus || 'Tidak Diperlukan';

    rows.push([
      String(idx++),
      latest.kdmData?.floorZone || '-',
      latest.location,
      `${areaRecords.length}x (${latest.date})`,
      `${pct}%`,
      signageCell,
      `${totalViolations} Pelanggaran / ${totalButts} Puntung — ${findingDetail}`,
      followUp,
      latest.status,
    ]);
  }

  if (rows.length === 0) {
    rows.push([
      '-',
      '-',
      'Belum ada data pemantauan KDM.',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
    ]);
  }

  return {
    title:
      'REKAPITULASI PEMANTAUAN KEPATUHAN KAWASAN DILARANG MEROKOK (KDM) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Lingkungan',
      `Total Area Terpantau : ${byArea.size} Area · Total Inspeksi : ${kdmRecords.length} Checklist`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-pemantauan-kdm-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'LANTAI / ZONA',
      'AREA / LOKASI',
      'FREKUENSI & TERAKHIR',
      'KEPATUHAN',
      'RAMBU / POSTER KDM',
      'TEMUAN PELANGGARAN & PUNTUNG',
      'TINDAK LANJUT',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildKdmChecklistReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.checklist ?? [];
    const total = items.length;
    const passed = items.filter((i) => i.checked).length;
    const percent =
      total > 0
        ? Math.round((passed / total) * 100)
        : typeof rec.numericValue === 'number'
        ? rec.numericValue
        : 0;
    const findings = items.filter((i) => !i.checked);
    const signageStatus =
      rec.kdmData?.signageStatus ??
      (items.find((i) => i.id === 'kdm-5')?.checked === false
        ? 'Perlu Perbaikan / Pudar'
        : 'Terpasang & Baik');
    const viol = rec.kdmData?.violationCount ?? 0;
    const butts = rec.kdmData?.cigaretteButtCount ?? 0;
    const findingSummary =
      rec.kdmData?.violationNotes?.trim() ||
      (findings.length > 0
        ? findings
            .map((f) => (f.note?.trim() ? `${f.label}: ${f.note.trim()}` : f.label))
            .join('; ')
        : rec.notes?.trim() || 'Tidak ada temuan pelanggaran KDM');
    const followUpCell = rec.kdmData?.followUpAction?.trim()
      ? `${rec.kdmData.followUpStatus}: ${rec.kdmData.followUpAction.trim()}`
      : rec.kdmData?.followUpStatus || '-';

    return [
      String(idx + 1),
      rec.code,
      rec.documentRef ? `${rec.date} (${rec.documentRef})` : rec.date,
      rec.kdmData?.floorZone ? `${rec.location} (${rec.kdmData.floorZone})` : rec.location,
      rec.pic,
      `${total > 0 ? `${passed}/${total}` : '-'} (${percent}%)`,
      `${signageStatus} · ${viol} Plg / ${butts} Ptg`,
      findingSummary,
      followUpCell,
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada data checklist KDM.', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI CHECKLIST KAWASAN DILARANG MEROKOK (KDM) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Lingkungan',
      `Total Inspeksi Checklist Tercatat : ${sorted.length} Laporan`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-checklist-kdm-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL / SHIFT',
      'LOKASI / LANTAI',
      'PETUGAS',
      'KEPATUHAN',
      'RAMBU & TEMUAN',
      'CATATAN PELANGGARAN / PUNTUNG',
      'TINDAK LANJUT',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleKdmChecklistReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const items = record.checklist ?? [];
  const total = items.length;
  const passed = items.filter((i) => i.checked).length;
  const percent =
    total > 0
      ? Math.round((passed / total) * 100)
      : typeof record.numericValue === 'number'
      ? record.numericValue
      : 0;

  const rows: string[][] = items.map((item, idx) => [
    String(idx + 1),
    item.label,
    item.checked ? 'SESUAI' : 'TEMUAN',
    item.note?.trim() || (item.checked ? 'Memenuhi ketentuan KDM' : 'Perlu tindak lanjut'),
  ]);

  if (rows.length === 0) {
    rows.push(['-', 'Belum ada rincian indikator checklist.', '-', record.notes || '-']);
  } else {
    rows.push([
      'TOTAL',
      `Ringkasan Kepatuhan KDM — ${record.location}`,
      `${passed}/${total} (${percent}%)`,
      record.kdmData?.followUpAction?.trim()
        ? `Tindak Lanjut (${record.kdmData.followUpStatus}): ${record.kdmData.followUpAction.trim()}`
        : record.notes?.trim() || `Status: ${record.status}`,
    ]);
  }

  const signageInfo = record.kdmData
    ? `Rambu/Poster : ${record.kdmData.signageStatus}${typeof record.kdmData.signageCount === 'number' ? ` (${record.kdmData.signageCount} unit)` : ''} · Pelanggaran : ${record.kdmData.violationCount} · Puntung : ${record.kdmData.cigaretteButtCount}`
    : null;

  return {
    title: `LEMBAR CHECKLIST KAWASAN DILARANG MEROKOK (KDM) — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Area / Lokasi : ${record.location}${record.kdmData?.floorZone ? ` (${record.kdmData.floorZone})` : ''}`,
      `Tanggal / Shift : ${record.date}${record.documentRef ? ` · ${record.documentRef}` : ''}`,
      `Petugas Inspeksi : ${record.pic} · Status : ${record.status}`,
      ...(signageInfo ? [signageInfo] : []),
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `checklist-kdm-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'INDIKATOR CHECKLIST KAWASAN DILARANG MEROKOK (KDM)',
      'HASIL',
      'KETERANGAN / TEMUAN & TINDAK LANJUT',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildFireChecklistReport(
  reportTitle: string,
  shortTitle: string,
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.checklist ?? [];
    const total = items.length;
    const passed = items.filter((i) => i.checked).length;
    const percent =
      total > 0
        ? Math.round((passed / total) * 100)
        : typeof rec.numericValue === 'number'
          ? rec.numericValue
          : 100;
    const findings = items.filter((i) => !i.checked);
    const findingSummary =
      findings.length > 0
        ? findings
            .map((f) => (f.note?.trim() ? `${f.label}: ${f.note.trim()}` : f.label))
            .join('; ')
        : rec.notes?.trim() || 'Seluruh indikator terpenuhi sesuai standar';

    return [
      String(idx + 1),
      rec.code,
      rec.date,
      rec.location,
      rec.documentRef || '-',
      rec.pic,
      total > 0 ? `${passed}/${total} (${percent}%)` : `${percent}%`,
      findingSummary,
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', `Belum ada data ${shortTitle}.`, '-', '-', '-', '-', '-']);
  }

  const slug = shortTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return {
    title: `REKAPITULASI ${reportTitle.toUpperCase()} — MAYAPADA HOSPITAL KUNINGAN`,
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Proteksi Kebakaran',
      `Total Pemeriksaan Tercatat : ${sorted.length} Lembar`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-${slug}-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL',
      'AREA / LOKASI',
      'REF / DOKUMEN',
      'PETUGAS',
      'KEPATUHAN',
      'TEMUAN / CATATAN',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

function recordDocumentationPhotos(
  record: HseRecord
): (ChecklistDocumentationPhoto & { caption?: string })[] {
  const photos: (ChecklistDocumentationPhoto & { caption?: string })[] = [
    ...(record.documentationPhotos ?? []),
  ];
  if (record.attachment?.dataUrl?.startsWith('data:image/')) {
    photos.push({
      id: 'lampiran',
      fileName: record.attachment.fileName,
      dataUrl: record.attachment.dataUrl,
      caption: `Lampiran bukti — ${record.attachment.fileName}`,
    });
  }
  return photos;
}

export function buildSingleFireChecklistReport(
  reportTitle: string,
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const items = record.checklist ?? [];
  const total = items.length;
  const passed = items.filter((i) => i.checked).length;
  const percent =
    total > 0
      ? Math.round((passed / total) * 100)
      : typeof record.numericValue === 'number'
        ? record.numericValue
        : 100;

  const rows: string[][] = items.map((item, idx) => [
    String(idx + 1),
    item.label,
    item.checked ? 'SESUAI' : 'TEMUAN',
    item.note?.trim() || (item.checked ? 'Memenuhi standar keselamatan kebakaran' : 'Perlu tindak lanjut'),
  ]);

  if (rows.length === 0) {
    rows.push(['-', 'Belum ada rincian checklist.', '-', record.notes || '-']);
  } else {
    rows.push([
      'TOTAL',
      `Ringkasan Kepatuhan — ${record.location}`,
      `${passed}/${total} (${percent}%)`,
      record.notes?.trim() || `Status: ${record.status}`,
    ]);
  }

  return {
    title: `${reportTitle.toUpperCase()} — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Area / Lokasi : ${record.location}`,
      `Tanggal : ${record.date}${record.documentRef ? ` · Ref : ${record.documentRef}` : ''}`,
      `Petugas / Auditor : ${record.pic} · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `checklist-${record.code.toLowerCase()}-${record.date}`,
    documentationPhotos: recordDocumentationPhotos(record),
    summaryMetrics: [],
    headers: ['NO', 'INDIKATOR PEMERIKSAAN', 'HASIL', 'KETERANGAN / TEMUAN'],
    rows,
    signatories: [
      { heading: 'Petugas / Auditor,', name: record.pic, role: 'Tim HSE / FMSGA' },
      { heading: 'Mengetahui,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}


/** Daftar riwayat dokumen Pengujian Siamese dari DAMKAR. */
export function buildPengujianSiameseReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );
  const rows: string[][] = sorted.map((rec, idx) => [
    String(idx + 1),
    rec.code,
    rec.date,
    rec.attachment?.fileName || '-',
    rec.notes?.trim() || '-',
    rec.pic,
  ]);
  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada dokumen Pengujian Siamese dari DAMKAR.', '-', '-']);
  }
  return {
    title: 'DAFTAR DOKUMEN PENGUJIAN SIAMESE — DAMKAR',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Pemeriksaan Uji Coba & Pemeliharaan',
      `Total Dokumen : ${sorted.length}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `daftar-pengujian-siamese-damkar-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: ['NO', 'NO. DOKUMEN', 'TANGGAL PENGUJIAN', 'DOKUMEN DAMKAR', 'KETERANGAN', 'DIINPUT OLEH'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: preparedBy, role: 'Tim HSE' },
      { heading: 'Mengetahui,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

/** Kode formulir resmi Berita Acara Kejadian Fire Alarm (MCFA). */
export const MCFA_BERITA_ACARA_FORM_CODE = 'MHKN/K3/033/2025-00';

function mcfaChoice(value: string, other?: string): string {
  if (!value) return '-';
  if (value === 'Lainnya' && other?.trim()) return `Lainnya: ${other.trim()}`;
  return value;
}

/**
 * Lembar Berita Acara Kejadian Fire Alarm (MCFA) mengikuti persis
 * formulir MHKN/K3/033/2025-00: bagian A–D, urutan 1–17, tabel
 * No/Uraian/Detail Isian, penandatangan Security, FMS Fire Safety
 * Manager, dan Kadept FMSGA. Skema tanda tangan ekspor/verifikator
 * yang sudah ada tetap berlaku lewat PrintableReportData.
 */
export function buildMcfaBeritaAcaraReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const d = record.mcfaBeritaAcaraData;
  const rows: string[][] = d
    ? [
        ['A', 'DATA UMUM KEJADIAN', ''],
        ['1', 'Nomor Berita Acara (BA)', d.nomorBeritaAcara || '-'],
        ['2', 'Tanggal Kejadian', d.tanggalKejadian || '-'],
        ['3', 'Waktu Alarm Berbunyi', d.waktuAlarm || '-'],
        ['4', 'Lokasi Spesifik Alarm (Gedung/Lantai/Ruangan)', d.lokasiAlarm || '-'],
        ['5', 'Alat Deteksi yang aktif', mcfaChoice(d.alatDeteksi, d.alatDeteksiLainnya)],
        ['B', 'KRONOLOGI DAN RESPON TIM', ''],
        ['6', 'Petugas Penerima Laporan', d.petugasPenerima || '-'],
        ['7', 'Waktu Respon Tim Tiba di Lokasi', d.waktuRespon || '-'],
        ['8', 'Pihak yang Terlibat di Lokasi (Saksi/Pelapor)', d.pihakTerlibat || '-'],
        ['9', 'Deskripsi Singkat Kejadian', d.deskripsiKejadian || '-'],
        ['10', 'Tindakan Awal yang Dilakukan', d.tindakanAwal || '-'],
        ['C', 'HASIL VERIFIKASI', ''],
        ['11', 'Penyebab Alarm', mcfaChoice(d.penyebabAlarm, d.penyebabLainnya)],
        ['12', 'Sumber/Pemicu Utama', d.sumberPemicu || '-'],
        ['13', 'Tindakan Korektif/Pemadaman', d.tindakanKorektif || '-'],
        ['14', 'Kerugian/Dampak', mcfaChoice(d.kerugian, d.kerugianLainnya)],
        ['15', 'Keterangan Tambahan', d.keteranganTambahan || '-'],
        ['D', 'KESIMPULAN DAN REKOMENDASI', ''],
        ['16', 'Status Akhir Alarm', d.statusAkhirAlarm || '-'],
        ['17', 'Rekomendasi Tindak Lanjut', d.rekomendasi || '-'],
      ]
    : [['-', 'Data berita acara tidak ditemukan pada record ini.', record.notes || '-']];
  return {
    title: 'FORMULIR BERITA ACARA KEJADIAN FIRE ALARM',
    subtitle: '',
    metaLines: [
      `Kode Formulir : ${MCFA_BERITA_ACARA_FORM_CODE}`,
      `Nomor Berita Acara : ${d?.nomorBeritaAcara || record.documentRef || record.code}`,
      `Tanggal : ${d?.tanggalTandaTangan || record.date}${d?.jamTandaTangan ? ` · Jam : ${d.jamTandaTangan}` : ''}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `berita-acara-fire-alarm-${(d?.nomorBeritaAcara || record.code).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    summaryMetrics: [],
    headers: ['NO', 'URAIAN', 'DETAIL ISIAN'],
    rows,
    hidePengesahan: true,
    mcfaBeritaAcara: d,
    signatories: [
      { heading: 'Dibuat Oleh:', name: d?.namaSecurity?.trim() || 'Security', role: 'Security' },
      {
        heading: 'Diketahui Oleh:',
        name: d?.namaFireSafetyManager?.trim() || 'FMS Fire Safety Manager',
        role: 'FMS Fire Safety Manager',
      },
      {
        heading: 'Disetujui Oleh:',
        name: d?.namaKadeptFmsga?.trim() || 'Suwari',
        role: 'Kadept FMSGA',
      },
    ],
  };
}

/** Rekap Berita Acara Kejadian Fire Alarm (MCFA) untuk Pratinjau & Export. */
export function buildMcfaBeritaAcaraRekapReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const d = rec.mcfaBeritaAcaraData;
    return [
      String(idx + 1),
      d?.nomorBeritaAcara || rec.documentRef || rec.code,
      d?.tanggalKejadian || rec.date,
      d?.waktuAlarm || '-',
      d?.lokasiAlarm || rec.location,
      d ? mcfaChoice(d.alatDeteksi, d.alatDeteksiLainnya) : '-',
      d ? mcfaChoice(d.penyebabAlarm, d.penyebabLainnya) : '-',
      d?.statusAkhirAlarm || rec.status,
      d?.rekomendasi || rec.notes || '-',
    ];
  });
  if (rows.length === 0) {
    rows.push(['-', '-', '-', '-', 'Belum ada Berita Acara Kejadian Fire Alarm.', '-', '-', '-', '-']);
  }
  return {
    title: 'REKAPITULASI BERITA ACARA KEJADIAN FIRE ALARM (MCFA) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      `Kode Formulir : ${MCFA_BERITA_ACARA_FORM_CODE}`,
      `Total Berita Acara Tercatat : ${sorted.length} Lembar`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-berita-acara-fire-alarm-mcfa-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'NOMOR BA',
      'TANGGAL',
      'WAKTU ALARM',
      'LOKASI ALARM',
      'ALAT DETEKSI',
      'PENYEBAB',
      'STATUS AKHIR',
      'REKOMENDASI',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh:', name: 'Security', role: 'Security' },
      { heading: 'Diketahui Oleh:', name: 'FMS Fire Safety Manager', role: 'FMS Fire Safety Manager' },
      { heading: 'Disetujui Oleh:', name: 'Suwari', role: 'Kadept FMSGA' },
    ],
  };
}

/**
 * Lembar Pemantauan Tangga Darurat mengikuti persis formulir
 * MHKN/K3/031/2025-00. Record lama (checklist) dipetakan dari
 * checklist-nya agar tetap dapat diekspor mengikuti formulir.
 */
export function buildTanggaDaruratReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const d = tanggaDaruratPayloadFromRecord(record);
  const unit = getTanggaDaruratUnit(d.unitId);
  const compliance = computeTanggaDaruratCompliance(d);
  return {
    title: 'FORMULIR PEMANTAUAN TANGGA DARURAT',
    subtitle: '',
    metaLines: [
      `Kode Formulir : ${TANGGA_DARURAT_FORM_CODE}`,
      `Unit : ${unit.nama} · ${unit.barcodeValue}`,
      `Lokasi : ${d.lokasi}`,
      `Tanggal Inspeksi : ${d.tanggalInspeksi}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `pemantauan-tangga-darurat-${unit.id}-${d.tanggalInspeksi || record.date}`,
    summaryMetrics: [
      { label: 'Penilaian Ya', value: `${compliance.ya}/${compliance.total}` },
      { label: 'Penilaian Tidak', value: String(compliance.tidak) },
      { label: 'Kepatuhan', value: `${compliance.percent}%` },
    ],
    headers: ['NO', 'URAIAN INSPEKSI/ OBJEK PENILAIAN', 'YA', 'TIDAK', 'KETERANGAN'],
    rows: d.items.map((item, idx) => [
      String(idx + 1),
      item.label,
      item.penilaian === 'Ya' ? '✓' : '',
      item.penilaian === 'Tidak' ? '✓' : '',
      item.keterangan || '',
    ]),
    hidePengesahan: true,
    tanggaDarurat: d,
    documentationPhotos: d.documentationPhotos ?? record.documentationPhotos ?? [],
    signatories: [
      {
        heading: 'Pelaksana Inspeksi',
        name: d.pelaksanaInspeksi || record.pic || '',
        role: 'Pelaksana Inspeksi',
      },
    ],
  };
}

/** Rekap Pemantauan Tangga Darurat (Timur & Barat) untuk Pratinjau & Export. */
export function buildTanggaDaruratRekapReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const d = tanggaDaruratPayloadFromRecord(rec);
    const unit = getTanggaDaruratUnit(d.unitId);
    const c = computeTanggaDaruratCompliance(d);
    const temuan = d.items
      .filter((i) => i.penilaian === 'Tidak')
      .map((i) => i.keterangan?.trim() ? `${i.label}: ${i.keterangan.trim()}` : i.label)
      .join('; ');
    return [
      String(idx + 1),
      unit.nama,
      unit.barcodeValue,
      d.tanggalInspeksi || rec.date,
      d.lokasi || rec.location,
      d.pelaksanaInspeksi || rec.pic,
      `${c.ya}/${c.total} (${c.percent}%)`,
      String(c.tidak),
      temuan || '-',
      rec.status,
    ];
  });
  if (rows.length === 0) {
    rows.push(['-', '-', '-', '-', 'Belum ada Pemantauan Tangga Darurat.', '-', '-', '-', '-', '-']);
  }
  return {
    title: 'REKAPITULASI PEMANTAUAN TANGGA DARURAT — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      `Kode Formulir : ${TANGGA_DARURAT_FORM_CODE}`,
      'Inventaris : Tangga Darurat Timur (MHKN-TD-TIMUR) & Tangga Darurat Barat (MHKN-TD-BARAT)',
      `Total Pemantauan Tercatat : ${sorted.length} Lembar`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-pemantauan-tangga-darurat-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'UNIT',
      'KODE BARCODE',
      'TANGGAL INSPEKSI',
      'LOKASI',
      'PELAKSANA INSPEKSI',
      'YA',
      'TIDAK',
      'TEMUAN (PENILAIAN TIDAK)',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Pelaksana Inspeksi', name: preparedBy, role: 'Pelaksana Inspeksi' },
    ],
  };
}

/** Rekap hasil Pengujian Hydrant berkala untuk Pratinjau & Export. */
export function buildHydrantTestReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const data = resolveHydrantTestData(rec);
    const conditionSummary = `Selang: ${data.hoseCondition}; Nozzle: ${data.nozzleCondition}; Box: ${data.boxCondition}; Kebocoran: ${data.leakage}${data.leakageNote?.trim() ? ` (${data.leakageNote.trim()})` : ''}`;
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      data.hydrantPoint,
      data.testerName,
      formatHydrantPressure(data.pressureBar),
      formatHydrantFlow(data.flowRateLpm),
      conditionSummary,
      data.conclusion,
      data.followUpNote?.trim() || rec.notes?.trim() || '-',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada data Pengujian Hydrant.', '-', '-', '-', '-', '-', '-', '-']);
  }

  const goodCount = sorted.filter(
    (r) => resolveHydrantTestData(r).conclusion === 'Berfungsi Baik'
  ).length;

  return {
    title: 'REKAPITULASI PENGUJIAN HYDRANT BERKALA — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Proteksi Kebakaran — Uji Coba & Pemeliharaan',
      `Total Pengujian Tercatat : ${sorted.length} Titik · Berfungsi Baik : ${goodCount} · Perlu Perbaikan : ${sorted.length - goodCount}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-pengujian-hydrant-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL',
      'TITIK HYDRANT',
      'PETUGAS PENGUJI',
      'TEKANAN AIR',
      'DEBIT / ALIRAN',
      'KONDISI SELANG, NOZZLE, BOX & KEBOCORAN',
      'KESIMPULAN',
      'CATATAN TINDAK LANJUT',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

/** Lembar hasil satu Pengujian Hydrant untuk Pratinjau & Export. */
export function buildSingleHydrantTestReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const data = resolveHydrantTestData(record);
  const rows: string[][] = [
    ['1', 'Tekanan Air', formatHydrantPressure(data.pressureBar), 'Hasil ukur tekanan pada titik hydrant saat pengujian'],
    ['2', 'Debit / Aliran Air', formatHydrantFlow(data.flowRateLpm), 'Hasil ukur debit aliran saat pengujian'],
    ['3', 'Kondisi Selang', data.hoseCondition, data.hoseCondition === 'Baik' ? 'Selang utuh dan siap pakai' : 'Perlu perbaikan / penggantian selang'],
    ['4', 'Kondisi Nozzle', data.nozzleCondition, data.nozzleCondition === 'Baik' ? 'Nozzle utuh dan berfungsi' : 'Perlu perbaikan / penggantian nozzle'],
    ['5', 'Kondisi Box Hydrant', data.boxCondition, data.boxCondition === 'Baik' ? 'Box hydrant utuh, bersih, dan mudah diakses' : 'Perlu perbaikan box hydrant'],
    [
      '6',
      'Kebocoran',
      data.leakage,
      data.leakageNote?.trim() ||
        (data.leakage === 'Ada Kebocoran' ? 'Perlu perbaikan kebocoran' : 'Tidak ditemukan kebocoran saat pengujian'),
    ],
    [
      'KESIMPULAN',
      `Hasil Pengujian — ${data.hydrantPoint}`,
      data.conclusion,
      data.followUpNote?.trim() || record.notes?.trim() || `Status: ${record.status}`,
    ],
  ];

  return {
    title: `PENGUJIAN HYDRANT BERKALA — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Titik Hydrant : ${data.hydrantPoint}`,
      `Tanggal Pengujian : ${record.date}`,
      `Petugas Penguji : ${data.testerName} · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `pengujian-hydrant-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['NO', 'PARAMETER PENGUJIAN', 'HASIL', 'KETERANGAN / TINDAK LANJUT'],
    rows,
    signatories: [
      { heading: 'Petugas Penguji,', name: data.testerName, role: 'Tim HSE / FMSGA' },
      { heading: 'Mengetahui,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

/**
 * Lembar Berita Acara Uji Fungsi Hydrant Indoor/Gedung mengikuti
 * dokumen unggahan pengguna: Perihal/Lampiran, hasil uji bernomor,
 * rekomendasi HSE, penandatangan Pembuat Laporan, Pelaksana
 * Kegiatan, dan Mengetahui, serta halaman DOKUMENTASI foto. Skema
 * tanda tangan ekspor/verifikator yang sudah ada tetap berlaku
 * lewat PrintableReportData.
 */
export function buildHydrantBeritaAcaraReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const d = record.hydrantBeritaAcaraData;
  const hasil = d ? buildHydrantHasilUji(d) : [];
  const rows: string[][] = d
    ? [
        ['-', 'BERITA ACARA', ''],
        ['-', 'Perihal', d.perihal || '-'],
        ['-', 'Lampiran', d.lampiran || '-'],
        ['-', 'Tanggal Uji Fungsi', formatTanggalPanjangId(d.tanggalUji) || '-'],
        ['-', 'Waktu Uji Fungsi', d.waktuUji ? `${d.waktuUji.replace(':', '.')} WIB` : '-'],
        ['-', 'Bagian Pelaksana', d.bagianPelaksana || '-'],
        ['-', 'Area Lokasi Uji', d.areaLokasi || '-'],
        ['-', 'HASIL UJI FUNGSI', ''],
        ...hasil.map((line, idx) => [String(idx + 1), 'Hasil Uji', line]),
        ['-', 'REKOMENDASI HSE', ''],
        ['1', 'Rekomendasi Standar Tekanan Pompa', d.rekomendasiStandar || '-'],
        ...buildHydrantTekananPompa(d).map((row) => [
          '-',
          row.label,
          row.nilai,
        ]),
        ['2', 'Rekomendasi Tindak Lanjut', buildHydrantRekomendasiTindakLanjut(d) || '-'],
        ...buildHydrantRekomendasiLainnya(d).map((line, idx) => [
          String(idx + 3),
          'Rekomendasi Tambahan',
          line,
        ]),
        [
          '-',
          'Tanggal Berita Acara',
          `${d.kotaBeritaAcara || 'Jakarta'}, ${formatTanggalPanjangId(d.tanggalBeritaAcara)}`,
        ],
        [
          '-',
          'Dokumentasi',
          `${formatTanggalPanjangId(d.dokumentasiTanggal || d.tanggalUji)} · ${d.dokumentasiFoto?.length ?? 0} foto`,
        ],
      ]
    : [['-', 'Data berita acara tidak ditemukan pada record ini.', record.notes || '-']];
  return {
    title: 'BERITA ACARA',
    subtitle: '',
    metaLines: [
      `Perihal : ${d?.perihal || record.title}`,
      `Lampiran : ${d?.lampiran || '-'}`,
      `Tanggal Uji : ${formatTanggalPanjangId(d?.tanggalUji || record.date)}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `berita-acara-uji-fungsi-hydrant-${record.date}-${record.code.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    summaryMetrics: [],
    headers: ['NO', 'URAIAN', 'DETAIL ISIAN'],
    rows,
    hidePengesahan: true,
    hydrantBeritaAcara: d,
    signatories: [
      {
        heading: 'Pembuat Laporan,',
        name: d?.namaPembuatLaporan?.trim() || 'Dedi Handoko',
        role: d?.jabatanPembuatLaporan?.trim() || 'Fire Safety Management',
      },
      {
        heading: 'Pelaksana Kegiatan',
        name: d?.namaPelaksana1?.trim() || 'Slamet Efendi',
        role: d?.jabatanPelaksana1?.trim() || 'Facility & Maintenance',
      },
      {
        heading: 'Pelaksana Kegiatan',
        name: d?.namaPelaksana2?.trim() || 'Muh Wildan Habibie',
        role: d?.jabatanPelaksana2?.trim() || 'Chief Security',
      },
      {
        heading: 'Mengetahui',
        name: d?.namaMengetahui1?.trim() || 'Suwari',
        role: d?.jabatanMengetahui1?.trim() || 'Kadept FMSGA',
      },
      {
        heading: 'Mengetahui',
        name: d?.namaMengetahui2?.trim() || 'dr. Deasy Sugesty, MARS',
        role: d?.jabatanMengetahui2?.trim() || 'Hospital Director',
      },
    ],
  };
}

/** Rekap Berita Acara Uji Fungsi Hydrant untuk Pratinjau & Export. */
export function buildHydrantBeritaAcaraRekapReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const d = rec.hydrantBeritaAcaraData;
    return [
      String(idx + 1),
      rec.code,
      formatTanggalPanjangId(d?.tanggalUji || rec.date),
      d?.areaLokasi || rec.location,
      d ? buildHydrantHasilUji(d).join('; ') : rec.notes || '-',
      d?.tekananAirBar ? `${d.tekananAirBar} bar` : '-',
      d?.pompaDigunakan || '-',
      rec.status,
    ];
  });
  if (rows.length === 0) {
    rows.push(['-', '-', '-', '-', 'Belum ada Berita Acara Uji Fungsi Hydrant.', '-', '-', '-']);
  }
  return {
    title: 'REKAPITULASI BERITA ACARA UJI FUNGSI HYDRANT INDOOR/GEDUNG — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [`Total Berita Acara Tercatat : ${sorted.length} Lembar`],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-berita-acara-uji-fungsi-hydrant-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL UJI',
      'AREA LOKASI',
      'HASIL UJI',
      'TEKANAN AIR',
      'POMPA',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Pembuat Laporan,', name: 'Dedi Handoko', role: 'Fire Safety Management' },
      { heading: 'Mengetahui,', name: 'Suwari', role: 'Kadept FMSGA' },
    ],
  };
}

export function buildFireTrainingReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const totalParticipants = sorted.reduce(
    (acc, r) => acc + (typeof r.numericValue === 'number' ? r.numericValue : 0),
    0
  );

  const rows: string[][] = sorted.map((rec, idx) => [
    String(idx + 1),
    rec.code,
    rec.date,
    rec.documentRef || 'Pelatihan APAR & Hydrant',
    rec.title,
    rec.location,
    rec.pic,
    `${rec.numericValue ?? 0} Orang`,
    rec.attachment ? rec.attachment.fileName : 'Arsip Fisik',
    rec.status,
  ]);

  if (rows.length === 0) {
    rows.push(['-', '-', '-', '-', 'Belum ada data pelatihan penanggulangan kebakaran.', '-', '-', '0 Orang', '-', '-']);
  } else {
    rows.push([
      'TOTAL',
      `${sorted.length} Sesi`,
      '-',
      'APAR & Hydrant',
      'Total Akumulasi Peserta Terlatih',
      'Mayapada Hospital Kuningan',
      '-',
      `${totalParticipants} Orang`,
      '-',
      '-',
    ]);
  }

  return {
    title: 'REKAPITULASI PELATIHAN PENANGGULANGAN KEBAKARAN (APAR & HYDRANT) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Proteksi Kebakaran',
      `Total Pelaksanaan : ${sorted.length} Sesi · Total Peserta : ${totalParticipants} Orang`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-pelatihan-apar-hydrant-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL',
      'JENIS PELATIHAN',
      'JUDUL KEGIATAN',
      'LOKASI',
      'INSTRUKTUR',
      'PESERTA',
      'BUKTI PELATIHAN',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildWorkPermitRekapReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.checklist ?? [];
    const passed = items.filter((c) => c.checked).length;
    const compliance = items.length > 0 ? `${passed}/${items.length} (${Math.round((passed / items.length) * 100)}%)` : '-';
    return [
      String(idx + 1),
      rec.code,
      rec.date + (rec.dueDate ? ` s/d ${rec.dueDate}` : ''),
      rec.documentRef || 'High Work Permit',
      rec.title,
      rec.location,
      rec.rcaSummary || rec.pic,
      compliance,
      rec.attachment ? rec.attachment.fileName : 'Arsip Fisik',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', '-', 'Belum ada dokumen JSA / Izin Kerja tercatat.', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI IZIN KERJA (WORK PERMIT & JSA) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Keselamatan Kerja',
      `Total Dokumen JSA & Izin Kerja : ${sorted.length} Dokumen`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-izin-kerja-jsa-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE JSA',
      'PERIODE KERJA',
      'JENIS IZIN KERJA',
      'URAIAN PEKERJAAN',
      'LOKASI',
      'PELAKSANA / PENGAWAS',
      'CHECKLIST',
      'ARSIP JSA',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleWorkPermitReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  if (record.workPermitFormData) {
    const def = getWorkPermitFormDef(record.workPermitFormData.kind);
    return {
      title: `${def.title} — ${record.code}`,
      subtitle: '',
      metaLines: [
        `Kode Formulir : ${def.formCode}`,
        `Nomor Dokumen : ${record.code}`,
        `Tanggal : ${record.date}${record.dueDate ? ` s/d ${record.dueDate}` : ''} · Status : ${record.status}`,
      ],
      generatedAt: new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }),
      preparedBy,
      filenameBase: `izin-kerja-${record.code.toLowerCase()}-${record.date}`,
      summaryMetrics: [],
      headers: ['URAIAN', 'ISIAN'],
      rows: flattenWorkPermitForm(record.workPermitFormData).map((r) => [r.label, r.value]),
      signatories: def.signers.map((sg) => ({
        heading: 'Tanda Tangan,',
        name: record.workPermitFormData?.values[sg.key] ?? '',
        role: sg.role,
      })),
      hidePengesahan: true,
      workPermitForm: record.workPermitFormData,
      documentNumber: record.code,
    };
  }
  const items = record.checklist ?? [];
  const passed = items.filter((i) => i.checked).length;
  const pct = items.length > 0 ? Math.round((passed / items.length) * 100) : 100;

  const rows: string[][] = items.map((item, idx) => [
    String(idx + 1),
    item.label,
    item.checked ? 'TERPENUHI' : 'BELUM SESUAI',
    item.note?.trim() || (item.checked ? 'Syarat keselamatan JSA terpenuhi' : 'Perlu pemenuhan sebelum kerja'),
  ]);

  if (rows.length === 0) {
    rows.push(['-', 'Uraian JSA & Pengendalian Risiko', record.status, record.notes || '-']);
  } else {
    rows.push([
      'TOTAL',
      `Ringkasan Kepatuhan JSA — ${record.documentRef || 'Izin Kerja Khusus'}`,
      `${passed}/${items.length} (${pct}%)`,
      record.notes?.trim() || `Status: ${record.status}`,
    ]);
  }

  return {
    title: `DOKUMEN JSA & ${(record.documentRef || 'WORK PERMIT').toUpperCase()} — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Pekerjaan : ${record.title}`,
      `Lokasi : ${record.location} · Pelaksana : ${record.rcaSummary || record.pic}`,
      `Tanggal : ${record.date}${record.dueDate ? ` s/d ${record.dueDate}` : ''} · Pengawas HSE : ${record.pic} · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `jsa-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['NO', 'SYARAT KESELAMATAN & ANALISIS BAHAYA (JSA)', 'STATUS', 'CATATAN / PENGENDALIAN'],
    rows,
    signatories: [
      { heading: 'Pengawas / Pemohon,', name: record.pic, role: 'Tim HSE / FMSGA' },
      { heading: 'Menyetujui,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}


export function buildSinglePascaBencanaReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const data = record.pascaBencanaFormData;
  const def = data ? getPascaBencanaFormDef(data.kind) : null;
  return {
    title: def ? `${def.title} — ${record.code}` : `${record.title} — ${record.code}`,
    subtitle: '',
    metaLines: [
      ...(def ? [`Kode Formulir : ${def.formCode}`] : []),
      `Nomor Dokumen : ${record.code}`,
      `Tanggal : ${record.date} · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }),
    preparedBy,
    filenameBase: `pasca-bencana-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['URAIAN', 'ISIAN'],
    rows: data ? flattenPascaBencanaForm(data).map((r) => [r.label, r.value]) : [[record.title, record.notes ?? '']],
    signatories: def
      ? def.signers.map((sg) => ({
          heading: sg.heading,
          name: data?.values[sg.key] ?? '',
          role: sg.role,
        }))
      : [],
    hidePengesahan: true,
    pascaBencanaForm: data,
    documentNumber: record.code,
  };
}


export function buildSinglePcraFrm021Report(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const data = record.pcraData?.frm021;
  const def = data ? getPcraFrm021FormDef(data.kind) : null;
  return {
    title: def ? `${def.title} — ${record.code}` : `${record.title} — ${record.code}`,
    subtitle: '',
    metaLines: [
      'Kode Formulir : FRM/MHG/K3/021-00',
      `Nomor Dokumen : ${record.code}`,
      `Tanggal : ${record.date} · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }),
    preparedBy,
    filenameBase: `pcra-frm021-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['URAIAN', 'ISIAN'],
    rows: data
      ? flattenPcraFrm021Form(data.kind, data.values).map((r) => [r.label, r.value])
      : [[record.title, record.notes ?? '']],
    signatories: def
      ? def.signers.map((sg) => ({
          heading: sg.heading,
          name: data?.values[`signer_${sg.key}_nama`] ?? '',
          role: '',
        }))
      : [],
    hidePengesahan: true,
    pcraFrm021Form: data,
    documentNumber: record.code,
  };
}

export function buildPcraFrm021ArchiveReport(
  kind: PcraFrm021Kind,
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const def = getPcraFrm021FormDef(kind);
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows = sorted.map((rec, idx) => [
    String(idx + 1),
    rec.code,
    rec.date,
    rec.pcraData?.projectName ?? rec.title,
    rec.location,
    rec.pic,
    rec.status,
  ]);
  if (rows.length === 0) {
    rows.push(['-', '-', '-', `Belum ada data ${def.displayTitle} tercatat.`, '-', '-', '-']);
  }
  return {
    title: `REKAPITULASI ${def.title} — MAYAPADA HOSPITAL KUNINGAN`,
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Konstruksi dan Renovasi',
      'Kode Formulir : FRM/MHG/K3/021-00',
      `Total ${def.displayTitle} : ${sorted.length} Dokumen`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }),
    preparedBy,
    filenameBase: `rekap-${def.docPrefix.toLowerCase()}-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: ['NO', 'NOMOR DOKUMEN', 'TANGGAL', 'NAMA KEGIATAN', 'LOKASI', 'PIC', 'STATUS'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildPascaBencanaRekapReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows = sorted.map((rec, idx) => {
    const def = rec.pascaBencanaFormData
      ? getPascaBencanaFormDef(rec.pascaBencanaFormData.kind)
      : null;
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      def?.displayTitle ?? rec.title,
      def?.formCode ?? rec.documentRef ?? '-',
      rec.location,
      rec.pic,
      rec.status,
    ];
  });
  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada dokumen pasca bencana tercatat.', '-', '-', '-', '-']);
  }
  return {
    title: 'REKAPITULASI DOKUMEN PASCA BENCANA — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Kedaruratan dan Bencana',
      `Total Dokumen Pasca Bencana : ${sorted.length} Dokumen`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }),
    preparedBy,
    filenameBase: `rekap-pasca-bencana-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: ['NO', 'NOMOR DOKUMEN', 'TANGGAL', 'DOKUMEN', 'KODE FORMULIR', 'LOKASI', 'PIC', 'STATUS'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleEmergencyCallLiftReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const data = record.emergencyCallLiftData;
  const unit = data ? getEmergencyCallLiftUnit(data.unitId) : null;
  return {
    title: `CEKLIST PEMERIKSAAN EMERGENCY CALL LIFT — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Nomor Dokumen : ${record.code}`,
      ...(data ? [`Periode : ${data.periode} · Unit : ${unit?.nama ?? data.kodeUnit}`] : []),
      `Tanggal : ${record.date} · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }),
    preparedBy,
    filenameBase: `emergency-call-lift-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['NO', 'ITEM PEMERIKSAAN & KRITERIA', 'SESUAI', 'TIDAK', 'KETERANGAN / TINDAK LANJUT'],
    rows: data
      ? data.items.map((item, idx) => [
          String(idx + 1),
          item.kriteria ? `${item.label} — ${item.kriteria}` : item.label,
          item.penilaian === 'Sesuai' ? '☑' : '☐',
          item.penilaian === 'Tidak' ? '☑' : '☐',
          item.keterangan,
        ])
      : [[record.title, record.notes ?? '', '', '', '']],
    signatories: data
      ? [
          { heading: 'Diperiksa Oleh (Teknisi / HSE),', name: data.petugasPemeriksa, role: 'Teknisi / HSE' },
          { heading: 'Dikonfirmasi Oleh (Petugas FCC),', name: data.petugasFcc, role: 'Petugas FCC' },
          { heading: 'Mengetahui (Kepala Bagian / HSE),', name: '', role: 'Kepala Bagian / HSE' },
        ]
      : [],
    hidePengesahan: true,
    emergencyCallLift: data,
    documentNumber: record.code,
    documentationPhotos: data?.documentationPhotos ?? record.documentationPhotos ?? [],
  };
}

export function buildEmergencyCallLiftRekapReport(
  records: HseRecord[],
  periode: string,
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => a.code.localeCompare(b.code));
  const rows = sorted.map((rec, idx) => {
    const data = rec.emergencyCallLiftData;
    const compliance = data ? computeEmergencyCallLiftCompliance(data) : null;
    return [
      String(idx + 1),
      rec.code,
      data?.periode ?? periode,
      data ? getEmergencyCallLiftUnit(data.unitId).nama : rec.title,
      rec.documentRef ?? '-',
      compliance ? `${compliance.sesuai}/${compliance.total} (${compliance.pct}%)` : '-',
      rec.pic,
      rec.status,
    ];
  });
  if (rows.length === 0) {
    rows.push(['-', '-', periode, 'Belum ada ceklis Emergency Call Lift pada periode ini.', '-', '-', '-', '-']);
  }
  return {
    title: `REKAPITULASI CEKLIST EMERGENCY CALL LIFT PERIODE ${periode} — MAYAPADA HOSPITAL KUNINGAN`,
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Proteksi Kebakaran',
      `Periode : ${periode} · Total Ceklis : ${sorted.length}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }),
    preparedBy,
    filenameBase: `rekap-emergency-call-lift-${periode}`,
    summaryMetrics: [],
    headers: ['NO', 'NOMOR DOKUMEN', 'PERIODE', 'UNIT LIFT', 'KODE UNIT', 'HASIL SESUAI', 'PETUGAS PEMERIKSA', 'STATUS'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSafetyChecklistRekapReport(
  reportTitle: string,
  slug: string,
  records: HseRecord[],
  preparedBy: string,
  detailHeader = 'KETERANGAN / TEMUAN'
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.checklist ?? [];
    const passed = items.filter((c) => c.checked).length;
    const total = items.length;
    const pct = total > 0 ? Math.round((passed / total) * 100) : 100;
    const findings = items
      .filter((c) => !c.checked)
      .map((f) => (f.note ? `${f.label} (${f.note})` : f.label));
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      rec.location,
      rec.rcaSummary || rec.title,
      rec.pic,
      total > 0 ? `${passed}/${total} (${pct}%)` : '-',
      findings.length > 0 ? findings.join('; ') : rec.notes || 'Seluruh indikator terpenuhi',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', `Belum ada data ${reportTitle}.`, '-', '-', '-', '-', '-']);
  }

  return {
    title: `REKAPITULASI ${reportTitle.toUpperCase()} — MAYAPADA HOSPITAL KUNINGAN`,
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Keselamatan Kerja',
      `Total Inspeksi Tercatat : ${sorted.length} Lembar`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-${slug}-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL',
      'LOKASI / AREA',
      'UNIT / TENANT / OBJEK',
      'PETUGAS',
      'KEPATUHAN',
      detailHeader,
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleSafetyChecklistReport(
  reportTitle: string,
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const items = record.checklist ?? [];
  const passed = items.filter((i) => i.checked).length;
  const pct = items.length > 0 ? Math.round((passed / items.length) * 100) : 100;

  const rows: string[][] = items.map((item, idx) => [
    String(idx + 1),
    item.label,
    item.checked ? 'SESUAI' : 'TEMUAN',
    item.note?.trim() || (item.checked ? 'Memenuhi standar keselamatan RS' : 'Perlu tindak lanjut'),
  ]);

  if (rows.length === 0) {
    rows.push(['-', 'Belum ada rincian checklist.', '-', record.notes || '-']);
  } else {
    rows.push([
      'TOTAL',
      `Ringkasan Kepatuhan — ${record.location}`,
      `${passed}/${items.length} (${pct}%)`,
      record.notes?.trim() || `Status: ${record.status}`,
    ]);
  }

  return {
    title: `${reportTitle.toUpperCase()} — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Lokasi / Area : ${record.location}${record.rcaSummary ? ` · ${record.rcaSummary}` : ''}`,
      `Tanggal : ${record.date}${record.dueDate ? ` · Kedaluwarsa Terdekat : ${record.dueDate}` : ''}`,
      `Petugas : ${record.pic} · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `checklist-${record.code.toLowerCase()}-${record.date}`,
    documentationPhotos: recordDocumentationPhotos(record),
    summaryMetrics: [],
    headers: ['NO', 'INDIKATOR PEMERIKSAAN', 'HASIL', 'KETERANGAN / TEMUAN'],
    rows,
    signatories: [
      { heading: 'Petugas Inspeksi,', name: record.pic, role: 'Tim HSE / FMSGA' },
      { heading: 'Mengetahui,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

export function buildFacilityTourRekapReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const data = resolveFacilityTourData(rec);
    const comp = computeFacilityTourCompliance(data.items);
    const temuanCount = data.temuanLainnya.length;
    const hadirCount = data.daftarHadir?.attendees.length ?? 0;
    return [
      String(idx + 1),
      rec.code,
      data.gambaranUmum.tanggalInspeksi || rec.date,
      data.gambaranUmum.namaSatkerRuangan || rec.location,
      data.gambaranUmum.jenisPelayanan || '-',
      `${comp.compliant}/${comp.applicable} (${comp.pct}%) · ${comp.nonCompliant} Temuan · ${comp.naCount} NA`,
      `${temuanCount} Temuan · ${hadirCount} Hadir`,
      data.gambaranUmum.pelaksanaInspeksi || rec.pic,
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada data Ronde Fasilitas.', '-', '-', '-', '-', '-']);
  }

  return {
    title: `REKAPITULASI RONDE FASILITAS (${FACILITY_TOUR_DOC_CODE}) — MAYAPADA HOSPITAL KUNINGAN`,
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Keselamatan Kerja',
      `Formulir Resmi : ${FACILITY_TOUR_DOC_CODE} · Total Kegiatan : ${sorted.length} Inspeksi`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-ronde-fasilitas-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL',
      'SATKER / RUANGAN',
      'JENIS PELAYANAN',
      'KEPATUHAN CEKLIS (A–D)',
      'TEMUAN & PESERTA',
      'PELAKSANA HSE',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildFacilityTourDetailReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const data = resolveFacilityTourData(record);
  const comp = computeFacilityTourCompliance(data.items);
  const entryMap = new Map(data.items.map((e) => [e.id, e]));
  const rows: string[][] = [];

  // Kolom Lokasi/Area/Ruang: baris bertemuan menampilkan nama
  // ruangan/area spesifik temuannya (digabung bila beberapa temuan
  // menempel pada satu butir); baris tanpa temuan menampilkan nama
  // lantai ronde seperti contoh tulisan tangan.
  const rondeFloor = data.gambaranUmum.namaSatkerRuangan || '-';
  const findingLocationsByItem = new Map<string, string[]>();
  for (const f of deriveFindingsFromLegacy(data)) {
    if (!f.checklistItemId) continue;
    let loc = f.location.trim();
    if (!loc || loc === rondeFloor) {
      const paren = f.caption.trim().match(/\(([^)]+)\)\s*$/);
      if (paren) loc = paren[1].trim();
    }
    if (!loc || loc === rondeFloor) continue;
    const list = findingLocationsByItem.get(f.checklistItemId) ?? [];
    if (!list.includes(loc)) list.push(loc);
    findingLocationsByItem.set(f.checklistItemId, list);
  }

  for (const sec of FACILITY_TOUR_SECTIONS) {
    rows.push([sec.id, sec.title, '', '', '', '', '']);
    const secItems = FACILITY_TOUR_TEMPLATE_ITEMS.filter((t) => t.section === sec.id);
    for (const tpl of secItems) {
      const entry = entryMap.get(tpl.id);
      const ans = entry?.answer ?? tpl.safeAnswer;
      const label = tpl.subCode
        ? `${tpl.groupTitle} — ${tpl.subCode} ${tpl.conditionLabel}`
        : tpl.conditionLabel;
      rows.push([
        `${tpl.groupNo}${tpl.subCode ? ` ${tpl.subCode}` : ''}`,
        label,
        ans === 'Ya' ? '✓' : '',
        ans === 'Tidak' ? '✓' : '',
        ans === 'NA' ? '✓' : '',
        // Kolom lokasi berisi nama ruangan/area temuan; tanpa
        // lokasi spesifik dikosongkan (bukan nama lantai).
        findingLocationsByItem.get(tpl.id)?.join(', ') ||
          (entry?.lokasiArea && entry.lokasiArea !== rondeFloor ? entry.lokasiArea : ''),
        // KETERANGAN dikosongkan seperti formulir contoh; temuan
        // dirinci pada bagian Hasil Temuan.
        '',
      ]);
    }
  }

  if (data.temuanLainnya.length > 0) {
    rows.push(['TEMUAN', 'HASIL TEMUAN / KONDISI LAINNYA', '', '', '', '', '']);
    data.temuanLainnya.forEach((finding, idx) => {
      rows.push([
        String(idx + 1),
        finding,
        '',
        '',
        '',
        data.gambaranUmum.namaSatkerRuangan || record.location,
        'Tindak lanjut perbaikan',
      ]);
    });
  }

  if (data.daftarHadir && data.daftarHadir.attendees.length > 0) {
    rows.push([
      'ABSEN',
      `DAFTAR HADIR FACILITY TOUR (${data.daftarHadir.docCode})`,
      '',
      '',
      '',
      '',
      '',
    ]);
    data.daftarHadir.attendees.forEach((att, idx) => {
      rows.push([
        String(idx + 1),
        `${att.namaLengkap}${att.nik ? ` (${att.nik})` : ''}`,
        att.posisiJabatan || '-',
        att.divisiDepartemen || '-',
        att.jamHadir || '-',
        data.daftarHadir?.tempat || data.gambaranUmum.namaSatkerRuangan,
        'Hadir',
      ]);
    });
  }

  if (data.notulen && data.notulen.rows.length > 0) {
    rows.push([
      'NOTULEN',
      `FORMULIR NOTULEN PENGAWASAN MFK (${data.notulen.docCode})`,
      '',
      '',
      '',
      '',
      '',
    ]);
    for (const row of data.notulen.rows) {
      if (!row.keteranganActionPlan.trim()) continue;
      rows.push([
        String(row.no),
        `${row.topikIssue} — ${row.keteranganActionPlan}`,
        '',
        '',
        '',
        row.pic.replace(/\n/g, ', '),
        row.ket || '-',
      ]);
    }
  }

  return {
    title: `FORMULIR INSPEKSI KESELAMATAN DI RUANGAN/INSTALASI — ${data.gambaranUmum.namaSatkerRuangan.toUpperCase()}`,
    subtitle: '',
    metaLines: [
      `No. Formulir : ${data.docCode} · Kode : ${record.code} · Tanggal Inspeksi : ${data.gambaranUmum.tanggalInspeksi || record.date}`,
      `Satker / Ruangan : ${data.gambaranUmum.namaSatkerRuangan} · Jenis Pelayanan : ${data.gambaranUmum.jenisPelayanan || '-'}`,
      `Petugas Medis : ${data.gambaranUmum.jumlahPetugasMedis || '-'} · Non Medis : ${data.gambaranUmum.jumlahPetugasNonMedis || '-'} · Kapasitas Pasien : ${data.gambaranUmum.kapasitasPasien || '-'}`,
      `Kepatuhan Ceklis : ${comp.compliant}/${comp.applicable} (${comp.pct}%) · Temuan Ceklis : ${comp.nonCompliant} · NA : ${comp.naCount} · Temuan Lainnya : ${data.temuanLainnya.length}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `ronde-fasilitas-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['NO', 'KONDISI / URAIAN', 'YA', 'TIDAK', 'NA', 'LOKASI / AREA / PIC', 'KETERANGAN'],
    rows,
    // Tanpa bagian Pengesahan: tanda tangan di bawah adalah
    // penandatangan ceklis ronde (Unit Head FMS, GA, dan HSE).
    hidePengesahan: true,
    signatories: [
      { heading: 'Unit Head FMS,', name: 'Selamet Efendi', role: 'FMSGA' },
      { heading: 'Unit Head GA,', name: 'Uly Puspita Sari', role: 'General Affair' },
      { heading: 'Unit Head HSE,', name: 'Dedi Handoko', role: 'Health Safety Environment' },
    ],
  };
}

/**
 * Penandatangan dokumen hasil inspeksi tenant (keputusan pengguna
 * 2026-12-21): Unit Head HSE dan Kadept FMSGA. Paraf Penanggung Jawab
 * Tenant serta Paraf Supervisi FMS/GA/HSE per minggu tetap menjadi
 * isian paraf di dalam formulir, bukan penandatangan dokumen.
 */
export function tenantAuditSignatories(menyetujuiKadept?: string): ReportSignatory[] {
  return [
    { heading: 'Unit Head HSE,', name: 'Dedi Handoko', role: 'Health Safety Environment' },
    {
      heading: 'Kadept FMSGA,',
      name: menyetujuiKadept?.trim() || 'Suwari',
      role: 'FMSGA',
    },
  ];
}

export function buildTenantAuditRekapReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const ta = resolveTenantAuditData(rec);
    const comp = computeTenantAuditCompliance(ta.items);
    const naSuffix = comp.totalNaMarks > 0 ? ` · ${comp.totalNaMarks} N/A` : '';
    return [
      String(idx + 1),
      rec.code,
      ta.periodeAudit || rec.date.slice(0, 7),
      ta.namaTenant || rec.title,
      ta.lokasiTenant || rec.location,
      ta.namaPicTenant || '-',
      `${comp.activeWeeks}/4 Minggu`,
      `${comp.pct}% (${comp.totalSMarks}/${comp.totalApplicableMarks}) · ${comp.itemsWithTs} TS${naSuffix}`,
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada data Audit Tenant.', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI AUDIT KESELAMATAN & KEPATUHAN TENANT — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Keselamatan Kerja · Supervisi FMS / GA / HSE',
      `Total Tenant Diaudit : ${sorted.length} Tenant · 8 Kategori (93 Indikator · Week 1–4 · S / TS / N/A)`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-audit-tenant-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'PERIODE AUDIT',
      'NAMA TENANT',
      'LOKASI TENANT',
      'PIC TENANT',
      'SUPERVISI',
      'KEPATUHAN (S/TS/N/A)',
      'STATUS',
    ],
    rows,
    signatories: tenantAuditSignatories(),
  };
}

export function buildTenantAuditDetailReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const ta = resolveTenantAuditData(record);
  const comp = computeTenantAuditCompliance(ta.items);
  const entryMap = new Map(ta.items.map((e) => [e.id, e]));
  const formatMark = (m?: string) => (m === 'NA' ? 'N/A' : m || '-');
  const rows: string[][] = [];

  for (const sec of TENANT_AUDIT_SECTIONS) {
    rows.push(['', sec.title, '', '', '', '', '', '', '', '']);
    const secItems = TENANT_AUDIT_TEMPLATE_ITEMS.filter((t) => t.section === sec.id);
    for (const tpl of secItems) {
      const e = entryMap.get(tpl.id);
      const docLabel = e?.dokumentasiTemuan
        ? e.dokumentasiTemuanName
          ? `Foto: ${e.dokumentasiTemuanName}`
          : 'Foto terlampir'
        : '-';
      rows.push([
        String(tpl.no),
        `${tpl.item}${tpl.isAddedItem ? ' [Item Tambahan]' : ''}`,
        tpl.criterion,
        formatMark(e?.w1),
        formatMark(e?.w2),
        formatMark(e?.w3),
        formatMark(e?.w4),
        e?.temuan || '-',
        docLabel,
        e?.rencanaTindakLanjut || '-',
      ]);
    }
  }

  rows.push([
    'PARAF',
    'PARAF SUPERVISI & PENANGGUNG JAWAB TENANT',
    'Mingguan (W1 – W4)',
    `PJ: ${ta.parafPjTenant.w1 || '-'}`,
    `PJ: ${ta.parafPjTenant.w2 || '-'}`,
    `PJ: ${ta.parafPjTenant.w3 || '-'}`,
    `PJ: ${ta.parafPjTenant.w4 || '-'}`,
    `FMS: ${ta.pelaksanaFms || '-'} · GA: ${ta.pelaksanaGa || '-'}`,
    '-',
    `HSE: ${ta.pelaksanaK3l || '-'}`,
  ]);

  if (ta.catatanTambahan.trim()) {
    rows.push([
      'CATATAN',
      'CATATAN TAMBAHAN / TEMUAN LAINNYA',
      ta.catatanTambahan.trim(),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ]);
  }

  const tenantSlug = (ta.namaTenant || record.code || 'tenant')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const naMeta = comp.totalNaMarks > 0 ? ` · ${comp.totalNaMarks} N/A (Tidak Tersedia)` : '';

  return {
    title: `CEKLIST AUDIT KESELAMATAN & KEPATUHAN TENANT — ${(ta.namaTenant || record.title).toUpperCase()}`,
    subtitle: '',
    metaLines: [
      `Nama Tenant : ${ta.namaTenant} · Periode Audit : ${ta.periodeAudit}`,
      `Nama PIC Tenant : ${ta.namaPicTenant || '-'} · Lokasi Tenant : ${ta.lokasiTenant}`,
      `Tanggal Supervisi : W1 (${ta.weekDates.w1 || '-'}) · W2 (${ta.weekDates.w2 || '-'}) · W3 (${ta.weekDates.w3 || '-'}) · W4 (${ta.weekDates.w4 || '-'})`,
      `Kepatuhan : ${comp.pct}% (${comp.totalSMarks}/${comp.totalApplicableMarks} S)${naMeta} · ${comp.itemsWithTs} Item Tidak Sesuai (TS) — Batas perbaikan maks. 2 minggu`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `ceklist-audit-tenant-${tenantSlug}-${record.date}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'ITEM',
      'DEFINISI / KRITERIA SESUAI (S)',
      'W1',
      'W2',
      'W3',
      'W4',
      'TEMUAN',
      'DOKUMENTASI TEMUAN',
      'RENCANA TINDAK LANJUT & BATAS WAKTU',
    ],
    rows,
    // Penandatangan dokumen: Unit Head HSE & Kadept FMSGA. Nama
    // pelaksana supervisi FMS/GA/HSE tetap tampil pada baris PARAF
    // di atas sebagai paraf isian formulir.
    signatories: tenantAuditSignatories(ta.menyetujuiKadept),
  };
}

export function buildRiskAreaMappingReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.checklist ?? [];
    const passed = items.filter((c) => c.checked).length;
    return [
      String(idx + 1),
      rec.code,
      rec.documentRef || 'Keselamatan',
      rec.location,
      rec.title,
      rec.riskLevel || 'Tinggi',
      rec.rcaSummary || '-',
      items.length > 0 ? `${passed}/${items.length} Kontrol Aktif` : '-',
      rec.notes || '-',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada pemetaan area berisiko.', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'DAFTAR AREA BERISIKO (KESELAMATAN, KEAMANAN & SELF-HARM) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Perpustakaan Dokumen',
      `Total Area Terpetakan : ${sorted.length} Area Berisiko`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `daftar-area-berisiko-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'KATEGORI RISIKO',
      'LOKASI / UNIT',
      'NAMA AREA',
      'TINGKAT RISIKO',
      'POTENSI BAHAYA SPESIFIK',
      'KONTROL MITIGASI',
      'TINDAKAN PENGENDALIAN',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildFirstAidKitReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.checklist ?? [];
    const passed = items.filter((c) => c.checked).length;
    const pct = items.length > 0 ? Math.round((passed / items.length) * 100) : 100;
    return [
      String(idx + 1),
      rec.code,
      rec.location,
      rec.title,
      rec.documentRef || 'Tipe B (26–50 Pekerja)',
      rec.date,
      rec.dueDate || '-',
      items.length > 0 ? `${passed}/${items.length} (${pct}%)` : '-',
      rec.notes || '-',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', 'Belum ada data inventaris & checklist Kotak P3K.', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'INVENTARIS & CHECKLIST KELENGKAPAN KOTAK P3K — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Permenaker No. 15 Tahun 2008',
      `Total Kotak P3K Terdaftar : ${sorted.length} Unit`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `checklist-kotak-p3k-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'LOKASI / UNIT',
      'IDENTITAS KOTAK P3K',
      'TIPE KOTAK',
      'TGL INSPEKSI',
      'EXP TERDEKAT',
      'KELENGKAPAN',
      'CATATAN / TEMUAN',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

// ============================================================================
// KESEHATAN KERJA (3 PILAR) EXPORT BUILDERS
// ============================================================================

export function buildStaffInfectionExposureReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.checklist ?? [];
    const passed = items.filter((c) => c.checked).length;
    return [
      String(idx + 1),
      rec.code,
      rec.location,
      rec.flowDetail || rec.title,
      rec.documentRef || 'Airborne / Droplet',
      typeof rec.numericValue === 'number' ? `${rec.numericValue} Staf` : '-',
      rec.riskLevel || 'Tinggi',
      items.length > 0 ? `${passed}/${items.length} Sesuai` : '-',
      rec.notes || rec.rcaSummary || '-',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', 'Belum ada data identifikasi staf terpapar infeksi.', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'DATA IDENTIFIKASI STAF TERPAPAR INFEKSI — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Kesehatan Kerja & PPI',
      `Total Pendataan Tercatat : ${sorted.length} Kelompok / Unit Kerja`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `identifikasi-staf-terpapar-infeksi-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'UNIT / AREA KERJA',
      'KELOMPOK STAF',
      'JALUR PAPARAN',
      'JML STAF',
      'RISIKO',
      'KONTROL PPI/HSE',
      'CATATAN & TINDAK LANJUT',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildInfectionRiskAreaReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.checklist ?? [];
    const passed = items.filter((c) => c.checked).length;
    return [
      String(idx + 1),
      rec.code,
      rec.location,
      rec.title,
      rec.documentRef || 'Airborne / Droplet',
      rec.riskLevel || 'Tinggi',
      typeof rec.numericValue === 'number' ? `${rec.numericValue} Staf` : '-',
      items.length > 0 ? `${passed}/${items.length} Kontrol Aktif` : '-',
      rec.notes || '-',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', 'Belum ada data mapping area kerja berbasis risiko infeksi.', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'MAPPING AREA KERJA BERBASIS RISIKO INFEKSI — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Kesehatan Kerja & PPI',
      `Total Area Terpetakan : ${sorted.length} Area Kerja`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `mapping-area-risiko-infeksi-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'UNIT / LOKASI',
      'AREA KERJA',
      'JALUR TRANSMISI',
      'TINGKAT RISIKO',
      'STAF TERPAPAR',
      'KONTROL PENGENDALIAN',
      'REKOMENDASI / CATATAN',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildStaffMcuReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const coverage =
      typeof rec.numericValue === 'number'
        ? rec.numericTarget
          ? `${rec.numericValue}/${rec.numericTarget} ${rec.numericUnit || 'Staf'}`
          : `${rec.numericValue} ${rec.numericUnit || 'Staf'}`
        : '-';
    return [
      String(idx + 1),
      rec.code,
      rec.documentRef || 'MCU Berkala Tahunan',
      rec.title,
      rec.location,
      rec.date,
      rec.dueDate || '-',
      coverage,
      rec.rcaSummary || 'Fit to Work',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', 'Belum ada data monitoring pemeriksaan kesehatan staf.', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI MONITORING PEMERIKSAAN KESEHATAN STAF (MCU) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) & Human Capital',
      `Total Program / Rekap MCU Tercatat : ${sorted.length} Data Pemeriksaan`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `monitoring-mcu-staf-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'JENIS PEMERIKSAAN',
      'PROGRAM / NAMA STAF',
      'UNIT KERJA',
      'TGL PERIKSA',
      'JADWAL BERIKUTNYA',
      'CAKUPAN',
      'HASIL KELAIKAN',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildViolenceRiskAreaReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.checklist ?? [];
    const passed = items.filter((c) => c.checked).length;
    return [
      String(idx + 1),
      rec.code,
      rec.documentRef || 'Kekerasan Fisik & Agitasi Pasien',
      rec.location,
      rec.title,
      rec.riskLevel || 'Tinggi',
      rec.rcaSummary || '-',
      items.length > 0 ? `${passed}/${items.length} Mitigasi Aktif` : '-',
      rec.notes || '-',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', 'Belum ada data daftar area berpotensi kekerasan.', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'DAFTAR AREA BERPOTENSI KEKERASAN (WORKPLACE VIOLENCE / CODE GREY) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Kesehatan Kerja & Keamanan',
      `Total Area Terpetakan : ${sorted.length} Area Berpotensi`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `daftar-area-berpotensi-kekerasan-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'KATEGORI POTENSI',
      'UNIT / LOKASI',
      'NAMA AREA',
      'TINGKAT RISIKO',
      'IDENTIFIKASI POTENSI KEKERASAN',
      'KONTROL MITIGASI',
      'LANGKAH MITIGASI',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleHealthRecordReport(
  reportTitle: string,
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const items = record.checklist ?? [];
  const passed = items.filter((c) => c.checked).length;
  const pct = items.length > 0 ? Math.round((passed / items.length) * 100) : 100;

  const rows: string[][] = items.map((item, idx) => [
    String(idx + 1),
    item.label,
    item.checked ? 'SESUAI / AKTIF' : 'PERLU TINDAK LANJUT',
    item.note?.trim() || (item.checked ? 'Memenuhi standar HSE' : 'Belum terpenuhi'),
  ]);

  if (rows.length === 0) {
    rows.push(['-', 'Rincian pemantauan / kajian kesehatan kerja', record.status, record.notes || record.rcaSummary || '-']);
  } else {
    rows.push([
      'TOTAL',
      `Ringkasan Kepatuhan — ${record.title}`,
      `${passed}/${items.length} (${pct}%)`,
      record.notes?.trim() || `Status: ${record.status}`,
    ]);
  }

  return {
    title: `${reportTitle.toUpperCase()} — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Unit / Area : ${record.location}${record.documentRef ? ` · ${record.documentRef}` : ''}`,
      `Tanggal : ${record.date}${record.dueDate ? ` · Jadwal Berikutnya : ${record.dueDate}` : ''}`,
      `PIC : ${record.pic} · Risiko : ${record.riskLevel || 'Sedang'} · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `kesehatan-kerja-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['NO', 'INDIKATOR / KONTROL KESEHATAN KERJA', 'HASIL', 'KETERANGAN / TINDAK LANJUT'],
    rows,
    signatories: [
      { heading: 'Petugas / PIC,', name: record.pic, role: 'Tim HSE / Kesehatan Kerja' },
      { heading: 'Mengetahui,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

// ============================================================================
// PENANGANAN KEDARURATAN BENCANA (HVA & DISASTER DRILL) EXPORT BUILDERS
// ============================================================================

export function buildHvaMatrixReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort(
    (a, b) => (b.numericValue ?? 0) - (a.numericValue ?? 0) || b.date.localeCompare(a.date)
  );
  const rows: string[][] = sorted.map((rec, idx) => {
    const scoreItems = rec.checklist ?? [];
    const getScore = (id: string) => scoreItems.find((c) => c.id === id)?.note ?? '-';
    const riskPct = typeof rec.numericValue === 'number' ? `${rec.numericValue}%` : '-';
    return [
      String(idx + 1),
      rec.code,
      rec.documentRef || 'Eksternal',
      rec.flowDetail || '-',
      rec.title,
      getScore('hva-prob'),
      `${getScore('hva-human')}/${getScore('hva-prop')}/${getScore('hva-biz')}`,
      `${getScore('hva-prep')}/${getScore('hva-int')}/${getScore('hva-ext')}`,
      `${riskPct} (${rec.riskLevel || 'Sedang'})`,
      rec.notes || '-',
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', '-', 'Belum ada data identifikasi risiko bencana (HVA).', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'MATRIKS ANALISIS KERENTANAN BAHAYA (HVA) INTERNAL & EKSTERNAL — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Keselamatan, Kesehatan Kerja, dan Lingkungan (HSE) · Penanganan Kedaruratan Bencana',
      `Total Bahaya Dianalisis : ${sorted.length} Risiko Bencana (Urut Risiko Relatif Tertinggi)`,
      'Skala HVA : 0=N/A · 1=Rendah/Baik · 2=Sedang · 3=Tinggi/Rentan · Dampak (Manusia/Properti/Layanan) · Kesiapan (Pra/Internal/Eksternal)',
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `matriks-hva-bencana-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'LINGKUP',
      'KELOMPOK BAHAYA',
      'JENIS BAHAYA / BENCANA',
      'PROB',
      'DAMPAK (M/P/L)',
      'KESIAPAN (P/I/E)',
      'RISIKO RELATIF',
      'MITIGASI & PENGENDALIAN',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleHvaReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const items = record.checklist ?? [];
  const rows: string[][] = items.map((item, idx) => [
    String(idx + 1),
    item.label,
    item.note ? `${item.note} / 3` : '-',
    Number(item.note) >= 3
      ? 'Tinggi / Rentan — Prioritas Mitigasi'
      : Number(item.note) === 2
        ? 'Sedang — Perlu Pengendalian'
        : 'Rendah / Kesiapan Baik',
  ]);

  rows.push([
    'TOTAL',
    `Risiko Relatif HVA — ${record.title}`,
    typeof record.numericValue === 'number' ? `${record.numericValue}%` : '-',
    `Tingkat Risiko: ${record.riskLevel || 'Sedang'} · ${record.notes || '-'}`,
  ]);

  return {
    title: `LEMBAR ANALISIS KERENTANAN BAHAYA (HVA) — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Lingkup & Kelompok : ${record.documentRef || 'Eksternal'} · ${record.flowDetail || '-'}`,
      `Lokasi Terdampak : ${record.location} · Tanggal Kajian : ${record.date}`,
      `PIC : ${record.pic} · Risiko Relatif : ${record.numericValue ?? '-'}% (${record.riskLevel || 'Sedang'})`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `lembar-hva-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['NO', 'PARAMETER SKORING HVA', 'SKOR (0–3)', 'INTERPRETASI / CATATAN'],
    rows,
    signatories: [
      { heading: 'Penyusun HVA,', name: record.pic, role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

export function buildOfficialHvaWorkbookReport(
  workbook: HvaYearWorkbook,
  scope: 'all' | HvaFmsId,
  preparedBy: string,
  customFms: HvaFmsCategoryMeta[] = []
): PrintableReportData {
  const fmsOrder: HvaFmsId[] = [
    ...HVA_FMS_ORDER,
    ...customFms.map((m) => m.id),
  ];
  const fmsMeta: Record<string, HvaFmsCategoryMeta> = { ...HVA_FMS_META };
  for (const m of customFms) fmsMeta[m.id] = m;
  const generatedAt = new Date().toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });
  const signatories = workbook.signatories.map((s) => ({
    heading: s.roleLabel,
    name: s.name,
    role: s.title,
  }));

  if (scope === 'all') {
    const summary = computeHvaOverallSummary(workbook, fmsOrder);
    const rows: string[][] = fmsOrder.map((id) => {
      const meta = fmsMeta[id];
      const st = summary.byCategory[id];
      const formatTop = (idx: number) => {
        const item = st.top3[idx];
        return item ? `${item.event} (${item.riskPct}%)` : '-';
      };
      return [
        meta.code,
        `${meta.indonesianTitle} · ${meta.shortName}`,
        String(st.eventCount),
        st.avgProbability.toFixed(2),
        st.avgSeverity.toFixed(2),
        `${st.relativeRisk.toFixed(2)} (${st.relativeRiskPct}%)`,
        formatTop(0),
        formatTop(1),
        formatTop(2),
      ];
    });

    rows.push([
      'TOTAL',
      `Total untuk FMS (Rata-Rata ${fmsOrder.length} Program)`,
      String(summary.totalEvents),
      summary.totalProbability.toFixed(2),
      summary.totalSeverity.toFixed(2),
      `${summary.totalRelativeRisk.toFixed(2)} (${summary.totalRelativeRiskPct}%)`,
      summary.highestEvent
        ? `Puncak: ${summary.highestEvent.event} (${summary.highestEvent.riskPct}%)`
        : '-',
      `FMS Tertinggi: ${fmsMeta[summary.highestCategory.fmsId].code} (${summary.highestCategory.relativeRiskPct}%)`,
      `Standar JCI 7th Ed.`,
    ]);

    return {
      title: `Penilaian Kerentanan Bahaya (HVA) ${workbook.year} — RINGKASAN & 3 RISIKO TERTINGGI Per FMS`,
      subtitle: 'Mayapada Hospital Kuningan · Kaiser Permanente HVA Methodology (JCI 7th Ed. FMS 5 – FMS 12)',
      metaLines: [
        `Total Peristiwa Dinilai : ${summary.totalEvents} peristiwa pada ${fmsOrder.length} kategori FMS (FMS 5 – FMS 12${customFms.length > 0 ? ' + FMS tambahan' : ''})`,
        `Total Probabilitas : ${summary.totalProbability.toFixed(2)} · Total Keparahan : ${summary.totalSeverity.toFixed(2)} · Hazard Specific Risiko Relatif : ${summary.totalRelativeRisk.toFixed(2)} (${summary.totalRelativeRiskPct}%)`,
        `FMS Risiko Tertinggi : ${fmsMeta[summary.highestCategory.fmsId].indonesianTitle} (${summary.highestCategory.relativeRiskPct}%)`,
      ],
      generatedAt,
      preparedBy,
      filenameBase: `hva-ringkasan-mhkn-${workbook.year}`,
      summaryMetrics: [
        { label: 'Risiko Relatif Total', value: `${summary.totalRelativeRiskPct}%` },
        { label: 'Avg Probability', value: summary.totalProbability.toFixed(2) },
        { label: 'Avg Severity', value: summary.totalSeverity.toFixed(2) },
        { label: 'Total Peristiwa', value: String(summary.totalEvents) },
      ],
      headers: [
        'KODE',
        'KATEGORI FMS',
        'ITEM',
        'PROB',
        'SEV',
        'RISIKO RELATIF',
        'RISIKO TERTINGGI #1',
        'RISIKO TERTINGGI #2',
        'RISIKO TERTINGGI #3',
      ],
      rows,
      signatories,
    };
  }

  const meta = fmsMeta[scope] ?? HVA_FMS_META.fms5;
  const categoryRows = workbook.categories[scope] ?? [];
  const stats = computeHvaCategoryStats(scope, categoryRows);

  const rows: string[][] = categoryRows.map((item, idx) => {
    const pct = computeHvaEventRiskPct(item);
    const tier = getHvaRiskTier(pct);
    return [
      String(idx + 1),
      item.event,
      String(item.probability),
      String(item.humanImpact),
      String(item.propertyImpact),
      String(item.businessImpact),
      String(item.preparedness),
      String(item.internalResponse),
      String(item.externalResponse),
      `${pct}%`,
      tier.label,
    ];
  });

  rows.push([
    'AVG',
    `Rata-rata Nilai (${stats.eventCount} Peristiwa)`,
    stats.avgProbability.toFixed(2),
    stats.avgHumanImpact.toFixed(2),
    stats.avgPropertyImpact.toFixed(2),
    stats.avgBusinessImpact.toFixed(2),
    stats.avgPreparedness.toFixed(2),
    stats.avgInternalResponse.toFixed(2),
    stats.avgExternalResponse.toFixed(2),
    `${stats.relativeRiskPct}%`,
    `Risk ${stats.relativeRisk.toFixed(2)}`,
  ]);

  return {
    title: `PENILAIAN KERENTANAN BAHAYA (HVA ${workbook.year}) — ${meta.indonesianTitle.toUpperCase()}`,
    subtitle: `${meta.sheetSubtitle} · Mayapada Hospital Kuningan`,
    metaLines: [
      `Standar JCI 7th Ed. : ${meta.englishTitle} · Jumlah Peristiwa : ${stats.eventCount}`,
      `Average Probability : ${stats.avgProbability.toFixed(2)} · Average Severity : ${stats.avgSeverity.toFixed(2)} · Risiko Relatif : ${stats.relativeRisk.toFixed(2)} (${stats.relativeRiskPct}%)`,
      `Top 3 Risiko : ${
        stats.top3.map((t, i) => `#${i + 1} ${t.event} (${t.riskPct}%)`).join(' | ') || '-'
      }`,
    ],
    generatedAt,
    preparedBy,
    filenameBase: `hva-${scope}-mhkn-${workbook.year}`,
    summaryMetrics: [
      { label: 'Risiko Relatif', value: `${stats.relativeRiskPct}%` },
      { label: 'Avg Probability', value: stats.avgProbability.toFixed(2) },
      { label: 'Avg Severity', value: stats.avgSeverity.toFixed(2) },
      { label: 'Jumlah Peristiwa', value: String(stats.eventCount) },
    ],
    headers: [
      'NO',
      'PERISTIWA / BAHAYA',
      'PROB',
      'MANUSIA',
      'ALAT',
      'BISNIS',
      'SIAP',
      'INT',
      'EKS',
      'RISIKO',
      'TINGKAT',
    ],
    rows,
    signatories,
  };
}

function formatHsiRatingLabel(r: HsiRating): string {
  if (r === 'low') return 'Rendah';
  if (r === 'average') return 'Sedang';
  if (r === 'high') return 'Tinggi';
  return 'Tidak diisi';
}

export function buildOfficialHsiWorkbookReport(
  workbook: HsiYearWorkbook,
  scope: 'summary' | HsiModuleId | 'all_items',
  preparedBy: string
): PrintableReportData {
  const generatedAt = new Date().toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });
  const summary = computeHsiSummary(workbook);
  const signatories = workbook.signatories.map((s) => ({
    heading: s.roleLabel,
    name: s.name,
    role: s.title,
  }));

  if (scope === 'summary') {
    const rows: string[][] = HSI_MODULE_ORDER.map((id) => {
      const meta = HSI_MODULES_META[id];
      const st = summary.byModule[id];
      return [
        meta.indonesianTitle,
        `${st.countLow} / ${st.countAverage} / ${st.countHigh}${
          st.countBlank > 0 ? ` (${st.countBlank} Kosong)` : ''
        }`,
        `${st.weightedLow.toFixed(2)}%`,
        `${st.weightedAverage.toFixed(2)}%`,
        `${st.weightedHigh.toFixed(2)}%`,
        st.crudeIndex.toFixed(3),
        st.safetyIndex.toFixed(3),
        st.vulnerabilityIndex.toFixed(3),
        st.category,
        `${st.verticalWeight}%`,
      ];
    });

    rows.push([
      'INDEKS KESELAMATAN RUMAH SAKIT KESELURUHAN',
      `${summary.totalLow} / ${summary.totalAverage} / ${summary.totalHigh} (${summary.totalItems} Item)`,
      '-',
      '-',
      '-',
      '-',
      `${summary.overallSafetyIndex.toFixed(3)} (${summary.overallSafetyIndex.toFixed(2)})`,
      summary.overallVulnerabilityIndex.toFixed(3),
      summary.overallCategory,
      `${summary.verticalWeightTotal}%`,
    ]);

    return {
      title: `Indeks Keselamatan Rumah Sakit (HSI) ${workbook.year} — RINGKASAN Dasbor & HASIL Per MODUL`,
      subtitle:
        'Mayapada Hospital Kuningan · Standar WHO/PAHO Indeks Keselamatan Rumah Sakit (Edisi ke-2)',
      metaLines: [
        `Indeks Keselamatan Keseluruhan : ${summary.overallSafetyIndex.toFixed(2)} (${summary.overallSafetyIndex.toFixed(6)}) · Kategori : ${summary.overallCategory}`,
        `Indeks Kerentanan Keseluruhan : ${summary.overallVulnerabilityIndex.toFixed(3)} · Total Item Dinilai : ${summary.totalItems} item`,
        `Distribusi Penilaian : ${summary.totalHigh} Tinggi · ${summary.totalAverage} Sedang · ${summary.totalLow} Rendah · ${summary.totalBlank} Tidak diisi`,
      ],
      generatedAt,
      preparedBy,
      filenameBase: `hsi-ringkasan-mhkn-${workbook.year}`,
      summaryMetrics: [
        {
          label: 'Indeks Keselamatan Keseluruhan',
          value: `${summary.overallSafetyIndex.toFixed(2)} (Kat. ${summary.overallCategory})`,
        },
        {
          label: 'Indeks Kerentanan',
          value: summary.overallVulnerabilityIndex.toFixed(3),
        },
        { label: 'Total Item', value: String(summary.totalItems) },
        {
          label: 'Tinggi / Sedang / Rendah',
          value: `${summary.totalHigh} / ${summary.totalAverage} / ${summary.totalLow}`,
        },
      ],
      headers: [
        'MODUL',
        'ITEM (R/S/T)',
        'RENDAH (%)',
        'SEDANG (%)',
        'TINGGI (%)',
        'MENTAH',
        'INDEKS KESELAMATAN',
        'KERENTANAN',
        'KAT.',
        'BOBOT',
      ],
      rows,
      signatories,
    };
  }

  if (scope === 'all_items') {
    const sorted = [...workbook.items].sort((a, b) => a.number - b.number);
    const rows: string[][] = sorted.map((it) => [
      String(it.number),
      HSI_MODULES_META[it.moduleId].code,
      it.subSectionId,
      it.title,
      it.hazard,
      `${it.weight}%`,
      formatHsiRatingLabel(it.rating),
    ]);

    return {
      title: `DAFTAR PENILAIAN & BOBOT SELURUH ITEM Indeks Keselamatan Rumah Sakit (${workbook.year})`,
      subtitle: `Mayapada Hospital Kuningan · ${sorted.length} Item Penilaian (Modul 2, 3, dan 4)`,
      metaLines: [
        `Indeks Keselamatan Keseluruhan : ${summary.overallSafetyIndex.toFixed(2)} (${summary.overallSafetyIndex.toFixed(6)}) · Kategori : ${summary.overallCategory}`,
        `Distribusi : ${summary.totalHigh} Tinggi · ${summary.totalAverage} Sedang · ${summary.totalLow} Rendah · ${summary.totalBlank} Kosong`,
      ],
      generatedAt,
      preparedBy,
      filenameBase: `hsi-seluruh-item-mhkn-${workbook.year}`,
      summaryMetrics: [
        {
          label: 'Indeks Keselamatan Keseluruhan',
          value: `${summary.overallSafetyIndex.toFixed(2)} (${summary.overallCategory})`,
        },
        { label: 'Total Item', value: String(sorted.length) },
        { label: 'Tinggi', value: String(summary.totalHigh) },
        { label: 'Sedang / Rendah', value: `${summary.totalAverage} / ${summary.totalLow}` },
      ],
      headers: ['NO', 'MODUL', 'SUB', 'ITEM PENILAIAN HSI', 'BAHAYA', 'BOBOT', 'PENILAIAN'],
      rows,
      signatories,
    };
  }

  // Specific module export
  const meta = HSI_MODULES_META[scope];
  const st = summary.byModule[scope];
  const modItems = workbook.items
    .filter((it) => it.moduleId === scope)
    .sort((a, b) => a.number - b.number);

  const rows: string[][] = modItems.map((it) => [
    String(it.number),
    it.subSectionId,
    it.title,
    it.hazard,
    `${it.weight}%`,
    it.rating !== 'blank' ? 'OK' : it.allowBlank ? 'KOSONG' : 'GALAT',
    formatHsiRatingLabel(it.rating),
  ]);

  return {
    title: `DAFTAR PERIKSA INDEKS KESELAMATAN RUMAH SAKIT (${workbook.year}) — ${meta.indonesianTitle.toUpperCase()}`,
    subtitle: 'Mayapada Hospital Kuningan · Standar WHO/PAHO Indeks Keselamatan Rumah Sakit (Edisi ke-2)',
    metaLines: [
      `Indeks Keselamatan : ${st.safetyIndex.toFixed(3)} · Indeks Kerentanan : ${st.vulnerabilityIndex.toFixed(3)} · Kategori : ${st.category}`,
      `Kontribusi Berbobot : Rendah ${st.weightedLow.toFixed(2)}% · Sedang ${st.weightedAverage.toFixed(2)}% · Tinggi ${st.weightedHigh.toFixed(2)}%`,
      `Bobot Vertikal Modul : ${st.verticalWeight}% · Jumlah Item : ${st.totalItems}`,
    ],
    generatedAt,
    preparedBy,
    filenameBase: `hsi-${scope}-mhkn-${workbook.year}`,
    summaryMetrics: [
      { label: 'Indeks Keselamatan', value: `${st.safetyIndex.toFixed(3)} (Kat. ${st.category})` },
      { label: 'Indeks Kerentanan', value: st.vulnerabilityIndex.toFixed(3) },
      { label: 'Indeks Mentah', value: st.crudeIndex.toFixed(3) },
      { label: 'Total Item', value: String(st.totalItems) },
    ],
    headers: ['NO', 'SUB', 'ITEM PENILAIAN', 'BAHAYA', 'BOBOT', 'KONTROL', 'PENILAIAN'],
    rows,
    signatories,
  };
}

/**
 * Lembar Laporan Drill Emergency Bencana mengikuti persis formulir
 * MHKN/K3/034/2025-00: Informasi Latar Belakang, Evaluasi Simulasi
 * per area inti (nilai + keterangan), SIMPULAN DAN PERENCANAAN
 * AKSI, penandatangan Pembuat Laporan (K3L) dan Mengetahui
 * (Kadept FMS-GA, Hospital Director). Baris headers/rows adalah
 * ringkasan terbaca untuk pratinjau/CSV; lembar resminya dirender
 * buildDisasterDrillReportMarkup dari payload disasterDrillReport.
 */
export function buildDisasterDrillReportFormReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const d = record.disasterDrillReportData;
  const rows: string[][] = [];
  if (d) {
    const latar: [string, string][] = [
      ['Tanggal simulasi', d.tanggalSimulasi || '-'],
      ['Koordinator simulasi', d.koordinatorSimulasi || '-'],
      [
        'Tipe dan deskripsi simulasi',
        [d.tipeSimulasi, d.deskripsiSimulasi ? `Melibatkan ${d.deskripsiSimulasi}` : '']
          .filter(Boolean)
          .join(' · ') || '-',
      ],
      ['Melibatkan komunitas secara luas', d.melibatkanKomunitas || '-'],
      ['Melibatkan pimpinan-pimpinan tertinggi', d.melibatkanPimpinan || '-'],
      ['Lokasi', d.lokasi || '-'],
      ['Unit kerja yang terlibat', d.unitKerjaTerlibat || '-'],
      [
        'Estimasi waktu mulai simulasi',
        [d.estimasiMulai, d.pukulMulai ? `Simulasi dimulai pukul : ${d.pukulMulai}` : '']
          .filter(Boolean)
          .join(' · ') || '-',
      ],
      [
        'Estimasi waktu selesai simulasi',
        [d.estimasiSelesai, d.pukulSelesai ? `Simulasi selesai pukul : ${d.pukulSelesai}` : '']
          .filter(Boolean)
          .join(' · ') || '-',
      ],
      ['Tujuan umum simulasi', d.tujuanUmum || '-'],
      ['Nama petugas pencatat', d.namaPetugasPencatat || '-'],
      ['Catatan-catatan penting', d.catatanPenting || '-'],
    ];
    rows.push(['Informasi Latar Belakang', '', '', '']);
    for (const [label, value] of latar) {
      rows.push(['Informasi Latar Belakang', label, value, '']);
    }
    for (const area of DISASTER_DRILL_EVALUATION_AREAS) {
      rows.push(['Evaluasi Simulasi', area.label, '', '']);
      for (const item of area.items) {
        const entry = d.evaluasi?.[item.id];
        rows.push([
          area.label,
          item.label,
          entry?.value || '-',
          entry?.keterangan || '-',
        ]);
      }
    }
    rows.push(['SIMPULAN DAN PERENCANAAN AKSI', '', '', '']);
    rows.push([
      'Simpulan',
      'Simpulan singkat dari simulasi kedaruratan',
      d.simpulanSingkat || '-',
      '',
    ]);
    for (const area of DISASTER_DRILL_CONCLUSION_AREAS) {
      const plan = d.rencanaAksi?.[area.id];
      rows.push([
        area.label,
        `Isu / Konklusi: ${plan?.isu || '-'}`,
        `Rencana Tindak Lanjut: ${plan?.rencana || '-'}`,
        `PIC: ${plan?.pic || '-'} · Deadline: ${plan?.deadline || '-'} · Keterangan: ${plan?.keterangan || '-'}`,
      ]);
    }
  } else {
    rows.push(['-', 'Data laporan drill bencana tidak ditemukan pada record ini.', record.notes || '-', '']);
  }
  const isFire = record.subCategory === 'Laporan Simulasi Kebakaran';
  return {
    title: isFire ? 'Laporan Simulasi Kebakaran' : 'Laporan Drill Emergency Bencana',
    subtitle: '',
    metaLines: [
      `Kode Formulir : ${DISASTER_DRILL_REPORT_FORM_CODE}`,
      `Nomor Dokumen : ${record.code}`,
      `Tanggal Simulasi : ${d?.tanggalSimulasi || record.date}`,
      `Lokasi : ${d?.lokasi || record.location}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `${isFire ? 'laporan-simulasi-kebakaran' : 'laporan-drill-bencana'}-${record.date}-${record.code.toLowerCase()}`,
    summaryMetrics: [],
    headers: ['BAGIAN', 'URAIAN', 'HASIL / ISIAN', 'KETERANGAN'],
    rows,
    hidePengesahan: true,
    disasterDrillReport: d,
    signatories: [
      { heading: 'Pembuat Laporan', name: d?.namaK3l?.trim() || 'K3L', role: 'K3L' },
      {
        heading: 'Mengetahui',
        name: d?.namaKadeptFmsga?.trim() || 'Suwari',
        role: 'Kadept FMS-GA',
      },
      {
        heading: 'Mengetahui',
        name: d?.namaHospitalDirector?.trim() || 'dr. Deasy Sugesty Muktiyani, MARS',
        role: 'Hospital Director',
      },
    ],
  };
}

export function buildDisasterDrillArchiveReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.checklist ?? [];
    const passed = items.filter((c) => c.checked).length;
    const responseStr =
      typeof rec.numericValue === 'number' ? `${rec.numericValue} ${rec.numericUnit || 'Menit'}` : '-';
    const participantStr =
      typeof rec.numericTarget === 'number' ? `${rec.numericTarget} Orang` : '-';
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      rec.documentRef || 'Simulasi Kedaruratan Bencana',
      rec.title,
      rec.location,
      participantStr,
      responseStr,
      items.length > 0 ? `${passed}/${items.length} Sesuai` : '-',
      rec.attachment?.fileName || 'Tanpa Lampiran',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada arsip laporan simulasi wabah & bencana.', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI & ARSIP SIMULASI WABAH DAN KEDARURATAN BENCANA (DISASTER DRILL) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Penanganan Kedaruratan Bencana',
      `Total Laporan Simulasi Terarsip : ${sorted.length} Laporan Disaster Drill`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `arsip-simulasi-wabah-bencana-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL',
      'KATEGORI SIMULASI',
      'JUDUL LAPORAN',
      'LOKASI / UNIT',
      'PESERTA',
      'WAKTU RESPONS',
      'EVALUASI',
      'ARSIP DOKUMEN',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleDisasterDrillReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  if (record.disasterDrillReportData) {
    return buildDisasterDrillReportFormReport(record, preparedBy);
  }
  const items = record.checklist ?? [];
  const passed = items.filter((c) => c.checked).length;
  const pct = items.length > 0 ? Math.round((passed / items.length) * 100) : 100;

  const rows: string[][] = items.map((item, idx) => [
    String(idx + 1),
    item.label,
    item.checked ? 'TERLAKSANA' : 'PERLU PERBAIKAN',
    item.note?.trim() || (item.checked ? 'Sesuai skenario & SOP HICS' : 'Perlu tindak lanjut'),
  ]);

  if (rows.length === 0) {
    rows.push(['-', 'Evaluasi pelaksanaan simulasi wabah / kedaruratan bencana', record.status, record.notes || '-']);
  } else {
    rows.push([
      'TOTAL',
      `Skor Evaluasi Simulasi — ${record.title}`,
      `${passed}/${items.length} (${pct}%)`,
      record.notes?.trim() || `Status: ${record.status}`,
    ]);
  }

  return {
    title: `LAPORAN SIMULASI WABAH & KEDARURATAN BENCANA (DISASTER DRILL) — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Kategori : ${record.documentRef || 'Simulasi Kedaruratan Bencana'} · Lokasi : ${record.location}`,
      `Tanggal : ${record.date} · Waktu Respons : ${record.numericValue ?? '-'} ${record.numericUnit || 'Menit'} · Peserta : ${record.numericTarget ?? '-'} Orang`,
      `Koordinator : ${record.pic} · Arsip File : ${record.attachment?.fileName || '-'} · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `laporan-disaster-drill-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['NO', 'INDIKATOR EVALUASI DISASTER DRILL', 'HASIL', 'TEMUAN / REKOMENDASI'],
    rows,
    signatories: [
      { heading: 'Koordinator Simulasi,', name: record.pic, role: 'Tim Tanggap Darurat / HSE' },
      { heading: 'Mengetahui,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

// ============================================================================
// KONSTRUKSI & RENOVASI (PCRA — 5 PILAR) EXPORT BUILDERS
// ============================================================================

export function buildPcraRiskAssessmentArchiveReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const p = rec.pcraData;
    const paramSummary = computePcraParametersAverage(p?.parameters ?? []);
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      p?.projectName || rec.title,
      p?.contractorName || '-',
      rec.location,
      `${p?.workType || '-'} / ${p?.patientRiskGroup || '-'}`,
      `${p?.riskClass || rec.documentRef || '-'} (${rec.riskLevel || '-'})`,
      p?.parameters?.length ? `${paramSummary.highImpactCount}/8 Parameter Dampak Tinggi (${paramSummary.percentage}%)` : '-',
      rec.pic,
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada data asesmen risiko PCRA.', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI ASESMEN RISIKO PRA-KONSTRUKSI (PCRA — 8 PARAMETER) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Konstruksi & Renovasi (PCRA / ICRA)',
      `Parameter Kajian : Kualitas Udara, PPI, Utilitas, Kebisingan, Getaran, B3, Keselamatan Kebakaran, Prosedur & Layanan Darurat`,
      `Total Kajian PCRA : ${sorted.length} Proyek`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-asesmen-risiko-pcra-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE PCRA',
      'TANGGAL',
      'NAMA PROYEK / RENOVASI',
      'KONTRAKTOR',
      'LOKASI',
      'TIPE / KELOMPOK PASIEN',
      'KELAS & RISIKO',
      'RINGKASAN 8 PARAMETER',
      'PIC',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSinglePcraRiskAssessmentReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const p = record.pcraData;
  const riskRows = resolvePcraRiskRows(record);
  const year = p?.assessmentYear || Number(record.date.slice(0, 4)) || 2025;
  const periodText =
    p?.executionPeriod || `${p?.startDate || record.date} s/d ${p?.endDate || record.dueDate || '-'}`;

  const rows: string[][] = riskRows.map((row) => [
    String(row.no),
    row.formPemeriksaan,
    row.identifikasiBahaya || '-',
    row.konsekuensiDampak || '-',
    `D:${row.initialD} × P:${row.initialP} = R:${row.initialR}`,
    row.jenisPengendali || '-',
    row.langkahPerbaikan || '-',
    `D:${row.residualD} × P:${row.residualP} = R:${row.residualR}`,
    row.pic || '-',
    row.tanggalPenyelesaian || '-',
    row.status,
  ]);

  if (rows.length === 0) {
    rows.push(['-', 'Kajian Risiko PCRA', record.notes || '-', '-', '-', '-', '-', '-', record.pic, record.date, record.status]);
  }

  return {
    title: `IDENTIFIKASI RISIKO PRE CONSTRUCTION RISK ASSESSMENT (PCRA) TAHUN ${year}`,
    subtitle: `${p?.projectName || record.title} (Kontraktor: ${p?.contractorName || '-'} | Pelaksanaan: ${periodText} | ${p?.workType || 'Tipe C'}, Risiko ${p?.patientRiskGroup === 'Sangat Tinggi' ? 'Tertinggi' : p?.patientRiskGroup || record.riskLevel || '-'}, ICRA ${p?.riskClass || record.documentRef || '-'})`,
    metaLines: [
      `Kode Dokumen : ${record.code} · Lokasi : ${record.location}`,
      `Kontraktor : ${p?.contractorName || '-'} (PIC: ${p?.contractorPic || '-'}) · Pelaksanaan : ${periodText}`,
      `Area Terdampak : ${p?.impactedAreas || record.location}`,
      `Pengesahan : ${p?.signDateLabel || `Jakarta, ${record.date}`}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `asesmen-pcra-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'FORM PEMERIKSAAN',
      'IDENTIFIKASI BAHAYA',
      'KONSEKUENSI / DAMPAK',
      'PENILAIAN RESIKO (D×P=R)',
      'JENIS PENGENDALI',
      'LANGKAH PERBAIKAN',
      'SETELAH PERBAIKAN (D×P=R)',
      'PIC',
      'TANGGAL PENYELESAIAN',
      'STATUS',
    ],
    rows,
    signatories: [
      {
        heading: 'Dibuat Oleh:',
        name: p?.preparedByName || record.pic || 'Dedi Handoko',
        role: p?.preparedByRole || 'Unit Head HSE',
      },
      {
        heading: 'Diketahui Oleh:',
        name: p?.approvedByName || 'Suwari',
        role: p?.approvedByRole || 'Kadept FMSGA',
      },
    ],
  };
}

export function buildPcraEvaluationArchiveReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.pcraData?.evaluationItems ?? [];
    const evalSummary = computePcraEvaluationSummary(items);
    return [
      String(idx + 1),
      rec.code,
      rec.pcraData?.linkedPcraCode || '-',
      rec.date,
      rec.pcraData?.projectName || rec.title,
      rec.location,
      items.length > 0 ? `${evalSummary.yesCount} Ya / ${evalSummary.noCount} Tidak / ${evalSummary.naCount} N/A` : '-',
      items.length > 0 ? `${evalSummary.riskScore}/${evalSummary.maxApplicableScore} (${evalSummary.riskPercentage}%)` : `${rec.numericValue ?? '-'}%`,
      `${rec.pcraData?.riskClass || rec.documentRef || evalSummary.riskClass} (${rec.riskLevel || evalSummary.riskLevel})`,
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', '-', 'Belum ada data penilaian checklist PCRA.', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI CHECKLIST PENILAIAN RISIKO PCRA — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Penilaian PCRA',
      `Total Penilaian Checklist PCRA : ${sorted.length} Formulir`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-penilaian-pcra-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE PENILAIAN',
      'REF PCRA',
      'TANGGAL',
      'PROYEK KONSTRUKSI / RENOVASI',
      'LOKASI',
      'RINGKASAN CHECKLIST',
      'SKOR & INDEKS RISIKO',
      'KELAS & TINGKAT RISIKO',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSinglePcraEvaluationReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const items = record.pcraData?.evaluationItems ?? [];
  const evalSummary = computePcraEvaluationSummary(items);
  const rows: string[][] = items.map((item, idx) => [
    String(idx + 1),
    PCRA_PARAMETER_MAP[item.parameter]?.shortLabel || item.parameter,
    item.label,
    String(item.weight),
    item.answer === 'YA' ? 'YA (Berisiko)' : item.answer === 'NA' ? 'N/A' : 'TIDAK',
    item.note || '-',
  ]);

  rows.push([
    'TOTAL',
    'HASIL PENILAIAN RISIKO PCRA',
    `${evalSummary.yesCount} Ya · ${evalSummary.noCount} Tidak · ${evalSummary.naCount} N/A`,
    `${evalSummary.riskScore}/${evalSummary.maxApplicableScore}`,
    `${evalSummary.riskPercentage}% — ${record.pcraData?.riskClass || evalSummary.riskClass}`,
    `Tingkat Risiko: ${record.riskLevel || evalSummary.riskLevel}`,
  ]);

  return {
    title: `CHECKLIST PENILAIAN RISIKO PCRA — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Proyek : ${record.pcraData?.projectName || record.title} · Ref PCRA : ${record.pcraData?.linkedPcraCode || '-'}`,
      `Lokasi : ${record.location} · Kontraktor : ${record.pcraData?.contractorName || '-'} · Tanggal : ${record.date}`,
      `Hasil Penetapan : ${record.pcraData?.riskClass || evalSummary.riskClass} (${record.riskLevel || evalSummary.riskLevel}) · Indeks Risiko : ${evalSummary.riskPercentage}%`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `checklist-penilaian-pcra-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['NO', 'PARAMETER', 'KRITERIA PENILAIAN RISIKO PCRA', 'BOBOT', 'JAWABAN', 'CATATAN / MITIGASI'],
    rows,
    signatories: [
      { heading: 'Penilai PCRA,', name: record.pic, role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

export function buildPcraFollowUpArchiveReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const p = rec.pcraData;
    const paramsText = (p?.impactedParameters ?? [])
      .map((k) => PCRA_PARAMETER_MAP[k]?.shortLabel || k)
      .join(', ');
    return [
      String(idx + 1),
      rec.code,
      p?.linkedPcraCode || rec.documentRef || '-',
      p?.projectName || rec.title,
      paramsText || '-',
      p?.mitigationSummary || rec.rcaSummary || rec.notes || '-',
      rec.pic,
      rec.dueDate || '-',
      `${p?.progressPct ?? rec.numericValue ?? 0}%`,
      rec.attachment?.fileName || 'Terlampir/Lapangan',
      p?.followUpStage || rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada catatan tindak lanjut PCRA.', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI TINDAK LANJUT & DOKUMENTASI MITIGASI PCRA — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Tindak Lanjut PCRA',
      `Total Item Tindak Lanjut Mitigasi : ${sorted.length} Catatan`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `tindak-lanjut-pcra-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'REF PCRA',
      'PROYEK / URAIAN',
      'PARAMETER TERDAMPAK',
      'TINDAK LANJUT & MITIGASI',
      'PIC',
      'TENGGAT',
      'PROGRES',
      'DOKUMENTASI',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildPcraDailyChecklistArchiveReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.pcraData?.dailyChecklistItems ?? [];
    const summary = computePcraDailyChecklistSummary(items);
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      rec.pcraData?.projectName || rec.title,
      rec.location,
      rec.pcraData?.linkedPcraCode || rec.documentRef || '-',
      items.length > 0
        ? `${summary.sesuai} S / ${summary.tidakSesuai} TS / ${summary.na} N/A`
        : '-',
      `${items.length > 0 ? summary.compliancePct : (rec.numericValue ?? 0)}%`,
      rec.pcraData?.dailyFindings || rec.notes || '-',
      rec.pic,
      rec.status,
    ];
  });
  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada checklist harian PCRA.', '-', '-', '-', '-', '-', '-', '-']);
  }
  return {
    title: 'REKAPITULASI CHECKLIST HARIAN PCRA — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Konstruksi & Renovasi',
      `Total Checklist Harian : ${sorted.length} Catatan`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `checklist-harian-pcra-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL',
      'PROYEK / PEKERJAAN',
      'LOKASI',
      'REF PCRA',
      'HASIL BUTIR',
      'KEPATUHAN',
      'TEMUAN',
      'PETUGAS',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSinglePcraDailyChecklistReport(
  rec: HseRecord,
  preparedBy: string
): PrintableReportData {
  const items = rec.pcraData?.dailyChecklistItems ?? [];
  const summary = computePcraDailyChecklistSummary(items);
  const markLabel = (mark: string) =>
    mark === 'S' ? 'Sesuai' : mark === 'TS' ? 'Tidak Sesuai' : mark === 'NA' ? 'N/A' : 'Belum Diisi';
  const rows: string[][] = items.map((item, idx) => [
    String(idx + 1),
    PCRA_PARAMETER_MAP[item.parameter]?.shortLabel || item.parameter,
    item.label,
    markLabel(item.mark),
    item.note || '-',
  ]);
  if (rows.length === 0) {
    rows.push(['-', '-', 'Belum ada butir checklist harian.', '-', '-']);
  }
  return {
    title: 'CHECKLIST HARIAN PCRA — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      `Kode : ${rec.code} · Tanggal : ${rec.date}`,
      `Proyek : ${rec.pcraData?.projectName || rec.title} · Lokasi : ${rec.location}`,
      `Ref PCRA : ${rec.pcraData?.linkedPcraCode || rec.documentRef || '-'} · Petugas : ${rec.pic}`,
      `Hasil : ${summary.sesuai} Sesuai / ${summary.tidakSesuai} Tidak Sesuai / ${summary.na} N/A · Kepatuhan ${summary.compliancePct}%`,
      ...(rec.pcraData?.dailyFindings
        ? [`Temuan : ${rec.pcraData.dailyFindings}`]
        : []),
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `checklist-harian-pcra-${rec.code.toLowerCase()}`,
    summaryMetrics: [],
    headers: ['NO', 'PARAMETER', 'BUTIR PEMERIKSAAN', 'HASIL', 'CATATAN'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: rec.pic, role: 'Petugas Pemeriksa' },
      { heading: 'Diketahui Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

export function buildPcraMonitoringArchiveReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const p = rec.pcraData;
    const result = [p?.monitoringResult, p?.monitoringUnit].filter(Boolean).join(' ');
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      p?.projectName || rec.title,
      rec.location,
      p?.monitoringParameter || '-',
      result || '-',
      p?.monitoringThreshold || '-',
      p?.monitoringConclusion || rec.status,
      p?.monitoringFollowUp || rec.notes || '-',
      rec.pic,
    ];
  });
  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada catatan monitoring PCRA.', '-', '-', '-', '-', '-', '-', '-']);
  }
  return {
    title: 'REKAPITULASI MONITORING PCRA — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Konstruksi & Renovasi',
      `Total Catatan Monitoring : ${sorted.length} Catatan`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `monitoring-pcra-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL',
      'PROYEK / PEKERJAAN',
      'LOKASI',
      'PARAMETER',
      'HASIL',
      'BAKU MUTU / AMBANG',
      'KESIMPULAN',
      'TINDAK LANJUT',
      'PETUGAS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSinglePcraMonitoringReport(
  rec: HseRecord,
  preparedBy: string
): PrintableReportData {
  const p = rec.pcraData;
  const result = [p?.monitoringResult, p?.monitoringUnit].filter(Boolean).join(' ');
  return {
    title: 'MONITORING PCRA — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      `Kode : ${rec.code} · Tanggal : ${rec.date}`,
      `Proyek : ${p?.projectName || rec.title} · Lokasi : ${rec.location}`,
      `Ref PCRA : ${p?.linkedPcraCode || rec.documentRef || '-'} · Petugas : ${rec.pic}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `monitoring-pcra-${rec.code.toLowerCase()}`,
    summaryMetrics: [],
    headers: ['URAIAN', 'KETERANGAN'],
    rows: [
      ['Parameter yang Dipantau', p?.monitoringParameter || '-'],
      ['Hasil Pengukuran / Amatan', result || '-'],
      ['Baku Mutu / Ambang', p?.monitoringThreshold || '-'],
      ['Kesimpulan', p?.monitoringConclusion || rec.status],
      ['Tindak Lanjut', p?.monitoringFollowUp || rec.notes || '-'],
    ],
    signatories: [
      { heading: 'Dibuat Oleh,', name: rec.pic, role: 'Petugas Monitoring' },
      { heading: 'Diketahui Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

export function buildContractorAuditArchiveReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.pcraData?.auditItems ?? [];
    const summary = computeContractorAuditSummary(items);
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      rec.pcraData?.contractorName || '-',
      rec.pcraData?.projectName || rec.title,
      rec.location,
      rec.pcraData?.workerCount ? `${rec.pcraData.workerCount} Pekerja` : '-',
      items.length > 0 ? `${summary.sesuai} S / ${summary.tidakSesuai} TS / ${summary.na} N/A` : '-',
      `${items.length > 0 ? summary.compliancePct : (rec.numericValue ?? 0)}%`,
      rec.pic,
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada data audit kepatuhan kontraktor.', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI AUDIT KEPATUHAN KONTRAKTOR — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Pemantauan Pihak Ketiga / Kontraktor',
      `Total Audit Kepatuhan Kontraktor : ${sorted.length} Laporan`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-audit-kontraktor-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE AUDIT',
      'TANGGAL',
      'NAMA KONTRAKTOR',
      'PROYEK',
      'LOKASI',
      'JUMLAH PEKERJA',
      'HASIL (S / TS / N/A)',
      'SKOR KEPATUHAN',
      'AUDITOR',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleContractorAuditReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const items = record.pcraData?.auditItems ?? [];
  const summary = computeContractorAuditSummary(items);
  const rows: string[][] = items.map((it, idx) => [
    String(idx + 1),
    it.category,
    it.item,
    it.criteria,
    it.mark === 'S' ? 'Sesuai (S)' : it.mark === 'TS' ? 'Tidak Sesuai (TS)' : it.mark === 'NA' ? 'N/A' : '-',
    it.finding || '-',
    it.actionPlan || '-',
  ]);

  rows.push([
    'TOTAL',
    'SKOR KEPATUHAN KONTRAKTOR',
    record.pcraData?.contractorName || '-',
    `${summary.sesuai} Sesuai · ${summary.tidakSesuai} Tidak Sesuai · ${summary.na} N/A`,
    `${summary.compliancePct}%`,
    `Risiko: ${record.riskLevel || summary.riskLevel}`,
    record.notes || '-',
  ]);

  return {
    title: `CHECKLIST AUDIT KEPATUHAN KONTRAKTOR — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Kontraktor : ${record.pcraData?.contractorName || '-'} (PIC: ${record.pcraData?.contractorPic || '-'}) · Pekerja Aktif : ${record.pcraData?.workerCount ?? '-'} Orang`,
      `Proyek : ${record.pcraData?.projectName || record.title} · Lokasi : ${record.location} · Ref PCRA : ${record.pcraData?.linkedPcraCode || record.documentRef || '-'}`,
      `Tanggal Audit : ${record.date} · Auditor : ${record.pic} · Skor Kepatuhan : ${summary.compliancePct}% · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `checklist-audit-kontraktor-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['NO', 'KATEGORI', 'ITEM AUDIT', 'KRITERIA KEPATUHAN', 'HASIL', 'TEMUAN LAPANGAN', 'RENCANA TINDAK LANJUT'],
    rows,
    signatories: [
      { heading: 'Auditor HSE,', name: record.pic, role: 'Unit Head HSE' },
      { heading: 'Pengawas Kontraktor,', name: record.pcraData?.contractorPic || '....................................', role: record.pcraData?.contractorName || 'Kontraktor' },
      { heading: 'Mengetahui,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

export function buildConstructionDrillArchiveReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const items = rec.checklist ?? [];
    const passed = items.filter((c) => c.checked).length;
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      rec.pcraData?.drillScenarioCategory || rec.documentRef || 'Simulasi Kedaruratan Konstruksi',
      rec.pcraData?.projectName || rec.title,
      rec.pcraData?.contractorName || '-',
      rec.location,
      typeof rec.numericTarget === 'number' ? `${rec.numericTarget} Orang` : '-',
      typeof rec.numericValue === 'number' ? `${rec.numericValue} ${rec.numericUnit || 'Menit'}` : '-',
      items.length > 0 ? `${passed}/${items.length} Sesuai` : '-',
      rec.attachment?.fileName || 'Tanpa Lampiran',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada arsip laporan simulasi kedaruratan konstruksi.', '-', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'ARSIP LAPORAN SIMULASI WABAH & KEDARURATAN BENCANA KONSTRUKSI (DISASTER DRILL) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Konstruksi & Renovasi',
      `Total Laporan Simulasi Konstruksi Terarsip : ${sorted.length} Laporan`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `arsip-simulasi-konstruksi-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL',
      'SKENARIO SIMULASI',
      'PROYEK / JUDUL',
      'KONTRAKTOR',
      'LOKASI',
      'PESERTA',
      'WAKTU RESPONS',
      'EVALUASI',
      'DOKUMEN ARSIP',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleConstructionDrillReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const items = record.checklist ?? [];
  const passed = items.filter((c) => c.checked).length;
  const pct = items.length > 0 ? Math.round((passed / items.length) * 100) : 100;

  const rows: string[][] = items.map((item, idx) => [
    String(idx + 1),
    item.label,
    item.checked ? 'TERLAKSANA' : 'PERLU PERBAIKAN',
    item.note?.trim() || (item.checked ? 'Sesuai SOP kedaruratan area proyek' : 'Perlu tindak lanjut'),
  ]);

  if (rows.length === 0) {
    rows.push(['-', 'Evaluasi simulasi kedaruratan masa konstruksi', record.status, record.notes || '-']);
  } else {
    rows.push([
      'TOTAL',
      `Skor Evaluasi Simulasi — ${record.title}`,
      `${passed}/${items.length} (${pct}%)`,
      record.notes?.trim() || `Status: ${record.status}`,
    ]);
  }

  return {
    title: `LAPORAN SIMULASI KEDARURATAN MASA KONSTRUKSI / RENOVASI — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Skenario : ${record.pcraData?.drillScenarioCategory || record.documentRef || '-'} · Proyek : ${record.pcraData?.projectName || '-'}`,
      `Kontraktor : ${record.pcraData?.contractorName || '-'} · Lokasi : ${record.location} · Tanggal : ${record.date}`,
      `Waktu Respons : ${record.numericValue ?? '-'} ${record.numericUnit || 'Menit'} · Peserta : ${record.numericTarget ?? '-'} Orang · Arsip File : ${record.attachment?.fileName || '-'}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `laporan-simulasi-konstruksi-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['NO', 'INDIKATOR EVALUASI SIMULASI KONSTRUKSI', 'HASIL', 'TEMUAN / REKOMENDASI'],
    rows,
    signatories: [
      { heading: 'Koordinator Simulasi,', name: record.pic, role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

// ============================================================================
// DATA INVENTARIS (B3, SPILL KIT, CHECKLIST & PEMANTAUAN TERPUSAT)
// ============================================================================

export function buildB3InventoryReport(
  records: HseRecord[],
  preparedBy: string,
  unitFilterLabel?: string
): PrintableReportData {
  const unitOrder = new Map<string, number>();
  OFFICIAL_B3_UNIT_LIST.forEach((u, idx) => unitOrder.set(u, idx));

  const sorted = [...records].sort((a, b) => {
    const idxA = unitOrder.get(a.location) ?? 999;
    const idxB = unitOrder.get(b.location) ?? 999;
    if (idxA !== idxB) return idxA - idxB;
    return a.id.localeCompare(b.id, undefined, { numeric: true });
  });

  const uniqueUnits = new Set(sorted.map((r) => r.location)).size;
  const rows: string[][] = sorted.map((rec, idx) => {
    const d = rec.inventoryData;
    const ghsLabel =
      d?.ghsPictograms && d.ghsPictograms.length > 0
        ? d.ghsPictograms
            .map((key) => {
              const meta = GHS_PICTOGRAM_META[key];
              if (!meta) return key;
              return key === 'none' ? meta.label : `${meta.code} (${meta.shortLabel})`;
            })
            .join(', ')
        : d?.hazardClass || '-';

    return [
      String(idx + 1),
      d?.itemName || rec.title,
      d?.activeIngredient || '-',
      d?.usage || d?.storageContainer || '-',
      ghsLabel,
      d?.hazardProperties || d?.hazardClass || '-',
      rec.location,
      String(d?.stockQty ?? rec.numericValue ?? '-'),
      d?.stockUnit || rec.numericUnit || '-',
      d?.expiryDate || rec.dueDate || '-',
      d?.ppeRequirements || '-',
      d?.firstAidMeasures || '-',
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', 'Belum ada data inventaris B3 terdaftar.', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-']);
  }

  const slugUnit = unitFilterLabel
    ? `-${unitFilterLabel
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}`
    : '';

  return {
    title: 'DAFTAR BAHAN BERBAHAYA DAN BERACUN (B3) — MAYAPADA HOSPITAL KUNINGAN — TAHUN 2026',
    subtitle: '',
    metaLines: [
      'KATEGORI B3 : KIMIA (CHEMICAL)',
      unitFilterLabel
        ? `Unit / Area : ${unitFilterLabel}`
        : `Cakupan Unit : Seluruh Unit & Tenant MHKN (${uniqueUnits} Unit)`,
      `Total Bahan B3 : ${sorted.length} Item · *${B3_OFFICIAL_UPDATE_NOTE}`,
      `Catatan : ${B3_OFFICIAL_KESLING_EXT}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `daftar-b3-mhkn-2026${slugUnit}-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'NAMA BAHAN',
      'KANDUNGAN AKTIF',
      'KEGUNAAN',
      'KLASIFIKASI BAHAYA / LABEL',
      'SIFAT BAHAYA',
      'UNIT',
      'JUMLAH',
      'SATUAN',
      'MASA BERLAKU',
      'ALAT PELINDUNG DIRI',
      'TINDAKAN P3K',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSpillKitInventoryReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => a.code.localeCompare(b.code));
  const rows: string[][] = sorted.map((rec, idx) => {
    const d = rec.inventoryData;
    const contents =
      d?.boxContents && d.boxContents.length > 0 ? d.boxContents : createSpillKitBoxContents();
    const availCount = contents.filter((c) => c.available).length;
    return [
      String(idx + 1),
      getSpillKitBarcodeValue(rec),
      d?.itemName || rec.title,
      d?.spillKitType || '-',
      `${d?.setCount ?? rec.numericValue ?? 1} Set`,
      rec.location,
      d?.sealStatus || '-',
      `${availCount}/${contents.length} Item (${d?.completenessStatus || 'Lengkap'})`,
      d?.sopStatus || '-',
      d?.expiryDate || rec.dueDate || '-',
      rec.pic,
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', 'Belum ada data inventaris Spill Kit terdaftar.', '-', '-', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'DAFTAR INVENTARIS SPILL KIT B3 & INFEKSIUS — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      `Unit : Lingkungan / HSE · Modul Data Inventaris (Sistem Barcode & Standar 18 Item)`,
      `Total Titik Spill Kit Terdaftar : ${sorted.length} Lokasi · Formulir Pemeriksaan : ${SPILL_KIT_CARD_DOC_CODE}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `inventaris-spill-kit-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE BARCODE SPILL KIT',
      'NAMA / TITIK SPILL KIT',
      'JENIS SPILL KIT',
      'JUMLAH SET',
      'LOKASI / UNIT',
      'KONDISI SEGEL',
      'ISI KOTAK (18 ITEM)',
      'SOP PENANGANAN',
      'KADALUARSA',
      'PIC',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSpillKitBoxContentsReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const d = record.inventoryData;
  const barcodeCode = getSpillKitBarcodeValue(record);
  const contents =
    d?.boxContents && d.boxContents.length > 0 ? d.boxContents : createSpillKitBoxContents();
  const availCount = contents.filter((c) => c.available).length;

  const rows: string[][] = contents.map((item) => [
    String(item.no),
    item.name,
    item.standardQty,
    item.actualQty || item.standardQty,
    item.available ? 'Lengkap' : 'Kurang (Hubungi Lingkungan)',
  ]);

  return {
    title: 'PERALATAN ISI SPILL KIT B3 DAN INFEKSIUS — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      `Kode Barcode : ${barcodeCode} · Nama Kit : ${d?.itemName || record.title}`,
      `Unit / Lokasi : ${record.location} · Jenis : ${d?.spillKitType || 'Spill Kit B3 & Infeksius'}`,
      `Kelengkapan Isi : ${availCount}/${contents.length} Komponen · Kondisi Segel : ${d?.sealStatus || 'Tersegel Utuh'}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `isi-spill-kit-18-item-${barcodeCode.toLowerCase()}-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: ['NO', 'ISI SPILL KIT', 'JUMLAH STANDAR', 'JUMLAH AKTUAL', 'STATUS'],
    rows,
    signatories: [
      { heading: 'Kepala Unit Ruangan,', name: record.pic, role: record.location },
      { heading: 'Lingkungan,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

export function buildSpillKitWeeklyCardReport(
  card: SpillKitWeeklyCardData,
  assetCode: string,
  itemName: string,
  preparedBy: string
): PrintableReportData {
  const summary = computeSpillKitWeeklyCardSummary(card);
  const formatWeek = (mark: 'ADA' | 'TIDAK' | '') =>
    mark === 'ADA' ? '✓ ADA' : mark === 'TIDAK' ? '✗ TIDAK' : '-';

  const rows: string[][] = card.rows.map((row) => [
    String(row.no),
    row.itemName,
    String(row.standardQty),
    formatWeek(row.week1),
    formatWeek(row.week2),
    formatWeek(row.week3),
    formatWeek(row.week4),
  ]);

  rows.push([
    '',
    'Tanggal diperiksa',
    '',
    card.weekDates.week1 || '-',
    card.weekDates.week2 || '-',
    card.weekDates.week3 || '-',
    card.weekDates.week4 || '-',
  ]);
  rows.push([
    '',
    'Nama dan paraf pemeriksa',
    '',
    card.weekInspectors.week1 || '-',
    card.weekInspectors.week2 || '-',
    card.weekInspectors.week3 || '-',
    card.weekInspectors.week4 || '-',
  ]);
  rows.push([
    '',
    'Jabatan pemeriksa',
    '',
    signerTitleOrDefault(card.weekInspectorTitles?.week1, DEFAULT_INSPECTOR_TITLE),
    signerTitleOrDefault(card.weekInspectorTitles?.week2, DEFAULT_INSPECTOR_TITLE),
    signerTitleOrDefault(card.weekInspectorTitles?.week3, DEFAULT_INSPECTOR_TITLE),
    signerTitleOrDefault(card.weekInspectorTitles?.week4, DEFAULT_INSPECTOR_TITLE),
  ]);
  rows.push([
    '',
    'Saran / Rekomendasi',
    '',
    card.recommendation.trim() || 'Bila ada kekurangan segera hubungi Lingkungan.',
    `ADA: ${summary.ada}`,
    `TIDAK: ${summary.tidak}`,
    `Kepatuhan: ${summary.compliancePct}%`,
  ]);

  const docCode = card.documentCode || SPILL_KIT_CARD_DOC_CODE;
  const slug = assetCode.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return {
    title: `KARTU PEMERIKSAAN PERALATAN / ISI SPILL KIT B3 (${docCode})`,
    subtitle: '',
    metaLines: [
      `Unit / Area : ${card.unitArea} · Bulan / Tahun : ${card.monthYear}`,
      `Kode Barcode : ${assetCode} · Kotak Spill Kit : ${itemName}`,
      'Keterangan : Beri tanda ( ✓ ) pada item yang ada atau tidak · Bila ada kekurangan segera hubungi Lingkungan.',
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `kartu-pemeriksaan-spill-kit-${slug}-${new Date().toISOString().slice(0, 10)}`,
    documentationPhotos: card.documentationPhotos ?? [],
    summaryMetrics: [],
    headers: [
      'NO',
      'PERALATAN / ISI SPILL KIT B3',
      'JUMLAH',
      'MINGGU KE 1 (ADA/TIDAK)',
      'MINGGU KE 2 (ADA/TIDAK)',
      'MINGGU KE 3 (ADA/TIDAK)',
      'MINGGU KE 4 (ADA/TIDAK)',
    ],
    rows,
    signatories: [
      { heading: 'Kepala Unit Ruangan,', name: '...........................', role: card.unitArea },
      { heading: 'Lingkungan,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

export function buildInventoryChecklistArchiveReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const rows: string[][] = sorted.map((rec, idx) => {
    const d = rec.inventoryData;
    const items = d?.checklistItems ?? [];
    const calc = computeInventoryChecklistSummary(items);
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      d?.category === 'SPILL_KIT' ? 'Spill Kit' : 'B3',
      d?.linkedAssetCode || rec.documentRef || '-',
      d?.linkedItemName || rec.title,
      rec.location,
      items.length > 0 ? `${calc.sesuai} S / ${calc.tidakSesuai} TS / ${calc.na} N/A` : '-',
      `${items.length > 0 ? calc.compliancePct : (rec.numericValue ?? 0)}%`,
      d?.followUpAction || rec.notes || '-',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', '-', '-', 'Belum ada riwayat checklist pemeriksaan.', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI CHECKLIST PEMERIKSAAN BERKALA B3 & SPILL KIT — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Checklist Pemeriksaan Berkala Inventaris',
      `Total Pemeriksaan Checklist : ${sorted.length} Laporan`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-checklist-inventaris-b3-spillkit-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE CHECKLIST',
      'TANGGAL',
      'KATEGORI',
      'KODE INVENTARIS',
      'NAMA INVENTARIS',
      'LOKASI / UNIT',
      'HASIL (S / TS / N/A)',
      'SKOR',
      'TINDAK LANJUT',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleInventoryChecklistReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const d = record.inventoryData;
  if (d?.spillKitCard) {
    const spillReport = buildSpillKitWeeklyCardReport(
      d.spillKitCard,
      d.linkedAssetCode || record.documentRef || record.code,
      d.linkedItemName || record.title,
      preparedBy
    );
    return {
      ...spillReport,
      documentationPhotos: [
        ...(spillReport.documentationPhotos ?? []),
        ...recordDocumentationPhotos(record),
      ],
    };
  }
  const items = d?.checklistItems ?? [];
  const calc = computeInventoryChecklistSummary(items);
  const catLabel = d?.category === 'SPILL_KIT' ? 'SPILL KIT' : 'B3 (BAHAN BERBAHAYA & BERACUN)';

  const rows: string[][] = items.map((it, idx) => [
    String(idx + 1),
    it.aspect,
    it.item,
    it.criteria,
    it.mark === 'S' ? 'Sesuai (S)' : it.mark === 'TS' ? 'Tidak Sesuai (TS)' : it.mark === 'NA' ? 'N/A' : '-',
    it.finding || '-',
    it.actionPlan || '-',
  ]);

  rows.push([
    'TOTAL',
    'SKOR KEPATUHAN',
    d?.linkedItemName || record.title,
    `${calc.sesuai} Sesuai · ${calc.tidakSesuai} Tidak Sesuai · ${calc.na} N/A`,
    `${calc.compliancePct}%`,
    `Status: ${record.status}`,
    d?.followUpAction || record.notes || '-',
  ]);

  return {
    title: `CHECKLIST PEMERIKSAAN BERKALA ${catLabel} — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Kode Inventaris : ${d?.linkedAssetCode || record.documentRef || '-'} · Item : ${d?.linkedItemName || record.title}`,
      `Lokasi / Unit : ${record.location} · Tanggal Periksa : ${record.date} · Pemeriksa : ${record.pic}`,
      `Skor Kepatuhan : ${calc.compliancePct}% · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `checklist-inventaris-${record.code.toLowerCase()}-${record.date}`,
    documentationPhotos: recordDocumentationPhotos(record),
    summaryMetrics: [],
    headers: ['NO', 'ASPEK', 'ITEM PEMERIKSAAN', 'KRITERIA STANDAR', 'HASIL', 'TEMUAN', 'RENCANA TINDAK LANJUT'],
    rows,
    signatories: [
      { heading: 'Pemeriksa,', name: record.pic, role: 'Unit HSE / Lingkungan' },
      { heading: 'Mengetahui,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
    ],
  };
}

export function buildInventoryMonitoringReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const monitoringRows = buildInventoryMonitoringRows(records);
  const rows: string[][] = monitoringRows.map((row, idx) => [
    String(idx + 1),
    row.category === 'SPILL_KIT' ? 'Spill Kit' : 'B3',
    row.assetCode,
    row.itemName,
    row.location,
    row.labelOrSealStatus,
    row.latestChecklist?.date || 'Belum Diperiksa',
    row.compliancePct !== null ? `${row.compliancePct}%` : '-',
    row.findingsSummary,
    row.followUpAction,
    row.monitoringStatus,
  ]);

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada data pemantauan inventaris.', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'PEMANTAUAN TERPUSAT KEPATUHAN & TINDAK LANJUT DATA INVENTARIS (B3 & SPILL KIT) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Rekapitulasi Pemantauan Terpusat',
      `Total Inventaris Dipantau : ${monitoringRows.length} Item (B3 & Spill Kit)`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `pemantauan-terpusat-inventaris-b3-spillkit-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KATEGORI',
      'KODE ASET',
      'NAMA INVENTARIS',
      'LOKASI / UNIT',
      'KONDISI LABEL / MSDS / SEGEL',
      'CEK TERAKHIR',
      'SKOR',
      'TEMUAN CHECKLIST',
      'TINDAK LANJUT',
      'STATUS PEMANTAUAN',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

// ============================================================================
// PEST CONTROL & PENGENDALIAN VEKTOR — EXPORT BUILDERS
// ============================================================================

export function buildPestComplaintReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const complaints = records
    .filter(isPestComplaintRecord)
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalCases = complaints.reduce((sum, r) => sum + getPestCaseCount(r), 0);

  const rows: string[][] = complaints.map((rec, idx) => {
    const pd = rec.pestData;
    return [
      String(idx + 1),
      rec.code,
      pd?.reportTime ? `${rec.date} ${pd.reportTime}` : rec.date,
      rec.location,
      pd?.specificSpot || '-',
      pd?.reporterName || rec.createdBy || '-',
      pd?.pestType || 'Lainnya',
      String(getPestCaseCount(rec)),
      pd?.responseTimeHours !== undefined
        ? `${pd.responseTimeHours} jam (${pd.responseWithin24h !== false ? '≤24j' : '>24j'})`
        : pd?.responseWithin24h === false
          ? '>24 jam'
          : '≤24 jam',
      pd?.initialAction || rec.notes || '-',
      rec.pic,
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push([
      '-',
      '-',
      '-',
      'Belum ada data komplain unit harian Pest Control.',
      '-',
      '-',
      '-',
      '0',
      '-',
      '-',
      '-',
      '-',
    ]);
  }

  return {
    title: 'REKAP KOMPLAIN UNIT HARIAN PEST CONTROL — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Modul Pest Control',
      `Total Laporan : ${complaints.length} Laporan · Total Akumulasi Kasus : ${totalCases} Kasus`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-komplain-pest-control-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TGL / JAM',
      'UNIT / AREA',
      'TITIK SPESIFIK',
      'PELAPOR',
      'JENIS HAMA',
      'JML KASUS',
      'RESPON',
      'TINDAKAN AWAL',
      'PIC',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildPestFindingReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const findings = records
    .filter(isPestFindingRecord)
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalSpots = findings.reduce((sum, r) => sum + getPestCaseCount(r), 0);

  const rows: string[][] = findings.map((rec, idx) => {
    const pd = rec.pestData;
    const sourceLabel =
      pd?.inspectorSource === 'Vendor Pest Control' && pd?.vendorName
        ? `Vendor (${pd.vendorName})`
        : pd?.inspectorSource || 'Petugas HSE / Lingkungan';
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      sourceLabel,
      rec.location,
      pd?.specificSpot || '-',
      pd?.pestType || 'Lainnya',
      String(getPestCaseCount(rec)),
      pd?.findingIndicator || '-',
      pd?.treatmentMethod || '-',
      pd?.deviceStatus || 'Tidak Ada Perangkat',
      pd?.unitRecommendation || rec.notes || '-',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push([
      '-',
      '-',
      '-',
      'Belum ada data temuan petugas Pest Control.',
      '-',
      '-',
      '-',
      '0',
      '-',
      '-',
      '-',
      '-',
      '-',
    ]);
  }

  return {
    title: 'LAPORAN TEMUAN PETUGAS & VENDOR PEST CONTROL — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Inspeksi Lapangan Pest Control',
      `Total Laporan Temuan : ${findings.length} Inspeksi · Total Titik Temuan : ${totalSpots} Titik`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `temuan-petugas-pest-control-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL',
      'SUMBER INSPEKSI',
      'UNIT / AREA',
      'TITIK SPESIFIK',
      'JENIS HAMA',
      'JML TITIK',
      'INDIKATOR TEMUAN',
      'METODE TREATMENT',
      'STATUS PERANGKAP',
      'REKOMENDASI UNIT',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildPestMonitoringTrendReport(
  records: HseRecord[],
  preparedBy: string,
  filter: PestMonitoringFilter = {}
): PrintableReportData {
  const monthly = buildPestMonthlyBreakdown(records, filter);
  const byUnit = buildPestUnitBreakdown(records, filter);
  const byType = buildPestTypeBreakdown(records, filter);

  const periodDesc =
    filter.monthKey && filter.monthKey !== 'ALL'
      ? formatPestMonthLabel(filter.monthKey, true)
      : monthly.length > 1
        ? `${formatPestMonthLabel(monthly[0].monthKey, true)} – ${formatPestMonthLabel(monthly[monthly.length - 1].monthKey, true)}`
        : monthly.length === 1
          ? formatPestMonthLabel(monthly[0].monthKey, true)
          : 'Semua Periode';

  const rows: string[][] = [];

  // Section A: Monthly Trend
  for (const m of monthly) {
    const statusTarget =
      m.komplain <= m.target ? 'Memenuhi Target' : 'Melebihi Target Maks';
    rows.push([
      'TREN BULANAN',
      formatPestMonthLabel(m.monthKey, true),
      String(m.komplain),
      String(m.temuan),
      String(m.total),
      `Target Maks ${m.target} komplain/bln`,
      statusTarget,
    ]);
  }

  // Section B: Unit Hotspot Mapping
  for (const u of byUnit) {
    rows.push([
      'PER UNIT / AREA',
      u.unit,
      String(u.komplain),
      String(u.temuan),
      String(u.total),
      `Dominan: ${u.dominantPest}`,
      u.isHotspot
        ? u.hasRca
          ? `Hotspot · Sudah RCA (${u.latestRcaCode})`
          : 'Hotspot · Perlu Analisis RCA'
        : 'Pemantauan Rutin',
    ]);
  }

  // Section C: Pest Type Composition
  for (const t of byType) {
    rows.push([
      'PER JENIS HAMA',
      t.pestType,
      String(t.komplain),
      String(t.temuan),
      String(t.total),
      `Proporsi: ${t.sharePct}%`,
      t.sharePct >= 30 ? 'Vektor Dominan' : 'Terkendali',
    ]);
  }

  if (rows.length === 0) {
    rows.push([
      '-',
      'Belum ada data pemantauan Pest Control untuk filter yang dipilih.',
      '0',
      '0',
      '0',
      '-',
      '-',
    ]);
  }

  return {
    title: 'EVALUASI & REKAPITULASI GRAFIK PEMANTAUAN PEST CONTROL — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Integrasi Komplain Unit & Temuan Petugas',
      `Periode Evaluasi : ${periodDesc} · Ambang Target : ≤ ${PEST_MONTHLY_TARGET_MAX} komplain/bulan`,
      `Filter Aktif : Unit=${filter.unit && filter.unit !== 'ALL' ? filter.unit : 'Semua'} · Hama=${filter.pestType && filter.pestType !== 'ALL' ? filter.pestType : 'Semua'}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `evaluasi-grafik-pemantauan-pest-control-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'DIMENSI EVALUASI',
      'PERIODE / UNIT / JENIS HAMA',
      'KOMPLAIN UNIT',
      'TEMUAN PETUGAS',
      'TOTAL KASUS',
      'KETERANGAN / DOMINAN',
      'STATUS EVALUASI & RCA',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildPestRcaArchiveReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const rcas = records
    .filter(isPestRcaRecord)
    .sort((a, b) => b.date.localeCompare(a.date));

  const rows: string[][] = rcas.map((rec, idx) => {
    const pd = rec.pestData;
    const actions = pd?.correctiveActions ?? [];
    const doneCount = actions.filter((a) => a.status === 'Selesai').length;
    const factorsText = (pd?.contributingFactors ?? [])
      .map((f) => `${f.category}: ${f.detail}`)
      .join('; ');
    return [
      String(idx + 1),
      rec.code,
      rec.date,
      pd?.targetUnit || rec.location,
      pd?.evaluationPeriod || '-',
      `${pd?.dominantPest || '-'} (${pd?.relatedCasesCount ?? 0} kasus)`,
      factorsText || '-',
      pd?.rootCauseConclusion || rec.rcaSummary || '-',
      `${doneCount}/${actions.length} CAPA Selesai`,
      rec.pic,
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push([
      '-',
      '-',
      '-',
      'Belum ada dokumen Analisis RCA Pest Control.',
      '-',
      '-',
      '-',
      '-',
      '0/0',
      '-',
      '-',
    ]);
  }

  return {
    title: 'REKAPITULASI ANALISIS RCA (ROOT CAUSE ANALYSIS) PEST CONTROL — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Tindak Lanjut Area Hotspot Pest Control',
      `Total Dokumen RCA : ${rcas.length} Dokumen`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-analisis-rca-pest-control-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE RCA',
      'TANGGAL',
      'UNIT PRIORITAS',
      'PERIODE EVALUASI',
      'HAMA DOMINAN',
      'FAKTOR PENYEBAB',
      'AKAR MASALAH UTAMA',
      'PROGRES CAPA',
      'PIC',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSinglePestRcaReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const pd = record.pestData;
  const rows: string[][] = [
    ['A. IDENTITAS', 'Kode & Tanggal RCA', `${record.code} · ${record.date}`],
    ['A. IDENTITAS', 'Unit / Area Prioritas', pd?.targetUnit || record.location],
    ['A. IDENTITAS', 'Periode Evaluasi', pd?.evaluationPeriod || '-'],
    [
      'A. IDENTITAS',
      'Hama Dominan & Kasus Terkait',
      `${pd?.dominantPest || '-'} (${pd?.relatedCasesCount ?? 0} kasus)`,
    ],
    ['A. IDENTITAS', 'Tingkat Risiko & Status', `Risiko ${record.riskLevel} · Status: ${record.status}`],
    ['A. IDENTITAS', 'PIC / Lead Analisis', record.pic],
    [
      'B. PERNYATAAN MASALAH',
      'Uraian Tren & Dampak',
      pd?.problemStatement || record.notes || '-',
    ],
  ];

  const factors = pd?.contributingFactors ?? [];
  if (factors.length > 0) {
    factors.forEach((f, idx) => {
      rows.push([
        'C. FAKTOR PENYEBAB',
        `${idx + 1}. ${f.category}`,
        f.detail,
      ]);
    });
  } else {
    rows.push(['C. FAKTOR PENYEBAB', 'Faktor Penyebab', '-']);
  }

  const whys = pd?.whyChain ?? [];
  whys.forEach((w, idx) => {
    rows.push(['D. ANALISIS 5-WHY', `Penelusuran #${idx + 1}`, w]);
  });

  rows.push([
    'D. ANALISIS 5-WHY',
    'Kesimpulan Akar Masalah Utama',
    pd?.rootCauseConclusion || record.rcaSummary || '-',
  ]);

  const actions = pd?.correctiveActions ?? [];
  if (actions.length > 0) {
    actions.forEach((act, idx) => {
      rows.push([
        'E. RENCANA PERBAIKAN (CAPA)',
        `Tindakan #${idx + 1} (${act.status})`,
        `${act.action} — PIC: ${act.pic} · Target: ${act.targetDate}`,
      ]);
    });
  } else {
    rows.push(['E. RENCANA PERBAIKAN (CAPA)', 'Rencana Tindakan', '-']);
  }

  rows.push([
    'F. VERIFIKASI EFEKTIVITAS',
    'Evaluasi Hasil Mitigasi',
    pd?.effectivenessNote || record.verificationNote || 'Dalam pemantauan berkala',
  ]);

  return {
    title: `FORMULIR ANALISIS RCA (ROOT CAUSE ANALYSIS) PEST CONTROL — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Unit Prioritas : ${pd?.targetUnit || record.location} · Periode : ${pd?.evaluationPeriod || '-'}`,
      `Hama Dominan : ${pd?.dominantPest || '-'} (${pd?.relatedCasesCount ?? 0} kasus) · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `analisis-rca-pest-control-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['BAGIAN', 'PARAMETER / ITEM', 'URAIAN HASIL ANALISIS & TINDAK LANJUT'],
    rows,
    signatories: [
      { heading: 'Disusun Oleh (Lead RCA),', name: record.pic, role: 'Unit HSE / Lingkungan' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

// ============================================================================
// PENGELOLAAN AIR LIMBAH (IPAL) & AIR BERSIH / RO — EXPORT BUILDERS
// ============================================================================

export function buildWastewaterDebitReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const wwRecs = records
    .filter(isWastewaterDebitRecord)
    .sort((a, b) => b.date.localeCompare(a.date));

  const summary = computeWaterOperationalSummary(wwRecs);

  const rows: string[][] = wwRecs.map((rec, idx) => {
    const wd = rec.waterData;
    const outDebit = wd?.outletDebitM3 ?? rec.numericValue ?? 0;
    const inDebit = wd?.inletDebitM3;
    const maxP = wd?.maxPermitDebitM3 ?? rec.numericTarget ?? IPAL_PERMIT_MAX_DEBIT_M3;
    const utilPct = maxP > 0 ? Math.round((outDebit / maxP) * 100) : 0;
    const evalRes = evaluateWastewaterCompliance(rec);

    return [
      String(idx + 1),
      rec.code,
      `${rec.date} (${wd?.shiftLabel || 'Harian'})`,
      `${rec.location} · ${wd?.meterCode || 'MHKN-IPAL-OUT-01'}`,
      inDebit !== undefined
        ? `${inDebit} m³${
            wd?.inletStandAwal !== undefined && wd?.inletStandAkhir !== undefined
              ? ` (${wd.inletStandAwal}→${wd.inletStandAkhir})`
              : ''
          }`
        : '-',
      `${outDebit} m³ (${utilPct}% izin)`,
      `${wd?.phInlet ?? '-'} / ${wd?.phOutlet ?? rec.secondaryValue ?? '-'}`,
      wd?.tempOutletC !== undefined ? `${wd.tempOutletC}°C` : '-',
      wd?.chlorineMgL !== undefined ? `${wd.chlorineMgL} mg/L` : '-',
      `Blower: ${wd?.blowerCondition || 'Normal'} · Pompa: ${wd?.pumpCondition || 'Normal'}`,
      `${rec.status} (${evalRes.label})`,
      rec.pic,
    ];
  });

  if (rows.length === 0) {
    rows.push([
      '-',
      '-',
      '-',
      'Belum ada data pencatatan debit air limbah IPAL.',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
    ]);
  }

  return {
    title: 'REKAP DEBIT AIR LIMBAH (INLET & OUTLET IPAL) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Swapantau Operasional IPAL',
      `Total Pencatatan : ${wwRecs.length} Log · Rerata Debit Outlet : ${summary.avgOutletM3} m³/hari (Batas Izin: ${IPAL_PERMIT_MAX_DEBIT_M3} m³/hari)`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-debit-air-limbah-ipal-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL / SHIFT',
      'LOKASI & FLOWMETER',
      'DEBIT INLET (m³)',
      'DEBIT OUTLET (m³)',
      'pH IN / OUT',
      'SUHU',
      'KLORIN',
      'KONDISI IPAL',
      'STATUS & BAKU MUTU',
      'PIC',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildCleanWaterRoReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const cwRecs = records
    .filter(isCleanWaterRoRecord)
    .sort((a, b) => b.date.localeCompare(a.date));

  const summary = computeWaterOperationalSummary(cwRecs);

  const rows: string[][] = cwRecs.map((rec, idx) => {
    const wd = rec.waterData;
    const isRo = isRoSystemType(wd?.waterSystemType);
    const evalRes = evaluateCleanWaterRoCompliance(rec);

    const volDetail = isRo
      ? `${wd?.usageVolumeM3 ?? rec.numericValue ?? 0} m³ (Permeate ${wd?.roPermeateM3 ?? '-'} / Reject ${wd?.roRejectM3 ?? '-'} · ${wd?.roRecoveryPct ?? '-'}%)`
      : `${wd?.usageVolumeM3 ?? rec.numericValue ?? 0} m³${
          wd?.meterStandAwal !== undefined && wd?.meterStandAkhir !== undefined
            ? ` (${wd.meterStandAwal}→${wd.meterStandAkhir})`
            : ''
        }`;

    return [
      String(idx + 1),
      rec.code,
      `${rec.date} (${wd?.shiftLabel || 'Harian'})`,
      wd?.waterSystemType || 'Air Bersih',
      `${rec.location} · ${wd?.meterCode || '-'}`,
      volDetail,
      `${wd?.tdsPpm ?? rec.secondaryValue ?? '-'} ppm`,
      wd?.conductivityUsCm !== undefined ? `${wd.conductivityUsCm} µS/cm` : '-',
      `${wd?.cleanWaterPh ?? '-'} / ${wd?.freeChlorineMgL ?? '-'} mg/L`,
      wd?.pressureBar !== undefined ? `${wd.pressureBar} bar` : '-',
      wd?.systemCondition || 'Normal / Optimal',
      `${rec.status} (${evalRes.label})`,
    ];
  });

  if (rows.length === 0) {
    rows.push([
      '-',
      '-',
      '-',
      'Belum ada data operasional Air Bersih & RO.',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
    ]);
  }

  return {
    title: 'REKAP OPERASIONAL AIR BERSIH & INSTALASI RO (REVERSE OSMOSIS) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE & Engineering · Pemantauan Air Bersih & RO',
      `Total Pemakaian Air Bersih : ${summary.totalCleanWaterUsageM3} m³ · Total Permeate RO : ${summary.totalRoPermeateM3} m³ (Rerata Recovery: ${summary.avgRoRecoveryPct}%)`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-air-bersih-dan-ro-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL / SHIFT',
      'SISTEM AIR / RO',
      'LOKASI & METER',
      'VOLUME / PRODUKSI RO',
      'TDS',
      'KONDUKTIVITAS',
      'pH / KLORIN',
      'TEKANAN',
      'KONDISI SISTEM',
      'STATUS & STANDAR',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildWaterMonitoringBalanceReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const unifiedRows = buildWaterUnifiedMonitoringRows(records);
  const summary = computeWaterOperationalSummary(records);
  const compliantTotal = unifiedRows.filter((r) => r.compliant).length;
  const optimalTotal = unifiedRows.filter(
    (r) => r.stabilityStatus === 'Normal / Optimal'
  ).length;
  const compliancePct =
    unifiedRows.length > 0
      ? Math.round((compliantTotal / unifiedRows.length) * 100)
      : 100;

  const rows: string[][] = unifiedRows.map((r, idx) => [
    String(idx + 1),
    `${r.date} · ${r.code}`,
    `${r.sourceLabel} — ${r.systemOrPoint} (${r.location})`,
    r.volumeSummary,
    r.qualitySummary,
    r.stabilityStatus,
    r.complianceLabel,
    r.pic,
  ]);

  if (rows.length === 0) {
    rows.push(['-', '-', 'Belum ada data pemantauan operasional air.', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI PEMANTAUAN OPERASIONAL AIR (IPAL, AIR BERSIH & RO) — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Pemantauan Terpadu Tren Debit, Kestabilan Sistem & Kepatuhan Harian',
      `Rerata Outlet IPAL : ${summary.avgOutletM3} m³/hari · Air Bersih : ${summary.totalCleanWaterUsageM3} m³ · Permeate RO : ${summary.totalRoPermeateM3} m³ · Sistem Optimal : ${optimalTotal}/${unifiedRows.length} · Kepatuhan : ${compliancePct}%`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `pemantauan-operasional-air-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'TANGGAL & KODE',
      'SUMBER & SISTEM / LOKASI',
      'VOLUME / DEBIT',
      'PARAMETER OPERASIONAL',
      'KESTABILAN SISTEM',
      'KEPATUHAN HARIAN',
      'PIC',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildWaterLabMeasurementArchiveReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const labRecs = records
    .filter(isWaterLabMeasurementRecord)
    .sort((a, b) => b.date.localeCompare(a.date));

  const compliantCount = labRecs.filter(
    (r) => summarizeLabMeasurement(r.waterData?.labParameters).overallPass
  ).length;

  const rows: string[][] = labRecs.map((rec, idx) => {
    const wd = rec.waterData;
    const labSum = summarizeLabMeasurement(wd?.labParameters);
    const paramSummary = (wd?.labParameters ?? [])
      .filter((p) => p.measuredValue !== null)
      .slice(0, 6)
      .map((p) => `${p.label}: ${p.measuredValue} ${p.unit}`.trim())
      .join('; ');

    return [
      String(idx + 1),
      rec.code,
      rec.date,
      `${wd?.measurementCategory || '-'}${wd?.regulationRef ? ` (${wd.regulationRef})` : ''}`,
      wd?.samplingPoint || rec.location,
      `${wd?.labName || '-'} · LHU: ${wd?.certificateNumber || '-'}`,
      paramSummary || `${labSum.measuredCount} parameter teruji`,
      `${labSum.compliantCount}/${labSum.measuredCount} (${labSum.compliancePct}%)${
        labSum.exceededCount > 0 ? ` · ${labSum.exceededCount} Melebihi` : ''
      }`,
      rec.status,
      rec.pic,
    ];
  });

  if (rows.length === 0) {
    rows.push([
      '-',
      '-',
      '-',
      'Belum ada data pengujian laboratorium kualitas air.',
      '-',
      '-',
      '-',
      '-',
      '-',
      '-',
    ]);
  }

  return {
    title: 'REKAP PENGUKURAN & HASIL UJI LABORATORIUM KUALITAS AIR — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Evaluasi Baku Mutu Air Limbah (IPAL), Air Bersih & RO',
      `Total Pengujian LHU : ${labRecs.length} Laporan · Memenuhi Baku Mutu : ${compliantCount}/${labRecs.length}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-uji-lab-kualitas-air-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL UJI',
      'KATEGORI & REGULASI',
      'TITIK SAMPLING',
      'LABORATORIUM & NO. LHU',
      'RINGKASAN HASIL PARAMETER',
      'KEPATUHAN',
      'STATUS',
      'PIC',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleWaterLabReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const wd = record.waterData;
  const params = wd?.labParameters ?? [];
  const labSum = summarizeLabMeasurement(params);

  const rows: string[][] = [
    ['A. IDENTITAS PENGUJIAN & SERTIFIKAT LHU', '', '', '', ''],
    ['Kode / Tanggal Sampling', `${record.code} · ${record.date}`, 'PIC / Petugas', record.pic, record.status],
    [
      'Kategori & Standar Acuan',
      wd?.measurementCategory || '-',
      'Regulasi',
      wd?.regulationRef || '-',
      `${labSum.compliancePct}% Memenuhi`,
    ],
    [
      'Titik Sampling',
      wd?.samplingPoint || record.location,
      'Laboratorium Penguji',
      wd?.labName || '-',
      wd?.certificateNumber || '-',
    ],
    [
      'Dokumen LHU Terlampir',
      record.attachment?.fileName || 'Belum dilampirkan file LHU',
      'Parameter Teruji',
      `${labSum.measuredCount} parameter`,
      labSum.exceededCount > 0 ? `${labSum.exceededCount} Melebihi Baku Mutu` : 'Memenuhi Semua Baku Mutu',
    ],
    ['B. EVALUASI PARAMETER KUALITAS AIR TERHADAP BAKU MUTU', 'SATUAN', 'STANDAR BAKU MUTU', 'HASIL UJI LAB', 'EVALUASI'],
  ];

  for (const p of params) {
    rows.push([
      p.label,
      p.unit || '-',
      p.standardLabel,
      p.measuredValue !== null ? `${p.measuredValue} ${p.unit}`.trim() : 'Belum diuji',
      p.status,
    ]);
  }

  rows.push(['C. KESIMPULAN & RENCANA TINDAK LANJUT', '', '', '', '']);
  rows.push([
    'Kesimpulan Evaluasi Lab',
    wd?.evaluationConclusion || record.notes || '-',
    'Tindak Lanjut / CAPA',
    wd?.correctiveActionPlan || '-',
    record.verifiedBy ? `Verifikasi: ${record.verifiedBy}` : 'Belum Diverifikasi',
  ]);

  const codeSlug = record.code.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return {
    title: `LEMBAR EVALUASI HASIL UJI LABORATORIUM AIR (${record.code}) — MAYAPADA HOSPITAL KUNINGAN`,
    subtitle: '',
    metaLines: [
      `Kategori : ${wd?.measurementCategory || '-'} · Titik Sampling : ${wd?.samplingPoint || record.location}`,
      `Laboratorium : ${wd?.labName || '-'} · No. LHU : ${wd?.certificateNumber || '-'} · Kepatuhan : ${labSum.compliantCount}/${labSum.measuredCount} (${labSum.compliancePct}%)`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `evaluasi-uji-lab-air-${codeSlug}-${record.date}`,
    summaryMetrics: [],
    headers: ['PARAMETER / BAGIAN', 'NILAI / SATUAN', 'STANDAR BAKU MUTU / BIDANG', 'HASIL UJI / KETERANGAN', 'STATUS EVALUASI'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildWorkEnvPlanReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const comparisons = buildWorkEnvPlanComparisons(records);
  const summary = computeWorkEnvSummary(records);

  const rows: string[][] = comparisons.map((item, idx) => {
    const pd = item.plan.workEnvData;
    return [
      String(idx + 1),
      item.plan.code,
      `${getMonthLabel(item.targetMonth)} ${item.targetYear} (${item.targetDate})`,
      `Faktor ${item.factor}`,
      (pd?.parameters ?? []).join(', ') || '-',
      item.plan.location,
      `${item.plannedPoints} Titik`,
      pd?.executorLab || '-',
      `${item.realizedPoints}/${item.plannedPoints} (${item.achievementPct}%) · ${item.timeliness}`,
      item.plan.pic,
    ];
  });

  if (rows.length === 0) {
    rows.push([
      '-',
      '-',
      '-',
      '-',
      'Belum ada data rencana jadwal pengukuran lingkungan kerja.',
      '-',
      '-',
      '-',
      '-',
      '-',
    ]);
  }

  return {
    title:
      'RENCANA JADWAL PELAKSANAAN PENGUKURAN LINGKUNGAN KERJA — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Faktor Fisik, Kimia, Biologi & Ergonomi',
      `Total Rencana : ${summary.totalPlans} Jadwal (${summary.totalPlannedPoints} Titik) · Terealisasi : ${summary.totalRealizedPoints} Titik (${summary.overallAchievementPct}%)`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rencana-jadwal-pengukuran-lingkungan-kerja-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE RENCANA',
      'TARGET WAKTU / BULAN',
      'FAKTOR',
      'PARAMETER DIUKUR',
      'LOKASI / UNIT RS',
      'RENCANA TITIK',
      'PELAKSANA / LAB PENGUJI',
      'PROGRES & KETEPATAN',
      'PIC',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildWorkEnvRealizationReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const plans = records.filter(isWorkEnvPlanRecord);
  const planById = new Map(plans.map((p) => [p.id, p]));
  const planByCode = new Map(plans.map((p) => [p.code, p]));
  const realizations = records
    .filter(isWorkEnvRealizationRecord)
    .sort((a, b) =>
      (b.workEnvData?.actualDate || b.date).localeCompare(
        a.workEnvData?.actualDate || a.date
      )
    );
  const summary = computeWorkEnvSummary(records);

  const rows: string[][] = realizations.map((rec, idx) => {
    const wd = rec.workEnvData;
    const linked = wd?.linkedPlanId
      ? planById.get(wd.linkedPlanId)
      : wd?.linkedPlanCode
        ? planByCode.get(wd.linkedPlanCode)
        : undefined;
    const plannedPts =
      wd?.plannedPoints ??
      linked?.workEnvData?.plannedPoints ??
      rec.numericTarget ??
      rec.numericValue ??
      0;
    const realizedPts = wd?.realizedPoints ?? rec.numericValue ?? 0;
    const pct =
      plannedPts > 0
        ? Math.min(100, Math.round((realizedPts / plannedPts) * 100))
        : 100;
    const actualIso = wd?.actualDate || rec.date;
    const targetIso =
      wd?.targetDate || linked?.workEnvData?.targetDate || linked?.dueDate;
    const timeliness = evaluateRealizationTimeliness(
      actualIso,
      targetIso,
      wd?.targetYear,
      wd?.targetMonth
    );

    return [
      String(idx + 1),
      `${rec.code}${wd?.linkedPlanCode ? ` (Ref: ${wd.linkedPlanCode})` : ''}`,
      `${actualIso}${targetIso ? ` (Target: ${targetIso})` : ''}`,
      `Faktor ${wd?.factor ?? 'Fisik'}`,
      rec.location,
      `${realizedPts}/${plannedPts} Titik (${pct}%)`,
      timeliness.label,
      wd?.nabStatus ?? 'Memenuhi NAB',
      `${wd?.reportNumber || rec.documentRef || '-'} · ${wd?.executorLab || '-'}`,
      `${rec.status} · ${rec.pic}`,
    ];
  });

  if (rows.length === 0) {
    rows.push([
      '-',
      '-',
      '-',
      '-',
      'Belum ada arsip realisasi pengukuran lingkungan kerja.',
      '-',
      '-',
      '-',
      '-',
      '-',
    ]);
  }

  return {
    title:
      'REKAP REALISASI JADWAL PELAKSANAAN PENGUKURAN LINGKUNGAN KERJA — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Evaluasi Kesesuaian Rencana vs Realisasi & Kepatuhan NAB',
      `Capaian Titik : ${summary.totalRealizedPoints}/${summary.totalPlannedPoints} (${summary.overallAchievementPct}%) · Ketepatan Jadwal : ${summary.onTimePct}% · Kepatuhan NAB : ${summary.nabCompliancePct}%`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `realisasi-jadwal-pengukuran-lingkungan-kerja-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE REALISASI / REF',
      'TGL AKTUAL (TARGET)',
      'FAKTOR',
      'LOKASI / UNIT RS',
      'RENCANA VS REALISASI',
      'KETEPATAN JADWAL',
      'HASIL NAB',
      'NO. LAPORAN & LAB PENGUJI',
      'STATUS & PIC',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleWorkEnvRealizationReport(
  record: HseRecord,
  linkedPlan: HseRecord | undefined,
  preparedBy: string
): PrintableReportData {
  const wd = record.workEnvData;
  const plannedPts =
    wd?.plannedPoints ??
    linkedPlan?.workEnvData?.plannedPoints ??
    record.numericTarget ??
    record.numericValue ??
    0;
  const realizedPts = wd?.realizedPoints ?? record.numericValue ?? 0;
  const pct =
    plannedPts > 0
      ? Math.min(100, Math.round((realizedPts / plannedPts) * 100))
      : 100;
  const actualIso = wd?.actualDate || record.date;
  const targetIso =
    wd?.targetDate || linkedPlan?.workEnvData?.targetDate || linkedPlan?.dueDate;
  const timeliness = evaluateRealizationTimeliness(
    actualIso,
    targetIso,
    wd?.targetYear,
    wd?.targetMonth
  );

  const rows: string[][] = [
    ['A. IDENTITAS REALISASI & RENCANA TERKAIT', '', '', ''],
    ['Kode Realisasi', record.code, 'Kode Rencana Terkait', wd?.linkedPlanCode || linkedPlan?.code || '-'],
    ['Faktor Lingkungan Kerja', `Faktor ${wd?.factor ?? 'Fisik'}`, 'Lokasi / Unit RS', record.location],
    ['Target Waktu Rencana', targetIso || '-', 'Tanggal Aktual Pelaksanaan', actualIso],
    ['Laboratorium / Pelaksana', wd?.executorLab || '-', 'Nomor Laporan / LHU', wd?.reportNumber || record.documentRef || '-'],
    ['B. INDIKATOR PERBANDINGAN KESESUAIAN', '', '', ''],
    ['Rencana vs Realisasi Titik', `${realizedPts} dari ${plannedPts} Titik (${pct}%)`, 'Ketepatan Waktu Jadwal', timeliness.label],
    ['Evaluasi Kepatuhan NAB', wd?.nabStatus ?? 'Memenuhi NAB', 'Status Pelaksanaan', record.status],
    ['Parameter yang Diukur', (wd?.parameters ?? []).join(', ') || '-', 'Dokumen Laporan Terlampir', record.attachment?.fileName || 'Belum dilampirkan file'],
    ['C. RINGKASAN HASIL & REKOMENDASI', '', '', ''],
    ['Ringkasan Hasil Uji', wd?.measuredSummary || record.notes || '-', 'Rekomendasi / Tindak Lanjut', wd?.recommendation || '-'],
    ['PIC / Evaluator', record.pic, 'Verifikasi', record.verifiedBy ? `${record.verifiedBy} (${record.verificationNote || 'Terverifikasi'})` : 'Belum Diverifikasi'],
  ];

  const codeSlug = record.code.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return {
    title: `LEMBAR REALISASI PENGUKURAN LINGKUNGAN KERJA (${record.code}) — MAYAPADA HOSPITAL KUNINGAN`,
    subtitle: '',
    metaLines: [
      `Faktor : ${wd?.factor ?? 'Fisik'} · Lokasi : ${record.location} · Capaian : ${realizedPts}/${plannedPts} Titik (${pct}%)`,
      `Ketepatan Jadwal : ${timeliness.label} · Kepatuhan NAB : ${wd?.nabStatus ?? 'Memenuhi NAB'}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `realisasi-pengukuran-lingkungan-kerja-${codeSlug}-${actualIso}`,
    summaryMetrics: [],
    headers: ['ASPEK / BAGIAN', 'URAIAN', 'ASPEK TERKAIT', 'KETERANGAN / HASIL'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildWorkEnvErgonomicsReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const ergRecords = records
    .filter(isWorkEnvErgonomicsRecord)
    .sort((a, b) => (b.workEnvData?.actualDate || b.date).localeCompare(a.workEnvData?.actualDate || a.date));
  const summary = computeWorkEnvErgonomicsSummary(records);

  const rows: string[][] = ergRecords.map((rec, idx) => {
    const wd = rec.workEnvData;
    const method = wd?.ergonomicsMethod ?? 'REBA';
    const score = wd?.ergonomicsScore ?? rec.secondaryValue ?? 0;
    const risk = wd?.ergonomicsRiskLevel ?? evaluateErgonomicsRisk(method, score).riskLevel;
    const workers = wd?.evaluatedWorkers ?? rec.numericValue ?? 0;
    const msdText =
      (wd?.msdComplaints ?? []).length > 0 ? (wd?.msdComplaints ?? []).join(', ') : '-';
    return [
      String(idx + 1),
      rec.code,
      wd?.actualDate || rec.date,
      rec.location,
      wd?.workActivity || rec.title,
      `${method} (Skor ${score})`,
      risk,
      `${workers} Staf`,
      msdText,
      wd?.controlRecommendations || rec.notes || '-',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada data evaluasi ergonomi', '-', '-', '-', '-', '-', '-', '-']);
  }

  return {
    title: 'REKAPITULASI PENGUKURAN & EVALUASI ERGONOMI KERJA — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Lingkungan / HSE · Penilaian Postur Kerja (REBA, RULA, ROSA, NIOSH Lifting & Checklist RS)',
      `Total Evaluasi : ${summary.totalAssessments} Penilaian · Staf Dievaluasi : ${summary.totalEvaluatedWorkers} Orang · Risiko Rendah / Sesuai : ${summary.lowRiskCount}/${summary.totalAssessments} (${summary.compliancePct}%)`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-pengukuran-ergonomi-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL',
      'UNIT / LOKASI',
      'AKTIVITAS KERJA',
      'METODE & SKOR',
      'RISIKO',
      'SAMPEL',
      'KELUHAN MSDs',
      'REKOMENDASI PERBAIKAN',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleWorkEnvErgonomicsReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const wd = record.workEnvData;
  const method = wd?.ergonomicsMethod ?? 'REBA';
  const score = wd?.ergonomicsScore ?? record.secondaryValue ?? 0;
  const evalResult = evaluateErgonomicsRisk(method, score);
  const risk = wd?.ergonomicsRiskLevel ?? evalResult.riskLevel;
  const workers = wd?.evaluatedWorkers ?? record.numericValue ?? 0;
  const actualIso = wd?.actualDate || record.date;

  const rows: string[][] = [
    ['A. IDENTITAS EVALUASI ERGONOMI', '', '', ''],
    ['Kode Evaluasi', record.code, 'Nomor Dokumen', wd?.reportNumber || record.documentRef || '-'],
    ['Unit / Lokasi Kerja', record.location, 'Tanggal Pengukuran', actualIso],
    ['Aktivitas / Posisi Kerja', wd?.workActivity || record.title, 'Jumlah Staf / Workstation', `${workers} Staf / Titik`],
    ['Tim Evaluator / Pelaksana', wd?.executorLab || 'Tim Ergonomi HSE & Fisioterapi MHKN', 'PIC Unit', record.pic],
    ['B. HASIL SKORING & KELUHAN MSDs', '', '', ''],
    ['Metode Penilaian', method, 'Skor Ergonomi', String(score)],
    ['Tingkat Risiko Ergonomi', risk, 'Interpretasi Tindakan', evalResult.actionLabel],
    ['Parameter Ergonomi', (wd?.parameters ?? []).join(', ') || '-', 'Keluhan MSDs (Nordic Map)', (wd?.msdComplaints ?? []).join(', ') || '-'],
    ['C. TEMUAN POSTUR & REKOMENDASI PENGENDALIAN', '', '', ''],
    ['Temuan Postur / Stasiun Kerja', wd?.postureFindings || record.notes || '-', 'Rekomendasi Pengendalian', wd?.controlRecommendations || wd?.recommendation || '-'],
    ['Status Kepatuhan', record.status, 'Verifikasi', record.verifiedBy ? `${record.verifiedBy} (${record.verificationNote || 'Terverifikasi'})` : 'Belum Diverifikasi'],
  ];

  const codeSlug = record.code.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return {
    title: `LEMBAR PENGUKURAN & EVALUASI ERGONOMI KERJA (${record.code}) — MAYAPADA HOSPITAL KUNINGAN`,
    subtitle: '',
    metaLines: [
      `Unit : ${record.location} · Metode : ${method} (Skor ${score}) · Tingkat Risiko : ${risk}`,
      `Sampel : ${workers} Staf · Status : ${record.status}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `evaluasi-ergonomi-kerja-${codeSlug}-${actualIso}`,
    summaryMetrics: [],
    headers: ['ASPEK / BAGIAN', 'URAIAN', 'ASPEK TERKAIT', 'KETERANGAN / HASIL'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildLimbahB3MonitoringReport(
  records: HseRecord[],
  preparedBy: string,
  referenceDateIso: string = new Date().toISOString().slice(0, 10)
): PrintableReportData {
  const monitoringRecords = records
    .filter(isLimbahB3MonitoringRecord)
    .sort((a, b) => b.date.localeCompare(a.date));

  let totalGen = 0;
  let totalStored = 0;
  let totalTransported = 0;

  const rows: string[][] = monitoringRecords.map((rec, idx) => {
    const d = resolveLimbahB3Data(rec);
    const limit = evaluateLimbahB3StorageLimit(rec, referenceDateIso);
    const gen = Number(d.generationKg) || 0;
    const stored =
      d.activityStage === 'Sudah Diangkut Pihak Ketiga'
        ? 0
        : Number(d.storedInTpsKg ?? gen) || 0;
    const transported =
      d.activityStage === 'Sudah Diangkut Pihak Ketiga'
        ? Number(d.transportedKg ?? gen) || 0
        : Number(d.transportedKg) || 0;

    totalGen += gen;
    totalStored += stored;
    totalTransported += transported;

    return [
      String(idx + 1),
      `${rec.code} / ${rec.date}`,
      d.sourceUnit || rec.location,
      `${d.wasteCategory || 'Infeksius (A337-1)'}`,
      `${gen.toFixed(1)} Kg`,
      `${stored.toFixed(1)} Kg (${d.storageCondition || '-'}${typeof d.tpsTempC === 'number' ? `, ${d.tpsTempC}°C` : ''})`,
      `${limit.state} — ${limit.label}`,
      d.transporterName
        ? `${d.transporterName} (${transported.toFixed(1)} Kg · Manifes: ${d.manifestNumber || '-'})`
        : 'Belum Diangkut (Di TPS B3)',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', 'Belum ada data pemantauan Limbah B3.', '-', '-', '-', '-', '-', '-']);
  } else {
    rows.push([
      'TOTAL',
      `${monitoringRecords.length} Catatan`,
      'Akumulasi Seluruh Unit & TPS Limbah B3',
      '-',
      `${totalGen.toFixed(1)} Kg`,
      `${totalStored.toFixed(1)} Kg Tersimpan`,
      '-',
      `${totalTransported.toFixed(1)} Kg Terangkut Pihak Ketiga`,
      '-',
    ]);
  }

  return {
    title:
      'REKAPITULASI PEMANTAUAN PENGELOLAAN LIMBAH B3 — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Lingkungan (TPS Limbah B3)',
      `Total Timbulan : ${totalGen.toFixed(1)} Kg · Tersimpan di TPS : ${totalStored.toFixed(1)} Kg · Terangkut Pihak Ketiga : ${totalTransported.toFixed(1)} Kg`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-pemantauan-limbah-b3-mhkn-${referenceDateIso}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE / TANGGAL',
      'UNIT PENGHASIL',
      'JENIS & KODE LIMBAH B3',
      'TIMBULAN (KG)',
      'PENYIMPANAN TPS B3',
      'STATUS MASA SIMPAN MAKS.',
      'PENGANGKUTAN PIHAK KETIGA & MANIFES',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildLimbahB3ChecklistReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const checklistRecords = records
    .filter(isLimbahB3ChecklistRecord)
    .sort((a, b) => b.date.localeCompare(a.date));

  const rows: string[][] = checklistRecords.map((rec, idx) => {
    const comp = computeLimbahB3ChecklistCompliance(rec.checklist);
    const d = resolveLimbahB3Data(rec);
    const findingText =
      comp.findings.length > 0
        ? comp.findings
            .map((f) => (f.note?.trim() ? `${f.label}: ${f.note.trim()}` : f.label))
            .join('; ')
        : 'Seluruh 10 indikator pengelolaan Limbah B3 sesuai standar';

    return [
      String(idx + 1),
      rec.code,
      rec.documentRef ? `${rec.date} (${rec.documentRef})` : rec.date,
      d.inspectionArea || rec.location,
      rec.pic,
      `${comp.passed}/${comp.total} (${comp.percent}%)`,
      findingText,
      d.followUpAction?.trim() || '-',
      rec.status,
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', 'Belum ada data Checklist Pengelolaan Limbah B3.', '-', '-', '-', '-', '-']);
  }

  return {
    title:
      'REKAPITULASI CHECKLIST PENGELOLAAN LIMBAH B3 — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: [
      'Unit : Health Safety Environment (HSE) · Lingkungan',
      `Total Inspeksi Checklist Limbah B3 : ${checklistRecords.length} Laporan`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-checklist-limbah-b3-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE',
      'TANGGAL / SHIFT',
      'LOKASI / UNIT INSPEKSI',
      'PETUGAS',
      'KEPATUHAN',
      'TEMUAN PEMILAHAN / LABEL / TPS / MANIFES',
      'TINDAK LANJUT',
      'STATUS',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleLimbahB3ChecklistReport(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const items = record.checklist ?? [];
  const comp = computeLimbahB3ChecklistCompliance(items);
  const d = resolveLimbahB3Data(record);
  const templateById = new Map(
    LIMBAH_B3_CHECKLIST_TEMPLATE.map((t) => [t.id, t])
  );

  const rows: string[][] = items.map((item, idx) => {
    const tpl = templateById.get(item.id);
    return [
      String(idx + 1),
      tpl?.group || 'Pengelolaan Limbah B3',
      item.label,
      item.checked ? 'SESUAI' : 'TEMUAN',
      item.note?.trim() || (item.checked ? 'Memenuhi ketentuan pengelolaan Limbah B3' : 'Perlu tindak lanjut'),
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', 'Belum ada rincian indikator checklist.', '-', record.notes || '-']);
  } else {
    rows.push([
      'TOTAL',
      'RINGKASAN',
      `Kepatuhan Checklist Pengelolaan Limbah B3 — ${d.inspectionArea || record.location}`,
      `${comp.passed}/${comp.total} (${comp.percent}%)`,
      d.followUpAction?.trim() || record.notes?.trim() || `Status: ${record.status}`,
    ]);
  }

  return {
    title: `LEMBAR CHECKLIST PENGELOLAAN LIMBAH B3 — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Lokasi / Unit Inspeksi : ${d.inspectionArea || record.location}`,
      `Tanggal / Shift : ${record.date}${record.documentRef ? ` · ${record.documentRef}` : ''}`,
      `Petugas Inspeksi : ${record.pic} · Status : ${record.status}${typeof d.tpsTempC === 'number' ? ` · Suhu TPS : ${d.tpsTempC}°C` : ''}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `checklist-limbah-b3-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KELOMPOK PEMERIKSAAN',
      'INDIKATOR CHECKLIST PENGELOLAAN LIMBAH B3',
      'HASIL',
      'KETERANGAN / TEMUAN & TINDAK LANJUT',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

// =============================================================================
// LAPORAN LINGKUNGAN (BUKTI DOKUMEN: SKL & SIMPEL KLHK) — EXPORT BUILDERS
// =============================================================================

export function buildEnvReportSklSummaryReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const sklRecords = records
    .filter((r) => isEnvReportSklRecord(r))
    .sort((a, b) => b.date.localeCompare(a.date));
  const summary = computeEnvReportPlatformSummary(records, 'SKL');

  const rows: string[][] = sklRecords.map((r, idx) => {
    const d = resolveEnvReportData(r);
    const rem = evaluateEnvReportReminder(r);
    return [
      String(idx + 1),
      r.code,
      d.reportingPeriod,
      d.documentType,
      d.agencyName,
      d.receiptNumber || r.documentRef || '-',
      d.submittedDate || '-',
      d.dueDate || r.dueDate || '-',
      `${r.status} (${rem.reminderState})`,
      r.attachment ? r.attachment.fileName : 'Belum diunggah',
      d.complianceNotes?.trim() || r.notes?.trim() || '-',
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', '-', '-', '-', '-', '-', 'Belum ada arsip pelaporan SKL', '-', '-']);
  } else {
    rows.push([
      'TOTAL',
      `${summary.total} Dokumen`,
      `Submit: ${summary.submittedCount}`,
      `Terlampir: ${summary.withAttachmentCount}`,
      `Tanda Terima: ${summary.withReceiptCount}`,
      `Kepatuhan: ${summary.compliancePct}%`,
      '-',
      `Tenggat Aktif: ${summary.overdueCount + summary.upcomingCount}`,
      `Terlambat: ${summary.overdueCount} · Segera: ${summary.upcomingCount}`,
      '-',
      'Rekapitulasi Bukti Dokumen SKL Mayapada Hospital Kuningan',
    ]);
  }

  return {
    title: 'REKAPITULASI BUKTI DOKUMEN PELAPORAN LINGKUNGAN — SKL',
    subtitle: '',
    metaLines: [
      'Unit Kerja : HSE / Lingkungan — Mayapada Hospital Kuningan',
      'Platform Pelaporan : Sistem / Dokumen SKL (Surat Kelayakan Lingkungan)',
      `Total Arsip : ${summary.total} Dokumen · Sudah di-Submit : ${summary.submittedCount} (${summary.compliancePct}%) · Lampiran Bukti : ${summary.withAttachmentCount}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-pelaporan-lingkungan-skl-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE ARSIP',
      'PERIODE PELAPORAN',
      'JENIS DOKUMEN SKL',
      'INSTANSI TUJUAN',
      'NO. TANDA TERIMA / REG',
      'TGL SUBMIT',
      'BATAS WAKTU',
      'STATUS & PENGINGAT',
      'BERKAS BUKTI',
      'CATATAN KEPATUHAN',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildEnvReportSimpelSummaryReport(
  records: HseRecord[],
  preparedBy: string
): PrintableReportData {
  const simpelRecords = records
    .filter((r) => isEnvReportSimpelRecord(r))
    .sort((a, b) => b.date.localeCompare(a.date));
  const summary = computeEnvReportPlatformSummary(records, 'SIMPEL');

  const rows: string[][] = simpelRecords.map((r, idx) => {
    const d = resolveEnvReportData(r);
    const rem = evaluateEnvReportReminder(r);
    return [
      String(idx + 1),
      r.code,
      d.reportingPeriod,
      d.documentType,
      d.agencyName,
      d.receiptNumber || r.documentRef || '-',
      d.submittedDate || '-',
      d.dueDate || r.dueDate || '-',
      `${r.status} (${rem.reminderState})`,
      r.attachment ? r.attachment.fileName : 'Belum diunggah',
      d.complianceNotes?.trim() || r.notes?.trim() || '-',
    ];
  });

  if (rows.length === 0) {
    rows.push(['-', '-', '-', '-', '-', '-', '-', '-', 'Belum ada arsip TTE SIMPEL KLHK', '-', '-']);
  } else {
    rows.push([
      'TOTAL',
      `${summary.total} Pelaporan`,
      `Terbit TTE: ${summary.submittedCount}`,
      `Lampiran TTE: ${summary.withAttachmentCount}`,
      `No. TTE Tercatat: ${summary.withReceiptCount}`,
      `Kepatuhan: ${summary.compliancePct}%`,
      '-',
      `Tenggat Aktif: ${summary.overdueCount + summary.upcomingCount}`,
      `Terlambat: ${summary.overdueCount} · Segera: ${summary.upcomingCount}`,
      '-',
      'Rekapitulasi Pelaporan Berkala SIMPEL KLHK (RKL-RPL / UKL-UPL)',
    ]);
  }

  return {
    title: 'REKAPITULASI BUKTI TTE PELAPORAN LINGKUNGAN — SIMPEL KLHK',
    subtitle: '',
    metaLines: [
      'Unit Kerja : HSE / Lingkungan — Mayapada Hospital Kuningan',
      'Platform Pelaporan : SIMPEL (Sistem Informasi Pelaporan Elektronik Lingkungan Hidup) KLHK',
      `Total Pelaporan : ${summary.total} Dokumen · Terbit TTE / Selesai : ${summary.submittedCount} (${summary.compliancePct}%) · Lampiran TTE : ${summary.withAttachmentCount}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `rekap-pelaporan-lingkungan-simpel-klhk-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [],
    headers: [
      'NO',
      'KODE ARSIP',
      'PERIODE PELAPORAN',
      'JENIS LAPORAN SIMPEL',
      'INSTANSI TUJUAN',
      'NO. TTE (TANDA TERIMA ELEKTRONIK)',
      'TGL SUBMIT',
      'BATAS WAKTU',
      'STATUS & PENGINGAT',
      'BERKAS TTE',
      'CATATAN KEPATUHAN',
    ],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildSingleEnvReportDetail(
  record: HseRecord,
  preparedBy: string
): PrintableReportData {
  const d = resolveEnvReportData(record);
  const rem = evaluateEnvReportReminder(record);
  const isSimpel = d.platform === 'SIMPEL';

  const rows: string[][] = [
    ['1', 'Platform Pelaporan', isSimpel ? 'SIMPEL (KLHK)' : 'SKL (Surat Kelayakan Lingkungan)'],
    ['2', 'Kode Arsip & Judul', `${record.code} — ${record.title}`],
    ['3', 'Jenis Dokumen / Laporan', d.documentType],
    ['4', 'Periode & Siklus Pelaporan', `${d.reportingPeriod} (${d.periodType} · Tahun ${d.reportingYear})`],
    ['5', 'Instansi / Regulator Tujuan', d.agencyName],
    [
      '6',
      isSimpel ? 'Nomor Tanda Terima Elektronik (TTE)' : 'Nomor Tanda Terima / Registrasi SKL',
      d.receiptNumber || record.documentRef || 'Belum dicatat',
    ],
    ['7', 'ID Akun / Referensi Portal', d.portalAccountRef || '-'],
    ['8', 'Tanggal Submit Aktual', d.submittedDate || 'Belum di-submit'],
    ['9', 'Batas Waktu Pelaporan (Due Date)', d.dueDate || record.dueDate || '-'],
    [
      '10',
      'Status Pelaporan & Pengingat',
      `${record.status} — ${rem.reminderState} (${d.reminderEnabled ? `Pengingat H-${d.reminderDaysBefore ?? 21} Aktif` : 'Pengingat Nonaktif'})`,
    ],
    ['11', 'PIC Pelaporan & Unit', `${record.pic} (${record.assigneeUnit})`],
    [
      '12',
      isSimpel ? 'Lampiran Bukti TTE' : 'Lampiran Dokumen / Tanda Terima SKL',
      record.attachment
        ? `${record.attachment.fileName} (${Math.max(1, Math.round(record.attachment.sizeBytes / 1024))} KB)`
        : 'Belum ada berkas terunggah',
    ],
    [
      '13',
      'Verifikasi Admin / Verifikator',
      record.verifiedBy
        ? `${record.verifiedBy}${record.verificationNote ? ` — ${record.verificationNote}` : ''}`
        : 'Belum diverifikasi',
    ],
    ['14', 'Catatan Kepatuhan & Tindak Lanjut', d.complianceNotes?.trim() || record.notes?.trim() || '-'],
  ];

  return {
    title: isSimpel
      ? `BUKTI ARSIP PELAPORAN SIMPEL KLHK — ${record.code}`
      : `BUKTI ARSIP PELAPORAN DOKUMEN SKL — ${record.code}`,
    subtitle: '',
    metaLines: [
      `Periode : ${d.reportingPeriod} · Instansi : ${d.agencyName}`,
      `${isSimpel ? 'No. TTE' : 'No. Tanda Terima'} : ${d.receiptNumber || record.documentRef || '-'} · Batas Waktu : ${d.dueDate || record.dueDate || '-'}`,
      `PIC : ${record.pic} · Status : ${record.status} (${rem.reminderState})`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `bukti-pelaporan-${d.platform.toLowerCase()}-${record.code.toLowerCase()}-${record.date}`,
    summaryMetrics: [],
    headers: ['NO', 'ELEMEN DOKUMEN PELAPORAN', 'RINCIAN / KETERANGAN'],
    rows,
    signatories: [
      { heading: 'Dibuat Oleh,', name: 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Diketahui Oleh,', name: 'Suwari', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildKotakK3InspectionCardReport(
  unit: KotakK3Unit,
  preparedBy: string
): PrintableReportData {
  const year = unit.year || new Date().getFullYear();
  const barcode = getKotakK3BarcodeValue(unit);
  const inspections = unit.inspections ?? {};

  const latestNote =
    [...KOTAK_K3_MONTHS]
      .reverse()
      .map((m) => inspections[m]?.catatan)
      .find((note) => Boolean(note && note.trim())) || '';

  const rows: string[][] = KOTAK_K3_STANDARD_EQUIPMENT_LIST.map((item) => [
    String(item.no),
    item.cardLabel,
    item.unitLabel,
    ...KOTAK_K3_MONTHS.map((m) => inspections[m]?.itemChecks?.[item.key] || '-'),
    '',
  ]);

  rows.push([
    '',
    'Tanggal Inspeksi',
    '',
    ...KOTAK_K3_MONTHS.map((m) => inspections[m]?.tanggalInspeksi || '-'),
    '',
  ]);
  rows.push([
    '',
    'Paraf',
    '',
    ...KOTAK_K3_MONTHS.map((m) => inspections[m]?.paraf || inspections[m]?.inspectorName || '-'),
    latestNote,
  ]);
  rows.push([
    '',
    'Jabatan Pemeriksa',
    '',
    ...KOTAK_K3_MONTHS.map((m) =>
      inspections[m]
        ? signerTitleOrDefault(
            inspections[m]?.inspectorTitle,
            DEFAULT_KOTAK_K3_INSPECTOR_TITLE
          )
        : '-'
    ),
    '',
  ]);

  const latestSigned = [...KOTAK_K3_MONTHS]
    .reverse()
    .map((m) => inspections[m])
    .find((entry) => entry && (entry.signatureDataUrl || entry.inspectorName));

  return {
    title: `KARTU PEMERIKSAAN EMERGENCY BOX — ${unit.nomor}`,
    subtitle: `${KOTAK_K3_CHECKLIST_DOC_CODE} · Tahun ${year}`,
    metaLines: [
      `Nomor : ${unit.nomor} · Kode QR : ${barcode} · No. Dokumen : ${KOTAK_K3_CHECKLIST_DOC_CODE}`,
      `Lokasi : ${unit.lantai} — ${unit.posisi} · PIC : ${unit.pic || 'Dedi Handoko'} · Tahun : ${year}`,
      `Keterangan Tanda Cek : B = Baik · R = Rusak · T/A = Tidak Ada`,
      `Notes : ${KOTAK_K3_CHECKLIST_NOTES.map((n, i) => `${i + 1}. ${n}`).join(' ')}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `kartu-pemeriksaan-emergency-box-${barcode.toLowerCase()}-${year}`,
    documentationPhotos: KOTAK_K3_MONTHS.flatMap((m) =>
      (inspections[m]?.documentationPhotos ?? []).map((ph) => ({
        ...ph,
        caption: `Bulan ${m} ${year} — ${ph.fileName || 'Foto dokumentasi'}`,
      }))
    ),
    summaryMetrics: [
      { label: 'Nomor / Kode QR', value: `${unit.nomor} (${barcode})` },
      { label: 'Lokasi', value: `${unit.lantai} · ${unit.posisi}` },
      {
        label: 'Bulan Diinspeksi',
        value: `${KOTAK_K3_MONTHS.filter((m) => Boolean(inspections[m])).length} / 12 Bulan`,
      },
    ],
    headers: ['NO', 'ITEM CHECK', 'JUMLAH', ...KOTAK_K3_MONTHS.map((_, i) => String(i + 1)), 'KET.'],
    rows,
    signatories: [
      {
        heading: 'Diperiksa Oleh,',
        name: latestSigned?.inspectorName || preparedBy || 'Petugas Inspeksi HSE',
        role: signerTitleOrDefault(
          latestSigned?.inspectorTitle,
          DEFAULT_KOTAK_K3_INSPECTOR_TITLE
        ),
        signatureDataUrl: latestSigned?.signatureDataUrl,
      },
      {
        heading: 'Mengetahui,',
        name: unit.pic || 'Dedi Handoko',
        role: 'Unit Head HSE',
      },
    ],
  };
}

export function buildKotakP3kInspectionCardReport(
  unit: KotakP3kUnit,
  preparedBy: string
): PrintableReportData {
  const year = unit.year || new Date().getFullYear();
  const barcode = getKotakP3kBarcodeValue(unit);
  const inspections = unit.inspections ?? {};

  const rows: string[][] = KOTAK_P3K_TYPE_A_ITEMS.map((item) => [
    String(item.no),
    item.deskripsi,
    item.jumlah,
    ...KOTAK_P3K_MONTHS.map((m) => {
      const mark = inspections[m]?.itemChecks?.[item.key];
      if (mark === 'V') return '✓';
      if (mark === 'X') return 'X';
      return '-';
    }),
  ]);

  rows.push([
    '',
    'Kotak P3K Tertutup Rapat (Ya / Tidak)',
    '-',
    ...KOTAK_P3K_MONTHS.map((m) => inspections[m]?.kotakTertutup || '-'),
  ]);
  rows.push([
    '',
    'Tanggal Diperiksa',
    '-',
    ...KOTAK_P3K_MONTHS.map((m) => inspections[m]?.tanggalDiperiksa || '-'),
  ]);
  rows.push([
    '',
    'Pemeriksa / Paraf',
    '-',
    ...KOTAK_P3K_MONTHS.map((m) => {
      const entry = inspections[m];
      if (!entry?.pemeriksaName) return '-';
      return `${entry.pemeriksaName} — ${signerTitleOrDefault(
        entry.pemeriksaTitle,
        `PIC ${unit.unitRuangan}`
      )}`;
    }),
  ]);

  const latestSigned = [...KOTAK_P3K_MONTHS]
    .reverse()
    .map((m) => inspections[m])
    .find((entry) => entry && (entry.signatureDataUrl || entry.pemeriksaName));

  return {
    title: `CEKLIS PEMERIKSAAN KOTAK P3K TYPE A — ${unit.nomor}`,
    subtitle: `${KOTAK_P3K_DOC_SUBTITLE} · Tahun ${year}`,
    metaLines: [
      `Nomor Unit : ${unit.nomor} · Kode QR : ${barcode} · Jenis : Kotak P3K Type A`,
      `Lokasi : ${unit.lokasi} · Lantai : ${unit.lantai} · Ruangan : ${unit.unitRuangan}`,
      `PIC : ${unit.pic} · Standar : 19 Item Resmi Kotak P3K Type A`,
      `Tata Cara : ${KOTAK_P3K_TATA_CARA.join(' | ')}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `ceklis-kotak-p3k-${unit.nomor.toLowerCase()}-${year}`,
    documentationPhotos: KOTAK_P3K_MONTHS.flatMap((m) =>
      (inspections[m]?.documentationPhotos ?? []).map((ph) => ({
        ...ph,
        caption: `Bulan ${m} ${year} — ${ph.fileName || 'Foto dokumentasi'}`,
      }))
    ),
    summaryMetrics: [
      { label: 'Kode QR P3K', value: barcode },
      { label: 'Lokasi', value: `${unit.lokasi} (${unit.lantai})` },
      {
        label: 'Bulan Diinspeksi',
        value: `${KOTAK_P3K_MONTHS.filter((m) => Boolean(inspections[m])).length} / 12 Bulan`,
      },
    ],
    headers: ['NO', 'ISI KOTAK P3K (TYPE A)', 'STD', ...KOTAK_P3K_MONTHS],
    rows,
    signatories: [
      {
        heading: 'Pemeriksa,',
        name: latestSigned?.pemeriksaName || preparedBy || 'Petugas Pemeriksa P3K',
        role: signerTitleOrDefault(latestSigned?.pemeriksaTitle, `PIC ${unit.unitRuangan}`),
        signatureDataUrl: latestSigned?.signatureDataUrl,
      },
      {
        heading: 'Mengetahui,',
        name: 'Dedi Handoko',
        role: 'Unit Head HSE',
      },
    ],
  };
}

export function buildEyeWashInspectionCardReport(
  unit: EyeWashUnit,
  month: AparMonthKey,
  preparedBy: string
): PrintableReportData {
  const year = unit.year || new Date().getFullYear();
  const barcode = getEyeWashBarcodeValue(unit);
  const monthly = unit.inspections?.[month];
  const weeks = monthly?.weeks ?? {};

  const rows: string[][] = EYE_WASH_CHECKLIST_ITEMS.map((item) => [
    String(item.no),
    item.label,
    ...EYE_WASH_WEEKS.map((wk) => {
      const mark = weeks[wk.key]?.checks?.[item.key];
      if (mark === 'V') return '✓';
      if (mark === 'X') return 'X';
      return '-';
    }),
  ]);

  rows.push([
    '',
    'Tanggal Pemeriksaan',
    ...EYE_WASH_WEEKS.map((wk) => weeks[wk.key]?.tanggal || '-'),
  ]);
  rows.push([
    '',
    'Petugas Pemeriksa / Paraf',
    ...EYE_WASH_WEEKS.map((wk) => weeks[wk.key]?.inspectorName || '-'),
  ]);

  const filledWeeks = EYE_WASH_WEEKS.filter(
    (wk) =>
      Boolean(weeks[wk.key]?.tanggal) ||
      Object.values(weeks[wk.key]?.checks ?? {}).some((v) => v === 'V' || v === 'X')
  ).length;

  return {
    title: `CEKLIS INSPEKSI ${unit.equipmentType.toUpperCase()} — ${unit.nomor}`,
    subtitle: `${EYE_WASH_DOC_CODE} · Bulan ${month} ${year}`,
    metaLines: [
      `No. Dokumen : ${EYE_WASH_DOC_CODE} · Kode QR : ${barcode}`,
      `Jenis Alat : ${unit.equipmentType} · Lokasi / Unit : ${unit.unitArea} (${unit.lantai})`,
      `Detail Posisi : ${unit.lokasiDetail || '-'} · PIC : ${unit.pic}`,
      `Saran / Rekomendasi : ${monthly?.saranRekomendasi || '-'}`,
      `Catatan : ${EYE_WASH_NOTES.join(' | ')}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `inspeksi-${unit.equipmentType.toLowerCase().replace(/\s+/g, '-')}-${unit.nomor.toLowerCase()}-${month.toLowerCase()}-${year}`,
    summaryMetrics: [
      { label: 'Kode QR Unit', value: barcode },
      { label: 'Unit / Area', value: `${unit.unitArea} (${unit.lantai})` },
      { label: 'Minggu Diperiksa', value: `${filledWeeks} / 4 Minggu (${month} ${year})` },
    ],
    headers: ['NO', 'URAIAN PEMERIKSAAN', 'MINGGU 1', 'MINGGU 2', 'MINGGU 3', 'MINGGU 4'],
    rows,
    documentationPhotos: (monthly?.documentationPhotos ?? []).map((ph) => ({
      ...ph,
      caption: `Bulan ${month} ${year} — ${ph.fileName || 'Foto dokumentasi'}`,
    })),
    signatories: [
      {
        heading: 'Kepala Unit Ruangan,',
        name: monthly?.kepalaUnitRuanganName || `Kepala Unit ${unit.unitArea}`,
        role: signerTitleOrDefault(
          monthly?.kepalaUnitRuanganTitle,
          DEFAULT_KEPALA_UNIT_RUANGAN_TITLE
        ),
        signatureDataUrl: monthly?.kepalaUnitRuanganSignatureDataUrl,
      },
      {
        heading: 'Mengetahui,',
        name: monthly?.unitHeadHseName || 'Dedi Handoko',
        role: signerTitleOrDefault(monthly?.unitHeadHseTitle, DEFAULT_UNIT_HEAD_HSE_TITLE),
        signatureDataUrl: monthly?.unitHeadHseSignatureDataUrl,
      },
    ],
  };
}

export function buildKotakP3kInventoryReport(
  units: KotakP3kUnit[],
  preparedBy: string
): PrintableReportData {
  const rows: string[][] = units.map((u, idx) => {
    const inspectedMonths = Object.keys(u.inspections || {}).length;
    return [
      String(idx + 1),
      u.nomor,
      getKotakP3kBarcodeValue(u),
      u.unitRuangan,
      u.lantai,
      u.lokasi || '-',
      u.tipeKotak || 'Tipe A',
      u.pic || '-',
      inspectedMonths > 0 ? `${inspectedMonths} bulan terinspeksi` : 'Belum diperiksa',
    ];
  });

  return {
    title: 'DATA INVENTARIS KOTAK P3K TIPE A — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: 'Standar Permenakertrans No. PER.15/MEN/VIII/2008 (19 Item Wajib)',
    metaLines: [
      `Total Kotak P3K Terdaftar : ${units.length} unit`,
      `Periode Tahun : ${units[0]?.year || new Date().getFullYear()}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `inventaris-kotak-p3k-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Kotak P3K', value: `${units.length} unit` },
      { label: 'Standar Isi', value: `${KOTAK_P3K_TYPE_A_ITEMS.length} item Tipe A` },
    ],
    headers: ['NO', 'NOMOR BOX', 'KODE QR', 'UNIT / RUANGAN', 'LANTAI', 'LOKASI DETAIL', 'TIPE', 'PIC', 'STATUS CEKLIS'],
    rows,
    signatories: [
      { heading: 'Disusun oleh,', name: preparedBy || 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Kepala Departemen FMSGA', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildEyeWashInventoryReport(
  units: EyeWashUnit[],
  preparedBy: string
): PrintableReportData {
  const ewCount = units.filter((u) => u.equipmentType === 'Eye Wash').length;
  const bwCount = units.filter((u) => u.equipmentType === 'Body Washer').length;
  const rows: string[][] = units.map((u, idx) => {
    const inspectedMonths = Object.keys(u.inspections || {}).length;
    return [
      String(idx + 1),
      u.nomor,
      getEyeWashBarcodeValue(u),
      u.equipmentType,
      u.unitArea,
      u.lantai,
      u.lokasiDetail || '-',
      u.pic || '-',
      inspectedMonths > 0 ? `${inspectedMonths} bulan terinspeksi` : 'Belum diperiksa',
    ];
  });

  return {
    title: 'DATA INVENTARIS EYE WASH & BODY WASHER — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: `Formulir Standar ${EYE_WASH_DOC_CODE} · Pemeriksaan Mingguan`,
    metaLines: [
      `Total Unit Terdaftar : ${units.length} unit (${ewCount} Eye Wash · ${bwCount} Body Washer)`,
      `Periode Tahun : ${units[0]?.year || new Date().getFullYear()}`,
    ],
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    preparedBy,
    filenameBase: `inventaris-eye-wash-body-washer-mhkn-${new Date().toISOString().slice(0, 10)}`,
    summaryMetrics: [
      { label: 'Total Unit', value: `${units.length} unit` },
      { label: 'Eye Wash', value: `${ewCount} unit` },
      { label: 'Body Washer', value: `${bwCount} unit` },
    ],
    headers: ['NO', 'NOMOR UNIT', 'KODE QR', 'JENIS ALAT', 'UNIT / AREA', 'LANTAI', 'LOKASI DETAIL', 'PIC', 'STATUS CEKLIS'],
    rows,
    signatories: [
      { heading: 'Disusun oleh,', name: preparedBy || 'Dedi Handoko', role: 'Unit Head HSE' },
      { heading: 'Mengetahui,', name: 'Kepala Departemen FMSGA', role: 'Kadep FMSGA' },
    ],
  };
}

export function buildOfficialFsraWorkbookReport(
  workbook: FsraYearWorkbook,
  options: {
    mode: 'summary' | 'bagian1' | 'bagian2';
    categoryFilter?: 'ALL' | FsraCategoryCode;
    preparedBy: string;
  }
): PrintableReportData {
  const summary = computeFsraSummary(workbook);
  const metaLines = [
    `Unit Rumah Sakit : ${workbook.metadata.hospitalName}`,
    `Penilaian Dilakukan Oleh : ${workbook.metadata.assessorTeam}`,
    `Tanggal Penilaian : ${workbook.metadata.assessmentDate}`,
    `Tanggal Reviu Selanjutnya : ${workbook.metadata.nextReviewDate}`,
    `Pengesahan : ${workbook.metadata.approvalPlaceDate}`,
  ];

  const signatories = workbook.metadata.signatories.map((s) => ({
    heading: s.roleLabel,
    name: s.name,
    role: s.title,
  }));

  const generatedAt = new Date().toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  const baseMetrics = [
    { label: 'Baik', value: `${summary.baik} (${summary.baikPct.toFixed(1).replace('.', ',')}%)` },
    {
      label: 'Kurang Baik',
      value: `${summary.kurangBaik} (${summary.kurangBaikPct.toFixed(1).replace('.', ',')}%)`,
    },
    { label: 'N/A · Kosong', value: `${summary.na} · ${summary.kosong}` },
    { label: 'Temuan Bagian 2', value: `${summary.findingsTotal} temuan` },
  ];

  if (options.mode === 'bagian2') {
    return {
      title: `PENILAIAN RISIKO KESELAMATAN KEBAKARAN (FSRA) ${workbook.year} — BAGIAN 2`,
      subtitle: 'Lembar Catatan Temuan Penting dan Rencana Tindak Lanjut',
      metaLines,
      generatedAt,
      preparedBy: options.preparedBy,
      filenameBase: `fsra-bagian2-temuan-mhkn-${workbook.year}`,
      summaryMetrics: baseMetrics,
      headers: [
        'NO',
        'RINCIAN ATAS TEMUAN PENTING',
        'KONTROL YANG SUDAH ADA',
        'KONTROL TAMBAHAN DIPERLUKAN',
        'DILAKUKAN OLEH',
        'DIREVIEW OLEH',
        'DEADLINE',
        'STATUS',
      ],
      rows:
        workbook.findings.length > 0
          ? workbook.findings.map((f, i) => [
              `${i + 1}.`,
              f.rincianTemuan,
              f.kontrolSudahAda || '-',
              f.kontrolTambahan || '-',
              f.dilakukanOleh || '-',
              f.direviewOleh || '-',
              f.deadline || '-',
              f.status,
            ])
          : [['-', 'Belum ada temuan tercatat', '-', '-', '-', '-', '-', '-']],
      signatories,
    };
  }

  if (options.mode === 'bagian1') {
    const cat = options.categoryFilter ?? 'ALL';
    const items =
      cat === 'ALL' ? workbook.items : workbook.items.filter((it) => it.category === cat);
    const catLabel =
      cat === 'ALL' ? 'Seluruh Kategori (A–L)' : `Kategori ${cat} — ${FSRA_CATEGORY_MAP[cat].name}`;

    return {
      title: `TOOLS PENILAIAN RISIKO KESELAMATAN KEBAKARAN (FSRA) ${workbook.year} — BAGIAN 1`,
      subtitle: `${catLabel} · Total ${items.length} Item Penilaian`,
      metaLines,
      generatedAt,
      preparedBy: options.preparedBy,
      filenameBase: `fsra-bagian1-${cat.toLowerCase()}-mhkn-${workbook.year}`,
      summaryMetrics: baseMetrics,
      headers: [
        'NO',
        'KAT',
        'PIC',
        'PERTANYAAN PENILAIAN',
        'PENILAIAN',
        'KEGIATAN / DOKUMEN PEMENUHAN / PENDUKUNG',
      ],
      rows: items.map((it) => [
        String(it.no),
        it.category,
        it.pic,
        it.question,
        getFsraRatingLabel(it.rating),
        it.supportingNote || '-',
      ]),
      signatories,
    };
  }

  return {
    title: `FIRE SAFETY RISK ASSESSMENT (FSRA) MHKN ${workbook.year} — RINGKASAN DASHBOARD`,
    subtitle: 'Rekapitulasi Hasil Penilaian per Kategori (A–L) & Status Keseluruhan',
    metaLines,
    generatedAt,
    preparedBy: options.preparedBy,
    filenameBase: `fsra-ringkasan-mhkn-${workbook.year}`,
    summaryMetrics: baseMetrics,
    headers: [
      'KODE',
      'KATEGORI',
      'PIC',
      'NOMOR ITEM',
      'BAIK',
      'KURANG BAIK',
      'N/A',
      'TIDAK DIISI',
      '% BAIK',
    ],
    rows: [
      ...summary.categories.map((c) => [
        c.code,
        c.name,
        c.picLabel,
        c.itemRange,
        String(c.baik),
        String(c.kurangBaik),
        String(c.na),
        String(c.kosong),
        `${c.baikPct.toFixed(1).replace('.', ',')}%`,
      ]),
      [
        'TOTAL',
        'SELURUH KATEGORI (A–L)',
        'FMSGA & K3L',
        `1-${summary.total}`,
        String(summary.baik),
        String(summary.kurangBaik),
        String(summary.na),
        String(summary.kosong),
        `${summary.baikPct.toFixed(1).replace('.', ',')}%`,
      ],
    ],
    signatories,
  };
}

