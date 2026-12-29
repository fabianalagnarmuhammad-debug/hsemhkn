import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDrillScore,
  computeHvaRelativeRisk,
  createInitialEmergencyDisasterSubRecords,
  encodeHvaScoresToChecklist,
  extractHvaScoresFromRecord,
  isDisasterDrillRecord,
  isHvaRecord,
  DISASTER_DRILL_CATEGORIES,
  resolveDisasterDrillCategory,
  resolveHvaScope,
} from '../data/emergencyDisasterConfig';
import { createInitialSeedPayload } from '../data/seedData';
import {
  buildDisasterDrillArchiveReport,
  buildHvaMatrixReport,
  buildSingleDisasterDrillReport,
  buildSingleHvaReport,
} from './exportHelpers';

test('Penanganan Kedaruratan Bencana seeds populate HVA Internal/Eksternal and Disaster Drill cleanly', () => {
  const { records } = createInitialSeedPayload();
  const emgRecords = records.filter((r) => r.moduleId === 'k3_kedaruratan_bencana');

  const hva = emgRecords.filter(isHvaRecord);
  const drills = emgRecords.filter(isDisasterDrillRecord);

  assert.equal(hva.length, 6); // rec-emg-02 + 5 HVA matrix seeds
  assert.equal(drills.length, 4); // rec-emg-01 + 3 Wabah/Code Green/Code Yellow drill seeds

  const subIds = createInitialEmergencyDisasterSubRecords().map((r) => r.id);
  assert.equal(new Set(subIds).size, subIds.length);
});

test('Kaiser HVA Relative Risk formula and checklist round-trip work accurately', () => {
  const highRisk = computeHvaRelativeRisk({
    probability: 3,
    humanImpact: 3,
    propertyImpact: 3,
    businessImpact: 3,
    preparedness: 1,
    internalResponse: 1,
    externalResponse: 2,
  });
  // (3/3) * (13/18) * 100 = 72.22 -> 72%
  assert.equal(highRisk.relativeRiskPct, 72);
  assert.equal(highRisk.riskLevel, 'Kritis');

  const encoded = encodeHvaScoresToChecklist({
    probability: 2,
    humanImpact: 3,
    propertyImpact: 1,
    businessImpact: 2,
    preparedness: 1,
    internalResponse: 2,
    externalResponse: 1,
  });
  const decoded = extractHvaScoresFromRecord({
    id: 'test-hva',
    code: 'HVA-TEST',
    moduleId: 'k3_kedaruratan_bencana',
    branch: 'K3',
    subCategory: 'HVA',
    title: 'Test',
    location: 'IGD',
    date: '2026-11-26',
    status: 'Sesuai',
    pic: 'Admin',
    checklist: encoded,
    createdAt: '2026-11-26T00:00:00.000Z',
    createdBy: 'Admin',
  });
  assert.deepEqual(decoded, {
    probability: 2,
    humanImpact: 3,
    propertyImpact: 1,
    businessImpact: 2,
    preparedness: 1,
    internalResponse: 2,
    externalResponse: 1,
  });
});

test('HVA & Disaster Drill classifiers and export builders omit summaryMetrics boxes', () => {
  const seeds = createInitialEmergencyDisasterSubRecords();
  const byId = Object.fromEntries(seeds.map((r) => [r.id, r]));

  assert.equal(resolveHvaScope(byId['rec-emg-hva-01']), 'Eksternal');
  assert.equal(resolveHvaScope(byId['rec-emg-hva-03']), 'Internal');
  assert.equal(
    resolveDisasterDrillCategory(byId['rec-emg-drill-wabah-01']),
    'Simulasi Penanggulangan Wabah / KLB'
  );
  assert.equal(computeDrillScore(byId['rec-emg-drill-mci-01'].checklist).passed, 5);

  const reports = [
    buildHvaMatrixReport(seeds.filter(isHvaRecord), 'Admin HSE'),
    buildSingleHvaReport(byId['rec-emg-hva-01'], 'Admin HSE'),
    buildDisasterDrillArchiveReport(seeds.filter(isDisasterDrillRecord), 'Admin HSE'),
    buildSingleDisasterDrillReport(byId['rec-emg-drill-wabah-01'], 'Admin HSE'),
  ];

  for (const rep of reports) {
    assert.deepEqual(rep.summaryMetrics, []);
    assert.ok(rep.rows.length > 0);
    assert.equal(rep.signatories?.length, 2);
  }
});


test('disaster drill categories include Pelatihan Tim Tanggap Darurat dan Evakuasi', () => {
  assert.ok(
    DISASTER_DRILL_CATEGORIES.includes('Pelatihan Tim Tanggap Darurat dan Evakuasi')
  );
  const seeds = createInitialEmergencyDisasterSubRecords();
  const pelatihan = {
    ...seeds[0],
    documentRef: 'Pelatihan Tim Tanggap Darurat dan Evakuasi',
    title: 'Pelatihan Tim Tanggap Darurat dan Evakuasi Gedung Utama',
    flowDetail: 'Pelatihan Tim Tanggap Darurat dan Evakuasi',
  };
  // Tidak tertelan kategori Simulasi Gempa Bumi & Evakuasi (Code Green).
  assert.equal(
    resolveDisasterDrillCategory(pelatihan),
    'Pelatihan Tim Tanggap Darurat dan Evakuasi'
  );
});
