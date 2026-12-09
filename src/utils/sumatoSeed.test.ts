import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSumatoSeed } from '../data/sumatoSeed';
import { buildSumatoInventoryReport, buildSumatoRekapReport } from './exportHelpers';

const SEED_SUMATO = createInitialSumatoSeed();

test('createInitialSumatoSeed loads all 48 official MHKN APAR Sumato units verbatim (34 Basement + 14 Lantai 10)', () => {
  assert.equal(SEED_SUMATO.length, 48);
  assert.equal(SEED_SUMATO.filter((u) => u.lantai === 'BASEMENT').length, 34);
  assert.equal(SEED_SUMATO.filter((u) => u.lantai === 'LANTAI 10').length, 14);
  assert.equal(SEED_SUMATO[0].nomor, 'SB-01');
  assert.equal(SEED_SUMATO[0].posisi, 'R. LVMDP — CAPACITOR BANK-1 (1/5)');
  assert.equal(SEED_SUMATO[33].nomor, 'SB-34');
  assert.equal(SEED_SUMATO[33].posisi, 'P. SUMPIT 7 MUSHOLLA');
  assert.equal(SEED_SUMATO[34].nomor, 'SL10-35');
  assert.equal(SEED_SUMATO[34].lantai, 'LANTAI 10');
  assert.equal(SEED_SUMATO[47].nomor, 'SL10-48');
  assert.equal(SEED_SUMATO[47].posisi, 'R. POMPA LT. 10 — P. POMPA AIR BERSIH');
  assert.ok(
    SEED_SUMATO.every(
      (u) => u.namaApar === 'SM-05' && u.jenis === 'POWDER' && u.kapasitasKg === 0.5 && u.expDate === '2/12/2029'
    )
  );
  assert.equal(new Set(SEED_SUMATO.map((u) => u.nomor)).size, 48);
});

test('Sumato inventory and rekap report builders match official MHKN totals', () => {
  const inv = buildSumatoInventoryReport(SEED_SUMATO, {
    floorLabel: 'Semua Lantai',
    preparedBy: 'Muhammad Fabian Alagnar',
  });
  assert.equal(inv.rows.length, 48);
  assert.equal(inv.summaryMetrics[0].value, '48');
  assert.equal(inv.rows[0][3], 'SM-05');
  assert.equal(inv.rows[0][4], 'POWDER');

  const rekap = buildSumatoRekapReport(SEED_SUMATO, 'Muhammad Fabian Alagnar');
  assert.equal(rekap.rows.length, 3); // BASEMENT, LANTAI 10, TOTAL
  assert.equal(rekap.rows[0][0], 'BASEMENT');
  assert.equal(rekap.rows[0][1], '34');
  assert.equal(rekap.rows[0][2], 'SM-05 (POWDER)');
  assert.equal(rekap.rows[1][0], 'LANTAI 10');
  assert.equal(rekap.rows[1][1], '14');
  assert.equal(rekap.rows[2][0], 'TOTAL');
  assert.equal(rekap.rows[2][1], '48');
});
