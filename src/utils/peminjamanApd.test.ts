import test from 'node:test';
import assert from 'node:assert/strict';
import { isPeminjamanOverdue, peminjamanReturnDeadline } from './peminjamanApd.ts';
import { checklistSignStage } from './checklistVerifications.ts';

function rec(stage: string, tanggalPengembalian: string, jamPengembalian: string) {
  return {
    kind: 'APD' as const, peminjam: 'Budi', jamPakai: '08:00', jamSelesai: '10:00',
    tanggal: '2026-12-22', tanggalPengembalian, jamPengembalian,
    stage: stage as never,
  };
}

test('terlambat hanya sesudah tenggat dan status diambil', () => {
  const now = new Date('2026-12-22T05:00:00Z'); // 12:00 WIB
  assert.equal(isPeminjamanOverdue(rec('diambil', '2026-12-22', '10:00'), now), true);
  assert.equal(isPeminjamanOverdue(rec('diambil', '2026-12-22', '13:00'), now), false);
  assert.equal(isPeminjamanOverdue(rec('dikembalikan', '2026-12-22', '10:00'), now), false);
  assert.equal(isPeminjamanOverdue(rec('diajukan', '2026-12-22', '10:00'), now), false);
});

test('tenggat memakai zona Asia/Jakarta', () => {
  assert.equal(peminjamanReturnDeadline(rec('diambil', '2026-12-22', '10:00'))?.toISOString(), '2026-12-22T03:00:00.000Z');
});

test('tahap tanda tangan ceklis berurutan', () => {
  assert.equal(checklistSignStage(null, false), 'belum-selesai');
  assert.equal(checklistSignStage(null, true), 'menunggu-unit-head');
  const base = { formId: 'apar' as const, year: 2026, monthIndex: 11, verifiedBy: 'Dedi Handoko', verifiedAt: '' };
  assert.equal(checklistSignStage(base, true), 'menunggu-kadept');
  assert.equal(checklistSignStage({ ...base, kadept: { name: 'Suwari', title: 'Kadept FMSGA', signedAt: '' } }, true), 'tuntas');
});

import { activeApdLoansByJenis, isApdDiLuarInventaris, jenisApdLabel } from './peminjamanApd.ts';

test('APD manual di luar inventaris tidak mengubah status inventaris', () => {
  const manual = {
    code: 'PINJAM-APD-2026-009',
    peminjamanApdData: {
      kind: 'APD' as const, peminjam: 'Budi', jenisApd: 'Helm Proyek X',
      jenisApdDiLuarInventaris: true,
      jamPakai: '08:00', jamSelesai: '10:00', tanggal: '2026-12-29',
      tanggalPengembalian: '2026-12-29', jamPengembalian: '12:00',
      stage: 'diambil' as const,
    },
  };
  const inventaris = {
    code: 'PINJAM-APD-2026-010',
    peminjamanApdData: { ...manual.peminjamanApdData, jenisApd: 'Helm Safety', jenisApdDiLuarInventaris: false },
  };
  assert.equal(isApdDiLuarInventaris(manual.peminjamanApdData), true);
  assert.equal(jenisApdLabel(manual.peminjamanApdData), 'Helm Proyek X (di luar inventaris)');
  const aktif = activeApdLoansByJenis([manual, inventaris] as never);
  assert.equal(aktif.has('helm proyek x'), false);
  assert.equal(aktif.get('helm safety')?.length, 1);
});
