import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialHydrantSeed } from '../data/hydrantConfig';
import { createInitialAparSpareSeed } from '../data/aparSpareSeed';
import { buildAparSpareInventoryReport } from './exportHelpers';
import {
  extractHydrantCodeFromScan,
  getHydrantBarcodeValue,
  resolveHydrantFromBarcode,
} from './hydrantBarcode';

const SEED_UNITS = createInitialHydrantSeed();

test('createInitialHydrantSeed loads all 22 official MHKN Hydrant units (20 Indoor + 2 Outdoor)', () => {
  assert.equal(SEED_UNITS.length, 22);
  assert.equal(SEED_UNITS.filter((u) => u.tipeBox === 'HYDRANT INDOOR').length, 20);
  assert.equal(SEED_UNITS.filter((u) => u.tipeBox === 'HYDRANT OUTDOOR').length, 2);
  assert.equal(SEED_UNITS[0].nomor, 'H.B-01');
  assert.equal(SEED_UNITS[0].lantai, 'BASEMENT');
  assert.equal(SEED_UNITS[0].lokasi, 'KORIDOR BARAT');
  assert.equal(SEED_UNITS[4].nomor, 'H.L1-05');
  assert.equal(SEED_UNITS[4].lantai, 'LANTAI 1');
  assert.equal(SEED_UNITS[4].tipeBox, 'HYDRANT OUTDOOR');
  assert.equal(SEED_UNITS[5].nomor, 'H.L1-06');
  assert.equal(SEED_UNITS[5].lokasi, 'HALAMAN SAMPING GEDUNG MHKN (GENSET)');
  assert.equal(SEED_UNITS[20].nomor, 'H.R-21');
  assert.equal(SEED_UNITS[20].lantai, 'ROOFTOP');
  assert.equal(SEED_UNITS[21].nomor, 'H.R-22');
  assert.ok(SEED_UNITS.every((u) => u.keterangan === 'LAYAK PAKAI'));
});

test('getHydrantBarcodeValue builds canonical MHKN-HYD code', () => {
  assert.equal(getHydrantBarcodeValue({ nomor: 'H.B-01' }), 'MHKN-HYD-H.B-01');
  assert.equal(getHydrantBarcodeValue({ nomor: 'H.L1-05' }), 'MHKN-HYD-H.L1-05');
});

test('extractHydrantCodeFromScan parses canonical code, URL query, and JSON payload', () => {
  assert.equal(extractHydrantCodeFromScan('MHKN-HYD-H.B-01'), 'MHKN-HYD-H.B-01');
  assert.equal(
    extractHydrantCodeFromScan('https://hse.mhkn.id/?hydrant=MHKN-HYD-H.L1-05'),
    'MHKN-HYD-H.L1-05'
  );
  assert.equal(
    extractHydrantCodeFromScan(JSON.stringify({ hydrant: 'H.R-22' })),
    'H.R-22'
  );
});

test('resolveHydrantFromBarcode matches canonical barcode, raw nomor, URL, and compact code', () => {
  assert.equal(resolveHydrantFromBarcode('MHKN-HYD-H.B-01', SEED_UNITS)?.nomor, 'H.B-01');
  assert.equal(
    resolveHydrantFromBarcode('H.L1-06', SEED_UNITS)?.lokasi,
    'HALAMAN SAMPING GEDUNG MHKN (GENSET)'
  );
  assert.equal(
    resolveHydrantFromBarcode('https://portal.mhkn.local/?hydrant=H.R-21', SEED_UNITS)?.lantai,
    'ROOFTOP'
  );
  assert.equal(resolveHydrantFromBarcode('hb01', SEED_UNITS)?.nomor, 'H.B-01');
  assert.equal(resolveHydrantFromBarcode('MHKN-APAR-AB-01', SEED_UNITS), null);
});

test('createInitialAparSpareSeed loads official APAR Cadangan (Gracia) inventory totaling 57 units', () => {
  const spare = createInitialAparSpareSeed();
  assert.equal(spare.length, 5);
  assert.equal(
    spare.reduce((sum, e) => sum + e.jumlah, 0),
    57
  );
  assert.equal(
    spare.filter((e) => e.keterangan === 'ISI').reduce((sum, e) => sum + e.jumlah, 0),
    50
  );
  assert.equal(
    spare.filter((e) => e.keterangan === 'RUSAK').reduce((sum, e) => sum + e.jumlah, 0),
    7
  );
  assert.ok(spare.every((e) => e.posisi === 'GWT BASEMEN' && e.expDate === '27-Feb-28'));

  const report = buildAparSpareInventoryReport(spare, 'Dedi Handoko');
  assert.equal(report.rows.length, 6); // 5 items + TOTAL row
  assert.equal(report.rows[5][5], '57');
  assert.equal(report.signatories?.[0]?.role, 'Unit Head HSE');
});
