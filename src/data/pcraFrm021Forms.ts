import type { PcraFrm021Kind } from '../types/hse';

/**
 * Definisi tiga bagian dokumen FRM/MHG/K3/021-00 unggahan pengguna
 * (2026-12-23):
 * 1. PRE CONSTRUCTION RISK ASSESMENT (PCRA) -> Checklist Harian PCRA
 * 2. MONITORING HARIAN KEGIATAN KONSTRUKSI DAN RENOVASI -> Monitoring
 * 3. HASIL MONITORING AKHIR KONSTRUKSI DAN RENOVASI -> Hasil Monitoring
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

export const PCRA_FRM021_FORMS: PcraFrm021FormDef[] = [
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
    displayTitle: 'Hasil Monitoring',
    displaySubtitle: 'Hasil Monitoring Akhir Konstruksi dan Renovasi — FRM/MHG/K3/021-00',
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
