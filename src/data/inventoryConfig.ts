import type {
  HseRecord,
  InventoryCategoryKind,
  InventoryChecklistItem,
  InventoryChecklistMark,
  RiskLevel,
  SpillKitBoxContentItem,
  SpillKitWeekMark,
  SpillKitWeeklyCardData,
  SpillKitWeeklyCardRow,
} from '../types/hse';

import {
  B3_OFFICIAL_KESLING_EXT,
  B3_OFFICIAL_UPDATE_NOTE,
  B3_STOCK_UNITS,
  GHS_PICTOGRAM_META,
  OFFICIAL_B3_UNIT_LIST,
  canonicalizeB3MaterialName,
  createOfficialB3InventorySeed,
} from './b3OfficialSeed';

export {
  B3_OFFICIAL_KESLING_EXT,
  B3_OFFICIAL_UPDATE_NOTE,
  B3_STOCK_UNITS,
  GHS_PICTOGRAM_META,
  OFFICIAL_B3_UNIT_LIST,
  canonicalizeB3MaterialName,
  createOfficialB3InventorySeed,
};

export const INVENTORY_B3_SUBCATEGORY = 'Inventaris B3';
export const INVENTORY_SPILLKIT_SUBCATEGORY = 'Inventaris Spill Kit';
export const INVENTORY_CHECKLIST_B3_SUBCATEGORY = 'Checklist Pemeriksaan B3';
export const INVENTORY_CHECKLIST_SPILLKIT_SUBCATEGORY = 'Checklist Pemeriksaan Spill Kit';

export const B3_HAZARD_CLASSES = [
  'Iritan / Berbahaya (Harmful)',
  'Mudah Menyala (Flammable)',
  'Korosif (Corrosive)',
  'Beracun (Toxic)',
  'Berbahaya bagi Lingkungan',
  'Oksidator (Oxidizing)',
  'Infeksius / Biohazard',
] as const;

export const SPILL_KIT_TYPES = [
  'Spill Kit B3 Kimia',
  'Spill Kit Infeksius / Cairan Tubuh',
  'Spill Kit Sitotoksik / Kemoterapi',
  'Spill Kit Merkuri / Khusus',
] as const;

export const INVENTORY_UNITS_LOCATIONS: string[] = [...OFFICIAL_B3_UNIT_LIST];

export interface InventoryChecklistTemplateItem {
  id: string;
  aspect: InventoryChecklistItem['aspect'];
  item: string;
  criteria: string;
}

export const B3_CHECKLIST_TEMPLATE: InventoryChecklistTemplateItem[] = [
  {
    id: 'chk-b3-01',
    aspect: 'Penyimpanan',
    item: 'Lemari / Area Penyimpanan Khusus B3',
    criteria: 'B3 disimpan di lemari/rak khusus tahan bahan kimia, terkunci, dan terpisah dari makanan/obat.',
  },
  {
    id: 'chk-b3-02',
    aspect: 'Penyimpanan',
    item: 'Kondisi Kemasan & Wadah Primer',
    criteria: 'Wadah/botol/jerigen utuh, tertutup rapat, tidak bocor, tidak menggembung, dan tidak berkarat.',
  },
  {
    id: 'chk-b3-03',
    aspect: 'Penyimpanan',
    item: 'Secondary Containment (Bak Penampung)',
    criteria: 'Tersedia nampan/bak penampung tumpahan (secondary containment) di bawah wadah B3 cair.',
  },
  {
    id: 'chk-b3-04',
    aspect: 'Penyimpanan',
    item: 'Ventilasi, Suhu & Jarak Sumber Panas',
    criteria: 'Ventilasi ruang memadai, suhu sesuai syarat bahan, dan jauh dari sumber api/percikan listrik.',
  },
  {
    id: 'chk-b3-05',
    aspect: 'Label & MSDS',
    item: 'Simbol & Label Bahaya GHS Terpasang',
    criteria: 'Setiap kemasan primer & sekunder memiliki label nama bahan, konsentrasi, dan piktogram GHS jelas.',
  },
  {
    id: 'chk-b3-06',
    aspect: 'Label & MSDS',
    item: 'Ketersediaan MSDS / SDS Bahasa Indonesia',
    criteria: 'Lembar MSDS/SDS terbaru tersedia di binder/QR area kerja dan mudah diakses seluruh staf.',
  },
  {
    id: 'chk-b3-07',
    aspect: 'Kelengkapan',
    item: 'Kesesuaian Daftar Stok & Masa Kadaluarsa',
    criteria: 'Jumlah stok fisik sesuai kartu inventaris dan tidak ada bahan B3 kadaluarsa yang masih dipakai.',
  },
  {
    id: 'chk-b3-08',
    aspect: 'Kelengkapan',
    item: 'Ketersediaan APD Penanganan B3',
    criteria: 'APD sesuai MSDS (sarung tangan nitril/kimia, kacamata safety, masker/respirator, apron) tersedia.',
  },
  {
    id: 'chk-b3-09',
    aspect: 'Kesiapan Darurat',
    item: 'Akses Eye Wash / Emergency Shower & Spill Kit',
    criteria: 'Eye wash/shower darurat berfungsi dan Spill Kit B3 terdekat bebas hambatan.',
  },
  {
    id: 'chk-b3-10',
    aspect: 'Kesiapan Darurat',
    item: 'Pemilahan Sisa & Kemasan Bekas B3',
    criteria: 'Kemasan kosong/sisa bahan B3 dimasukkan ke wadah Limbah B3 berlabel dan dikirim ke TPS B3.',
  },
];

export const SPILL_KIT_CARD_DOC_CODE = 'FRM/MHG/FGA/014-00';

/**
 * Official 18-item inventory inside every Spill Kit B3 & Infeksius box
 * (PERALATAN ISI SPILL KIT B3 DAN INFEKSIUS — MHKN).
 */
export const SPILL_KIT_STANDARD_CONTENTS: ReadonlyArray<{
  no: number;
  id: string;
  name: string;
  standardQty: string;
}> = [
  { no: 1, id: 'spk-box-01', name: 'Box Kontainer', standardQty: '1 Pcs' },
  { no: 2, id: 'spk-box-02', name: 'Plastik Coklat', standardQty: '1 Pcs' },
  { no: 3, id: 'spk-box-03', name: 'Plastik Hitam', standardQty: '1 Pcs' },
  { no: 4, id: 'spk-box-04', name: 'Plastik Kuning', standardQty: '2 Pcs' },
  { no: 5, id: 'spk-box-05', name: 'Absorben / Pasir', standardQty: '1 Pack' },
  { no: 6, id: 'spk-box-06', name: 'Tisu', standardQty: '1 Pack' },
  { no: 7, id: 'spk-box-07', name: 'Set Sapu dan Pengki', standardQty: '1 Set' },
  { no: 8, id: 'spk-box-08', name: 'Kacamata Pelindung', standardQty: '1 Pcs' },
  { no: 9, id: 'spk-box-09', name: 'Masker', standardQty: '1 Pcs' },
  { no: 10, id: 'spk-box-10', name: 'Hair Net', standardQty: '1 Pcs' },
  { no: 11, id: 'spk-box-11', name: 'Apron', standardQty: '1 Pcs' },
  { no: 12, id: 'spk-box-12', name: 'Sarung Tangan Rumah Tangga', standardQty: '1 Pasang' },
  { no: 13, id: 'spk-box-13', name: 'Hands Glove', standardQty: '1 Pasang' },
  { no: 14, id: 'spk-box-14', name: 'Desinfektan', standardQty: '1 Botol' },
  { no: 15, id: 'spk-box-15', name: 'Air Bersih', standardQty: '1 Botol' },
  { no: 16, id: 'spk-box-16', name: 'Cara Pemakaian Spill Kit Infeksius dan B3', standardQty: '2 Pcs' },
  { no: 17, id: 'spk-box-17', name: 'Formulir Pencatatan Kejadian Tumpahan', standardQty: '1 Lembar' },
  { no: 18, id: 'spk-box-18', name: 'Form Ceklist kelengkapan Spill Kit', standardQty: '1 Pcs' },
];

export function createSpillKitBoxContents(missingIds: string[] = []): SpillKitBoxContentItem[] {
  const missingSet = new Set(missingIds);
  return SPILL_KIT_STANDARD_CONTENTS.map((item) => ({
    no: item.no,
    id: item.id,
    name: item.name,
    standardQty: item.standardQty,
    actualQty: missingSet.has(item.id) ? '0 (Kurang)' : item.standardQty,
    available: !missingSet.has(item.id),
  }));
}

/**
 * Official 12-item Weekly Inspection Card template
 * (KARTU PEMERIKSAAN PERALATAN/ISI SPILL KIT B3 — FRM/MHG/FGA/014-00).
 */
export const SPILL_KIT_WEEKLY_CARD_TEMPLATE: ReadonlyArray<{
  no: number;
  id: string;
  itemName: string;
  standardQty: number;
  aspect: InventoryChecklistItem['aspect'];
}> = [
  { no: 1, id: 'chk-spk-01', itemName: 'NURSECAP', standardQty: 1, aspect: 'Kelengkapan' },
  { no: 2, id: 'chk-spk-02', itemName: 'KACAMATA GOOGLE', standardQty: 1, aspect: 'Kelengkapan' },
  { no: 3, id: 'chk-spk-03', itemName: 'MASKER N95', standardQty: 1, aspect: 'Kelengkapan' },
  { no: 4, id: 'chk-spk-04', itemName: 'MASKER RESPIRATOR', standardQty: 1, aspect: 'Kelengkapan' },
  { no: 5, id: 'chk-spk-05', itemName: 'HANDSCOON/LATEX', standardQty: 1, aspect: 'Kelengkapan' },
  { no: 6, id: 'chk-spk-06', itemName: 'APRON', standardQty: 1, aspect: 'Kelengkapan' },
  { no: 7, id: 'chk-spk-07', itemName: 'ABSORBENT', standardQty: 2, aspect: 'Kelengkapan' },
  { no: 8, id: 'chk-spk-08', itemName: 'PLASTIK COKLAT', standardQty: 2, aspect: 'Penyimpanan' },
  { no: 9, id: 'chk-spk-09', itemName: 'PLASTIK KUNING', standardQty: 2, aspect: 'Penyimpanan' },
  { no: 10, id: 'chk-spk-10', itemName: 'DESINFEKTAN/CHLORIN', standardQty: 1, aspect: 'Label & MSDS' },
  { no: 11, id: 'chk-spk-11', itemName: 'SEPATU BOOTS', standardQty: 1, aspect: 'Kelengkapan' },
  { no: 12, id: 'chk-spk-12', itemName: 'WARNING SIGN', standardQty: 1, aspect: 'Kesiapan Darurat' },
];

export const SPILL_KIT_CHECKLIST_TEMPLATE: InventoryChecklistTemplateItem[] =
  SPILL_KIT_WEEKLY_CARD_TEMPLATE.map((t) => ({
    id: t.id,
    aspect: t.aspect,
    item: t.itemName,
    criteria: `Jumlah standar: ${t.standardQty} — Tersedia (ADA) dan layak pakai di dalam kotak Spill Kit B3 (${SPILL_KIT_CARD_DOC_CODE}).`,
  }));

export function createSpillKitWeeklyCardData(params: {
  unitArea: string;
  monthYear?: string;
  defaultWeek1?: SpillKitWeekMark;
  defaultAllWeeks?: SpillKitWeekMark;
  inspectorName?: string;
  inspectionDate?: string;
  recommendation?: string;
}): SpillKitWeeklyCardData {
  const now = new Date();
  const defaultMonthYear =
    params.monthYear ||
    now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const wAll = params.defaultAllWeeks ?? '';
  const w1 = params.defaultWeek1 ?? wAll;
  const rows: SpillKitWeeklyCardRow[] = SPILL_KIT_WEEKLY_CARD_TEMPLATE.map((t) => ({
    no: t.no,
    id: t.id,
    itemName: t.itemName,
    standardQty: t.standardQty,
    week1: w1,
    week2: wAll,
    week3: wAll,
    week4: wAll,
  }));
  return {
    documentCode: SPILL_KIT_CARD_DOC_CODE,
    unitArea: params.unitArea,
    monthYear: defaultMonthYear,
    rows,
    weekDates: {
      week1: w1 ? (params.inspectionDate || now.toISOString().slice(0, 10)) : '',
      week2: wAll ? (params.inspectionDate || '') : '',
      week3: wAll ? (params.inspectionDate || '') : '',
      week4: wAll ? (params.inspectionDate || '') : '',
    },
    weekInspectors: {
      week1: w1 ? (params.inspectorName || '') : '',
      week2: wAll ? (params.inspectorName || '') : '',
      week3: wAll ? (params.inspectorName || '') : '',
      week4: wAll ? (params.inspectorName || '') : '',
    },
    recommendation: params.recommendation || '',
  };
}

export function computeSpillKitWeeklyCardSummary(card: SpillKitWeeklyCardData): {
  ada: number;
  tidak: number;
  totalChecked: number;
  weeksFilled: number;
  missingItems: string[];
  compliancePct: number;
  riskLevel: RiskLevel;
} {
  let ada = 0;
  let tidak = 0;
  const missingSet = new Set<string>();
  const weeksWithData = new Set<number>();

  for (const row of card.rows) {
    const marks: Array<[number, SpillKitWeekMark]> = [
      [1, row.week1],
      [2, row.week2],
      [3, row.week3],
      [4, row.week4],
    ];
    for (const [weekNum, mark] of marks) {
      if (mark === 'ADA') {
        ada += 1;
        weeksWithData.add(weekNum);
      } else if (mark === 'TIDAK') {
        tidak += 1;
        weeksWithData.add(weekNum);
        missingSet.add(`${row.itemName} (M${weekNum})`);
      }
    }
  }

  const totalChecked = ada + tidak;
  const compliancePct = totalChecked > 0 ? Math.round((ada / totalChecked) * 100) : 100;
  const riskLevel: RiskLevel =
    compliancePct < 70
      ? 'Kritis'
      : compliancePct < 85
        ? 'Tinggi'
        : compliancePct < 95
          ? 'Sedang'
          : 'Rendah';

  return {
    ada,
    tidak,
    totalChecked,
    weeksFilled: weeksWithData.size,
    missingItems: Array.from(missingSet),
    compliancePct,
    riskLevel,
  };
}

export function spillKitCardToChecklistItems(
  card: SpillKitWeeklyCardData
): InventoryChecklistItem[] {
  return card.rows.map((row) => {
    const tmpl = SPILL_KIT_WEEKLY_CARD_TEMPLATE.find((t) => t.id === row.id);
    const marks = [row.week1, row.week2, row.week3, row.week4].filter(Boolean);
    const hasTidak = marks.includes('TIDAK');
    const hasAda = marks.includes('ADA');
    const mark: InventoryChecklistMark = hasTidak ? 'TS' : hasAda ? 'S' : 'NA';
    const tidakWeeks = [
      row.week1 === 'TIDAK' ? 'M1' : '',
      row.week2 === 'TIDAK' ? 'M2' : '',
      row.week3 === 'TIDAK' ? 'M3' : '',
      row.week4 === 'TIDAK' ? 'M4' : '',
    ].filter(Boolean);
    return {
      id: row.id,
      aspect: tmpl?.aspect ?? 'Kelengkapan',
      item: `${row.itemName} (Std: ${row.standardQty})`,
      criteria: `Pemeriksaan Mingguan Spill Kit B3 (${card.documentCode}) — Minggu 1 s.d. 4`,
      mark,
      finding: hasTidak ? `TIDAK ADA pada ${tidakWeeks.join(', ')}` : '',
      actionPlan: hasTidak ? 'Segera hubungi Lingkungan untuk pengisian ulang komponen.' : '',
    };
  });
}

export function createInventoryChecklistItems(
  category: InventoryCategoryKind,
  defaultMark: InventoryChecklistMark = 'S'
): InventoryChecklistItem[] {
  const template = category === 'B3' ? B3_CHECKLIST_TEMPLATE : SPILL_KIT_CHECKLIST_TEMPLATE;
  return template.map((t) => ({
    ...t,
    mark: defaultMark,
    finding: '',
    actionPlan: '',
  }));
}

export function computeInventoryChecklistSummary(items: InventoryChecklistItem[]): {
  sesuai: number;
  tidakSesuai: number;
  na: number;
  applicable: number;
  compliancePct: number;
  riskLevel: RiskLevel;
} {
  let sesuai = 0;
  let tidakSesuai = 0;
  let na = 0;

  for (const it of items) {
    if (it.mark === 'S') sesuai += 1;
    else if (it.mark === 'TS') tidakSesuai += 1;
    else if (it.mark === 'NA') na += 1;
  }

  const applicable = sesuai + tidakSesuai;
  const compliancePct = applicable > 0 ? Math.round((sesuai / applicable) * 100) : 100;
  const riskLevel: RiskLevel =
    compliancePct < 70
      ? 'Kritis'
      : compliancePct < 85
        ? 'Tinggi'
        : compliancePct < 95
          ? 'Sedang'
          : 'Rendah';

  return { sesuai, tidakSesuai, na, applicable, compliancePct, riskLevel };
}

// === CLASSIFIERS ===
export function isB3InventoryRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_inventaris') return false;
  if (record.inventoryData?.kind === 'inventory_b3') return true;
  const sub = record.subCategory.toLowerCase();
  return (
    (sub === INVENTORY_B3_SUBCATEGORY.toLowerCase() || sub.includes('inventaris b3')) &&
    !sub.includes('checklist')
  );
}

export function isSpillKitInventoryRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_inventaris') return false;
  if (record.inventoryData?.kind === 'inventory_spill_kit') return true;
  const sub = record.subCategory.toLowerCase();
  return (
    (sub === INVENTORY_SPILLKIT_SUBCATEGORY.toLowerCase() || sub === 'spill kit') &&
    !sub.includes('checklist')
  );
}

export function isInventoryChecklistRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_inventaris') return false;
  if (record.inventoryData?.kind === 'inventory_checklist') return true;
  return record.subCategory.toLowerCase().includes('checklist');
}

// === CENTRALIZED MONITORING AGGREGATOR (MUARA DARI B3 & SPILL KIT + CHECKLIST) ===
export type MonitoringComplianceStatus =
  | 'Patuh / Sesuai'
  | 'Perlu Tindak Lanjut'
  | 'Belum Diperiksa';

export interface InventoryMonitoringRow {
  inventoryRecord: HseRecord;
  category: InventoryCategoryKind;
  assetCode: string;
  itemName: string;
  location: string;
  pic: string;
  specSummary: string;
  labelOrSealStatus: string;
  latestChecklist?: HseRecord;
  checklistCount: number;
  compliancePct: number | null;
  tsFindingsCount: number;
  findingsSummary: string;
  followUpAction: string;
  monitoringStatus: MonitoringComplianceStatus;
}

export function buildInventoryMonitoringRows(records: HseRecord[]): InventoryMonitoringRow[] {
  const b3Items = records.filter(isB3InventoryRecord);
  const spillKitItems = records.filter(isSpillKitInventoryRecord);
  const checklists = records
    .filter(isInventoryChecklistRecord)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const allInventories = [...b3Items, ...spillKitItems];

  return allInventories.map((inv) => {
    const isB3 = isB3InventoryRecord(inv);
    const category: InventoryCategoryKind = isB3 ? 'B3' : 'SPILL_KIT';
    const d = inv.inventoryData;
    const assetCode = d?.assetCode || inv.code;
    const itemName = d?.itemName || inv.title;

    const matchingChecklists = checklists.filter((chk) => {
      const cd = chk.inventoryData;
      if (cd?.linkedInventoryId && cd.linkedInventoryId === inv.id) return true;
      if (cd?.linkedAssetCode && cd.linkedAssetCode === assetCode) return true;
      if (chk.documentRef && chk.documentRef === assetCode) return true;
      return false;
    });

    const latestChecklist = matchingChecklists[0];
    const latestItems = latestChecklist?.inventoryData?.checklistItems ?? [];
    const chkSummary =
      latestItems.length > 0 ? computeInventoryChecklistSummary(latestItems) : null;

    const compliancePct =
      chkSummary !== null
        ? chkSummary.compliancePct
        : typeof latestChecklist?.numericValue === 'number'
          ? latestChecklist.numericValue
          : null;

    const tsItems = latestItems.filter((it) => it.mark === 'TS');
    const tsFindingsCount = tsItems.length;

    const findingsSummary =
      tsItems.length > 0
        ? tsItems.map((it) => `${it.item}: ${it.finding || 'Tidak sesuai standar'}`).join('; ')
        : latestChecklist
          ? 'Seluruh indikator checklist sesuai standar.'
          : 'Belum dilakukan pemeriksaan checklist berkala.';

    const followUpAction =
      latestChecklist?.inventoryData?.followUpAction ||
      tsItems
        .map((it) => it.actionPlan)
        .filter(Boolean)
        .join('; ') ||
      (latestChecklist ? 'Pertahankan pemantauan rutin bulanan.' : 'Jadwalkan inspeksi checklist awal.');

    const hasMetadataIssue = isB3
      ? d?.labelStatus === 'Tidak Ada' ||
        d?.labelStatus === 'Perlu Penggantian' ||
        d?.msdsStatus === 'Belum Ada' ||
        d?.msdsStatus === 'Perlu Pembaruan'
      : d?.sealStatus !== 'Tersegel Utuh' || d?.completenessStatus === 'Kurang Komponen';

    let monitoringStatus: MonitoringComplianceStatus = 'Belum Diperiksa';
    if (latestChecklist) {
      if (
        tsFindingsCount > 0 ||
        latestChecklist.status === 'Perlu Tindak Lanjut' ||
        latestChecklist.status === 'Terlambat' ||
        (compliancePct !== null && compliancePct < 90) ||
        hasMetadataIssue
      ) {
        monitoringStatus = 'Perlu Tindak Lanjut';
      } else {
        monitoringStatus = 'Patuh / Sesuai';
      }
    } else if (hasMetadataIssue) {
      monitoringStatus = 'Perlu Tindak Lanjut';
    }

    const specSummary = isB3
      ? `${d?.hazardClass || 'B3'} · ${d?.stockQty ?? inv.numericValue ?? '-'} ${d?.stockUnit || inv.numericUnit || 'Liter'}`
      : `${d?.spillKitType || 'Spill Kit'} · ${d?.setCount ?? inv.numericValue ?? 1} Set`;

    const labelOrSealStatus = isB3
      ? `Label: ${d?.labelStatus || 'Lengkap'} · MSDS: ${d?.msdsStatus || 'Tersedia & Mutakhir'}`
      : `Segel: ${d?.sealStatus || 'Tersegel Utuh'} · Isi: ${d?.completenessStatus || 'Lengkap'}`;

    return {
      inventoryRecord: inv,
      category,
      assetCode,
      itemName,
      location: inv.location,
      pic: inv.pic,
      specSummary,
      labelOrSealStatus,
      latestChecklist,
      checklistCount: matchingChecklists.length,
      compliancePct,
      tsFindingsCount,
      findingsSummary,
      followUpAction,
      monitoringStatus,
    };
  });
}

// === OFFICIAL MHKN SEED RECORDS FOR DATA INVENTARIS (B3 + SPILL KIT + CHECKLIST) ===
export function createInitialInventorySubRecords(): HseRecord[] {
  const makeChecklist = (
    category: InventoryCategoryKind,
    tsOverrides: Record<string, { finding: string; actionPlan: string }> = {},
    naIds: string[] = []
  ) => {
    const naSet = new Set(naIds);
    const base = createInventoryChecklistItems(category, 'S');
    return base.map((it) => {
      if (tsOverrides[it.id]) {
        return {
          ...it,
          mark: 'TS' as const,
          finding: tsOverrides[it.id].finding,
          actionPlan: tsOverrides[it.id].actionPlan,
        };
      }
      if (naSet.has(it.id)) {
        return { ...it, mark: 'NA' as const, finding: '', actionPlan: 'Tidak berlaku di area ini.' };
      }
      return it;
    });
  };

  const chkB3LabItems = makeChecklist('B3');
  const chkB3LabSummary = computeInventoryChecklistSummary(chkB3LabItems);

  const chkB3CssdItems = makeChecklist('B3', {
    'chk-b3-05': {
      finding: 'Label piktogram GHS pada 1 jerigen sekunder Cidex OPA mulai memudar.',
      actionPlan: 'Cetak dan tempel ulang stiker label GHS tahan air oleh Unit CSSD maks. 3 hari kerja.',
    },
    'chk-b3-06': {
      finding: 'Salinan MSDS cetak versi revisi terbaru belum diperbarui di binder dinding.',
      actionPlan: 'Unduh & tempatkan MSDS Bahasa Indonesia edisi terbaru di binder ruang pencucian CSSD.',
    },
  });
  const chkB3CssdSummary = computeInventoryChecklistSummary(chkB3CssdItems);

  const spkLabCard = createSpillKitWeeklyCardData({
    unitArea: 'Laboratorium Patologi & Bank Darah Lantai 2',
    monthYear: 'November 2026',
    defaultAllWeeks: 'ADA',
    inspectorName: 'Siti Rahayu',
    inspectionDate: '2026-11-21',
    recommendation: 'Seluruh 12 item peralatan Spill Kit B3 lengkap dan siap pakai di Minggu 1–4.',
  });
  spkLabCard.weekDates = {
    week1: '2026-11-02',
    week2: '2026-11-09',
    week3: '2026-11-16',
    week4: '2026-11-21',
  };
  const chkSpkLabItems = spillKitCardToChecklistItems(spkLabCard);
  const chkSpkLabSummary = computeSpillKitWeeklyCardSummary(spkLabCard);

  const spkKemoCard = createSpillKitWeeklyCardData({
    unitArea: 'Unit Kemoterapi & Onkologi Lantai 5',
    monthYear: 'November 2026',
    defaultWeek1: 'ADA',
    inspectorName: 'Dedi Handoko',
    inspectionDate: '2026-11-03',
    recommendation:
      'HANDSCOON/LATEX dan MASKER RESPIRATOR kurang pada Minggu ke-4 pasca simulasi — segera hubungi Lingkungan untuk refill.',
  });
  spkKemoCard.rows = spkKemoCard.rows.map((r) => ({
    ...r,
    week1: 'ADA',
    week2: 'ADA',
    week3: 'ADA',
    week4: r.id === 'chk-spk-04' || r.id === 'chk-spk-05' ? 'TIDAK' : 'ADA',
  }));
  spkKemoCard.weekDates = {
    week1: '2026-11-03',
    week2: '2026-11-10',
    week3: '2026-11-17',
    week4: '2026-11-24',
  };
  spkKemoCard.weekInspectors = {
    week1: 'Dedi Handoko',
    week2: 'Dedi Handoko',
    week3: 'Siti Rahayu',
    week4: 'Dedi Handoko',
  };
  const chkSpkKemoItems = spillKitCardToChecklistItems(spkKemoCard);
  const chkSpkKemoSummary = computeSpillKitWeeklyCardSummary(spkKemoCard);

  const officialB3Records = createOfficialB3InventorySeed();
  const labMethanol = officialB3Records.find((r) => r.code === 'MHKN-B3-LAB-04');
  const cssdSterlad = officialB3Records.find((r) => r.code === 'MHKN-B3-CSSD-15');

  return [
    // ==================== 1. INVENTARIS B3 RESMI MHKN 2026 (41 UNIT) ====================
    ...officialB3Records,

    // ==================== 2. INVENTARIS SPILL KIT ====================
    {
      id: 'rec-b3-01',
      code: 'MHKN-SPK-LAB-02',
      moduleId: 'ling_inventaris',
      branch: 'LINGKUNGAN',
      subCategory: INVENTORY_SPILLKIT_SUBCATEGORY,
      flowDetail: 'Lingkungan → Data Inventaris → Inventaris Spill Kit',
      title: 'Spill Kit B3 Kimia & Infeksius — Laboratorium Patologi (MHKN-SPK-LAB-02)',
      reportTitle: 'Data Inventaris Spill Kit Laboratorium Patologi MHKN',
      location: 'Laboratorium Patologi & Bank Darah Lantai 2',
      date: '2026-11-21',
      dueDate: '2027-11-30',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 6,
      numericUnit: 'Set',
      documentRef: 'MHKN-SPK-LAB-02',
      notes: 'Seluruh 6 set Spill Kit Laboratorium lengkap, tersegel utuh, dan belum kedaluwarsa.',
      inventoryData: {
        kind: 'inventory_spill_kit',
        category: 'SPILL_KIT',
        assetCode: 'MHKN-SPK-LAB-02',
        itemName: 'Spill Kit B3 Kimia & Infeksius Laboratorium',
        unitLocation: 'Laboratorium Patologi & Bank Darah Lantai 2',
        spillKitType: 'Spill Kit B3 Kimia',
        setCount: 6,
        sealStatus: 'Tersegel Utuh',
        completenessStatus: 'Lengkap',
        sopStatus: 'Terpasang',
        expiryDate: '2027-11-30',
        boxContents: createSpillKitBoxContents(),
      },
      createdAt: '2026-11-21T13:00:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-inv-spk-02',
      code: 'MHKN-SPK-KMO-04',
      moduleId: 'ling_inventaris',
      branch: 'LINGKUNGAN',
      subCategory: INVENTORY_SPILLKIT_SUBCATEGORY,
      flowDetail: 'Lingkungan → Data Inventaris → Inventaris Spill Kit',
      title: 'Spill Kit Sitotoksik / Kemoterapi — Unit Onkologi Lantai 5',
      reportTitle: 'Data Inventaris Spill Kit Sitotoksik Unit Kemoterapi',
      location: 'Unit Kemoterapi & Onkologi Lantai 5',
      date: '2026-11-18',
      dueDate: '2027-07-31',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Tinggi',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 4,
      numericUnit: 'Set',
      documentRef: 'MHKN-SPK-KMO-04',
      notes: '1 set segel terbuka pasca simulasi & Hands Glove / Masker perlu pengisian ulang melalui Lingkungan.',
      inventoryData: {
        kind: 'inventory_spill_kit',
        category: 'SPILL_KIT',
        assetCode: 'MHKN-SPK-KMO-04',
        itemName: 'Spill Kit Sitotoksik / Kemoterapi',
        unitLocation: 'Unit Kemoterapi & Onkologi Lantai 5',
        spillKitType: 'Spill Kit Sitotoksik / Kemoterapi',
        setCount: 4,
        sealStatus: 'Segel Terbuka / Terpakai',
        completenessStatus: 'Kurang Komponen',
        sopStatus: 'Terpasang',
        expiryDate: '2027-07-31',
        boxContents: createSpillKitBoxContents(['spk-box-09', 'spk-box-13']),
      },
      createdAt: '2026-11-18T14:00:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-inv-spk-03',
      code: 'MHKN-SPK-IGD-01',
      moduleId: 'ling_inventaris',
      branch: 'LINGKUNGAN',
      subCategory: INVENTORY_SPILLKIT_SUBCATEGORY,
      flowDetail: 'Lingkungan → Data Inventaris → Inventaris Spill Kit',
      title: 'Spill Kit Infeksius / Cairan Tubuh — IGD & Resusitasi Lantai 1',
      reportTitle: 'Data Inventaris Spill Kit Infeksius IGD Lantai 1',
      location: 'IGD & Ruang Resusitasi Lantai 1',
      date: '2026-11-16',
      dueDate: '2027-10-31',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'PPI',
      numericValue: 8,
      numericUnit: 'Set',
      documentRef: 'MHKN-SPK-IGD-01',
      notes: 'Ditempatkan di ruang triase, ruang tindakan, dan koridor isolasi IGD; lengkap 18 komponen & siap pakai.',
      inventoryData: {
        kind: 'inventory_spill_kit',
        category: 'SPILL_KIT',
        assetCode: 'MHKN-SPK-IGD-01',
        itemName: 'Spill Kit Infeksius / Cairan Tubuh IGD',
        unitLocation: 'IGD & Ruang Resusitasi Lantai 1',
        spillKitType: 'Spill Kit Infeksius / Cairan Tubuh',
        setCount: 8,
        sealStatus: 'Tersegel Utuh',
        completenessStatus: 'Lengkap',
        sopStatus: 'Terpasang',
        expiryDate: '2027-10-31',
        boxContents: createSpillKitBoxContents(),
      },
      createdAt: '2026-11-16T09:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // ==================== 3. CHECKLIST PEMERIKSAAN BERKALA (TERHUBUNG KE INVENTARIS) ====================
    {
      id: 'rec-inv-chk-01',
      code: 'CHK-B3-2026-11-01',
      moduleId: 'ling_inventaris',
      branch: 'LINGKUNGAN',
      subCategory: INVENTORY_CHECKLIST_B3_SUBCATEGORY,
      flowDetail: 'Lingkungan → Data Inventaris → Checklist Pemeriksaan B3 → Pemantauan',
      title: 'Checklist Pemeriksaan Berkala B3 — Methanol Laboratorium (MHKN-B3-LAB-04)',
      reportTitle: 'Checklist Pemeriksaan B3 Nov 2026 — Laboratorium',
      location: 'Laboratorium',
      date: '2026-11-22',
      status: 'Sesuai',
      riskLevel: chkB3LabSummary.riskLevel,
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      documentRef: 'MHKN-B3-LAB-04',
      numericValue: chkB3LabSummary.compliancePct,
      numericTarget: 100,
      numericUnit: '%',
      checklist: chkB3LabItems.map((it) => ({
        id: it.id,
        label: `[${it.aspect}] ${it.item}`,
        checked: it.mark === 'S',
        note: it.mark === 'TS' ? `TS — ${it.finding}` : 'Sesuai',
      })),
      notes: 'Seluruh 10 indikator penyimpanan, label GHS, MSDS Bahasa Indonesia, dan APD B3 memenuhi standar.',
      inventoryData: {
        kind: 'inventory_checklist',
        category: 'B3',
        linkedInventoryId: labMethanol?.id ?? 'rec-inv-b3-169',
        linkedAssetCode: 'MHKN-B3-LAB-04',
        linkedItemName: 'Methanol',
        inspectionPeriod: '2026-11',
        checklistItems: chkB3LabItems,
        followUpAction: 'Pertahankan inspeksi berkala bulanan dan log penggunaan lemari asam.',
      },
      createdAt: '2026-11-22T10:15:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-inv-chk-02',
      code: 'CHK-B3-2026-11-02',
      moduleId: 'ling_inventaris',
      branch: 'LINGKUNGAN',
      subCategory: INVENTORY_CHECKLIST_B3_SUBCATEGORY,
      flowDetail: 'Lingkungan → Data Inventaris → Checklist Pemeriksaan B3 → Pemantauan',
      title: 'Checklist Pemeriksaan Berkala B3 — STERLAD Glutaraldehyde CSSD (MHKN-B3-CSSD-15)',
      reportTitle: 'Checklist Pemeriksaan B3 Nov 2026 — Unit CSSD',
      location: 'CSSD',
      date: '2026-11-23',
      status: 'Perlu Tindak Lanjut',
      riskLevel: chkB3CssdSummary.riskLevel,
      pic: 'Rudi Hartono',
      assigneeUnit: 'PPI',
      documentRef: 'MHKN-B3-CSSD-15',
      numericValue: chkB3CssdSummary.compliancePct,
      numericTarget: 100,
      numericUnit: '%',
      checklist: chkB3CssdItems.map((it) => ({
        id: it.id,
        label: `[${it.aspect}] ${it.item}`,
        checked: it.mark === 'S',
        note: it.mark === 'TS' ? `TS — ${it.finding}` : 'Sesuai',
      })),
      notes: 'Skor 80%: ditemukan label GHS jerigen sekunder memudar dan binder MSDS cetak perlu revisi terbaru.',
      inventoryData: {
        kind: 'inventory_checklist',
        category: 'B3',
        linkedInventoryId: cssdSterlad?.id ?? 'rec-inv-b3-037',
        linkedAssetCode: 'MHKN-B3-CSSD-15',
        linkedItemName: 'STERLAD - A 30-DAY GLUTARALDEHYDE',
        inspectionPeriod: '2026-11',
        checklistItems: chkB3CssdItems,
        followUpAction: 'Penggantian stiker label GHS tahan air dan pembaruan binder MSDS oleh Unit CSSD maks. 3 hari.',
      },
      createdAt: '2026-11-23T11:30:00.000Z',
      createdBy: 'Rudi Hartono',
    },
    {
      id: 'rec-inv-chk-03',
      code: 'CHK-SPK-2026-11-01',
      moduleId: 'ling_inventaris',
      branch: 'LINGKUNGAN',
      subCategory: INVENTORY_CHECKLIST_SPILLKIT_SUBCATEGORY,
      flowDetail: 'Lingkungan → Data Inventaris → Checklist Pemeriksaan Spill Kit → Pemantauan',
      title: 'Checklist Pemeriksaan Spill Kit — Laboratorium Patologi (MHKN-SPK-LAB-02)',
      reportTitle: 'Checklist Pemeriksaan Spill Kit Nov 2026 — Laboratorium Patologi',
      location: 'Laboratorium Patologi & Bank Darah Lantai 2',
      date: '2026-11-21',
      status: 'Sesuai',
      riskLevel: chkSpkLabSummary.riskLevel,
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      documentRef: 'MHKN-SPK-LAB-02',
      numericValue: chkSpkLabSummary.compliancePct,
      numericTarget: 100,
      numericUnit: '%',
      checklist: chkSpkLabItems.map((it) => ({
        id: it.id,
        label: `[${it.aspect}] ${it.item}`,
        checked: it.mark === 'S',
        note: it.mark === 'TS' ? `TS — ${it.finding}` : 'Sesuai',
      })),
      notes: 'Skor 100%: segel utuh, APD lengkap, absorbent dan SOP penanganan tumpahan tersedia.',
      inventoryData: {
        kind: 'inventory_checklist',
        category: 'SPILL_KIT',
        linkedInventoryId: 'rec-b3-01',
        linkedAssetCode: 'MHKN-SPK-LAB-02',
        linkedItemName: 'Spill Kit B3 Kimia & Infeksius Laboratorium',
        inspectionPeriod: '2026-11',
        checklistItems: chkSpkLabItems,
        spillKitCard: spkLabCard,
        followUpAction: 'Pertahankan kesiapsiagaan & inspeksi rutin bulan berikutnya.',
      },
      createdAt: '2026-11-21T13:30:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-inv-chk-04',
      code: 'CHK-SPK-2026-11-02',
      moduleId: 'ling_inventaris',
      branch: 'LINGKUNGAN',
      subCategory: INVENTORY_CHECKLIST_SPILLKIT_SUBCATEGORY,
      flowDetail: 'Lingkungan → Data Inventaris → Checklist Pemeriksaan Spill Kit → Pemantauan',
      title: 'Kartu Pemeriksaan Spill Kit B3 — Sitotoksik Kemoterapi (MHKN-SPK-KMO-04)',
      reportTitle: 'Kartu Pemeriksaan Peralatan/Isi Spill Kit B3 (FRM/MHG/FGA/014-00) — Unit Kemoterapi',
      location: 'Unit Kemoterapi & Onkologi Lantai 5',
      date: '2026-11-24',
      status: 'Perlu Tindak Lanjut',
      riskLevel: chkSpkKemoSummary.riskLevel,
      pic: 'Dedi Handoko',
      assigneeUnit: 'PPI',
      documentRef: 'MHKN-SPK-KMO-04',
      numericValue: chkSpkKemoSummary.compliancePct,
      numericTarget: 100,
      numericUnit: '%',
      checklist: chkSpkKemoItems.map((it) => ({
        id: it.id,
        label: `[${it.aspect}] ${it.item}`,
        checked: it.mark === 'S',
        note: it.mark === 'TS' ? `TS — ${it.finding}` : 'Sesuai',
      })),
      notes: 'Minggu ke-4 ditemukan MASKER RESPIRATOR dan HANDSCOON/LATEX tidak tersedia pasca simulasi.',
      inventoryData: {
        kind: 'inventory_checklist',
        category: 'SPILL_KIT',
        linkedInventoryId: 'rec-inv-spk-02',
        linkedAssetCode: 'MHKN-SPK-KMO-04',
        linkedItemName: 'Spill Kit Sitotoksik / Kemoterapi',
        inspectionPeriod: '2026-11',
        checklistItems: chkSpkKemoItems,
        spillKitCard: spkKemoCard,
        followUpAction: 'Refill Masker Respirator & Handscoon/Latex serta pemasangan segel baru melalui Lingkungan.',
      },
      createdAt: '2026-11-24T15:10:00.000Z',
      createdBy: 'Dedi Handoko',
    },
  ];
}
