import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateWorkPermitPeriod,
  workPermitDisplayState,
  workPermitStageLabel,
} from './workPermitFlow.ts';

test('masa berlaku izin kerja maks 3 hari', () => {
  assert.equal(
    validateWorkPermitPeriod('2026-12-23', '08:00', '2026-12-26', '08:00'),
    null
  );
  assert.match(
    validateWorkPermitPeriod('2026-12-23', '08:00', '2026-12-26', '08:01') ?? '',
    /3 hari/
  );
  assert.match(
    validateWorkPermitPeriod('2026-12-23', '', '2026-12-24', '08:00') ?? '',
    /wajib/
  );
  assert.match(
    validateWorkPermitPeriod('2026-12-24', '08:00', '2026-12-23', '08:00') ?? '',
    /sesudah/
  );
});

function rec(stage: string, selesaiTanggal: string, selesaiJam: string) {
  return {
    status: 'Dalam Proses' as const,
    workPermitFormData: {
      kind: 'umum' as const,
      values: {},
      checks: {},
      selected: {},
      flow: {
        stage: stage as never,
        mulaiTanggal: '2026-12-23',
        mulaiJam: '08:00',
        selesaiTanggal,
        selesaiJam,
      },
    },
  };
}

test('keadaan tampil mengikuti masa berlaku', () => {
  const now = new Date('2026-12-24T03:00:00Z'); // 10:00 WIB
  assert.equal(workPermitDisplayState(rec('disetujui', '2026-12-26', '08:00'), now), 'berlangsung');
  assert.equal(workPermitDisplayState(rec('disetujui', '2026-12-24', '20:00'), now), 'mendekati-habis');
  assert.equal(workPermitDisplayState(rec('disetujui', '2026-12-24', '09:00'), now), 'lewat-3-hari');
  assert.equal(workPermitDisplayState(rec('diajukan', '2026-12-26', '08:00'), now), 'menunggu-hse'); // izin lama
  assert.match(workPermitStageLabel(rec('disetujui', '2026-12-24', '09:00'), now), /Perpanjangan/);
});

import {
  canApproveWorkPermitStage,
  nextWorkPermitStage,
  workPermitApprovalStage,
  workPermitExtensionApprovalStage,
} from './workPermitFlow.ts';

test('alur berurutan Security -> Unit HSE -> FMS', () => {
  assert.equal(workPermitApprovalStage(rec('menunggu-security', '2026-12-26', '08:00')), 'security');
  assert.equal(workPermitApprovalStage(rec('menunggu-hse', '2026-12-26', '08:00')), 'hse');
  assert.equal(workPermitApprovalStage(rec('menunggu-fms', '2026-12-26', '08:00')), 'fms');
  assert.equal(workPermitApprovalStage(rec('disetujui', '2026-12-26', '08:00')), null);
  assert.equal(nextWorkPermitStage('security'), 'menunggu-hse');
  assert.equal(nextWorkPermitStage('hse'), 'menunggu-fms');
  assert.equal(nextWorkPermitStage('fms'), 'disetujui');
  assert.match(workPermitStageLabel(rec('menunggu-security', '2026-12-26', '08:00')), /Security/);
  assert.match(workPermitStageLabel(rec('menunggu-fms', '2026-12-26', '08:00')), /FMS/);
});

test('izin lama diajukan dibaca menunggu Unit HSE, tidak mundur', () => {
  assert.equal(workPermitApprovalStage(rec('diajukan', '2026-12-26', '08:00')), 'hse');
  assert.match(workPermitStageLabel(rec('diajukan', '2026-12-26', '08:00')), /Unit HSE/);
});

test('siapa boleh menyetujui tiap tahap', () => {
  assert.equal(canApproveWorkPermitStage('security', 'security'), true);
  assert.equal(canApproveWorkPermitStage('security', 'hse'), false);
  assert.equal(canApproveWorkPermitStage('security', 'fms'), false);
  assert.equal(canApproveWorkPermitStage('hse', 'hse'), true);
  assert.equal(canApproveWorkPermitStage('fmsga', 'fms'), true);
  assert.equal(canApproveWorkPermitStage('fmsga', 'hse'), false);
  // Pelaksana sementara tahap FMS selama akun FMS belum dibuat.
  assert.equal(canApproveWorkPermitStage('fabian', 'fms'), true);
  assert.equal(canApproveWorkPermitStage('hse', 'fms'), true);
  assert.equal(canApproveWorkPermitStage('tamu', 'security'), false);
});

test('perpanjangan beralur sama, perpanjangan lama menunggu HSE', () => {
  assert.equal(workPermitExtensionApprovalStage({ stage: 'menunggu-security' }), 'security');
  assert.equal(workPermitExtensionApprovalStage({ stage: 'menunggu-fms' }), 'fms');
  assert.equal(workPermitExtensionApprovalStage({}), 'hse');
  assert.equal(workPermitExtensionApprovalStage(undefined), null);
});

import {
  workPermitApprovalActionLabel,
  workPermitApprovalVerb,
} from './workPermitFlow.ts';

test('tahap Security tampil sebagai Mengetahui Security', () => {
  assert.equal(workPermitApprovalActionLabel('security'), 'Mengetahui Security');
  assert.equal(workPermitApprovalActionLabel('hse'), 'Persetujuan Unit HSE');
  assert.equal(workPermitApprovalVerb('security'), 'Mengetahui');
  assert.equal(workPermitApprovalVerb('fms'), 'Setujui');
  assert.match(
    workPermitStageLabel(rec('menunggu-security', '2026-12-26', '08:00')),
    /Mengetahui Security/
  );
  assert.match(
    workPermitStageLabel(rec('menunggu-fms', '2026-12-26', '08:00')),
    /Mengetahui Security & Disetujui Unit HSE/
  );
});
