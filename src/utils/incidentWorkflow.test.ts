import assert from 'node:assert/strict';
import test from 'node:test';
import type { IncidentReport } from '../types/hse';
import {
  B3_SPILL_DOC_CODE,
  INCIDENT_TYPE_CATALOG,
  buildB3SummaryTitle,
  computeThreeMonthFollowUpDate,
  createDefaultBloodCheckData,
  createEmptyB3SpillForm,
  evaluateBloodFollowUpStatus,
  getWorkflowTrafficLight,
  normalizeBloodCheckRounds,
  resolveIncidentType,
  resolveInvestigationPdca,
  resolveWorkflowStage,
} from './incidentWorkflow';
import { buildB3SpillReport, buildInvestigationDocumentReport } from './exportHelpers';

function makeBaseIncident(overrides: Partial<IncidentReport> = {}): IncidentReport {
  return {
    id: 'inc-test-1',
    code: 'INC-2026-099',
    category: 'Kecelakaan Kerja (KAK)',
    severity: 'Sedang',
    title: 'Insiden uji coba',
    location: 'IGD Lantai 1',
    unitPelapor: 'IGD',
    reporterName: 'Ns. Dewi Lestari',
    reporterRole: 'Perawat IGD',
    affectedPerson: 'Ns. Dewi Lestari',
    occurredAt: '2026-01-15T09:30:00.000Z',
    description: 'Uraian kronologis kejadian di lapangan.',
    immediateAction: 'Pertolongan pertama dilakukan sesuai SOP.',
    checklist: [],
    overallStatus: 'Baru Masuk',
    sourceChannel: 'Web Portal',
    createdAt: '2026-01-15T10:00:00.000Z',
    verifications: [
      { unit: 'Human Capital', status: 'Menunggu' },
      { unit: 'PPI', status: 'Menunggu' },
      { unit: 'QR', status: 'Menunggu' },
    ],
    ...overrides,
  };
}

test('resolves all 3 incident types accurately and assigns expected investigators', () => {
  const umum = makeBaseIncident({ incidentType: 'umum' });
  const jarum = makeBaseIncident({ incidentType: 'tertusuk_jarum' });
  const b3 = makeBaseIncident({ incidentType: 'tumpahan_b3' });

  assert.equal(resolveIncidentType(umum), 'umum');
  assert.equal(resolveIncidentType(jarum), 'tertusuk_jarum');
  assert.equal(resolveIncidentType(b3), 'tumpahan_b3');

  assert.deepEqual(INCIDENT_TYPE_CATALOG.umum.investigators, ['K3']);
  assert.deepEqual(INCIDENT_TYPE_CATALOG.tertusuk_jarum.investigators, ['K3', 'PPI', 'QRM']);
  assert.deepEqual(INCIDENT_TYPE_CATALOG.tumpahan_b3.investigators, ['K3']);
  assert.equal(INCIDENT_TYPE_CATALOG.tumpahan_b3.docCode, B3_SPILL_DOC_CODE);

  // Backward-compatible keyword fallback for legacy incidents without explicit incidentType
  assert.equal(
    resolveIncidentType(makeBaseIncident({ title: 'Perawat tertusuk jarum infus pasien' })),
    'tertusuk_jarum'
  );
  assert.equal(
    resolveIncidentType(makeBaseIncident({ title: 'Tumpahan reagen B3 di laboratorium' })),
    'tumpahan_b3'
  );
});

test('maps workflow stages to Red -> Yellow -> Green traffic-light states', () => {
  const red = getWorkflowTrafficLight('belum_investigasi', 'umum');
  const yellow = getWorkflowTrafficLight('sedang_investigasi', 'tertusuk_jarum');
  const greenPendingHc = getWorkflowTrafficLight('laporan_investigasi_dibuat', 'tumpahan_b3');
  const greenDone = getWorkflowTrafficLight('selesai_verifikasi_hc', 'umum');

  assert.equal(red.tone, 'red');
  assert.equal(red.stepNumber, 1);

  assert.equal(yellow.tone, 'yellow');
  assert.equal(yellow.stepNumber, 2);
  assert.match(yellow.label, /HSE · PPI · QRM/);

  assert.equal(greenPendingHc.tone, 'green');
  assert.equal(greenPendingHc.stepNumber, 3);

  assert.equal(greenDone.tone, 'green');
  assert.equal(greenDone.stepNumber, 4);

  // Stage resolution fallback from investigation report
  const incWithInv = makeBaseIncident({
    investigationReport: {
      reportNumber: 'INV-INC-2026-099',
      createdAt: '2026-01-16T08:00:00.000Z',
      createdBy: 'Dedi Handoko',
      investigatingUnits: ['K3'],
      unitFindings: [],
      rootCause: 'Akar masalah',
      correctiveAction: 'CAPA',
      conclusion: 'Kesimpulan',
      hcVerificationStatus: 'Menunggu',
    },
  });
  assert.equal(resolveWorkflowStage(incWithInv), 'laporan_investigasi_dibuat');

  incWithInv.investigationReport!.hcVerificationStatus = 'Terverifikasi';
  assert.equal(resolveWorkflowStage(incWithInv), 'selesai_verifikasi_hc');
});

test('computes exact 3-month blood check follow-up date and evaluates reminder triggers', () => {
  assert.equal(computeThreeMonthFollowUpDate('2026-01-15'), '2026-04-15');
  assert.equal(computeThreeMonthFollowUpDate('2025-11-30'), '2026-02-28');
  assert.equal(computeThreeMonthFollowUpDate('2026-08-31'), '2026-11-30');

  const blood = createDefaultBloodCheckData('2026-01-15');
  assert.equal(blood.followUpDueDate, '2026-04-15');

  // 20 days before due -> scheduled, no notification yet
  const scheduled = evaluateBloodFollowUpStatus(blood, '2026-03-26');
  assert.equal(scheduled.status, 'scheduled');
  assert.equal(scheduled.shouldNotify, false);

  // 5 days before due -> due_soon, notifies HSE/PPI/QRM
  const dueSoon = evaluateBloodFollowUpStatus(blood, '2026-04-10');
  assert.equal(dueSoon.status, 'due_soon');
  assert.equal(dueSoon.shouldNotify, true);

  // On due date or past -> overdue, notifies HSE/PPI/QRM
  const overdue = evaluateBloodFollowUpStatus(blood, '2026-04-15');
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.shouldNotify, true);

  // Completed 2nd blood check -> no further notification
  const completed = evaluateBloodFollowUpStatus(
    { ...blood, followUpCheckDone: true, followUpCheckDate: '2026-04-15' },
    '2026-04-20'
  );
  assert.equal(completed.status, 'completed');
  assert.equal(completed.shouldNotify, false);
});

test('builds B3 spill report and combined investigation export payload', () => {
  const b3Form = {
    ...createEmptyB3SpillForm(),
    namaPelapor: 'Analis Budi',
    departemenUnit: 'Laboratorium Patologi',
    lokasi: 'Lab Lantai 2',
    namaB3Limbah: 'Formalin 10%',
    jenisB3: ['Cair' as const],
    jenisKejadian: ['Tumpahan' as const, 'Cipratan' as const],
    mengenaiSeseorang: 'Tidak' as const,
    pernahTerjadiSebelumnya: 'Tidak' as const,
    kronologis: 'Botol sampel formalin tergelincir di meja persiapan.',
    penangananKejadian: 'Spill kit B3 digunakan dan area dinetralisir.',
  };
  assert.match(buildB3SummaryTitle(b3Form), /Formalin 10%/);

  const inc = makeBaseIncident({
    incidentType: 'tumpahan_b3',
    workflowStage: 'selesai_verifikasi_hc',
    b3FormData: b3Form,
    investigationReport: {
      reportNumber: 'INV-INC-2026-099',
      createdAt: '2026-01-16T08:00:00.000Z',
      createdBy: 'Dedi Handoko',
      investigatingUnits: ['K3'],
      unitFindings: [
        {
          unit: 'K3',
          investigatorName: 'Dedi Handoko',
          submittedAt: '2026-01-16T07:00:00.000Z',
          findings: 'Rak penyimpanan botol reagen terlalu licin.',
          recommendation: 'Pasang alas anti-slip dan tray penampung sekunder.',
        },
      ],
      rootCause: 'Tidak tersedia secondary containment tray di meja kerja.',
      correctiveAction: 'Pengadaan tray B3 dan refresh pelatihan spill kit.',
      conclusion: 'Kasus ditangani sesuai SOP MFK 5 tanpa korban paparan.',
      hcVerificationStatus: 'Terverifikasi',
      hcVerifiedBy: 'Rina Kusuma (HC)',
      hcVerifiedAt: '2026-01-17T09:00:00.000Z',
      hcNote: 'Disetujui dan ditutup oleh Human Capital.',
    },
  });

  const b3Report = buildB3SpillReport(inc, 'Dedi Handoko');
  assert.match(b3Report.subtitle, new RegExp(B3_SPILL_DOC_CODE));
  assert.ok(b3Report.rows.some((r) => r[2].includes('Formalin 10%')));

  const invReport = buildInvestigationDocumentReport(inc, 'Dedi Handoko');
  assert.match(invReport.title, /LAPORAN HASIL INVESTIGASI/);
  assert.ok(invReport.rows.some((r) => r[0] === 'C. INVESTIGASI HSE'));
  assert.ok(invReport.rows.some((r) => r[0] === 'E. VERIFIKASI HC' && r[2].includes('Terverifikasi')));
});

test('enforces 3-round needlestick blood check protocol and early-stop when Negatif', () => {
  const blood = createDefaultBloodCheckData('2026-01-15');
  const rounds = normalizeBloodCheckRounds(blood);
  assert.equal(rounds.length, 3);
  assert.equal(rounds[0].dueDate, '2026-04-15');
  assert.equal(rounds[1].dueDate, '2026-07-15');
  assert.equal(rounds[2].dueDate, '2026-10-15');

  // If Round 1 returns Negatif -> Rounds 2 and 3 automatically become Tidak Diperlukan
  const afterNegativeR1 = normalizeBloodCheckRounds({
    ...blood,
    rounds: [
      { ...rounds[0], done: true, checkDate: '2026-04-15', resultStatus: 'Negatif' },
      rounds[1],
      rounds[2],
    ],
  });
  assert.equal(afterNegativeR1[0].resultStatus, 'Negatif');
  assert.equal(afterNegativeR1[1].resultStatus, 'Tidak Diperlukan');
  assert.equal(afterNegativeR1[2].resultStatus, 'Tidak Diperlukan');

  // Reminder stops immediately once Negatif is recorded
  const evalAfterNeg = evaluateBloodFollowUpStatus(
    {
      ...blood,
      rounds: afterNegativeR1,
      k3NegativeVerified: true,
      k3NegativeVerifiedBy: 'Dedi Handoko',
    },
    '2026-07-16'
  );
  assert.equal(evalAfterNeg.status, 'completed');
  assert.equal(evalAfterNeg.shouldNotify, false);
  assert.match(evalAfterNeg.label, /Diverifikasi & Dievaluasi HSE/);
});

test('resolves Investigation PDCA fields directly and falls back cleanly for legacy records', () => {
  const nativePdca = resolveInvestigationPdca({
    reportNumber: 'INV-1',
    createdAt: '2026-02-01T00:00:00.000Z',
    createdBy: 'Admin HSE',
    investigatingUnits: ['K3'],
    unitFindings: [],
    plan: 'Identifikasi risiko jarum suntik',
    doAction: 'Sosialisasi recapping-free',
    checkEvaluation: 'Audit kepatuhan 98%',
    actionFollowUp: 'Revisi SOP & monitoring bulanan',
    rootCause: '',
    correctiveAction: '',
    conclusion: '',
    hcVerificationStatus: 'Menunggu',
  });
  assert.equal(nativePdca.plan, 'Identifikasi risiko jarum suntik');
  assert.equal(nativePdca.doAction, 'Sosialisasi recapping-free');
  assert.equal(nativePdca.checkEvaluation, 'Audit kepatuhan 98%');
  assert.equal(nativePdca.actionFollowUp, 'Revisi SOP & monitoring bulanan');

  const legacyPdca = resolveInvestigationPdca({
    reportNumber: 'INV-2',
    createdAt: '2026-02-01T00:00:00.000Z',
    createdBy: 'Admin HSE',
    investigatingUnits: ['K3'],
    unitFindings: [],
    rootCause: 'Akar masalah lama',
    correctiveAction: 'CAPA lama',
    conclusion: 'Kesimpulan lama',
    hcVerificationStatus: 'Menunggu',
  });
  assert.equal(legacyPdca.plan, 'Akar masalah lama');
  assert.equal(legacyPdca.doAction, 'CAPA lama');
  assert.equal(legacyPdca.checkEvaluation, '');
  assert.equal(legacyPdca.actionFollowUp, 'Kesimpulan lama');
});


test('signatories: PPI/QRM only on needlestick, B3 Mengetahui Kepala Unit HSE & QRM', async () => {
  const { buildSingleWorkAccidentReport } = await import('./exportHelpers');
  const umum = buildSingleWorkAccidentReport(
    makeBaseIncident({ incidentType: 'umum' }),
    'Admin HSE'
  );
  assert.ok(
    !umum.signatories?.some((s) => /PPI|QRM/.test(`${s.heading} ${s.role}`)),
    'insiden umum tanpa tanda tangan PPI/QRM'
  );

  const jarum = buildSingleWorkAccidentReport(
    makeBaseIncident({ incidentType: 'tertusuk_jarum' }),
    'Admin HSE'
  );
  assert.ok(jarum.signatories?.some((s) => s.role === 'Unit PPI'));
  assert.ok(jarum.signatories?.some((s) => s.role === 'Unit QRM'));

  const b3 = buildB3SpillReport(
    makeBaseIncident({
      incidentType: 'tumpahan_b3',
      b3FormData: {
        ...createEmptyB3SpillForm(),
        kepalaUnitHseNama: 'Dedi Handoko',
        // Tanda tangan QRM lama terbaca sebagai Kepala Unit QRM;
        // tanda tangan PPI lama tidak menjadi Kepala Unit HSE.
        qrmNama: 'Kepala QRM Lama',
        ppiNama: 'Petugas PPI Lama',
      },
    }),
    'Admin HSE'
  );
  const mengetahui = (b3.signatories ?? []).filter((s) =>
    s.heading.startsWith('Mengetahui')
  );
  assert.deepEqual(
    mengetahui.map((s) => s.role),
    ['Kepala Unit HSE', 'Kepala Unit QRM']
  );
  assert.equal(mengetahui[0].name, 'Dedi Handoko');
  assert.equal(mengetahui[1].name, 'Kepala QRM Lama');
  assert.ok(!b3.signatories?.some((s) => /PPI/.test(`${s.heading} ${s.role} ${s.name}`)));
});
