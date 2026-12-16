import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialInventorySubRecords,
  isSpillKitInventoryRecord,
} from '../data/inventoryConfig';
import {
  extractSpillKitCodeFromScan,
  getSpillKitBarcodeValue,
  resolveSpillKitFromBarcode,
} from './spillKitBarcode';

test('getSpillKitBarcodeValue preserves MHKN-SPK prefix and normalizes custom Spill Kit codes', () => {
  assert.equal(
    getSpillKitBarcodeValue({
      code: 'MHKN-SPK-LAB-02',
      inventoryData: { kind: 'inventory_spill_kit', category: 'SPILL_KIT', assetCode: 'MHKN-SPK-LAB-02' },
    }),
    'MHKN-SPK-LAB-02'
  );
  assert.equal(
    getSpillKitBarcodeValue({
      code: 'IGD-01',
      inventoryData: { kind: 'inventory_spill_kit', category: 'SPILL_KIT', assetCode: 'SPK-IGD-01' },
    }),
    'MHKN-SPK-IGD-01'
  );
});

test('extractSpillKitCodeFromScan parses raw Code-128, URL deep-link, and JSON QR payloads', () => {
  assert.equal(extractSpillKitCodeFromScan('  mhkn-spk-lab-02 '), 'MHKN-SPK-LAB-02');
  assert.equal(
    extractSpillKitCodeFromScan('https://hse.mhkn.id/?spillkit=MHKN-SPK-IGD-01'),
    'MHKN-SPK-IGD-01'
  );
  assert.equal(
    extractSpillKitCodeFromScan('{"spillkit":"MHKN-SPK-OK-03"}'),
    'MHKN-SPK-OK-03'
  );
  assert.equal(extractSpillKitCodeFromScan(''), '');
});

test('resolveSpillKitFromBarcode resolves exact codes, URLs, JSON QR, and shorthand suffix', () => {
  const spillKits = createInitialInventorySubRecords().filter(isSpillKitInventoryRecord);
  assert.equal(spillKits.length, 32);

  const byCanonical = resolveSpillKitFromBarcode('MHKN-SPK-B-01', spillKits);
  assert.equal(byCanonical?.id, 'rec-inv-spk-01');

  const byUrl = resolveSpillKitFromBarcode('https://mhkn.local/?spillkit=MHKN-SPK-B-01', spillKits);
  assert.equal(byUrl?.id, 'rec-inv-spk-01');

  const byJson = resolveSpillKitFromBarcode('{"spillkit":"MHKN-SPK-L1-01"}', spillKits);
  assert.equal(byJson?.id, 'rec-inv-spk-04');

  const byShort = resolveSpillKitFromBarcode('B-01', spillKits);
  assert.equal(byShort?.id, 'rec-inv-spk-01');

  assert.equal(resolveSpillKitFromBarcode('UNKNOWN-999', spillKits), null);
});
