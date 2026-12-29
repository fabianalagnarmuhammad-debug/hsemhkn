import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORK_ACCIDENT_2026_TOTAL_WORKERS,
  createOfficialWorkAccident2026Seed,
} from '../data/workAccident2026Seed';
import {
  buildWorkAccidentStats2026Report,
  buildWorkAccidentVictimListReport,
} from './exportHelpers';
import {
  computeWorkAccident2026Stats,
  resolveAccidentSeverityCode,
  resolveWorkerName,
} from './workAccidentStats';

test('official 2026 MHKN P2K3 (Komite K3) seed matches Laporan Statistik Kecelakaan Kerja 2026 totals and percentages', () => {
  const incidents = createOfficialWorkAccident2026Seed();
  assert.equal(incidents.length, 9);

  const stats = computeWorkAccident2026Stats(incidents, WORK_ACCIDENT_2026_TOTAL_WORKERS);
  assert.equal(stats.totalWorkers, 504);
  assert.equal(stats.totalVictims, 9);
  assert.equal(stats.lrCount, 7);
  assert.equal(stats.lbCount, 1);
  assert.equal(stats.mCount, 1);

  assert.equal(stats.lrPctLabel, '1,39%');
  assert.equal(stats.lbPctLabel, '0,20%');
  assert.equal(stats.mPctLabel, '0,20%');
  assert.equal(stats.totalPctLabel, '1,79%');
  assert.equal(stats.totalLostTimeHours, 368); // 256 + 112
});

test('monthly breakdown matches Jan-Des 2026 table verbatim', () => {
  const stats = computeWorkAccident2026Stats(createOfficialWorkAccident2026Seed());
  assert.equal(stats.monthlyRows.length, 12);

  const byMonth = Object.fromEntries(stats.monthlyRows.map((r) => [r.monthUpper, r]));

  assert.equal(byMonth['JANUARI'].total, 0);
  assert.equal(byMonth['FEBRUARI'].lb, 1);
  assert.equal(byMonth['FEBRUARI'].totalPctLabel, '0,20%');
  assert.equal(byMonth['MARET'].total, 0);
  assert.equal(byMonth['APRIL'].lr, 1);
  assert.equal(byMonth['APRIL'].totalPctLabel, '0,20%');
  assert.equal(byMonth['MEI'].total, 0);
  assert.equal(byMonth['JUNI'].lr, 2);
  assert.equal(byMonth['JUNI'].totalPctLabel, '0,40%');
  assert.equal(byMonth['JULI'].lr, 1);
  assert.equal(byMonth['AGUSTUS'].m, 1);
  assert.equal(byMonth['AGUSTUS'].mPctLabel, '0,20%');
  assert.equal(byMonth['SEPTEMBER'].lr, 2);
  assert.equal(byMonth['SEPTEMBER'].totalPctLabel, '0,40%');
  assert.equal(byMonth['OKTOBER'].total, 0);
  assert.equal(byMonth['NOVEMBER'].lr, 1);
  assert.equal(byMonth['DESEMBER'].total, 0);
});

test('jabatan and jenis kejadian summaries match official P2K3 (Komite K3) 2026 breakdowns', () => {
  const stats = computeWorkAccident2026Stats(createOfficialWorkAccident2026Seed());

  const roleMap = Object.fromEntries(stats.roleSummary.map((r) => [r.label, r.count]));
  assert.deepEqual(roleMap, {
    Perawat: 3,
    Farmasi: 2,
    'GP MCU': 1,
    HC: 1,
    Laboratorium: 1,
    'Staf ICA IPD': 1,
  });

  const eventMap = Object.fromEntries(stats.eventTypeSummary.map((e) => [e.label, e.count]));
  assert.deepEqual(eventMap, {
    'Kecelakaan lalu lintas (berangkat/pulang dinas)': 3,
    'Tertusuk jarum': 3,
    'Terjatuh / terpeleset': 2,
    'Cedera saat kegiatan outing (terkena karang)': 1,
  });

  // Verify chronological ordering matches Daftar Korban 1..9
  assert.deepEqual(
    stats.chronologicalCases.map((c) => resolveWorkerName(c)),
    [
      'Priskila Marselia',
      'Andau',
      'Umil Ikrimah',
      'M Irvan Nur Kholis',
      'Bibit Slamet Yulriadi',
      'Sukma Yanti',
      'Mellie Arianie',
      'Fitrianna',
      'Meyline Widyastuti',
    ]
  );

  assert.deepEqual(
    stats.chronologicalCases.map((c) => resolveAccidentSeverityCode(c)),
    ['LB', 'LR', 'LR', 'LR', 'LR', 'M', 'LR', 'LR', 'LR']
  );
});

test('P2K3 (Komite K3) 2026 export reports include 12-month rows, victim list, and Unit Head HSE signatory', () => {
  const incidents = createOfficialWorkAccident2026Seed();

  const statsReport = buildWorkAccidentStats2026Report(incidents, 'Dedi Handoko');
  assert.equal(statsReport.rows.length, 13); // 12 months + TOTAL
  assert.equal(statsReport.rows[12][0], 'TOTAL');
  assert.equal(statsReport.rows[12][5], '9');
  assert.equal(statsReport.rows[12][9], '1,79%');
  assert.equal(statsReport.signatories?.[0]?.role, 'Unit Head HSE');
  assert.equal(statsReport.signatories?.[1]?.role, 'Kadep FMSGA');

  const victimReport = buildWorkAccidentVictimListReport(incidents, 'Dedi Handoko');
  assert.equal(victimReport.rows.length, 9);
  assert.equal(victimReport.rows[0][1], 'Priskila Marselia');
  assert.equal(victimReport.rows[0][5], 'LB');
  assert.equal(victimReport.rows[5][1], 'Sukma Yanti');
  assert.equal(victimReport.rows[5][5], 'M');
  assert.equal(victimReport.rows[8][1], 'Meyline Widyastuti');
  assert.equal(victimReport.signatories?.[0]?.role, 'Unit Head HSE');
});
