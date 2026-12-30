/**
 * Jadwal Pengujian (permintaan pengguna 2026-12-31): tabel
 * jadwal seperti LIST TRAINING di bagian Pengujian MCFA,
 * Pengujian Hydrant, dan Pengujian Siamese — judul diikuti
 * tahun, dropdown tahun, kolom No | Nama Pengujian |
 * Hari/Tanggal | Waktu | Total Jam Pengujian | Total Peserta |
 * Pemateri/Petugas | Keterangan chip Selesai/Belum Selesai.
 * Tambah/edit/hapus hanya Unit HSE; melihat mengikuti hak
 * akses bagian pengujiannya masing-masing. Pengingat H-7 s.d.
 * H-1 tampil di web app pada tabelnya.
 *
 * Data tersimpan sebagai record HseRecord biasa
 * (jadwalPengujianData, modul k3_proteksi_kebakaran) kelompok
 * proteksiLain dengan tab tersendiri `jadwal_pengujian` di
 * spreadsheet database, pola yang sama dengan
 * jadwal_pelatihan, Sheets otomatis tanpa saklar/panel.
 */
import type { HseRecord, JadwalPengujianJenis } from '../types/hse';
import { daysUntilJadwal, jakartaTodayIso } from './jadwalPelatihan';

export const JADWAL_PENGUJIAN_SUBCATEGORY: Record<JadwalPengujianJenis, string> = {
  mcfa: 'Jadwal Pengujian MCFA',
  hydrant: 'Jadwal Pengujian Hydrant',
  siamese: 'Jadwal Pengujian Siamese',
};

export const JADWAL_PENGUJIAN_JUDUL: Record<JadwalPengujianJenis, string> = {
  mcfa: 'LIST PENGUJIAN MCFA MHKN',
  hydrant: 'LIST PENGUJIAN HYDRANT MHKN',
  siamese: 'LIST PENGUJIAN SIAMESE MHKN',
};

export function isJadwalPengujianRecord(
  rec: Partial<HseRecord>,
  jenis?: JadwalPengujianJenis
): boolean {
  if (rec.jadwalPengujianData != null) {
    return !jenis || rec.jadwalPengujianData.jenis === jenis;
  }
  const sub = rec.subCategory || '';
  if (jenis) return sub === JADWAL_PENGUJIAN_SUBCATEGORY[jenis];
  return Object.values(JADWAL_PENGUJIAN_SUBCATEGORY).includes(sub);
}

/** Tahun jadwal pengujian: dari payload, cadangan dari tanggal. */
export function jadwalPengujianTahunOf(rec: HseRecord): string {
  const tahun = rec.jadwalPengujianData?.tahun;
  if (typeof tahun === 'number' && tahun > 0) return String(tahun);
  return (rec.jadwalPengujianData?.tanggal || rec.date || '').slice(0, 4);
}

export interface JadwalPengujianReminder {
  record: HseRecord;
  /** 7 = H-7 … 1 = H-1. */
  daysLeft: number;
}

/** Jadwal pengujian satu jenis dalam jendela pengingat H-7 s.d. H-1. */
export function jadwalPengujianReminders(
  records: HseRecord[],
  jenis: JadwalPengujianJenis,
  todayIso: string = jakartaTodayIso()
): JadwalPengujianReminder[] {
  return records
    .filter(
      (rec) =>
        isJadwalPengujianRecord(rec, jenis) &&
        rec.jadwalPengujianData?.keterangan !== 'Selesai'
    )
    .map((record) => ({
      record,
      daysLeft: daysUntilJadwal(
        record.jadwalPengujianData?.tanggal || record.date,
        todayIso
      ),
    }))
    .filter(
      (entry): entry is JadwalPengujianReminder =>
        entry.daysLeft !== null && entry.daysLeft >= 1 && entry.daysLeft <= 7
    )
    .sort(
      (a, b) =>
        a.daysLeft - b.daysLeft ||
        (a.record.jadwalPengujianData?.jamMulai || '').localeCompare(
          b.record.jadwalPengujianData?.jamMulai || ''
        )
    );
}
