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
  assert.equal(workPermitDisplayState(rec('diajukan', '2026-12-26', '08:00'), now), 'diajukan');
  assert.match(workPermitStageLabel(rec('disetujui', '2026-12-24', '09:00'), now), /Perpanjangan/);
});
