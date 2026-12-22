import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONTRACTOR_AUDIT_TEMPLATE,
  PCRA_EVALUATION_TEMPLATE,
  PCRA_PARAMETERS,
  computeContractorAuditSummary,
  computePcraEvaluationSummary,
  PCRA_DAILY_CHECKLIST_TEMPLATE,
  computePcraDailyChecklistSummary,
  computePcraRiskMatrix,
  createDefaultContractorAuditItems,
  createDefaultPcraDailyChecklistItems,
  createDefaultPcraEvaluationItems,
  createInitialConstructionRenovationSubRecords,
  isConstructionDisasterDrillRecord,
  isContractorAuditRecord,
  isPcraChecklistEvaluationRecord,
  isPcraDailyChecklistRecord,
  isPcraFollowUpRecord,
  isPcraMonitoringRecord,
  isPcraRiskAssessmentRecord,
} from '../data/constructionRenovationConfig';
import {
  buildConstructionDrillArchiveReport,
  buildContractorAuditArchiveReport,
  buildPcraEvaluationArchiveReport,
  buildPcraDailyChecklistArchiveReport,
  buildPcraFollowUpArchiveReport,
  buildPcraMonitoringArchiveReport,
  buildSinglePcraDailyChecklistReport,
  buildSinglePcraMonitoringReport,
  buildPcraRiskAssessmentArchiveReport,
  buildSingleConstructionDrillReport,
  buildSingleContractorAuditReport,
  buildSinglePcraEvaluationReport,
  buildSinglePcraRiskAssessmentReport,
} from './exportHelpers';

test('PCRA mencakup lengkap 8 parameter wajib MHKN', () => {
  assert.equal(PCRA_PARAMETERS.length, 8);
  const keys = PCRA_PARAMETERS.map((p) => p.key);
  assert.deepEqual(keys, [
    'kualitas_udara',
    'ppi',
    'utilitas',
    'kebisingan',
    'getaran',
    'b3',
    'keselamatan_kebakaran',
    'prosedur_darurat',
  ]);
  const emergencyParam = PCRA_PARAMETERS.find((p) => p.key === 'prosedur_darurat');
  assert.ok(emergencyParam?.label.includes('Layanan Darurat'));
});

test('Matriks PCRA & Checklist Penilaian 24 Kriteria menghitung Kelas Risiko I-IV dengan benar', () => {
  assert.deepEqual(computePcraRiskMatrix('Tipe A', 'Rendah'), {
    riskClass: 'Kelas I',
    riskLevel: 'Rendah',
  });
  assert.deepEqual(computePcraRiskMatrix('Tipe D', 'Sangat Tinggi'), {
    riskClass: 'Kelas IV',
    riskLevel: 'Kritis',
  });

  assert.equal(PCRA_EVALUATION_TEMPLATE.length, 24);
  const items = createDefaultPcraEvaluationItems();
  const low = computePcraEvaluationSummary(items);
  assert.equal(low.riskClass, 'Kelas I');
  assert.equal(low.riskPercentage, 0);

  const allYes = items.map((it) => ({ ...it, answer: 'YA' as const }));
  const critical = computePcraEvaluationSummary(allYes);
  assert.equal(critical.riskClass, 'Kelas IV');
  assert.equal(critical.riskLevel, 'Kritis');
  assert.equal(critical.riskPercentage, 100);
});

test('Audit Kepatuhan Kontraktor (24 item) mengecualikan N/A dari pembagi skor kepatuhan', () => {
  assert.equal(CONTRACTOR_AUDIT_TEMPLATE.length, 24);
  const items = createDefaultContractorAuditItems('S');
  items[0].mark = 'TS';
  items[1].mark = 'TS';
  items[2].mark = 'NA';
  items[3].mark = 'NA';

  const summary = computeContractorAuditSummary(items);
  assert.equal(summary.sesuai, 20);
  assert.equal(summary.tidakSesuai, 2);
  assert.equal(summary.na, 2);
  assert.equal(summary.applicable, 22);
  assert.equal(summary.compliancePct, Math.round((20 / 22) * 100));
});

test('Seed data Konstruksi & Renovasi mencakup seluruh 5 pilar dan diklasifikasikan akurat', () => {
  const seeds = createInitialConstructionRenovationSubRecords();
  const assess = seeds.filter(isPcraRiskAssessmentRecord);
  const evals = seeds.filter(isPcraChecklistEvaluationRecord);
  const followUps = seeds.filter(isPcraFollowUpRecord);
  const audits = seeds.filter(isContractorAuditRecord);
  const drills = seeds.filter(isConstructionDisasterDrillRecord);

  assert.ok(assess.length >= 3, 'Harus ada >= 3 Asesmen Risiko PCRA');
  assert.ok(evals.length >= 2, 'Harus ada >= 2 Penilaian Asesmen PCRA');
  assert.ok(followUps.length >= 3, 'Harus ada >= 3 Tindak Lanjut PCRA');
  assert.ok(audits.length >= 2, 'Harus ada >= 2 Audit Kepatuhan Kontraktor');
  assert.ok(drills.length >= 2, 'Harus ada >= 2 Simulasi Kedaruratan Konstruksi');

  // Every assessment must contain all 8 PCRA parameters
  for (const rec of assess) {
    assert.equal(rec.pcraData?.parameters?.length, 8);
  }
});

test('Semua report builder Konstruksi & Renovasi menghasilkan tabel valid tanpa summaryMetrics', () => {
  const seeds = createInitialConstructionRenovationSubRecords();
  const assess = seeds.filter(isPcraRiskAssessmentRecord);
  const evals = seeds.filter(isPcraChecklistEvaluationRecord);
  const followUps = seeds.filter(isPcraFollowUpRecord);
  const audits = seeds.filter(isContractorAuditRecord);
  const drills = seeds.filter(isConstructionDisasterDrillRecord);

  const reports = [
    buildPcraRiskAssessmentArchiveReport(assess, 'Dedi Handoko'),
    buildSinglePcraRiskAssessmentReport(assess[0], 'Dedi Handoko'),
    buildPcraEvaluationArchiveReport(evals, 'Dedi Handoko'),
    buildSinglePcraEvaluationReport(evals[0], 'Dedi Handoko'),
    buildPcraFollowUpArchiveReport(followUps, 'Dedi Handoko'),
    buildContractorAuditArchiveReport(audits, 'Dedi Handoko'),
    buildSingleContractorAuditReport(audits[0], 'Dedi Handoko'),
    buildConstructionDrillArchiveReport(drills, 'Dedi Handoko'),
    buildSingleConstructionDrillReport(drills[0], 'Dedi Handoko'),
  ];

  for (const rep of reports) {
    assert.equal(rep.summaryMetrics.length, 0);
    assert.ok(rep.headers.length >= 4);
    assert.ok(rep.rows.length >= 1);
    for (const row of rep.rows) {
      assert.equal(row.length, rep.headers.length);
    }
  }
});


test('Checklist Harian PCRA: 16 butir (2 per parameter) dan ringkasan mengecualikan N/A', () => {
  assert.equal(PCRA_DAILY_CHECKLIST_TEMPLATE.length, 16);
  const items = createDefaultPcraDailyChecklistItems();
  assert.equal(computePcraDailyChecklistSummary(items).belumDiisi, 16);
  items[0].mark = 'TS';
  items[1].mark = 'NA';
  for (let i = 2; i < items.length; i += 1) items[i].mark = 'S';
  const summary = computePcraDailyChecklistSummary(items);
  assert.equal(summary.sesuai, 14);
  assert.equal(summary.tidakSesuai, 1);
  assert.equal(summary.na, 1);
  assert.equal(summary.compliancePct, Math.round((14 / 15) * 100));
});

test('Checklist Harian & Monitoring PCRA terklasifikasi dan report builder-nya valid', () => {
  const base = createInitialConstructionRenovationSubRecords()[0];
  const daily = {
    ...base,
    id: 'uji-harian',
    subCategory: 'Checklist Harian PCRA',
    pcraData: {
      kind: 'pcra_daily_checklist' as const,
      projectName: 'Renovasi Uji',
      dailyChecklistItems: createDefaultPcraDailyChecklistItems().map((it) => ({
        ...it,
        mark: 'S' as const,
      })),
    },
  };
  const monitoring = {
    ...base,
    id: 'uji-monitoring',
    subCategory: 'Monitoring PCRA',
    pcraData: {
      kind: 'pcra_monitoring' as const,
      projectName: 'Renovasi Uji',
      monitoringParameter: 'Kebisingan',
      monitoringResult: '68',
      monitoringUnit: 'dBA',
      monitoringThreshold: 'maks. 75 dBA',
      monitoringConclusion: 'Sesuai' as const,
    },
  };
  assert.ok(isPcraDailyChecklistRecord(daily));
  assert.ok(!isPcraMonitoringRecord(daily));
  assert.ok(isPcraMonitoringRecord(monitoring));
  assert.ok(!isPcraDailyChecklistRecord(monitoring));
  // Tidak tertangkap predikat pilar lama.
  assert.ok(!isPcraChecklistEvaluationRecord(daily));
  assert.ok(!isPcraRiskAssessmentRecord(monitoring));

  const reports = [
    buildPcraDailyChecklistArchiveReport([daily], 'Dedi Handoko'),
    buildSinglePcraDailyChecklistReport(daily, 'Dedi Handoko'),
    buildPcraMonitoringArchiveReport([monitoring], 'Dedi Handoko'),
    buildSinglePcraMonitoringReport(monitoring, 'Dedi Handoko'),
  ];
  for (const rep of reports) {
    assert.equal(rep.summaryMetrics.length, 0);
    assert.ok(rep.headers.length >= 2);
    for (const row of rep.rows) assert.equal(row.length, rep.headers.length);
    assert.ok(rep.signatories.length >= 2);
  }
});
