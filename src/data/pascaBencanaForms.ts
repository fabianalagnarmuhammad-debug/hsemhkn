import type {
  HseRecord,
  PascaBencanaFormKind,
  PascaBencanaFormPayload,
} from '../types/hse';

/**
 * Definisi lima dokumen pasca bencana unggahan pengguna (2026-12-23)
 * untuk pilar kelima Kedaruratan dan Bencana:
 * 036 Laporan Evaluasi Dampak Fisik Pasca Kejadian Gempa Bumi,
 * 036 Rekapitulasi Tindak Lanjut Evaluasi Pasca Gempa,
 * 037 Format Rapid Health Assessment (RHA) RS,
 * 038 Format Laporan Berkala (Harian) Rumah Sakit untuk HEOC,
 * 039 Daftar Lengkap Perlengkapan Ruang Triase.
 * Isi, urutan, pilihan, dan penandatangan mengikuti dokumennya;
 * isian contoh dikosongkan.
 */

export const PASCA_BENCANA_SUBCATEGORY = 'Dokumen Pasca Bencana';

export interface PascaFieldDef {
  key: string;
  label: string;
  /** Pita bagian pada export (mis. "1. KONDISI SEBELUM BENCANA"). */
  section?: string;
  /** Label khusus export bila berbeda dari label form. */
  exportLabel?: string;
  /** Baris isian tinggi pada export. */
  tall?: boolean;
  type?: 'text' | 'date' | 'textarea' | 'select' | 'number';
  options?: string[];
  required?: boolean;
}

export interface PascaTableColumnDef {
  key: string;
  label: string;
  type?: 'text' | 'select' | 'number';
  options?: string[];
  width?: string;
}

export interface PascaTableDef {
  id: string;
  title: string;
  /** Judul kolom label baris (mis. ITEM PEMERIKSAAN). */
  rowLabelHeader: string;
  /** Kolom NO hanya bila formulir unggahan memilikinya. */
  showNo?: boolean;
  /** Lebar kolom label baris pada export. */
  labelWidth?: string;
  /** Kolom kosong tambahan sebelum label baris (mis. KATEGORI/RUANG triase). */
  extraColumn?: string;
  /** Kelompok yang mulai halaman baru pada export. */
  breakBeforeGroup?: string;
  columns: PascaTableColumnDef[];
  rows: { label: string; group?: string }[];
}

export interface PascaMultiDef {
  key: string;
  label: string;
  options: string[];
}

export interface PascaFormDef {
  kind: PascaBencanaFormKind;
  title: string;
  displayTitle: string;
  displaySubtitle: string;
  formCode: string;
  docPrefix: string;
  orientation: 'landscape' | 'portrait';
  /** Ukuran kertas formulir unggahan (036/038/039 Letter, 037 A4). */
  pageFormat: 'letter' | 'a4';
  intro?: string;
  /** Pernyataan penting berbingkai pada formulir (036). */
  warning?: string;
  fields: PascaFieldDef[];
  tables: PascaTableDef[];
  multi: PascaMultiDef[];
  trailingFields: PascaFieldDef[];
  signers: { key: string; heading: string; role: string }[];
  notes?: string[];
  /** Identitas dua pasang label-isian per baris (036 evaluasi). */
  fieldsLayout?: 'pairs' | 'single';
  /** Isian form yang tidak tampil sebagai baris export (tidak ada di formulir). */
  omitFieldsInExport?: string[];
  /** Pengantar sebagai pita abu-biru di tengah (036 rekapitulasi). */
  introBand?: boolean;
  /** Kunci values yang menjadi tanggal record. */
  dateKey?: string;
  /** Kunci values yang menjadi judul record. */
  titleKey?: string;
}

const KONDISI = ['Baik', 'Rusak Ringan', 'Rusak Sedang', 'Rusak Berat'];
const STATUS_RETAKAN = ['Baru Akibat Gempa', 'Lama-Pra Gempa', 'Bertambah Parah'];
const LANTAI = ['B', '1', '2', '3', '5', '6', '7', '8', '9', '10'];

const gempaTableColumns: PascaTableColumnDef[] = [
  { key: 'kondisi', label: 'KONDISI (Baik/Rusak Ringan/Rusak Sedang/Rusak Berat)', type: 'select', options: KONDISI, width: '13%' },
  { key: 'statusRetakan', label: 'STATUS RETAKAN (Baru Akibat Gempa / Lama-Pra Gempa / Bertambah Parah)', type: 'select', options: STATUS_RETAKAN, width: '14%' },
  { key: 'lokasiTemuan', label: 'LOKASI TEMUAN (Lantai B-10)', width: '12%' },
  { key: 'keterangan', label: 'KETERANGAN / TEMUAN', width: '20%' },
  { key: 'tindakLanjut', label: 'TINDAK LANJUT', width: '18%' },
];

export const PASCA_BENCANA_FORMS: PascaFormDef[] = [
  {
    kind: 'gempa-dampak',
    title: 'LAPORAN EVALUASI DAMPAK FISIK PASCA KEJADIAN GEMPA BUMI',
    displayTitle: 'Evaluasi Dampak Fisik Pasca Gempa',
    displaySubtitle: 'Struktur, non-struktural, peralatan & fasilitas pendukung medis',
    formCode: 'FRM/MHKN/K3L/036-00',
    docPrefix: 'GEMPA-DAMPAK',
    orientation: 'landscape',
    pageFormat: 'letter',
    fieldsLayout: 'pairs',
    warning:
      'PERNYATAAN PENTING: Sebagian retakan pada elemen struktural/non-struktural gedung ini SUDAH ADA SEBELUM kejadian/getaran gempa bumi berlangsung (kondisi pra-eksisting/pre-existing crack). Petugas pemeriksa WAJIB membandingkan dan memisahkan retakan lama (pra-gempa) dengan retakan baru/bertambah akibat gempa saat mengisi kolom Kondisi dan Keterangan/Temuan di bawah ini.',
    fields: [
      { key: 'namaRumahSakit', label: 'NAMA RUMAH SAKIT' },
      { key: 'gedung', label: 'GEDUNG' },
      { key: 'lantaiDiperiksa', label: 'LANTAI YANG DIPERIKSA' },
      { key: 'tanggalWaktuPemeriksaan', label: 'TANGGAL/WAKTU PEMERIKSAAN', type: 'date', required: true },
      { key: 'namaPemeriksa', label: 'NAMA PEMERIKSA' },
      { key: 'penanggungJawabGedung', label: 'PENANGGUNG JAWAB GEDUNG' },
    ],
    tables: [
      {
        id: 'gempa-penilaian',
        title: '',
        rowLabelHeader: 'ITEM PEMERIKSAAN',
        showNo: true,
        labelWidth: '24%',
        breakBeforeGroup: 'C. PERALATAN & FASILITAS PENDUKUNG MEDIS',
        columns: gempaTableColumns,
        rows: [
          { group: 'A. STRUKTUR BANGUNAN (STRUKTURAL)', label: 'Kondisi pondasi (indikasi penurunan/amblas)' },
          { label: 'Kondisi kolom (retak diagonal/vertikal/horizontal, selimut beton hancur)' },
          { label: 'Kondisi balok (retak, lendutan, selimut beton hancur)' },
          { label: 'Kondisi dinding struktural/shear wall (retak geser/lentur)' },
          { label: 'Kondisi sambungan balok-kolom (beam-column joint)' },
          { label: 'Kondisi pelat lantai/atap (retak, lendutan, lubang)' },
          { label: 'Kemiringan bangunan secara keseluruhan' },
          { label: 'Retak pada tangga darurat/struktur tangga' },
          { group: 'B. KOMPONEN NON-STRUKTURAL', label: 'Dinding pengisi/partisi (retak, roboh sebagian)' },
          { label: 'Plafon/langit-langit (jatuh, retak, lepas dari rangka)' },
          { label: 'Kaca jendela/pintu (pecah, lepas dari kusen)' },
          { label: 'Instalasi listrik (kabel terkelupas, panel listrik rusak/terlepas)' },
          { label: 'Instalasi air bersih & sanitasi (pipa bocor/pecah)' },
          { label: 'Instalasi gas medis (oksigen sentral, pipa gas medis)' },
          { label: 'Sistem proteksi kebakaran (APAR, sprinkler, hydrant, detektor asap)' },
          { label: 'Lift dan tangga eskalator' },
          { group: 'C. PERALATAN & FASILITAS PENDUKUNG MEDIS', label: 'Peralatan medis kritis (ventilator, mesin anestesi, alat radiologi)' },
          { label: 'Rak/lemari penyimpanan obat dan alat kesehatan (roboh/bergeser)' },
          { label: 'Sistem kelistrikan darurat (genset, UPS, panel darurat)' },
          { label: 'Sistem penyimpanan gas medis bertekanan (tabung O2, N2O)' },
          { label: 'Sistem informasi & jaringan komunikasi rumah sakit' },
          { label: 'Akses jalur evakuasi dan rambu keselamatan' },
          { label: 'Ketersediaan area titik kumpul (assembly point)' },
        ],
      },
    ],
    multi: [
      {
        key: 'kategoriKerusakan',
        label: 'Kategori Kerusakan Keseluruhan',
        options: ['Tidak Rusak', 'Ringan', 'Sedang', 'Berat'],
      },
    ],
    trailingFields: [
      { key: 'kesimpulanUmum', label: 'Kesimpulan Umum Kondisi Gedung', type: 'textarea' },
    ],
    signers: [
      { key: 'ttdSecurity', heading: 'Dilaporkan oleh,', role: 'Security/Petugas Piket' },
      { key: 'ttdFms', heading: 'Diperiksa oleh,', role: 'Facility Management Service (FMS)' },
      { key: 'ttdHse', heading: 'Diperiksa oleh,', role: 'HSE' },
      { key: 'ttdManajemen', heading: 'Disetujui oleh,', role: 'Manajemen/Direktur RS' },
    ],
    notes: [
      'Catatan Akhir: Retakan/kerusakan yang teridentifikasi sebagai kondisi LAMA (sudah ada sebelum gempa) tidak dikategorikan sebagai dampak gempa, namun tetap dicatat dan direkomendasikan untuk pemeliharaan rutin. Retakan BARU atau retakan lama yang BERTAMBAH PARAH akibat gempa wajib ditindaklanjuti sesuai prioritas keselamatan.',
    ],
    dateKey: 'tanggalWaktuPemeriksaan',
  },
  {
    kind: 'gempa-rekap',
    title: 'REKAPITULASI TINDAK LANJUT EVALUASI PASCA GEMPA - MAYAPADA HOSPITAL',
    displayTitle: 'Rekapitulasi Tindak Lanjut Pasca Gempa',
    displaySubtitle: 'Temuan per lantai, status retakan, tindak lanjut',
    formCode: 'FRM/MHKN/K3L/036-00',
    docPrefix: 'GEMPA-REKAP',
    orientation: 'landscape',
    pageFormat: 'letter',
    introBand: true,
    omitFieldsInExport: ['tanggalRekap'],
    intro:
      'Gedung: Mayapada Hospital Kuningan (1 gedung) | Lantai yang diperiksa: B s.d. 10, KECUALI Lantai 4 (tidak tersedia/tidak digunakan)',
    warning:
      'PERNYATAAN PENTING: Beberapa retakan pada gedung ini SUDAH ADA SEBELUM gempa bumi terjadi (kondisi pra-eksisting/pre-existing crack), sehingga BUKAN merupakan dampak dari gempa. Setiap temuan wajib diklasifikasikan sebagai retakan LAMA (pra-gempa), retakan BARU akibat gempa, atau retakan LAMA yang BERTAMBAH PARAH akibat gempa, sebelum menentukan tindak lanjut yang sesuai.',
    fields: [
      { key: 'tanggalRekap', label: 'TANGGAL REKAPITULASI', type: 'date', required: true },
    ],
    tables: [
      {
        id: 'gempa-rekap',
        title: '',
        rowLabelHeader: 'LANTAI',
        showNo: true,
        labelWidth: '7%',
        columns: [
          { key: 'areaRuang', label: 'AREA/RUANG PADA LANTAI', width: '18%' },
          { key: 'temuan', label: 'TEMUAN KERUSAKAN', width: '24%' },
          { key: 'statusRetakan', label: 'STATUS RETAKAN (Baru/Lama-Pra Gempa/Bertambah Parah)', type: 'select', options: ['Baru', 'Lama-Pra Gempa', 'Bertambah Parah'], width: '15%' },
          { key: 'tingkatKerusakan', label: 'TINGKAT KERUSAKAN', type: 'select', options: ['Ringan', 'Sedang', 'Berat'], width: '11%' },
          { key: 'tindakLanjut', label: 'TINDAK LANJUT', width: '20%' },
          { key: 'status', label: 'STATUS (Belum/Proses/Selesai)', type: 'select', options: ['Belum', 'Proses', 'Selesai'], width: '11%' },
        ],
        rows: LANTAI.map((l) => ({ label: l })),
      },
    ],
    multi: [],
    trailingFields: [
      { key: 'picTarget', label: 'PIC & TARGET WAKTU PENYELESAIAN KESELURUHAN', type: 'textarea' },
    ],
    signers: [],
    notes: [
      'Catatan:',
      '1. Mayapada Hospital merupakan 1 (satu) gedung dengan penomoran lantai B sampai dengan 10.',
      '2. Lantai 4 TIDAK tersedia/tidak digunakan sesuai konfigurasi gedung, sehingga tidak dimasukkan dalam daftar pemeriksaan.',
      '3. Kolom Status Retakan WAJIB diisi untuk membedakan retakan pra-eksisting dengan retakan baru/bertambah parah akibat gempa.',
      '4. Retakan LAMA (pra-gempa) yang tidak menunjukkan perubahan tetap dicatat untuk pemeliharaan rutin.',
      '5. Kolom Tindak Lanjut wajib diisi dengan tindakan konkret dan diverifikasi ulang pasca perbaikan.',
      '6. Status diperbarui secara berkala hingga seluruh temuan dinyatakan selesai (closed).',
    ],
    dateKey: 'tanggalRekap',
  },
  {
    kind: 'rha',
    title: 'FORMAT RAPID HEALTH ASSESSMENT (RHA) RUMAH SAKIT',
    displayTitle: 'Rapid Health Assessment (RHA)',
    displaySubtitle: 'Penilaian cepat pasca bencana rumah sakit',
    formCode: 'FRM/MHKN/K3L/037-00',
    docPrefix: 'RHA',
    orientation: 'portrait',
    pageFormat: 'a4',
    intro:
      'Mengacu pada Lampiran 2, Pedoman Rumah Sakit Aman Bencana (Safe Hospital), Kemenkes RI, 2024',
    fields: [
      { key: 'namaRumahSakit', label: 'A. NAMA RUMAH SAKIT', exportLabel: 'A. NAMA RUMAH SAKIT (Mayapada Hospital)' },
      { key: 'lantaiAreaTerdampak', label: 'B. LANTAI/AREA TERDAMPAK (dari 1 Gedung, B-10 kecuali 4)' },
      { key: 'jenisBencana', label: 'C. JENIS BENCANA' },
      { key: 'waktuKejadian', label: 'D. WAKTU KEJADIAN BENCANA (Tanggal/Jam)', type: 'date', required: true },
      { key: 'deskripsiKronologi', label: 'E. DESKRIPSI/KRONOLOGI BENCANA', type: 'textarea', tall: true },
    ],
    tables: [
      {
        id: 'rha-korban',
        title: 'F. JUMLAH KORBAN DI RUMAH SAKIT AKIBAT BENCANA/KRISIS KESEHATAN',
        rowLabelHeader: 'Kategori Korban',
        labelWidth: '32%',
        columns: [
          { key: 'jumlah', label: 'Jumlah (orang)', type: 'number', width: '16%' },
          { key: 'lokasiPenanganan', label: 'Lokasi Penanganan (Lantai)', width: '24%' },
          { key: 'keterangan', label: 'Keterangan', width: '28%' },
        ],
        rows: [
          { label: 'Meninggal dunia' },
          { label: 'Hilang' },
          { label: 'Luka berat / rawat inap' },
          { label: 'Luka ringan / rawat jalan' },
          { label: 'Pasien dalam observasi/pengungsian internal RS' },
          { label: 'Tenaga kesehatan/staf RS terdampak' },
        ],
      },
      {
        id: 'rha-lantai',
        title: 'G. KONDISI STRUKTUR & FASILITAS PER LANTAI (Gedung Mayapada Hospital, Lantai B1-B10 kecuali B4)',
        rowLabelHeader: 'Lantai',
        labelWidth: '22%',
        columns: [
          { key: 'kondisiBangunan', label: 'Kondisi Bangunan (Baik/Rusak Ringan/Sedang/Berat)', type: 'select', options: ['Baik', 'Rusak Ringan', 'Rusak Sedang', 'Rusak Berat'], width: '24%' },
          { key: 'fungsiLayanan', label: 'Fungsi Layanan (Berfungsi/Terganggu/Tidak Berfungsi)', type: 'select', options: ['Berfungsi', 'Terganggu', 'Tidak Berfungsi'], width: '24%' },
          { key: 'catatanRetakan', label: 'Catatan Retakan (Baru/Lama-Pra Gempa)', width: '30%' },
        ],
        rows: LANTAI.map((l) => ({ label: l })),
      },
      {
        id: 'rha-sumberdaya',
        title: 'H. KETERSEDIAAN SUMBER DAYA KRITIS RUMAH SAKIT',
        rowLabelHeader: 'Sumber Daya',
        labelWidth: '30%',
        columns: [
          { key: 'kondisi', label: 'Kondisi/Ketersediaan', width: '24%' },
          { key: 'estimasiBertahan', label: 'Estimasi Bertahan (jam/hari)', width: '20%' },
          { key: 'kebutuhanBantuan', label: 'Kebutuhan Bantuan Segera', width: '26%' },
        ],
        rows: [
          { label: 'Listrik (PLN & Genset cadangan)' },
          { label: 'Air bersih' },
          { label: 'Gas medis (oksigen sentral, tabung O2)' },
          { label: 'Obat-obatan & Bahan Medis Habis Pakai (BMHP)' },
          { label: 'Tenaga medis & tenaga kesehatan' },
          { label: 'Jaringan komunikasi & sistem informasi RS' },
          { label: 'Akses jalan menuju rumah sakit' },
          { label: 'Kapasitas tempat tidur tersedia' },
        ],
      },
    ],
    multi: [],
    trailingFields: [
      { key: 'upayaPenanggulangan', label: 'I. UPAYA PENANGGULANGAN YANG TELAH DILAKUKAN', type: 'textarea', section: 'I. UPAYA PENANGGULANGAN YANG TELAH DILAKUKAN', exportLabel: '' },
      { key: 'bantuanDiperlukan', label: 'J. BANTUAN YANG DIPERLUKAN SEGERA', type: 'textarea', section: 'J. BANTUAN YANG DIPERLUKAN SEGERA', exportLabel: '' },
      { key: 'rekomendasi', label: 'K. REKOMENDASI TINDAK LANJUT', type: 'textarea', section: 'K. REKOMENDASI TINDAK LANJUT', exportLabel: '' },
    ],
    signers: [
      { key: 'ttdTimRha', heading: 'Dilaporkan oleh,', role: 'Tim RHA/HICS/MKKG Rumah Sakit' },
      { key: 'ttdDirektur', heading: 'Diketahui oleh,', role: 'Direktur Rumah Sakit' },
    ],
    dateKey: 'waktuKejadian',
    titleKey: 'jenisBencana',
  },
  {
    kind: 'heoc',
    title: 'FORMAT LAPORAN BERKALA (HARIAN) RUMAH SAKIT UNTUK HEOC',
    displayTitle: 'Laporan Berkala (Harian) untuk HEOC',
    displaySubtitle: 'Laporan harian rumah sakit ke HEOC',
    formCode: 'FRM/MHKN/K3L/038-00',
    docPrefix: 'HEOC',
    orientation: 'portrait',
    pageFormat: 'letter',
    intro:
      'Mengacu pada Lampiran 3, Pedoman Rumah Sakit Aman Bencana (Safe Hospital), Kemenkes RI, 2024. Laporan harian mencakup data dalam periode 24 jam sampai pukul 16.59 setiap harinya. Jika formulir ini TIDAK digunakan untuk laporan harian, tuliskan periode waktu (tanggal) yang dilaporkan.',
    fields: [
      { key: 'namaRumahSakit', label: 'NAMA RUMAH SAKIT', exportLabel: 'NAMA RUMAH SAKIT (Mayapada Hospital)' },
      { key: 'namaKejadian', label: 'NAMA KEJADIAN' },
      { key: 'lokasiKejadian', label: 'LOKASI KEJADIAN' },
      { key: 'tanggalKejadian', label: 'TANGGAL KEJADIAN', type: 'date' },
      { key: 'tanggalLaporan', label: 'TANGGAL LAPORAN (dd/mm/yyyy)', type: 'date', required: true },
      { key: 'periodePelaporan', label: 'PERIODE PELAPORAN (dd/mm/yyyy s.d. dd/mm/yyyy)' },
      { key: 'situasiDemografis', label: '1. KONDISI SEBELUM BENCANA — Situasi demografis wilayah layanan', type: 'textarea', exportLabel: '- Situasi demografis wilayah layanan', section: '1. KONDISI SEBELUM BENCANA' },
      { key: 'gambaranSumberDaya', label: '1. KONDISI SEBELUM BENCANA — Gambaran sumber daya kesehatan RS', type: 'textarea', exportLabel: '- Gambaran sumber daya kesehatan RS' },
      { key: 'kondisiKesehatanMasyarakat', label: '1. KONDISI SEBELUM BENCANA — Kondisi kesehatan masyarakat (indikator kesehatan)', type: 'textarea', exportLabel: '- Kondisi kesehatan masyarakat (indikator kesehatan)' },
      { key: 'gambaranBencana', label: '2. GAMBARAN BENCANA / KRISIS KESEHATAN — Deskripsi & perkembangan situasi terkini', type: 'textarea', exportLabel: 'Deskripsi & perkembangan situasi terkini', section: '2. GAMBARAN BENCANA / KRISIS KESEHATAN' },
    ],
    tables: [
      {
        id: 'heoc-dampak',
        title: '3. AKIBAT DAN DAMPAK BENCANA',
        rowLabelHeader: 'Uraian',
        labelWidth: '28%',
        columns: [
          { key: 'dataJumlah', label: 'Data/Jumlah', width: '20%' },
          { key: 'lokasi', label: 'Lokasi (Lantai B1-10)', width: '22%' },
          { key: 'keterangan', label: 'Keterangan', width: '30%' },
        ],
        rows: [
          { label: 'Mortalitas (jumlah meninggal)' },
          { label: 'Morbiditas (jumlah luka/sakit)' },
          { label: 'Disabilitas akibat bencana' },
          { label: 'Kejadian Luar Biasa (KLB) penyakit menular' },
          { label: 'Kerusakan sarana & prasarana kesehatan (Lantai B1-10, kecuali 4)' },
          { label: 'Kerugian di bidang kesehatan (estimasi nilai)' },
        ],
      },
      {
        id: 'heoc-korban',
        title: '4. JUMLAH KORBAN',
        rowLabelHeader: 'Kategori',
        labelWidth: '22%',
        columns: [
          { key: 'namaJkUsia', label: 'Nama / Jenis Kelamin / Usia', width: '28%' },
          { key: 'alamatAsal', label: 'Alamat / Asal', width: '22%' },
          { key: 'keterangan', label: 'Keterangan (Penyebab/Kondisi)', width: '28%' },
        ],
        rows: [
          { label: 'Korban Meninggal' },
          { label: 'Korban Meninggal' },
          { label: 'Korban Hilang' },
          { label: 'Korban Hilang' },
          { label: 'Korban Luka Berat/Rawat Inap' },
          { label: 'Korban Luka Berat/Rawat Inap' },
          { label: 'Korban Luka Ringan/Rawat Jalan' },
          { label: 'Korban Luka Ringan/Rawat Jalan' },
        ],
      },
    ],
    multi: [],
    trailingFields: [
      { key: 'rehabJangkaPendek', label: '5. KEBUTUHAN UNTUK REHABILITASI DAN REKONSTRUKSI KESEHATAN — Jangka pendek', type: 'textarea', exportLabel: 'Jangka pendek', section: '5. KEBUTUHAN UNTUK REHABILITASI DAN REKONSTRUKSI KESEHATAN' },
      { key: 'rehabJangkaMenengah', label: '5. KEBUTUHAN UNTUK REHABILITASI DAN REKONSTRUKSI KESEHATAN — Jangka menengah', type: 'textarea', exportLabel: 'Jangka menengah' },
      { key: 'rehabJangkaPanjang', label: '5. KEBUTUHAN UNTUK REHABILITASI DAN REKONSTRUKSI KESEHATAN — Jangka panjang', type: 'textarea', exportLabel: 'Jangka panjang' },
      { key: 'perkiraanBiaya', label: '6. PERKIRAAN BIAYA PENANGANAN & PERBAIKAN', type: 'textarea', exportLabel: '6. PERKIRAAN BIAYA PENANGANAN & PERBAIKAN' },
      { key: 'rekomendasiHeoc', label: '7. REKOMENDASI KEPADA HEOC / KLASTER KESEHATAN', type: 'textarea', exportLabel: '7. REKOMENDASI KEPADA HEOC / KLASTER KESEHATAN' },
    ],
    signers: [
      { key: 'ttdPetugasData', heading: 'Dilaporkan oleh,', role: 'Petugas Data & Informasi RS' },
      { key: 'ttdKepalaMkkg', heading: 'Diketahui oleh,', role: 'Kepala MKKG / Direktur RS' },
    ],
    dateKey: 'tanggalLaporan',
    titleKey: 'namaKejadian',
  },
  {
    kind: 'triase',
    title: 'DAFTAR LENGKAP PERLENGKAPAN RUANG TRIASE',
    displayTitle: 'Perlengkapan Ruang Triase',
    displaySubtitle: 'Kategori Merah/P1, Kuning/P2, Hijau/P3, Hitam/P0, peralatan umum',
    formCode: 'FRM/MHKN/K3/039-00',
    docPrefix: 'TRIASE',
    orientation: 'portrait',
    pageFormat: 'letter',
    omitFieldsInExport: ['tanggalPemeriksaan', 'petugasPemeriksa'],
    intro:
      'Mengacu pada Lampiran 4, Pedoman Rumah Sakit Aman Bencana (Safe Hospital), Kemenkes RI, 2024. Ruang triase mengkategorikan korban berdasarkan warna prioritas kegawatan: MERAH/P1 (gawat darurat/mengancam nyawa), KUNING/P2 (mendesak), HIJAU/P3 (tidak gawat/dapat berjalan), dan HITAM/P0 (meninggal dunia). Peralatan disusun berjenjang menurut Level I-IV sesuai eskalasi kapasitas RS.',
    fields: [
      { key: 'tanggalPemeriksaan', label: 'TANGGAL PEMERIKSAAN', type: 'date', required: true },
      { key: 'petugasPemeriksa', label: 'PETUGAS PEMERIKSA' },
    ],
    tables: [
      {
        id: 'triase-perlengkapan',
        title: '',
        rowLabelHeader: 'NAMA PERLENGKAPAN',
        showNo: true,
        extraColumn: 'KATEGORI/ RUANG',
        labelWidth: '46%',
        breakBeforeGroup: 'E. PERALATAN UMUM RUANG TRIASE',
        columns: [
          { key: 'level1', label: 'LEVEL I', type: 'select', options: ['✓'], width: '11%' },
          { key: 'level2', label: 'LEVEL II', type: 'select', options: ['✓'], width: '11%' },
          { key: 'level34', label: 'LEVEL III/IV', type: 'select', options: ['✓'], width: '13%' },
        ],
        rows: [
          { group: 'A. RUANG TINDAKAN - KATEGORI MERAH/P1 (GAWAT DARURAT)', label: 'Brankar/tempat tidur darurat dengan roda' },
          { label: 'Ventilator portable/mobile' },
          { label: 'Defibrilator (AED/manual)' },
          { label: 'Set resusitasi (resuscitation kit) & obat-obat emergensi' },
          { label: 'Monitor tanda vital (EKG, tensimeter, pulse oximeter)' },
          { label: 'Set infus & cairan kristaloid/koloid' },
          { label: 'Oksigen portable & selang nasal/masker oksigen' },
          { label: 'Set intubasi & alat bantu napas (bag valve mask)' },
          { label: 'Alat pembalut luka & bidai (splint) untuk fraktur' },
          { label: 'Tabung oksigen cadangan' },
          { group: 'B. RUANG TINDAKAN - KATEGORI KUNING/P2 (MENDESAK)', label: 'Tempat tidur/brankar standar' },
          { label: 'Set perawatan luka (wound care kit)' },
          { label: 'Bidai (splint) untuk cedera ekstremitas' },
          { label: 'Tensimeter & termometer' },
          { label: 'Cairan infus standar' },
          { label: 'Obat analgesik & antibiotik dasar' },
          { group: 'C. RUANG TINDAKAN - KATEGORI HIJAU/P3 (TIDAK GAWAT)', label: 'Kursi tunggu/kursi roda' },
          { label: 'Set P3K dasar (plester, antiseptik, kasa)' },
          { label: 'Obat-obatan simtomatik ringan' },
          { label: 'Meja & kursi untuk pencatatan administrasi' },
          { group: 'D. AREA KATEGORI HITAM/P0 (MENINGGAL DUNIA)', label: 'Kantong jenazah (body bag)' },
          { label: 'Label identitas jenazah' },
          { label: 'Area/ruang penampungan sementara jenazah terpisah' },
          { label: 'Alat dokumentasi (kamera, formulir identifikasi)' },
          { group: 'E. PERALATAN UMUM RUANG TRIASE', label: 'Kartu/label triase warna (merah, kuning, hijau, hitam)' },
          { label: 'Tenda/tempat tidur lipat darurat' },
          { label: 'Bantal & selimut' },
          { label: 'Pembatas ruang (partisi/sekat) antar kategori triase' },
          { label: 'Rambu penunjuk arah & zonasi triase' },
          { label: 'Alat pelindung diri (APD) untuk petugas triase' },
          { label: 'Alat komunikasi (HT/radio) petugas triase' },
          { label: 'Papan/whiteboard pencatatan jumlah korban per kategori' },
          { label: 'Genset/penerangan darurat area triase' },
          { label: 'Sistem pencatatan & pelaporan cepat jumlah korban' },
        ],
      },
    ],
    multi: [],
    trailingFields: [],
    signers: [],
    notes: [
      'Catatan:',
      '1. Level I = kapasitas dasar/minimal; Level II = kapasitas menengah; Level III/IV = kapasitas penuh/eskalasi maksimal sesuai jumlah korban massal.',
      '2. Perluasan ruang triase dapat dilakukan apabila terjadi lonjakan pasien saat bencana dengan memanfaatkan area terbuka/lahan parkir gedung Mayapada Hospital Kuningan.',
      '3. Seluruh perlengkapan wajib diperiksa kesiapannya secara berkala (inventarisasi rutin) dan dicatat pada daftar inventaris HSE.',
      '4. Penempatan area triase mempertimbangkan akses masuk-keluar ambulans, jalur evakuasi, serta pemisahan dengan jalur pelayanan reguler RS.',
    ],
    dateKey: 'tanggalPemeriksaan',
  },
];

export function getPascaBencanaFormDef(kind: PascaBencanaFormKind): PascaFormDef {
  return PASCA_BENCANA_FORMS.find((f) => f.kind === kind) ?? PASCA_BENCANA_FORMS[0];
}

export function emptyPascaBencanaForm(kind: PascaBencanaFormKind): PascaBencanaFormPayload {
  return { kind, values: {}, checks: {}, selected: {} };
}

export function isPascaBencanaRecord(rec: HseRecord): boolean {
  return Boolean(rec.pascaBencanaFormData);
}

/** Ratakan isian menjadi baris uraian/isian untuk export Excel. */
export function flattenPascaBencanaForm(
  payload: PascaBencanaFormPayload
): { label: string; value: string }[] {
  const def = getPascaBencanaFormDef(payload.kind);
  const rows: { label: string; value: string }[] = [];
  for (const f of def.fields) rows.push({ label: f.label, value: payload.values[f.key] ?? '' });
  for (const m of def.multi) {
    rows.push({ label: m.label, value: (payload.selected[m.key] ?? []).join(', ') });
  }
  for (const t of def.tables) {
    if (t.title) rows.push({ label: t.title, value: '' });
    t.rows.forEach((row, idx) => {
      const cells = t.columns
        .map((c) => `${c.label}: ${payload.values[`${t.id}:${idx}:${c.key}`] ?? ''}`)
        .join(' · ');
      rows.push({ label: `${row.group ? `${row.group} — ` : ''}${row.label}`, value: cells });
    });
  }
  for (const f of def.trailingFields) {
    rows.push({ label: f.label, value: payload.values[f.key] ?? '' });
  }
  for (const s of def.signers) {
    rows.push({ label: `${s.heading} ${s.role}`, value: payload.values[s.key] ?? '' });
  }
  return rows;
}
