import type {
  ChecklistItem,
  HseRecord,
  TenantAuditFormData,
  TenantAuditItemEntry,
  TenantAuditMark,
  TenantAuditSectionId,
  TenantAuditWeekKey,
  TenantProfile,
} from '../types/hse';

export const TENANT_CATEGORIES: string[] = [
  'F&B / Bakery',
  'Coffee Shop',
  'F&B / Juice & Food',
  'Minimarket & Retail',
  'Katering & Gizi',
  'Lainnya',
];

export function createInitialTenantProfilesSeed(): TenantProfile[] {
  return [
    {
      id: 'tenant-imperial-cakery',
      name: 'Imperial Cakery',
      location: 'Area Tenant Lobi Lantai 1',
      picName: 'PIC Imperial Cakery',
      category: 'F&B / Bakery',
      status: 'Aktif',
      createdAt: '2026-01-05T08:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'tenant-tahta-coffee',
      name: 'Tahta Coffee',
      location: 'Area Tenant Lobi Lantai 1',
      picName: 'Rina Kartika',
      category: 'Coffee Shop',
      status: 'Aktif',
      createdAt: '2026-01-05T08:05:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'tenant-mm-juice',
      name: 'MM Juice',
      location: 'Area Tenant Lantai Ground',
      picName: 'PIC MM Juice',
      category: 'F&B / Juice & Food',
      status: 'Aktif',
      createdAt: '2026-01-05T08:10:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'tenant-bbx-mart',
      name: 'BBX Mart',
      location: 'Area Tenant Lantai Ground',
      picName: 'PIC BBX Mart',
      category: 'Minimarket & Retail',
      status: 'Aktif',
      createdAt: '2026-01-05T08:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'tenant-rejuve',
      name: 'Re.juve',
      location: 'Area Tenant Lobi Lantai 1',
      picName: 'PIC Re.juve',
      category: 'F&B / Juice & Food',
      status: 'Aktif',
      createdAt: '2026-01-05T08:20:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'tenant-aerofood-acs',
      name: 'Aerofood ACS',
      location: 'Area Dapur & Gizi Lower Ground',
      picName: 'Hendra Wijaya',
      category: 'Katering & Gizi',
      status: 'Aktif',
      createdAt: '2026-01-05T08:25:00.000Z',
      createdBy: 'Dedi Handoko',
    },
  ];
}

export const TENANT_AUDIT_REFERENCE_PDF_URL =
  '/assets/aistudio/Ceklist_Audit_Tenant_Revisi_4c6e1e90.pdf';

export interface TenantAuditSectionMeta {
  id: TenantAuditSectionId;
  title: string;
  shortTitle: string;
}

export interface TenantAuditTemplateItem {
  id: string;
  section: TenantAuditSectionId;
  no: number;
  item: string;
  criterion: string;
  /** Yellow-highlighted enhanced revision items from Ceklist Audit Tenant Revisi */
  isAddedItem?: boolean;
}

export const TENANT_AUDIT_WEEKS: Array<{ key: TenantAuditWeekKey; label: string; shortLabel: string }> = [
  { key: 'w1', label: 'WEEK 1', shortLabel: 'W1' },
  { key: 'w2', label: 'WEEK 2', shortLabel: 'W2' },
  { key: 'w3', label: 'WEEK 3', shortLabel: 'W3' },
  { key: 'w4', label: 'WEEK 4', shortLabel: 'W4' },
];

export const TENANT_AUDIT_SECTIONS: TenantAuditSectionMeta[] = [
  {
    id: 'fasilitas_gedung',
    title: 'KESELAMATAN FASILITAS SARANA DAN PRASARANA GEDUNG',
    shortTitle: '1. Fasilitas & Prasarana',
  },
  {
    id: 'utilitas',
    title: 'UTILITAS',
    shortTitle: '2. Utilitas',
  },
  {
    id: 'proteksi_kebakaran',
    title: 'PROTEKSI KEBAKARAN',
    shortTitle: '3. Proteksi Kebakaran',
  },
  {
    id: 'keamanan',
    title: 'KEAMANAN',
    shortTitle: '4. Keamanan',
  },
  {
    id: 'pengelolaan_b3',
    title: 'PENGELOLAAN BAHAN BERBAHAYA DAN BERACUN (B3)',
    shortTitle: '5. Pengelolaan B3',
  },
  {
    id: 'kedaruratan_bencana',
    title: 'PENANGANAN KEDARURATAN DAN BENCANA',
    shortTitle: '6. Kedaruratan & Bencana',
  },
  {
    id: 'pelatihan',
    title: 'PELATIHAN',
    shortTitle: '7. Pelatihan',
  },
  {
    id: 'lain_lain',
    title: 'LAIN-LAIN',
    shortTitle: '8. Lain-lain',
  },
];

export const TENANT_AUDIT_TEMPLATE_ITEMS: TenantAuditTemplateItem[] = [
  // =========================================================================
  // 1. KESELAMATAN FASILITAS SARANA DAN PRASARANA GEDUNG (34)
  // =========================================================================
  {
    id: 'ta-fg-01',
    section: 'fasilitas_gedung',
    no: 1,
    item: 'Dinding keramik',
    criterion:
      'Tidak pecah/tumpul, nat terisi (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-fg-02',
    section: 'fasilitas_gedung',
    no: 2,
    item: 'Plafond',
    criterion:
      'Tidak jamuran, tidak ada bekas bocor, dan tidak bolong (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-fg-03',
    section: 'fasilitas_gedung',
    no: 3,
    item: 'Lantai',
    criterion:
      'Tidak licin dan tidak berminyak (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-fg-04',
    section: 'fasilitas_gedung',
    no: 4,
    item: 'Pintu / Door Closer',
    criterion:
      'Tidak seret, tidak berat, dan tidak berderik (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-fg-05',
    section: 'fasilitas_gedung',
    no: 5,
    item: 'Wastafel (Kran, instalasi sink)',
    criterion:
      'Tidak ada kebocoran, wastafel bersih, dan tidak berjamur (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-fg-06',
    section: 'fasilitas_gedung',
    no: 6,
    item: 'Exhause hood',
    criterion:
      'Tidak berisik, tidak ada jelaga (kerak sisa pembakaran), dan tidak ada minyak (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-fg-07',
    section: 'fasilitas_gedung',
    no: 7,
    item: 'Roda Trolly',
    criterion: 'Tidak Pecah, tidak Retak, tidak Bunyi dan tidak Karet Gundul',
  },
  {
    id: 'ta-fg-08',
    section: 'fasilitas_gedung',
    no: 8,
    item: 'Grease Trap',
    criterion:
      'Tidak Kotor, tidak ada Gumpalan Lemak, dan tidak Bocor (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-fg-09',
    section: 'fasilitas_gedung',
    no: 9,
    item: 'Gutter',
    criterion: 'Bebas lemak dan sampah',
  },
  {
    id: 'ta-fg-10',
    section: 'fasilitas_gedung',
    no: 10,
    item: 'Hand soap',
    criterion: 'Tidak kosong, sabun selalu terisi',
  },
  {
    id: 'ta-fg-11',
    section: 'fasilitas_gedung',
    no: 11,
    item: 'Towel Tissue',
    criterion: 'Tidak kosong, tissue selalu terpasang',
  },
  {
    id: 'ta-fg-12',
    section: 'fasilitas_gedung',
    no: 12,
    item: 'Kulkas',
    criterion: 'Bersih, tidak ada bunga es, tidak berbau',
  },
  {
    id: 'ta-fg-13',
    section: 'fasilitas_gedung',
    no: 13,
    item: 'Freezer',
    criterion: 'Bersih, tidak ada jamur pada list karet, tidak ada bunga es',
  },
  {
    id: 'ta-fg-14',
    section: 'fasilitas_gedung',
    no: 14,
    item: 'Rice cooker',
    criterion: 'Bersih, tidak ada bekas gosong, kabel rapih, selang gas kondisi baik',
  },
  {
    id: 'ta-fg-15',
    section: 'fasilitas_gedung',
    no: 15,
    item: 'Blender',
    criterion: 'Bersih, pisau tajam, kabel kondisi baik',
  },
  {
    id: 'ta-fg-16',
    section: 'fasilitas_gedung',
    no: 16,
    item: 'Peralatan masak (panci, penggorengan)',
    criterion: 'Bersih, bagian bawah dan samping tidak berkerak hitam',
  },
  {
    id: 'ta-fg-17',
    section: 'fasilitas_gedung',
    no: 17,
    item: 'Hot Trolly',
    criterion: 'Bersih, tidak ada binatang, suhu tercapai, kabel kondisi baik',
  },
  {
    id: 'ta-fg-18',
    section: 'fasilitas_gedung',
    no: 18,
    item: 'Nampan',
    criterion: 'Bersih, tidak ada bekas makanan kering yang menempel',
  },
  {
    id: 'ta-fg-19',
    section: 'fasilitas_gedung',
    no: 19,
    item: 'Water Boiler',
    criterion: 'Kondisi baik, instalasi kabel kondisi baik',
  },
  {
    id: 'ta-fg-20',
    section: 'fasilitas_gedung',
    no: 20,
    item: 'Kipas Angin',
    criterion: 'Bersih, tidak ada jelaga yang menempel, kondisi kabel baik',
  },
  {
    id: 'ta-fg-21',
    section: 'fasilitas_gedung',
    no: 21,
    item: 'Chiller',
    criterion: 'Bersih, tidak ada jamur pada list karet, tidak ada bunga es',
  },
  {
    id: 'ta-fg-22',
    section: 'fasilitas_gedung',
    no: 22,
    item: 'Mixer',
    criterion: 'Bersih, tidak ada sisa makanan yg menempel, kondisi kabel baik',
  },
  {
    id: 'ta-fg-23',
    section: 'fasilitas_gedung',
    no: 23,
    item: 'Oven',
    criterion: 'Bersih, tidak ada minyak yg menempel, tidak ada kerak pada tatakannya',
  },
  {
    id: 'ta-fg-24',
    section: 'fasilitas_gedung',
    no: 24,
    item: 'Insect Killer',
    criterion:
      'Lampu masih menyala, tempat insect mati bersih, tidak tersisa bangkainya, kabel kondisi baik (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-fg-25',
    section: 'fasilitas_gedung',
    no: 25,
    item: 'Diswashing Machine',
    criterion: 'Bersih, suhu mesin sesuai standar, kondisi kelistrikan baik',
  },
  {
    id: 'ta-fg-26',
    section: 'fasilitas_gedung',
    no: 26,
    item: 'Water Heater',
    criterion: 'Bersih, suhu mesin sesuai standar, kondisi kelistrikan baik',
  },
  {
    id: 'ta-fg-27',
    section: 'fasilitas_gedung',
    no: 27,
    item: 'RO',
    criterion: 'Bersih, kondisi air sesuai standar, tidak ada genangan di sekitar mesin',
  },
  {
    id: 'ta-fg-28',
    section: 'fasilitas_gedung',
    no: 28,
    item: 'Handsanitizer',
    criterion: 'Handsanitizer wajib terlabel BUD (tidak kadaluarsa)',
  },
  {
    id: 'ta-fg-29',
    section: 'fasilitas_gedung',
    no: 29,
    item: 'Furniture dalam keadaan baik',
    criterion:
      'Kursi, meja, lemari dan furniture lainnya tidak ada dalam keadaan cacat (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-fg-30',
    section: 'fasilitas_gedung',
    no: 30,
    item: 'Tempat sampah',
    criterion: 'Bersih, tidak berbau, tidak ada lindi, tidak ada pest dan terpilah sesuai peraturan',
  },
  {
    id: 'ta-fg-31',
    section: 'fasilitas_gedung',
    no: 31,
    item: 'Melakukan pemilahan sampah',
    criterion: 'Melakukan pemilahan sampah sesuai jenisnya (Organik, anorganik/daur ulang, dan residu)',
  },
  {
    id: 'ta-fg-32',
    section: 'fasilitas_gedung',
    no: 32,
    item: 'Kebersihan Ruangan',
    criterion:
      'Tidak ada sampah (bekas kemasan, bekas potongan bahan makanan) yang berserak di lantai termasuk kolong dan furniture',
  },
  {
    id: 'ta-fg-33',
    section: 'fasilitas_gedung',
    no: 33,
    item: 'Tidak ada temuan pest',
    criterion:
      'Tidak ada temuan baik kotoran atau tanda-tanda pest (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-fg-34',
    section: 'fasilitas_gedung',
    no: 34,
    item: 'Ventilasi dan sirkulasi udara ruang',
    criterion:
      'Ruang tidak pengap, sirkulasi udara baik, tidak ada bau tidak sedap yang menetap (item tambahan)',
    isAddedItem: true,
  },

  // =========================================================================
  // 2. UTILITAS (12)
  // =========================================================================
  {
    id: 'ta-ut-01',
    section: 'utilitas',
    no: 1,
    item: 'Lampu Downlight',
    criterion:
      'Lampu menyala, dan tidak tertutup minyak/jelaga (bila ada kerusakan memberikan bukti tindak lanjut perbaikan)',
  },
  {
    id: 'ta-ut-02',
    section: 'utilitas',
    no: 2,
    item: 'Kabel listrik',
    criterion:
      'Kondisi pengkabelan baik, tidak ada yg terkelupas dan kendor (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-ut-03',
    section: 'utilitas',
    no: 3,
    item: 'Stop kontak',
    criterion:
      'Kondisi baik, tidak ada yg terbuka dari dinding (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-ut-04',
    section: 'utilitas',
    no: 4,
    item: 'Selang gas (bocor / tidak)',
    criterion:
      'Kondisi baik, tidak longgar, tidak ada yg bocor (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-ut-05',
    section: 'utilitas',
    no: 5,
    item: 'Bau gas',
    criterion:
      'Tidak ada bau gas yg muncul baik di gudang LPG atau sekitar kompor (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-ut-06',
    section: 'utilitas',
    no: 6,
    item: 'Saluran air',
    criterion:
      'Air berjalan lancar, tidak ada sampah (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-ut-07',
    section: 'utilitas',
    no: 7,
    item: 'Warna api',
    criterion:
      'Warna biru, burner bersih, bebas dari kerak (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-ut-08',
    section: 'utilitas',
    no: 8,
    item: 'Sensor Gas',
    criterion:
      'Berfungsi (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-ut-09',
    section: 'utilitas',
    no: 9,
    item: 'Pipa Gas',
    criterion:
      'Tidak ada yang bocor dan berkarat (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-ut-10',
    section: 'utilitas',
    no: 10,
    item: 'Panel',
    criterion:
      'Kabel tersusun rapi, kondisi tidak panas (ukur dengan alat yg tepat) (bila ada kerusakan memberikan bukti tindak lanjut perbaikan perminggu)',
  },
  {
    id: 'ta-ut-11',
    section: 'utilitas',
    no: 11,
    item: 'Tanda Bahaya / Warning Keselamatan',
    criterion: 'Terdapat tanda/Rambu Keselamatan di area tenant',
  },
  {
    id: 'ta-ut-12',
    section: 'utilitas',
    no: 12,
    item: 'Grounding / pembumian instalasi listrik',
    criterion:
      'Sistem pembumian instalasi listrik berfungsi baik dan telah diuji secara berkala (item tambahan)',
    isAddedItem: true,
  },

  // =========================================================================
  // 3. PROTEKSI KEBAKARAN (13)
  // =========================================================================
  {
    id: 'ta-pk-01',
    section: 'proteksi_kebakaran',
    no: 1,
    item: 'Tersedia APAR',
    criterion: 'Tenant memiliki APAR minimal kelas C dan tidak expired',
  },
  {
    id: 'ta-pk-02',
    section: 'proteksi_kebakaran',
    no: 2,
    item: 'Petugas telah mengetahui letak APAR dan cara penggunaannya',
    criterion: 'Setiap petugas menunjuk letak APAR terdekat dan memperagakan cara penggunaan APAR',
  },
  {
    id: 'ta-pk-03',
    section: 'proteksi_kebakaran',
    no: 3,
    item: 'Petugas telah memahami tindakan yang harus dilakukan ketika terjadi kebakaran',
    criterion: 'Petugas melakukan tindakan RACE',
  },
  {
    id: 'ta-pk-04',
    section: 'proteksi_kebakaran',
    no: 4,
    item: 'Kitchen Fire Suppression',
    criterion: 'Terdapat fasilitas alat Fire Suppression',
  },
  {
    id: 'ta-pk-05',
    section: 'proteksi_kebakaran',
    no: 5,
    item: 'Gas Detector',
    criterion: 'Terdapat fasilitas alat pendeteksi gas',
  },
  {
    id: 'ta-pk-06',
    section: 'proteksi_kebakaran',
    no: 6,
    item: 'Smoke Detector',
    criterion: 'Terdapat smoke detektor dan dalam keadaan bersih',
  },
  {
    id: 'ta-pk-07',
    section: 'proteksi_kebakaran',
    no: 7,
    item: 'Sprinkle',
    criterion: 'Terdapat sprinkle dan dalam keadaan bersih',
  },
  {
    id: 'ta-pk-08',
    section: 'proteksi_kebakaran',
    no: 8,
    item: 'Petugas telah memahami rambu-rambu yang ada di lingkungan',
    criterion:
      'a. Jalur Evakuasi; b. Restricted Area (Area Terbatas); c. Titik Kumpul; d. Rambu Kewaspadaan',
  },
  {
    id: 'ta-pk-09',
    section: 'proteksi_kebakaran',
    no: 9,
    item: 'Petugas telah dilengkapi dengan Alat Pelindung Diri sesuai dengan pekerjaannya',
    criterion: 'Petugas tenant menggunakan APD yang sesuai dengan jenis pekerjaan',
  },
  {
    id: 'ta-pk-10',
    section: 'proteksi_kebakaran',
    no: 10,
    item: 'Petugas sudah mematuhi untuk tidak merokok di lingkungan Rumah Sakit',
    criterion: 'Terdapat aturan larang merokok di area Tenant',
  },
  {
    id: 'ta-pk-11',
    section: 'proteksi_kebakaran',
    no: 11,
    item: 'P3K',
    criterion: 'Isi P3K sesuai dengan tipe kotak P3K',
  },
  {
    id: 'ta-pk-12',
    section: 'proteksi_kebakaran',
    no: 12,
    item: 'Jalur evakuasi tidak terhalang',
    criterion:
      'Jalur evakuasi dan akses menuju APAR tidak terhalang barang, rak, atau furniture (item tambahan)',
    isAddedItem: true,
  },
  {
    id: 'ta-pk-13',
    section: 'proteksi_kebakaran',
    no: 13,
    item: 'Indikator tekanan APAR',
    criterion: 'Jarum indikator tekanan APAR berada pada posisi hijau (siap pakai) (item tambahan)',
    isAddedItem: true,
  },

  // =========================================================================
  // 4. KEAMANAN (6)
  // =========================================================================
  {
    id: 'ta-km-01',
    section: 'keamanan',
    no: 1,
    item: 'Identitas setiap petugas tenant tersedia, masih berlaku dan terlapor ke bagian FMSGA',
    criterion:
      'Melaporkan update nama dan jumlah karyawan kepada FMSGA 1 bulan sekali (termasuk yang melakukan backup dari HO / Cabang tenant lainnya)',
  },
  {
    id: 'ta-km-02',
    section: 'keamanan',
    no: 2,
    item: 'Petugas tenant menggunakan ID card',
    criterion:
      'Selama di area RS Mayapada Kuningan petugas wajib menggunakan ID Card (baik di area depan publik maupun dapur tenant)',
  },
  {
    id: 'ta-km-03',
    section: 'keamanan',
    no: 3,
    item: 'Penggunaan ID card visitor pada setiap tamu yang berkunjung ke tenant',
    criterion:
      'Setiap tamu atau karyawan yang tidak terdaftar sebagai karyawan di tenant Rumah Sakit Mayapada (HO Tenant, pihak ketiga tenant, dan pihak luar lainnya) yang masuk ke wilayah Rumah Sakit wajib menukar ID Card menjadi ID Visitor',
  },
  {
    id: 'ta-km-04',
    section: 'keamanan',
    no: 4,
    item: 'Barang keluar dan masuk tenant terlapor kepada security',
    criterion: 'Proses barang keluar dan masuk tenant terlapor kepada security melalui loading dock',
  },
  {
    id: 'ta-km-05',
    section: 'keamanan',
    no: 5,
    item: 'Tidak ditemukan barang mencurigakan atau tidak dikenal',
    criterion: 'Area tenant bebas dari barang mencurigakan atau tidak dikenal',
  },
  {
    id: 'ta-km-06',
    section: 'keamanan',
    no: 6,
    item: 'CCTV area tenant berfungsi baik',
    criterion:
      'CCTV terpasang, aktif merekam, dan gambar dapat ditinjau ulang bila diperlukan (item tambahan)',
    isAddedItem: true,
  },

  // =========================================================================
  // 5. PENGELOLAAN BAHAN BERBAHAYA DAN BERACUN (B3) (11)
  // =========================================================================
  {
    id: 'ta-b3-01',
    section: 'pengelolaan_b3',
    no: 1,
    item: 'Mengetahui B3 yang ada di area tenant',
    criterion: 'Semua petugas mengetahui B3 yang disimpan di area kerjanya',
  },
  {
    id: 'ta-b3-02',
    section: 'pengelolaan_b3',
    no: 2,
    item: 'Mengetahui sifat bahaya dari bahan B3 yang disimpan',
    criterion: 'Semua petugas mengetahui sifat bahaya B3 yang disimpan di area kerjanya',
  },
  {
    id: 'ta-b3-03',
    section: 'pengelolaan_b3',
    no: 3,
    item: 'Penyimpanan bahan berbahaya sudah sesuai',
    criterion:
      'Tempat penyimpanan bahan berbahaya sesuai dengan prosedur (diletakkan di lemari khusus, tidak dicampur dengan bahan makanan)',
  },
  {
    id: 'ta-b3-04',
    section: 'pengelolaan_b3',
    no: 4,
    item: 'Mengetahui cara penggunaan bahan berbahaya',
    criterion: 'Semua petugas telah mengetahui cara penggunaan bahan berbahaya secara aman',
  },
  {
    id: 'ta-b3-05',
    section: 'pengelolaan_b3',
    no: 5,
    item: 'Mengetahui prosedur jika terjadi tumpahan bahan berbahaya B3',
    criterion: 'Semua petugas telah mengetahui prosedur jika terjadi tumpahan bahan berbahaya B3',
  },
  {
    id: 'ta-b3-06',
    section: 'pengelolaan_b3',
    no: 6,
    item: 'Mengetahui prosedur jika terjadi kontaminasi bahan berbahaya',
    criterion: 'Semua petugas telah mengetahui prosedur jika terjadi kontaminasi paparan bahan berbahaya B3',
  },
  {
    id: 'ta-b3-07',
    section: 'pengelolaan_b3',
    no: 7,
    item: 'Kemasan bahan berbahaya yang ada di area kerja terpasang simbol / label B3',
    criterion:
      'Semua kemasan bahan berbahaya yang disimpan di area kerja sudah terpasang simbol / label B3',
  },
  {
    id: 'ta-b3-08',
    section: 'pengelolaan_b3',
    no: 8,
    item: 'Mengetahui alur pelaporan jika terjadi kontaminasi atau tumpahan bahan berbahaya',
    criterion:
      'Semua staf tenant mengetahui alur pelaporan jika terjadi kontaminasi atau tumpahan bahan berbahaya B3',
  },
  {
    id: 'ta-b3-09',
    section: 'pengelolaan_b3',
    no: 9,
    item: 'Melampirkan MSDS (Material Safety Data Sheet)',
    criterion: 'Tenant wajib melampirkan MSDS dari bahan B3 yang disimpan di area tenant',
  },
  {
    id: 'ta-b3-10',
    section: 'pengelolaan_b3',
    no: 10,
    item: 'Bahan B3 sesuai dengan daftar inventaris',
    criterion:
      'Jumlah dan merek B3 yang disimpan harus sesuai dengan daftar inventaris yang dibuat oleh tenant; bila ada perubahan merek atau penambahan kuantitas wajib melapor ke FMSGA',
  },
  {
    id: 'ta-b3-11',
    section: 'pengelolaan_b3',
    no: 11,
    item: 'Ventilasi tempat penyimpanan B3',
    criterion:
      'Tempat penyimpanan B3 memiliki ventilasi yang baik dan terhindar dari sumber panas/api (item tambahan)',
    isAddedItem: true,
  },

  // =========================================================================
  // 6. PENANGANAN KEDARURATAN DAN BENCANA (5)
  // =========================================================================
  {
    id: 'ta-kb-01',
    section: 'kedaruratan_bencana',
    no: 1,
    item: 'Semua petugas memahami kemungkinan bencana yang akan terjadi',
    criterion: 'Petugas tenant dapat menjelaskan terkait bencana',
  },
  {
    id: 'ta-kb-02',
    section: 'kedaruratan_bencana',
    no: 2,
    item: 'Tenant telah memahami peran dan tugas saat terjadi bencana di Rumah Sakit',
    criterion: 'Wawancara petugas tenant terkait peran dan tugas tim tanggap darurat',
  },
  {
    id: 'ta-kb-03',
    section: 'kedaruratan_bencana',
    no: 3,
    item: 'Petugas Tenant telah memahami kode-kode kedaruratan',
    criterion:
      'Dapat menyebutkan: a. Kode Merah (Red Code); b. Kode Biru (Blue Code); c. Kode Pink (Pink Code); d. Kode Hitam (Black Code); e. Kode Abu-abu (Grey Code); f. Kode Ungu (Purple Code); g. Kode Kuning (Yellow Code); h. Kode Hijau (Green Code)',
  },
  {
    id: 'ta-kb-04',
    section: 'kedaruratan_bencana',
    no: 4,
    item: 'Semua petugas memahami jalur evakuasi dan titik kumpul saat terjadi bencana',
    criterion: 'Petugas tenant dapat menjelaskan terkait jalur evakuasi dan titik kumpul saat terjadi bencana',
  },
  {
    id: 'ta-kb-05',
    section: 'kedaruratan_bencana',
    no: 5,
    item: 'Petugas mengetahui nomor/kode panggilan darurat internal Rumah Sakit',
    criterion:
      'Petugas dapat menyebutkan nomor ekstensi/kode panggilan darurat serta cara mengaktifkan alarm/code saat kondisi darurat (item tambahan)',
    isAddedItem: true,
  },

  // =========================================================================
  // 7. PELATIHAN (2)
  // =========================================================================
  {
    id: 'ta-pl-01',
    section: 'pelatihan',
    no: 1,
    item: 'Petugas telah diberikan pelatihan / training',
    criterion:
      'Seluruh karyawan yang terdaftar bekerja di tenant Mayapada Hospital Kuningan wajib mengikuti training terkait MFK',
  },
  {
    id: 'ta-pl-02',
    section: 'pelatihan',
    no: 2,
    item: 'Pelatihan penyegaran (refreshment training)',
    criterion:
      'Dilakukan minimal 1 tahun sekali dan terdokumentasi dengan bukti sertifikat/absensi (item tambahan)',
    isAddedItem: true,
  },

  // =========================================================================
  // 8. LAIN-LAIN (10)
  // =========================================================================
  {
    id: 'ta-ll-01',
    section: 'lain_lain',
    no: 1,
    item: 'Peralatan listrik dimatikan setelah kegiatan / operasional selesai',
    criterion: 'Kondisi wajib tercabut dari stop kontak',
  },
  {
    id: 'ta-ll-02',
    section: 'lain_lain',
    no: 2,
    item: 'Jam buka 07.00 - 21.00',
    criterion:
      'Selalu buka dan tutup di jam yang sudah disepakati (sesuai PKS). Public Holiday atau hari keagamaan jam 10.00 - 18.00 (di luar jam tersebut wajib memberitahukan kepada FMSGA)',
  },
  {
    id: 'ta-ll-03',
    section: 'lain_lain',
    no: 3,
    item: 'Buka setiap hari',
    criterion: 'Tenant selalu buka setiap hari, bila tutup wajib memberitahu kepada FMSGA',
  },
  {
    id: 'ta-ll-04',
    section: 'lain_lain',
    no: 4,
    item: 'Struk Pembelian',
    criterion: 'Selalu melampirkan struk kepada pembeli',
  },
  {
    id: 'ta-ll-05',
    section: 'lain_lain',
    no: 5,
    item: 'Melakukan pembersihan dan perapihan setiap hari',
    criterion:
      'Memiliki kartu monitoring pembersihan (kartu monitoring didokumentasikan) dan dibuktikan dengan hasil kebersihan di area tenant',
  },
  {
    id: 'ta-ll-06',
    section: 'lain_lain',
    no: 6,
    item: 'Pembayaran menyediakan cashless dan QRIS',
    criterion: 'Tersedia metode pembayaran non-tunai (cashless) dan QRIS',
  },
  {
    id: 'ta-ll-07',
    section: 'lain_lain',
    no: 7,
    item: 'Ketersediaan stok barang',
    criterion: 'Tidak ada menu kosong / slot kosong pada area tenant',
  },
  {
    id: 'ta-ll-08',
    section: 'lain_lain',
    no: 8,
    item: 'Melakukan perbaikan dari hasil temuan',
    criterion:
      'Perbaikan temuan maksimal 2 minggu setelah kunjungan dilakukan dan sebelum lewat bulan temuan',
  },
  {
    id: 'ta-ll-09',
    section: 'lain_lain',
    no: 9,
    item: 'Tenant mendukung program ramah lingkungan',
    criterion:
      'Pembatasan penggunaan kemasan plastik sekali pakai (mengganti plastik dengan paper bag atau bahan ramah lingkungan lainnya)',
  },
  {
    id: 'ta-ll-10',
    section: 'lain_lain',
    no: 10,
    item: 'Ergonomi area kerja',
    criterion:
      'Tinggi meja/kursi kerja, penataan alat, dan teknik pengangkatan beban manual sesuai prinsip ergonomi untuk mencegah kelelahan dan cedera muskuloskeletal petugas (item tambahan)',
    isAddedItem: true,
  },
];

export interface TenantAuditWeekSummary {
  week: TenantAuditWeekKey;
  sCount: number;
  tsCount: number;
  naCount: number;
  filled: number;
  pct: number;
}

export interface TenantAuditSectionStat {
  section: TenantAuditSectionId;
  totalItems: number;
  sMarks: number;
  tsMarks: number;
  naMarks: number;
  itemsWithTs: number;
  pct: number;
}

export interface TenantAuditComplianceSummary {
  totalItems: number;
  totalSMarks: number;
  totalTsMarks: number;
  totalNaMarks: number;
  totalApplicableMarks: number;
  totalFilledMarks: number;
  itemsWithTs: number;
  activeWeeks: number;
  pct: number;
  weekStats: Record<TenantAuditWeekKey, TenantAuditWeekSummary>;
  sectionStats: Record<TenantAuditSectionId, TenantAuditSectionStat>;
}

export function computeTenantAuditCompliance(
  entries: TenantAuditItemEntry[]
): TenantAuditComplianceSummary {
  const entryMap = new Map(entries.map((e) => [e.id, e]));

  const weekStats: Record<TenantAuditWeekKey, TenantAuditWeekSummary> = {
    w1: { week: 'w1', sCount: 0, tsCount: 0, naCount: 0, filled: 0, pct: 100 },
    w2: { week: 'w2', sCount: 0, tsCount: 0, naCount: 0, filled: 0, pct: 100 },
    w3: { week: 'w3', sCount: 0, tsCount: 0, naCount: 0, filled: 0, pct: 100 },
    w4: { week: 'w4', sCount: 0, tsCount: 0, naCount: 0, filled: 0, pct: 100 },
  };

  const sectionStats = Object.fromEntries(
    TENANT_AUDIT_SECTIONS.map((s) => [
      s.id,
      {
        section: s.id,
        totalItems: 0,
        sMarks: 0,
        tsMarks: 0,
        naMarks: 0,
        itemsWithTs: 0,
        pct: 100,
      },
    ])
  ) as Record<TenantAuditSectionId, TenantAuditSectionStat>;

  let totalSMarks = 0;
  let totalTsMarks = 0;
  let totalNaMarks = 0;
  let itemsWithTs = 0;

  for (const tpl of TENANT_AUDIT_TEMPLATE_ITEMS) {
    const entry = entryMap.get(tpl.id);
    const sec = sectionStats[tpl.section];
    sec.totalItems += 1;

    let itemHasTs = false;
    for (const wk of ['w1', 'w2', 'w3', 'w4'] as TenantAuditWeekKey[]) {
      const mark: TenantAuditMark = entry ? entry[wk] : '';
      if (mark === 'S') {
        totalSMarks += 1;
        sec.sMarks += 1;
        weekStats[wk].sCount += 1;
        weekStats[wk].filled += 1;
      } else if (mark === 'TS') {
        totalTsMarks += 1;
        sec.tsMarks += 1;
        weekStats[wk].tsCount += 1;
        weekStats[wk].filled += 1;
        itemHasTs = true;
      } else if (mark === 'NA') {
        totalNaMarks += 1;
        sec.naMarks += 1;
        weekStats[wk].naCount += 1;
        weekStats[wk].filled += 1;
      }
    }
    if (itemHasTs) {
      itemsWithTs += 1;
      sec.itemsWithTs += 1;
    }
  }

  let activeWeeks = 0;
  for (const wk of ['w1', 'w2', 'w3', 'w4'] as TenantAuditWeekKey[]) {
    const ws = weekStats[wk];
    if (ws.filled > 0) {
      activeWeeks += 1;
      const applicable = ws.sCount + ws.tsCount;
      ws.pct = applicable > 0 ? Math.round((ws.sCount / applicable) * 100) : 100;
    } else {
      ws.pct = 100;
    }
  }

  for (const sec of TENANT_AUDIT_SECTIONS) {
    const st = sectionStats[sec.id];
    const applicable = st.sMarks + st.tsMarks;
    st.pct = applicable > 0 ? Math.round((st.sMarks / applicable) * 100) : 100;
  }

  const totalApplicableMarks = totalSMarks + totalTsMarks;
  const totalFilledMarks = totalSMarks + totalTsMarks + totalNaMarks;
  const pct = totalApplicableMarks > 0 ? Math.round((totalSMarks / totalApplicableMarks) * 100) : 100;

  return {
    totalItems: TENANT_AUDIT_TEMPLATE_ITEMS.length,
    totalSMarks,
    totalTsMarks,
    totalNaMarks,
    totalApplicableMarks,
    totalFilledMarks,
    itemsWithTs,
    activeWeeks,
    pct,
    weekStats,
    sectionStats,
  };
}

export interface TenantAuditWeekProgress {
  week: TenantAuditWeekKey;
  filled: number;
  total: number;
  complete: boolean;
  completedAt?: string;
}

/** Kemajuan pengisian per minggu satu dokumen audit tenant (satu dokumen
 *  per tenant per bulan, berisi W1-W4). Minggu selesai bila tanggal
 *  selesainya tercatat saat simpan, atau (dokumen lama) seluruh item
 *  minggu itu terisi. */
export function tenantAuditWeekProgress(
  data: TenantAuditFormData
): Record<TenantAuditWeekKey, TenantAuditWeekProgress> {
  const comp = computeTenantAuditCompliance(data.items);
  const total = comp.totalItems;
  const out = {} as Record<TenantAuditWeekKey, TenantAuditWeekProgress>;
  for (const wk of TENANT_AUDIT_WEEKS) {
    const filled = comp.weekStats[wk.key].filled;
    const completedAt = data.weekCompletedAt?.[wk.key];
    out[wk.key] = {
      week: wk.key,
      filled,
      total,
      complete: Boolean(completedAt) || (total > 0 && filled >= total),
      completedAt,
    };
  }
  return out;
}

/** Minggu pertama yang belum selesai; null bila W1-W4 tuntas semua. */
export function tenantAuditNextWeek(
  data: TenantAuditFormData
): TenantAuditWeekKey | null {
  const progress = tenantAuditWeekProgress(data);
  for (const wk of TENANT_AUDIT_WEEKS) {
    if (!progress[wk.key].complete) return wk.key;
  }
  return null;
}

export function buildChecklistItemsFromTenantAudit(data: TenantAuditFormData): ChecklistItem[] {
  const entryMap = new Map(data.items.map((e) => [e.id, e]));
  return TENANT_AUDIT_TEMPLATE_ITEMS.map((tpl) => {
    const entry = entryMap.get(tpl.id);
    const marks = entry ? [entry.w1, entry.w2, entry.w3, entry.w4].filter(Boolean) : [];
    const hasTs = marks.includes('TS');
    const allNa = marks.length > 0 && marks.every((m) => m === 'NA');
    const noteParts: string[] = [];
    if (allNa) noteParts.push('Tidak Tersedia (N/A)');
    if (entry?.temuan?.trim()) noteParts.push(`Temuan: ${entry.temuan.trim()}`);
    if (entry?.rencanaTindakLanjut?.trim()) {
      noteParts.push(`RTL: ${entry.rencanaTindakLanjut.trim()}`);
    }
    return {
      id: tpl.id,
      label: `${tpl.no}. ${tpl.item}`,
      checked: !hasTs,
      ...(allNa ? { answer: 'NA' as const } : {}),
      note: noteParts.length > 0 ? noteParts.join(' · ') : undefined,
    };
  });
}

export function createDefaultTenantAuditData(
  namaTenant = '',
  lokasiTenant = 'Area Tenant & Kafetaria Lower Ground',
  periodeAudit = 'Desember 2026',
  namaPicTenant = ''
): TenantAuditFormData {
  const today = new Date().toISOString().slice(0, 10);
  return {
    namaTenant,
    periodeAudit,
    namaPicTenant,
    lokasiTenant,
    weekDates: {
      w1: today,
      w2: '',
      w3: '',
      w4: '',
    },
    items: TENANT_AUDIT_TEMPLATE_ITEMS.map((tpl) => ({
      id: tpl.id,
      section: tpl.section,
      w1: 'S',
      w2: '',
      w3: '',
      w4: '',
      temuan: '',
      rencanaTindakLanjut: '',
    })),
    parafPjTenant: { w1: '', w2: '', w3: '', w4: '' },
    parafFms: { w1: '', w2: '', w3: '', w4: '' },
    parafGa: { w1: '', w2: '', w3: '', w4: '' },
    parafK3l: { w1: '', w2: '', w3: '', w4: '' },
    catatanTambahan: '',
    pelaksanaFms: 'Selamet Efendi',
    pelaksanaGa: 'Uli Puspita Sari',
    pelaksanaK3l: 'Dedi Handoko',
    menyetujuiKadept: 'Suwari',
  };
}

export function resolveTenantAuditData(record: HseRecord): TenantAuditFormData {
  if (record.tenantAuditData && record.tenantAuditData.items.length > 0) {
    return record.tenantAuditData;
  }
  const fallback = createDefaultTenantAuditData(
    record.title,
    record.location,
    record.date.slice(0, 7),
    ''
  );
  if (record.notes) {
    fallback.catatanTambahan = record.notes;
  }
  return fallback;
}

export function createSeedTenantAuditCompliant(): TenantAuditFormData {
  const data = createDefaultTenantAuditData(
    'Tahta Coffee',
    'Area Tenant Lobi Lantai 1',
    'November 2026',
    'Rina Kartika'
  );
  data.weekDates = {
    w1: '2026-11-05',
    w2: '2026-11-12',
    w3: '2026-11-19',
    w4: '2026-11-25',
  };
  data.items = TENANT_AUDIT_TEMPLATE_ITEMS.map((tpl) => ({
    id: tpl.id,
    section: tpl.section,
    w1: 'S',
    w2: 'S',
    w3: 'S',
    w4: 'S',
    temuan: '',
    rencanaTindakLanjut: '',
  }));
  data.parafPjTenant = { w1: 'Rina K.', w2: 'Rina K.', w3: 'Rina K.', w4: 'Rina K.' };
  data.parafFms = { w1: 'Selamet', w2: 'Selamet', w3: 'Selamet', w4: 'Selamet' };
  data.parafGa = { w1: 'Uli P.', w2: 'Uli P.', w3: 'Uli P.', w4: 'Uli P.' };
  data.parafK3l = { w1: 'Dedi H.', w2: 'Dedi H.', w3: 'Dedi H.', w4: 'Dedi H.' };
  data.catatanTambahan =
    'Seluruh 93 indikator keselamatan fasilitas, utilitas, proteksi kebakaran, keamanan, B3, kedaruratan, pelatihan MFK, dan kepatuhan operasional Tahta Coffee terpenuhi konsisten pada supervisi Week 1–4.';
  return data;
}

export function createSeedTenantAuditCafeteriaFindings(): TenantAuditFormData {
  const data = createDefaultTenantAuditData(
    'Aerofood ACS',
    'Area Dapur & Gizi Lower Ground',
    'Desember 2026',
    'Hendra Wijaya'
  );
  data.weekDates = {
    w1: '2026-12-01',
    w2: '2026-12-08',
    w3: '',
    w4: '',
  };

  const findingOverrides: Record<
    string,
    { w1: TenantAuditMark; w2: TenantAuditMark; temuan: string; rtl: string }
  > = {
    'ta-fg-06': {
      w1: 'TS',
      w2: 'S',
      temuan: 'Terdapat akumulasi tipis minyak pada filter exhaust hood dapur utama.',
      rtl: 'Pembersihan & degreasing filter exhaust hood selesai 07/12/2026 (bukti foto terlampir).',
    },
    'ta-fg-08': {
      w1: 'TS',
      w2: 'TS',
      temuan: 'Grease trap area pencucian mulai menumpuk lemak pada sekat penyaring.',
      rtl: 'Jadwal pengurasan grease trap ditingkatkan 2x/minggu; target tuntas maksimal 15/12/2026 (2 minggu).',
    },
    'ta-pk-13': {
      w1: 'S',
      w2: 'TS',
      temuan: 'Jarum tekanan APAR 3 kg area dapur panas mendekati batas bawah zona hijau.',
      rtl: 'Koordinasi isi ulang / penggantian tabung cadangan bersama tim HSE maksimal 18/12/2026.',
    },
    'ta-ll-05': {
      w1: 'TS',
      w2: 'S',
      temuan: 'Kartu monitoring pembersihan harian area persiapan belum terisi pada shift sore.',
      rtl: 'Briefing PIC tenant & pemasangan kartu monitoring baru di dinding dapur (selesai 06/12/2026).',
    },
  };

  data.items = TENANT_AUDIT_TEMPLATE_ITEMS.map((tpl) => {
    const ov = findingOverrides[tpl.id];
    return {
      id: tpl.id,
      section: tpl.section,
      w1: ov ? ov.w1 : 'S',
      w2: ov ? ov.w2 : 'S',
      w3: '',
      w4: '',
      temuan: ov?.temuan ?? '',
      rencanaTindakLanjut: ov?.rtl ?? '',
    };
  });

  data.parafPjTenant = { w1: 'Hendra W.', w2: 'Hendra W.', w3: '', w4: '' };
  data.parafFms = { w1: 'Selamet', w2: 'Selamet', w3: '', w4: '' };
  data.parafGa = { w1: 'Uli P.', w2: 'Uli P.', w3: '', w4: '' };
  data.parafK3l = { w1: 'Dedi H.', w2: 'Dedi H.', w3: '', w4: '' };
  data.catatanTambahan =
    '2 temuan Week 1 (exhaust hood & kartu monitoring pembersihan) telah ditindaklanjuti dan terverifikasi Sesuai pada Week 2. Sisa 2 temuan (grease trap & indikator tekanan APAR) dalam monitoring batas waktu perbaikan maksimal 2 minggu.';
  return data;
}
