import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialDomesticWasteSeed } from '../data/domesticWasteSeed';
import { createInitialSeedPayload } from '../data/seedData';
import {
  computeDomesticWasteMonthComparison,
  computeDomesticWasteMonthlyTrend,
  computeExecutiveSummary,
  computeP2K3ReminderStatus,
  computePestControlTrend,
  computeScheduleComparison,
  computeWaterLimbahTrend,
  filterRecords,
  generateCsvContent,
  sanitizeCsvCell,
} from './hseAnalytics';

test('computeExecutiveSummary calculates compliance rates and pending verifications accurately', () => {
  const { records, incidents } = createInitialSeedPayload();
  const summary = computeExecutiveSummary(records, incidents, '2026-11-26');

  assert.equal(summary.totalRecords, records.length);
  assert.equal(summary.totalIncidents, 9);
  assert.equal(summary.openIncidents, 3); // kk-2026-07, kk-2026-08, kk-2026-09
  assert.ok(summary.complianceRate > 0 && summary.complianceRate <= 100);
  assert.equal(summary.p2k3OverdueCount, 1); // P2K3-RPT-2026-11 due 2026-11-24
  assert.equal(summary.p2k3UpcomingCount, 1); // P2K3-2026-Q4 due 2026-12-10
  // Pending verifications: 3 on kk-2026-09 (HC, PPI, QR) + 1 on kk-2026-08 (HC) + 1 on kk-2026-07 (HC) + 4 records with 'Menunggu Verifikasi'
  assert.equal(summary.pendingVerifications, 9);
});

test('computeP2K3ReminderStatus classifies submitted, overdue, and upcoming reports correctly', () => {
  const { records } = createInitialSeedPayload();
  const reminders = computeP2K3ReminderStatus(records, '2026-11-26');

  assert.equal(reminders.length, 3);
  const byCode = Object.fromEntries(reminders.map((r) => [r.code, r]));
  assert.equal(byCode['P2K3-2026-Q3'].reminderState, 'Sudah di-Submit');
  assert.equal(byCode['P2K3-RPT-2026-11'].reminderState, 'Terlambat Submit');
  assert.equal(byCode['P2K3-2026-Q4'].reminderState, 'Segera Jatuh Tempo');
  assert.equal(byCode['P2K3-2026-Q4'].daysDelta, 14);
});

test('environment trend calculators sort chronologically and compute percentages', () => {
  const { records } = createInitialSeedPayload();

  const pest = computePestControlTrend(records);
  assert.equal(pest.length, 4);
  assert.equal(pest[0].komplain, 14);
  assert.equal(pest[3].komplain, 6);

  const water = computeWaterLimbahTrend(records);
  assert.equal(water.length, 3);
  assert.equal(water[0].debitIpal, 142);
  assert.equal(water[2].phOutlet, 7.1);

  const schedule = computeScheduleComparison(records);
  assert.equal(schedule.length, 2);
  assert.equal(schedule[0].pct, 100);
  assert.equal(schedule[1].pct, 81); // 29 / 36 rounded
});

test('filterRecords filters by moduleId, subCategory, status, and search query', () => {
  const { records } = createInitialSeedPayload();

  const fireRecords = filterRecords(records, { moduleId: 'k3_proteksi_kebakaran' });
  assert.equal(fireRecords.length, 18);

  const skkOnly = filterRecords(records, {
    moduleId: 'k3_proteksi_kebakaran',
    query: 'SKK-MKKG-2026',
  });
  assert.equal(skkOnly.length, 1);
  assert.equal(skkOnly[0].code, 'SKK-MKKG-2026');
});

test('sanitizeCsvCell prevents CSV formula injection and escapes quotes cleanly', () => {
  assert.equal(sanitizeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(sanitizeCsvCell('+1+2'), `"'+1+2"`);
  assert.equal(sanitizeCsvCell('-50'), `"'-50"`);
  assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), `"'@SUM(A1:A2)"`);
  assert.equal(sanitizeCsvCell('IGD "Lantai 1"'), `"IGD ""Lantai 1"""`);

  const csv = generateCsvContent(['Kode', 'Judul'], [['KAK-01', 'Insiden, IGD']]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"Kode","Judul"\r\n"KAK-01","Insiden, IGD"'));
});

test('computeDomesticWasteMonthlyTrend and comparison aggregate MHKN monthly volumes accurately', () => {
  const seed = createInitialDomesticWasteSeed();
  const trend = computeDomesticWasteMonthlyTrend(seed);

  assert.equal(trend.length, 3);
  assert.deepEqual(
    trend.map((m) => m.monthKey),
    ['2026-09', '2026-10', '2026-11']
  );

  // Verify September, October, and verbatim November 2026 totals
  assert.equal(trend[0].totalKg, 56.8);
  assert.equal(trend[1].totalKg, 52.1);
  assert.equal(trend[2].totalKg, 46.44);
  assert.equal(trend[2].daurUlangKg, 1.83);
  assert.equal(trend[2].residuKg, 44.61);
  assert.equal(trend[2].entryCount, 13);

  const cmp = computeDomesticWasteMonthComparison(seed);
  assert.equal(cmp.currentMonth?.periodLabel, 'NOVEMBER 2026');
  assert.equal(cmp.previousMonth?.periodLabel, 'OKTOBER 2026');
  assert.equal(cmp.deltaKg, -5.66);
  assert.equal(cmp.deltaPct, -10.9);
  assert.equal(cmp.efficiencyStatus, 'menurun');

  // Single-month edge case
  const novOnly = seed.filter((e) => e.periodLabel === 'NOVEMBER 2026');
  const singleCmp = computeDomesticWasteMonthComparison(novOnly);
  assert.equal(singleCmp.previousMonth, null);
  assert.equal(singleCmp.efficiencyStatus, 'awal');
});
