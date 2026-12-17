// Pemetaan nilai tersimpan (status/kategori/kode lama) ke label tampilan Bahasa Indonesia.
// Nilai tersimpan tidak diubah agar data lama pengguna tetap cocok dengan logika pembanding.

const STATUS_LABELS: Record<string, string> = {
  'Sudah di-Submit': 'Sudah Terkirim',
  'Terlambat Submit': 'Terlambat Terkirim',
  completed: 'Selesai',
  overdue: 'Terlambat',
  pending: 'Menunggu',
  'fit to work': 'Layak Kerja',
  'Fit to Work': 'Layak Kerja',
  'Perlu Penggantian / Refill': 'Perlu Penggantian / Isi Ulang',
};

const CATEGORY_LABELS: Record<string, string> = {
  'Vendor Pest Control': 'Vendor Pengendalian Hama',
  'Cold Storage': 'Penyimpanan Dingin',
  'Cold Storage (≤ 0°C / 2–8°C)': 'Penyimpanan Dingin (≤ 0°C / 2–8°C)',
  'SPILL KIT': 'KIT PENANGANAN TUMPAHAN',
  'spill kit': 'Kit Penanganan Tumpahan',
  'KOTAK EMERGENCY': 'KOTAK DARURAT',
  'All Area': 'Semua Area',
  'High Work Permit': 'Izin Bekerja di Ketinggian',
  'Hot Work Permit': 'Izin Pekerjaan Panas',
  'Confined Space Permit': 'Izin Ruang Terbatas',
  'Set Eye & Shower Emergency': 'Set Pencuci Mata & Pancuran Darurat',
  'Eye Wash': 'Pencuci Mata',
  'Near Miss': 'Nyaris Celaka',
  Hydrant: 'Hidran',
  'Uji Hydrant Indoor & Tim Damkar Internal': 'Uji Hidran Dalam Ruangan & Tim Damkar Internal',
  'Uji Hydrant Outdoor & Tim Damkar Internal': 'Uji Hidran Luar Ruangan & Tim Damkar Internal',
  'HYDRANT INDOOR': 'Hidran Dalam Ruangan',
  'HYDRANT OUTDOOR': 'Hidran Luar Ruangan',
  'Perlu Penggantian / Refill': 'Perlu Penggantian / Isi Ulang',
  'Simulasi Gabungan (Joint Drill Damkar)': 'Simulasi Gabungan (Latihan Bersama Damkar)',
  'Checklist Ergonomi RS': 'Daftar Periksa Ergonomi RS',
  'code green': 'Kode Hijau',
  'code yellow': 'Kode Kuning',
  'code orange': 'Kode Oranye',
  'code pink': 'Kode Merah Muda',
  'code red': 'Kode Merah',
  'safety index': 'Indeks Keselamatan',
  'hospitality safety': 'Keselamatan Perhotelan',
};

const CODE_LABELS: Record<string, string> = {
  UPCOMING_12M: '12 Bulan Mendatang',
  CRITICAL_30: 'Kritis ≤30 Hari',
  WARNING_90: 'Peringatan ≤90 Hari',
  WITHIN_3M: 'Dalam 3 Bulan',
  WITHIN_6M: 'Dalam 6 Bulan',
  WITHIN_12M: 'Dalam 12 Bulan',
  checklist: 'Daftar Periksa',
  monthly: 'Bulanan',
  yearly: 'Tahunan',
  dashboard: 'Dasbor',
  inventory: 'Inventaris',
  documents: 'Dokumen',
  analytics: 'Analitik',
  findings: 'Temuan',
  summary: 'Ringkasan',
  calendar: 'Kalender',
  archive: 'Arsip',
  environment: 'Lingkungan',
  health: 'Kesehatan',
  complaint: 'Keluhan',
  incident: 'Insiden',
  image: 'Gambar',
  photo: 'Foto',
  upload: 'Unggah',
  edit: 'Ubah',
  sheet: 'Lembar',
};

export function displayStatusLabel(value?: string | null): string {
  if (!value) return '';
  return STATUS_LABELS[value] ?? value;
}

export function displayCategoryLabel(value?: string | null): string {
  if (!value) return '';
  return CATEGORY_LABELS[value] ?? STATUS_LABELS[value] ?? value;
}

export function displayCodeLabel(value?: string | null): string {
  if (!value) return '';
  return CODE_LABELS[value] ?? value;
}

export function displayLabel(value?: string | null): string {
  if (!value) return '';
  return STATUS_LABELS[value] ?? CATEGORY_LABELS[value] ?? CODE_LABELS[value] ?? value;
}
