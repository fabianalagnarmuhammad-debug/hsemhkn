// Official Hospital Safety Index (HSI) 2026 — Mayapada Hospital Kuningan
// Based on WHO/PAHO Hospital Safety Index (2nd Edition) — Modules 2, 3, and 4 (Items 1–151)

import { normalizeSignatoryTitles } from '../utils/signerTitles';
import { getCurrentAccessRole, isFullAccess } from '../utils/authAccess';
import { queuePenilaianSync } from '../utils/penilaianSheets';

export type HsiModuleId = 'module2' | 'module3' | 'module4';

export type HsiRating = 'low' | 'average' | 'high' | 'blank';

export type HsiCategoryGrade = 'A' | 'B' | 'C';

export interface HsiModuleMeta {
  id: HsiModuleId;
  code: string;
  shortName: string;
  indonesianTitle: string;
  englishTitle: string;
  defaultVerticalWeight: number; // Model 1 (50 / 30 / 20)
  model2VerticalWeight: number; // Model 2 (33.33 / 33.33 / 33.34)
  chartColor: string;
}

export interface HsiSubSectionMeta {
  id: string;
  moduleId: HsiModuleId;
  parentId?: string;
  title: string;
  targetWeight: number; // Weighted contribution to module (%)
}

export interface HsiChecklistItem {
  id: string;
  number: number;
  moduleId: HsiModuleId;
  subSectionId: string;
  title: string;
  hazard: string;
  weight: number;
  rating: HsiRating;
  allowBlank?: boolean;
  blankNote?: string;
  criteriaLow: string;
  criteriaAverage: string;
  criteriaHigh: string;
}

export interface HsiHorizontalWeights {
  low: number;
  average: number;
  high: number;
}

export interface HsiVerticalWeights {
  module2: number;
  module3: number;
  module4: number;
}

export interface HsiSignatory {
  roleLabel: string;
  name: string;
  title: string;
}

export interface HsiYearWorkbook {
  year: number;
  updatedAt: string;
  horizontalWeights: HsiHorizontalWeights;
  verticalWeights: HsiVerticalWeights;
  items: HsiChecklistItem[];
  signatories: HsiSignatory[];
}

export const HSI_MODULE_ORDER: HsiModuleId[] = ['module2', 'module3', 'module4'];

export const HSI_MODULES_META: Record<HsiModuleId, HsiModuleMeta> = {
  module2: {
    id: 'module2',
    code: 'Modul 2',
    shortName: 'Keamanan Struktural',
    indonesianTitle: 'Modul 2: Keamanan Struktural',
    englishTitle: 'MODULE 2. Elements related to the structural safety of the hospital',
    defaultVerticalWeight: 50,
    model2VerticalWeight: 33.33,
    chartColor: '#0054A6',
  },
  module3: {
    id: 'module3',
    code: 'Modul 3',
    shortName: 'Keamanan Non-Struktural',
    indonesianTitle: 'Modul 3: Keamanan Non-Struktural',
    englishTitle: 'MODULE 3. Elements related to the non-structural safety of the hospital',
    defaultVerticalWeight: 30,
    model2VerticalWeight: 33.33,
    chartColor: '#0EA5E9',
  },
  module4: {
    id: 'module4',
    code: 'Modul 4',
    shortName: 'Manajemen Darurat & Bencana',
    indonesianTitle: 'Modul 4: Manajemen Darurat dan Bencana',
    englishTitle: 'Modul 4. Manajemen darurat dan bencana',
    defaultVerticalWeight: 20,
    model2VerticalWeight: 33.34,
    chartColor: '#F59E0B',
  },
};

// Leaf sub-sections in exact official order (3.3 and 3.4 are computed parent subtotals)
export const HSI_SUBSECTIONS: HsiSubSectionMeta[] = [
  // Module 2 (100%)
  {
    id: '2.1',
    moduleId: 'module2',
    title: 'Kejadian dan bahaya sebelumnya yang memengaruhi keselamatan gedung',
    targetWeight: 25,
  },
  {
    id: '2.2',
    moduleId: 'module2',
    title: 'Integritas Gedung',
    targetWeight: 75,
  },
  // Module 3 (100%)
  {
    id: '3.1',
    moduleId: 'module3',
    title: 'Keselamatan Arsitektural',
    targetWeight: 23,
  },
  {
    id: '3.2',
    moduleId: 'module3',
    title: 'Proteksi Infrastruktur, Akses dan Keamanan Fisik',
    targetWeight: 10,
  },
  {
    id: '3.3.1',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Sistem Kelistrikan',
    targetWeight: 10,
  },
  {
    id: '3.3.2',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Sistem Telekomunikasi',
    targetWeight: 5,
  },
  {
    id: '3.3.3',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Sistem Pasokan Air',
    targetWeight: 10,
  },
  {
    id: '3.3.4',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Sistem Proteksi Kebakaran',
    targetWeight: 7.5,
  },
  {
    id: '3.3.5',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Sistem Pengelolaan Limbah',
    targetWeight: 2.5,
  },
  {
    id: '3.3.6',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Sistem Penyimpanan Bahan Bakar',
    targetWeight: 5,
  },
  {
    id: '3.3.7',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Sistem Gas Medis',
    targetWeight: 5,
  },
  {
    id: '3.3.8',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Sistem Pemanas, Ventilasi, dan Pendingin Udara (HVAC)',
    targetWeight: 5,
  },
  {
    id: '3.4.1',
    moduleId: 'module3',
    parentId: '3.4',
    title: 'Perabot dan peralatan kantor serta gudang (tetap dan dapat dipindahkan)',
    targetWeight: 1.7,
  },
  {
    id: '3.4.2',
    moduleId: 'module3',
    parentId: '3.4',
    title: 'Peralatan dan perlengkapan medis serta laboratorium yang digunakan untuk diagnosis dan pengobatan',
    targetWeight: 15.3,
  },
  // Module 4 (100%)
  {
    id: '4.1',
    moduleId: 'module4',
    title: 'Koordinasi Kegiatan Manajemen Darurat dan Bencana',
    targetWeight: 15,
  },
  {
    id: '4.2',
    moduleId: 'module4',
    title: 'Perencanaan Tanggap Darurat dan Bencana Rumah Sakit',
    targetWeight: 18,
  },
  {
    id: '4.3',
    moduleId: 'module4',
    title: 'Manajemen Komunikasi dan Informasi',
    targetWeight: 7,
  },
  {
    id: '4.4',
    moduleId: 'module4',
    title: 'Sumber Daya Manusia',
    targetWeight: 20,
  },
  {
    id: '4.5',
    moduleId: 'module4',
    title: 'Logistik dan Keuangan',
    targetWeight: 8,
  },
  {
    id: '4.6',
    moduleId: 'module4',
    title: 'Layanan Perawatan dan Dukungan Pasien',
    targetWeight: 25,
  },
  {
    id: '4.7',
    moduleId: 'module4',
    title: 'Evakuasi, Dekontaminasi, dan Keamanan',
    targetWeight: 7,
  },
];

export const HSI_PARENT_GROUPS: Record<string, { id: string; moduleId: HsiModuleId; title: string; targetWeight: number }> = {
  '3.3': { id: '3.3', moduleId: 'module3', title: 'Sistem Kritis', targetWeight: 50 },
  '3.4': { id: '3.4', moduleId: 'module3', title: 'Peralatan dan Perlengkapan', targetWeight: 17 },
};

export const HSI_CATEGORY_RECOMMENDATIONS: Record<
  HsiCategoryGrade,
  {
    grade: HsiCategoryGrade;
    rangeLabel: string;
    titleId: string;
    summaryId: string;
  }
> = {
  A: {
    grade: 'A',
    rangeLabel: '0.66 – 1.00',
    titleId: 'Kategori A — Berfungsi Baik Saat Darurat & Bencana',
    summaryId:
      'Rumah sakit kemungkinan besar tetap berfungsi saat darurat dan bencana; tetap disarankan melanjutkan peningkatan kapasitas manajemen kedaruratan dan tindakan pencegahan jangka menengah-panjang.',
  },
  B: {
    grade: 'B',
    rangeLabel: '0.36 – 0.65',
    titleId: 'Kategori B — Perlu Intervensi Jangka Pendek',
    summaryId:
      'Langkah intervensi dibutuhkan dalam jangka pendek. Tingkat keamanan dan manajemen darurat rumah sakit saat ini berpotensi menimbulkan risiko terhadap keselamatan pasien, staf, serta keberlanjutan operasional.',
  },
  C: {
    grade: 'C',
    rangeLabel: '0.00 – 0.35',
    titleId: 'Kategori C — Perlu Intervensi Mendesak',
    summaryId:
      'Langkah intervensi mendesak sangat diperlukan. Rumah sakit kecil kemungkinannya dapat berfungsi selama dan sesudah bencana serta belum memadai untuk melindungi keselamatan jiwa pasien dan staf.',
  },
};

export const OFFICIAL_HSI_2026_SIGNATORIES: HsiSignatory[] = [
  {
    roleLabel: 'Dibuat Oleh:',
    name: 'Dedi Handoko',
    title: 'Kepala Unit HSE',
  },
  {
    roleLabel: 'Diketahui Oleh:',
    name: 'Suwari',
    title: 'Kadept FMS-GA',
  },
  {
    roleLabel: 'DiReview Oleh:',
    name: 'Dwi Novrita Maulidia',
    title: 'Kadept PSQRM',
  },
  {
    roleLabel: 'Disetujui Oleh:',
    name: 'dr. Deasy Sugesty Muktiyani, MARS',
    title: 'Direktur Rumah Sakit',
  },
];

export const DEFAULT_HORIZONTAL_WEIGHTS: HsiHorizontalWeights = {
  low: 0.25,
  average: 0.5,
  high: 1.0,
};

export const MODEL_1_VERTICAL_WEIGHTS: HsiVerticalWeights = {
  module2: 50,
  module3: 30,
  module4: 20,
};

export const MODEL_2_VERTICAL_WEIGHTS: HsiVerticalWeights = {
  module2: 33.33,
  module3: 33.33,
  module4: 33.34,
};

function makeItem(
  number: number,
  moduleId: HsiModuleId,
  subSectionId: string,
  title: string,
  hazard: string,
  weight: number,
  rating: HsiRating,
  criteriaLow: string,
  criteriaAverage: string,
  criteriaHigh: string,
  allowBlank?: boolean,
  blankNote?: string
): HsiChecklistItem {
  return {
    id: `hsi-${number}`,
    number,
    moduleId,
    subSectionId,
    title,
    hazard,
    weight,
    rating,
    criteriaLow,
    criteriaAverage,
    criteriaHigh,
    allowBlank,
    blankNote,
  };
}

// Common WHO/PAHO standard criteria strings reused across official items
const EMERG_MAINT_LOW =
  'Prosedur terdokumentasi dan catatan perawatan/inspeksi tidak ada';
const EMERG_MAINT_AVG =
  'Prosedur terdokumentasi ada, catatan perawatan/inspeksi terkini, personel telah terlatih, tetapi sumber daya tidak tersedia';
const EMERG_MAINT_HIGH =
  'Prosedur terdokumentasi ada, catatan perawatan/inspeksi terkini, personel telah terlatih, dan sumber daya tersedia untuk melaksanakan pemeliharaan dan pemulihan darurat';

const EQUIP_SAFETY_LOW =
  'Peralatan tidak tersedia, dalam kondisi buruk, atau tidak ada tindakan perlindungan';
const EQUIP_SAFETY_AVG =
  'Peralatan dalam kondisi sedang dan sebagian tindakan memberikan perlindungan parsial';
const EQUIP_SAFETY_HIGH =
  'Peralatan dalam kondisi baik, teramankan dengan baik, dan tindakan memberikan perlindungan yang baik';

const SUPPLY_72H_LOW = 'Tidak tersedia';
const SUPPLY_72H_AVG = 'Pasokan hanya mencukupi kurang dari 72 jam pada kapasitas maksimum rumah sakit';
const SUPPLY_72H_HIGH =
  'Pasokan terjamin untuk setidaknya 72 jam pada kapasitas maksimum rumah sakit';

const ARCH_STD_LOW =
  'Dalam kondisi buruk, rentan terhadap kerusakan yang akan menghambat fungsi elemen ini serta elemen, sistem, atau operasi lain';
const ARCH_STD_AVG =
  'Dalam kondisi sedang, rentan terhadap kerusakan tetapi kerusakan tidak akan menghambat fungsi elemen ini serta elemen, sistem, atau operasi lain';
const ARCH_STD_HIGH =
  'Dalam kondisi baik, tidak ada atau hanya ada potensi kecil kerusakan yang akan menghambat fungsi elemen ini serta elemen, sistem, atau operasi lain';

export function createOfficialHsi2026Items(): HsiChecklistItem[] {
  return [
    // =========================================================================
    // MODULE 2: STRUCTURAL SAFETY (Items 1–18)
    // =========================================================================
    // 2.1 Prior events and hazards affecting building safety (25%)
    makeItem(
      1,
      'module2',
      '2.1',
      'Kerusakan atau kegagalan struktural besar sebelumnya pada bangunan rumah sakit',
      'A',
      6.25,
      'high',
      'Kerusakan besar dan tidak ada perbaikan',
      'Kerusakan sedang dan gedung hanya diperbaiki sebagian',
      'Kerusakan kecil atau tidak ada kerusakan, atau gedung telah diperbaiki sepenuhnya',
      true,
      'JIKA PERISTIWA TERSEBUT BELUM PERNAH TERJADI DI SEKITAR RUMAH SAKIT, KOSONGKAN KOTAK ISIAN.'
    ),
    makeItem(
      2,
      'module2',
      '2.1',
      'Rumah sakit dibangun dan/atau diperbaiki menggunakan standar keselamatan terkini',
      'A',
      12.5,
      'high',
      'Standar keselamatan terkini tidak diterapkan',
      'Standar keselamatan terkini diterapkan sebagian',
      'Standar keselamatan terkini diterapkan sepenuhnya'
    ),
    makeItem(
      3,
      'module2',
      '2.1',
      'Pengaruh perombakan atau modifikasi terhadap perilaku struktural rumah sakit',
      'A',
      6.25,
      'high',
      'Perombakan atau modifikasi besar telah dilakukan dengan pengaruh yang sangat merugikan terhadap kinerja struktur',
      'Perombakan dan/atau modifikasi sedang dengan pengaruh kecil terhadap kinerja struktur',
      'Perombakan kecil dan/atau modifikasi; tidak ada modifikasi yang dilakukan; atau perombakan besar yang meningkatkan perilaku struktural atau tidak berdampak negatif'
    ),

    // 2.2 Building integrity (75%)
    makeItem(
      4,
      'module2',
      '2.2',
      'Desain sistem struktural',
      'A',
      7.5,
      'high',
      'Desain sistem struktural buruk',
      'Desain sistem struktur sedang',
      'Desain sistem struktur baik'
    ),
    makeItem(
      5,
      'module2',
      '2.2',
      'Kondisi bangunan',
      'A',
      7.5,
      'high',
      'Retak pada lantai dasar dan lantai satu; kerusakan berat akibat pelapukan atau penuaan normal',
      'Sebagian kerusakan hanya disebabkan oleh pelapukan atau penuaan normal',
      'Tidak teramati kerusakan atau retak'
    ),
    makeItem(
      6,
      'module2',
      '2.2',
      'Kondisi bahan konstruksi',
      'A',
      6,
      'high',
      'Karat mengelupas; retak lebih dari 3 mm (beton), deformasi berlebihan (baja dan kayu)',
      'Terdapat retakan 1–3 mm (beton), deformasi sedang dan terlihat (baja dan kayu), atau karat tanpa pengelupasan',
      'Retakan kurang dari 1 mm (beton), tidak ada deformasi terlihat; tidak ada karat'
    ),
    makeItem(
      7,
      'module2',
      '2.2',
      'Interaksi elemen nonstruktural dengan struktur',
      'A',
      4.5,
      'high',
      'Dinding partisi terpasang kaku pada struktur, langit-langit gantung atau fasad berinteraksi dengan struktur, kerusakan akan berdampak signifikan pada struktur',
      'Sebagian elemen nonstruktural tersebut berinteraksi dengan struktur, kerusakan tidak akan memengaruhi struktur',
      'Tidak ada elemen nonstruktural yang memengaruhi struktur'
    ),
    makeItem(
      8,
      'module2',
      '2.2',
      'Kedekatan antar bangunan (untuk benturan akibat gempa bumi)',
      'E',
      2.25,
      'average',
      'Jarak pemisah kurang dari 0.5% dari tinggi bangunan yang lebih pendek dari dua bangunan yang berdekatan',
      'Jarak pemisah antara 0.5% dan 1.5% dari tinggi bangunan yang lebih pendek dari dua bangunan yang berdekatan',
      'Jarak pemisah lebih dari 1.5% dari tinggi bangunan yang lebih pendek dari dua bangunan yang berdekatan',
      true,
      'JIKA RUMAH SAKIT TIDAK BERADA DI ZONA GEMPA TINGGI/SEDANG, MAKA KOSONGKAN KOTAK ISIAN.'
    ),
    makeItem(
      9,
      'module2',
      '2.2',
      'Kedekatan antar bangunan (efek terowongan angin dan kebakaran)',
      'A',
      2.25,
      'average',
      'Jarak pemisah kurang dari 5 m',
      'Jarak pemisah antara 5 m dan 15 m',
      'Jarak pemisah lebih dari 15 m'
    ),
    makeItem(
      10,
      'module2',
      '2.2',
      'Redundansi Struktural',
      'A',
      4.5,
      'average',
      'Kurang dari tiga garis ketahanan pada setiap arah',
      'Tiga garis ketahanan pada setiap arah atau garis tanpa orientasi ortogonal',
      'Lebih dari tiga garis ketahanan pada setiap arah ortogonal bangunan'
    ),
    makeItem(
      11,
      'module2',
      '2.2',
      'Detail Struktural, termasuk Sambungan',
      'A',
      3,
      'high',
      'Tidak ada bukti dokumen rekayasa bangunan, atau dibangun menurut standar desain lama',
      'Dibangun menurut standar desain sebelumnya dan tidak ada pekerjaan perkuatan hingga standar terkini',
      'Dibangun menurut standar terkini'
    ),
    makeItem(
      12,
      'module2',
      '2.2',
      'Rasio kekuatan kolom terhadap kekuatan balok',
      'A',
      4.5,
      'high',
      'Kekuatan balok jelas lebih besar daripada kekuatan kolom',
      'Kekuatan balok serupa dengan kekuatan kolom',
      'Kekuatan kolom lebih besar daripada kekuatan balok'
    ),
    makeItem(
      13,
      'module2',
      '2.2',
      'Keselamatan fondasi',
      'A',
      6,
      'high',
      'Tidak ada bukti bahwa fondasi dirancang menurut standar (ukuran fondasi, survei tanah) dan/atau bukti kerusakan; tidak ada gambar rencana yang tersedia',
      'Sedikit bukti (gambar teknis, survei tanah) bahwa fondasi dirancang menurut standar; dan/atau terdapat bukti kerusakan sedang',
      'Bukti kuat bahwa fondasi dirancang menurut standar dengan bukti kuat tidak ada kerusakan'
    ),
    makeItem(
      14,
      'module2',
      '2.2',
      'Ketidakberaturan pada denah struktur bangunan (kekakuan, massa, ketahanan)',
      'A',
      3,
      'high',
      'Bentuk tidak beraturan dan struktur tidak seragam',
      'Bentuk denah tidak beraturan, tetapi struktur seragam',
      'Bentuk denah beraturan dan struktur memiliki denah seragam, serta tidak ada elemen yang dapat menimbulkan torsi signifikan'
    ),
    makeItem(
      15,
      'module2',
      '2.2',
      'Ketidakberaturan elevasi bangunan',
      'A',
      3,
      'average',
      'Elemen diskontinu atau tidak beraturan yang signifikan, variasi elevasi bangunan yang signifikan',
      'Beberapa elemen diskontinu atau tidak beraturan, sebagian variasi elevasi bangunan',
      'Tidak ada elemen diskontinu atau tidak beraturan yang signifikan, sedikit atau tidak ada variasi elevasi bangunan'
    ),
    makeItem(
      16,
      'module2',
      '2.2',
      'Ketidakberaturan tinggi lantai',
      'A',
      3,
      'average',
      'Tinggi lantai berbeda lebih dari 20% dan terdapat elemen diskontinu atau tidak beraturan yang signifikan',
      'Tinggi lantai-lantai serupa (berbeda kurang dari 20%, tetapi lebih dari 5%)',
      'Lantai memiliki tinggi yang serupa (berbeda kurang dari 5%)'
    ),
    makeItem(
      17,
      'module2',
      '2.2',
      'Integritas struktural atap',
      'A',
      4.5,
      'high',
      'Atap ringan satu lereng atau datar, dan/atau juluran atap besar',
      'Atap beton prategang, atap pelana dengan kemiringan landai, tersambung dengan baik, tanpa juluran atap besar',
      'Dak beton bertulang cor di tempat atau atap ringan limasan, sambungan memuaskan, tanpa juluran atap besar'
    ),
    makeItem(
      18,
      'module2',
      '2.2',
      'Ketahanan struktur terhadap bahaya selain gempa bumi dan angin kencang',
      'A (kecuali EW)',
      13.5,
      'high',
      'Ketahanan struktural rendah terhadap bahaya alam yang ada di lokasi rumah sakit',
      'Ketahanan struktural memuaskan (dengan mempertimbangkan tindakan pengurangan risiko struktural yang diterapkan)',
      'Ketahanan struktural baik (dengan mempertimbangkan tindakan pengurangan risiko yang diterapkan)'
    ),

    // =========================================================================
    // MODULE 3: NON-STRUCTURAL SAFETY (Items 19–111)
    // =========================================================================
    // 3.1 Architectural safety (23%)
    makeItem(
      19,
      'module3',
      '3.1',
      'Kerusakan besar dan perbaikan elemen nonstruktural',
      'A',
      3,
      'average',
      'Kerusakan besar dan perbaikan belum selesai',
      'Kerusakan sedang, gedung hanya diperbaiki sebagian',
      'Kerusakan kecil atau tidak ada kerusakan, atau gedung telah diperbaiki sepenuhnya',
      true,
      'JIKA PERISTIWA TERSEBUT BELUM PERNAH TERJADI DI SEKITAR RUMAH SAKIT, KOSONGKAN KOTAK ISIAN.'
    ),
    makeItem(
      20,
      'module3',
      '3.1',
      'Kondisi dan keselamatan pintu, pintu keluar, dan pintu masuk',
      'A',
      2,
      'average',
      'Pintu, pintu keluar, dan pintu masuk dalam kondisi buruk, rentan terhadap kerusakan yang menghambat fungsi; lebar pintu masuk < 115 cm',
      'Dalam kondisi sedang, rentan terhadap kerusakan yang tidak menghambat fungsi; atau lebar pintu masuk < 115 cm',
      'Dalam kondisi baik, tidak ada atau kecil potensi kerusakan; dan lebar pintu masuk >= 115 cm'
    ),
    makeItem(
      21,
      'module3',
      '3.1',
      'Kondisi dan keselamatan jendela dan penutup jendela',
      'A',
      1,
      'high',
      'Jendela dan penutup jendela dalam kondisi buruk, rentan terhadap kerusakan yang menghambat fungsi (mis. kaca pelindung lemah)',
      'Dalam kondisi sedang, rentan terhadap kerusakan yang tidak menghambat fungsi',
      'Dalam kondisi baik, tidak ada atau kecil potensi kerusakan; kaca pelindung (kaca polikarbonat, film antiledak) ditambahkan di ruang perawatan kritis'
    ),
    makeItem(
      22,
      'module3',
      '3.1',
      'Kondisi dan keselamatan elemen lain selubung bangunan (mis. dinding luar, pelapis muka)',
      'A',
      1,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      23,
      'module3',
      '3.1',
      'Kondisi dan keselamatan penutup atap',
      'A',
      2,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      24,
      'module3',
      '3.1',
      'Kondisi dan keselamatan pagar pembatas dan parapet',
      'A',
      1,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      25,
      'module3',
      '3.1',
      'Kondisi dan keselamatan dinding keliling dan pagar',
      'A',
      1,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      26,
      'module3',
      '3.1',
      'Kondisi dan keselamatan elemen arsitektural lain (mis. kornis, ornamen, cerobong asap, papan tanda)',
      'A',
      1,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      27,
      'module3',
      '3.1',
      'Kondisi aman untuk pergerakan di luar gedung rumah sakit',
      'A',
      1,
      'average',
      'Hambatan atau kerusakan pada struktur, jalan, dan jalur pejalan kaki akan menghambat akses kendaraan dan pejalan kaki atau membahayakan pejalan kaki',
      'Hambatan atau kerusakan tidak akan menghambat akses pejalan kaki, tetapi akan menghambat akses kendaraan',
      'Tidak ada hambatan, atau hanya berpotensi menimbulkan kerusakan kecil/tidak ada kerusakan yang tidak menghambat akses pejalan kaki atau kendaraan'
    ),
    makeItem(
      28,
      'module3',
      '3.1',
      'Kondisi aman untuk pergerakan di dalam gedung (mis. koridor, tangga)',
      'A',
      2,
      'average',
      'Hambatan dan kerusakan pada elemen akan menghambat pergerakan di dalam gedung dan membahayakan penghuni',
      'Rintangan atau kerusakan tidak akan menghambat pergerakan orang tetapi akan menghambat pergerakan tandu dan peralatan beroda',
      'Tidak ada rintangan, potensi tidak ada atau kecil kerusakan yang tidak akan menghambat pergerakan orang atau peralatan beroda'
    ),
    makeItem(
      29,
      'module3',
      '3.1',
      'Kondisi dan keselamatan dinding dalam dan partisi',
      'A',
      2,
      'high',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      30,
      'module3',
      '3.1',
      'Kondisi dan keselamatan plafon semu atau plafon gantung',
      'A',
      2,
      'high',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH,
      true,
      'JIKA RUMAH SAKIT TIDAK MEMILIKI LANGIT-LANGIT PALSU ATAU LANGIT-LANGIT GANTUNG, KOSONGKAN KOTAK ISIAN.'
    ),
    makeItem(
      31,
      'module3',
      '3.1',
      'Kondisi dan keselamatan sistem lift',
      'A',
      1.2,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH,
      true,
      'JIKA TIDAK ADA LIFT, KOSONGKAN KOTAK ISIAN.'
    ),
    makeItem(
      32,
      'module3',
      '3.1',
      'Kondisi dan keselamatan tangga dan rampa',
      'A',
      2,
      'average',
      'Dalam kondisi buruk, rentan terhadap kerusakan atau rintangan yang menghambat fungsi',
      'Dalam kondisi sedang, rentan terhadap kerusakan tetapi kerusakan dan rintangan tidak akan menghambat fungsi',
      'Dalam kondisi baik, tidak ada hambatan, berpotensi tidak menimbulkan kerusakan atau hanya kerusakan kecil',
      true,
      'JIKA TIDAK ADA TANGGA DAN RAMPA, KOSONGKAN KOTAK ISIAN.'
    ),
    makeItem(
      33,
      'module3',
      '3.1',
      'Kondisi dan keselamatan penutup lantai',
      'A',
      0.8,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),

    // 3.2 Infrastructure protection, access and physical security (10%)
    makeItem(
      34,
      'module3',
      '3.2',
      'Lokasi layanan dan peralatan kritis rumah sakit dalam kaitannya dengan bahaya setempat',
      'A',
      2.5,
      'average',
      'Tidak ada tindakan perlindungan yang diambil; rentan terhadap kerusakan, kegagalan, dan gangguan layanan kritis serta operasional rumah sakit',
      'Sebagian langkah untuk melindungi layanan kritis dari bahaya lokal telah diambil; rentan rusak dan menimbulkan sebagian gangguan',
      'Banyak langkah diambil untuk melindungi layanan kritis; kemungkinan besar rumah sakit beroperasi tanpa gangguan atau dengan gangguan terbatas'
    ),
    makeItem(
      35,
      'module3',
      '3.2',
      'Jalur akses rumah sakit',
      'A',
      2.5,
      'high',
      'Jalur akses rentan terhadap rintangan dan kerusakan yang akan menghambat akses dan fungsi',
      'Jalur akses rentan terhadap sebagian rintangan dan kerusakan yang tidak akan menghambat akses dan fungsi',
      'Tidak ada atau kecil potensi rintangan atau kerusakan yang akan menghambat akses dan fungsi'
    ),
    makeItem(
      36,
      'module3',
      '3.2',
      'Pintu keluar darurat dan jalur evakuasi',
      'A',
      2.5,
      'high',
      'Pintu keluar dan jalur evakuasi tidak ditandai dengan jelas dan banyak yang terhalang',
      'Sebagian jalur keluar dan jalur evakuasi diberi tanda dan sebagian besar bebas dari rintangan',
      'Seluruh jalur keluar dan jalur evakuasi diberi tanda dengan jelas dan bebas dari rintangan'
    ),
    makeItem(
      37,
      'module3',
      '3.2',
      'Keamanan fisik bangunan, peralatan, staf, dan pasien',
      'A',
      2.5,
      'high',
      'Tidak ada tindakan yang diterapkan',
      'Sebagian perlindungan keamanan fisik diterapkan (mis. penyimpanan terkunci, pelacakan aset, dan pengendalian inventaris)',
      'Beragam tindakan keamanan diterapkan (desain/tata letak, penghalang fisik, pengendalian akses, keamanan pintu, penyimpanan terkunci)'
    ),

    // 3.3.1 Electrical systems (10%)
    makeItem(
      38,
      'module3',
      '3.3.1',
      'Kapasitas sumber listrik alternatif (mis. genset)',
      'A',
      2,
      'average',
      'Sumber alternatif tidak ada, mencakup < 30% kebutuhan di area kritis, atau hanya dapat dinyalakan manual',
      'Sumber alternatif mencakup 31–70% kebutuhan di area kritis dan menyala otomatis dalam < 10 detik',
      'Sumber alternatif menyala otomatis dalam < 10 detik dan mencakup > 70% kebutuhan di area kritis'
    ),
    makeItem(
      39,
      'module3',
      '3.3.1',
      'Pengujian berkala sumber listrik alternatif di area kritis',
      'A',
      1,
      'high',
      'Diuji dengan beban penuh setiap 3 bulan atau lebih',
      'Diuji dengan beban penuh setiap 1 hingga 3 bulan',
      'Diuji dengan beban penuh setidaknya setiap bulan'
    ),
    makeItem(
      40,
      'module3',
      '3.3.1',
      'Kondisi dan keselamatan sumber listrik alternatif',
      'A',
      1.5,
      'high',
      'Tidak ada sumber alternatif; genset dalam kondisi buruk; tidak ada tindakan perlindungan',
      'Genset dalam kondisi sedang; sebagian tindakan memberikan perlindungan dan keamanan sebagian',
      'Genset dalam kondisi baik, diamankan dengan baik, dan berfungsi baik untuk keadaan darurat'
    ),
    makeItem(
      41,
      'module3',
      '3.3.1',
      'Kondisi dan keselamatan peralatan listrik, kabel, dan saluran kabel',
      'A',
      0.8,
      'high',
      'Peralatan listrik, jaringan listrik, kabel, dan saluran kabel dalam kondisi buruk; tidak ada tindakan perlindungan',
      'Dalam kondisi cukup; sebagian langkah memberikan proteksi dan keamanan sebagian',
      'Dalam kondisi baik, diamankan dengan baik, dan berfungsi baik'
    ),
    makeItem(
      42,
      'module3',
      '3.3.1',
      'Sistem redundan untuk pasokan daya listrik lokal',
      'A',
      0.8,
      'average',
      'Hanya ada satu jalur masuk sumber daya listrik lokal',
      'Ada dua jalur masuk sumber daya listrik lokal',
      'Ada lebih dari dua jalur masuk sumber daya listrik lokal'
    ),
    makeItem(
      43,
      'module3',
      '3.3.1',
      'Kondisi dan keselamatan panel kontrol, sakelar pemutus beban lebih, dan kabel',
      'A',
      0.5,
      'average',
      'Panel kontrol atau elemen lain dalam kondisi buruk; tidak ada tindakan perlindungan',
      'Dalam kondisi cukup; sebagian langkah memberikan proteksi sebagian',
      'Dalam kondisi baik, dilindungi dengan baik, dan berfungsi baik'
    ),
    makeItem(
      44,
      'module3',
      '3.3.1',
      'Sistem pencahayaan untuk area kritis rumah sakit',
      'A',
      1.0,
      'high',
      'Tingkat pencahayaan buruk; tidak ada tindakan perlindungan',
      'Pencahayaan memuaskan di area kritis; sebagian tindakan memberikan perlindungan sebagian',
      'Tingkat pencahayaan baik dan tindakan perlindungan diterapkan'
    ),
    makeItem(
      45,
      'module3',
      '3.3.1',
      'Kondisi dan keselamatan sistem pencahayaan dalam dan luar ruangan',
      'A',
      0.8,
      'high',
      'Sistem pencahayaan dalam dan luar ruangan dalam kondisi buruk; tidak ada tindakan perlindungan',
      'Dalam kondisi cukup; sebagian langkah memberikan proteksi sebagian',
      'Dalam kondisi baik, dilindungi dengan baik, dan berfungsi baik'
    ),
    makeItem(
      46,
      'module3',
      '3.3.1',
      'Sistem kelistrikan eksternal terpasang untuk penggunaan rumah sakit',
      'A',
      0.8,
      'high',
      'Tidak ada gardu listrik yang terpasang untuk kebutuhan rumah sakit',
      'Gardu terpasang; sebagian langkah memberikan proteksi sebagian, rentan terhadap kerusakan, atau tidak menyediakan daya yang cukup',
      'Gardu listrik terpasang, dilindungi dengan baik, dan menyediakan daya yang cukup untuk rumah sakit dalam keadaan darurat atau bencana'
    ),
    makeItem(
      47,
      'module3',
      '3.3.1',
      'Pemeliharaan darurat dan pemulihan pasokan listrik serta sumber alternatif',
      'A',
      0.8,
      'high',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.2 Telecommunication systems (5%)
    makeItem(
      48,
      'module3',
      '3.3.2',
      'Kondisi dan keselamatan antena',
      'A',
      0.4,
      'high',
      'Antena dan pengaku dalam kondisi buruk; tidak ada tindakan perlindungan',
      'Antena dan pengaku dalam kondisi sedang; sebagian tindakan memberikan perlindungan sebagian',
      'Antena dan pengaku dalam kondisi baik, diamankan dengan baik, dan tindakan perlindungan diterapkan',
      true,
      'JIKA TIDAK ADA ANTENA, KOSONGKAN KOTAK ISIAN.'
    ),
    makeItem(
      49,
      'module3',
      '3.3.2',
      'Kondisi dan keselamatan sistem tegangan rendah dan tegangan sangat rendah (Internet dan telepon)',
      'A',
      0.6,
      'average',
      'Sistem tegangan rendah dalam kondisi buruk; tidak ada tindakan perlindungan',
      'Sistem tegangan rendah dalam kondisi sedang; sebagian tindakan memberikan perlindungan sebagian',
      'Kondisi baik, diamankan dengan baik, dan tindakan perlindungan lain diterapkan'
    ),
    makeItem(
      50,
      'module3',
      '3.3.2',
      'Sistem komunikasi alternatif',
      'A',
      1.25,
      'high',
      'Sistem komunikasi alternatif tidak ada, dalam kondisi buruk, atau tidak berfungsi',
      'Sistem komunikasi alternatif di seluruh rumah sakit dalam kondisi sedang, tidak diuji setiap tahun',
      'Sistem komunikasi alternatif dalam kondisi baik dan diuji setidaknya setiap tahun'
    ),
    makeItem(
      51,
      'module3',
      '3.3.2',
      'Kondisi dan keselamatan peralatan dan kabel telekomunikasi',
      'A',
      0.25,
      'high',
      'Peralatan dan kabel telekomunikasi dalam kondisi buruk; tidak ada tindakan perlindungan',
      'Peralatan dan kabel dalam kondisi sedang; sebagian tindakan memberikan perlindungan sebagian',
      'Dalam kondisi baik, teramankan dengan baik dan terlindungi dari bahaya'
    ),
    makeItem(
      52,
      'module3',
      '3.3.2',
      'Pengaruh sistem telekomunikasi eksternal terhadap komunikasi rumah sakit',
      'A',
      0.25,
      'average',
      'Sistem telekomunikasi eksternal menyebabkan gangguan besar pada komunikasi rumah sakit',
      'Sistem telekomunikasi eksternal menyebabkan gangguan sedang pada komunikasi rumah sakit',
      'Komunikasi eksternal tidak menyebabkan gangguan pada komunikasi rumah sakit'
    ),
    makeItem(
      53,
      'module3',
      '3.3.2',
      'Keselamatan lokasi sistem telekomunikasi',
      'A',
      0.5,
      'high',
      'Lokasi sistem telekomunikasi dalam kondisi buruk, berisiko tinggi mengalami kegagalan; tidak ada tindakan perlindungan',
      'Lokasi dalam kondisi sedang; sebagian tindakan memberikan perlindungan sebagian',
      'Dalam kondisi baik, teramankan dengan baik dan tindakan perlindungan lain tersedia'
    ),
    makeItem(
      54,
      'module3',
      '3.3.2',
      'Kondisi dan keselamatan sistem komunikasi internal',
      'A',
      1.5,
      'high',
      'Sistem komunikasi internal tidak ada atau dalam kondisi buruk',
      'Sistem komunikasi internal dalam kondisi sedang, tidak ada sistem alternatif',
      'Sistem komunikasi internal dan sistem cadangan dalam kondisi kerja yang baik'
    ),
    makeItem(
      55,
      'module3',
      '3.3.2',
      'Pemeliharaan dan pemulihan darurat sistem komunikasi standar dan alternatif',
      'A',
      0.25,
      'average',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.3 Water supply system (10%)
    makeItem(
      56,
      'module3',
      '3.3.3',
      'Cadangan air untuk layanan dan fungsi rumah sakit',
      'A',
      3.5,
      'average',
      'Cukup untuk 24 jam atau kurang, atau tangki air tidak ada',
      'Cukup untuk lebih dari 24 jam tetapi kurang dari 72 jam',
      'Terjamin mencukupi setidaknya 72 jam'
    ),
    makeItem(
      57,
      'module3',
      '3.3.3',
      'Lokasi tangki penyimpanan air',
      'A',
      1.0,
      'high',
      'Lokasi tersebut rentan dengan risiko kegagalan yang tinggi (kerentanan struktural, arsitektural, dan/atau sistem)',
      'Lokasi tersebut terpapar risiko kegagalan sedang',
      'Lokasi tidak terpapar risiko yang dapat diidentifikasi secara visual',
      true,
      'JIKA RUMAH SAKIT TIDAK MEMILIKI TANGKI PENYIMPANAN AIR, KOSONGKAN KOTAK ISIAN.'
    ),
    makeItem(
      58,
      'module3',
      '3.3.3',
      'Keselamatan sistem distribusi air',
      'A',
      1.2,
      'average',
      'Kurang dari 60% dalam kondisi operasional yang baik',
      'Antara 60% dan 80% dalam kondisi baik',
      'Di atas 80% dalam kondisi baik'
    ),
    makeItem(
      59,
      'module3',
      '3.3.3',
      'Sumber pasokan air alternatif selain pasokan reguler',
      'A',
      3.0,
      'average',
      'Menyediakan kurang dari 30% kebutuhan harian dalam skenario darurat atau bencana',
      'Menyediakan 30–80% kebutuhan harian dalam skenario darurat atau bencana',
      'Menyediakan lebih dari 80% kebutuhan harian dalam skenario darurat atau bencana'
    ),
    makeItem(
      60,
      'module3',
      '3.3.3',
      'Sistem pemompaan tambahan',
      'A',
      0.8,
      'high',
      'Tidak ada pompa cadangan dan kapasitas operasional tidak memenuhi kebutuhan harian minimum',
      'Pompa tambahan dalam kondisi sedang tetapi tidak akan memenuhi kebutuhan air harian minimum',
      'Semua pompa tambahan dan sistem cadangan beroperasi dan dapat memenuhi kebutuhan air minimum'
    ),
    makeItem(
      61,
      'module3',
      '3.3.3',
      'Pemeliharaan dan pemulihan darurat pasokan air',
      'A',
      0.5,
      'high',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.4 Fire protection system (7.5%)
    makeItem(
      62,
      'module3',
      '3.3.4',
      'Kondisi dan keselamatan sistem proteksi kebakaran (pasif)',
      'A',
      2.25,
      'high',
      'Elemen rentan terhadap kerusakan, dan kerusakan akan menghambat fungsi',
      'Elemen rentan terhadap kerusakan tetapi kerusakan tidak akan menghambat fungsi',
      'Tidak ada atau hanya sedikit potensi kerusakan yang akan menghambat fungsi'
    ),
    makeItem(
      63,
      'module3',
      '3.3.4',
      'Sistem deteksi kebakaran/asap',
      'A',
      1.875,
      'high',
      'Belum ada sistem yang terpasang',
      'Sistem terpasang sebagian, atau jarang dirawat dan diuji',
      'Sistem terpasang, terawat dengan baik, dan sering diuji'
    ),
    makeItem(
      64,
      'module3',
      '3.3.4',
      'Sistem pemadaman kebakaran (otomatis dan manual)',
      'A',
      1.875,
      'high',
      'Belum ada sistem yang terpasang; inspeksi tidak dilakukan',
      'Sistem terpasang sebagian, atau tidak ada perawatan/pengujian; inspeksi belum lengkap atau tidak terkini',
      'Sistem terpasang sepenuhnya, dirawat secara berkala, dan sering diuji; inspeksi lengkap dan terkini'
    ),
    makeItem(
      65,
      'module3',
      '3.3.4',
      'Pasokan air untuk pemadaman kebakaran',
      'A',
      1.125,
      'high',
      'Sumber pasokan permanen untuk pemadaman kebakaran tidak ada',
      'Pasokan permanen tersedia dengan kapasitas terbatas dan tidak dilakukan perawatan/pengujian',
      'Pasokan air permanen dengan kapasitas besar tersedia, dirawat secara berkala, dan sering diuji'
    ),
    makeItem(
      66,
      'module3',
      '3.3.4',
      'Pemeliharaan dan pemulihan darurat sistem proteksi kebakaran',
      'A',
      0.375,
      'high',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.5 Waste management systems (2.5%)
    makeItem(
      67,
      'module3',
      '3.3.5',
      'Keselamatan sistem air limbah tidak berbahaya',
      'A',
      0.375,
      'high',
      'Sistem pembuangan air limbah tidak berbahaya tidak ada atau dalam kondisi buruk',
      'Sistem dalam kondisi sedang, sedikit atau tidak ada bukti kepatuhan dan pemeliharaan',
      'Sistem pembuangan air limbah dalam kondisi baik dengan kapasitas yang baik serta bukti kepatuhan dan pemeliharaan'
    ),
    makeItem(
      68,
      'module3',
      '3.3.5',
      'Keselamatan air limbah berbahaya dan limbah cair',
      'A',
      1,
      'high',
      'Sistem pembuangan air limbah berbahaya tidak ada atau dalam kondisi buruk',
      'Sistem dalam kondisi sedang tetapi sedikit atau tidak ada bukti kepatuhan dan pemeliharaan',
      'Sistem pembuangan memiliki kapasitas yang baik serta bukti kepatuhan dan pemeliharaan'
    ),
    makeItem(
      69,
      'module3',
      '3.3.5',
      'Keselamatan sistem limbah padat tidak berbahaya',
      'A',
      0.375,
      'high',
      'Sistem pembuangan limbah padat tidak ada atau dalam kondisi buruk',
      'Sistem dalam kondisi sedang, sedikit atau tidak ada bukti kepatuhan dan pemeliharaan',
      'Sistem pembuangan dalam kondisi baik dengan kapasitas yang baik serta bukti kepatuhan dan pemeliharaan'
    ),
    makeItem(
      70,
      'module3',
      '3.3.5',
      'Keselamatan sistem limbah padat berbahaya',
      'A',
      0.5,
      'high',
      'Sistem pembuangan limbah berbahaya tidak ada atau dalam kondisi buruk',
      'Sistem dalam kondisi sedang tetapi sedikit atau tidak ada bukti kepatuhan dan pemeliharaan',
      'Sistem pembuangan dalam kondisi baik dengan kapasitas yang baik serta bukti kepatuhan dan pemeliharaan'
    ),
    makeItem(
      71,
      'module3',
      '3.3.5',
      'Pemeliharaan dan pemulihan darurat semua jenis sistem pengelolaan limbah rumah sakit',
      'A',
      0.25,
      'average',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.6 Fuel storage systems (5%)
    makeItem(
      72,
      'module3',
      '3.3.6',
      'Cadangan Bahan Bakar',
      'A',
      1.5,
      'average',
      'Cukup untuk 24 jam atau kurang, atau tangki bahan bakar tidak ada',
      'Cukup untuk lebih dari 24 jam tetapi kurang dari 72 jam',
      'Terjamin mencukupi setidaknya 72 jam'
    ),
    makeItem(
      73,
      'module3',
      '3.3.6',
      'Kondisi dan keselamatan tangki dan/atau tabung bahan bakar di atas tanah',
      'A',
      1.5,
      'high',
      'Tangki dalam kondisi buruk; tidak ada angkur atau ruang pelindung tangki; tidak terletak dengan aman terhadap bahaya',
      'Tangki dalam kondisi sedang, angkur/penopang tidak memadai untuk bahaya besar; ruang pelindung tangki memiliki sebagian tindakan keselamatan',
      'Tangki dalam kondisi baik; angkur dan penopang dalam kondisi baik untuk bahaya besar; keselamatan dan keamanan memadai',
      true,
      'JIKA RUMAH SAKIT TIDAK MEMILIKI LAYANAN INI, KOSONGKAN ISIAN.'
    ),
    makeItem(
      74,
      'module3',
      '3.3.6',
      'Lokasi aman penyimpanan bahan bakar jauh dari gedung rumah sakit',
      'A',
      1,
      'average',
      'Penyimpanan bahan bakar tidak dapat diakses dan tidak terletak di lokasi yang aman',
      'Lokasi dalam kondisi sedang dan berada pada lokasi yang sedang terhadap bahaya; perlindungan sebagian',
      'Dalam kondisi baik dan lokasi yang baik, teramankan dengan baik dan tindakan perlindungan lain tersedia; dapat diakses',
      true,
      'JIKA TIDAK ADA TANGKI BAHAN BAKAR, KOSONGKAN KOTAK ISIAN.'
    ),
    makeItem(
      75,
      'module3',
      '3.3.6',
      'Kondisi dan keselamatan sistem distribusi bahan bakar (katup, selang, dan sambungan)',
      'A',
      0.75,
      'average',
      'Kurang dari 60% sistem dalam kondisi operasional yang aman',
      'Antara 60% dan 90% sistem dalam kondisi operasional yang baik dan memiliki katup penutup otomatis',
      'Lebih dari 90% sistem dalam kondisi operasional yang baik dan memiliki katup penutup otomatis',
      true,
      'JIKA TIDAK ADA TANGKI DISTRIBUSI BAHAN BAKAR, KOSONGKAN KOTAK.'
    ),
    makeItem(
      76,
      'module3',
      '3.3.6',
      'Pemeliharaan dan pemulihan darurat cadangan bahan bakar',
      'A',
      0.25,
      'average',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.7 Medical gases systems (5%)
    makeItem(
      77,
      'module3',
      '3.3.7',
      'Lokasi area penyimpanan gas medis',
      'A',
      1,
      'high',
      'Tidak ada lokasi yang disediakan untuk gas medis, atau lokasi berisiko tinggi mengalami kegagalan; tidak ada tindakan perlindungan; tidak dapat diakses',
      'Area yang disediakan dalam kondisi sedang dan lokasi sedang; sebagian tindakan memberikan perlindungan sebagian',
      'Dalam kondisi baik, teramankan dengan baik dan tindakan perlindungan lain tersedia; penyimpanan dapat diakses'
    ),
    makeItem(
      78,
      'module3',
      '3.3.7',
      'Keselamatan area penyimpanan tangki dan/atau tabung gas medis',
      'A',
      1,
      'high',
      'Tangki dan tabung dalam kondisi buruk; tidak teramankan; personel tidak terlatih untuk mengoperasikan peralatan',
      'Dalam kondisi sedang, perlindungan sebagian; angkur/penopang tidak memadai; personel terlatih',
      'Kondisi baik, terpasang aman dan terlindungi, angkur baik; dioperasikan oleh personel berkualifikasi'
    ),
    makeItem(
      79,
      'module3',
      '3.3.7',
      'Kondisi dan keselamatan sistem distribusi gas medis (misalnya katup, pipa, sambungan)',
      'A',
      1,
      'high',
      'Kurang dari 60% sistem dalam kondisi kerja yang baik',
      'Antara 60% dan 80% sistem dalam kondisi kerja yang baik',
      'Lebih dari 80% sistem dalam kondisi kerja yang baik'
    ),
    makeItem(
      80,
      'module3',
      '3.3.7',
      'Kondisi dan keselamatan tabung gas medis dan peralatan terkait di rumah sakit',
      'A',
      1,
      'high',
      'Tangki dan tabung di area rumah sakit dalam kondisi buruk, tidak ada tindakan perlindungan; tidak teramankan',
      'Dalam kondisi sedang; kualitas angkur dan penopang tidak memadai; perlindungan sebagian',
      'Dalam kondisi baik, teramankan dan terlindungi dengan baik; angkur berkualitas baik untuk bahaya besar'
    ),
    makeItem(
      81,
      'module3',
      '3.3.7',
      'Ketersediaan sumber alternatif gas medis',
      'A',
      0.75,
      'high',
      'Sumber alternatif tidak tersedia',
      'Sumber alternatif tersedia tetapi pengiriman pasokan memakan waktu lebih dari 15 hari',
      'Sumber alternatif yang memadai dapat tersedia dalam waktu singkat (kurang dari 15 hari)'
    ),
    makeItem(
      82,
      'module3',
      '3.3.7',
      'Pemeliharaan dan pemulihan darurat sistem gas medis',
      'A',
      0.25,
      'high',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.8 HVAC systems (5%)
    makeItem(
      83,
      'module3',
      '3.3.8',
      'Lokasi ruang peralatan HVAC yang memadai',
      'A',
      0.75,
      'high',
      'Ruang peralatan HVAC tidak dapat diakses dan tidak terletak di lokasi yang aman; tidak ada tindakan perlindungan',
      'Dapat diakses, terletak di lokasi aman; sebagian langkah memberikan proteksi sebagian dari bahaya',
      'Dapat diakses, berada di lokasi yang aman dan terlindungi dari bahaya'
    ),
    makeItem(
      84,
      'module3',
      '3.3.8',
      'Keselamatan ruang peralatan HVAC',
      'A',
      1,
      'high',
      'Peralatan HVAC tidak dapat diakses; tidak ada langkah pelindung untuk pengoperasian dan perawatan yang aman',
      'HVAC dapat diakses; sebagian langkah memberikan proteksi sebagian',
      'Peralatan HVAC dapat diakses, beragam tindakan perlindungan tersedia'
    ),
    makeItem(
      85,
      'module3',
      '3.3.8',
      'Keselamatan dan kondisi pengoperasian peralatan HVAC (misalnya boiler, saluran buang)',
      'A',
      1,
      'high',
      'Peralatan HVAC dalam kondisi buruk, tidak terpelihara',
      'Dalam kondisi cukup; proteksi sebagian, tidak ada perawatan berkala',
      'Dalam kondisi baik, teramankan dengan baik dan terlindungi dari bahaya; pemeliharaan dan pengujian kontrol/alarm secara berkala dilakukan'
    ),
    makeItem(
      86,
      'module3',
      '3.3.8',
      'Penopang saluran udara yang memadai dan peninjauan fleksibilitas saluran udara dan perpipaan yang melintasi sambungan dilatasi',
      'A',
      0.5,
      'average',
      'Penopang kurang memadai dan sambungan bersifat kaku',
      'Penopang dalam kondisi sedang atau sambungan fleksibel',
      'Penopang dalam kondisi baik dan sambungan fleksibel'
    ),
    makeItem(
      87,
      'module3',
      '3.3.8',
      'Kondisi dan keselamatan pipa, sambungan, dan katup',
      'A',
      0.5,
      'average',
      'Kurang dari 60% pipa dalam kondisi baik; tindakan perlindungan terbatas',
      'Antara 60% dan 80% dalam kondisi baik; perlindungan sebagian terhadap bahaya',
      'Di atas 80% dalam kondisi baik serta teramankan dan terlindungi dengan baik terhadap bahaya'
    ),
    makeItem(
      88,
      'module3',
      '3.3.8',
      'Kondisi dan keselamatan peralatan pendingin udara',
      'A',
      0.5,
      'high',
      'Unit pendingin udara dalam kondisi buruk, tidak teramankan',
      'Dalam kondisi cukup; proteksi sebagian (mis. angkur dan pengaku tidak memadai)',
      'Dalam kondisi baik, teramankan dengan baik dan terlindungi dari bahaya (angkur berkualitas baik)'
    ),
    makeItem(
      89,
      'module3',
      '3.3.8',
      'Pengoperasian sistem pendingin udara (termasuk area tekanan negatif)',
      'A',
      0.5,
      'high',
      'Sistem pendingin udara tidak memiliki kemampuan untuk membentuk zona rumah sakit',
      'Dapat membentuk zona, tetapi tidak mampu memisahkan sirkulasi udara antara area berisiko tinggi dan area lainnya',
      'Dapat mengisolasi udara dari area berisiko tinggi; ruangan bertekanan negatif tersedia'
    ),
    makeItem(
      90,
      'module3',
      '3.3.8',
      'Pemeliharaan dan pemulihan darurat sistem HVAC',
      'A',
      0.25,
      'high',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.4.1 Office and storeroom furnishings and equipment (1.7%)
    makeItem(
      91,
      'module3',
      '3.4.1',
      'Keselamatan rak penyimpanan dan isi rak',
      'A',
      0.85,
      'high',
      'Rak penyimpanan tidak terletak dengan aman (atau tidak terpasang pada dinding pada > 20% kasus di daerah seismik/angin)',
      'Rak penyimpanan terletak dengan aman dan isinya teramankan pada 20–80% kasus',
      'Lebih dari 80% rak penyimpanan dan isinya terletak dengan aman, terpasang pada dinding, dan teramankan'
    ),
    makeItem(
      92,
      'module3',
      '3.4.1',
      'Keselamatan komputer dan printer',
      'A',
      0.85,
      'high',
      'Tidak ada tindakan untuk melindungi komputer dari bahaya',
      'Komputer berada di lokasi yang aman, sebagian tindakan memberikan perlindungan sebagian dari bahaya',
      'Komputer berada di lokasi yang aman, teramankan dengan baik dan tindakan perlindungan yang baik tersedia'
    ),

    // 3.4.2 Medical and laboratory equipment and supplies (15.3%)
    makeItem(
      93,
      'module3',
      '3.4.2',
      'Keselamatan peralatan medis di kamar operasi dan ruang pemulihan',
      'A',
      0.765,
      'high',
      'Kamar operasi berada di lokasi yang tidak aman, peralatan kurang/dalam kondisi buruk atau tidak ada tindakan perlindungan',
      'Kamar operasi berada di lokasi yang aman, peralatan dalam kondisi sedang, perlindungan sebagian',
      'Kamar operasi berada di lokasi yang aman, peralatan dalam kondisi baik, teramankan dan terlindungi dengan baik'
    ),
    makeItem(
      94,
      'module3',
      '3.4.2',
      'Kondisi dan keselamatan peralatan radiologi dan pencitraan',
      'A',
      0.765,
      'high',
      'Peralatan radiologi/pencitraan tidak berada di lokasi yang aman, kurang/dalam kondisi buruk atau tidak ada tindakan perlindungan',
      'Berada di lokasi aman, kondisi cukup, proteksi sebagian',
      'Berada di lokasi aman, kondisi baik, terpasang aman, dan proteksi baik'
    ),
    makeItem(
      95,
      'module3',
      '3.4.2',
      'Kondisi dan keselamatan peralatan dan perlengkapan laboratorium',
      'A',
      0.765,
      'high',
      'Langkah keamanan hayati (biosafety) buruk, peralatan laboratorium kurang/kondisi buruk, atau tidak ada langkah perlindungan',
      'Tindakan keamanan hayati tersedia, peralatan dalam kondisi sedang, perlindungan sebagian',
      'Tindakan keamanan hayati tersedia, peralatan dalam kondisi baik, teramankan dengan baik dan perlindungan yang baik'
    ),
    makeItem(
      96,
      'module3',
      '3.4.2',
      'Kondisi dan keselamatan peralatan medis di unit layanan gawat darurat',
      'A',
      0.765,
      'high',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      97,
      'module3',
      '3.4.2',
      'Kondisi dan keselamatan peralatan medis di unit perawatan intensif atau unit perawatan antara',
      'A',
      0.765,
      'high',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      98,
      'module3',
      '3.4.2',
      'Kondisi dan keselamatan peralatan dan perabot di farmasi',
      'A',
      0.765,
      'average',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      99,
      'module3',
      '3.4.2',
      'Kondisi dan keselamatan peralatan dan perlengkapan di layanan sterilisasi',
      'A',
      0.765,
      'high',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      100,
      'module3',
      '3.4.2',
      'Kondisi dan keselamatan peralatan medis untuk kegawatdaruratan obstetri dan perawatan neonatal',
      'A',
      0.306,
      'high',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      101,
      'module3',
      '3.4.2',
      'Kondisi dan keselamatan peralatan medis dan perbekalan perawatan darurat luka bakar',
      'A',
      0.306,
      'average',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      102,
      'module3',
      '3.4.2',
      'Kondisi dan keselamatan peralatan medis untuk kedokteran nuklir dan radioterapi',
      'A',
      0.306,
      'blank',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH,
      true,
      'JIKA RUMAH SAKIT TIDAK MEMILIKI LAYANAN INI, KOSONGKAN ISIAN.'
    ),
    makeItem(
      103,
      'module3',
      '3.4.2',
      'Kondisi dan keselamatan peralatan medis di layanan lain',
      'A',
      0.306,
      'high',
      'Lebih dari 30% peralatan berisiko mengalami kerusakan material atau kegagalan fungsi',
      'Antara 10% dan 30% peralatan berisiko mengalami kehilangan',
      'Kurang dari 10% peralatan berisiko mengalami kehilangan'
    ),
    makeItem(
      104,
      'module3',
      '3.4.2',
      'Obat dan perlengkapan',
      'A',
      1.836,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      105,
      'module3',
      '3.4.2',
      'Instrumen steril dan bahan lainnya',
      'A',
      1.836,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      106,
      'module3',
      '3.4.2',
      'Peralatan medis yang digunakan khusus dalam keadaan darurat dan bencana',
      'A',
      1.53,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      107,
      'module3',
      '3.4.2',
      'Pasokan gas medis',
      'A',
      1.836,
      'average',
      'Pasokan kurang dari 10 hari',
      'Pasokan untuk 10–15 hari',
      'Pasokan untuk setidaknya 15 hari'
    ),
    makeItem(
      108,
      'module3',
      '3.4.2',
      'Ventilator Volume Mekanis',
      'A',
      0.306,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      109,
      'module3',
      '3.4.2',
      'Peralatan elektromedis',
      'A',
      0.306,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      110,
      'module3',
      '3.4.2',
      'Peralatan penopang hidup',
      'A',
      0.765,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      111,
      'module3',
      '3.4.2',
      'Perlengkapan, peralatan, atau troli darurat untuk henti jantung paru',
      'A',
      0.306,
      'high',
      'Tidak tersedia',
      'Troli resusitasi dalam kondisi baik, tetapi persediaannya mencukupi kurang dari 72 jam pada kapasitas maksimum rumah sakit',
      'Troli resusitasi terjamin dalam kondisi baik dengan perbekalan yang memadai untuk sekurang-kurangnya 72 jam pada kapasitas maksimum rumah sakit'
    ),

    // =========================================================================
    // MODULE 4: EMERGENCY AND DISASTER MANAGEMENT (Items 112–151)
    // =========================================================================
    // 4.1 Coordination of emergency and disaster management activities (15%)
    makeItem(
      112,
      'module4',
      '4.1',
      'Komite Darurat/Bencana Rumah Sakit',
      'A',
      3,
      'high',
      'Komite tidak ada, atau hanya 1–3 departemen atau disiplin yang terwakili',
      'Komite telah dibentuk dengan 4–5 departemen yang terwakili, tetapi belum menjalankan fungsinya secara efektif',
      'Komite telah dibentuk dengan 6 departemen atau lebih yang terwakili dan menjalankan fungsinya secara efektif'
    ),
    makeItem(
      113,
      'module4',
      '4.1',
      'Tanggung jawab dan pelatihan anggota komite',
      'A',
      1.05,
      'high',
      'Komite tidak ada atau anggota belum terlatih dan tanggung jawab belum ditetapkan',
      'Anggota telah menerima pelatihan dan telah ditetapkan secara resmi',
      'Semua anggota terlatih dan aktif menjalankan peran serta tanggung jawabnya'
    ),
    makeItem(
      114,
      'module4',
      '4.1',
      'Koordinator manajemen darurat dan bencana yang ditunjuk',
      'A',
      1.2,
      'high',
      'Tidak ada staf yang ditugasi tanggung jawab sebagai koordinator manajemen darurat/bencana',
      'Tugas koordinasi ditugaskan kepada seorang staf, tetapi bukan merupakan tugas utamanya',
      'Staf ditugaskan memegang tanggung jawab koordinasi sebagai tugas utama dan menjalankan peran tersebut'
    ),
    makeItem(
      115,
      'module4',
      '4.1',
      'Program kesiapsiagaan untuk memperkuat tanggap darurat, bencana, dan pemulihan',
      'A',
      3.75,
      'high',
      'Program tidak ada atau tidak ada kegiatan kesiapsiagaan yang dilaksanakan',
      'Program ada dan sebagian kegiatan dilaksanakan',
      'Program dilaksanakan sepenuhnya di bawah kepemimpinan Komite Tanggap Darurat dan Bencana Rumah Sakit'
    ),
    makeItem(
      116,
      'module4',
      '4.1',
      'Sistem manajemen insiden rumah sakit',
      'A',
      1.2,
      'high',
      'Tidak ada pengaturan manajemen insiden rumah sakit',
      'Staf ditugaskan pada posisi-posisi kunci tanpa prosedur tertulis untuk mengoperasionalkan fungsinya',
      'Prosedur ada dan beroperasi sepenuhnya dengan personel yang terlatih dengan baik'
    ),
    makeItem(
      117,
      'module4',
      '4.1',
      'Pusat Operasi Darurat (EOC)',
      'A',
      1.8,
      'average',
      'Pusat Operasi Darurat (EOC) belum ditetapkan atau berada di lokasi yang tidak aman',
      'Pusat Operasi Darurat (EOC) yang ditetapkan berada di lokasi yang aman dan mudah diakses, tetapi kapasitas operasional segeranya terbatas',
      'Pusat Operasi Darurat (EOC) berada di lokasi yang aman dan mudah diakses dengan kapasitas operasional segera'
    ),
    makeItem(
      118,
      'module4',
      '4.1',
      'Mekanisme koordinasi dan pengaturan kerja sama dengan lembaga manajemen darurat/bencana setempat',
      'A',
      1.5,
      'low',
      'Tidak ada pengaturan yang tersedia',
      'Pengaturan ada, tetapi tidak sepenuhnya operasional',
      'Pengaturan ada dan sepenuhnya operasional'
    ),
    makeItem(
      119,
      'module4',
      '4.1',
      'Mekanisme koordinasi dan pengaturan kerja sama dengan jejaring layanan kesehatan',
      'A',
      1.5,
      'average',
      'Tidak ada pengaturan yang tersedia',
      'Pengaturan ada, tetapi tidak sepenuhnya operasional',
      'Pengaturan ada dan sepenuhnya operasional'
    ),

    // 4.2 Hospital emergency and disaster response planning (18%)
    makeItem(
      120,
      'module4',
      '4.2',
      'Rencana tanggap darurat atau bencana rumah sakit',
      'A',
      6.3,
      'average',
      'Rencana tidak terdokumentasi',
      'Rencana terdokumentasi sudah lengkap, tetapi tidak mudah diakses atau belum diperbarui dalam 12 bulan terakhir',
      'Rencana lengkap, mudah diakses, ditinjau/diperbarui setidaknya setiap tahun, dan sumber daya tersedia'
    ),
    makeItem(
      121,
      'module4',
      '4.2',
      'Subrencana per jenis bahaya',
      'A',
      5.4,
      'average',
      'Subrencana tanggap per jenis bahaya tidak terdokumentasi',
      'Rencana terdokumentasi sudah lengkap, tetapi tidak mudah diakses atau belum diperbarui dalam 12 bulan terakhir',
      'Rencana terdokumentasi lengkap, ditinjau/diperbarui setidaknya setiap tahun, dan sumber daya tersedia'
    ),
    makeItem(
      122,
      'module4',
      '4.2',
      'Prosedur aktivasi dan deaktivasi rencana',
      'A',
      1.26,
      'average',
      'Prosedur tidak ada atau hanya ada sebagai dokumen',
      'Prosedur ada, personel terlatih, tidak diperbarui atau diuji setiap tahun',
      'Prosedur terkini ada, personel terlatih, dan prosedur diuji setidaknya setiap tahun'
    ),
    makeItem(
      123,
      'module4',
      '4.2',
      'Latihan, evaluasi, dan tindakan korektif rencana tanggap darurat dan bencana rumah sakit',
      'A',
      3.6,
      'average',
      'Rencana tanggap dan subrencana belum diuji',
      'Rencana tanggap atau subrencana diuji, tetapi tidak diuji setidaknya setiap tahun',
      'Rencana tanggap atau subrencana diuji setidaknya setiap tahun dan diperbarui berdasarkan hasil latihan'
    ),
    makeItem(
      124,
      'module4',
      '4.2',
      'Rencana pemulihan rumah sakit',
      'A',
      1.44,
      'average',
      'Rencana pemulihan tidak terdokumentasi',
      'Rencana terdokumentasi sudah lengkap, tetapi tidak mudah diakses atau belum diperbarui dalam 12 bulan terakhir',
      'Rencana terdokumentasi lengkap, mudah diakses, dan ditinjau/diperbarui setidaknya setiap tahun'
    ),

    // 4.3 Communication and information management (7%)
    makeItem(
      125,
      'module4',
      '4.3',
      'Komunikasi darurat internal dan eksternal',
      'A',
      2.8,
      'average',
      'Sistem komunikasi terpusat berfungsi secara tidak konsisten; operator belum terlatih',
      'Sistem berfungsi sebagaimana mestinya, operator telah menerima pelatihan sebagian, tetapi belum diuji setiap tahun',
      'Sistem berfungsi sepenuhnya, operator terlatih sepenuhnya, dan pengujian dilakukan sekurang-kurangnya setiap tahun'
    ),
    makeItem(
      126,
      'module4',
      '4.3',
      'Direktori Pemangku Kepentingan Eksternal',
      'A',
      1.75,
      'average',
      'Direktori pemangku kepentingan eksternal tidak tersedia',
      'Direktori ada, tetapi tidak terkini (lebih dari 3 bulan sejak pembaruan terakhir)',
      'Direktori tersedia, terkini, dan dipegang oleh staf kunci tanggap darurat'
    ),
    makeItem(
      127,
      'module4',
      '4.3',
      'Prosedur komunikasi dengan masyarakat dan media',
      'A',
      1.4,
      'average',
      'Prosedur tidak ada, tidak ada juru bicara yang ditunjuk',
      'Prosedur ada dan juru bicara yang ditunjuk telah terlatih',
      'Prosedur ada, juru bicara terlatih, dan prosedur diuji setidaknya setiap tahun'
    ),
    makeItem(
      128,
      'module4',
      '4.3',
      'Pengelolaan informasi pasien',
      'A',
      1.05,
      'average',
      'Prosedur untuk situasi darurat tidak ada',
      'Prosedur ada dan personel terlatih, sumber daya tidak tersedia',
      'Prosedur tersedia, personel terlatih, dan sumber daya tersedia untuk pelaksanaan'
    ),

    // 4.4 Human resources (20%)
    makeItem(
      129,
      'module4',
      '4.4',
      'Daftar kontak staf',
      'A',
      3,
      'average',
      'Daftar kontak tidak ada',
      'Daftar ada, tidak terkini (lebih dari 3 bulan sejak pembaruan terakhir)',
      'Daftar tersedia dan terkini'
    ),
    makeItem(
      130,
      'module4',
      '4.4',
      'Ketersediaan staf',
      'A',
      8,
      'average',
      'Kurang dari 50% staf tersedia untuk menjalankan setiap departemen secara memadai',
      '50–80% staf tersedia',
      '80–100% staf tersedia'
    ),
    makeItem(
      131,
      'module4',
      '4.4',
      'Mobilisasi dan perekrutan personel selama keadaan darurat atau bencana',
      'A',
      3,
      'average',
      'Prosedur tidak tersedia atau hanya tersedia dalam dokumen',
      'Prosedur ada dan personel terlatih, sumber daya manusia untuk keadaan darurat tidak tersedia',
      'Prosedur ada, personel terlatih, dan sumber daya manusia tersedia untuk memenuhi kebutuhan yang diantisipasi'
    ),
    makeItem(
      132,
      'module4',
      '4.4',
      'Tugas ditugaskan kepada personel untuk tanggap darurat/bencana dan pemulihan',
      'A',
      5,
      'average',
      'Penugasan darurat tidak ada atau tidak terdokumentasi',
      'Tugas teridentifikasi, sebagian (tidak semua) personel menerima penugasan tertulis atau pelatihan',
      'Tugas tertulis ditugaskan, dan pelatihan atau latihan dilakukan untuk semua personel setidaknya setiap tahun'
    ),
    makeItem(
      133,
      'module4',
      '4.4',
      'Kesejahteraan personel rumah sakit selama keadaan darurat atau bencana',
      'A',
      1,
      'average',
      'Ruang yang ditunjuk dan langkah-langkah tidak ada',
      'Ruang telah ditunjuk, langkah-langkah mencukupi kurang dari 72 jam',
      'Langkah-langkah terjamin untuk setidaknya 72 jam'
    ),

    // 4.5 Logistics and finance (8%)
    makeItem(
      134,
      'module4',
      '4.5',
      'Perjanjian dengan pemasok dan vendor setempat untuk keadaan darurat dan bencana',
      'A',
      2,
      'average',
      'Tidak ada pengaturan yang tersedia',
      'Pengaturan ada, tidak sepenuhnya operasional',
      'Pengaturan ada dan sepenuhnya operasional'
    ),
    makeItem(
      135,
      'module4',
      '4.5',
      'Transportasi selama keadaan darurat',
      'A',
      2,
      'average',
      'Ambulans dan kendaraan/moda transportasi lain tidak tersedia',
      'Sebagian kendaraan tersedia, tetapi jumlahnya tidak mencukupi untuk keadaan darurat atau bencana besar',
      'Kendaraan yang sesuai tersedia dalam jumlah yang mencukupi selama keadaan darurat/bencana'
    ),
    makeItem(
      136,
      'module4',
      '4.5',
      'Makanan dan air minum selama keadaan darurat',
      'A',
      1.6,
      'average',
      'Prosedur makanan dan air minum untuk keadaan darurat tidak ada',
      'Prosedur ada, makanan dan air minum terjamin kurang dari 72 jam',
      'Makanan dan air minum untuk keadaan darurat terjamin setidaknya 72 jam'
    ),
    makeItem(
      137,
      'module4',
      '4.5',
      'Sumber daya keuangan untuk keadaan darurat dan bencana',
      'A',
      2.4,
      'average',
      'Anggaran darurat atau mekanisme untuk mengakses dana darurat belum tersedia',
      'Dana dianggarkan dan mekanisme tersedia untuk mencukupi kurang dari 72 jam',
      'Dana yang cukup terjamin untuk 72 jam atau lebih'
    ),

    // 4.6 Patient care and support services (25%)
    makeItem(
      138,
      'module4',
      '4.6',
      'Keberlangsungan layanan gawat darurat dan perawatan kritis',
      'A',
      5,
      'average',
      'Prosedur tidak ada atau hanya ada sebagai dokumen',
      'Prosedur ada, personel terlatih, tetapi tidak tersedia setiap saat',
      'Prosedur ada, personel terlatih, dan sumber daya tersedia pada kapasitas maksimum rumah sakit setiap saat'
    ),
    makeItem(
      139,
      'module4',
      '4.6',
      'Keberlangsungan layanan penunjang klinis esensial',
      'A',
      3.75,
      'high',
      'Prosedur tidak ada atau hanya ada sebagai dokumen',
      'Prosedur ada dan personel terlatih, tetapi tidak tersedia setiap saat',
      'Prosedur ada, personel terlatih, dan sumber daya tersedia pada kapasitas maksimum rumah sakit setiap saat'
    ),
    makeItem(
      140,
      'module4',
      '4.6',
      'Perluasan ruang yang dapat digunakan untuk insiden korban massal',
      'A',
      2.5,
      'high',
      'Ruang untuk perluasan belum teridentifikasi',
      'Ruang teridentifikasi; peralatan, perlengkapan, prosedur, dan staf terlatih tersedia, pengujian belum dilakukan',
      'Prosedur ada dan telah diuji, personel terlatih, peralatan/perlengkapan tersedia untuk melaksanakan perluasan'
    ),
    makeItem(
      141,
      'module4',
      '4.6',
      'Triase untuk keadaan darurat besar dan bencana',
      'A',
      3,
      'high',
      'Lokasi triase yang ditunjuk atau prosedur tidak ada',
      'Lokasi dan prosedur triase ada serta personel terlatih, belum diuji untuk keadaan darurat/bencana',
      'Lokasi dan prosedur tersedia dan telah diuji, personel terlatih, serta sumber daya tersedia untuk kapasitas maksimum'
    ),
    makeItem(
      142,
      'module4',
      '4.6',
      'Label triase dan perlengkapan logistik lain untuk insiden korban massal',
      'A',
      0.75,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      143,
      'module4',
      '4.6',
      'Sistem rujukan, pemindahan, dan penerimaan pasien',
      'A',
      2.5,
      'high',
      'Prosedur tidak ada atau hanya ada sebagai dokumen',
      'Prosedur ada dan personel terlatih, belum diuji untuk situasi darurat/bencana',
      'Prosedur ada dan telah diuji, personel terlatih, sumber daya tersedia pada kapasitas maksimum'
    ),
    makeItem(
      144,
      'module4',
      '4.6',
      'Prosedur surveilans, pencegahan, dan pengendalian infeksi',
      'A',
      3.75,
      'high',
      'Kebijakan dan prosedur tidak ada; kewaspadaan standar tidak diterapkan secara rutin',
      'Kebijakan ada, kewaspadaan standar diterapkan, personel terlatih, sumber daya darurat tidak tersedia',
      'Kebijakan tersedia, tindakan pencegahan dan pengendalian infeksi (PPI) diterapkan, personel terlatih, dan sumber daya tersedia pada kapasitas maksimum'
    ),
    makeItem(
      145,
      'module4',
      '4.6',
      'Layanan Psikososial',
      'A',
      2.5,
      'average',
      'Prosedur tidak ada atau hanya ada sebagai dokumen',
      'Prosedur ada dan personel terlatih, sumber daya yang dibutuhkan untuk keadaan darurat tidak tersedia',
      'Prosedur ada, personel terlatih, sumber daya tersedia untuk kapasitas maksimum rumah sakit'
    ),
    makeItem(
      146,
      'module4',
      '4.6',
      'Prosedur pascakematian pada insiden korban meninggal massal',
      'A',
      1.25,
      'average',
      'Prosedur insiden kematian massal tidak ada atau hanya ada sebagai dokumen',
      'Prosedur ada dan personel terlatih, sumber daya yang dibutuhkan tidak tersedia',
      'Prosedur ada, personel terlatih, sumber daya tersedia untuk kapasitas maksimum rumah sakit'
    ),

    // 4.7 Evacuation, decontamination and security (7%)
    makeItem(
      147,
      'module4',
      '4.7',
      'Rencana Evakuasi',
      'A',
      3.5,
      'high',
      'Rencana tidak ada atau hanya ada sebagai dokumen',
      'Rencana ada dan personel terlatih, pengujian tidak dilakukan secara berkala',
      'Rencana ada, personel terlatih, dan latihan evakuasi dilakukan setidaknya setiap tahun'
    ),
    makeItem(
      148,
      'module4',
      '4.7',
      'Dekontaminasi untuk bahaya kimia/biologi',
      'BC',
      1.05,
      'high',
      'Tidak ada APD yang tersedia untuk penggunaan segera, atau area dekontaminasi tidak ada',
      'APD tersedia, area dekontaminasi telah disiapkan, pelatihan dan latihan staf tidak dilakukan setiap tahun',
      'APD tersedia untuk penggunaan segera, area dekontaminasi telah disiapkan, personel terlatih dan diuji setiap tahun'
    ),
    makeItem(
      149,
      'module4',
      '4.7',
      'Alat pelindung diri dan isolasi untuk penyakit menular dan epidemi',
      'B',
      0.35,
      'high',
      'Tidak ada APD yang tersedia untuk penggunaan segera, atau area isolasi tidak ada',
      'Pasokan < 72 jam pada kapasitas maksimum, area isolasi telah ditetapkan, pelatihan/pengujian tidak dilakukan setiap tahun',
      'Pasokan terjamin >= 72 jam dengan pasokan ulang alternatif, area isolasi telah ditetapkan, pelatihan/pengujian dilakukan setiap tahun'
    ),
    makeItem(
      150,
      'module4',
      '4.7',
      'Prosedur keamanan darurat',
      'A',
      1.75,
      'high',
      'Prosedur keamanan darurat tidak ada atau hanya ada sebagai dokumen',
      'Prosedur terdokumentasi ada dan personel terlatih, pengujian tidak dilakukan setiap tahun',
      'Personel terlatih dan pengujian prosedur terdokumentasi dilakukan sekurang-kurangnya setiap tahun'
    ),
    makeItem(
      151,
      'module4',
      '4.7',
      'Keamanan jaringan sistem komputer',
      'A',
      0.35,
      'high',
      'Rumah sakit belum memiliki rencana dan prosedur sistem keamanan komputer',
      'Rumah sakit memiliki rencana keamanan siber dasar, tetapi tidak dipantau dan diperbarui secara berkala',
      'Rumah sakit memiliki rencana keamanan siber dan rencana tersebut diperbarui secara berkala'
    ),
  ];
}

export function createOfficialHsi2026Workbook(year = 2026): HsiYearWorkbook {
  return {
    year,
    updatedAt: `${year}-01-20`,
    horizontalWeights: { ...DEFAULT_HORIZONTAL_WEIGHTS },
    verticalWeights: { ...MODEL_1_VERTICAL_WEIGHTS },
    items: createOfficialHsi2026Items(),
    signatories: OFFICIAL_HSI_2026_SIGNATORIES.map((s) => ({ ...s })),
  };
}

// ============================================================================
// WHO/PAHO HSI COMPUTATION ENGINE (STEP 3 TO STEP 12)
// ============================================================================

export function classifyHsiCategory(safetyIndex: number): HsiCategoryGrade {
  if (safetyIndex >= 0.66) return 'A';
  if (safetyIndex <= 0.35) return 'C';
  return 'B';
}

export interface HsiSubSectionStats {
  id: string;
  moduleId: HsiModuleId;
  parentId?: string;
  isParentSubtotal?: boolean;
  title: string;
  targetWeight: number;
  countLow: number;
  countAverage: number;
  countHigh: number;
  countBlank: number;
  weightedLow: number;
  weightedAverage: number;
  weightedHigh: number;
  weightedTotal: number;
}

export interface HsiModuleStats {
  moduleId: HsiModuleId;
  totalItems: number;
  countLow: number;
  countAverage: number;
  countHigh: number;
  countBlank: number;
  invalidBlankCount: number;
  weightedLow: number;
  weightedAverage: number;
  weightedHigh: number;
  weightedTotal: number;
  crudeIndex: number;
  safetyIndex: number;
  vulnerabilityIndex: number;
  category: HsiCategoryGrade;
  verticalWeight: number;
}

export interface HsiOverallSummary {
  byModule: Record<HsiModuleId, HsiModuleStats>;
  subSectionRows: HsiSubSectionStats[]; // Includes 3.3 and 3.4 subtotal rows in official order
  leafSubSections: HsiSubSectionStats[]; // Leaf only (no double counting)
  totalItems: number;
  totalLow: number;
  totalAverage: number;
  totalHigh: number;
  totalBlank: number;
  totalInvalidBlanks: number;
  horizontalRange: number;
  verticalWeightTotal: number;
  overallSafetyIndex: number;
  overallVulnerabilityIndex: number;
  overallCategory: HsiCategoryGrade;
  weakestModule: HsiModuleStats;
}

export function computeHsiSummary(workbook: HsiYearWorkbook): HsiOverallSummary {
  const hw = workbook.horizontalWeights;
  const vw = workbook.verticalWeights;
  const range = Math.max(0.01, hw.high - hw.low);

  // 1. Compute leaf sub-sections with exact WHO/PAHO proportional blank redistribution
  const leafMap = new Map<string, HsiSubSectionStats>();

  for (const sub of HSI_SUBSECTIONS) {
    const items = workbook.items.filter((it) => it.subSectionId === sub.id);
    let countLow = 0;
    let countAverage = 0;
    let countHigh = 0;
    let countBlank = 0;

    let rawLow = 0;
    let rawAvg = 0;
    let rawHigh = 0;
    let activeWeightSum = 0;

    for (const it of items) {
      if (it.rating === 'blank') {
        countBlank += 1;
        continue;
      }
      activeWeightSum += it.weight;
      if (it.rating === 'low') {
        countLow += 1;
        rawLow += it.weight;
      } else if (it.rating === 'average') {
        countAverage += 1;
        rawAvg += it.weight;
      } else {
        countHigh += 1;
        rawHigh += it.weight;
      }
    }

    // Proportional redistribution to sub.targetWeight when any item is blank (e.g., item 102 in 3.4.2)
    const scale = activeWeightSum > 0 ? sub.targetWeight / activeWeightSum : 0;
    const weightedLow = rawLow * scale;
    const weightedAverage = rawAvg * scale;
    const weightedHigh = rawHigh * scale;
    const weightedTotal = weightedLow + weightedAverage + weightedHigh;

    leafMap.set(sub.id, {
      id: sub.id,
      moduleId: sub.moduleId,
      parentId: sub.parentId,
      title: sub.title,
      targetWeight: sub.targetWeight,
      countLow,
      countAverage,
      countHigh,
      countBlank,
      weightedLow,
      weightedAverage,
      weightedHigh,
      weightedTotal,
    });
  }

  // 2. Build ordered sub-section list with 3.3 and 3.4 parent subtotal rows inserted right before their children
  const buildParentSubtotal = (parentKey: '3.3' | '3.4'): HsiSubSectionStats => {
    const meta = HSI_PARENT_GROUPS[parentKey];
    const children = HSI_SUBSECTIONS.filter((s) => s.parentId === parentKey).map(
      (s) => leafMap.get(s.id)!
    );
    return {
      id: meta.id,
      moduleId: meta.moduleId,
      isParentSubtotal: true,
      title: meta.title,
      targetWeight: meta.targetWeight,
      countLow: children.reduce((acc, c) => acc + c.countLow, 0),
      countAverage: children.reduce((acc, c) => acc + c.countAverage, 0),
      countHigh: children.reduce((acc, c) => acc + c.countHigh, 0),
      countBlank: children.reduce((acc, c) => acc + c.countBlank, 0),
      weightedLow: children.reduce((acc, c) => acc + c.weightedLow, 0),
      weightedAverage: children.reduce((acc, c) => acc + c.weightedAverage, 0),
      weightedHigh: children.reduce((acc, c) => acc + c.weightedHigh, 0),
      weightedTotal: children.reduce((acc, c) => acc + c.weightedTotal, 0),
    };
  };

  const subSectionRows: HsiSubSectionStats[] = [];
  const leafSubSections: HsiSubSectionStats[] = [];
  let inserted33 = false;
  let inserted34 = false;

  for (const sub of HSI_SUBSECTIONS) {
    if (sub.parentId === '3.3' && !inserted33) {
      subSectionRows.push(buildParentSubtotal('3.3'));
      inserted33 = true;
    }
    if (sub.parentId === '3.4' && !inserted34) {
      subSectionRows.push(buildParentSubtotal('3.4'));
      inserted34 = true;
    }
    const stat = leafMap.get(sub.id)!;
    subSectionRows.push(stat);
    leafSubSections.push(stat);
  }

  // 3. Aggregate per module (Step 4–9)
  const byModule = {} as Record<HsiModuleId, HsiModuleStats>;
  let totalItems = 0;
  let totalLow = 0;
  let totalAverage = 0;
  let totalHigh = 0;
  let totalBlank = 0;
  let totalInvalidBlanks = 0;

  for (const modId of HSI_MODULE_ORDER) {
    const modItems = workbook.items.filter((it) => it.moduleId === modId);
    const modLeafs = leafSubSections.filter((s) => s.moduleId === modId);

    const countLow = modLeafs.reduce((acc, s) => acc + s.countLow, 0);
    const countAverage = modLeafs.reduce((acc, s) => acc + s.countAverage, 0);
    const countHigh = modLeafs.reduce((acc, s) => acc + s.countHigh, 0);
    const countBlank = modLeafs.reduce((acc, s) => acc + s.countBlank, 0);
    const invalidBlankCount = modItems.filter(
      (it) => it.rating === 'blank' && !it.allowBlank
    ).length;

    const rawWLow = modLeafs.reduce((acc, s) => acc + s.weightedLow, 0);
    const rawWAvg = modLeafs.reduce((acc, s) => acc + s.weightedAverage, 0);
    const rawWHigh = modLeafs.reduce((acc, s) => acc + s.weightedHigh, 0);
    const rawWTotal = rawWLow + rawWAvg + rawWHigh;

    // Normalize to 100% if an entire sub-section were blank
    const normFactor = rawWTotal > 0 ? 100 / rawWTotal : 0;
    const weightedLow = rawWLow * normFactor;
    const weightedAverage = rawWAvg * normFactor;
    const weightedHigh = rawWHigh * normFactor;
    const weightedTotal = weightedLow + weightedAverage + weightedHigh;

    const crudeIndex =
      (weightedLow * hw.low + weightedAverage * hw.average + weightedHigh * hw.high) /
      100;
    const safetyIndex = Math.max(0, Math.min(1, (crudeIndex - hw.low) / range));
    const vulnerabilityIndex = Math.max(0, Math.min(1, (hw.high - crudeIndex) / range));
    const category = classifyHsiCategory(safetyIndex);

    byModule[modId] = {
      moduleId: modId,
      totalItems: modItems.length,
      countLow,
      countAverage,
      countHigh,
      countBlank,
      invalidBlankCount,
      weightedLow,
      weightedAverage,
      weightedHigh,
      weightedTotal,
      crudeIndex,
      safetyIndex,
      vulnerabilityIndex,
      category,
      verticalWeight: vw[modId],
    };

    totalItems += modItems.length;
    totalLow += countLow;
    totalAverage += countAverage;
    totalHigh += countHigh;
    totalBlank += countBlank;
    totalInvalidBlanks += invalidBlankCount;
  }

  // 4. Overall Hospital Safety Index (Step 10–12)
  const verticalWeightTotal = vw.module2 + vw.module3 + vw.module4;
  const vwNorm = verticalWeightTotal > 0 ? verticalWeightTotal : 100;
  const overallSafetyIndex =
    (byModule.module2.safetyIndex * vw.module2 +
      byModule.module3.safetyIndex * vw.module3 +
      byModule.module4.safetyIndex * vw.module4) /
    vwNorm;
  const overallVulnerabilityIndex = Math.max(0, Math.min(1, 1 - overallSafetyIndex));
  const overallCategory = classifyHsiCategory(overallSafetyIndex);

  const weakestModule = HSI_MODULE_ORDER.map((id) => byModule[id]).sort(
    (a, b) => a.safetyIndex - b.safetyIndex
  )[0];

  return {
    byModule,
    subSectionRows,
    leafSubSections,
    totalItems,
    totalLow,
    totalAverage,
    totalHigh,
    totalBlank,
    totalInvalidBlanks,
    horizontalRange: range,
    verticalWeightTotal,
    overallSafetyIndex,
    overallVulnerabilityIndex,
    overallCategory,
    weakestModule,
  };
}

// ============================================================================
// LOCALSTORAGE MULTI-YEAR PERSISTENCE
// ============================================================================

const HSI_WORKBOOKS_STORAGE_KEY = 'mhkn_hsi_workbooks_v1';

// Teks resmi lama berbahasa Inggris -> Bahasa Indonesia. Hanya teks yang
// persis sama dengan teks resmi lama yang diganti, sehingga suntingan
// pengguna pada data tersimpan tidak tertimpa.
const LEGACY_HSI_TEXT_ID: Record<string, string> = {
  'Structural redundancy': 'Redundansi Struktural',
  'Structural detailing, including connections': 'Detail Struktural, termasuk Sambungan',
  'Fuel reserves': 'Cadangan Bahan Bakar',
  'Mechanical volume ventilators': 'Ventilator Volume Mekanis',
  'External stakeholder directory': 'Direktori Pemangku Kepentingan Eksternal',
  'Psychosocial services': 'Layanan Psikososial',
  'Evacuation plan': 'Rencana Evakuasi',
  'A (except EW)': 'A (kecuali EW)',
  Nonexistent: 'Tidak tersedia',
  'Documented procedures exist, maintenance/inspection records are up to date, personnel have been trained, and resources are in place for implementing emergency maintenance and restoration':
    'Prosedur terdokumentasi ada, catatan perawatan/inspeksi terkini, personel telah terlatih, dan sumber daya tersedia untuk melaksanakan pemeliharaan dan pemulihan darurat',
  'Equipment is lacking, is in poor condition, or there are no protective measures':
    'Peralatan tidak tersedia, dalam kondisi buruk, atau tidak ada tindakan perlindungan',
  'Equipment is in fair condition and some measures provide partial protection':
    'Peralatan dalam kondisi sedang dan sebagian tindakan memberikan perlindungan parsial',
  'Equipment is in good condition, is well-secured and measures provide good protection':
    'Peralatan dalam kondisi baik, teramankan dengan baik, dan tindakan memberikan perlindungan yang baik',
  'In poor condition, subject to damage which would impede the function of this and other elements, systems or operations':
    'Dalam kondisi buruk, rentan terhadap kerusakan yang akan menghambat fungsi elemen ini serta elemen, sistem, atau operasi lain',
  'In fair condition, subject to damage but damage would not impede the function of this and other elements, systems or operations':
    'Dalam kondisi sedang, rentan terhadap kerusakan tetapi kerusakan tidak akan menghambat fungsi elemen ini serta elemen, sistem, atau operasi lain',
  'In good condition, no or minor potential for damage that would impede the function of this and other elements, systems or operations':
    'Dalam kondisi baik, tidak ada atau hanya ada potensi kecil kerusakan yang akan menghambat fungsi elemen ini serta elemen, sistem, atau operasi lain',
  'Dibangun menurut standar desain sebelumnya dan tidak ada pekerjaan perkuatan (retrofitting) hingga standar terkini':
    'Dibangun menurut standar desain sebelumnya dan tidak ada pekerjaan perkuatan hingga standar terkini',
  'Unit Head HSE': 'Kepala Unit HSE',
  'Hospital Director': 'Direktur Rumah Sakit',
};

function translateLegacyHsiText(value: string): string {
  return LEGACY_HSI_TEXT_ID[value] ?? value;
}

function translateLegacyHsiWorkbook(workbook: HsiYearWorkbook): HsiYearWorkbook {
  return {
    ...workbook,
    items: workbook.items.map((it) => ({
      ...it,
      title: translateLegacyHsiText(it.title),
      hazard: translateLegacyHsiText(it.hazard),
      criteriaLow: translateLegacyHsiText(it.criteriaLow),
      criteriaAverage: translateLegacyHsiText(it.criteriaAverage),
      criteriaHigh: translateLegacyHsiText(it.criteriaHigh),
    })),
    signatories: (workbook.signatories ?? []).map((s) => ({
      ...s,
      title: translateLegacyHsiText(s.title),
    })),
  };
}

export function loadHsiWorkbooks(): Record<number, HsiYearWorkbook> {
  const fallback: Record<number, HsiYearWorkbook> = {
    2026: createOfficialHsi2026Workbook(2026),
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(HSI_WORKBOOKS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, HsiYearWorkbook>;
    const normalized: Record<number, HsiYearWorkbook> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const yr = Number(k);
      if (Number.isFinite(yr) && v && Array.isArray(v.items)) {
        // Workbook lama diterjemahkan teks resminya dan jabatan
        // penandatangannya dinormalisasi ("Kadept PSQRM") saat dibaca.
        const translated = translateLegacyHsiWorkbook(v);
        normalized[yr] = {
          ...translated,
          signatories: normalizeSignatoryTitles(translated.signatories ?? []),
        };
      }
    }
    if (!normalized[2026]) {
      normalized[2026] = createOfficialHsi2026Workbook(2026);
    }
    return normalized;
  } catch {
    return fallback;
  }
}

export function saveHsiWorkbooks(workbooks: Record<number, HsiYearWorkbook>): void {
  if (typeof window === 'undefined') return;
  if (!isFullAccess(getCurrentAccessRole())) return;
  try {
    window.localStorage.setItem(HSI_WORKBOOKS_STORAGE_KEY, JSON.stringify(workbooks));
  } catch {
    // ignore storage quota errors
  }
  queuePenilaianSync();
}

export function getHsiCategoryStyle(grade: HsiCategoryGrade): {
  textClass: string;
  bgClass: string;
  borderClass: string;
  hex: string;
} {
  if (grade === 'A') {
    return {
      textClass: 'text-emerald-700 dark:text-emerald-300',
      bgClass: 'bg-emerald-50 dark:bg-emerald-950/40',
      borderClass: 'border-emerald-200 dark:border-emerald-800/70',
      hex: '#00A651',
    };
  }
  if (grade === 'B') {
    return {
      textClass: 'text-amber-800 dark:text-amber-300',
      bgClass: 'bg-amber-50 dark:bg-amber-950/40',
      borderClass: 'border-amber-200 dark:border-amber-800/70',
      hex: '#D97706',
    };
  }
  return {
    textClass: 'text-red-700 dark:text-red-300',
    bgClass: 'bg-red-50 dark:bg-red-950/40',
    borderClass: 'border-red-200 dark:border-red-800/70',
    hex: '#DC2626',
  };
}
