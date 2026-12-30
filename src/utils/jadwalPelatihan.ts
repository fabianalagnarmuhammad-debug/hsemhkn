/**
 * Jadwal Pelatihan Setahun (butir 4 batch 2026-12-30).
 *
 * Unit HSE mengatur jadwal semua pelatihan selama setahun
 * (tanggal, jam, tempat, agenda/judul) di bagian Pelatihan.
 * Hanya HSE (Fabian & Unit HSE) dan HC yang boleh melihatnya;
 * HC hanya melihat. Pengingat tampil di web app setiap hari
 * mulai H-7 sampai H-1 sebelum tanggal pelatihan.
 *
 * Data tersimpan sebagai record HseRecord biasa
 * (jadwalPelatihanData, modul pelatihan) supaya ikut pola
 * sinkronisasi spreadsheet modul utama (modulLainSheets,
 * kelompok recordLain) sejak versi pertama, dengan tab
 * tersendiri `jadwal_pelatihan` — pola yang sama dengan
 * Monitoring MCU (tab monitoring_mcu) — agar datanya tidak
 * ikut tab record_lainnya yang dibaca peran lain.
 */
import type { HseRecord } from '../types/hse';

export const JADWAL_PELATIHAN_SUBCATEGORY = 'Jadwal Pelatihan Setahun';

/** Pengingat tampil mulai H-7 sampai H-1 (inklusif). */
export const JADWAL_PELATIHAN_REMINDER_DAYS = 7;

export function isJadwalPelatihanRecord(rec: Partial<HseRecord>): boolean {
  return (
    rec.jadwalPelatihanData != null ||
    rec.subCategory === JADWAL_PELATIHAN_SUBCATEGORY
  );
}

/** Tanggal hari ini (YYYY-MM-DD) menurut zona Asia/Jakarta. */
export function jakartaTodayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function isoToUtcMs(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/**
 * Selisih hari kalender dari hari ini (Asia/Jakarta) ke tanggal
 * pelatihan: 7 berarti H-7, 1 berarti H-1, 0 hari ini, negatif
 * sudah lewat. Null bila tanggal tidak valid.
 */
export function daysUntilJadwal(
  tanggal: string,
  todayIso: string = jakartaTodayIso()
): number | null {
  const target = isoToUtcMs(tanggal);
  const today = isoToUtcMs(todayIso);
  if (target === null || today === null) return null;
  return Math.round((target - today) / 86_400_000);
}

export interface JadwalPelatihanReminder {
  record: HseRecord;
  /** 7 = H-7 … 1 = H-1. */
  daysLeft: number;
}

/**
 * Jadwal yang masuk jendela pengingat hari ini (H-7 s.d. H-1),
 * terurut dari yang paling dekat. Jadwal hari ini (H-0) dan yang
 * sudah lewat tidak masuk pengingat, sesuai permintaan pengguna.
 */
export function jadwalPelatihanReminders(
  records: HseRecord[],
  todayIso: string = jakartaTodayIso()
): JadwalPelatihanReminder[] {
  return records
    .filter(isJadwalPelatihanRecord)
    .map((record) => ({
      record,
      daysLeft: daysUntilJadwal(
        record.jadwalPelatihanData?.tanggal || record.date,
        todayIso
      ),
    }))
    .filter(
      (entry): entry is JadwalPelatihanReminder =>
        entry.daysLeft !== null &&
        entry.daysLeft >= 1 &&
        entry.daysLeft <= JADWAL_PELATIHAN_REMINDER_DAYS
    )
    .sort(
      (a, b) =>
        a.daysLeft - b.daysLeft ||
        (a.record.jadwalPelatihanData?.jamMulai || '').localeCompare(
          b.record.jadwalPelatihanData?.jamMulai || ''
        )
    );
}

/** Kunci penanda email pengingat per hari-H, mis. "2027-01-05:H-3". */
export function emailReminderKey(tanggal: string, daysLeft: number): string {
  return `${tanggal}:H-${daysLeft}`;
}

/** Label status jadwal relatif terhadap hari ini. */
export function jadwalStatusLabel(daysLeft: number | null): string {
  if (daysLeft === null) return '-';
  if (daysLeft > JADWAL_PELATIHAN_REMINDER_DAYS) return 'Terjadwal';
  if (daysLeft >= 1) return `H-${daysLeft}`;
  if (daysLeft === 0) return 'Hari ini';
  return 'Sudah lewat';
}

export function formatJadwalTanggalId(iso?: string): string {
  if (!iso) return '-';
  const parsed = new Date(`${iso}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? iso
    : parsed.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
}

export function formatJadwalJam(jamMulai?: string, jamSelesai?: string): string {
  const mulai = (jamMulai || '').trim();
  const selesai = (jamSelesai || '').trim();
  if (!mulai && !selesai) return '-';
  if (mulai && selesai) return `${mulai}–${selesai} WIB`;
  return `${mulai || selesai} WIB`;
}

/** Tahun jadwal: dari payload, cadangan dari tanggal/record. */
export function jadwalTahunOf(rec: HseRecord): string {
  const tahun = rec.jadwalPelatihanData?.tahun;
  if (typeof tahun === 'number' && tahun > 0) return String(tahun);
  return (rec.jadwalPelatihanData?.tanggal || rec.date || '').slice(0, 4);
}
