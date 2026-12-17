import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildWorkEnvFactorBreakdown,
  buildWorkEnvPlanComparisons,
  computeWorkEnvErgonomicsSummary,
  computeWorkEnvSummary,
  createInitialWorkEnvironmentSubRecords,
  evaluateErgonomicsRisk,
  evaluateRealizationTimeliness,
  isWorkEnvErgonomicsRecord,
  isWorkEnvPlanRecord,
  isWorkEnvRealizationRecord,
} from '../data/workEnvironmentConfig';
import {
  buildSingleWorkEnvErgonomicsReport,
  buildSingleWorkEnvRealizationReport,
  buildWorkEnvErgonomicsReport,
  buildWorkEnvPlanReport,
  buildWorkEnvRealizationReport,
} from './exportHelpers';
import { computeScheduleComparison } from './hseAnalytics';

describe('Pengukuran Lingkungan Kerja (Jadwal Pelaksanaan: Rencana, Realisasi & Ergonomi) module', () => {
  const seedRecords = createInitialWorkEnvironmentSubRecords();

  it('classifies Rencana, Realisasi, and Ergonomi records cleanly while preserving baseline computeScheduleComparison invariants', () => {
    const plans = seedRecords.filter(isWorkEnvPlanRecord);
    const realizations = seedRecords.filter(isWorkEnvRealizationRecord);
    const ergonomics = seedRecords.filter(isWorkEnvErgonomicsRecord);

    assert.equal(plans.length, 6);
    assert.equal(realizations.length, 5);
    assert.equal(ergonomics.length, 4);

    for (const rec of seedRecords) {
      assert.notEqual(rec.status, 'Menunggu Verifikasi');
      assert.notEqual(rec.status, 'Terlambat');
    }

    // Baseline executive chart invariants remain untouched
    const execSchedule = computeScheduleComparison(seedRecords);
    assert.equal(execSchedule.length, 2);
    assert.equal(execSchedule[0].pct, 100);
    assert.equal(execSchedule[1].pct, 81);
  });

  it('evaluates schedule timeliness accurately for early, on-time, and delayed realizations', () => {
    assert.equal(
      evaluateRealizationTimeliness('2026-03-18', '2026-03-25').state,
      'Lebih Awal'
    );
    assert.equal(
      evaluateRealizationTimeliness('2026-03-26', '2026-03-25').state,
      'Tepat Waktu'
    );
    assert.equal(
      evaluateRealizationTimeliness('2026-04-10', '2026-03-25').state,
      'Mundur dari Target'
    );
  });

  it('evaluates Ergonomi risk scoring accurately across REBA, RULA, ROSA, NIOSH, and Checklist RS', () => {
    assert.equal(evaluateErgonomicsRisk('REBA', 2).riskLevel, 'Rendah');
    assert.equal(evaluateErgonomicsRisk('REBA', 6).riskLevel, 'Sedang');
    assert.equal(evaluateErgonomicsRisk('REBA', 9).riskLevel, 'Tinggi');
    assert.equal(evaluateErgonomicsRisk('REBA', 12).riskLevel, 'Sangat Tinggi');

    assert.equal(evaluateErgonomicsRisk('RULA', 2).riskLevel, 'Rendah');
    assert.equal(evaluateErgonomicsRisk('RULA', 4).riskLevel, 'Sedang');
    assert.equal(evaluateErgonomicsRisk('RULA', 7).riskLevel, 'Sangat Tinggi');

    assert.equal(evaluateErgonomicsRisk('ROSA (Komputer/VDU)', 3).riskLevel, 'Rendah');
    assert.equal(evaluateErgonomicsRisk('NIOSH Lifting', 1.4).riskLevel, 'Sedang');
    assert.equal(evaluateErgonomicsRisk('Checklist Ergonomi RS', 85).riskLevel, 'Rendah');

    const ergSummary = computeWorkEnvErgonomicsSummary(seedRecords);
    assert.equal(ergSummary.totalAssessments, 4);
    assert.equal(ergSummary.totalEvaluatedWorkers, 68);
    assert.equal(ergSummary.lowRiskCount, 2);
    assert.equal(ergSummary.interventionCount, 2);
    assert.equal(ergSummary.compliancePct, 50);
    assert.ok(ergSummary.topMsdComplaints.some((m) => m.area === 'Punggung Bawah (Low Back)'));
  });

  it('links plans to realizations and computes factor breakdowns across Fisik, Kimia, Biologi, and Ergonomi', () => {
    const comparisons = buildWorkEnvPlanComparisons(seedRecords, '2026-11-30');
    assert.equal(comparisons.length, 6);

    const completed = comparisons.filter((c) => c.isCompleted);
    assert.equal(completed.length, 4);

    const breakdown = buildWorkEnvFactorBreakdown(seedRecords, '2026-11-30');
    assert.equal(breakdown.length, 4);
    const byFactor = Object.fromEntries(breakdown.map((b) => [b.factor, b]));
    assert.equal(byFactor.Kimia.achievementPct, 100);
    assert.equal(byFactor.Ergonomi.achievementPct, 100);
    assert.ok(byFactor.Fisik.plannedPoints === 38);
    assert.ok(byFactor.Fisik.realizedPoints === 34);

    const summary = computeWorkEnvSummary(seedRecords, '2026-11-30');
    assert.equal(summary.totalPlans, 6);
    assert.equal(summary.totalRealizations, 5);
    assert.equal(summary.totalPlannedPoints, 86);
    assert.equal(summary.totalRealizedPoints, 70);
    assert.equal(summary.overallAchievementPct, 81);
    assert.equal(summary.onTimePct, 100);
  });

  it('builds all 5 Pengukuran Lingkungan Kerja export reports (including Ergonomi) with aligned columns and 2 signatories', () => {
    const firstReal = seedRecords.find(isWorkEnvRealizationRecord)!;
    const firstPlan = seedRecords.find(isWorkEnvPlanRecord);
    const firstErg = seedRecords.find(isWorkEnvErgonomicsRecord)!;

    const reports = [
      buildWorkEnvPlanReport(seedRecords, 'Dedi Handoko'),
      buildWorkEnvRealizationReport(seedRecords, 'Dedi Handoko'),
      buildSingleWorkEnvRealizationReport(firstReal, firstPlan, 'Dedi Handoko'),
      buildWorkEnvErgonomicsReport(seedRecords, 'Dedi Handoko'),
      buildSingleWorkEnvErgonomicsReport(firstErg, 'Dedi Handoko'),
    ];

    for (const report of reports) {
      assert.deepEqual(report.summaryMetrics, []);
      assert.ok(report.headers.length >= 4);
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
