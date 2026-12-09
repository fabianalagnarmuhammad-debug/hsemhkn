import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeEnvReportAlertCount,
  computeEnvReportPlatformSummary,
  createInitialEnvReportSeedRecords,
  evaluateEnvReportReminder,
  isEnvReportSimpelRecord,
  isEnvReportSklRecord,
  resolveEnvReportData,
} from '../data/envReportConfig';
import {
  buildEnvReportSimpelSummaryReport,
  buildEnvReportSklSummaryReport,
  buildSingleEnvReportDetail,
} from './exportHelpers';

test('envReport seed records contain balanced SKL and SIMPEL entries without Menunggu Verifikasi', () => {
  const seeds = createInitialEnvReportSeedRecords();
  assert.equal(seeds.length, 6);

  const skl = seeds.filter((r) => isEnvReportSklRecord(r));
  const simpel = seeds.filter((r) => isEnvReportSimpelRecord(r));
  assert.equal(skl.length, 3);
  assert.equal(simpel.length, 3);

  for (const r of seeds) {
    assert.equal(r.moduleId, 'ling_laporan_lingkungan');
    assert.notEqual(r.status, 'Menunggu Verifikasi');
    const resolved = resolveEnvReportData(r);
    assert.ok(resolved.platform === 'SKL' || resolved.platform === 'SIMPEL');
    assert.ok((resolved.dueDate?.length ?? 0) >= 10);
  }
});

test('evaluateEnvReportReminder classifies submitted, upcoming, overdue, and scheduled states', () => {
  const seeds = createInitialEnvReportSeedRecords();
  const submittedRec = seeds.find((r) => r.id === 'rec-lap-01')!;
  const pendingSkl = seeds.find((r) => r.id === 'rec-lap-skl-03')!; // due 2026-12-18

  const remSubmitted = evaluateEnvReportReminder(submittedRec, '2026-12-05');
  assert.equal(remSubmitted.reminderState, 'Sudah di-Submit');

  const remUpcoming = evaluateEnvReportReminder(pendingSkl, '2026-12-05');
  assert.equal(remUpcoming.reminderState, 'Segera Jatuh Tempo');
  assert.equal(remUpcoming.daysDelta, 13);

  const remOverdue = evaluateEnvReportReminder(pendingSkl, '2026-12-25');
  assert.equal(remOverdue.reminderState, 'Terlambat Submit');
  assert.equal(remOverdue.daysDelta, -7);

  const remScheduled = evaluateEnvReportReminder(pendingSkl, '2026-11-01');
  assert.equal(remScheduled.reminderState, 'Terjadwal');
  assert.equal(remScheduled.daysDelta, 47);
});

test('computeEnvReportPlatformSummary and computeEnvReportAlertCount compute expected totals', () => {
  const seeds = createInitialEnvReportSeedRecords();
  const refDate = '2026-12-05';

  const sklSummary = computeEnvReportPlatformSummary(seeds, 'SKL', refDate);
  assert.equal(sklSummary.total, 3);
  assert.equal(sklSummary.submittedCount, 2);
  assert.equal(sklSummary.upcomingCount, 1);
  assert.equal(sklSummary.overdueCount, 0);
  assert.equal(sklSummary.compliancePct, 67);

  const simpelSummary = computeEnvReportPlatformSummary(seeds, 'SIMPEL', refDate);
  assert.equal(simpelSummary.total, 3);
  assert.equal(simpelSummary.submittedCount, 2);
  assert.equal(simpelSummary.upcomingCount, 1);
  assert.equal(simpelSummary.overdueCount, 0);

  const totalAlerts = computeEnvReportAlertCount(seeds, refDate);
  assert.equal(totalAlerts, 2);
});

test('envReport export builders follow universal export standard with aligned rows and 2 signatories', () => {
  const seeds = createInitialEnvReportSeedRecords();
  const sklReport = buildEnvReportSklSummaryReport(seeds, 'Dedi Handoko');
  const simpelReport = buildEnvReportSimpelSummaryReport(seeds, 'Dedi Handoko');
  const detailReport = buildSingleEnvReportDetail(seeds[0], 'Dedi Handoko');

  for (const rep of [sklReport, simpelReport, detailReport]) {
    assert.deepEqual(rep.summaryMetrics, []);
    assert.equal(rep.signatories?.length, 2);
    assert.ok(rep.rows.length > 0);
    for (const row of rep.rows) {
      assert.equal(row.length, rep.headers.length);
    }
  }

  assert.match(sklReport.title, /SKL/);
  assert.match(simpelReport.title, /SIMPEL/);
  assert.match(detailReport.title, /SIMPEL/);
});
