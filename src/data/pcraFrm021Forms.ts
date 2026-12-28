import type { PcraFrm021Kind } from '../types/hse';

/**
 * Definisi dokumen FRM/MHG/K3/021-00 unggahan pengguna
 * (2026-12-23, ditegaskan lagi 2026-12-28):
 * 1. PRE CONSTRUCTION RISK ASSESMENT (PCRA) -> Penilaian PCRA
 *    (kepala formulir, deskripsi/tipe konstruksi, Persyaratan K3 1-22,
 *    A. Lembar Keterangan Rencana Konstruksi 1-15, penandatangan)
 * 2. Bagian A yang sama -> Checklist Harian PCRA (mulai pertanyaan HVAC)
 * 3. MONITORING HARIAN KEGIATAN KONSTRUKSI DAN RENOVASI -> Monitoring
 * 4. HASIL MONITORING AKHIR KONSTRUKSI DAN RENOVASI
 *    -> Tindak Lanjut dan Hasil Monitoring
 * Isi, urutan, pilihan, dan penandatangan mengikuti dokumennya;
 * isian contoh dikosongkan.
 */

export const PCRA_HASIL_MONITORING_SUBCATEGORY = 'Hasil Monitoring PCRA';
export const PCRA_FRM021_CODE = 'FRM/MHG/K3/021-00';

export interface PcraFrm021FieldDef {
  key: string;
  label: string;
  type?: 'text' | 'date' | 'textarea' | 'select' | 'number';
  options?: string[];
  required?: boolean;
}

export interface PcraFrm021ColumnDef {
  key: string;
  label: string;
  type?: 'text' | 'select' | 'number' | 'date';
  options?: string[];
  width?: string;
}

export interface PcraFrm021TableDef {
  id: string;
  title?: string;
  intro?: string;
  rowLabelHeader: string;
  columns: PcraFrm021ColumnDef[];
  rows: { no: string; label: string }[];
}

export interface PcraFrm021FormDef {
  kind: PcraFrm021Kind;
  title: string;
  displayTitle: string;
  displaySubtitle: string;
  subCategory: string;
  docPrefix: string;
  intro?: string;
  fields: PcraFrm021FieldDef[];
  tables: PcraFrm021TableDef[];
  signers: { key: string; heading: string }[];
  notes?: string[];
}

const YA_TIDAK = ['Ya', 'Tidak'];
const SIGNERS = [
  { key: 'kontraktor', heading: 'Kontraktor' },
  { key: 'k3', heading: 'K3' },
  { key: 'fmsUser', heading: 'FMS / USER TERKAIT' },
  { key: 'security', heading: 'Security' },
];

const HEADER_FIELDS: PcraFrm021FieldDef[] = [
  { key: 'namaKegiatan', label: 'Nama Kegiatan', required: true },
  { key: 'lokasiKegiatan', label: 'Lokasi Kegiatan (Area)', required: true },
  { key: 'tanggalPelaksanaan', label: 'Tanggal Pelaksanaan', type: 'date', required: true },
  { key: 'penanggungJawab', label: 'Penanggung Jawab Kontraktor' },
  { key: 'jumlahPekerja', label: 'Jumlah Pekerja', type: 'number' },
  { key: 'kontraktor', label: 'Kontraktor (PT/CV)' },
];

const MONITORING_ITEMS: { no: string; label: string }[] = [
  { no: '1', label: 'Apakah ada pekerjaan kontruksi yang mempengaruhi sistem tata udara (HVAC) (intake udara luar, pembuangan udara, penanganan udara)?' },
  { no: '2', label: 'Apakah selama proses konstruksi adakah sistem utilitas yang di nonaktifkan/ditutup sesuai dengan informasi di PCRA?' },
  { no: '3', label: 'Jika sesuai, apakah penangannya sesuai dengan informasi di PCRA?' },
  { no: '4', label: 'Apakah ada suara bising yang diakibatkan pekerjaan mengganggu pasien / pengunjung (menimbulkan komplain)' },
  { no: '5', label: 'Apakah ada getaran yang diakibatkan pekerjaan mengganggu pasien / pengunjung (menimbulkan komplain)' },
  { no: '6', label: 'Apakah kegiatan konstruksi membawa atau menghasilkan Bahan Berbahaya (B3) tidak sesuai dengan saat PCRA?' },
  { no: '7', label: 'Apakah kegiatan konstruksi yang menimbulkan api, pekerja TIDAK mempersiapkan proteksi kebakarannya? (APAR dan APD)' },
  { no: '8', label: 'Para pekerja menggunakan tanda pengenal atau ID Card pekerja untuk menjaga keamanan?' },
  { no: '9a', label: 'Apakah area pekerjaan TIDAK terpasang jalur evakuasi bagi para pekerja?' },
  { no: '9b', label: 'Apakah kode-kode darurat yang diberlakukan di Mayapada Hospital TIDAK terpasang di area kerja?' },
  { no: '10', label: 'Apakah ada pekerjaan yang mengakibatkan kebocoran di area pelayanan Rumah Sakit? (Gas/ Air / dan lainnya)' },
  { no: '11', label: 'Apakah ada kejadian pengunjung maupun pasien tersandung/tertimpa/ terluka akibat pekerjaan?' },
  { no: '12', label: 'Apakah ada tumpukan sampah/puing-puing yang berserakan? (tidak dibuang setiap hari sesuai kesepakatan)' },
  { no: '13', label: 'Apakah kegiatan konstruksi yang melakukan pekerjaan di ketinggian tidak menggunakan APD dan scaffolding tidak terpasang dengan baik?' },
  { no: '14', label: 'Apakah kegiatan konstruksi mempengaruhi penerangan?' },
  { no: '15', label: 'Temuan lainnya ….' },
];

const LEMBAR_KETERANGAN: { no: string; label: string }[] = [
  { no: '1', label: 'Apakah ada pekerjaan kontruksi yang mempengaruhi sistem tata udara (HVAC) (intake udara luar, pembuangan udara, penanganan udara)? Jika YA, area mana saja yang terganggu dan berikan rencana penanganannya' },
  { no: '2', label: 'Apakah PPI memberikan sosialisasi pengendalian infeksi (ICRA)? (Identifikasi infeksi menggunakan form ICRA. Pengesahan PCRA setelah melampirkan rencana penanganan risiko dan dokumen ICRA)' },
  { no: '3', label: 'Selama proses konstruksi adakah sistem utilitas yang akan dinonaktifkan/ditutup? HVAC, Sistem pemanas air domestik, Pemipaan air (air bersih, air kotor), Deteksi/proteksi kebakaran, Lainnya (sebutkan), Pemanas (steam), Gas medis, Aliran listrik. a. Jika YA, area apa saja yang harus diinfokan potensi non-aktifnya utilitas ini? b. Upaya yang dilakukan untuk menghilangkan / meminimalisir gangguan akibat non-aktifnya utilitas?' },
  { no: '4', label: 'Selama kegiatan konstruksi diperkirakan akan menghasilkan suara bising (kebisingan) yang akan menganggu penghuni rumah sakit yang berada di sekitar kegiatan konstruksi (selantai, lantai atas dan lantai bawah area kegiatan konstruksi)? a. Jika YA, area apa saya yang harus diinfokan potensi kebisingan ini? b. Upaya yang dilakukan untuk menghilangkan / meminimalisir kebisingan?' },
  { no: '5', label: 'Apakah kegiatan konstruksi diperkirakan akan menghasilkan getaran yang akan menganggu penghuni rumah sakit yang berada di sekitar kegiatan konstruksi (selantai, lantai atas dan lantai bawah area kegiatan konstruksi)? a. Jika YA, area mana saja yang harus diinfokan potensi getaran ini? b. Upaya yang dilakukan untuk menghilangkan / meminimalisir getaran?' },
  { no: '6', label: 'Apakah kegiatan konstruksi membawa atau menghasilkan Bahan Berbahaya (B3)? Asbes, Mudah meledak/menyala, Kimia, Lainnya (Sebutkan)' },
  { no: '7', label: 'Apakah kegiatan konstruksi memilki kegiatan pengelasan/grinda/menimbulkan api? (keselamatan kebakaran) a. Jika YA, dilakukan di area mana? b. Upaya yang dilakukan untuk meminimalisir risiko tersebut.' },
  { no: '8', label: 'Apakah para pekerja akan menggunakan tanda pengenal atau ID Card pekerja untuk menjaga keamanan?' },
  { no: '9a', label: 'Apakah kegiatan konstruksi akan menganggu prosedur penanganan keadaan darurat atau bencana di rumah sakit (jalur evakuasi terganggu, APAR tertutup kegiatan konstruksi, dll)? (Prosedur kedaruratan) a. Jika YA, harus dibuatkan jalur evakuasi alternatif / metode pemadaman api aktif alternatif. b. Jika YA, upaya apa yang harus dilakukan oleh kontraktor.' },
  { no: '9b', label: 'Apakah sudah disosialisasikan terhadap kode-kode darurat yang diberlakukan di Mayapada Hospital? a. Kode Biru/Code Blue: Kedaruratan Medik. b. Kode Merah/Code Red: Kebakaran. c. Kode Kuning/Code Yellow: Kedaruratan Massal. d. Kode Abu-abu/Code Grey: Kedaruratan Keamanan. e. Kode Hitam/Code Black: Ancaman Bom. f. Kode Hijau/Cod Green: Hempa Bumi/Bencana Alam. g. Kode Merah Muda/Code Pink: Penculikan Bayi' },
  { no: '10', label: 'Apakah ada pekerjaan yang mengakibatkan kemungkinan kebocoran? Jika YA, sebutkan … (Gas/Air/Bahan Bakar)' },
  { no: '11', label: 'Apakah keadaan lain yang dapat memberikan risiko kepada pasien, pengunjung dan staf rumah sakit? (area perawatan, pengobatan dan layanan lain) Jika YA, apa yang harus dilakukan untuk menanggulangi hal tersebut' },
  { no: '12', label: 'Apakah pembuangan sampah/puing-puing dapat dilakukan di luar jam operasional? Kesepakatan jam sesuai dengan operasional Rumah sakit pada …..….' },
  { no: '13', label: 'Apakah kegiatan konstruksi ada melakukan pekerjaan di ketinggian? a. Jika YA, apakah menggunakan scafolding? b. Upaya yang dilakukan untuk meminimalisir risiko tersebut' },
  { no: '14', label: 'Apakah kegiatan konstruksi mempengaruhi penerangan? a. Jika YA, area mana saja yang terdampak? b. Upaya apa yang dilakukan untuk meminimalisir kekurangan penerangan tersebut?' },
  { no: '15', label: 'Catatan tambahan, apabila ada' },
];


const PERSYARATAN_K3: { no: string; label: string }[] = [
  { no: '1', label: 'Terdapat pagar/pembatas proyek dengan area pelayanan di Rumah Sakit, dipasang menutupi area kerja.' },
  { no: '2', label: 'Terpasang rambu-rambu dan sign berupa: 2.1. Papan nama proyek. 2.2. Simbol dan lambang K3. 2.3. Tanda larangan merokok. 2.4. Tanda area/daerah dengan akses terbatas. 2.5. Site Plan yang diberi tanda jalur evakuasi.' },
  { no: '3', label: 'Lokasi proyek, minimal mempunyai 2 akses utama keluar yang mudah teridentifikasi sebagai jalur evakuasi dan pintu keluar masuk area proyek (disesuaikan dengan kondisi proyek).' },
  { no: '4', label: 'Terdapat akses pasien sementara yang memadai selama proses kontruksi berlangsung.' },
  { no: '5', label: 'Area proyek harus menerapkan 5R (Ringkas, Rapi, Resik, Rawat dan Rajin).' },
  { no: '6', label: 'Terdapat ruang pertemuan di lokasi proyek (jika proyek besar).' },
  { no: '7', label: 'Terdapat kamar mandi sementara untuk pekerja proyek (jika proyek besar).' },
  { no: '8', label: 'Pekerja kontruksi wajib menggunakan (ID card/seragam) dan menggunakan alat pelindung diri (APD) yang sesuai dan disediakan oleh kontraktor pelaksana (disesuaikan dengan kondisi proyek): 8.1. Pekerjaan ketinggian: full body harnest, sepatu, sarung tangan dan helm. 8.2. Pekerjaan pengelasan atau yang menimbulkan percikan api: kacamata las, masker, sepatu, sarung tangan dan helm. 8.3. Pekerjaan sipil: masker, sepatu, sarung tangan dan helm. 8.4. Pekerjaan mechanical electrical: sepatu, sarung tangan khusus untuk pekerjaan kelistrikan dan helm.' },
  { no: '9', label: 'Kontaktor menyediakan kotak P3K yang memadai sesuai dengan Permenakertrans No. 15 Tahun 2008 tentang P3K (Lampiran 2).' },
  { no: '10', label: 'Kontraktor menyediakan alat pemadam api ringan (APAR) yang siap digunakan di lokasi proyek.' },
  { no: '11', label: 'Proyek memiliki kegiatan rapat rutin dan safety talk/briefing untuk pekerja.' },
  { no: '12', label: 'Area Rumah Sakit bebas dari asap rokok dan api.' },
  { no: '13', label: 'Kontraktor memastikan keamanan sumber listrik yang digunakan dalam proses kontruksi.' },
  { no: '14', label: 'Pada proyek yang menggunakan B3 (bahan berbahaya dan beracun) harus melakukan pengelolaan B3 sesuai dengan standar prosedur operasional sebagai berikut: 14.1. Tempat penyimpanan B3 harus terpisah dari bahan lain dan dirancang sesuai karakteristik B3. 14.2. Tempat penyimpanan B3 wajib dilengkapi sistem tanggap darurat. 14.3. B3 yang disimpan harus memiliki MSDS (Material Safety Data Sheet) yang mudah dibaca. 14.4. B3 yang disimpan dapat diidentifikasi jenis dan karakteristiknya. 14.5. Apabila kegiatan proyek memiliki limbah B3, maka tempat pembuangan harus terpisah dari limbah lain yang menggunakan plastik coklat dan berkoordinasi dengan bagian sanitasi/kesehatan lingkungan Rumah Sakit. 14.6. Apabila proyek menggunakan B3 atau menghasilkan limbah B3 wajib melapor ke Tim K3.' },
  { no: '15', label: 'Kontraktor pelaksana melakukan safety briefing/induction dan sosialisasi pada seluruh pekerja proyek sebelum melakukan pekerjaan mengenai: 15.1. Prosedur evakuasi pada saat terjadi bencana. 15.2. Lokasi APAR dan cara penggunaan APAR. 15.3. Lokasi titik kumpul. 15.4. Prosedur penanggulangan kebakaran. 15.5. Kode-kode darurat yang diterapkan RS: 15.5.1. Kode Biru/Code Blue: Kedaruratan Medik. 15.5.2. Kode Merah/Code Red: Kebakaran. 15.5.3. Kode Kuning/Code Yellow: Kedaruratan Massal. 15.5.4. Kode Abu-abu/Code Grey: Kedaruratan Keamanan. 15.5.5. Kode Hitam/Code Black: Ancaman Bom. 15.5.6. Kode Ungu/Code Purple: Evakuasi. 15.5.7. Kode Hijau/Code Green: Gempa Bumi/Bencana Alam. 15.5.8. Kode Merah Muda/Code Pink: Penculikan Bayi.' },
  { no: '16', label: 'Merekomendasikan bangunan yang direnovasi sesuai standar K3 antara lain: 16.1. Setiap bangunan mempunyai minimal 2 akses keluar sebagai jalur evakuasi. 16.2. Setiap pintu harus mengarah/mengayun keluar. 16.3. Kamar mandi sesuai dengan ketentuan, pintu harus mengarah/mengayun keluar, menggunakan kunci K3, terdapat handrail dan dilengkapi dengan nurse call. 16.4. Setiap stop kontak dilengkapi dengan proteksi (child protection) minimal di area anak-anak. 16.5. Bangunan dilengkapi dengan sistem proteksi kebakaran seperti instalasi fire alarm, smoke detector, hydrant, sprinkler, harus terdapat sistem penguncian. 16.6. Instalasi gas medis mudah teridentifikasi, terdapat penandaan pada valve dan box panel.' },
  { no: '17', label: 'Kontraktor wajib melaporkan kejadian kecelakaan kerja dan penyakit akibat kerja ke Tim K3 Rumah Sakit.' },
  { no: '18', label: 'Pekerja Kontraktor dilarang memasuki area lain diluar area kerja yang telah ditentukan.' },
  { no: '19', label: 'Pekerja Kontraktor akan ditentukan akses keluar masuk area kerja sesuai dengan kesepakatan dan wajib menjaga 5R.' },
  { no: '20', label: 'Kontraktor wajib memberikan HIRADC konstruksi kepada petugas K3 Rumah Sakit.' },
  { no: '21', label: 'Kontraktor mematuhi tata tertib kerja di area Rumah Sakit.' },
  { no: '22', label: 'BPJSTK / Penanggung biaya pengobatan kecelakaan kerja ditanggung dan diurus oleh pihak kontraktor.' },
];

export const PCRA_FRM021_FORMS: PcraFrm021FormDef[] = [
  {
    kind: 'pcra-penilaian',
    title: 'PRE CONSTRUCTION RISK ASSESMENT (PCRA)',
    displayTitle: 'Penilaian Harian PCRA',
    displaySubtitle: 'Pre Construction Risk Assesment (PCRA) — FRM/MHG/K3/021-00',
    subCategory: 'Penilaian PCRA',
    docPrefix: 'PCRA-PENILAIAN',
    fields: [
      ...HEADER_FIELDS,
      { key: 'deskripsiKegiatan', label: 'Deskripsi kegiatan / proyek', type: 'textarea' },
      {
        key: 'tipeKonstruksi',
        label: 'Tipe Konstruksi',
        type: 'select',
        options: ['Pembangunan awal', 'Renovasi', 'Pembongkaran'],
      },
    ],
    tables: [
      {
        id: 'persyaratanK3',
        title: 'Persyaratan K3 pada saat proses pembongkaran, renovasi dan konstruksi / pembangunan gedung',
        rowLabelHeader: 'Persyaratan K3',
        columns: [
          { key: 'jawaban', label: 'Terpenuhi (Ya / Tidak)', type: 'select', options: YA_TIDAK, width: '12%' },
          { key: 'keterangan', label: 'Keterangan', width: '28%' },
        ],
        rows: PERSYARATAN_K3,
      },
      {
        id: 'lembarKeterangan',
        title: 'A. Lembar Keterangan Rencana Konstruksi (diisi saat meeting PCRA)',
        rowLabelHeader: 'Lembar Keterangan Rencana Konstruksi',
        columns: [
          { key: 'jawaban', label: 'Ya / Tidak', type: 'select', options: YA_TIDAK, width: '12%' },
          { key: 'keterangan', label: 'Keterangan / Rencana Penanganan', width: '28%' },
        ],
        rows: LEMBAR_KETERANGAN,
      },
    ],
    signers: SIGNERS,
  },
  {
    kind: 'pcra-checklist',
    title: 'PRE CONSTRUCTION RISK ASSESMENT (PCRA)',
    displayTitle: 'Checklist Harian PCRA',
    displaySubtitle: 'Pre Construction Risk Assesment (PCRA) — FRM/MHG/K3/021-00',
    subCategory: 'Checklist Harian PCRA',
    docPrefix: 'PCRA-CHECKLIST',
    fields: [
      ...HEADER_FIELDS,
      { key: 'deskripsiKegiatan', label: 'Deskripsi kegiatan / proyek', type: 'textarea' },
      {
        key: 'tipeKonstruksi',
        label: 'Tipe Konstruksi',
        type: 'select',
        options: ['Pembangunan awal', 'Renovasi', 'Pembongkaran'],
      },
    ],
    tables: [
      {
        id: 'lembarKeterangan',
        title: 'A. Lembar Keterangan Rencana Konstruksi (diisi saat meeting PCRA)',
        rowLabelHeader: 'Lembar Keterangan Rencana Konstruksi',
        columns: [
          { key: 'jawaban', label: 'Ya / Tidak', type: 'select', options: YA_TIDAK, width: '12%' },
          { key: 'keterangan', label: 'Keterangan / Rencana Penanganan', width: '28%' },
        ],
        rows: LEMBAR_KETERANGAN,
      },
    ],
    signers: SIGNERS,
  },
  {
    kind: 'pcra-monitoring',
    title: 'MONITORING HARIAN KEGIATAN KONSTRUKSI DAN RENOVASI',
    displayTitle: 'Monitoring',
    displaySubtitle: 'Monitoring Harian Kegiatan Konstruksi dan Renovasi — FRM/MHG/K3/021-00',
    subCategory: 'Monitoring PCRA',
    docPrefix: 'PCRA-MONITORING',
    intro: '(diisi pada saat pengecekan harian)',
    fields: HEADER_FIELDS.map((f) =>
      f.key === 'penanggungJawab' ? { ...f, label: 'Penanggung Jawab' } : f
    ),
    tables: [
      {
        id: 'monitoring',
        rowLabelHeader: 'Item Pengecekan',
        columns: [
          { key: 'temuan', label: 'Temuan (Ya / Tidak)', type: 'select', options: YA_TIDAK, width: '12%' },
          { key: 'rencanaTindakLanjut', label: 'Rencana Tindak Lanjut', width: '22%' },
          { key: 'tanggalPenyelesaian', label: 'Tanggal Penyelesaian', type: 'date', width: '14%' },
          { key: 'pic', label: 'PIC', width: '12%' },
        ],
        rows: MONITORING_ITEMS,
      },
    ],
    signers: SIGNERS,
    notes: [
      'Monitoring harian kegiatan konstruksi dan renovasi dilakukan setiap hari oleh Security',
      'K3 Rumah Sakit wajib melakukan supervisi kegiatan monitoring harian',
      'Security wajib melaporkan hasil monitoring harian kegiatan kepada K3 Rumah Sakit',
    ],
  },
  {
    kind: 'pcra-hasil-monitoring',
    title: 'HASIL MONITORING AKHIR KONSTRUKSI DAN RENOVASI',
    displayTitle: 'Tindak Lanjut dan Hasil Monitoring',
    displaySubtitle: 'Tindak Lanjut dan Hasil Monitoring Akhir Konstruksi dan Renovasi — FRM/MHG/K3/021-00',
    subCategory: PCRA_HASIL_MONITORING_SUBCATEGORY,
    docPrefix: 'PCRA-HASIL',
    intro: '(diisi di akhir saat konstruksi dan renovasi selesai)',
    fields: [
      ...HEADER_FIELDS.map((f) =>
        f.key === 'penanggungJawab' ? { ...f, label: 'Penanggung Jawab' } : f
      ),
      { key: 'waktuPengerjaan', label: 'Waktu Pengerjaan' },
    ],
    tables: [
      {
        id: 'hasilMonitoring',
        rowLabelHeader: 'Item Pengecekan',
        columns: [
          { key: 'jumlahTemuan', label: 'Jumlah Temuan', type: 'number', width: '13%' },
          { key: 'tindakLanjutPenyelesaian', label: 'Tindak Lanjut Penyelesaian', width: '24%' },
          { key: 'catatanTambahan', label: 'Catatan Tambahan', width: '22%' },
        ],
        rows: MONITORING_ITEMS.map((r) =>
          r.no === '6'
            ? { ...r, label: 'Apakah kegiatan konstruksi membawa atau menghasilkan bahan berhaya (B3) tidak sesuai dengan saat PCRA?' }
            : r
        ),
      },
    ],
    signers: SIGNERS,
  },
];

export function getPcraFrm021FormDef(kind: PcraFrm021Kind): PcraFrm021FormDef {
  return PCRA_FRM021_FORMS.find((f) => f.kind === kind) ?? PCRA_FRM021_FORMS[0];
}

export function pcraFrm021CellKey(tableId: string, rowNo: string, columnKey: string): string {
  return `${tableId}:${rowNo}:${columnKey}`;
}

export function flattenPcraFrm021Form(
  kind: PcraFrm021Kind,
  values: Record<string, string>
): { label: string; value: string }[] {
  const def = getPcraFrm021FormDef(kind);
  const rows: { label: string; value: string }[] = [{ label: 'Kode Formulir', value: PCRA_FRM021_CODE }];
  for (const field of def.fields) rows.push({ label: field.label, value: values[field.key] ?? '' });
  for (const table of def.tables) {
    if (table.title) rows.push({ label: table.title, value: '' });
    for (const row of table.rows) {
      for (const col of table.columns) {
        rows.push({
          label: `${row.no}. ${row.label} — ${col.label}`,
          value: values[pcraFrm021CellKey(table.id, row.no, col.key)] ?? '',
        });
      }
    }
  }
  for (const signer of def.signers) {
    rows.push({ label: `${signer.heading} — Nama`, value: values[`signer_${signer.key}_nama`] ?? '' });
    rows.push({ label: `${signer.heading} — Tgl`, value: values[`signer_${signer.key}_tgl`] ?? '' });
  }
  return rows;
}
