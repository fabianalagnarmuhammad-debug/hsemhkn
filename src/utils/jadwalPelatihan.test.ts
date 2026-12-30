import test from 'node:test';
import assert from 'node:assert/strict';
import {
  daysUntilJadwal,
  emailReminderKey,
  isJadwalPelatihanRecord,
  jadwalPelatihanReminders,
  jadwalStatusLabel,
  jakartaTodayIso,
} from './jadwalPelatihan.ts';

function rec(id: string, tanggal: string, jamMulai = '09:00') {
  return {
    id,
    moduleId: 'pelatihan',
    subCategory: 'Jadwal Pelatihan Setahun',
    date: tanggal,
    jadwalPelatihanData: {
      agenda: `Pelatihan ${id}`,
      tanggal,
      jamMulai,
      tempat: 'Ruang Serbaguna',
      tahun: Number(tanggal.slice(0, 4)),
    },
  } as never;
}

test('hari ini menurut Asia/Jakarta, bukan UTC', () => {
  // 2026-12-30T18:30Z = 2026-12-31 01.30 WIB.
  assert.equal(jakartaTodayIso(new Date('2026-12-30T18:30:00Z')), '2026-12-31');
  assert.equal(jakartaTodayIso(new Date('2026-12-30T10:00:00Z')), '2026-12-30');
});

test('selisih hari kalender H-7 s.d. lewat', () => {
  assert.equal(daysUntilJadwal('2027-01-06', '2026-12-30'), 7);
  assert.equal(daysUntilJadwal('2026-12-31', '2026-12-30'), 1);
  assert.equal(daysUntilJadwal('2026-12-30', '2026-12-30'), 0);
  assert.equal(daysUntilJadwal('2026-12-29', '2026-12-30'), -1);
  assert.equal(daysUntilJadwal('bukan-tanggal', '2026-12-30'), null);
});

test('pengingat hanya H-7 s.d. H-1, terurut terdekat', () => {
  const records = [
    rec('h8', '2027-01-07'),
    rec('h7', '2027-01-06'),
    rec('h1', '2026-12-31'),
    rec('h0', '2026-12-30'),
    rec('lewat', '2026-12-20'),
    { id: 'lain', moduleId: 'pelatihan', subCategory: 'Umum', date: '2026-12-31' } as never,
  ];
  const reminders = jadwalPelatihanReminders(records, '2026-12-30');
  assert.deepEqual(
    reminders.map((r) => [r.record.id, r.daysLeft]),
    [
      ['h1', 1],
      ['h7', 7],
    ]
  );
});

test('label status dan kunci email per hari-H', () => {
  assert.equal(jadwalStatusLabel(8), 'Terjadwal');
  assert.equal(jadwalStatusLabel(7), 'H-7');
  assert.equal(jadwalStatusLabel(1), 'H-1');
  assert.equal(jadwalStatusLabel(0), 'Hari ini');
  assert.equal(jadwalStatusLabel(-2), 'Sudah lewat');
  assert.equal(emailReminderKey('2027-01-06', 7), '2027-01-06:H-7');
  assert.equal(isJadwalPelatihanRecord(rec('x', '2027-01-06')), true);
  assert.equal(
    isJadwalPelatihanRecord({ subCategory: 'Jadwal Pelatihan Setahun' }),
    true
  );
  assert.equal(isJadwalPelatihanRecord({ subCategory: 'Umum' }), false);
});
