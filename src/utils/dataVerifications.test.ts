import assert from 'node:assert/strict';
import test from 'node:test';
import { dataVerificationKey, DATA_VERIFICATION_LABELS } from './dataVerifications';

test('kunci verifikasi data berbentuk jenis:id', () => {
  assert.equal(dataVerificationKey('incident', 'inc-1'), 'incident:inc-1');
  assert.equal(dataVerificationKey('b3-logbook', 'b3-9'), 'b3-logbook:b3-9');
});

test('semua jenis data utama memiliki label verifikasi', () => {
  for (const kind of [
    'incident',
    'record',
    'b3-logbook',
    'domestic-waste',
    'apar-unit',
    'hydrant-unit',
    'kotak-p3k-unit',
    'kotak-k3-unit',
    'eye-wash-unit',
    'sumato-unit',
    'apd-inventory',
    'tenant',
  ] as const) {
    assert.ok(DATA_VERIFICATION_LABELS[kind].length > 0, kind);
  }
});
