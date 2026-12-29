import type { EmergencyCallLiftPayload, HseRecord } from '../types/hse';

/**
 * Ceklis Pemeriksaan Emergency Call Lift mengikuti unggahan pengguna
 * (2026-12-23): Formulir Inspeksi Keselamatan Fasilitas Rumah Sakit,
 * pemeriksaan rutin sistem interkom darurat, alarm lokal, dan koneksi
 * ruang Fire Command Center (FCC). Dilakukan bulanan seperti APAR
 * (hanya tanggal 1, terkunci sesudahnya, koreksi Admin HSE beralasan)
 * dan tiap unit berlabel barcode/QR.
 */

export const EMERGENCY_CALL_LIFT_SUBCATEGORY = 'Uji Coba — Emergency Call Lift';

export interface EmergencyCallLiftUnit {
  id: string;
  nama: string;
  jenisLift: string;
  lokasi: string;
  barcodeValue: string;
}

/** Unit lift MHKN mengikuti lokasi bawaan bagian Emergency Call Lift yang sudah ada. */
export const EMERGENCY_CALL_LIFT_UNITS: EmergencyCallLiftUnit[] = [
  {
    id: 'lift-pasien',
    nama: 'Lift Pasien 1 & 2',
    jenisLift: 'Pasien',
    lokasi: 'Bed Elevator — Tower Utama',
    barcodeValue: 'MHKN-ECL-PASIEN',
  },
  {
    id: 'lift-pengunjung',
    nama: 'Lift Pengunjung 1 & 2',
    jenisLift: 'Umum',
    lokasi: 'Passenger Elevator — Lobi Utama',
    barcodeValue: 'MHKN-ECL-PENGUNJUNG',
  },
  {
    id: 'lift-servis',
    nama: 'Lift Service / Logistik & Fireman Lift',
    jenisLift: 'Servis',
    lokasi: 'Lift Service / Logistik & Fireman Lift',
    barcodeValue: 'MHKN-ECL-SERVIS',
  },
  {
    id: 'lift-parkir',
    nama: 'Lift Akses Parkir',
    jenisLift: 'Umum',
    lokasi: 'Basement – Lantai 1',
    barcodeValue: 'MHKN-ECL-PARKIR',
  },
];

export function getEmergencyCallLiftUnit(id: string): EmergencyCallLiftUnit {
  return (
    EMERGENCY_CALL_LIFT_UNITS.find((u) => u.id === id) ?? EMERGENCY_CALL_LIFT_UNITS[0]
  );
}

export const EMERGENCY_CALL_LIFT_GROUPS: {
  title: string;
  items: { id: string; label: string; kriteria: string }[];
}[] = [
  {
    title: 'A. Kondisi Fisik & Panel (Dalam Lift)',
    items: [
      {
        id: 'ecl-1',
        label: 'Tombol darurat (Alarm/Interkom) utuh dan tidak macet',
        kriteria: 'Pastikan simbol telepon/lonceng dan warna tombol terlihat jelas.',
      },
      {
        id: 'ecl-2',
        label: 'Stiker panduan darurat & nomor ekstensi terbaca jelas',
        kriteria: 'Informasi mudah dipahami oleh pasien, keluarga, dan staf.',
      },
      {
        id: 'ecl-3',
        label: 'Lampu indikator panggilan pada panel menyala saat ditekan',
        kriteria: '',
      },
      {
        id: 'ecl-4',
        label: 'Lubang mikrofon dan speaker pada panel COP bersih dan tidak rusak',
        kriteria: '',
      },
    ],
  },
  {
    title: 'B. Uji Fungsi Komunikasi Dua Arah',
    items: [
      {
        id: 'ecl-5',
        label: 'Panggilan tersambung otomatis ke ruang Fire Command Center (FCC)',
        kriteria: 'Target waktu respons petugas maksimal 30 detik.',
      },
      {
        id: 'ecl-6',
        label: 'Kualitas suara dua arah jernih dan volume memadai',
        kriteria: 'Tidak ada gangguan statis, noise, atau suara terputus-putus.',
      },
      {
        id: 'ecl-7',
        label: 'Nomor/identitas lift tampil akurat di panel penerima ruang Fire Command Center (FCC)',
        kriteria: 'Pastikan kode lift sesuai dengan unit yang sedang diuji.',
      },
    ],
  },
  {
    title: 'C. Uji Alarm & Daya Cadangan',
    items: [
      {
        id: 'ecl-8',
        label: 'Bel alarm lokal berbunyi nyaring saat tombol ditekan',
        kriteria: 'Terdengar hingga area lobi atau ruang mesin.',
      },
      {
        id: 'ecl-9',
        label: 'Sistem interkom tetap aktif saat uji daya cadangan (baterai/UPS)',
        kriteria: 'Wajib diuji berkala minimal sebulan sekali bersama teknisi lift.',
      },
    ],
  },
  {
    title: 'D. Kesiapan SOP & Dokumentasi',
    items: [
      {
        id: 'ecl-10',
        label: 'Petugas ruang Fire Command Center (FCC) memahami alur eskalasi darurat lift macet',
        kriteria: 'Mampu menenangkan penumpang dan menghubungi teknisi/tim HSE.',
      },
      {
        id: 'ecl-11',
        label: 'Hasil uji tercatat di logbook inspeksi (tanggal, unit, status, paraf)',
        kriteria: 'Segera buat tiket perbaikan/WO jika ditemukan kerusakan.',
      },
    ],
  },
];

export const EMERGENCY_CALL_LIFT_FREQUENCY_NOTE =
  'Catatan Frekuensi: Lakukan uji fungsi komunikasi dua arah setiap hari atau minimal seminggu sekali untuk lift pasien/utama. Uji daya cadangan (baterai/UPS) dilakukan minimal sebulan sekali bersamaan dengan preventive maintenance teknisi lift.';

export function createEmptyEmergencyCallLiftPayload(
  unitId: string,
  periode: string,
  pemeriksa: string
): EmergencyCallLiftPayload {
  const unit = getEmergencyCallLiftUnit(unitId);
  return {
    unitId: unit.id,
    kodeUnit: unit.barcodeValue,
    gedungLokasi: unit.lokasi,
    jenisLift: unit.jenisLift,
    tanggalWaktu: `${periode}-01`,
    periode,
    petugasPemeriksa: pemeriksa,
    petugasFcc: '',
    catatanTemuan: '',
    items: EMERGENCY_CALL_LIFT_GROUPS.flatMap((g) =>
      g.items.map((item) => ({
        id: item.id,
        label: item.label,
        kriteria: item.kriteria,
        penilaian: '' as const,
        keterangan: '',
      }))
    ),
  };
}

export function isEmergencyCallLiftRecord(rec: HseRecord): boolean {
  return (
    rec.moduleId === 'k3_proteksi_kebakaran' &&
    (Boolean(rec.emergencyCallLiftData) ||
      rec.subCategory === EMERGENCY_CALL_LIFT_SUBCATEGORY ||
      /emergency call lift|intercom lift/i.test(rec.subCategory || ''))
  );
}

export function computeEmergencyCallLiftCompliance(
  payload: EmergencyCallLiftPayload
): { sesuai: number; total: number; pct: number } {
  const total = payload.items.length;
  const sesuai = payload.items.filter((i) => i.penilaian === 'Sesuai').length;
  return { sesuai, total, pct: total > 0 ? Math.round((sesuai / total) * 100) : 0 };
}
