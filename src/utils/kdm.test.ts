import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KDM_CHECKLIST_TEMPLATE,
  KDM_HOSPITAL_AREAS,
  computeKdmAreaRecaps,
  computeKdmCompliance,
  computeKdmOverview,
  createDefaultKdmChecklist,
  createInitialKdmSeedRecords,
  inferKdmFloorZone,
  resolveKdmData,
} from '../data/kdmConfig';
import type { HseRecord } from '../types/hse';
import {
  buildKdmChecklistReport,
  buildKdmMonitoringReport,
  buildSingleKdmChecklistReport,
} from './exportHelpers';

test('createInitialKdmSeedRecords provides structured KDM records with zero Menunggu Verifikasi', () => {
  const seeds = createInitialKdmSeedRecords();
  assert.equal(seeds.length, 6);
  for (const rec of seeds) {
    assert.equal(rec.moduleId, 'ling_kdm');
    assert.notEqual(rec.status, 'Menunggu Verifikasi');
    assert.ok(rec.kdmData, `Seed ${rec.id} should include structured kdmData`);
    assert.equal(rec.checklist?.length, KDM_CHECKLIST_TEMPLATE.length);
  }
});

test('computeKdmCompliance accurately computes passed count, percent, and findings', () => {
  const defaultList = createDefaultKdmChecklist();
  const full = computeKdmCompliance(defaultList);
  assert.equal(full.passed, 6);
  assert.equal(full.total, 6);
  assert.equal(full.percent, 100);
  assert.equal(full.findings.length, 0);

  const partial = defaultList.map((item, idx) =>
    idx === 2 || idx === 4
      ? { ...item, checked: false, note: 'Temuan uji' }
      : item
  );
  const res = computeKdmCompliance(partial);
  assert.equal(res.passed, 4);
  assert.equal(res.total, 6);
  assert.equal(res.percent, 67);
  assert.equal(res.findings.length, 2);
});

test('resolveKdmData falls back cleanly for legacy records without kdmData', () => {
  const legacy: HseRecord = {
    id: 'legacy-kdm',
    code: 'KDM-LEGACY',
    moduleId: 'ling_kdm',
    branch: 'LINGKUNGAN',
    subCategory: 'kdm_pemantauan',
    title: 'Legacy KDM',
    location: 'Area Parkir, Pos Security & Basement',
    date: '2026-11-20',
    status: 'Perlu Tindak Lanjut',
    pic: 'Petugas A',
    checklist: [
      { id: 'kdm-1', label: 'Aktivitas merokok', checked: true },
      { id: 'kdm-2', label: 'Bau asap', checked: false, note: 'Bau asap' },
      { id: 'kdm-3', label: 'Puntung', checked: false, note: 'Ditemukan 4 puntung rokok' },
      { id: 'kdm-4', label: 'Asbak', checked: true },
      { id: 'kdm-5', label: 'Rambu', checked: false, note: 'Pudar' },
      { id: 'kdm-6', label: 'Iklan', checked: true },
    ],
    createdAt: '2026-11-20T08:00:00.000Z',
    createdBy: 'Petugas A',
  };

  const resolved = resolveKdmData(legacy);
  assert.equal(resolved.floorZone, 'Basement & Parkir');
  assert.equal(resolved.signageStatus, 'Perlu Perbaikan / Pudar');
  assert.equal(resolved.violationCount, 1);
  assert.equal(resolved.cigaretteButtCount, 4);
  assert.equal(resolved.followUpStatus, 'Menunggu Tindak Lanjut');
  assert.equal(inferKdmFloorZone('Poliklinik Rawat Jalan Lt. 2–3'), 'Lantai 2–3');
});

test('computeKdmAreaRecaps and computeKdmOverview aggregate Pemantauan area compliance accurately', () => {
  const seeds = createInitialKdmSeedRecords();
  const recaps = computeKdmAreaRecaps(seeds);
  assert.equal(recaps.length, KDM_HOSPITAL_AREAS.length);

  const tangga = recaps.find((a) =>
    a.location.includes('Tangga Darurat')
  );
  assert.ok(tangga);
  assert.equal(tangga.complianceState, 'Perlu Tindak Lanjut');
  assert.equal(tangga.signageStatus, 'Perlu Perbaikan / Pudar');
  assert.equal(tangga.totalViolations, 1);
  assert.equal(tangga.totalCigaretteButts, 5);

  const lobby = recaps.find((a) => a.location.includes('Lobby Utama'));
  assert.ok(lobby);
  assert.equal(lobby.complianceState, 'Patuh');
  assert.equal(lobby.latestCompliancePct, 100);

  const overview = computeKdmOverview(seeds);
  assert.equal(overview.totalInspections, 6);
  assert.equal(overview.monitoredAreas, 6);
  assert.equal(overview.compliantAreas, 4);
  assert.equal(overview.attentionAreas, 2);
  assert.equal(overview.signageGoodAreas, 5);
  assert.equal(overview.signageIssueAreas, 1);
  assert.equal(overview.totalViolations, 1);
  assert.equal(overview.totalCigaretteButts, 8);
  assert.equal(overview.openFollowUpCount, 2);
});

test('KDM export builders enforce summaryMetrics: [], aligned rows, and 2 MHKN signatories', () => {
  const seeds = createInitialKdmSeedRecords();

  const monitoringReport = buildKdmMonitoringReport(seeds, 'Admin HSE');
  assert.deepEqual(monitoringReport.summaryMetrics, []);
  assert.equal(monitoringReport.signatories?.length, 2);
  assert.equal(monitoringReport.rows.length, 6);
  for (const row of monitoringReport.rows) {
    assert.equal(row.length, monitoringReport.headers.length);
  }

  const checklistReport = buildKdmChecklistReport(seeds, 'Admin HSE');
  assert.deepEqual(checklistReport.summaryMetrics, []);
  assert.equal(checklistReport.signatories?.length, 2);
  assert.equal(checklistReport.rows.length, 6);
  for (const row of checklistReport.rows) {
    assert.equal(row.length, checklistReport.headers.length);
  }

  const singleReport = buildSingleKdmChecklistReport(seeds[3], 'Admin HSE');
  assert.deepEqual(singleReport.summaryMetrics, []);
  assert.equal(singleReport.signatories?.length, 2);
  assert.equal(singleReport.rows.length, 7); // 6 items + TOTAL row
  for (const row of singleReport.rows) {
    assert.equal(row.length, singleReport.headers.length);
  }
});
