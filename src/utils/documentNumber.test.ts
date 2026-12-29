import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateDocumentNumber,
  displayDocumentNumber,
  incidentDocumentPattern,
  recordDocumentPattern,
} from './documentNumber.ts';

test('pola lama dipertahankan per jenis', () => {
  assert.equal(
    recordDocumentPattern(
      { moduleId: 'k3_keselamatan_kerja', subCategory: 'Izin Kerja', workPermitFormData: { kind: 'hot' } as never },
      2026
    ).prefix,
    'IK-HOT-2026-'
  );
  assert.equal(
    recordDocumentPattern({ moduleId: 'k3_keselamatan_kerja', subCategory: 'Peminjaman APD' }, 2026).prefix,
    'PINJAM-APD-2026-'
  );
  assert.equal(incidentDocumentPattern('tertusuk_jarum', 2026).prefix, 'NSI-MHKN-2026-');
  assert.equal(incidentDocumentPattern('umum', 2027).prefix, 'INC-MHKN-2027-');
});

test('jenis tanpa pola lama memakai format seragam', () => {
  assert.equal(
    recordDocumentPattern({ moduleId: 'k3_laporan_p2k3', subCategory: 'Laporan Komite K3' }, 2026).prefix,
    'KOMITE-K3-MHKN-2026-'
  );
  assert.equal(
    recordDocumentPattern(
      { moduleId: 'k3_proteksi_kebakaran', subCategory: 'MCFA', mcfaBeritaAcaraData: {} as never },
      2026
    ).prefix,
    'BA-MCFA-2026-'
  );
  assert.equal(
    recordDocumentPattern({ moduleId: 'ling_pest_control', subCategory: 'Umum' }, 2026).prefix,
    'PEST-MHKN-2026-'
  );
});

test('urut per jenis per tahun, tidak memakai ulang nomor terhapus', () => {
  const counters: Record<string, number> = {};
  const hot = recordDocumentPattern(
    { moduleId: 'k3_keselamatan_kerja', workPermitFormData: { kind: 'hot' } as never },
    2026
  );
  const umum = recordDocumentPattern(
    { moduleId: 'k3_keselamatan_kerja', workPermitFormData: { kind: 'umum' } as never },
    2026
  );
  assert.equal(allocateDocumentNumber(counters, hot, ['IK-HOT-2026-004']), 'IK-HOT-2026-005');
  // Jenis lain urut sendiri, tidak ikut meloncat.
  assert.equal(allocateDocumentNumber(counters, umum, []), 'IK-UMUM-2026-001');
  // Dokumen 005 dihapus: nomor berikutnya tetap 006.
  assert.equal(allocateDocumentNumber(counters, hot, ['IK-HOT-2026-004']), 'IK-HOT-2026-006');
  // Tahun baru urut dari awal lagi.
  const hot2027 = recordDocumentPattern(
    { moduleId: 'k3_keselamatan_kerja', workPermitFormData: { kind: 'hot' } as never },
    2027
  );
  assert.equal(allocateDocumentNumber(counters, hot2027, []), 'IK-HOT-2027-001');
});

test('nomor lama ditampilkan apa adanya', () => {
  assert.equal(displayDocumentNumber({ code: 'KODE-LAMA-123' }), 'KODE-LAMA-123');
  assert.equal(
    displayDocumentNumber({ code: 'IK-HOT-2026-001', nomorDokumen: 'IK-HOT-2026-001' }),
    'IK-HOT-2026-001'
  );
});
