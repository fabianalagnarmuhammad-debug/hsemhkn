import type { McfaBeritaAcaraPayload } from '../types/hse';

/**
 * Struktur lembar Berita Acara Kejadian Fire Alarm (MCFA) mengikuti
 * persis formulir unggahan pengguna MHKN/K3/033/2025-00: kop logo
 * Mayapada kiri + judul tengah + logo K3 kanan, empat tabel terpisah
 * A–D (No/Uraian/Detail Isian, garis hitam), kotak pilihan untuk
 * butir 5, 11, 14, 16, kode formulir di kiri bawah tiap halaman,
 * dan kotak penandatangan Dibuat/Diketahui/Disetujui Oleh.
 */

export interface McfaFormOption {
  label: string;
  checked: boolean;
  /** Teks bebas sesudah "Lainnya:" bila pilihan itu yang dipilih. */
  otherText?: string;
  bold?: boolean;
}

export interface McfaFormRow {
  no: string;
  label: string;
  /** Isian teks bebas (butir tanpa kotak pilihan). */
  value?: string;
  /** Awalan tetap di sel Detail Isian, mis. "(Gedung/Lantai/Ruangan):". */
  valuePrefix?: string;
  options?: McfaFormOption[];
  /** Tinggi minimum sel mengikuti formulir (baris uraian panjang). */
  minHeightPx?: number;
}

export interface McfaFormSection {
  heading: string;
  rows: McfaFormRow[];
}

function options(
  labels: string[],
  selected: string,
  otherText?: string,
  bold = false
): McfaFormOption[] {
  return labels.map((label) => ({
    label,
    checked: selected === label,
    otherText: label === 'Lainnya' && selected === 'Lainnya' ? otherText?.trim() : undefined,
    bold,
  }));
}

export function buildMcfaFormSections(d: McfaBeritaAcaraPayload): McfaFormSection[] {
  return [
    {
      heading: 'A.   DATA UMUM KEJADIAN',
      rows: [
        { no: '1', label: 'Nomor Berita Acara (BA)', value: d.nomorBeritaAcara || '' },
        { no: '2', label: 'Tanggal Kejadian', value: d.tanggalKejadian || '' },
        { no: '3', label: 'Waktu Alarm Berbunyi', value: d.waktuAlarm || '' },
        {
          no: '4',
          label: 'Lokasi Spesifik Alarm',
          valuePrefix: '(Gedung/Lantai/Ruangan):',
          value: d.lokasiAlarm || '',
          minHeightPx: 44,
        },
        {
          no: '5',
          label: 'Alat Deteksi yang aktif',
          options: options(
            ['Smoke Detector', 'Heat Detector', 'Manual Caal Point', 'Lainnya'],
            d.alatDeteksi,
            d.alatDeteksiLainnya
          ),
        },
      ],
    },
    {
      heading: 'B.   KRONOLOGI DAN RESPON TIM',
      rows: [
        { no: '6', label: 'Petugas Penerima Laporan', value: d.petugasPenerima || '' },
        { no: '7', label: 'Waktu Respon Tim Tiba di Lokasi', value: d.waktuRespon || '' },
        { no: '8', label: 'Pihak yang Terlibat di Lokasi (Saksi/Pelapor)', value: d.pihakTerlibat || '' },
        { no: '9', label: 'Deskripsi Singkat Kejadian', value: d.deskripsiKejadian || '', minHeightPx: 104 },
        { no: '10', label: 'Tindakan Awal yang Dilakukan', value: d.tindakanAwal || '', minHeightPx: 104 },
      ],
    },
    {
      heading: 'C.   HASIL VERIFIKASI',
      rows: [
        {
          no: '11',
          label: 'Penyebab Alarm',
          options: options(
            [
              'Korsleting Listrik',
              'Kelalaian (api terbuka)',
              'Human Error (MCK)',
              'Uap/Debu berlebihan',
              'Kerusakan sensor',
              'Lainnya',
            ],
            d.penyebabAlarm,
            d.penyebabLainnya
          ),
        },
        { no: '12', label: 'Sumber/Pemicu Utama', value: d.sumberPemicu || '' },
        { no: '13', label: 'Tindakan Korektif/Pemadaman', value: d.tindakanKorektif || '' },
        {
          no: '14',
          label: 'Kerugian/Dampak',
          options: options(
            ['Nihil', 'Ringan (Kerusakan kecil)', 'Sedang', 'Lainnya'],
            d.kerugian,
            d.kerugianLainnya
          ),
        },
        { no: '15', label: 'Keterangan Tambahan', value: d.keteranganTambahan || '' },
      ],
    },
    {
      heading: 'D.   KESIMPULAN DAN REKOMENDASI',
      rows: [
        {
          no: '16',
          label: 'Status Akhir Alarm',
          options: options(
            ['VALID (Bahaya Nyata) ↔', 'FALSE ALARM'],
            // Nilai tersimpan tanpa panah formulir.
            d.statusAkhirAlarm === 'VALID (Bahaya Nyata)'
              ? 'VALID (Bahaya Nyata) ↔'
              : d.statusAkhirAlarm,
            undefined,
            true
          ),
        },
        { no: '17', label: 'Rekomendasi Tindak Lanjut', value: d.rekomendasi || '', minHeightPx: 100 },
      ],
    },
  ];
}
