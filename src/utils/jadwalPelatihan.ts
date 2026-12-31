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
    .filter(
      (rec) =>
        isJadwalPelatihanRecord(rec) &&
        !rec.jadwalPelatihanData?.seedDeleted &&
        rec.jadwalPelatihanData?.keterangan !== 'Selesai'
    )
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

/**
 * Data awal tahun 2026 persis tabel contoh pengguna
 * "LIST TRAINING HSE & FMSGA MHKN 2026" tab 2026
 * (38 baris, ejaan asli dipertahankan, termasuk "Febuari"
 * dan "Pananaran"). Keterangan pada contoh tertulis
 * "Selesai" / "Belum Selesai".
 */
export interface JadwalPelatihanSeedRow {
  no: number;
  nama: string;
  hari: string;
  waktu: string;
  jam: string;
  peserta: string;
  pemateri: string;
  ket: string;
}

export const JADWAL_PELATIHAN_SEED_2026: JadwalPelatihanSeedRow[] = [
  {
    "no": 1,
    "nama": "Pelatihan APAR",
    "hari": "18-20 Febuari 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "3",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Selesai"
  },
  {
    "no": 2,
    "nama": "Pelatihan tim Tanggap Darurat dan Evakuasi",
    "hari": "31 Juli 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 3,
    "nama": "Pelatihan tim Tanggap Darurat",
    "hari": "27-28 Agustus 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 4,
    "nama": "Sosialisasi Ergonomi Kerja",
    "hari": "17-18 September 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 5,
    "nama": "Sosialisasi Ergonomi Kerja",
    "hari": "22-23 Oktober 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 6,
    "nama": "Sosialisasi Pengelolaan limbah dan Bahan B3 dan Pelatihan Penanganan Tumpahan (Spill Kit) dan  Penanganan Pananaran Bahan B3 ",
    "hari": "27 Febuari 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "3",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Selesai"
  },
  {
    "no": 7,
    "nama": "Sosialisasi Pengelolaan limbah dan bahan B3",
    "hari": "06-07 Agustus 2026",
    "waktu": "09.30 -12.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 8,
    "nama": "Pelatihan Penanganan Tumpahan (Spill Kit) dan  Penanganan Pananaran Bahan B3 ",
    "hari": "22 Mei 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "3",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 9,
    "nama": "Pelatihan Penanganan Tumpahan (Spill Kit) dan  Penanganan Pananaran Bahan B3 ",
    "hari": "17 Juli 2026",
    "waktu": "09.00 -12.00",
    "jam": "3",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 10,
    "nama": "Pelatihan Penanganan Tumpahan (Spill Kit) dan  Penanganan Pananaran Bahan B3 ",
    "hari": "15-16 Oktober 2026",
    "waktu": "09.00 -12.00",
    "jam": "3",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 11,
    "nama": "Pelatihan Hydrant Outdoor (Halaman)",
    "hari": "30-31  Maret 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 12,
    "nama": "Pelatihan Hydrant Outdoor (Halaman)",
    "hari": "15-16 April 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 13,
    "nama": "Simulasi Code Red seluruh penghuni dan Code Purple",
    "hari": "",
    "waktu": "14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 14,
    "nama": "Simulasi Code Red di OT dan Code Purple",
    "hari": "",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 15,
    "nama": "Simulasi Code Red di Dapur dan Code Purple",
    "hari": "",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 16,
    "nama": "Simulasi Code Red di area Kritikal dan Code Purple",
    "hari": "",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 17,
    "nama": "Simulasi Code Red di Radiologi dan Code Purple",
    "hari": "",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 18,
    "nama": "Simulasi Code Red di Laboratorium dan Code Purple",
    "hari": "",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 19,
    "nama": "Simulasi Code Pink",
    "hari": "",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 20,
    "nama": "Simulasi Code Green dan Code Purple",
    "hari": "",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 21,
    "nama": "Simulasi Code Yellow",
    "hari": "",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 22,
    "nama": "Simulasi Code Grey",
    "hari": "",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 23,
    "nama": "Pelatihan Evakuasi Bencana",
    "hari": "21-22 Mei 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 24,
    "nama": "Pelatihan Evakuasi Bencana",
    "hari": "11-12 Juni 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 25,
    "nama": "Pelatihan P3K",
    "hari": "19-20 November 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 26,
    "nama": "Pelatihan P3K",
    "hari": "17-18 Oktober 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 27,
    "nama": "Sosialisasi FMS & HSE (MFK)",
    "hari": "16-17 April 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "4",
    "peserta": "",
    "pemateri": "Tim FMS & HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 28,
    "nama": "Sosialisasi FMS & HSE (MFK)",
    "hari": "1-2 Oktober 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "4",
    "peserta": "",
    "pemateri": "Tim FMS & HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 29,
    "nama": "Pelatihan terjebak lift",
    "hari": "25-26 Juni 2026",
    "waktu": "09.00 -12.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim FMSGA & HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 30,
    "nama": "Simulasi MCFA",
    "hari": "24 Juni 2026",
    "waktu": "06.30-0715",
    "jam": "1",
    "peserta": "",
    "pemateri": "Tim FMSGA & HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 31,
    "nama": "Simulasi MCFA",
    "hari": "04 Desember 2026",
    "waktu": "06.30-07.15",
    "jam": "1",
    "peserta": "",
    "pemateri": "Tim FMSGA & HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 32,
    "nama": "Training Pemeliharaan Alat Medis",
    "hari": "28 Januari 2026",
    "waktu": "09.00 - 11.00\n14.00 - 16.00",
    "jam": "2",
    "peserta": "",
    "pemateri": "Biomedis",
    "ket": "Selesai"
  },
  {
    "no": 33,
    "nama": "Training pemasangan tabung gas medis",
    "hari": "30 Januari 2026",
    "waktu": "\n14.00 - 15.00",
    "jam": "1",
    "peserta": "",
    "pemateri": "Tim FMS & Biomedis",
    "ket": "Selesai"
  },
  {
    "no": 34,
    "nama": "Pelatihan Hydrant Outdoor",
    "hari": "24 Juli 2026",
    "waktu": "14.00 - 15.02",
    "jam": "2",
    "peserta": "",
    "pemateri": "Tim HSE",
    "ket": "Belum Selesai"
  },
  {
    "no": 35,
    "nama": "Simulasi Parsial Code Red dan Code Purple (IPD LT 8, 7, 5)",
    "hari": "03 Juni 2026",
    "waktu": "14.00 - 15.00",
    "jam": "1",
    "peserta": "40 Orang",
    "pemateri": "Tim HSE",
    "ket": "Selesai"
  },
  {
    "no": 36,
    "nama": "Simulasi Parsial Code Red dan Code Purple (Kritikal Lt 6)",
    "hari": "20 Mei 2026",
    "waktu": "14.00 - 15.00",
    "jam": "1",
    "peserta": "29 Orang",
    "pemateri": "Tim HSE",
    "ket": "Selesai"
  },
  {
    "no": 37,
    "nama": "Simulasi Parsial Code Pink LDR Lt 7",
    "hari": "30 April 2026",
    "waktu": "14.00 - 15.00",
    "jam": "1",
    "peserta": "21 Orang",
    "pemateri": "Tim HSE",
    "ket": "Selesai"
  },
  {
    "no": 38,
    "nama": "Simulasi Parsial Code Red dan Code Purple (IPD LT 8, 7, 5)",
    "hari": "03 Juni 2026",
    "waktu": "14.00 - 15.01",
    "jam": "1",
    "peserta": "40 Orang",
    "pemateri": "Tim HSE",
    "ket": "Selesai"
  }
];

const BULAN_ID: Record<string, number> = {
  januari: 1, februari: 2, febuari: 2, maret: 3, april: 4, mei: 5,
  juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10,
  november: 11, desember: 12,
};

/**
 * Tanggal ISO (YYYY-MM-DD) dari teks Hari/Tanggal contoh,
 * mengambil hari pertama rentang, mis. "18-20 Febuari 2026"
 * -> "2026-02-18". Kosong bila tidak terbaca; pengingat
 * H-7 s.d. H-1 hanya berjalan untuk tanggal yang terbaca.
 */
export function parseHariTanggalToIso(text: string, tahun: number): string {
  const match = /(\d{1,2})(?:\s*-\s*\d{1,2})?\s+([A-Za-z]+)\s+(\d{4})/.exec(text || '');
  if (!match) return '';
  const bulan = BULAN_ID[match[2].toLowerCase()];
  if (!bulan) return '';
  const hari = Number(match[1]);
  const yyyy = Number(match[3]) || tahun;
  return `${yyyy}-${String(bulan).padStart(2, '0')}-${String(hari).padStart(2, '0')}`;
}

/** Jam mulai pertama dari teks Waktu contoh, mis. "09.00 -12.00" -> "09:00". */
export function parseWaktuMulai(text: string): string {
  const match = /(\d{1,2})[.:](\d{2})/.exec(text || '');
  if (!match) return '';
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}
