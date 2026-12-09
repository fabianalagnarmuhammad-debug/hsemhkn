import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHealthChecklistScore,
  createInitialOccupationalHealthSubRecords,
  evaluateMcuScheduleStatus,
  isInfectionRiskAreaRecord,
  isStaffInfectionExposureRecord,
  isStaffMcuRecord,
  isViolenceRiskAreaRecord,
  resolveInfectionRoute,
  resolveMcuExamType,
  resolveViolenceCategory,
} from '../data/occupationalHealthConfig';
import { createInitialSeedPayload } from '../data/seedData';
import {
  buildInfectionRiskAreaReport,
  buildStaffInfectionExposureReport,
  buildStaffMcuReport,
  buildViolenceRiskAreaReport,
} from './exportHelpers';

test('Kesehatan Kerja seed populates all 3 pillars cleanly without duplicating IDs', () => {
  const { records } = createInitialSeedPayload();
  const ohRecords = records.filter((r) => r.moduleId === 'k3_kesehatan_kerja');

  const staffInf = ohRecords.filter(isStaffInfectionExposureRecord);
  const areaInf = ohRecords.filter(isInfectionRiskAreaRecord);
  const mcu = ohRecords.filter(isStaffMcuRecord);
  const violence = ohRecords.filter(isViolenceRiskAreaRecord);

  assert.equal(staffInf.length, 3);
  assert.equal(areaInf.length, 3);
  assert.equal(mcu.length, 4); // rec-kes-01 + 3 specialized MCU seeds
  assert.equal(violence.length, 3);

  const subIds = createInitialOccupationalHealthSubRecords().map((r) => r.id);
  assert.equal(new Set(subIds).size, subIds.length);
});

test('Kesehatan Kerja classifiers and MCU schedule evaluator work accurately', () => {
  const seeds = createInitialOccupationalHealthSubRecords();
  const byId = Object.fromEntries(seeds.map((r) => [r.id, r]));

  assert.equal(resolveInfectionRoute(byId['rec-oh-inf-staff-01']), 'Bloodborne (HBV / HCV / HIV / NSI)');
  assert.equal(resolveInfectionRoute(byId['rec-oh-inf-area-01']), 'Airborne (TB / Aerosol)');
  assert.equal(resolveMcuExamType(byId['rec-oh-mcu-02']), 'Pemeriksaan Khusus (Food Handler / Gizi)');
  assert.equal(resolveViolenceCategory(byId['rec-oh-vio-01']), 'Kekerasan Fisik & Agitasi Pasien');
  assert.equal(resolveViolenceCategory(byId['rec-oh-vio-02']), 'Kekerasan Verbal & Intimidasi');
  assert.equal(resolveViolenceCategory(byId['rec-oh-vio-03']), 'Gangguan Akses & Keamanan Area');

  const score = computeHealthChecklistScore(byId['rec-oh-inf-staff-02'].checklist);
  assert.equal(score.total, 5);
  assert.equal(score.passed, 4);
  assert.equal(score.pct, 80);

  assert.equal(evaluateMcuScheduleStatus(undefined).state, 'belum_diatur');
  assert.equal(evaluateMcuScheduleStatus('2020-01-01').state, 'lewat');
  assert.equal(evaluateMcuScheduleStatus('2099-01-01').state, 'aman');
});

test('Kesehatan Kerja export builders produce empty summaryMetrics and official MHKN tables', () => {
  const seeds = createInitialOccupationalHealthSubRecords();

  const repStaff = buildStaffInfectionExposureReport(seeds.filter(isStaffInfectionExposureRecord), 'Admin HSE');
  const repArea = buildInfectionRiskAreaReport(seeds.filter(isInfectionRiskAreaRecord), 'Admin HSE');
  const repMcu = buildStaffMcuReport(seeds.filter(isStaffMcuRecord), 'Admin HSE');
  const repVio = buildViolenceRiskAreaReport(seeds.filter(isViolenceRiskAreaRecord), 'Admin HSE');

  for (const rep of [repStaff, repArea, repMcu, repVio]) {
    assert.deepEqual(rep.summaryMetrics, []);
    assert.ok(rep.rows.length >= 3);
    assert.equal(rep.signatories?.length, 2);
  }
});
