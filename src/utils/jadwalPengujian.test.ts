import assert from 'node:assert/strict';
import test from 'node:test';
import type { HseRecord } from '../types/hse.ts';
import {
  isJadwalPengujianRecord,
  jadwalPengujianReminders,
  jadwalPengujianTahunOf,
} from './jadwalPengujian.ts';

function rec(
  id: string,
  jenis: 'mcfa' | 'hydrant' | 'siamese',
  tanggal: string,
  keterangan = 'Belum Selesai'
): HseRecord {
  return {
    id,
    moduleId: 'k3_proteksi_kebakaran',
    subCategory: `Jadwal Pengujian ${jenis.toUpperCase()}`,
    date: tanggal,
    jadwalPengujianData: {
      jenis,
      nama: `Pengujian ${jenis}`,
      tanggal,
      jamMulai: '09:00',
      tahun: Number(tanggal.slice(0, 4)),
      keterangan,
      hariTanggal: '',
      waktu: '09.00 - 12.00',
      totalJamPengujian: '3',
      totalPeserta: '',
      petugas: 'Tim HSE',
    },
  } as unknown as HseRecord;
}

test('jadwal pengujian dikenali per jenis', () => {
  assert.equal(isJadwalPengujianRecord(rec('a', 'mcfa', '2027-01-05'), 'mcfa'), true);
  assert.equal(isJadwalPengujianRecord(rec('a', 'mcfa', '2027-01-05'), 'hydrant'), false);
  assert.equal(isJadwalPengujianRecord(rec('b', 'siamese', '2027-01-05')), true);
  assert.equal(
    isJadwalPengujianRecord({ subCategory: 'Pengujian MCFA' }),
    false
  );
});

test('pengingat H-7 s.d. H-1 hanya jenisnya dan belum selesai', () => {
  const records = [
    rec('h7', 'hydrant', '2027-01-06'),
    rec('h2', 'hydrant', '2027-01-01'),
    rec('selesai', 'hydrant', '2027-01-03', 'Selesai'),
    rec('mcfa', 'mcfa', '2027-01-03'),
    rec('lewat', 'hydrant', '2026-12-29'),
  ];
  const reminders = jadwalPengujianReminders(records, 'hydrant', '2026-12-30');
  assert.deepEqual(
    reminders.map((r) => [r.record.id, r.daysLeft]),
    [
      ['h2', 2],
      ['h7', 7],
    ]
  );
});

test('tahun jadwal pengujian dari payload', () => {
  assert.equal(jadwalPengujianTahunOf(rec('a', 'mcfa', '2028-02-01')), '2028');
});
