import assert from 'node:assert/strict';
import test from 'node:test';
import {
  B3_CHECKLIST_TEMPLATE,
  SPILL_KIT_CARD_DOC_CODE,
  SPILL_KIT_CHECKLIST_TEMPLATE,
  SPILL_KIT_STANDARD_CONTENTS,
  SPILL_KIT_WEEKLY_CARD_TEMPLATE,
  buildInventoryMonitoringRows,
  computeInventoryChecklistSummary,
  computeSpillKitWeeklyCardSummary,
  createInitialInventorySubRecords,
  createInventoryChecklistItems,
  createSpillKitBoxContents,
  createSpillKitWeeklyCardData,
  isB3InventoryRecord,
  isInventoryChecklistRecord,
  isSpillKitInventoryRecord,
  spillKitCardToChecklistItems,
} from '../data/inventoryConfig';
import type { HseRecord } from '../types/hse';
import {
  buildB3InventoryReport,
  buildInventoryChecklistArchiveReport,
  buildInventoryMonitoringReport,
  buildSingleInventoryChecklistReport,
  buildSpillKitBoxContentsReport,
  buildSpillKitInventoryReport,
  buildSpillKitWeeklyCardReport,
} from './exportHelpers';

test('B3 (10 items) and official FRM/MHG/FGA/014-00 Spill Kit (12 items) templates score accurately excluding N/A', () => {
  assert.equal(B3_CHECKLIST_TEMPLATE.length, 10);
  assert.equal(SPILL_KIT_CHECKLIST_TEMPLATE.length, 12);
  assert.equal(SPILL_KIT_WEEKLY_CARD_TEMPLATE.length, 12);
  assert.equal(SPILL_KIT_STANDARD_CONTENTS.length, 18);
  assert.equal(SPILL_KIT_CARD_DOC_CODE, 'FRM/MHG/FGA/014-00');

  const items = createInventoryChecklistItems('B3', 'S');
  // 7 S, 1 TS, 2 NA => applicable = 8, compliancePct = round(7/8 * 100) = 88% (Sedang)
  items[0].mark = 'TS';
  items[1].mark = 'NA';
  items[2].mark = 'NA';

  const summary = computeInventoryChecklistSummary(items);
  assert.equal(summary.sesuai, 7);
  assert.equal(summary.tidakSesuai, 1);
  assert.equal(summary.na, 2);
  assert.equal(summary.applicable, 8);
  assert.equal(summary.compliancePct, 88);
  assert.equal(summary.riskLevel, 'Sedang');

  // If all applicable items are S and some are NA => 100% Rendah
  const allGoodWithNa = createInventoryChecklistItems('SPILL_KIT', 'S');
  allGoodWithNa[0].mark = 'NA';
  const goodSummary = computeInventoryChecklistSummary(allGoodWithNa);
  assert.equal(goodSummary.compliancePct, 100);
  assert.equal(goodSummary.riskLevel, 'Rendah');

  // Official 4-week FRM/MHG/FGA/014-00 card summary & checklist conversion
  const card = createSpillKitWeeklyCardData({
    unitArea: 'Laboratorium Lt. 2',
    monthYear: 'November 2026',
    defaultWeek1: 'ADA',
    inspectorName: 'Dedi Handoko',
  });
  card.rows[6].week1 = 'TIDAK'; // ABSORBENT missing in week 1
  const cardSummary = computeSpillKitWeeklyCardSummary(card);
  assert.equal(cardSummary.ada, 11);
  assert.equal(cardSummary.tidak, 1);
  assert.equal(cardSummary.weeksFilled, 1);
  assert.equal(cardSummary.compliancePct, 92);
  assert.equal(cardSummary.riskLevel, 'Sedang');

  const converted = spillKitCardToChecklistItems(card);
  assert.equal(converted.length, 12);
  assert.equal(converted[6].mark, 'TS');
  assert.ok(converted[6].finding?.includes('M1'));
});

test('Seed records classify accurately into 238 official MHKN 2026 B3 items (41 units), 3 Spill Kits (18 items each), and 4 Checklists while preserving MHKN-SPK-LAB-02', () => {
  const seeds = createInitialInventorySubRecords();
  const b3 = seeds.filter(isB3InventoryRecord);
  const spillKits = seeds.filter(isSpillKitInventoryRecord);
  const checklists = seeds.filter(isInventoryChecklistRecord);

  assert.equal(b3.length, 238);
  assert.equal(spillKits.length, 3);
  assert.equal(checklists.length, 4);
  assert.equal(b3.length + spillKits.length + checklists.length, seeds.length);

  // Covers all 41 official MHKN hospital units & tenants
  const uniqueB3Units = new Set(b3.map((r) => r.location));
  assert.equal(uniqueB3Units.size, 41);

  // Every official B3 item carries GHS pictograms, active ingredient, APD, and Tindakan P3K
  for (const item of b3) {
    assert.ok(item.inventoryData?.ghsPictograms && item.inventoryData.ghsPictograms.length > 0);
    assert.ok(item.inventoryData?.activeIngredient);
    assert.ok(item.inventoryData?.ppeRequirements);
    assert.ok(item.inventoryData?.firstAidMeasures);
  }

  // Every seeded Spill Kit box carries all 18 standard boxContents items
  for (const spk of spillKits) {
    assert.equal(spk.inventoryData?.boxContents?.length, 18);
  }
  const customBox = createSpillKitBoxContents(['spk-box-05']);
  assert.equal(customBox.length, 18);
  assert.equal(customBox.filter((c) => !c.available).length, 1);

  // Seeded Spill Kit checklists carry official FRM/MHG/FGA/014-00 weekly cards
  const spkChecklists = checklists.filter((c) => c.inventoryData?.category === 'SPILL_KIT');
  assert.equal(spkChecklists.length, 2);
  for (const chk of spkChecklists) {
    assert.equal(chk.inventoryData?.spillKitCard?.documentCode, 'FRM/MHG/FGA/014-00');
    assert.equal(chk.inventoryData?.spillKitCard?.rows.length, 12);
  }

  // Feb 2026 expiry items are flagged for follow-up
  const feb2026Items = b3.filter((r) => r.inventoryData?.expiryDate === 'Feb 2026');
  assert.equal(feb2026Items.length, 2);
  assert.ok(feb2026Items.every((r) => r.status === 'Perlu Tindak Lanjut'));

  // Preserves canonical Spill Kit record referenced by globalSearch tests
  const labSpillKit = spillKits.find((r) => r.id === 'rec-b3-01');
  assert.ok(labSpillKit, 'Expected rec-b3-01 to remain present in Spill Kit seeds');
  assert.equal(labSpillKit.code, 'MHKN-SPK-LAB-02');

  // Zero pending verification or overdue records in inventory seeds so baseline analytics invariants hold
  const pendingCount = seeds.filter((r) => r.status === 'Menunggu Verifikasi').length;
  const overdueCount = seeds.filter((r) => r.status === 'Terlambat').length;
  assert.equal(pendingCount, 0);
  assert.equal(overdueCount, 0);
});

test('buildInventoryMonitoringRows aggregates all 238 B3 & 3 Spill Kit items with their latest linked checklists', () => {
  const seeds = createInitialInventorySubRecords();
  const rows = buildInventoryMonitoringRows(seeds);

  // 238 B3 + 3 Spill Kit = 241 monitored assets
  assert.equal(rows.length, 241);

  // Add an uninspected clean B3 item -> should resolve to 'Belum Diperiksa'
  const newCleanB3: HseRecord = {
    id: 'rec-inv-b3-uninspected',
    code: 'MHKN-B3-999',
    branch: 'LINGKUNGAN',
    moduleId: 'ling_inventaris',
    subCategory: 'Inventaris B3',
    title: 'Alkohol 70% Medis',
    location: 'Farmasi Lantai 3',
    date: '2026-08-20',
    pic: 'Dedi Handoko',
    status: 'Sesuai',
    riskLevel: 'Rendah',
    notes: 'Stok baru terdaftar.',
    createdBy: 'Admin HSE',
    createdAt: '2026-08-20T08:00:00.000Z',
    inventoryData: {
      kind: 'inventory_b3',
      category: 'B3',
      assetCode: 'MHKN-B3-999',
      itemName: 'Alkohol 70% Medis',
      hazardClass: 'Mudah Menyala (Flammable)',
      physicalForm: 'Cair',
      stockQty: 25,
      stockUnit: 'Liter',
      labelStatus: 'Lengkap',
      msdsStatus: 'Tersedia & Mutakhir',
    },
  };

  const extendedRows = buildInventoryMonitoringRows([...seeds, newCleanB3]);
  const uninspectedRow = extendedRows.find((r) => r.assetCode === 'MHKN-B3-999');
  assert.ok(uninspectedRow);
  assert.equal(uninspectedRow.monitoringStatus, 'Belum Diperiksa');
  assert.equal(uninspectedRow.compliancePct, null);

  // Verify there is at least one 'Patuh / Sesuai' and at least one 'Perlu Tindak Lanjut'
  assert.ok(extendedRows.some((r) => r.monitoringStatus === 'Patuh / Sesuai'));
  assert.ok(extendedRows.some((r) => r.monitoringStatus === 'Perlu Tindak Lanjut'));
});

test('All Data Inventaris export report builders (B3, Spill Kit, 18-Item Contents, FRM/MHG/FGA/014-00 Card, Checklists, Monitoring) produce aligned tables without summary cards', () => {
  const seeds = createInitialInventorySubRecords();
  const b3 = seeds.filter(isB3InventoryRecord);
  const spillKits = seeds.filter(isSpillKitInventoryRecord);
  const checklists = seeds.filter(isInventoryChecklistRecord);
  const spkChecklist = checklists.find((c) => Boolean(c.inventoryData?.spillKitCard))!;

  const b3Report = buildB3InventoryReport(b3, 'Dedi Handoko');
  assert.deepEqual(b3Report.headers, [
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
  ]);
  assert.equal(b3Report.rows.length, 238);

  const labOnly = b3.filter((r) => r.location === 'Laboratorium');
  const labB3Report = buildB3InventoryReport(labOnly, 'Dedi Handoko', 'Laboratorium');
  assert.equal(labB3Report.rows.length, labOnly.length);
  assert.ok((labB3Report.metaLines ?? []).some((line) => line.includes('Laboratorium')));

  const spkContentsReport = buildSpillKitBoxContentsReport(spillKits[0], 'Dedi Handoko');
  assert.equal(spkContentsReport.rows.length, 18);
  assert.deepEqual(spkContentsReport.headers, [
    'NO',
    'ISI SPILL KIT',
    'JUMLAH STANDAR',
    'JUMLAH AKTUAL',
    'STATUS',
  ]);

  const spkCardReport = buildSpillKitWeeklyCardReport(
    spkChecklist.inventoryData!.spillKitCard!,
    'MHKN-SPK-LAB-02',
    'Spill Kit B3 Kimia — Lab',
    'Dedi Handoko'
  );
  assert.ok(spkCardReport.title.includes('FRM/MHG/FGA/014-00'));
  assert.equal(spkCardReport.rows.length, 15); // 12 items + Tanggal + Nama/Paraf + Saran

  // Single checklist export auto-routes Spill Kit cards to FRM/MHG/FGA/014-00 format
  const routedSpkSingle = buildSingleInventoryChecklistReport(spkChecklist, 'Dedi Handoko');
  assert.ok(routedSpkSingle.title.includes('FRM/MHG/FGA/014-00'));

  const reports = [
    b3Report,
    labB3Report,
    buildSpillKitInventoryReport(spillKits, 'Dedi Handoko'),
    spkContentsReport,
    spkCardReport,
    routedSpkSingle,
    buildInventoryChecklistArchiveReport(checklists, 'Dedi Handoko'),
    buildSingleInventoryChecklistReport(checklists[0], 'Dedi Handoko'),
    buildInventoryMonitoringReport(seeds, 'Dedi Handoko'),
  ];

  for (const report of reports) {
    assert.deepEqual(report.summaryMetrics, [], `Expected empty summaryMetrics for ${report.title}`);
    assert.ok(report.headers.length >= 5, `Expected >=5 columns for ${report.title}`);
    assert.ok(report.rows.length > 0, `Expected non-empty rows for ${report.title}`);
    for (const row of report.rows) {
      assert.equal(
        row.length,
        report.headers.length,
        `Row column mismatch in report "${report.title}"`
      );
    }
    assert.equal(report.signatories?.length, 2);
  }
});
