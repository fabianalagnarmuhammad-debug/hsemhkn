import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMBAH_B3_CHECKLIST_GROUPS,
  LIMBAH_B3_CHECKLIST_TEMPLATE,
  computeLimbahB3ChecklistCompliance,
  computeLimbahB3Summary,
  createDefaultLimbahB3Checklist,
  createInitialLimbahB3SeedRecords,
  evaluateLimbahB3StorageLimit,
  getRecommendedMaxStorageDays,
  isLimbahB3ChecklistRecord,
  isLimbahB3MonitoringRecord,
} from '../data/limbahB3Config';
import type { HseRecord } from '../types/hse';
import {
  buildLimbahB3ChecklistReport,
  buildLimbahB3MonitoringReport,
  buildSingleLimbahB3ChecklistReport,
} from './exportHelpers';

test('createInitialLimbahB3SeedRecords provides monitoring and checklist records with zero Menunggu Verifikasi', () => {
  const seeds = createInitialLimbahB3SeedRecords();
  assert.equal(seeds.length, 7);
  const monitoring = seeds.filter(isLimbahB3MonitoringRecord);
  const checklists = seeds.filter(isLimbahB3ChecklistRecord);
  assert.equal(monitoring.length, 5);
  assert.equal(checklists.length, 2);

  for (const rec of seeds) {
    assert.equal(rec.moduleId, 'ling_limbah_b3');
    assert.notEqual(rec.status, 'Menunggu Verifikasi');
    assert.ok(rec.b3WasteData, `Seed ${rec.id} must include b3WasteData`);
  }
});

test('evaluateLimbahB3StorageLimit classifies Aman, Mendekati Batas, Melewati Batas, and Sudah Diangkut accurately', () => {
  const base: HseRecord = {
    id: 'test-lb3',
    code: 'LB3-TEST',
    moduleId: 'ling_limbah_b3',
    branch: 'LINGKUNGAN',
    subCategory: 'lb3_pemantauan',
    title: 'Test',
    location: 'TPS B3',
    date: '2026-12-01',
    status: 'Sesuai',
    pic: 'Petugas',
    createdAt: '2026-12-01T08:00:00.000Z',
    createdBy: 'Petugas',
  };

  const aman = evaluateLimbahB3StorageLimit(
    {
      ...base,
      b3WasteData: {
        kind: 'lb3_monitoring',
        storageDate: '2026-12-01',
        maxStorageDays: 90,
        activityStage: 'Tersimpan di TPS B3',
      },
    },
    '2026-12-05'
  );
  assert.equal(aman.state, 'Aman');
  assert.equal(aman.daysStored, 4);
  assert.equal(aman.remainingDays, 86);

  const nearLimit = evaluateLimbahB3StorageLimit(
    {
      ...base,
      b3WasteData: {
        kind: 'lb3_monitoring',
        storageDate: '2026-12-04',
        maxStorageDays: 2,
        activityStage: 'Siap Diangkut',
      },
    },
    '2026-12-05'
  );
  assert.equal(nearLimit.state, 'Mendekati Batas');
  assert.equal(nearLimit.remainingDays, 1);

  const overdue = evaluateLimbahB3StorageLimit(
    {
      ...base,
      b3WasteData: {
        kind: 'lb3_monitoring',
        storageDate: '2026-12-01',
        maxStorageDays: 2,
        activityStage: 'Tersimpan di TPS B3',
      },
    },
    '2026-12-05'
  );
  assert.equal(overdue.state, 'Melewati Batas');
  assert.equal(overdue.remainingDays, -2);

  const transported = evaluateLimbahB3StorageLimit(
    {
      ...base,
      b3WasteData: {
        kind: 'lb3_monitoring',
        storageDate: '2026-11-18',
        maxStorageDays: 90,
        activityStage: 'Sudah Diangkut Pihak Ketiga',
        transportDate: '2026-11-25',
      },
    },
    '2026-12-05'
  );
  assert.equal(transported.state, 'Sudah Diangkut');
  assert.equal(transported.daysStored, 7);

  assert.equal(
    getRecommendedMaxStorageDays(
      'Infeksius (A337-1)',
      'Ruang TPS Suhu Ruang (< 25°C)'
    ),
    2
  );
  assert.equal(
    getRecommendedMaxStorageDays(
      'Infeksius (A337-1)',
      'Cold Storage (≤ 0°C / 2–8°C)'
    ),
    90
  );
});

test('computeLimbahB3ChecklistCompliance computes 10-item score and 4-pillar group scores', () => {
  assert.equal(LIMBAH_B3_CHECKLIST_TEMPLATE.length, 10);
  assert.equal(LIMBAH_B3_CHECKLIST_GROUPS.length, 4);

  const full = computeLimbahB3ChecklistCompliance(
    createDefaultLimbahB3Checklist()
  );
  assert.equal(full.passed, 10);
  assert.equal(full.total, 10);
  assert.equal(full.percent, 100);
  assert.equal(full.groupScores.length, 4);
  for (const g of full.groupScores) {
    assert.equal(g.percent, 100);
  }

  const partialList = createDefaultLimbahB3Checklist().map((item) =>
    item.id === 'lb3-2' || item.id === 'lb3-5'
      ? { ...item, checked: false, note: 'Temuan uji' }
      : item
  );
  const partial = computeLimbahB3ChecklistCompliance(partialList);
  assert.equal(partial.passed, 8);
  assert.equal(partial.percent, 80);
  assert.equal(partial.findings.length, 2);
});

test('computeLimbahB3Summary aggregates volumes, storage limits, transporters, and checklist compliance', () => {
  const seeds = createInitialLimbahB3SeedRecords();
  const summary = computeLimbahB3Summary(seeds, '2026-12-05');

  assert.equal(summary.monitoringCount, 5);
  assert.equal(summary.checklistCount, 2);
  assert.equal(summary.totalGenerationKg, 2082.7);
  assert.equal(summary.currentStoredTpsKg, 124.3);
  assert.equal(summary.totalTransportedKg, 1958.4);
  assert.equal(summary.manifestCount, 2);
  assert.equal(summary.safeStorageCount, 2);
  assert.equal(summary.nearLimitStorageCount, 1);
  assert.equal(summary.overdueStorageCount, 0);
  assert.equal(summary.avgChecklistCompliancePct, 90);
  assert.equal(summary.transporterSummaries.length, 2);
  assert.equal(summary.transporterSummaries[0].transporterName, 'PT Jasa Medivest');
});

test('Limbah B3 export builders enforce summaryMetrics: [], aligned columns, and 2 MHKN signatories', () => {
  const seeds = createInitialLimbahB3SeedRecords();

  const monReport = buildLimbahB3MonitoringReport(
    seeds,
    'Admin HSE',
    '2026-12-05'
  );
  assert.deepEqual(monReport.summaryMetrics, []);
  assert.equal(monReport.signatories?.length, 2);
  assert.equal(monReport.rows.length, 6); // 5 monitoring records + TOTAL row
  for (const row of monReport.rows) {
    assert.equal(row.length, monReport.headers.length);
  }

  const chkReport = buildLimbahB3ChecklistReport(seeds, 'Admin HSE');
  assert.deepEqual(chkReport.summaryMetrics, []);
  assert.equal(chkReport.signatories?.length, 2);
  assert.equal(chkReport.rows.length, 2);
  for (const row of chkReport.rows) {
    assert.equal(row.length, chkReport.headers.length);
  }

  const singleChk = buildSingleLimbahB3ChecklistReport(seeds[6], 'Admin HSE');
  assert.deepEqual(singleChk.summaryMetrics, []);
  assert.equal(singleChk.signatories?.length, 2);
  assert.equal(singleChk.rows.length, 11); // 10 items + TOTAL row
  for (const row of singleChk.rows) {
    assert.equal(row.length, singleChk.headers.length);
  }
});
