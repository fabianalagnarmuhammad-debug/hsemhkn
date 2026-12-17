import type {
  AparMonthKey,
  AparSpareEntry,
  AparUnit,
  ApdInventoryItem,
  ApdUsageRecord,
  DomesticWasteEntry,
  EvacuationEquipmentItem,
  EyeWashUnit,
  FireDrillReport,
  FlowchartBranchId,
  HseRecord,
  HydrantUnit,
  IncidentReport,
  KotakK3Unit,
  KotakP3kUnit,
  ModuleId,
  SumatoUnit,
} from '../types/hse';
import {
  buildAparInspectionCardReport,
  buildAparInventoryReport,
  buildAparRekapReport,
  buildAparSpareInventoryReport,
  buildApdInventoryReport,
  buildApdUsageReport,
  buildB3InventoryReport,
  buildB3SpillReport,
  buildCleanWaterRoReport,
  buildConstructionDrillArchiveReport,
  buildContractorAuditArchiveReport,
  buildDisasterDrillArchiveReport,
  buildDomesticWasteLogbookReport,
  buildEnvReportSimpelSummaryReport,
  buildEnvReportSklSummaryReport,
  buildEvacuationInventoryReport,
  buildEyeWashInspectionCardReport,
  buildEyeWashInventoryReport,
  buildFacilityTourDetailReport,
  buildFacilityTourRekapReport,
  buildFireChecklistReport,
  buildFireDrillReportsExport,
  buildFireTrainingReport,
  buildFirstAidKitReport,
  buildHvaMatrixReport,
  buildHydrantInspectionCardReport,
  buildHydrantInventoryReport,
  buildHydrantRekapReport,
  buildIncidentsReport,
  buildInfectionRiskAreaReport,
  buildInventoryChecklistArchiveReport,
  buildInventoryMonitoringReport,
  buildInvestigationDocumentReport,
  buildKdmChecklistReport,
  buildKdmMonitoringReport,
  buildKotakK3InspectionCardReport,
  buildKotakK3InventoryReport,
  buildKotakK3RekapReport,
  buildKotakP3kInspectionCardReport,
  buildKotakP3kInventoryReport,
  buildLimbahB3ChecklistReport,
  buildLimbahB3MonitoringReport,
  buildPcraEvaluationArchiveReport,
  buildPcraFollowUpArchiveReport,
  buildPcraRiskAssessmentArchiveReport,
  buildPestComplaintReport,
  buildPestFindingReport,
  buildPestMonitoringTrendReport,
  buildPestRcaArchiveReport,
  buildRecordsReport,
  buildRiskAreaMappingReport,
  buildSafetyChecklistRekapReport,
  buildSingleLimbahB3ChecklistReport,
  buildSinglePestRcaReport,
  buildSingleWaterLabReport,
  buildSingleWorkAccidentReport,
  buildSingleWorkPermitReport,
  buildSpillKitInventoryReport,
  buildStaffInfectionExposureReport,
  buildStaffMcuReport,
  buildSumatoInventoryReport,
  buildSumatoRekapReport,
  buildTenantAuditDetailReport,
  buildTenantAuditRekapReport,
  buildViolenceRiskAreaReport,
  buildWastewaterDebitReport,
  buildWaterLabMeasurementArchiveReport,
  buildWaterMonitoringBalanceReport,
  buildWorkAccidentStats2026Report,
  buildWorkAccidentVictimListReport,
  buildWorkEnvErgonomicsReport,
  buildWorkEnvPlanReport,
  buildWorkEnvRealizationReport,
  buildWorkPermitRekapReport,
  type PrintableReportData,
} from './exportHelpers';
import { APAR_MONTHS } from '../data/aparSeed';

export interface PortalDatasetSnapshot {
  records: HseRecord[];
  incidents: IncidentReport[];
  aparUnits: AparUnit[];
  aparSpareUnits: AparSpareEntry[];
  hydrantUnits: HydrantUnit[];
  sumatoUnits: SumatoUnit[];
  kotakK3Units: KotakK3Unit[];
  kotakP3kUnits: KotakP3kUnit[];
  eyeWashUnits: EyeWashUnit[];
  fireDrillReports: FireDrillReport[];
  evacuationEquipment: EvacuationEquipmentItem[];
  apdInventory: ApdInventoryItem[];
  apdUsages: ApdUsageRecord[];
  domesticWaste: DomesticWasteEntry[];
}

export type PortalDocumentGroup =
  | 'INVENTARIS'
  | 'K3_INSIDEN'
  | 'LINGKUNGAN'
  | 'TATA_KELOLA'
  | 'DOKUMEN_INDIVIDU';

export interface PortalGeneratedDocument {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  sourceKind: 'portal_data';
  portalGroup: PortalDocumentGroup;
  branch: FlowchartBranchId;
  moduleId: ModuleId;
  moduleLabel: string;
  subCategory: string;
  dataCountLabel: string;
  parentId: string;
  parentCode: string;
  parentTitle: string;
  location: string;
  pic: string;
  folderId: string | null;
  reportBuilder: () => PrintableReportData;
}

function latestIso(dates: (string | undefined)[]): string {
  let maxMs = 0;
  let winner = new Date().toISOString();
  for (const d of dates) {
    if (!d) continue;
    const ms = Date.parse(d);
    if (!Number.isNaN(ms) && ms > maxMs) {
      maxMs = ms;
      winner = d;
    }
  }
  return winner;
}

function getLatestEyeWashMonth(unit: EyeWashUnit): AparMonthKey {
  for (let i = APAR_MONTHS.length - 1; i >= 0; i -= 1) {
    const key = APAR_MONTHS[i];
    if (unit.inspections?.[key]) return key;
  }
  const monthIdx = Math.min(11, Math.max(0, new Date().getMonth()));
  return APAR_MONTHS[monthIdx] || 'JAN';
}

/**
 * Generates live official documents for every exportable report, inventory, checklist card,
 * and individual record across the entire HSE Portal so users can search, preview, print PDF,
 * or export Word/Excel directly from Perpustakaan Dokumen.
 */
export function buildPortalDataDocuments(
  snapshot: PortalDatasetSnapshot,
  preparedBy: string,
  archiveFolderAssignments: Record<string, string | null> = {}
): PortalGeneratedDocument[] {
  const {
    records,
    incidents,
    aparUnits,
    aparSpareUnits,
    hydrantUnits,
    sumatoUnits,
    kotakK3Units,
    kotakP3kUnits,
    eyeWashUnits,
    fireDrillReports,
    evacuationEquipment,
    apdInventory,
    apdUsages,
    domesticWaste,
  } = snapshot;

  const byMod = (modId: ModuleId) => records.filter((r) => r.moduleId === modId);
  const b3InventoryRecs = byMod('ling_inventaris');
  const safetyRecs = byMod('k3_keselamatan_kerja');
  const healthRecs = byMod('k3_kesehatan_kerja');
  const fireRecs = byMod('k3_proteksi_kebakaran');
  const disasterRecs = byMod('k3_kedaruratan_bencana');
  const pcraRecs = byMod('k3_konstruksi_renovasi');
  const p2k3Recs = byMod('k3_laporan_p2k3');
  const slaRecs = byMod('ling_sla');
  const kdmRecs = byMod('ling_kdm');
  const pestRecs = byMod('ling_pest_control');
  const waterRecs = byMod('ling_air_limbah');
  const workEnvRecs = byMod('ling_pengukuran_kerja');
  const limbahB3Recs = byMod('ling_limbah_b3');
  const envReportRecs = byMod('ling_laporan_lingkungan');
  const sustainRecs = byMod('sustainability_report');
  const trainingRecs = byMod('pelatihan');

  const workPermitRecs = safetyRecs.filter((r) => /izin kerja|work permit/i.test(`${r.subCategory} ${r.title}`));
  const facilityTourRecs = safetyRecs.filter((r) => Boolean(r.facilityTourData) || /facility tour/i.test(`${r.subCategory} ${r.title}`));
  const tenantAuditRecs = safetyRecs.filter((r) => Boolean(r.tenantAuditData) || /tenant/i.test(`${r.subCategory} ${r.title}`));
  const riskMappingRecs = safetyRecs.filter((r) => /risiko|risk|mapping/i.test(`${r.subCategory} ${r.title}`));
  const p3kSafetyRecs = safetyRecs.filter((r) => /p3k|first aid/i.test(`${r.subCategory} ${r.title}`));
  const mcuRecs = healthRecs.filter((r) => /mcu|medical check/i.test(`${r.subCategory} ${r.title}`));
  const infectionRecs = healthRecs.filter((r) => /infeksi|paparan/i.test(`${r.subCategory} ${r.title}`));
  const violenceRecs = healthRecs.filter((r) => /kekerasan|violence/i.test(`${r.subCategory} ${r.title}`));
  const spillKitRecs = b3InventoryRecs.filter((r) => /spill kit|kit penanganan tumpahan/i.test(`${r.subCategory} ${r.title} ${r.inventoryData?.category || ''}`));
  const bahanB3Recs = b3InventoryRecs.filter((r) => !spillKitRecs.includes(r));
  const pestRcaRecs = pestRecs.filter((r) => r.pestData?.kind === 'pest_rca' || /rca|root cause/i.test(`${r.subCategory} ${r.title}`));
  const waterLabRecs = waterRecs.filter((r) => Boolean(r.waterData?.labParameters?.length) || /lab|pengukuran/i.test(`${r.subCategory} ${r.title}`));
  const limbahB3ChecklistRecs = limbahB3Recs.filter((r) => Boolean(r.checklist?.length) || /ceklis|inspeksi/i.test(`${r.subCategory} ${r.title}`));

  const kotakK3TotalItems = kotakK3Units.reduce(
    (sum, u) => sum + u.items.reduce((acc, it) => acc + it.jumlah, 0),
    0
  );
  const apdTotalStock = apdInventory.reduce((sum, it) => sum + (it.jumlah || 0), 0);
  const aparSpareTotal = aparSpareUnits.reduce((sum, u) => sum + (u.jumlah || 0), 0);
  const todayIso = new Date().toISOString().slice(0, 10);

  const makeDoc = (
    cfg: Omit<PortalGeneratedDocument, 'sourceKind' | 'mimeType' | 'sizeBytes' | 'folderId' | 'parentId'> & {
      parentId?: string;
    }
  ): PortalGeneratedDocument => ({
    ...cfg,
    sourceKind: 'portal_data',
    mimeType: 'application/vnd.mhkn-portal-document',
    sizeBytes: 0,
    parentId: cfg.parentId ?? cfg.id,
    folderId: archiveFolderAssignments[cfg.id] ?? null,
  });

  const docs: PortalGeneratedDocument[] = [
    // =========================================================================
    // 1. INVENTARIS & ASET (18 Official Inventory & Rekap Documents)
    // =========================================================================
    makeDoc({
      id: 'portal-doc-inv-apar',
      fileName: 'Inventaris-APAR-MHKN.pdf',
      uploadedAt: latestIso(aparUnits.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Inventaris APAR',
      dataCountLabel: `${aparUnits.length} unit APAR`,
      parentCode: 'INV-APAR-2026',
      parentTitle: 'Dokumen Inventaris APAR Seluruh Gedung',
      location: 'Seluruh Lantai MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildAparInventoryReport(aparUnits, { floorLabel: 'Semua Lantai', preparedBy }),
    }),
    makeDoc({
      id: 'portal-doc-rekap-apar',
      fileName: 'Rekap-Daftar Periksa-APAR-Tahunan.pdf',
      uploadedAt: latestIso(aparUnits.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Rekap Inspeksi APAR',
      dataCountLabel: `${aparUnits.length} unit · 12 bulan`,
      parentCode: 'RKP-APAR-2026',
      parentTitle: 'Rekapitulasi Daftar Periksa Inspeksi APAR Tahunan',
      location: 'Seluruh Lantai MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildAparRekapReport(aparUnits, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-inv-apar-cadangan',
      fileName: 'Inventaris-APAR-Cadangan-MHKN.pdf',
      uploadedAt: latestIso(aparSpareUnits.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Inventaris APAR Cadangan',
      dataCountLabel: `${aparSpareTotal} tabung cadangan`,
      parentCode: 'INV-APARC-2026',
      parentTitle: 'Dokumen Inventaris Stok APAR Cadangan',
      location: 'Ruang Penyimpanan HSE',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildAparSpareInventoryReport(aparSpareUnits, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-inv-hidran',
      fileName: 'Inventaris-Hidran-MHKN.pdf',
      uploadedAt: latestIso(hydrantUnits.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Inventaris Hidran',
      dataCountLabel: `${hydrantUnits.length} titik Hidran`,
      parentCode: 'INV-HYD-2026',
      parentTitle: 'Dokumen Inventaris Hidran Gedung & Halaman',
      location: 'Seluruh Lantai & Area Luar',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildHydrantInventoryReport(hydrantUnits, { floorLabel: 'Semua Lantai', preparedBy }),
    }),
    makeDoc({
      id: 'portal-doc-rekap-hidran',
      fileName: 'Rekap-Daftar Periksa-Hidran-Tahunan.pdf',
      uploadedAt: latestIso(hydrantUnits.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Rekap Inspeksi Hidran',
      dataCountLabel: `${hydrantUnits.length} titik · 12 bulan`,
      parentCode: 'RKP-HYD-2026',
      parentTitle: 'Rekapitulasi Daftar Periksa Inspeksi Hidran Tahunan',
      location: 'Seluruh Lantai & Area Luar',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildHydrantRekapReport(hydrantUnits, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-inv-sumato',
      fileName: 'Inventaris-APAR-Sumato-MHKN.pdf',
      uploadedAt: latestIso(sumatoUnits.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Inventaris Sumato',
      dataCountLabel: `${sumatoUnits.length} unit Sumato`,
      parentCode: 'INV-SMT-2026',
      parentTitle: 'Dokumen Inventaris APAR Otomatis Sumato',
      location: 'Panel Listrik & Ruang Mesin',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildSumatoInventoryReport(sumatoUnits, { floorLabel: 'Semua Lantai', preparedBy }),
    }),
    makeDoc({
      id: 'portal-doc-rekap-sumato',
      fileName: 'Rekap-APAR-Sumato-Per-Lantai.pdf',
      uploadedAt: latestIso(sumatoUnits.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Rekap Sumato',
      dataCountLabel: `${sumatoUnits.length} unit · per lantai`,
      parentCode: 'RKP-SMT-2026',
      parentTitle: 'Rekapitulasi Distribusi APAR Sumato per Lantai',
      location: 'Basement & Lantai 10',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildSumatoRekapReport(sumatoUnits, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-inv-kotak-k3',
      fileName: 'Inventaris-Kotak-K3-MHKN.pdf',
      uploadedAt: latestIso(kotakK3Units.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Inventaris Kotak K3',
      dataCountLabel: `${kotakK3Units.length} kotak · ${kotakK3TotalItems} alat`,
      parentCode: 'INV-KK3-2026',
      parentTitle: 'Dokumen Inventaris & Isi Kotak K3 Seluruh Lantai',
      location: 'Seluruh Lantai MHKN & Binakarsa',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildKotakK3InventoryReport(kotakK3Units, { floorLabel: 'Semua Lantai', preparedBy }),
    }),
    makeDoc({
      id: 'portal-doc-rekap-kotak-k3',
      fileName: 'Rekap-Kondisi-Kotak-K3-MHKN.pdf',
      uploadedAt: latestIso(kotakK3Units.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Rekap Kotak K3',
      dataCountLabel: `${kotakK3Units.length} kotak K3`,
      parentCode: 'RKP-KK3-2026',
      parentTitle: 'Rekapitulasi Kelengkapan & Kondisi Kotak K3',
      location: 'Seluruh Lantai MHKN & Binakarsa',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildKotakK3RekapReport(kotakK3Units, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-inv-kotak-p3k',
      fileName: 'Inventaris-Kotak-P3K-MHKN.pdf',
      uploadedAt: latestIso(kotakP3kUnits.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_keselamatan_kerja',
      moduleLabel: 'Keselamatan Kerja',
      subCategory: 'Inventaris Kotak P3K',
      dataCountLabel: `${kotakP3kUnits.length} kotak P3K Tipe A`,
      parentCode: 'INV-P3K-2026',
      parentTitle: 'Dokumen Inventaris Kotak P3K Tipe A (19 Item Wajib)',
      location: 'Unit Layanan & Penunjang MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildKotakP3kInventoryReport(kotakP3kUnits, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-inv-eyewash',
      fileName: 'Inventaris-Eye-Wash-Body-Washer-MHKN.pdf',
      uploadedAt: latestIso(eyeWashUnits.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_keselamatan_kerja',
      moduleLabel: 'Keselamatan Kerja',
      subCategory: 'Inventaris Pencuci Mata & Pancuran Badan',
      dataCountLabel: `${eyeWashUnits.length} unit aktif`,
      parentCode: 'INV-EWBW-2026',
      parentTitle: 'Dokumen Inventaris Pencuci Mata & Pancuran Badan',
      location: 'Lab, CSSD, Farmasi & Area B3',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildEyeWashInventoryReport(eyeWashUnits, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-inv-evakuasi',
      fileName: 'Inventaris-Peralatan-Evakuasi-MHKN.pdf',
      uploadedAt: latestIso(evacuationEquipment.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Inventaris Evakuasi',
      dataCountLabel: `${evacuationEquipment.length} item (Tandu, Babevac, Lembar Evakuasi Ski)`,
      parentCode: 'INV-EVK-2026',
      parentTitle: 'Dokumen Inventaris Peralatan Evakuasi Darurat',
      location: 'Seluruh Lantai MHKN & Binakarsa',
      pic: 'Unit Head HSE',
      reportBuilder: () =>
        buildEvacuationInventoryReport(evacuationEquipment, {
          category: 'ALL',
          floorLabel: 'Semua Lantai',
          preparedBy,
        }),
    }),
    makeDoc({
      id: 'portal-doc-inv-apd',
      fileName: 'Inventaris-Kotak-Emergency-MHKN.pdf',
      uploadedAt: latestIso(apdInventory.map((u) => u.updatedAt)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Inventaris Kotak Darurat',
      dataCountLabel: `${apdInventory.length} jenis · stok ${apdTotalStock}`,
      parentCode: 'INV-APD-2026',
      parentTitle: 'Dokumen Inventaris Kotak Darurat',
      location: 'Gudang HSE MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildApdInventoryReport(apdInventory, apdUsages, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-usage-apd',
      fileName: 'Log-Penggunaan-APD-MHKN.pdf',
      uploadedAt: latestIso(apdUsages.map((u) => u.tanggalPakai)),
      portalGroup: 'INVENTARIS',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Log Pemakaian APD',
      dataCountLabel: `${apdUsages.length} catatan pemakaian`,
      parentCode: 'LOG-APD-2026',
      parentTitle: 'Rekap Pemakaian & Pengembalian APD',
      location: 'Unit Operasional MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildApdUsageReport(apdUsages, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-inv-b3',
      fileName: 'Inventaris-Bahan-B3-MHKN.pdf',
      uploadedAt: latestIso(bahanB3Recs.map((r) => r.createdAt || r.date)),
      portalGroup: 'INVENTARIS',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_inventaris',
      moduleLabel: 'Inventaris B3 & Kit Penanganan Tumpahan',
      subCategory: 'Inventaris Bahan B3',
      dataCountLabel: `${bahanB3Recs.length} bahan B3`,
      parentCode: 'INV-B3-2026',
      parentTitle: 'Dokumen Inventaris Bahan Berbahaya & Beracun (B3)',
      location: 'Seluruh Unit Pengguna B3',
      pic: 'Lingkungan & HSE',
      reportBuilder: () => buildB3InventoryReport(b3InventoryRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-inv-spillkit',
      fileName: 'Inventaris-Spill-Kit-B3-MHKN.pdf',
      uploadedAt: latestIso(spillKitRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'INVENTARIS',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_inventaris',
      moduleLabel: 'Inventaris B3 & Kit Penanganan Tumpahan',
      subCategory: 'Inventaris Kit Penanganan Tumpahan',
      dataCountLabel: `${spillKitRecs.length} unit Kit Penanganan Tumpahan`,
      parentCode: 'INV-SPK-2026',
      parentTitle: 'Dokumen Inventaris Kit Penanganan Tumpahan Penanganan B3',
      location: 'Unit Layanan & TPS B3',
      pic: 'Lingkungan & HSE',
      reportBuilder: () => buildSpillKitInventoryReport(b3InventoryRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-inv-b3-monitoring',
      fileName: 'Monitoring-Inventaris-B3-SpillKit.pdf',
      uploadedAt: latestIso(b3InventoryRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'INVENTARIS',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_inventaris',
      moduleLabel: 'Inventaris B3 & Kit Penanganan Tumpahan',
      subCategory: 'Monitoring & Status B3',
      dataCountLabel: `${b3InventoryRecs.length} aset B3 & Kit Penanganan Tumpahan`,
      parentCode: 'MON-B3-2026',
      parentTitle: 'Laporan Monitoring Label, MSDS & Kelengkapan Kit Penanganan Tumpahan',
      location: 'Seluruh Unit Pengguna B3',
      pic: 'Lingkungan & HSE',
      reportBuilder: () => buildInventoryMonitoringReport(b3InventoryRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-inv-b3-daftar periksa',
      fileName: 'Arsip-Daftar Periksa-Inventaris-B3.pdf',
      uploadedAt: latestIso(b3InventoryRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'INVENTARIS',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_inventaris',
      moduleLabel: 'Inventaris B3 & Kit Penanganan Tumpahan',
      subCategory: 'Arsip Daftar Periksa B3',
      dataCountLabel: `${b3InventoryRecs.length} catatan`,
      parentCode: 'CKL-B3-2026',
      parentTitle: 'Arsip Daftar Periksa Inspeksi Penyimpanan B3 & Kit Penanganan Tumpahan',
      location: 'Seluruh Unit Pengguna B3',
      pic: 'Lingkungan & HSE',
      reportBuilder: () => buildInventoryChecklistArchiveReport(b3InventoryRecs, preparedBy),
    }),

    // =========================================================================
    // 2. KESELAMATAN, KESEHATAN KERJA & INSIDEN (22 Official K3 Reports)
    // =========================================================================
    makeDoc({
      id: 'portal-doc-stat-kecelakaan-2026',
      fileName: 'Statistik-Kecelakaan-Kerja-P2K3-2026.pdf',
      uploadedAt: latestIso(incidents.map((i) => i.occurredAt)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_pelaporan_insiden',
      moduleLabel: 'Pelaporan Insiden',
      subCategory: 'Statistik Resmi P2K3',
      dataCountLabel: `${incidents.length} laporan insiden`,
      parentCode: 'STAT-KAK-2026',
      parentTitle: 'Laporan Statistik Kecelakaan Kerja 2026 (Lampiran P2K3)',
      location: 'Mayapada Hospital Kuningan',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildWorkAccidentStats2026Report(incidents, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-daftar-korban-2026',
      fileName: 'Daftar-Korban-Kecelakaan-Kerja-2026.pdf',
      uploadedAt: latestIso(incidents.map((i) => i.occurredAt)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_pelaporan_insiden',
      moduleLabel: 'Pelaporan Insiden',
      subCategory: 'Daftar Korban & Kehilangan Waktu',
      dataCountLabel: `${incidents.length} kasus tercatat`,
      parentCode: 'KBN-KAK-2026',
      parentTitle: 'Daftar Korban Kecelakaan Kerja & Kehilangan Jam Kerja',
      location: 'Mayapada Hospital Kuningan',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildWorkAccidentVictimListReport(incidents, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-rekap-insiden',
      fileName: 'Rekap-Seluruh-Insiden-K3-MHKN.pdf',
      uploadedAt: latestIso(incidents.map((i) => i.createdAt || i.occurredAt)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_pelaporan_insiden',
      moduleLabel: 'Pelaporan Insiden',
      subCategory: 'Rekap Insiden & Investigasi',
      dataCountLabel: `${incidents.length} insiden K3`,
      parentCode: 'RKP-INS-2026',
      parentTitle: 'Rekapitulasi Pelaporan Insiden, Investigasi PDCA & Verifikasi',
      location: 'Seluruh Unit MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildIncidentsReport(incidents, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-fire-drill',
      fileName: 'Rekap-Laporan-Fire-Drill-MHKN.pdf',
      uploadedAt: latestIso(fireDrillReports.map((f) => f.updatedAt || f.tanggal)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Simulasi & Latihan Penanggulangan Kebakaran',
      dataCountLabel: `${fireDrillReports.length}Laporan Latihan Penanggulangan Kebakaran`,
      parentCode: 'RKP-FD-2026',
      parentTitle: 'Rekapitulasi Laporan Simulasi Kebakaran (Latihan Penanggulangan Kebakaran)',
      location: 'Mayapada Hospital Kuningan',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildFireDrillReportsExport(fireDrillReports, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-fire-daftar periksa',
      fileName: 'Rekap-Daftar Periksa-Proteksi-Kebakaran.pdf',
      uploadedAt: latestIso(fireRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Daftar Periksa Sistem Proteksi',
      dataCountLabel: `${fireRecs.length} catatan proteksi`,
      parentCode: 'CKL-PKB-2026',
      parentTitle: 'Rekapitulasi Daftar Periksa Sistem Proteksi Kebakaran',
      location: 'Seluruh Lantai MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () =>
        buildFireChecklistReport(
          'REKAPITULASI CEKLIS PROTEKSI KEBAKARAN — MHKN',
          'Proteksi Kebakaran',
          fireRecs,
          preparedBy
        ),
    }),
    makeDoc({
      id: 'portal-doc-fire-training',
      fileName: 'Rekap-Pelatihan-Penanggulangan-Kebakaran.pdf',
      uploadedAt: latestIso(fireRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_proteksi_kebakaran',
      moduleLabel: 'Proteksi Kebakaran',
      subCategory: 'Pelatihan Kebakaran',
      dataCountLabel: `${fireRecs.length} catatan kegiatan`,
      parentCode: 'PLT-PKB-2026',
      parentTitle: 'Rekapitulasi Pelatihan Penanggulangan Kebakaran & APAR',
      location: 'Mayapada Hospital Kuningan',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildFireTrainingReport(fireRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-work-permit',
      fileName: 'Rekap-Izin-Kerja-Work-Permit-MHKN.pdf',
      uploadedAt: latestIso(workPermitRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_keselamatan_kerja',
      moduleLabel: 'Keselamatan Kerja',
      subCategory: 'Izin Kerja (Izin Kerja)',
      dataCountLabel: `${workPermitRecs.length} izin kerja`,
      parentCode: 'RKP-WP-2026',
      parentTitle: 'Rekapitulasi Izin Kerja Berisiko (Izin Kerja)',
      location: 'Area Proyek & Utility MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildWorkPermitRekapReport(workPermitRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-safety-daftar periksa',
      fileName: 'Rekap-Daftar Periksa-Keselamatan-Kerja.pdf',
      uploadedAt: latestIso(safetyRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_keselamatan_kerja',
      moduleLabel: 'Keselamatan Kerja',
      subCategory: 'Daftar Periksa K3 Umum',
      dataCountLabel: `${safetyRecs.length} catatan keselamatan`,
      parentCode: 'CKL-K3U-2026',
      parentTitle: 'Rekapitulasi Daftar Periksa Inspeksi Keselamatan Kerja',
      location: 'Seluruh Unit MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () =>
        buildSafetyChecklistRekapReport(
          'REKAPITULASI CEKLIS KESELAMATAN KERJA — MHKN',
          'daftar periksa-keselamatan-kerja',
          safetyRecs,
          preparedBy
        ),
    }),
    makeDoc({
      id: 'portal-doc-facility-tour',
      fileName: 'Rekap-Facility-Tour-HSE-MHKN.pdf',
      uploadedAt: latestIso(facilityTourRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_keselamatan_kerja',
      moduleLabel: 'Keselamatan Kerja',
      subCategory: 'Ronde Fasilitas',
      dataCountLabel: `${facilityTourRecs.length} inspeksi`,
      parentCode: 'RKP-FT-2026',
      parentTitle: 'Rekapitulasi Inspeksi Ronde Fasilitas & Ronde HSE',
      location: 'Seluruh Unit & Ruangan MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildFacilityTourRekapReport(facilityTourRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-tenant-audit',
      fileName: 'Rekap-Audit-Tenant-MHKN.pdf',
      uploadedAt: latestIso(tenantAuditRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_keselamatan_kerja',
      moduleLabel: 'Keselamatan Kerja',
      subCategory: 'Audit Tenant',
      dataCountLabel: `${tenantAuditRecs.length} audit tenant`,
      parentCode: 'RKP-TNT-2026',
      parentTitle: 'Rekapitulasi Audit Kepatuhan HSE Tenant Rumah Sakit',
      location: 'Area Komersial & Tenant MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildTenantAuditRekapReport(tenantAuditRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-risk-mapping',
      fileName: 'Pemetaan-Area-Risiko-K3-MHKN.pdf',
      uploadedAt: latestIso(riskMappingRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_keselamatan_kerja',
      moduleLabel: 'Keselamatan Kerja',
      subCategory: 'Pemetaan Area Risiko',
      dataCountLabel: `${riskMappingRecs.length} peta risiko`,
      parentCode: 'MAP-RSK-2026',
      parentTitle: 'Dokumen Pemetaan Area Berisiko K3 (Risiko Area Mapping)',
      location: 'Seluruh Area MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildRiskAreaMappingReport(riskMappingRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-first-aid-rekap',
      fileName: 'Rekap-Inspeksi-Kotak-P3K-Unit.pdf',
      uploadedAt: latestIso(p3kSafetyRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_keselamatan_kerja',
      moduleLabel: 'Keselamatan Kerja',
      subCategory: 'Daftar Periksa P3K',
      dataCountLabel: `${p3kSafetyRecs.length} laporan P3K`,
      parentCode: 'RKP-P3K-2026',
      parentTitle: 'Rekapitulasi Monitoring & Kelengkapan Kotak P3K',
      location: 'Seluruh Unit MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildFirstAidKitReport(p3kSafetyRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-mcu-karyawan',
      fileName: 'Rekap-MCU-Karyawan-MHKN.pdf',
      uploadedAt: latestIso(mcuRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_kesehatan_kerja',
      moduleLabel: 'Kesehatan Kerja',
      subCategory: 'Medical Check-Up (MCU)',
      dataCountLabel: `${mcuRecs.length} data MCU`,
      parentCode: 'RKP-MCU-2026',
      parentTitle: 'Rekapitulasi Medical Check-Up (MCU) Karyawan',
      location: 'Unit Kesehatan Kerja MHKN',
      pic: 'Kesehatan Kerja & HSE',
      reportBuilder: () => buildStaffMcuReport(mcuRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-paparan-infeksi',
      fileName: 'Rekap-Paparan-Infeksi-Petugas-MHKN.pdf',
      uploadedAt: latestIso(infectionRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_kesehatan_kerja',
      moduleLabel: 'Kesehatan Kerja',
      subCategory: 'Surveilans Infeksi',
      dataCountLabel: `${infectionRecs.length} catatan paparan`,
      parentCode: 'RKP-INF-2026',
      parentTitle: 'Rekapitulasi Surveilans Paparan Infeksi Petugas',
      location: 'Unit Klinis MHKN',
      pic: 'Kesehatan Kerja & PPI',
      reportBuilder: () => buildStaffInfectionExposureReport(infectionRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-area-risiko-infeksi',
      fileName: 'Pemetaan-Area-Risiko-Infeksi.pdf',
      uploadedAt: latestIso(healthRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_kesehatan_kerja',
      moduleLabel: 'Kesehatan Kerja',
      subCategory: 'Area Risiko Infeksi',
      dataCountLabel: `${healthRecs.length} catatan kesehatan kerja`,
      parentCode: 'MAP-INF-2026',
      parentTitle: 'Dokumen Pemetaan Area Risiko Infeksi Rumah Sakit',
      location: 'Unit Klinis & Isolasi MHKN',
      pic: 'Kesehatan Kerja & PPI',
      reportBuilder: () => buildInfectionRiskAreaReport(healthRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-area-risiko-kekerasan',
      fileName: 'Pemetaan-Area-Risiko-Kekerasan.pdf',
      uploadedAt: latestIso(violenceRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_kesehatan_kerja',
      moduleLabel: 'Kesehatan Kerja',
      subCategory: 'Area Risiko Kekerasan',
      dataCountLabel: `${violenceRecs.length} catatan penilaian`,
      parentCode: 'MAP-KKR-2026',
      parentTitle: 'Dokumen Pemetaan Area Risiko Kekerasan di Tempat Kerja',
      location: 'IGD, Rawat Inap & Area Publik',
      pic: 'Kesehatan Kerja & HSE',
      reportBuilder: () => buildViolenceRiskAreaReport(healthRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-hva-matrix',
      fileName: 'Matriks-HVA-Kedaruratan-Bencana-MHKN.pdf',
      uploadedAt: latestIso(disasterRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_kedaruratan_bencana',
      moduleLabel: 'Kedaruratan & Bencana',
      subCategory: 'Matriks HVA',
      dataCountLabel: `${disasterRecs.length} kajian HVA`,
      parentCode: 'HVA-BNC-2026',
      parentTitle: 'Dokumen Analisis Kerentanan Bahaya (HVA) Rumah Sakit',
      location: 'Mayapada Hospital Kuningan',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildHvaMatrixReport(disasterRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-simulasi-bencana',
      fileName: 'Arsip-Simulasi-Bencana-MHKN.pdf',
      uploadedAt: latestIso(disasterRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_kedaruratan_bencana',
      moduleLabel: 'Kedaruratan & Bencana',
      subCategory: 'Simulasi Kedaruratan',
      dataCountLabel: `${disasterRecs.length} kegiatan`,
      parentCode: 'SIM-BNC-2026',
      parentTitle: 'Arsip Laporan Simulasi Tanggap Darurat & Bencana',
      location: 'Mayapada Hospital Kuningan',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildDisasterDrillArchiveReport(disasterRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-pcra',
      fileName: 'Arsip-PCRA-Konstruksi-Renovasi-MHKN.pdf',
      uploadedAt: latestIso(pcraRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_konstruksi_renovasi',
      moduleLabel: 'Konstruksi & Renovasi',
      subCategory: 'PCRA Risiko',
      dataCountLabel: `${pcraRecs.length} dokumen PCRA`,
      parentCode: 'PCRA-KNS-2026',
      parentTitle: 'Arsip Penilaian Risiko Prakonstruksi (PCRA)',
      location: 'Area Renovasi MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildPcraRiskAssessmentArchiveReport(pcraRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-pcra-evaluasi',
      fileName: 'Evaluasi-PCRA-Konstruksi-MHKN.pdf',
      uploadedAt: latestIso(pcraRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_konstruksi_renovasi',
      moduleLabel: 'Konstruksi & Renovasi',
      subCategory: 'Evaluasi PCRA',
      dataCountLabel: `${pcraRecs.length} dokumen proyek`,
      parentCode: 'EVL-PCRA-2026',
      parentTitle: 'Arsip Evaluasi Kepatuhan PCRA Konstruksi & Renovasi',
      location: 'Area Renovasi MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildPcraEvaluationArchiveReport(pcraRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-pcra-tindak-lanjut',
      fileName: 'Tindak-Lanjut-PCRA-Konstruksi.pdf',
      uploadedAt: latestIso(pcraRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_konstruksi_renovasi',
      moduleLabel: 'Konstruksi & Renovasi',
      subCategory: 'Tindak Lanjut PCRA',
      dataCountLabel: `${pcraRecs.length} catatan`,
      parentCode: 'TLJ-PCRA-2026',
      parentTitle: 'Arsip Tindak Lanjut Temuan PCRA Konstruksi',
      location: 'Area Renovasi MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildPcraFollowUpArchiveReport(pcraRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-audit-kontraktor',
      fileName: 'Arsip-Audit-Kontraktor-MHKN.pdf',
      uploadedAt: latestIso(pcraRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_konstruksi_renovasi',
      moduleLabel: 'Konstruksi & Renovasi',
      subCategory: 'Audit Kontraktor',
      dataCountLabel: `${pcraRecs.length} data proyek`,
      parentCode: 'AUD-KTR-2026',
      parentTitle: 'Arsip Audit K3 Kontraktor & Vendor Proyek',
      location: 'Area Renovasi MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildContractorAuditArchiveReport(pcraRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-simulasi-konstruksi',
      fileName: 'Arsip-Simulasi-Darurat-Konstruksi.pdf',
      uploadedAt: latestIso(pcraRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'K3_INSIDEN',
      branch: 'K3',
      moduleId: 'k3_konstruksi_renovasi',
      moduleLabel: 'Konstruksi & Renovasi',
      subCategory: 'Simulasi Konstruksi',
      dataCountLabel: `${pcraRecs.length} catatan`,
      parentCode: 'SIM-KNS-2026',
      parentTitle: 'Arsip Simulasi Kedaruratan Area Konstruksi',
      location: 'Area Renovasi MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () => buildConstructionDrillArchiveReport(pcraRecs, preparedBy),
    }),

    // =========================================================================
    // 3. LINGKUNGAN & LIMBAH (18 Official Environmental Reports)
    // =========================================================================
    makeDoc({
      id: 'portal-doc-sampah-domestik',
      fileName: 'Buku Catatan-Sampah-Domestik-MHKN.pdf',
      uploadedAt: latestIso(domesticWaste.map((d) => d.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_sampah_domestik',
      moduleLabel: 'Sampah Domestik',
      subCategory: 'Buku Catatan Harian TPS',
      dataCountLabel: `${domesticWaste.length} entri timbangan`,
      parentCode: 'LOG-SMP-2026',
      parentTitle: 'Buku Catatan Pengelolaan Sampah Domestik & Efisiensi TPS',
      location: 'TPS Sampah Domestik MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () =>
        buildDomesticWasteLogbookReport(domesticWaste, {
          periodLabel: 'Periode Tahun 2026',
          penanggungJawabTps: 'Penanggung Jawab TPS MHKN',
          preparedBy,
        }),
    }),
    makeDoc({
      id: 'portal-doc-pest-control',
      fileName: 'Rekap-Pemantauan-Pest-Control-MHKN.pdf',
      uploadedAt: latestIso(pestRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_pest_control',
      moduleLabel: 'Pengendalian Hama',
      subCategory: 'Monitoring & Tren',
      dataCountLabel: `${pestRecs.length} catatan pengendalian hama`,
      parentCode: 'RKP-PST-2026',
      parentTitle: 'Laporan Tren Pemantauan Pengendalian Hama & Komplain Unit',
      location: 'Seluruh Area MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildPestMonitoringTrendReport(pestRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-pest-komplain',
      fileName: 'Log-Komplain-Pest-Control-MHKN.pdf',
      uploadedAt: latestIso(pestRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_pest_control',
      moduleLabel: 'Pengendalian Hama',
      subCategory: 'Komplain Unit',
      dataCountLabel: `${pestRecs.length} laporan`,
      parentCode: 'KMP-PST-2026',
      parentTitle: 'Rekap Komplain Harian Pengendalian Hama per Unit',
      location: 'Seluruh Unit MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildPestComplaintReport(pestRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-pest-temuan',
      fileName: 'Rekap-Temuan-Hama-Pest-Control.pdf',
      uploadedAt: latestIso(pestRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_pest_control',
      moduleLabel: 'Pengendalian Hama',
      subCategory: 'Temuan Lapangan',
      dataCountLabel: `${pestRecs.length} catatan`,
      parentCode: 'TMN-PST-2026',
      parentTitle: 'Rekapitulasi Temuan Inspeksi Pengendalian Hama',
      location: 'Seluruh Area MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildPestFindingReport(pestRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-pest-rca',
      fileName: 'Arsip-RCA-Pest-Control-MHKN.pdf',
      uploadedAt: latestIso(pestRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_pest_control',
      moduleLabel: 'Pengendalian Hama',
      subCategory: 'Investigasi RCA Hama',
      dataCountLabel: `${pestRcaRecs.length} analisis RCA`,
      parentCode: 'RCA-PST-2026',
      parentTitle: 'Arsip Root Cause Analysis (RCA) Pengendalian Hama',
      location: 'Seluruh Area MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildPestRcaArchiveReport(pestRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-air-limbah',
      fileName: 'Laporan-Debit-Air-Limbah-IPAL-MHKN.pdf',
      uploadedAt: latestIso(waterRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_air_limbah',
      moduleLabel: 'Air Limbah & Air Bersih',
      subCategory: 'Debit IPAL',
      dataCountLabel: `${waterRecs.length} data air & IPAL`,
      parentCode: 'LOG-IPAL-2026',
      parentTitle: 'Laporan Pemantauan Debit Air Limbah (IPAL)',
      location: 'Instalasi Pengolahan Air Limbah',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildWastewaterDebitReport(waterRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-air-bersih-ro',
      fileName: 'Laporan-Air-Bersih-RO-MHKN.pdf',
      uploadedAt: latestIso(waterRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_air_limbah',
      moduleLabel: 'Air Limbah & Air Bersih',
      subCategory: 'Air Bersih & RO',
      dataCountLabel: `${waterRecs.length} catatan monitoring`,
      parentCode: 'LOG-ABRO-2026',
      parentTitle: 'Laporan Monitoring Air Bersih & Reverse Osmosis (RO)',
      location: 'HD, CSSD & Utility Air Bersih',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildCleanWaterRoReport(waterRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-neraca-air',
      fileName: 'Neraca-Pemantauan-Air-MHKN.pdf',
      uploadedAt: latestIso(waterRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_air_limbah',
      moduleLabel: 'Air Limbah & Air Bersih',
      subCategory: 'Neraca Pemantauan Air',
      dataCountLabel: `${waterRecs.length} catatan`,
      parentCode: 'NRC-AIR-2026',
      parentTitle: 'Laporan Neraca Terpadu Pemantauan IPAL, Air Bersih & RO',
      location: 'Seluruh Instalasi Air MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildWaterMonitoringBalanceReport(waterRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-lab-air',
      fileName: 'Arsip-Uji-Lab-Air-MHKN.pdf',
      uploadedAt: latestIso(waterRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_air_limbah',
      moduleLabel: 'Air Limbah & Air Bersih',
      subCategory: 'Hasil Uji Laboratorium',
      dataCountLabel: `${waterLabRecs.length} uji lab air`,
      parentCode: 'LAB-AIR-2026',
      parentTitle: 'Arsip Pengukuran Laboratorium Kualitas Air',
      location: 'IPAL, Air Bersih & RO',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildWaterLabMeasurementArchiveReport(waterRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-rencana-lingk',
      fileName: 'Rencana-Pengukuran-Lingkungan-Kerja.pdf',
      uploadedAt: latestIso(workEnvRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_pengukuran_kerja',
      moduleLabel: 'Pengukuran Lingk. Kerja',
      subCategory: 'Jadwal Rencana',
      dataCountLabel: `${workEnvRecs.length} jadwal pengukuran`,
      parentCode: 'RCN-LKR-2026',
      parentTitle: 'Jadwal Rencana Pengukuran Lingkungan Kerja',
      location: 'Seluruh Area Kerja MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildWorkEnvPlanReport(workEnvRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-pengukuran-lingk',
      fileName: 'Realisasi-Pengukuran-Lingkungan-Kerja-MHKN.pdf',
      uploadedAt: latestIso(workEnvRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_pengukuran_kerja',
      moduleLabel: 'Pengukuran Lingk. Kerja',
      subCategory: 'Realisasi Pengukuran',
      dataCountLabel: `${workEnvRecs.length} jadwal & realisasi`,
      parentCode: 'UKL-LKR-2026',
      parentTitle: 'Laporan Realisasi Pengukuran Lingkungan Kerja',
      location: 'Seluruh Area Kerja MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildWorkEnvRealizationReport(workEnvRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-ergonomi-lingk',
      fileName: 'Evaluasi-Ergonomi-Lingkungan-Kerja-MHKN.pdf',
      uploadedAt: latestIso(
        workEnvRecs
          .filter((r) => r.workEnvData?.kind === 'work_env_ergonomics')
          .map((r) => r.createdAt || r.date)
      ),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_pengukuran_kerja',
      moduleLabel: 'Pengukuran Lingk. Kerja',
      subCategory: 'Evaluasi Ergonomi',
      dataCountLabel: `${workEnvRecs.filter((r) => r.workEnvData?.kind === 'work_env_ergonomics').length} penilaian ergonomi`,
      parentCode: 'ERG-LKR-2026',
      parentTitle: 'Rekapitulasi Pengukuran & Evaluasi Ergonomi Kerja (REBA/RULA/ROSA/NIOSH)',
      location: 'Seluruh Unit Kerja MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildWorkEnvErgonomicsReport(workEnvRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-limbah-b3',
      fileName: 'Monitoring-Limbah-B3-MHKN.pdf',
      uploadedAt: latestIso(limbahB3Recs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_limbah_b3',
      moduleLabel: 'Limbah B3',
      subCategory: 'Neraca & Pengangkutan B3',
      dataCountLabel: `${limbahB3Recs.length} data limbah B3`,
      parentCode: 'MON-LB3-2026',
      parentTitle: 'Laporan Monitoring Limbah B3 & Masa Simpan TPS',
      location: 'TPS Limbah B3 MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildLimbahB3MonitoringReport(limbahB3Recs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-daftar periksa-limbah-b3',
      fileName: 'Rekap-Daftar Periksa-TPS-Limbah-B3-MHKN.pdf',
      uploadedAt: latestIso(limbahB3Recs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_limbah_b3',
      moduleLabel: 'Limbah B3',
      subCategory: 'Daftar Periksa TPS Limbah B3',
      dataCountLabel: `${limbahB3ChecklistRecs.length} daftar periksa TPS`,
      parentCode: 'CKL-LB3-2026',
      parentTitle: 'Rekapitulasi Daftar Periksa Inspeksi TPS Limbah B3',
      location: 'TPS Limbah B3 MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildLimbahB3ChecklistReport(limbahB3Recs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-skl',
      fileName: 'Rekap-Pelaporan-SKL-Lingkungan-MHKN.pdf',
      uploadedAt: latestIso(envReportRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_laporan_lingkungan',
      moduleLabel: 'Laporan Lingkungan',
      subCategory: 'Pelaporan SKL',
      dataCountLabel: `${envReportRecs.length} laporan lingkungan`,
      parentCode: 'LAP-SKL-2026',
      parentTitle: 'Rekapitulasi Bukti Pelaporan Lingkungan (SKL)',
      location: 'DLH Provinsi DKI Jakarta',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildEnvReportSklSummaryReport(envReportRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-simpel-klhk',
      fileName: 'Rekap-Pelaporan-SIMPEL-KLHK-MHKN.pdf',
      uploadedAt: latestIso(envReportRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_laporan_lingkungan',
      moduleLabel: 'Laporan Lingkungan',
      subCategory: 'SIMPEL KLHK',
      dataCountLabel: `${envReportRecs.length} laporan lingkungan`,
      parentCode: 'LAP-SMPL-2026',
      parentTitle: 'Rekapitulasi Bukti Pelaporan SIMPEL KLHK',
      location: 'KLHK Republik Indonesia',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildEnvReportSimpelSummaryReport(envReportRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-kdm',
      fileName: 'Monitoring-KDM-Kesehatan-Lingkungan-MHKN.pdf',
      uploadedAt: latestIso(kdmRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_kdm',
      moduleLabel: 'KDM / Sanitasi',
      subCategory: 'Monitoring KDM',
      dataCountLabel: `${kdmRecs.length} catatan KDM`,
      parentCode: 'MON-KDM-2026',
      parentTitle: 'Rekapitulasi Pemantauan KDM & Sanitasi Ruangan',
      location: 'Seluruh Area MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildKdmMonitoringReport(kdmRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-kdm-daftar periksa',
      fileName: 'Rekap-Daftar Periksa-KDM-Sanitasi-MHKN.pdf',
      uploadedAt: latestIso(kdmRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_kdm',
      moduleLabel: 'KDM / Sanitasi',
      subCategory: 'Daftar Periksa Sanitasi KDM',
      dataCountLabel: `${kdmRecs.length} catatan`,
      parentCode: 'CKL-KDM-2026',
      parentTitle: 'Rekapitulasi Daftar Periksa Inspeksi KDM & Sanitasi',
      location: 'Seluruh Area MHKN',
      pic: 'Unit Lingkungan',
      reportBuilder: () => buildKdmChecklistReport(kdmRecs, preparedBy),
    }),
    makeDoc({
      id: 'portal-doc-sla-lingkungan',
      fileName: 'Rekap-SLA-Kesehatan-Lingkungan.pdf',
      uploadedAt: latestIso(slaRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'LINGKUNGAN',
      branch: 'LINGKUNGAN',
      moduleId: 'ling_sla',
      moduleLabel: 'SLA Lingkungan',
      subCategory: 'Layanan Tingkat Agreement',
      dataCountLabel: `${slaRecs.length} catatan SLA`,
      parentCode: 'SLA-LNG-2026',
      parentTitle: 'Rekapitulasi Kinerja SLA & Vendor Lingkungan',
      location: 'Mayapada Hospital Kuningan',
      pic: 'Unit Lingkungan',
      reportBuilder: () =>
        buildRecordsReport(
          'Rekapitulasi SLA Lingkungan — Mayapada Hospital Kuningan',
          'Monitoring pemenuhan Layanan Tingkat Agreement vendor & layanan lingkungan',
          slaRecs,
          preparedBy,
          `rekap-sla-lingkungan-${todayIso}`
        ),
    }),

    // =========================================================================
    // 4. TATA KELOLA, KOMITE K3 & MASTER (5 Executive Reports)
    // =========================================================================
    makeDoc({
      id: 'portal-doc-komite-k3',
      fileName: 'Rekap-Laporan-Komite-K3-P2K3-MHKN.pdf',
      uploadedAt: latestIso(p2k3Recs.map((r) => r.createdAt || r.date)),
      portalGroup: 'TATA_KELOLA',
      branch: 'K3',
      moduleId: 'k3_laporan_p2k3',
      moduleLabel: 'Laporan Komite K3',
      subCategory: 'Pelaporan P2K3',
      dataCountLabel: `${p2k3Recs.length} laporan P2K3`,
      parentCode: 'RKP-P2K3-2026',
      parentTitle: 'Rekapitulasi Laporan Triwulanan Komite K3 (P2K3)',
      location: 'Disnaker / Komite K3 MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () =>
        buildRecordsReport(
          'Rekapitulasi Laporan Komite K3 (P2K3) — Mayapada Hospital Kuningan',
          'Arsip pelaporan triwulanan Komite K3 / P2K3 ke Disnaker',
          p2k3Recs,
          preparedBy,
          `rekap-komite-k3-p2k3-${todayIso}`
        ),
    }),
    makeDoc({
      id: 'portal-doc-sustainability',
      fileName: 'Kompilasi-Sustainability-Report-MHKN.pdf',
      uploadedAt: latestIso(sustainRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'TATA_KELOLA',
      branch: 'TATA_KELOLA',
      moduleId: 'sustainability_report',
      moduleLabel: 'Laporan Keberlanjutan',
      subCategory: 'Laporan Keberlanjutan',
      dataCountLabel: `${sustainRecs.length} laporan ESG`,
      parentCode: 'SR-ESG-2026',
      parentTitle: 'Kompilasi Laporan Keberlanjutan & Kinerja ESG MHKN',
      location: 'Manajemen & Unit HSE MHKN',
      pic: 'Unit Head HSE',
      reportBuilder: () =>
        buildRecordsReport(
          'Kompilasi Laporan Keberlanjutan — Mayapada Hospital Kuningan',
          'Rekap data pelaporan keberlanjutan dan indikator ESG rumah sakit',
          sustainRecs,
          preparedBy,
          `sustainability-report-mhkn-${todayIso}`
        ),
    }),
    makeDoc({
      id: 'portal-doc-pelatihan',
      fileName: 'Rekap-Pelatihan-HSE-MHKN.pdf',
      uploadedAt: latestIso(trainingRecs.map((r) => r.createdAt || r.date)),
      portalGroup: 'TATA_KELOLA',
      branch: 'TATA_KELOLA',
      moduleId: 'pelatihan',
      moduleLabel: 'Pelatihan HSE',
      subCategory: 'Kompetensi & Diklat',
      dataCountLabel: `${trainingRecs.length} catatan pelatihan`,
      parentCode: 'PLT-HSE-2026',
      parentTitle: 'Rekapitulasi Pelatihan, Sertifikasi & Sosialisasi HSE',
      location: 'Mayapada Hospital Kuningan',
      pic: 'Unit Head HSE',
      reportBuilder: () =>
        buildRecordsReport(
          'Rekapitulasi Pelatihan & Sosialisasi HSE — Mayapada Hospital Kuningan',
          'Daftar realisasi pelatihan keselamatan, kesehatan kerja, dan lingkungan',
          trainingRecs,
          preparedBy,
          `rekap-pelatihan-hse-${todayIso}`
        ),
    }),
    makeDoc({
      id: 'portal-doc-master-eksekutif',
      fileName: 'Laporan-Eksekutif-Master-HSE-MHKN.pdf',
      uploadedAt: latestIso(records.map((r) => r.createdAt || r.date)),
      portalGroup: 'TATA_KELOLA',
      branch: 'TATA_KELOLA',
      moduleId: 'sustainability_report',
      moduleLabel: 'Master Portal HSE',
      subCategory: 'Rekap Eksekutif Terpadu',
      dataCountLabel: `${records.length} catatan aktif`,
      parentCode: 'MST-HSE-2026',
      parentTitle: 'Laporan Eksekutif Master — Seluruh Data Portal HSE',
      location: 'Mayapada Hospital Kuningan',
      pic: 'Unit Head HSE',
      reportBuilder: () =>
        buildRecordsReport(
          'Laporan Eksekutif HSE Terpadu — Mayapada Hospital Kuningan (MHKN)',
          'Rekap seluruh data Tata Kelola HSE, K3, dan Lingkungan',
          records,
          preparedBy,
          `laporan-eksekutif-hse-mhkn-${todayIso}`
        ),
    }),
  ];

  // =========================================================================
  // 5. KARTU CEKLIS & DOKUMEN INDIVIDU (Every Individual Exportable Document)
  // =========================================================================

  // 5a. Individual Incident Forms (Work Accident / B3 Spill) & PDCA Investigation Reports
  for (const inc of incidents) {
    const isB3 = inc.incidentType === 'tumpahan_b3' || /tumpahan b3|spill/i.test(`${inc.category} ${inc.title}`);
    docs.push(
      makeDoc({
        id: `portal-ind-inc-${inc.id}`,
        parentId: inc.id,
        fileName: `${inc.code}-${isB3 ? 'Laporan-Tumpahan-B3' : 'Formulir-Kecelakaan-Kerja'}.pdf`,
        uploadedAt: inc.occurredAt || inc.createdAt,
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'K3',
        moduleId: 'k3_pelaporan_insiden',
        moduleLabel: 'Pelaporan Insiden',
        subCategory: isB3 ? 'Formulir Tumpahan B3' : 'Formulir Kecelakaan Kerja',
        dataCountLabel: inc.overallStatus,
        parentCode: inc.code,
        parentTitle: `${isB3 ? 'Formulir Tumpahan B3' : 'Formulir Kecelakaan Kerja'}: ${inc.title}`,
        location: inc.location || '-',
        pic: inc.affectedPerson || inc.reporterName || '-',
        reportBuilder: () =>
          isB3
            ? buildB3SpillReport(inc, preparedBy)
            : buildSingleWorkAccidentReport(inc, preparedBy),
      })
    );

    if (inc.investigationReport) {
      docs.push(
        makeDoc({
          id: `portal-ind-inv-${inc.id}`,
          parentId: inc.id,
          fileName: `${inc.investigationReport.reportNumber || inc.code}-Investigasi-PDCA.pdf`,
          uploadedAt: inc.investigationReport.createdAt || inc.createdAt,
          portalGroup: 'DOKUMEN_INDIVIDU',
          branch: 'K3',
          moduleId: 'k3_pelaporan_insiden',
          moduleLabel: 'Pelaporan Insiden',
          subCategory: 'Laporan Investigasi PDCA',
          dataCountLabel: inc.investigationReport.hcVerificationStatus,
          parentCode: inc.investigationReport.reportNumber || inc.code,
          parentTitle: `Laporan Investigasi PDCA: ${inc.title}`,
          location: inc.location || '-',
          pic: inc.investigationReport.createdBy || 'Unit Head HSE',
          reportBuilder: () => buildInvestigationDocumentReport(inc, preparedBy),
        })
      );
    }
  }

  // 5b. Individual Facility Tour, Tenant Audit, Work Permit, Lab Air, Pest RCA, Limbah B3 Checklist Details
  for (const rec of facilityTourRecs) {
    docs.push(
      makeDoc({
        id: `portal-ind-ft-${rec.id}`,
        parentId: rec.id,
        fileName: `${rec.code}-Detail-Facility-Tour.pdf`,
        uploadedAt: rec.createdAt || rec.date,
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'K3',
        moduleId: 'k3_keselamatan_kerja',
        moduleLabel: 'Keselamatan Kerja',
        subCategory: 'Detail Ronde Fasilitas',
        dataCountLabel: rec.status,
        parentCode: rec.code,
        parentTitle: `Detail Ronde Fasilitas: ${rec.title}`,
        location: rec.location || '-',
        pic: rec.pic || '-',
        reportBuilder: () => buildFacilityTourDetailReport(rec, preparedBy),
      })
    );
  }

  for (const rec of tenantAuditRecs) {
    docs.push(
      makeDoc({
        id: `portal-ind-ta-${rec.id}`,
        parentId: rec.id,
        fileName: `${rec.code}-Detail-Audit-Tenant.pdf`,
        uploadedAt: rec.createdAt || rec.date,
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'K3',
        moduleId: 'k3_keselamatan_kerja',
        moduleLabel: 'Keselamatan Kerja',
        subCategory: 'Detail Audit Tenant',
        dataCountLabel: rec.status,
        parentCode: rec.code,
        parentTitle: `Detail Audit Tenant (93 Item): ${rec.title}`,
        location: rec.location || '-',
        pic: rec.pic || '-',
        reportBuilder: () => buildTenantAuditDetailReport(rec, preparedBy),
      })
    );
  }

  for (const rec of workPermitRecs) {
    docs.push(
      makeDoc({
        id: `portal-ind-wp-${rec.id}`,
        parentId: rec.id,
        fileName: `${rec.code}-Detail-Work-Permit.pdf`,
        uploadedAt: rec.createdAt || rec.date,
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'K3',
        moduleId: 'k3_keselamatan_kerja',
        moduleLabel: 'Keselamatan Kerja',
        subCategory: 'Formulir Izin Kerja',
        dataCountLabel: rec.status,
        parentCode: rec.code,
        parentTitle: `Izin Kerja (Izin Kerja): ${rec.title}`,
        location: rec.location || '-',
        pic: rec.pic || '-',
        reportBuilder: () => buildSingleWorkPermitReport(rec, preparedBy),
      })
    );
  }

  for (const rec of waterLabRecs) {
    docs.push(
      makeDoc({
        id: `portal-ind-wlab-${rec.id}`,
        parentId: rec.id,
        fileName: `${rec.code}-Detail-Uji-Lab-Air.pdf`,
        uploadedAt: rec.createdAt || rec.date,
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'LINGKUNGAN',
        moduleId: 'ling_air_limbah',
        moduleLabel: 'Air Limbah & Air Bersih',
        subCategory: 'Detail Hasil Lab Air',
        dataCountLabel: rec.status,
        parentCode: rec.code,
        parentTitle: `Detail Uji Lab Udara: ${rec.title}`,
        location: rec.location || '-',
        pic: rec.pic || 'Unit Lingkungan',
        reportBuilder: () => buildSingleWaterLabReport(rec, preparedBy),
      })
    );
  }

  for (const rec of pestRcaRecs) {
    docs.push(
      makeDoc({
        id: `portal-ind-prca-${rec.id}`,
        parentId: rec.id,
        fileName: `${rec.code}-Detail-RCA-Pest.pdf`,
        uploadedAt: rec.createdAt || rec.date,
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'LINGKUNGAN',
        moduleId: 'ling_pest_control',
        moduleLabel: 'Pengendalian Hama',
        subCategory: 'Detail RCA Pengendalian Hama',
        dataCountLabel: rec.status,
        parentCode: rec.code,
        parentTitle: `Detail RCA Pengendalian Hama: ${rec.title}`,
        location: rec.location || '-',
        pic: rec.pic || 'Unit Lingkungan',
        reportBuilder: () => buildSinglePestRcaReport(rec, preparedBy),
      })
    );
  }

  for (const rec of limbahB3ChecklistRecs) {
    docs.push(
      makeDoc({
        id: `portal-ind-lb3-${rec.id}`,
        parentId: rec.id,
        fileName: `${rec.code}-Detail-Daftar Periksa-TPS-B3.pdf`,
        uploadedAt: rec.createdAt || rec.date,
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'LINGKUNGAN',
        moduleId: 'ling_limbah_b3',
        moduleLabel: 'Limbah B3',
        subCategory: 'Detail Daftar Periksa TPS B3',
        dataCountLabel: rec.status,
        parentCode: rec.code,
        parentTitle: `Detail Daftar Periksa TPS B3: ${rec.title}`,
        location: rec.location || 'TPS Limbah B3',
        pic: rec.pic || 'Unit Lingkungan',
        reportBuilder: () => buildSingleLimbahB3ChecklistReport(rec, preparedBy),
      })
    );
  }

  // 5c. Individual Inspection Cards for Barcode Equipment (Kotak K3, Kotak P3K, Eye Wash, Hydrant, APAR)
  for (const u of kotakK3Units) {
    const inspected = Object.keys(u.inspections || {}).length;
    docs.push(
      makeDoc({
        id: `portal-card-kk3-${u.id}`,
        parentId: u.id,
        fileName: `Kartu-Daftar Periksa-${u.nomor}.pdf`,
        uploadedAt: u.updatedAt || new Date().toISOString(),
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'K3',
        moduleId: 'k3_proteksi_kebakaran',
        moduleLabel: 'Proteksi Kebakaran',
        subCategory: 'Kartu Daftar Periksa Kotak K3',
        dataCountLabel: `${inspected}/12 bulan`,
        parentCode: u.nomor,
        parentTitle: `Kartu Daftar Periksa Kotak K3 — ${u.nomor} (${u.lantai})`,
        location: u.posisi || u.lantai,
        pic: u.pic || 'Unit Head HSE',
        reportBuilder: () => buildKotakK3InspectionCardReport(u, preparedBy),
      })
    );
  }

  for (const u of kotakP3kUnits) {
    const inspected = Object.keys(u.inspections || {}).length;
    docs.push(
      makeDoc({
        id: `portal-card-p3k-${u.id}`,
        parentId: u.id,
        fileName: `Kartu-Daftar Periksa-${u.nomor}.pdf`,
        uploadedAt: u.updatedAt || new Date().toISOString(),
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'K3',
        moduleId: 'k3_keselamatan_kerja',
        moduleLabel: 'Keselamatan Kerja',
        subCategory: 'Kartu Daftar Periksa Kotak P3K',
        dataCountLabel: `${inspected}/12 bulan`,
        parentCode: u.nomor,
        parentTitle: `Kartu Daftar Periksa Kotak P3K — ${u.nomor} (${u.unitRuangan})`,
        location: `${u.lantai} · ${u.lokasi}`,
        pic: u.pic || 'Unit Head HSE',
        reportBuilder: () => buildKotakP3kInspectionCardReport(u, preparedBy),
      })
    );
  }

  for (const u of eyeWashUnits) {
    const monthKey = getLatestEyeWashMonth(u);
    const inspected = Object.keys(u.inspections || {}).length;
    docs.push(
      makeDoc({
        id: `portal-card-ew-${u.id}`,
        parentId: u.id,
        fileName: `Kartu-Daftar Periksa-${u.nomor}-${monthKey}.pdf`,
        uploadedAt: u.updatedAt || new Date().toISOString(),
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'K3',
        moduleId: 'k3_keselamatan_kerja',
        moduleLabel: 'Keselamatan Kerja',
        subCategory: `Kartu Daftar Periksa ${u.equipmentType}`,
        dataCountLabel: `${inspected}/12 bulan · ${monthKey}`,
        parentCode: u.nomor,
        parentTitle: `Kartu Daftar Periksa ${u.equipmentType} — ${u.nomor} (${u.unitArea})`,
        location: `${u.lantai} · ${u.lokasiDetail}`,
        pic: u.pic || 'Unit Head HSE',
        reportBuilder: () => buildEyeWashInspectionCardReport(u, monthKey, preparedBy),
      })
    );
  }

  for (const u of hydrantUnits) {
    const inspected = Object.keys(u.inspections || {}).length;
    docs.push(
      makeDoc({
        id: `portal-card-hyd-${u.id}`,
        parentId: u.id,
        fileName: `Kartu-Daftar Periksa-${u.nomor}.pdf`,
        uploadedAt: u.updatedAt || new Date().toISOString(),
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'K3',
        moduleId: 'k3_proteksi_kebakaran',
        moduleLabel: 'Proteksi Kebakaran',
        subCategory: 'Kartu Daftar Periksa Hidran',
        dataCountLabel: `${inspected}/12 bulan`,
        parentCode: u.nomor,
        parentTitle: `Kartu Daftar Periksa Hidran — ${u.nomor} (${u.lantai})`,
        location: u.lokasi || u.lantai,
        pic: u.pic || 'Unit Head HSE',
        reportBuilder: () => buildHydrantInspectionCardReport(u, preparedBy),
      })
    );
  }

  for (const u of aparUnits) {
    const inspected = Object.keys(u.inspections || {}).length;
    docs.push(
      makeDoc({
        id: `portal-card-apar-${u.id}`,
        parentId: u.id,
        fileName: `Kartu-Daftar Periksa-${u.nomor}.pdf`,
        uploadedAt: u.updatedAt || new Date().toISOString(),
        portalGroup: 'DOKUMEN_INDIVIDU',
        branch: 'K3',
        moduleId: 'k3_proteksi_kebakaran',
        moduleLabel: 'Proteksi Kebakaran',
        subCategory: 'Kartu Daftar Periksa APAR',
        dataCountLabel: `${inspected}/12 bulan · ${u.jenis} ${u.kapasitasKg}kg`,
        parentCode: u.nomor,
        parentTitle: `Kartu Daftar Periksa APAR — ${u.nomor} (${u.lantai})`,
        location: u.posisi || u.lantai,
        pic: u.pic || 'Unit Head HSE',
        reportBuilder: () => buildAparInspectionCardReport(u, preparedBy),
      })
    );
  }

  return docs;
}
