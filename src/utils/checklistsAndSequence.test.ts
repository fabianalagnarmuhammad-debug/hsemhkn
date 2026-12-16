import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialAparSeed } from '../data/aparSeed';
import { createInitialEyeWashSeed } from '../data/eyeWashSeed';
import { createInitialHydrantSeed } from '../data/hydrantConfig';
import { createInitialKotakK3Seed } from '../data/kotakK3Seed';
import { createInitialKotakP3kSeed } from '../data/kotakP3kSeed';
import { createInitialSeedPayload } from '../data/seedData';
import { allocateNextDocumentCode, extractTrailingSequenceNumber } from './docSequence';
import {
  buildEyeWashInspectionCardReport,
  buildKotakK3InspectionCardReport,
  buildKotakP3kInspectionCardReport,
} from './exportHelpers';
import {
  EYE_WASH_CHECKLIST_ITEMS,
  EYE_WASH_DOC_CODE,
  computeEyeWashInspectionSummary,
  getEyeWashBarcodeValue,
  resolveEyeWashFromBarcode,
} from './eyeWashBarcode';
import { computeChecklistInspectionProgress } from './hseAnalytics';
import {
  KOTAK_K3_CHECKLIST_DOC_CODE,
  KOTAK_K3_STANDARD_EQUIPMENT_LIST,
  computeKotakK3InspectionSummary,
  getKotakK3BarcodeValue,
  resolveKotakK3FromBarcode,
} from './kotakK3Barcode';
import {
  KOTAK_P3K_TYPE_A_ITEMS,
  computeKotakP3kInspectionSummary,
  getKotakP3kBarcodeValue,
  resolveKotakP3kFromBarcode,
} from './kotakP3kBarcode';

const aparUnits = createInitialAparSeed();
const hydrantUnits = createInitialHydrantSeed();
const kotakK3Units = createInitialKotakK3Seed();
const kotakP3kUnits = createInitialKotakP3kSeed();
const eyeWashUnits = createInitialEyeWashSeed();
const records = createInitialSeedPayload().records;

test('allocateNextDocumentCode increments monotonically and survives deletions', () => {
  const counters: Record<string, number> = {};
  const existing = ['INC-2026-001', 'INC-2026-004'];

  const first = allocateNextDocumentCode(counters, 'INC-2026', 'INC-2026-', existing, 3);
  assert.equal(first, 'INC-2026-005');
  assert.equal(counters['INC-2026'], 5);

  // Even if all previous documents are deleted from active list, counter keeps growing
  const second = allocateNextDocumentCode(counters, 'INC-2026', 'INC-2026-', [], 3);
  assert.equal(second, 'INC-2026-006');
  assert.equal(extractTrailingSequenceNumber(second, 'INC-2026-'), 6);
});

test('Kotak K3 barcode system covers 9 official items and resolves QR codes', () => {
  assert.equal(KOTAK_K3_STANDARD_EQUIPMENT_LIST.length, 9);
  assert.equal(KOTAK_K3_CHECKLIST_DOC_CODE, 'MHKN/K3/030/2025-00');
  assert.deepEqual(
    KOTAK_K3_STANDARD_EQUIPMENT_LIST.map((i) => `${i.cardLabel}:${i.unitLabel}`),
    [
      'Helm Merah:1 pcs',
      'Helm Orange:1 pcs',
      'Helm Kuning:1 pcs',
      'Helm Biru:1 pcs',
      'Helm Putih:2 pcs',
      'Fire Blanket:1 pcs',
      'Head Lamp:1 pcs',
      'Kampak:1 pcs',
      'Masker Respirator:2 pcs',
    ]
  );

  const sample = kotakK3Units[0];
  const code = getKotakK3BarcodeValue(sample);
  assert.match(code, /^MHKN-KK3-/);
  assert.equal(resolveKotakK3FromBarcode(code, kotakK3Units)?.id, sample.id);
  assert.equal(
    resolveKotakK3FromBarcode(`https://hse.mhkn.local/?kotakk3=${encodeURIComponent(code)}`, kotakK3Units)?.id,
    sample.id
  );
  // Official physical card code format "K3 L1-03"
  assert.equal(resolveKotakK3FromBarcode('K3 L1-03', kotakK3Units)?.nomor, 'KK3-L1-03');

  const summary = computeKotakK3InspectionSummary(kotakK3Units);
  assert.equal(summary.total, kotakK3Units.length);
  assert.ok(summary.inspectedCount > 0 && summary.percentage > 0);
});

test('Kotak P3K Type A barcode system covers 19 official items and resolves QR codes', () => {
  assert.equal(KOTAK_P3K_TYPE_A_ITEMS.length, 19);
  const sample = kotakP3kUnits[0];
  const code = getKotakP3kBarcodeValue(sample);
  assert.match(code, /^MHKN-P3K-/);
  assert.equal(resolveKotakP3kFromBarcode(code, kotakP3kUnits)?.id, sample.id);
  assert.equal(resolveKotakP3kFromBarcode(sample.nomor, kotakP3kUnits)?.id, sample.id);

  const summary = computeKotakP3kInspectionSummary(kotakP3kUnits);
  assert.equal(summary.total, kotakP3kUnits.length);
  assert.ok(summary.inspectedCount > 0 && summary.percentage > 0);
});

test('Eye Wash & Body Washer barcode system covers 6 official items and distinguishes EW vs BW', () => {
  assert.equal(EYE_WASH_CHECKLIST_ITEMS.length, 6);
  assert.equal(EYE_WASH_DOC_CODE, 'FRM/MHG/FGA/004-01');
  assert.equal(eyeWashUnits.length, 6);

  const setShowerUnit = eyeWashUnits.find((u) => u.equipmentType === 'Set Eye & Shower Emergency');
  const ewUnit = eyeWashUnits.find((u) => u.equipmentType === 'Eye Wash');
  assert.ok(setShowerUnit && ewUnit);

  const setShowerCode = getEyeWashBarcodeValue(setShowerUnit);
  const ewCode = getEyeWashBarcodeValue(ewUnit);
  const bwCode = getEyeWashBarcodeValue({ nomor: 'BW-01', equipmentType: 'Body Washer' });
  assert.match(setShowerCode, /^MHKN-EW-/);
  assert.match(ewCode, /^MHKN-EW-/);
  assert.match(bwCode, /^MHKN-BW-/);
  assert.equal(resolveEyeWashFromBarcode(setShowerCode, eyeWashUnits)?.id, setShowerUnit.id);
  assert.equal(resolveEyeWashFromBarcode(ewCode, eyeWashUnits)?.id, ewUnit.id);

  const summary = computeEyeWashInspectionSummary(eyeWashUnits);
  assert.equal(summary.total, 6);
  assert.ok(summary.inspectedCount > 0 && summary.percentage > 0);
});

test('Dashboard checklist inspection progress returns all 8 checklist categories with valid percentages', () => {
  const progress = computeChecklistInspectionProgress({
    aparUnits,
    hydrantUnits,
    kotakK3Units,
    kotakP3kUnits,
    eyeWashUnits,
    records,
  });

  assert.equal(progress.items.length, 8);
  assert.ok(progress.overallPercentage >= 0 && progress.overallPercentage <= 100);
  for (const item of progress.items) {
    assert.ok(item.percentage >= 0 && item.percentage <= 100);
    assert.ok(item.inspected <= item.total);
  }
  assert.ok(progress.items.some((p) => p.id === 'kotak_k3'));
  assert.ok(progress.items.some((p) => p.id === 'kotak_p3k'));
  assert.ok(progress.items.some((p) => p.id === 'eye_wash'));
});

test('Official inspection card exports standardize HSE head signatory role as Unit Head HSE', () => {
  const k3Report = buildKotakK3InspectionCardReport(kotakK3Units[0], 'Dedi Handoko');
  const p3kReport = buildKotakP3kInspectionCardReport(kotakP3kUnits[0], 'Dedi Handoko');
  const ewReport = buildEyeWashInspectionCardReport(eyeWashUnits[0], 'Nov', 'Dedi Handoko');

  assert.ok(k3Report.signatories?.some((s) => s.role === 'Unit Head HSE'));
  assert.ok(p3kReport.signatories?.some((s) => s.role === 'Unit Head HSE'));
  assert.ok(ewReport.signatories?.some((s) => s.role === 'Unit Head HSE'));
});
