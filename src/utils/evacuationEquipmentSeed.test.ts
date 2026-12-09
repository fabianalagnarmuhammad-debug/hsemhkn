import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialEvacuationEquipmentSeed,
  summarizeEvacuationEquipment,
} from '../data/evacuationEquipmentSeed';
import { buildEvacuationInventoryReport } from './exportHelpers';

test('official MHKN evacuation equipment seed contains exact 25 rows and 49 units across 3 categories', () => {
  const seed = createInitialEvacuationEquipmentSeed();
  const summary = summarizeEvacuationEquipment(seed);

  assert.equal(seed.length, 25);
  assert.equal(summary.totalUnits, 49);
  assert.equal(summary.layakUnits, 49);
  assert.equal(summary.issueRows, 0);
  assert.equal(summary.rowCount, 25);

  const tanduTotal = summarizeEvacuationEquipment(seed.filter((i) => i.category === 'TANDU')).totalUnits;
  const babevacTotal = summarizeEvacuationEquipment(seed.filter((i) => i.category === 'BABEVAC')).totalUnits;
  const skiTotal = summarizeEvacuationEquipment(seed.filter((i) => i.category === 'SKI_SHEET')).totalUnits;

  assert.equal(tanduTotal, 31);
  assert.equal(babevacTotal, 4);
  assert.equal(skiTotal, 14);
});

test('Tandu (Alat Evakuasi) seed matches official MHKN breakdown: 26 Double Folded, 4 Folding Scoop, 1 Spinal Board', () => {
  const tandu = createInitialEvacuationEquipmentSeed().filter((i) => i.category === 'TANDU');
  const summary = summarizeEvacuationEquipment(tandu);
  const byJenis = new Map(summary.byType.map((t) => [t.jenis, t.totalJumlah]));

  assert.equal(tandu.length, 17);
  assert.equal(summary.totalUnits, 31);
  assert.equal(byJenis.get('DOUBLE FOLDED STRETCHER'), 26);
  assert.equal(byJenis.get('FOLDING SCOOP STRECHER'), 4);
  assert.equal(byJenis.get('SPINAL BOARD'), 1);

  const igdTotal = tandu
    .filter((i) => i.lantai === 'LANTAI 1' && i.posisi === 'IGD')
    .reduce((acc, i) => acc + i.jumlah, 0);
  const otTotal = tandu
    .filter((i) => i.lantai === 'LANTAI 1' && i.posisi === 'OT')
    .reduce((acc, i) => acc + i.jumlah, 0);
  const lantai6Total = tandu
    .filter((i) => i.lantai === 'LANTAI 6')
    .reduce((acc, i) => acc + i.jumlah, 0);
  const binakarsaTotal = tandu
    .filter((i) => i.lantai === 'BINAKARSA')
    .reduce((acc, i) => acc + i.jumlah, 0);

  assert.equal(igdTotal, 6);
  assert.equal(otTotal, 3);
  assert.equal(lantai6Total, 5);
  assert.equal(binakarsaTotal, 2);
});

test('Babevac seed matches official MHKN locations (NICU/PICU, LDR, OT) totaling 4 units', () => {
  const babevac = createInitialEvacuationEquipmentSeed().filter((i) => i.category === 'BABEVAC');
  const summary = summarizeEvacuationEquipment(babevac);
  const byJenis = new Map(summary.byType.map((t) => [t.jenis, t.totalJumlah]));

  assert.equal(babevac.length, 3);
  assert.equal(summary.totalUnits, 4);
  assert.equal(byJenis.get('BUSCOT BABEVACCOT'), 4);
  assert.deepEqual(
    babevac.map((i) => `${i.lantai}:${i.posisi}:${i.jumlah}`),
    ['LANTAI 6:NICU/PICU:1', 'LANTAI 7:LDR:2', 'LANTAI 1:OT:1']
  );
});

test('Ski Sheet Evacuation seed matches official MHKN locations totaling 14 units', () => {
  const ski = createInitialEvacuationEquipmentSeed().filter((i) => i.category === 'SKI_SHEET');
  const summary = summarizeEvacuationEquipment(ski);
  const byJenis = new Map(summary.byType.map((t) => [t.jenis, t.totalJumlah]));

  assert.equal(ski.length, 5);
  assert.equal(summary.totalUnits, 14);
  assert.equal(byJenis.get('EVACUATION SHEET'), 14);
  assert.deepEqual(
    ski.map((i) => `${i.lantai}:${i.posisi}:${i.jumlah}`),
    [
      'LANTAI 6:ICU:6',
      'LANTAI 7:ISOLASI IPD 7:2',
      'LANTAI 5:ISOLASI IPD 5:2',
      'LANTAI 6:CATHLAB:2',
      'LANTAI 8:IPD:2',
    ]
  );
});

test('buildEvacuationInventoryReport produces official headers, Tandu sub-totals, and Unit Head HSE signatories', () => {
  const seed = createInitialEvacuationEquipmentSeed();

  const tanduReport = buildEvacuationInventoryReport(seed, {
    category: 'TANDU',
    floorLabel: 'Semua Lantai',
    preparedBy: 'Dedi Handoko',
  });
  assert.equal(tanduReport.title, 'DATA INVENTARIS ALAT EVAKUASI (TANDU) — MAYAPADA HOSPITAL KUNINGAN');
  assert.equal(tanduReport.signatories?.[0]?.name, 'Dedi Handoko');
  assert.equal(tanduReport.signatories?.[0]?.role, 'Unit Head HSE');
  assert.equal(tanduReport.signatories?.[1]?.name, 'Suwari');
  assert.equal(tanduReport.signatories?.[1]?.role, 'Kadep FMSGA');
  assert.ok(tanduReport.rows.some((r) => r[2] === 'JUMLAH TOTAL' && r[4] === '31'));
  assert.ok(
    tanduReport.rows.some((r) => r[2] === 'JUMLAH TOTAL DOUBLE FOLDED STRETCHER' && r[4] === '26')
  );
  assert.ok(
    tanduReport.rows.some((r) => r[2] === 'JUMLAH TOTAL FOLDING SCOOP STRECHER' && r[4] === '4')
  );
  assert.ok(tanduReport.rows.some((r) => r[2] === 'JUMLAH TOTAL SPINAL BOARD' && r[4] === '1'));

  const allReport = buildEvacuationInventoryReport(seed, {
    category: 'ALL',
    floorLabel: 'Semua Lantai',
    preparedBy: 'Dedi Handoko',
  });
  assert.equal(allReport.rows.length, 26); // 25 items + 1 TOTAL row
  assert.ok(allReport.rows.some((r) => r[0] === 'TOTAL' && r[5] === '49'));
});
