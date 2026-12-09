import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PEST_HOTSPOT_THRESHOLD,
  buildPestMonthlyBreakdown,
  buildPestTypeBreakdown,
  buildPestUnitBreakdown,
  createInitialPestControlSubRecords,
  isPestComplaintRecord,
  isPestFindingRecord,
  isPestRcaRecord,
} from '../data/pestControlConfig';
import {
  buildPestComplaintReport,
  buildPestFindingReport,
  buildPestMonitoringTrendReport,
  buildPestRcaArchiveReport,
  buildSinglePestRcaReport,
} from './exportHelpers';
import { computePestControlTrend } from './hseAnalytics';

describe('Pest Control module data model, integrated analytics & exports', () => {
  const seedRecords = createInitialPestControlSubRecords();

  it('classifies daily complaints, officer findings, and RCA records cleanly', () => {
    const complaints = seedRecords.filter(isPestComplaintRecord);
    const findings = seedRecords.filter(isPestFindingRecord);
    const rcas = seedRecords.filter(isPestRcaRecord);

    assert.equal(complaints.length, 12);
    assert.equal(findings.length, 5);
    assert.equal(rcas.length, 2);
    assert.equal(complaints.length + findings.length + rcas.length, seedRecords.length);

    // Must not introduce Menunggu Verifikasi or Terlambat into baseline seed
    for (const rec of seedRecords) {
      assert.notEqual(rec.status, 'Menunggu Verifikasi');
      assert.notEqual(rec.status, 'Terlambat');
    }
  });

  it('aggregates monthly complaints & findings consistently with executive trend invariants', () => {
    const monthly = buildPestMonthlyBreakdown(seedRecords);
    assert.equal(monthly.length, 4);
    assert.equal(monthly[0].monthKey, '2026-08');
    assert.equal(monthly[0].komplain, 14);
    assert.equal(monthly[1].komplain, 11);
    assert.equal(monthly[2].komplain, 9);
    assert.equal(monthly[3].monthKey, '2026-11');
    assert.equal(monthly[3].komplain, 6);

    // Findings are integrated alongside complaints into total
    assert.ok(monthly.every((m) => m.total === m.komplain + m.temuan && m.temuan > 0));

    // Executive trend helper preserves exact baseline invariants
    const execTrend = computePestControlTrend(seedRecords);
    assert.equal(execTrend.length, 4);
    assert.equal(execTrend[0].komplain, 14);
    assert.equal(execTrend[3].komplain, 6);
  });

  it('identifies hotspot areas (>= threshold) and links existing RCA codes', () => {
    const units = buildPestUnitBreakdown(seedRecords);
    assert.ok(units.length >= 5);
    assert.equal(units[0].unit, 'Area Tenant & Kafetaria Lower Ground');
    assert.equal(units[0].isHotspot, true);
    assert.equal(units[0].hasRca, true);
    assert.equal(units[0].latestRcaCode, 'RCA-PEST-2026-09');

    for (const u of units) {
      assert.equal(u.isHotspot, u.total >= PEST_HOTSPOT_THRESHOLD);
      assert.equal(u.total, u.komplain + u.temuan);
    }
  });

  it('calculates pest type breakdown with valid shares', () => {
    const types = buildPestTypeBreakdown(seedRecords);
    assert.ok(types.length >= 4);
    const totalPct = types.reduce((sum, t) => sum + t.sharePct, 0);
    assert.ok(totalPct >= 97 && totalPct <= 103, `Expected sharePct sum ~100, got ${totalPct}`);
  });

  it('builds all 5 Pest Control export reports with aligned columns, 2 signatories, and empty summaryMetrics', () => {
    const rcaSample = seedRecords.find(isPestRcaRecord);
    assert.ok(rcaSample, 'Expected at least one RCA seed record');

    const reports = [
      buildPestComplaintReport(seedRecords, 'Dedi Handoko'),
      buildPestFindingReport(seedRecords, 'Dedi Handoko'),
      buildPestMonitoringTrendReport(seedRecords, 'Dedi Handoko'),
      buildPestRcaArchiveReport(seedRecords, 'Dedi Handoko'),
      buildSinglePestRcaReport(rcaSample, 'Dedi Handoko'),
    ];

    for (const report of reports) {
      assert.deepEqual(report.summaryMetrics, []);
      assert.ok(report.headers.length >= 3);
      assert.ok(report.rows.length > 0);
      assert.equal(report.signatories?.length, 2);
      for (const row of report.rows) {
        assert.equal(
          row.length,
          report.headers.length,
          `Row width mismatch in report "${report.title}"`
        );
      }
    }
  });
});
