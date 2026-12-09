import assert from 'node:assert/strict';
import test from 'node:test';
import type { AparUnit } from '../types/hse';
import {
  extractAparCodeFromScan,
  getAparBarcodeValue,
  resolveAparFromBarcode,
} from './aparBarcode';

const SAMPLE_UNITS: AparUnit[] = [
  {
    id: 'apar-1',
    no: 1,
    nomor: 'APAR.B.01',
    lantai: 'BASEMENT',
    posisi: 'RUANG GENSET',
    jenis: 'CO2',
    kapasitasKg: 6.8,
    refillDate: '27/02/2026',
    expDate: '27-Feb-28',
    pic: 'Dedi Handoko',
    year: 2026,
    inspections: {},
  },
  {
    id: 'apar-12',
    no: 12,
    nomor: 'APAR.L2.04',
    lantai: 'LANTAI 2',
    posisi: 'KORIDOR MRI',
    jenis: 'WATER SPRAY',
    kapasitasKg: 6,
    refillDate: '27/02/2026',
    expDate: '27-Feb-28',
    pic: 'Dedi Handoko',
    year: 2026,
    inspections: {},
  },
];

test('getAparBarcodeValue builds canonical MHKN-APAR code', () => {
  assert.equal(getAparBarcodeValue(SAMPLE_UNITS[0]), 'MHKN-APAR-APAR.B.01');
  assert.equal(getAparBarcodeValue(SAMPLE_UNITS[1]), 'MHKN-APAR-APAR.L2.04');
});

test('extractAparCodeFromScan parses canonical code, URL query, and JSON payload', () => {
  assert.equal(extractAparCodeFromScan('MHKN-APAR-APAR.B.01'), 'MHKN-APAR-APAR.B.01');
  assert.equal(
    extractAparCodeFromScan('https://portal.mhkn.id/?apar=MHKN-APAR-APAR.L2.04'),
    'MHKN-APAR-APAR.L2.04'
  );
  assert.equal(
    extractAparCodeFromScan('{"code":"MHKN-APAR-APAR.B.01"}'),
    'MHKN-APAR-APAR.B.01'
  );
  assert.equal(extractAparCodeFromScan('apar.b.01'), 'APAR.B.01');
});

test('resolveAparFromBarcode matches exact barcode, raw nomor, URL, and compact code', () => {
  assert.equal(resolveAparFromBarcode('MHKN-APAR-APAR.B.01', SAMPLE_UNITS)?.id, 'apar-1');
  assert.equal(resolveAparFromBarcode('APAR.L2.04', SAMPLE_UNITS)?.id, 'apar-12');
  assert.equal(
    resolveAparFromBarcode('https://hse.mhkn.local/?apar=APAR.L2.04', SAMPLE_UNITS)?.id,
    'apar-12'
  );
  assert.equal(resolveAparFromBarcode('APARB01', SAMPLE_UNITS)?.id, 'apar-1');
  assert.equal(resolveAparFromBarcode('TIDAK-ADA-99', SAMPLE_UNITS), null);
});
