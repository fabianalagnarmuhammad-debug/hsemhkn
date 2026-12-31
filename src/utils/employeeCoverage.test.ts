import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIRE_TRAINING_COVERAGE_LABEL,
  pelatihanCoverageByYear,
  pelatihanJenisOf,
} from './employeeCoverage.ts';

function peserta(id: string, jenis: string | undefined, nama = id) {
  return {
    id,
    moduleId: 'pelatihan',
    subCategory: 'Peserta Pelatihan Penanggulangan Kebakaran',
    title: nama,
    location: 'HSE',
    date: '2026-06-03',
    pelatihanPesertaData: {
      namaKaryawan: nama,
      unit: 'HSE',
      tanggalPelatihan: '2026-06-03',
      jenisPelatihan: jenis,
      status: 'Sudah Mengikuti',
      keterangan: '',
    },
  } as never;
}

test('diagram mengikuti jenis pelatihan terpilih', () => {
  const records = [
    peserta('a', 'Pelatihan APAR'),
    peserta('b', 'Pelatihan APAR'),
    peserta('c', FIRE_TRAINING_COVERAGE_LABEL),
  ];
  const apar = pelatihanCoverageByYear(records, 504, 'Pelatihan APAR');
  assert.equal(apar.find((r) => r.tahun === '2026')?.sudah, 2);
  assert.equal(apar.find((r) => r.tahun === '2026')?.belum, 502);
  const kebakaran = pelatihanCoverageByYear(records, 504);
  assert.equal(kebakaran.find((r) => r.tahun === '2026')?.sudah, 1);
});

test('data lama tanpa jenis terbaca sebagai kebakaran', () => {
  const lama = peserta('lama', undefined);
  assert.equal(pelatihanJenisOf(lama), FIRE_TRAINING_COVERAGE_LABEL);
  const rows = pelatihanCoverageByYear([lama], 10, FIRE_TRAINING_COVERAGE_LABEL);
  assert.equal(rows.find((r) => r.tahun === '2026')?.sudah, 1);
});
