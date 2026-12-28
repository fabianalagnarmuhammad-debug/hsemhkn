import { normalizeSignatoryTitles } from '../utils/signerTitles';
import { queuePenilaianSync } from '../utils/penilaianSheets';
import { getCurrentAccessRole, isFullAccess } from '../utils/authAccess';

export type FsraCategoryCode =
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'E'
  | 'F'
  | 'G'
  | 'H'
  | 'I'
  | 'J'
  | 'K'
  | 'L';

export type FsraRating = 'baik' | 'kurang_baik' | 'na' | 'kosong';
export type FsraPicOwner = 'FMSGA' | 'K3L';
export type FsraFindingStatus = 'Dalam Proses' | 'Selesai';

export interface FsraCategoryMeta {
  code: FsraCategoryCode;
  name: string;
  sectionLabel: string;
  picLabel: string;
  defaultPic: FsraPicOwner;
  itemRangeHint: string;
}

export interface FsraChecklistItem {
  id: string;
  no: number;
  category: FsraCategoryCode;
  pic: FsraPicOwner;
  question: string;
  rating: FsraRating;
  supportingNote: string;
}

export interface FsraFindingItem {
  id: string;
  rincianTemuan: string;
  kontrolSudahAda: string;
  kontrolTambahan: string;
  dilakukanOleh: string;
  direviewOleh: string;
  deadline: string;
  status: FsraFindingStatus;
  linkedItemNo?: number;
}

export interface FsraSignatory {
  roleLabel: string;
  name: string;
  title: string;
}

export interface FsraWorkbookMetadata {
  hospitalName: string;
  assessorTeam: string;
  assessmentDate: string;
  nextReviewDate: string;
  approvalPlaceDate: string;
  signatories: [FsraSignatory, FsraSignatory, FsraSignatory, FsraSignatory];
}

export interface FsraYearWorkbook {
  year: number;
  metadata: FsraWorkbookMetadata;
  items: FsraChecklistItem[];
  findings: FsraFindingItem[];
  updatedAt: string;
}

export interface FsraCategorySummary {
  code: FsraCategoryCode;
  name: string;
  picLabel: string;
  itemRange: string;
  total: number;
  baik: number;
  kurangBaik: number;
  na: number;
  kosong: number;
  baikPct: number;
  effectiveBaikPct: number;
}

export interface FsraComputedSummary {
  total: number;
  baik: number;
  kurangBaik: number;
  na: number;
  kosong: number;
  baikPct: number;
  kurangBaikPct: number;
  naPct: number;
  kosongPct: number;
  effectiveBaikPct: number;
  categories: FsraCategorySummary[];
  kurangBaikItems: FsraChecklistItem[];
  findingsTotal: number;
  findingsOpen: number;
  findingsDone: number;
}

export const FSRA_STORAGE_KEY = 'mhkn_fsra_workbooks_v1';

export const FSRA_CATEGORIES: FsraCategoryMeta[] = [
  {
    code: 'A',
    name: 'Manajemen Keselamatan Kebakaran',
    sectionLabel: 'Manajemen Keselamatan Kebakaran (Tindakan Pencegahan)',
    picLabel: 'FMSGA',
    defaultPic: 'FMSGA',
    itemRangeHint: '1-7',
  },
  {
    code: 'B',
    name: 'Risiko Penggunaan Listrik',
    sectionLabel: 'Risiko Penggunaan Listrik (Tindakan Pencegahan)',
    picLabel: 'FMSGA',
    defaultPic: 'FMSGA',
    itemRangeHint: '8-10',
  },
  {
    code: 'C',
    name: 'Risiko Lainnya',
    sectionLabel: 'Risiko Lainnya',
    picLabel: 'FMSGA',
    defaultPic: 'FMSGA',
    itemRangeHint: '11',
  },
  {
    code: 'D',
    name: 'Prosedur Kebakaran/Evakuasi',
    sectionLabel: 'Prosedur Kebakaran/Evakuasi',
    picLabel: 'K3L',
    defaultPic: 'K3L',
    itemRangeHint: '12-13',
  },
  {
    code: 'E',
    name: 'Dokumentasi',
    sectionLabel: 'Dokumentasi (Lihat catatan 14-18)',
    picLabel: 'FMSGA (14-17) & K3L (18)',
    defaultPic: 'FMSGA',
    itemRangeHint: '14-18',
  },
  {
    code: 'F',
    name: 'Pintu Darurat',
    sectionLabel: 'Pintu Darurat (Tindakan Perlindungan)',
    picLabel: 'K3L',
    defaultPic: 'K3L',
    itemRangeHint: '19-27',
  },
  {
    code: 'G',
    name: 'Jalur Evakuasi',
    sectionLabel: 'Jalur Evakuasi (Tindakan Perlindungan)',
    picLabel: 'FMSGA',
    defaultPic: 'FMSGA',
    itemRangeHint: '28-33',
  },
  {
    code: 'H',
    name: 'Lainnya',
    sectionLabel: 'Lainnya',
    picLabel: 'FMSGA',
    defaultPic: 'FMSGA',
    itemRangeHint: '34-35',
  },
  {
    code: 'I',
    name: 'Tanda dan Pemberitahuan',
    sectionLabel: 'Tanda dan Pemberitahuan (Tindakan Perlindungan)',
    picLabel: 'K3L',
    defaultPic: 'K3L',
    itemRangeHint: '36-39',
  },
  {
    code: 'J',
    name: 'Pencahayaan',
    sectionLabel: 'Pencahayaan (Tindakan Perlindungan)',
    picLabel: 'FMSGA',
    defaultPic: 'FMSGA',
    itemRangeHint: '40-44',
  },
  {
    code: 'K',
    name: 'Alarm Kebakaran',
    sectionLabel: 'Alarm Kebakaran (Tindakan Perlindungan)',
    picLabel: 'FMSGA',
    defaultPic: 'FMSGA',
    itemRangeHint: '45-51',
  },
  {
    code: 'L',
    name: 'Peralatan Pemadam Kebakaran',
    sectionLabel: 'Peralatan Pemadam Kebakaran (Tindakan Perlindungan)',
    picLabel: 'K3L',
    defaultPic: 'K3L',
    itemRangeHint: '52-58',
  },
];

export const FSRA_CATEGORY_MAP: Record<FsraCategoryCode, FsraCategoryMeta> = FSRA_CATEGORIES.reduce(
  (acc, c) => {
    acc[c.code] = c;
    return acc;
  },
  {} as Record<FsraCategoryCode, FsraCategoryMeta>
);

export const FSRA_OFFICIAL_SCOPE: { code: string; text: string }[] = [
  { code: 'a', text: 'Tekanan dan risiko lainnya di kamar operasi (OT)' },
  { code: 'b', text: 'Sistem pemisahan (pengisolasian) dan kompartemenisasi pengendalian api dan asap' },
  {
    code: 'c',
    text: 'Daerah berisiko kebakaran seperti tempat penyimpanan sampah, ruang penyimpanan oksigen, tangki penyimpanan bahan bakar dan lain-lain',
  },
  { code: 'd', text: 'Sarana jalan keluar/exit' },
  { code: 'e', text: 'Dapur yang berproduksi dan peralatan masak' },
  { code: 'f', text: 'Laundry dan linen' },
  { code: 'g', text: 'Sistem tenaga listrik darurat (mis. genset) dan peralatan' },
  { code: 'h', text: 'Gas medis dan sistem vakum' },
];

export const FSRA_GUIDANCE_NOTES: { ref: string; title: string; points: string[] }[] = [
  {
    ref: 'Catatan 1',
    title: 'Pemeriksaan dilakukan ketika mengunjungi bangunan rumah sakit',
    points: [
      'Pemeriksaan harus dilakukan ketika mengunjungi properti.',
      'Apakah panel terlihat normal?',
      'Apakah semua luminer lampu darurat dan tanda keluar dalam kondisi baik?',
      'Apakah semua APAR sudah terpasang dan beroperasi dengan baik?',
      'Apakah tiap kali pengujian alarm kebakaran menggunakan manual call point yang berbeda?',
      'Apakah pintu darurat dalam kondisi baik? Apakah semua pintu darurat berfungsi dengan benar?',
      'Apakah tangga darurat outdoor aman?',
      'Apakah semua APAR berada di lokasi yang benar dan memiliki tekanan yang sesuai (skala hijau)?',
    ],
  },
  {
    ref: 'Catatan 2',
    title: 'Frekuensi Peninjauan FSRA',
    points: [
      'Peninjauan minimal dilakukan tiap tahun, dapat dilakukan lebih cepat jika terdapat perubahan signifikan pada struktur properti.',
    ],
  },
  {
    ref: 'Catatan 3',
    title: 'Definisi "Orang yang Bertanggung Jawab"',
    points: [
      'Bertanggung jawab atas keselamatan dari adanya risiko kebakaran penyewa, pengunjung, dan setiap orang yang bekerja di bangunan rumah sakit tersebut.',
      'Diminta untuk melakukan penilaian risiko kebakaran di bangunan rumah sakit dan mengambil tindakan pencegahan kebakaran diperlukan untuk memastikan bahwa tempat tersebut aman.',
      'Harus sudah mendapatkan pelatihan dan memiliki pengalaman yang memadai atau pengetahuan dan kualitas lain untuk menjadi kompeten dalam melakukan penilaian risiko kebakaran dan melakukan tindakan pencegahan serta pelindungan dari kebakaran.',
      'Memastikan bahwa orang yang bertindak atas namanya dalam membantu keselamatan atas kebakaran juga memiliki pelatihan dan pengalaman atau pengetahuan dan kualitas lain untuk menjadi kompeten dalam melakukan tanggung jawab tersebut.',
      'Harus memberikan penyewa informasi mengenai keselamatan kebakaran yang diperlukan agar memungkinkan mereka untuk tinggal dan jika perlu dievakuasi ke tempat aman jika terjadi kebakaran.',
    ],
  },
  {
    ref: 'Catatan 9',
    title: 'Pengujian Peralatan Listrik Portabel (PAT)',
    points: [
      'Ini merupakan rekomendasi bahwa peralatan diuji dengan PAT (portable appliance test)/travo isolasi dan ditandai dalam kondisi baik (biasanya label dengan tanda centang dan tulisan hijau).',
    ],
  },
  {
    ref: 'Catatan 14 - 18',
    title: 'Pencatatan Temuan & Logbook',
    points: ['Semua temuan dicatat dalam logbook.'],
  },
  {
    ref: 'Catatan 30',
    title: 'Tangga Darurat Outdoor',
    points: [
      'Tangga outdoor mungkin diperlukan untuk bangunan tertentu. Jika bangunan memiliki 5 lantai atau lebih, memiliki sertifikat atau arahan dari pemerintah atau otoritas setempat di tempat Anda.',
    ],
  },
  {
    ref: 'Catatan 31',
    title: 'Perlindungan Tangga Darurat',
    points: [
      'Perlindungan tangga berkaitan dengan pintu kebakaran dan langkah-langkah keselamatan kebakaran lainnya untuk memisahkan ruang berisiko tinggi dari sarana evakuasi.',
    ],
  },
  {
    ref: 'Catatan 32',
    title: 'Evakuasi Ruang Bawah Tanah (Basement)',
    points: [
      'Apakah ruang bawah tanah (basement) memiliki jalan keluar alternatif dan apakah ada alat deteksi dan perlindungan yang memadai.',
    ],
  },
  {
    ref: 'Catatan 39',
    title: 'Visibilitas Rambu Fire Exit',
    points: [
      'Penghuni tidak tetap di rumah sakit (pengunjung, pasien, tamu dan kontraktor) dapat melihat tanda fire exit sign, ia harus dapat melihat exit sign berikutnya di sepanjang jalur (kecuali benar-benar jelas).',
    ],
  },
];

const OFFICIAL_2026_ITEMS_RAW: Omit<FsraChecklistItem, 'id'>[] = [
  // A. Manajemen Keselamatan Kebakaran (1-7, FMSGA)
  {
    no: 1,
    category: 'A',
    pic: 'FMSGA',
    question: 'Apakah pemeriksaan keselamatan atas kebakaran rutin dan sering dilakukan? (lihat catatan 1)',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 2,
    category: 'A',
    pic: 'FMSGA',
    question: 'Apakah terdapat aturan yang memadai untuk meriviu penilaian atas risiko kebakaran? (lihat catatan 2)',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 3,
    category: 'A',
    pic: 'FMSGA',
    question: "Apakah 'orang yang bertanggung jawab' mengetahui tugasnya? (lihat catatan 3)",
    rating: 'baik',
    supportingNote:
      'Sudah ada tim tanggap darurat di update tiap pergantian shift sesuai peran dan tanggung jawabnya',
  },
  {
    no: 4,
    category: 'A',
    pic: 'FMSGA',
    question:
      'Apakah semua sumber pengapian dan bahan mudah terbakar telah diidentifikasi, dievaluasi, dihilangkan, atau dikurangi saat diperlukan? Jika tidak, sudahkah tindakan pengendalian dilakukan untuk mengurangi kemungkinan terjadinya bahaya yang dapat menimbulkan kerusakan?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 5,
    category: 'A',
    pic: 'FMSGA',
    question:
      'Apakah seluruh penghuni dan lainnya telah diberikan informasi yang memadai, komprehensif, serta relevan mengenai keselamatan atas kebakaran? (lihat catatan 3)',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 6,
    category: 'A',
    pic: 'FMSGA',
    question: 'Apakah semua orang yang berada dalam risiko telah diidentifikasi?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 7,
    category: 'A',
    pic: 'FMSGA',
    question:
      'Pada bangunan yang dimiliki/digunakan oleh banyak pihak (mis. Gedung yang bersama dengan mall), sudahkah bekerja sama dan mengoordinasikan penilaian risiko kebakaran Anda dengan penanggung jawab dan pemilik gedung?',
    rating: 'na',
    supportingNote: 'Bangunan gedung milik Rumah Sakit sendiri',
  },

  // B. Risiko Penggunaan Listrik (8-10, FMSGA)
  {
    no: 8,
    category: 'B',
    pic: 'FMSGA',
    question:
      'Apakah semua sirkuit listrik dan instalasi listrik telah diperiksa dan diuji pada frekuensi yang dapat diterima? (Lihat catatan 2)',
    rating: 'baik',
    supportingNote: 'Sesuai, pemeriksaan dan pengujian dilakukan oleh tim FMS setiap 2 bulan sekali',
  },
  {
    no: 9,
    category: 'B',
    pic: 'FMSGA',
    question:
      'Apakah semua peralatan listrik portabel telah diperiksa dan diuji pada frekuensi yang dapat diterima (PAT test/travo isolasi)? (lihat catatan 9)',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 10,
    category: 'B',
    pic: 'FMSGA',
    question: 'Apakah penggunaan adaptor dan kabel ekstensi dijaga agar tetap dalam level minimum?',
    rating: 'baik',
    supportingNote: 'Sudah sesuai dengan standar SNI',
  },

  // C. Risiko Lainnya (11, FMSGA)
  {
    no: 11,
    category: 'C',
    pic: 'FMSGA',
    question:
      'Apakah ada faktor risiko pengapian/sumber api yang harus diperhitungkan? Jika ya, tandai sebagai checklist kurang baik.',
    rating: 'baik',
    supportingNote: '',
  },

  // D. Prosedur Kebakaran/Evakuasi (12-13, K3L)
  {
    no: 12,
    category: 'D',
    pic: 'K3L',
    question: 'Apakah semua penghuni terbiasa dengan sistem alarm kebakaran?',
    rating: 'kurang_baik',
    supportingNote: 'Sudah terbiasa dengan alarm dan perlu dimaksimalkan edukasi semua penghuni RS',
  },
  {
    no: 13,
    category: 'D',
    pic: 'K3L',
    question: 'Apakah semua penghuni mengetahui prosedur evakuasi?',
    rating: 'kurang_baik',
    supportingNote:
      'Sudah dilakukan edukasi dan pelatihan prosedur evakuasi bencana tetapi untuk tugas dan peran tim tanggap darurat belum semua mengetahui',
  },

  // E. Dokumentasi (14-17 FMSGA, 18 K3L)
  {
    no: 14,
    category: 'E',
    pic: 'FMSGA',
    question: 'Apakah perawatan dan pengujian lampu darurat telah dicatat secara memadai?',
    rating: 'baik',
    supportingNote: 'Pencatatan melalui sistem Appsheet oleh FMS',
  },
  {
    no: 15,
    category: 'E',
    pic: 'FMSGA',
    question:
      'Apakah pengecekan, pemeliharaan, dan pengujian cara memperbaiki dan mengaktifkan alarm telah dicatat secara memadai?',
    rating: 'baik',
    supportingNote: 'Pengujian dan perawatan lampu darurat dilakukan oleh Tim FMS setiap 3 bulan sekali',
  },
  {
    no: 16,
    category: 'E',
    pic: 'FMSGA',
    question: 'Apakah semua pemeriksaan dan perawatan pada peralatan pemadam kebakaran telah dicatat secara memadai?',
    rating: 'baik',
    supportingNote: 'Sudah tercatat melalui Appsheet',
  },
  {
    no: 17,
    category: 'E',
    pic: 'FMSGA',
    question: 'Apakah semua inspeksi dan pengujian kelistrikan telah dicatat dengan baik?',
    rating: 'baik',
    supportingNote: 'Sudah tercatat melalui Appsheet',
  },
  {
    no: 18,
    category: 'E',
    pic: 'K3L',
    question: 'Apakah prosedur kebakaran / prosedur evakuasi yang tertulis telah tersedia dan apakah sesuai serta memadai?',
    rating: 'baik',
    supportingNote: 'Sudah ada dibuat SPO Code Red dan Code Purple (Evakuasi)',
  },

  // F. Pintu Darurat (19-27, K3L)
  {
    no: 19,
    category: 'F',
    pic: 'K3L',
    question:
      'Apakah semua kamar dan lantai memiliki jumlah pintu keluar telah tersedia dalam jumlah yang cukup untuk jumlah maksimum orang yang mungkin menggunakan pintu tersebut?',
    rating: 'baik',
    supportingNote: 'Kapasitas mobilisasi tangga darurat menggunakan alat bantu evakuasi belum efektif',
  },
  {
    no: 20,
    category: 'F',
    pic: 'K3L',
    question: 'Apakah terdapat aturan yang memadai untuk meriviu penilaian atas risiko kebakaran? (lihat catatan 2)',
    rating: 'baik',
    supportingNote: 'Sudah dilakukan review rutin satu tahun sekali',
  },
  {
    no: 21,
    category: 'F',
    pic: 'K3L',
    question:
      'Apakah pintu keluar terakhir pada rute pelarian dapat dibuka dengan segera dan mudah untuk dibuka dari dalam tanpa menggunakan kunci?',
    rating: 'baik',
    supportingNote: 'Pintu keluar darurat tidak terkunci',
  },
  {
    no: 22,
    category: 'F',
    pic: 'K3L',
    question:
      'Apakah semua pintu keluar darurat (misalnya pintu yang tidak digunakan dalam penggunaan normal) memiliki instruksi tentang cara membuka pintu sudah ditampilkan dengan jelas?',
    rating: 'baik',
    supportingNote: 'Pintu keluar darurat hanya menggunakan pintu darurat tidak ada pintu lain',
  },
  {
    no: 23,
    category: 'F',
    pic: 'K3L',
    question: 'Apakah semua pintu tahan api dapat menutup otomatis ke bingkainya?',
    rating: 'baik',
    supportingNote: 'Tangga darurat lantai 10 belum ada sign instruksi cara membuka pintu darurat',
  },
  {
    no: 24,
    category: 'F',
    pic: 'K3L',
    question: 'Apakah semua pintu kebakaran memenuhi minimal Standar Regulasi dan SNI yang berlaku?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 25,
    category: 'F',
    pic: 'K3L',
    question:
      'Apabila memiliki pintu yang tidak sesuai dengan standar di atas, apakah pintu tersebut diperbolehkan oleh orang/badan yang berkompeten dan apakah sudah memiliki sertifikat untuk menunjukkan bahwa hal tersebut telah sesuai (digunakan pada pintu pada bangunan)?',
    rating: 'baik',
    supportingNote: 'Pintu kebakaran sudah sesuai standar regulasi dan SNI',
  },
  {
    no: 26,
    category: 'F',
    pic: 'K3L',
    question:
      'Apakah semua pintu tahan api yang dapat menutup sendiri telah bebas dari perangkat atau penghalang yang dapat mencegah pintu tersebut untuk menutup?',
    rating: 'baik',
    supportingNote: 'Pintu darurat sudah otomatis tertutup ketika ditutup',
  },
  {
    no: 27,
    category: 'F',
    pic: 'K3L',
    question: 'Untuk pintu darurat atau area di sekitarnya yang menggunakan kaca, apakah kaca tersebut tahan api?',
    rating: 'baik',
    supportingNote: '',
  },

  // G. Jalur Evakuasi (28-33, FMSGA)
  {
    no: 28,
    category: 'G',
    pic: 'FMSGA',
    question:
      'Apakah semua jalur evakuasi, pintu, dan penutup lantai, tangga, dan pegangan tangga secara visual dalam kondisi baik dan telah dirawat dengan baik?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 29,
    category: 'G',
    pic: 'FMSGA',
    question: 'Apakah semua rute pelarian jelas dan tidak terhalang?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 30,
    category: 'G',
    pic: 'FMSGA',
    question: 'Apakah evakuasi api eksternal telah mendapat perlindungan yang memadai dan pemeliharaan jika diperlukan?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 31,
    category: 'G',
    pic: 'FMSGA',
    question:
      'Cara evakuasi yang hanya terdapat satu tangga, apakah sudah sesuai dengan perlindungan dan jumlah orang yang akan menggunakannya? (lihat catatan 31)',
    rating: 'baik',
    supportingNote:
      'Dalam satu gedung terdapat 2 pintu darurat dan tangga darurat di area koridor pintu dalam lift kebakaran sudah sesuai perlindungan/tempat perhimpun sementara ketika dilakukan evakuasi secara horizontal untuk memisahkan ruang risiko tinggi',
  },
  {
    no: 32,
    category: 'G',
    pic: 'FMSGA',
    question: 'Apakah cara melarikan diri dari ruang bawah tanah (basement) sudah direncanakan dan sesuai? (lihat catatan 32)',
    rating: 'baik',
    supportingNote: 'Jalur keluar alternatif area basement adalah jalan masuk dan keluar kendaraan di basement',
  },
  {
    no: 33,
    category: 'G',
    pic: 'FMSGA',
    question: 'Apakah semua ruangan yang digunakan mengarah langsung ke jalur evakuasi?',
    rating: 'baik',
    supportingNote: 'Semua ruangan sudah langsung mengarah ke jalur evakuasi melalui tangga darurat menuju titik kumpul',
  },

  // H. Lainnya (34-35, FMSGA)
  {
    no: 34,
    category: 'H',
    pic: 'FMSGA',
    question:
      'Apakah semua penutup dinding dan langit-langit dalam jalur evakuasi telah sesuai untuk mencegah penyebaran api yang cepat? Misalnya tidak berbahan polystyrene, flock wallpaper, dan kayu.',
    rating: 'baik',
    supportingNote: 'Sudah sesuai',
  },
  {
    no: 35,
    category: 'H',
    pic: 'FMSGA',
    question:
      'Apakah terdapat faktor lain mengenai cara menyelamatkan diri yang harus diperhitungkan? Jika ya, checklist kurang baik.',
    rating: 'baik',
    supportingNote:
      'Terdapat faktor lain untuk area kritikal lantai 6 saat melakukan evakuasi terkait dengan kondisi pasien imobilisasi dan proses evakuasi satu pasien dengan 6 orang perawat',
  },

  // I. Tanda dan Pemberitahuan (36-39, K3L)
  {
    no: 36,
    category: 'I',
    pic: 'K3L',
    question: 'Pada lokasi dimana pencahayaan darurat disediakan, semua rute pelarian diberikan sign arah evakuasi.',
    rating: 'baik',
    supportingNote: 'Semua rambu terlihat jelas dan tidak terhalang',
  },
  {
    no: 37,
    category: 'I',
    pic: 'K3L',
    question:
      'Apakah semua peralatan pemadam kebakaran dapat dengan cepat terlihat atau ditandai dengan benar (ada sign APAR/Hidran)?',
    rating: 'baik',
    supportingNote: 'Semua rambu terlihat jelas dan tidak terhalang',
  },
  {
    no: 38,
    category: 'I',
    pic: 'K3L',
    question:
      'Apakah terdapat informasi mengenai prosedur penanggulangan kebakaran yang tersedia (mis. Cara penggunaan APAR ditempatkan di dekat APAR)?',
    rating: 'baik',
    supportingNote: 'Semua rambu terlihat jelas dan tidak terhalang',
  },
  {
    no: 39,
    category: 'I',
    pic: 'K3L',
    question:
      'Apakah semua tanda dan informasi dalam kondisi baik, tidak terhalang, dapat dibaca, dan terpasang dengan baik? (lihat catatan 39)',
    rating: 'baik',
    supportingNote: 'Semua sudah diberikan penanda/rambu fire exit sign, APAR, Hydrant',
  },

  // J. Pencahayaan (40-44, FMSGA)
  {
    no: 40,
    category: 'J',
    pic: 'FMSGA',
    question: 'Apakah bangunan cukup terang oleh pencahayaan normal atau pencahayaan cadangan/pencahayaan darurat?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 41,
    category: 'J',
    pic: 'FMSGA',
    question:
      'Bila perlu, apakah terdapat lampu darurat untuk menerangi semua rute evakuasi internal yang memadai, pintu keluar, dan rambu?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 42,
    category: 'J',
    pic: 'FMSGA',
    question: 'Apakah semua lampu darurat bersih dan secara visual dalam kondisi baik?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 43,
    category: 'J',
    pic: 'FMSGA',
    question: 'Apakah lampu darurat diperiksa dan dirawat secara memadai atau diinspeksi?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 44,
    category: 'J',
    pic: 'FMSGA',
    question: 'Apakah jalur evakuasi outdoor diterangi oleh pencahayaan normal dan pencahayaan darurat jika diperlukan?',
    rating: 'baik',
    supportingNote: '',
  },

  // K. Alarm Kebakaran (45-51, FMSGA)
  {
    no: 45,
    category: 'K',
    pic: 'FMSGA',
    question:
      'Pada tempat diletakkannya detektor kebakaran otomatis, apakah semua detektor tersebut dari jenis yang sesuai dan ditempatkan dengan benar?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 46,
    category: 'K',
    pic: 'FMSGA',
    question: 'Apakah terdapat cara yang memadai untuk mengaktifkan alarm?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 47,
    category: 'K',
    pic: 'FMSGA',
    question:
      'Cara mengaktifkan alarm adalah dengan memecahkan fire alarm points, apakah fire alarm points dimiliki dalam jumlah yang memadai?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 48,
    category: 'K',
    pic: 'FMSGA',
    question: 'Apakah cara mengaktifkan alarm dalam kondisi yang baik secara visual?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 49,
    category: 'K',
    pic: 'FMSGA',
    question:
      'Pada tempat dipasangnya sistem alarm kebakaran elektrik, apakah sistem alarm kebakaran elektrik tersebut telah diperiksa, diuji, dan dipelihara secara memadai? (lihat catatan 2)',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 50,
    category: 'K',
    pic: 'FMSGA',
    question:
      'Pada tempat dipasangnya sistem alarm kebakaran, apakah suara sistem alarm kebakaran tersebut terdengar di seluruh gedung?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 51,
    category: 'K',
    pic: 'FMSGA',
    question: 'Pada tempat dipasangnya sistem alarm kebakaran, apakah sounder-nya akan mengeluarkan bunyi yang sama?',
    rating: 'baik',
    supportingNote: '',
  },

  // L. Peralatan Pemadam Kebakaran (52-58, K3L)
  {
    no: 52,
    category: 'L',
    pic: 'K3L',
    question: 'Apakah alat pemadam api di gedung tersedia dalam jumlah yang memadai?',
    rating: 'baik',
    supportingNote: 'Total jumlah APAR ada 123 tabung yang tersebar di seluruh area gedung RS',
  },
  {
    no: 53,
    category: 'L',
    pic: 'K3L',
    question:
      'Apakah semua alat pemadam api ringan (APAR) digantung pada bracket/sengkang/gantungan atau ditempatkan secara khusus?',
    rating: 'baik',
    supportingNote: 'Semua APAR digantung pada bracket/gantungan',
  },
  {
    no: 54,
    category: 'L',
    pic: 'K3L',
    question: 'Apakah semua alat pemadam api ringan (APAR) dan braket alat pemadam dalam kondisi baik?',
    rating: 'baik',
    supportingNote: 'Semua APAR dalam kondisi baik',
  },
  {
    no: 55,
    category: 'L',
    pic: 'K3L',
    question: 'Apakah semua alat pemadam diperiksa dan dirawat pada frekuensi yang dapat diterima? (lihat catatan 2)',
    rating: 'baik',
    supportingNote:
      'Semua alat pemadam dilakukan pemeriksaan setiap bulan sekali oleh Tim K3L dan apabila ada kerusakan dilakukan perbaikan oleh Tim FMS',
  },
  {
    no: 56,
    category: 'L',
    pic: 'K3L',
    question: 'Apakah semua fire blankets ditempatkan di Kotak K3 dan di dapur?',
    rating: 'baik',
    supportingNote: 'Sudah sesuai dengan penempatan di kotak K3',
  },
  {
    no: 57,
    category: 'L',
    pic: 'K3L',
    question: 'Apakah instruksi tentang cara menggunakan fire blankets jelas dan dapat dibaca?',
    rating: 'baik',
    supportingNote: '',
  },
  {
    no: 58,
    category: 'L',
    pic: 'K3L',
    question: 'Apakah jumlah kotak K3 sudah memadai?',
    rating: 'baik',
    supportingNote: 'Sudah memadai dengan jumlah total 14 kotak K3 yang tersebar di tiap lantai RS',
  },
];

const OFFICIAL_2026_FINDINGS: FsraFindingItem[] = [
  {
    id: 'fsra-finding-2026-1',
    rincianTemuan: 'Semua karyawan belum memahami peran dan tugas tim tanggap darurat',
    kontrolSudahAda:
      '1. Sudah dilakukan kegiatan mandatory Training K3L\n2. Sudah diberikan buku saku K3L untuk sumber belajar',
    kontrolTambahan:
      'Melakukan ronde berkala terkait pengetahuan peran dan tugas tim tanggap darurat semua unit kerja',
    dilakukanOleh: 'HSE, HC & Seluruh unit kerja',
    direviewOleh: 'Hospital Director & QR',
    deadline: 'Desember 2026',
    status: 'Dalam Proses',
    linkedItemNo: 13,
  },
  {
    id: 'fsra-finding-2026-2',
    rincianTemuan: 'Pintu darurat bisa diakses dari luar di lantai 1',
    kontrolSudahAda: 'Melepas handle pintu darurat agar tidak bisa diakses oleh siapapun dari luar',
    kontrolTambahan: 'Membuat IM tentang pemberlakuan akses pintu darurat',
    dilakukanOleh: 'HSE, FMS & GA',
    direviewOleh: 'Hospital Director & QR',
    deadline: '09 Juli 2026',
    status: 'Dalam Proses',
  },
];

export function createOfficialFsra2026Workbook(): FsraYearWorkbook {
  return {
    year: 2026,
    metadata: {
      hospitalName: 'Mayapada Hospital Kuningan',
      assessorTeam: 'FMSGA',
      assessmentDate: '2026-07-08',
      nextReviewDate: '2027-07-08',
      approvalPlaceDate: 'Jakarta, 09 Juli 2026',
      signatories: [
        {
          roleLabel: 'Dibuat Oleh,',
          name: 'Dedi Handoko, S.K.M., M.MK3L., FSM',
          title: 'Unit Head HSE',
        },
        {
          roleLabel: 'Diketahui Oleh,',
          name: 'Suwari, ST',
          title: 'Kadept FMS-GA',
        },
        {
          roleLabel: 'Direview oleh,',
          name: 'Dwi Novrita Maulidia',
          title: 'Kadept PSQRM',
        },
        {
          roleLabel: 'Disetujui Oleh,',
          name: 'dr. Deasy Sugesty Muktiyani, MARS',
          title: 'Hospital Director',
        },
      ],
    },
    items: OFFICIAL_2026_ITEMS_RAW.map((it) => ({
      ...it,
      id: `fsra-2026-item-${it.no}`,
    })),
    findings: OFFICIAL_2026_FINDINGS.map((f) => ({ ...f })),
    updatedAt: '2026-07-09T09:00:00.000Z',
  };
}

export function createBlankFsraYearWorkbook(year: number, template?: FsraYearWorkbook): FsraYearWorkbook {
  const base = template ?? createOfficialFsra2026Workbook();
  return {
    year,
    metadata: {
      hospitalName: base.metadata.hospitalName,
      assessorTeam: base.metadata.assessorTeam,
      assessmentDate: `${year}-01-15`,
      nextReviewDate: `${year + 1}-01-15`,
      approvalPlaceDate: `Jakarta, 15 Januari ${year}`,
      signatories: base.metadata.signatories.map((s) => ({ ...s })) as FsraWorkbookMetadata['signatories'],
    },
    items: base.items.map((it, idx) => ({
      ...it,
      id: `fsra-${year}-item-${idx + 1}`,
      no: idx + 1,
      rating: 'kosong',
      supportingNote: '',
    })),
    findings: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadFsraWorkbooks(): Record<number, FsraYearWorkbook> {
  try {
    const raw = window.localStorage.getItem(FSRA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, FsraYearWorkbook>;
      const result: Record<number, FsraYearWorkbook> = {};
      for (const [k, v] of Object.entries(parsed)) {
        const y = Number(k);
        if (Number.isFinite(y) && v && Array.isArray(v.items) && v.metadata) {
          // Workbook lama dapat menyimpan nama bergelar dan jabatan lama
          // penandatangan DiReview; petakan ke nama tanpa gelar dan
          // jabatan resmi "Kadept PSQRM" saat dibaca.
          result[y] = {
            ...v,
            metadata: {
              ...v.metadata,
              signatories: normalizeSignatoryTitles(
                v.metadata.signatories ?? []
              ) as FsraWorkbookMetadata['signatories'],
            },
          };
        }
      }
      if (!result[2026]) {
        result[2026] = createOfficialFsra2026Workbook();
      }
      return result;
    }
  } catch {
    // ignore storage errors
  }
  return { 2026: createOfficialFsra2026Workbook() };
}

export function saveFsraWorkbooks(workbooks: Record<number, FsraYearWorkbook>): void {
  // Ruang lingkup akun: hanya Fabian & Unit HSE yang mengubah
  // penilaian FSRA (sejalan HSI/HVA); peran lihat-saja ditolak di
  // jalur data, bukan hanya tombolnya disembunyikan.
  if (!isFullAccess(getCurrentAccessRole())) return;
  try {
    window.localStorage.setItem(FSRA_STORAGE_KEY, JSON.stringify(workbooks));
  } catch {
    // ignore quota errors
  }
  queuePenilaianSync();
}

export function getFsraRatingLabel(rating: FsraRating): string {
  switch (rating) {
    case 'baik':
      return 'Baik';
    case 'kurang_baik':
      return 'Kurang Baik';
    case 'na':
      return 'N/A';
    case 'kosong':
      return 'Tidak diisi';
  }
}

export function computeFsraSummary(workbook: FsraYearWorkbook): FsraComputedSummary {
  const total = workbook.items.length;
  let baik = 0;
  let kurangBaik = 0;
  let na = 0;
  let kosong = 0;

  for (const item of workbook.items) {
    if (item.rating === 'baik') baik += 1;
    else if (item.rating === 'kurang_baik') kurangBaik += 1;
    else if (item.rating === 'na') na += 1;
    else kosong += 1;
  }

  const pct = (n: number, denom: number) => (denom > 0 ? Math.round((n / denom) * 1000) / 10 : 0);
  const applicableTotal = baik + kurangBaik;

  const categories: FsraCategorySummary[] = FSRA_CATEGORIES.map((cat) => {
    const catItems = workbook.items.filter((i) => i.category === cat.code);
    const cBaik = catItems.filter((i) => i.rating === 'baik').length;
    const cKB = catItems.filter((i) => i.rating === 'kurang_baik').length;
    const cNA = catItems.filter((i) => i.rating === 'na').length;
    const cKosong = catItems.filter((i) => i.rating === 'kosong').length;
    const nos = catItems.map((i) => i.no).sort((a, b) => a - b);
    const range =
      nos.length === 0 ? '-' : nos.length === 1 ? `${nos[0]}` : `${nos[0]}-${nos[nos.length - 1]}`;
    const cApp = cBaik + cKB;

    return {
      code: cat.code,
      name: cat.name,
      picLabel: cat.picLabel,
      itemRange: range,
      total: catItems.length,
      baik: cBaik,
      kurangBaik: cKB,
      na: cNA,
      kosong: cKosong,
      baikPct: pct(cBaik, catItems.length),
      effectiveBaikPct: cApp > 0 ? pct(cBaik, cApp) : catItems.length > 0 ? 100 : 0,
    };
  });

  const kurangBaikItems = workbook.items.filter((i) => i.rating === 'kurang_baik');
  const findingsDone = workbook.findings.filter((f) => f.status === 'Selesai').length;
  const findingsOpen = workbook.findings.length - findingsDone;

  return {
    total,
    baik,
    kurangBaik,
    na,
    kosong,
    baikPct: pct(baik, total),
    kurangBaikPct: pct(kurangBaik, total),
    naPct: pct(na, total),
    kosongPct: pct(kosong, total),
    effectiveBaikPct: pct(baik, applicableTotal),
    categories,
    kurangBaikItems,
    findingsTotal: workbook.findings.length,
    findingsOpen,
    findingsDone,
  };
}
