import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  WATER_LAB_PARAMETER_TEMPLATES,
  buildCleanWaterSystemBreakdown,
  buildWastewaterChartSeries,
  buildWaterUnifiedMonitoringRows,
  computeWaterOperationalSummary,
  createInitialWaterManagementSubRecords,
  evaluateCleanWaterRoCompliance,
  evaluateLabParameter,
  evaluateWastewaterCompliance,
  isCleanWaterRoRecord,
  isWaterLabMeasurementRecord,
  isWastewaterDebitRecord,
  summarizeLabMeasurement,
} from '../data/waterManagementConfig';
import {
  buildCleanWaterRoReport,
  buildSingleWaterLabReport,
  buildWastewaterDebitReport,
  buildWaterLabMeasurementArchiveReport,
  buildWaterMonitoringBalanceReport,
} from './exportHelpers';
import { computeWaterLimbahTrend } from './hseAnalytics';

describe('Air Limbah (IPAL), Air Bersih / RO, Pemantauan & Pengukuran Lab module', () => {
  const seedRecords = createInitialWaterManagementSubRecords();

  it('classifies IPAL wastewater debit, Clean Water/RO, and Lab Measurement records cleanly without pending verifications', () => {
    const ww = seedRecords.filter(isWastewaterDebitRecord);
    const cw = seedRecords.filter(isCleanWaterRoRecord);
    const lab = seedRecords.filter(isWaterLabMeasurementRecord);

    assert.equal(ww.length, 3);
    assert.equal(cw.length, 5);
    assert.equal(lab.length, 3);
    assert.equal(ww.length + cw.length + lab.length, seedRecords.length);

    for (const rec of seedRecords) {
      assert.notEqual(rec.status, 'Menunggu Verifikasi');
      assert.notEqual(rec.status, 'Terlambat');
    }
  });

  it('preserves baseline computeWaterLimbahTrend invariants and computes inlet/outlet chart series', () => {
    const execTrend = computeWaterLimbahTrend(seedRecords);
    assert.equal(execTrend.length, 3);
    assert.equal(execTrend[0].debitIpal, 142);
    assert.equal(execTrend[2].phOutlet, 7.1);

    const series = buildWastewaterChartSeries(seedRecords);
    assert.equal(series.length, 3);
    assert.equal(series[0].inletM3, 151);
    assert.equal(series[0].outletM3, 142);
    assert.equal(series[2].outletM3, 138);
    assert.equal(series[2].phOutlet, 7.1);
  });

  it('evaluates IPAL and Clean Water / RO compliance thresholds accurately', () => {
    const wwSample = seedRecords.find(isWastewaterDebitRecord)!;
    assert.equal(evaluateWastewaterCompliance(wwSample).compliant, true);

    const deviantWw = {
      ...wwSample,
      waterData: {
        ...wwSample.waterData!,
        outletDebitM3: 195,
        phOutlet: 9.4,
      },
    };
    const evalDev = evaluateWastewaterCompliance(deviantWw);
    assert.equal(evalDev.compliant, false);
    assert.ok(evalDev.issues.length >= 2);

    const roHdSample = seedRecords.find(
      (r) => r.waterData?.waterSystemType === 'Instalasi RO Hemodialisa'
    )!;
    assert.equal(evaluateCleanWaterRoCompliance(roHdSample).compliant, true);

    const deviantRoHd = {
      ...roHdSample,
      waterData: {
        ...roHdSample.waterData!,
        tdsPpm: 15,
        freeChlorineMgL: 0.3,
      },
    };
    const evalRoDev = evaluateCleanWaterRoCompliance(deviantRoHd);
    assert.equal(evalRoDev.compliant, false);
    assert.ok(evalRoDev.issues.length >= 2);
  });

  it('builds unified Pemantauan operational rows connecting Debit IPAL and Air Bersih/RO to Lab categories', () => {
    const rows = buildWaterUnifiedMonitoringRows(seedRecords);
    assert.equal(rows.length, 8);
    assert.ok(rows[0].date >= rows[rows.length - 1].date);

    const ipalRows = rows.filter((r) => r.sourceKind === 'wastewater_debit');
    const cleanRows = rows.filter((r) => r.sourceKind === 'clean_water_ro');
    assert.equal(ipalRows.length, 3);
    assert.equal(cleanRows.length, 5);
    assert.equal(
      ipalRows[0].recommendedLabCategory,
      'Air Limbah Outlet IPAL (PermenLHK P.68/2016)'
    );
    assert.ok(
      cleanRows.some(
        (r) => r.recommendedLabCategory === 'Air RO Hemodialisa / Medis (Standar AAMI)'
      )
    );
  });

  it('evaluates water laboratory parameters against PermenLHK P.68/2016, Permenkes 2/2023, and AAMI standards', () => {
    const ipalSpecs =
      WATER_LAB_PARAMETER_TEMPLATES['Air Limbah Outlet IPAL (PermenLHK P.68/2016)'];
    const phSpec = ipalSpecs.find((s) => s.key === 'ph')!;
    const bodSpec = ipalSpecs.find((s) => s.key === 'bod')!;
    const codSpec = ipalSpecs.find((s) => s.key === 'cod')!;
    const ammoniaSpec = ipalSpecs.find((s) => s.key === 'ammonia')!;

    assert.equal(evaluateLabParameter(phSpec, 7.2).status, 'Memenuhi');
    assert.equal(evaluateLabParameter(phSpec, 9.5).status, 'Melebihi Baku Mutu');
    assert.equal(evaluateLabParameter(bodSpec, 18).status, 'Memenuhi');
    assert.equal(evaluateLabParameter(bodSpec, 42).status, 'Melebihi Baku Mutu');
    assert.equal(evaluateLabParameter(codSpec, 125).status, 'Melebihi Baku Mutu');
    assert.equal(evaluateLabParameter(ammoniaSpec, null).status, 'Belum Diuji');

    const mixedSummary = summarizeLabMeasurement([
      evaluateLabParameter(phSpec, 7.2),
      evaluateLabParameter(bodSpec, 42),
      evaluateLabParameter(codSpec, 60),
      evaluateLabParameter(ammoniaSpec, null),
    ]);
    assert.equal(mixedSummary.measuredCount, 3);
    assert.equal(mixedSummary.compliantCount, 2);
    assert.equal(mixedSummary.exceededCount, 1);
    assert.equal(mixedSummary.overallPass, false);
    assert.equal(mixedSummary.compliancePct, 67);

    // Seed lab records must all be compliant
    for (const labRec of seedRecords.filter(isWaterLabMeasurementRecord)) {
      const s = summarizeLabMeasurement(labRec.waterData?.labParameters);
      assert.ok(s.measuredCount >= 6);
      assert.equal(s.overallPass, true);
      assert.equal(s.compliancePct, 100);
    }
  });

  it('computes operational summary and clean water/RO breakdown accurately', () => {
    const summary = computeWaterOperationalSummary(seedRecords);
    assert.equal(summary.wastewaterCount, 3);
    assert.equal(summary.cleanWaterRoCount, 5);
    assert.equal(summary.totalOutletM3, 429);
    assert.equal(summary.totalCleanWaterUsageM3, 212);
    assert.ok(summary.totalRoPermeateM3 > 19);
    assert.ok(summary.avgRoRecoveryPct >= 70);

    const breakdown = buildCleanWaterSystemBreakdown(seedRecords);
    assert.equal(breakdown.length, 5);
  });

  it('builds all 5 Water Management & Lab export reports with aligned columns, 2 signatories, and empty summaryMetrics', () => {
    const firstLab = seedRecords.find(isWaterLabMeasurementRecord)!;
    const reports = [
      buildWastewaterDebitReport(seedRecords, 'Dedi Handoko'),
      buildCleanWaterRoReport(seedRecords, 'Dedi Handoko'),
      buildWaterMonitoringBalanceReport(seedRecords, 'Dedi Handoko'),
      buildWaterLabMeasurementArchiveReport(seedRecords, 'Dedi Handoko'),
      buildSingleWaterLabReport(firstLab, 'Dedi Handoko'),
    ];

    for (const report of reports) {
      assert.deepEqual(report.summaryMetrics, []);
      assert.ok(report.headers.length >= 5);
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
