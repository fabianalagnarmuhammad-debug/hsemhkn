import assert from 'node:assert/strict';
import test from 'node:test';
import type { IncidentReport } from '../types/hse';
import { buildSingleWorkAccidentReport } from './exportHelpers';
import {
  WORK_ACCIDENT_DOC_CODE,
  buildIncidentSummaryTitle,
  createEmptyWorkAccidentForm,
  formatVictimStatusLabel,
  mapOfficerImpactToSeverity,
  resolveWorkAccidentFormData,
} from './workAccidentForm';

test('workAccidentForm defaults and severity mapping follow MHKN/K3/026/2024/01', () => {
  const form = createEmptyWorkAccidentForm();
  assert.equal(form.docCode, WORK_ACCIDENT_DOC_CODE);
  assert.equal(form.kotaPengesahan, 'Jakarta');
  assert.equal(form.diketahuiOlehJabatan, 'Unit Head HSE');

  assert.equal(mapOfficerImpactToSeverity('Tidak ada cedera'), 'Rendah');
  assert.equal(mapOfficerImpactToSeverity('Cedera ringan'), 'Rendah');
  assert.equal(mapOfficerImpactToSeverity('Cedera sedang'), 'Sedang');
  assert.equal(mapOfficerImpactToSeverity('Cedera berat'), 'Tinggi');
  assert.equal(mapOfficerImpactToSeverity('Kematian'), 'Kritis');

  form.nama = 'Siti Rahma';
  form.statusKorbanGroup = 'karyawan_tetap';
  form.statusKorbanDetail = 'Perawat';
  form.jenisPekerjaanKecelakaan = 'Memasang infus pasien IGD';
  assert.equal(formatVictimStatusLabel(form), 'Karyawan tetap RS — Perawat');
  assert.equal(buildIncidentSummaryTitle(form), 'Memasang infus pasien IGD — Siti Rahma');
});

test('buildSingleWorkAccidentReport produces complete MHKN/K3/026/2024/01 rows', () => {
  const form = createEmptyWorkAccidentForm();
  form.nama = 'Budi Santoso';
  form.jenisKelamin = 'Laki-Laki';
  form.unitKerjaBagian = 'IGD Lantai 1';
  form.lokasiKejadian = 'IGD Lantai 1';
  form.kronologis = 'Tertusuk jarum saat tindakan infus dengan sarung tangan lengkap.';
  form.akibatPetugas = 'Cedera ringan';
  form.pertolonganPertama = 'Cuci air mengalir dan periksa dokter IGD.';

  const incident: IncidentReport = {
    id: 'inc-test-1',
    code: 'KAK-MHKN-2026-099',
    title: 'Memasang infus — Budi Santoso',
    category: 'Kecelakaan Kerja (KAK)',
    severity: 'Rendah',
    location: 'IGD Lantai 1',
    unitPelapor: 'IGD Lantai 1',
    reporterName: 'Budi Santoso',
    reporterRole: 'Keperawatan',
    occurredAt: '2026-12-03T08:00:00.000Z',
    description: form.kronologis,
    immediateAction: form.pertolonganPertama,
    affectedPerson: form.nama,
    formData: form,
    checklist: [],
    verifications: [],
    overallStatus: 'Baru Masuk',
    sourceChannel: 'Web Portal',
    createdAt: '2026-12-03T08:10:00.000Z',
  };

  const resolved = resolveWorkAccidentFormData(incident);
  assert.equal(resolved.nama, 'Budi Santoso');

  const report = buildSingleWorkAccidentReport(incident, 'Admin HSE');
  assert.ok(report.title.includes('KAK-MHKN-2026-099'));
  assert.ok(report.rows.some((r) => r[1] === '1. Nama' && r[2] === 'Budi Santoso'));
  assert.ok(report.rows.some((r) => r[1] === '7a. Akibat pada Petugas' && r[2] === 'Cedera ringan'));
  assert.equal(report.signatories?.length, 5);
  assert.ok(report.signatories?.some((s) => s.role === 'Unit PPI'));
  assert.ok(report.signatories?.some((s) => s.role === 'Unit QRM'));
});
