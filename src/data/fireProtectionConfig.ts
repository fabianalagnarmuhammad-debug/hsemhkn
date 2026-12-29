import type { ChecklistItem, HseRecord } from '../types/hse';

export type FireChecklistCategoryKey =
  | 'fsra'
  | 'mcfa_check'
  | 'jalur_evakuasi'
  | 'titik_kumpul'
  | 'tangga_darurat'
  | 'emergency_call_lift'
  | 'kotak_k3_check'
  | 'mkkg_audit';

export interface FireChecklistItemTemplate {
  id: string;
  shortLabel: string;
  label: string;
  criterion: string;
}

export interface FireChecklistCategoryConfig {
  key: FireChecklistCategoryKey;
  subCategory: string;
  legacyMatches?: RegExp[];
  title: string;
  shortTitle: string;
  subtitle: string;
  codePrefix: string;
  documentRefLabel: string;
  documentRefPlaceholder: string;
  defaultLocations: string[];
  items: FireChecklistItemTemplate[];
}

export const FIRE_TRAINING_SUBCATEGORY = 'Pelatihan Penanggulangan Kebakaran';

export const FIRE_TRAINING_TYPES = [
  'Pelatihan APAR',
  'Pelatihan Hydrant',
  'Pelatihan APAR & Hydrant',
] as const;

export type FireTrainingType = (typeof FIRE_TRAINING_TYPES)[number];

export const FIRE_CHECKLIST_CONFIGS: Record<FireChecklistCategoryKey, FireChecklistCategoryConfig> = {
  fsra: {
    key: 'fsra',
    subCategory: 'Pengkajian Risiko Kebakaran (FSRA)',
    legacyMatches: [/fsra|risiko kebakaran/i],
    title: 'Pengkajian Risiko Kebakaran (Checklist FSRA)',
    shortTitle: 'Checklist FSRA',
    subtitle: '',
    codePrefix: 'FSRA',
    documentRefLabel: 'Periode / No. Dokumen FSRA',
    documentRefPlaceholder: 'Contoh: FSRA-MHKN-Q4-2026',
    defaultLocations: [
      'Instalasi Gawat Darurat (IGD) & Lobi Utama Lt. 1',
      'Ruang Utility, Genset, Panel Listrik & Pompa Basement',
      'Instalasi Bedah Sentral (OK) & CSSD Lt. 1–2',
      'ICU, NICU/PICU & Cathlab Lt. 6',
      'Rawat Inap Lantai 5–8 & Ruang Gas Medis',
      'Dapur Gizi, Kantin & Area Tenant Lower Ground',
      'Farmasi, Gudang B3 & Laboratorium Lt. 2',
      'Area Renovasi / Konstruksi (PCRA & Hot Work)',
    ],
    items: [
      {
        id: 'fsra-1',
        shortLabel: 'Pengendalian Sumber Panas & Listrik',
        label: 'Instalasi listrik, panel distribusi, stop kontak, dan peralatan listrik bebas beban berlebih (overload) serta tidak ada kabel terkelupas',
        criterion: 'Bebas kabel serabut/sambungan liar, panel tertutup & berlabel',
      },
      {
        id: 'fsra-2',
        shortLabel: 'Penyimpanan Bahan Mudah Terbakar & B3',
        label: 'Bahan mudah terbakar (alkohol, reagen, pelarut, kertas/kardus) tersimpan rapi jauh dari sumber panas dengan MSDS/SDS tersedia',
        criterion: 'Disimpan dalam lemari tahan api/area khusus dan jumlah terkendali',
      },
      {
        id: 'fsra-3',
        shortLabel: 'Keamanan Gas Medis & Oksigen',
        label: 'Tabung dan manifold oksigen/gas medis terikat rantai pengaman, bebas oli/grease, serta katup penutup darurat (zone valve) mudah diakses',
        criterion: 'Zone valve berlabel jelas dan area bebas sumber api',
      },
      {
        id: 'fsra-4',
        shortLabel: 'Kompartemenisasi & Pintu Tahan Api',
        label: 'Dinding penghalang api, fire stopping pada shaft kabel/pipa, dan pintu tahan api berfungsi menutup rapat tanpa diganjal',
        criterion: 'Door closer bekerja baik dan celah penetrasi utilitas tertutup rapat',
      },
      {
        id: 'fsra-5',
        shortLabel: 'Deteksi Dini & Sistem Alarm (MCFA)',
        label: 'Smoke detector, heat detector, manual call point, dan alarm bell terpasang sesuai luas ruangan, bersih, dan terhubung normal ke MCFA',
        criterion: 'Tidak tertutup debu/plastik/barang dan status panel MCFA normal',
      },
      {
        id: 'fsra-6',
        shortLabel: 'Kesiapan APAR, Hydrant & Sprinkler',
        label: 'APAR, Hydrant Box, dan head sprinkler tersedia sesuai kelas kebakaran, tidak terhalang, tekanan normal, dan belum kedaluwarsa',
        criterion: 'Jarak jangkau sesuai standar, clearance sprinkler minimal 45 cm',
      },
      {
        id: 'fsra-7',
        shortLabel: 'Akses Jalur Evakuasi & Rambu EXIT',
        label: 'Koridor evakuasi, pintu keluar darurat, dan lampu tanda EXIT bebas hambatan serta pencahayaan darurat menyala normal',
        criterion: 'Tidak ada troli/ranjang/barang menghalangi jalur evakuasi',
      },
      {
        id: 'fsra-8',
        shortLabel: 'Perlindungan Pasien Risiko Tinggi',
        label: 'Area pasien non-ambulatori (ICU, OK, NICU, Rawat Inap) memiliki alat bantu evakuasi (tandu, ski sheet, babevac) yang siap pakai',
        criterion: 'Jumlah alat evakuasi sesuai kapasitas tempat tidur unit',
      },
      {
        id: 'fsra-9',
        shortLabel: 'Kepatuhan Larangan Merokok & Hot Work',
        label: 'Area bebas aktivitas merokok (KDM) dan setiap pekerjaan panas (las/gerinda) dilengkapi izin kerja (PTW) serta fire watch',
        criterion: 'Zero pelanggaran KDM dan PTW aktif untuk pekerjaan berisiko api',
      },
      {
        id: 'fsra-10',
        shortLabel: 'Kesiapan Petugas Code Red Unit',
        label: 'Daftar peran tim Code Red (Helm Merah, Biru, Kuning, Putih) terpasang di unit dan staf memahami prosedur aktivasi alarm & evakuasi',
        criterion: 'Jadwal peran Code Red per shift mutakhir dan mudah dilihat',
      },
    ],
  },

  mcfa_check: {
    key: 'mcfa_check',
    subCategory: 'Inventaris & Checklist MCFA',
    legacyMatches: [/mcfa|alarm kebakaran|smoke detector/i],
    title: 'Pengujian MCFA (Master Control Fire Alarm)',
    shortTitle: 'Pengujian MCFA',
    subtitle: '',
    codePrefix: 'MCFA',
    documentRefLabel: 'Kode Panel / Loop MCFA',
    documentRefPlaceholder: 'Contoh: MHKN-MCFA-01 · Loop 1–12',
    defaultLocations: [
      'Pos Security / Ruang Kontrol FCC Lantai 1 (Panel Utama MCFA)',
      'Basement & Ruang Utility / Pompa (Zone Loop 1–2)',
      'Lantai 1 — IGD, Lobi Utama & OT (Zone Loop 3–4)',
      'Lantai 2–3 — Poliklinik, Lab, Radiologi & Farmasi (Zone Loop 5–6)',
      'Lantai 5–6 — Rawat Inap, ICU, NICU/PICU & Cathlab (Zone Loop 7–9)',
      'Lantai 7–9 & Rooftop — Rawat Inap & Chiller (Zone Loop 10–12)',
    ],
    items: [
      {
        id: 'mcfa-1',
        shortLabel: 'Status Panel Normal (0 Fault/Trouble)',
        label: 'Layar indikator Panel MCFA Utama & Repeater menunjukkan kondisi NORMAL (tidak ada lampu trouble, fault, atau supervisory aktif)',
        criterion: 'Lampu indikator hijau menyala stabil, zero fault/disable zone',
      },
      {
        id: 'mcfa-2',
        shortLabel: 'Catu Daya Utama & Baterai Backup 24V DC',
        label: 'Sumber listrik utama AC dan baterai cadangan (backup 24V DC) dalam kondisi sehat, tegangan stabil, dan charger bekerja normal',
        criterion: 'Tegangan baterai 24–27V DC dan bebas korosi terminal',
      },
      {
        id: 'mcfa-3',
        shortLabel: 'Uji Fungsi Smoke & Heat Detector',
        label: 'Detektor asap (smoke detector) dan detektor panas (heat detector) bersih, tidak tertutup benda, dan merespons saat uji sampling',
        criterion: 'LED indikator berkedip normal dan sinyal masuk tepat ke alamat zona',
      },
      {
        id: 'mcfa-4',
        shortLabel: 'Manual Call Point (Break Glass)',
        label: 'Manual Call Point (MCP) terpasang kokoh di setiap zona, kaca utuh, mudah dijangkau tanpa penghalang, dan tombol uji berfungsi',
        criterion: 'Ketinggian akses baik, bebas halangan, dan indikator jelas',
      },
      {
        id: 'mcfa-5',
        shortLabel: 'Alarm Bell, Strobe & Sounder',
        label: 'Lonceng alarm kebakaran (alarm bell), lampu strobo, dan pengumuman suara darurat (paging) terdengar dan terlihat jelas saat uji fungsi',
        criterion: 'Audibility & visibility jelas di koridor dan area pelayanan',
      },
      {
        id: 'mcfa-6',
        shortLabel: 'Interkoneksi Lift, Pressurized Fan & Exhaust',
        label: 'Kontrol modul interkoneksi MCFA ke Fireman Lift (homing), pressurized fan tangga darurat, dan damper HVAC berfungsi otomatis',
        criterion: 'Modul relay aktif sesuai skenario Code Red',
      },
      {
        id: 'mcfa-7',
        shortLabel: 'Logbook & Kebersihan Panel MCFA',
        label: 'Kabin panel MCFA bersih, terkunci aman, kunci darurat tersedia, serta logbook riwayat alarm dan pemeliharaan tercatat rapi',
        criterion: 'Riwayat uji mingguan/bulanan dan perawatan vendor terdokumentasi',
      },
    ],
  },

  jalur_evakuasi: {
    key: 'jalur_evakuasi',
    subCategory: 'Proteksi Pasif — Jalur Evakuasi',
    legacyMatches: [/jalur evakuasi/i],
    title: 'Inventaris & Checklist Jalur Evakuasi',
    shortTitle: 'Jalur Evakuasi',
    subtitle: '',
    codePrefix: 'EVK',
    documentRefLabel: 'Kode Koridor / Zona Evakuasi',
    documentRefPlaceholder: 'Contoh: JEV-LT1-TIMUR',
    defaultLocations: [
      'Koridor Lantai 1 (Lobi Utama, IGD & Akses Keluar)',
      'Koridor Lantai 2 (OPD, Radiologi, Lab & Farmasi)',
      'Koridor Lantai 3 (OPD & Fisioterapi)',
      'Koridor Lantai 5–6 (Rawat Inap, ICU & Kemoterapi)',
      'Koridor Lantai 7–8 (Rawat Inap & LDR)',
      'Koridor Lantai 9 & Akses Basement',
    ],
    items: [
      {
        id: 'jev-1',
        shortLabel: 'Koridor Bebas Hambatan',
        label: 'Sepanjang jalur evakuasi bebas dari tumpukan barang, troli medis, ranjang pasien, kardus, atau penghalang lainnya',
        criterion: 'Lebar efektif koridor evakuasi terpenuhi 100%',
      },
      {
        id: 'jev-2',
        shortLabel: 'Rambu Petunjuk Arah Evakuasi',
        label: 'Rambu panah arah evakuasi (photoluminescent / menyala dalam gelap) terpasang jelas, tidak pudar, dan mengarah tepat ke pintu keluar',
        criterion: 'Terbaca jelas dari jarak pandang koridor pada kedua arah',
      },
      {
        id: 'jev-3',
        shortLabel: 'Lampu Tanda EXIT Menyala',
        label: 'Box lampu petunjuk "EXIT / KELUAR" menyala terang (termasuk mode baterai cadangan saat listrik padam)',
        criterion: 'Uji tombol test lampu EXIT menyala normal',
      },
      {
        id: 'jev-4',
        shortLabel: 'Pencahayaan Darurat (Emergency Lamp)',
        label: 'Lampu penerangan darurat di sepanjang jalur evakuasi berfungsi otomatis saat simulasi pemadaman daya',
        criterion: 'Kondisi baterai dan titik lampu emergency berfungsi baik',
      },
      {
        id: 'jev-5',
        shortLabel: 'Peta / Denah Evakuasi Terpasang',
        label: 'Denah jalur evakuasi "Anda Berada Di Sini" terpasang rapi di titik strategis lantai dan mudah dipahami pasien/pengunjung',
        criterion: 'Orientasi denah akurat sesuai posisi titik pemasangan',
      },
      {
        id: 'jev-6',
        shortLabel: 'Kondisi Lantai & Pintu Keluar',
        label: 'Permukaan lantai rata, kering, tidak licin, dan pintu keluar pada jalur evakuasi membuka searah arus evakuasi tanpa terkunci mati',
        criterion: 'Panic bar/handle pintu berfungsi lancar dengan sekali dorong',
      },
    ],
  },

  titik_kumpul: {
    key: 'titik_kumpul',
    subCategory: 'Proteksi Pasif — Titik Kumpul',
    legacyMatches: [/titik kumpul|assembly point/i],
    title: 'Inventaris & Checklist Titik Kumpul (Assembly Point)',
    shortTitle: 'Titik Kumpul',
    subtitle: '',
    codePrefix: 'TK',
    documentRefLabel: 'Kode Titik Kumpul',
    documentRefPlaceholder: 'Contoh: AP-MHKN-01 (Halaman Depan)',
    defaultLocations: [
      'Titik Kumpul 1 — Halaman Depan / Area Drop-Off Utama MHKN',
      'Titik Kumpul 2 — Area Parkir Samping / Akses Evakuasi Timur',
      'Titik Kumpul 3 — Area Terbuka Belakang / Dekat Pos Security',
    ],
    items: [
      {
        id: 'tk-1',
        shortLabel: 'Rambu Titik Kumpul Jelas & Kokoh',
        label: 'Papan rambu "TITIK KUMPUL / ASSEMBLY POINT" terpasang tinggi, kokoh, reflektif, dan tidak tertutup pepohonan atau kendaraan',
        criterion: 'Warna hijau-putih standar keselamatan terlihat jelas dari kejauhan',
      },
      {
        id: 'tk-2',
        shortLabel: 'Area Bebas Parkir & Hambatan',
        label: 'Area titik kumpul bersih dan bebas dari kendaraan parkir, material proyek, atau benda yang mengurangi kapasitas evakuasi',
        criterion: 'Akses masuk untuk brankar dan kursi roda lancar tanpa halangan',
      },
      {
        id: 'tk-3',
        shortLabel: 'Jarak Aman dari Bangunan & Bahaya',
        label: 'Lokasi berada pada jarak aman dari fasad kaca gedung, kabel listrik tegangan tinggi, tangki BBM genset, dan jalur masuk mobil Damkar',
        criterion: 'Tidak menghalangi manuver unit pemadam kebakaran & ambulans',
      },
      {
        id: 'tk-4',
        shortLabel: 'Kapasitas & Kondisi Permukaan',
        label: 'Luas area memadai untuk menampung pasien, staf, dan pengunjung; permukaan rata, tidak becek, serta aman bagi kursi roda/tandu',
        criterion: 'Permukaan paving/aspal baik dan drainase tidak tergenang',
      },
      {
        id: 'tk-5',
        shortLabel: 'Penerangan Malam & Komunikasi',
        label: 'Tersedia lampu penerangan area luar untuk kondisi darurat malam hari serta jangkauan pengeras suara/megaphone dari pos security',
        criterion: 'Area terang di malam hari dan sinyal HT/megaphone menjangkau baik',
      },
    ],
  },

  tangga_darurat: {
    key: 'tangga_darurat',
    subCategory: 'Proteksi Pasif — Tangga Darurat',
    legacyMatches: [/tangga darurat/i],
    title: 'Pemantauan Tangga Darurat',
    shortTitle: 'Tangga Darurat',
    subtitle: 'Formulir MHKN/K3/031/2025-00 · Inventaris Timur & Barat · Barcode/QR',
    codePrefix: 'TD',
    documentRefLabel: 'Kode Barcode Tangga Darurat',
    documentRefPlaceholder: 'MHKN-TD-TIMUR / MHKN-TD-BARAT',
    // Inventaris tangga darurat gedung MHKN: dua unit, Timur dan Barat.
    defaultLocations: [
      'Tangga Darurat Timur — Gedung MHKN',
      'Tangga Darurat Barat — Gedung MHKN',
    ],
    // 13 butir persis Formulir Pemantauan Tangga Darurat
    // MHKN/K3/031/2025-00 (Penilaian Ya/Tidak + Keterangan).
    items: [
      {
        id: 'td-1',
        shortLabel: 'Ada tulisan pintu darurat',
        label: 'Ada tulisan pintu darurat',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-2',
        shortLabel: 'Ada arah evakuasi',
        label: 'Ada arah evakuasi',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-3',
        shortLabel: 'Konstruksi pintu tahan api',
        label: 'Konstruksi pintu tahan api',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-4',
        shortLabel: 'Pintu darurat kondisi baik (meliputi konstruksi dan fungsi)',
        label: 'Pintu darurat kondisi baik (meliputi konstruksi dan fungsi)',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-5',
        shortLabel: 'Lampu penerangan nyala',
        label: 'Lampu penerangan nyala',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-6',
        shortLabel: 'Lampu emergency ada',
        label: 'Lampu emergency ada',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-7',
        shortLabel: 'Kondisi lantai baik (tidak retak, tidak rusak)',
        label: 'Kondisi lantai baik (tidak retak, tidak rusak)',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-8',
        shortLabel: 'Bebas dari hambatan',
        label: 'Bebas dari hambatan',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-9',
        shortLabel: 'Tidak dikunci (kecuali area terbatas dan kunci jelas keberadaannya)',
        label: 'Tidak dikunci (kecuali area terbatas dan kunci jelas keberadaannya)',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-10',
        shortLabel: 'Pintu hanya bisa dibuka dari dalam',
        label: 'Pintu hanya bisa dibuka dari dalam',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-11',
        shortLabel: 'Pegangan tangga ada (handraill)',
        label: 'Pegangan tangga ada (handraill)',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-12',
        shortLabel: 'Kondisi tangga darurat bersih',
        label: 'Kondisi tangga darurat bersih',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
      {
        id: 'td-13',
        shortLabel: 'Tekanan Positif berfungsi',
        label: 'Tekanan Positif berfungsi',
        criterion: 'Penilaian Ya/Tidak + Keterangan (MHKN/K3/031/2025-00)',
      },
    ],
  },

  emergency_call_lift: {
    key: 'emergency_call_lift',
    subCategory: 'Uji Coba — Emergency Call Lift',
    legacyMatches: [/emergency call lift|intercom lift/i],
    title: 'Pemeriksaan & Uji Coba Emergency Call Lift',
    shortTitle: 'Emergency Call Lift',
    subtitle: '',
    codePrefix: 'ECL',
    documentRefLabel: 'Kode Unit Lift',
    documentRefPlaceholder: 'Contoh: LIFT-PASIEN-01 / LIFT-PENGUNJUNG-02',
    defaultLocations: [
      'Lift Pasien 1 & 2 (Bed Elevator — Tower Utama)',
      'Lift Pengunjung 1 & 2 (Passenger Elevator — Lobi Utama)',
      'Lift Service / Logistik & Fireman Lift',
      'Lift Akses Parkir Basement – Lantai 1',
    ],
    items: [
      {
        id: 'ecl-1',
        shortLabel: 'Tombol Emergency Call Berfungsi',
        label: 'Tombol panggilan darurat (ikon lonceng/telepon) di dalam kabin lift merespons cepat saat ditekan',
        criterion: 'Indikator panggilan menyala dan terhubung dalam < 5 detik',
      },
      {
        id: 'ecl-2',
        shortLabel: 'Komunikasi Dua Arah Jernih',
        label: 'Intercom dua arah antara kabin lift dan Pos Security / Ruang Kontrol FMSGA terdengar jernih tanpa putus-putus',
        criterion: 'Petugas pos jaga menerima panggilan dan mengonfirmasi nomor lift',
      },
      {
        id: 'ecl-3',
        shortLabel: 'Alarm Bell Darurat Berbunyi',
        label: 'Bel alarm darurat lift berbunyi jelas dan dapat didengar di area lobi/pos terdekat saat tombol ditekan',
        criterion: 'Suara alarm nyaring dan tidak macet',
      },
      {
        id: 'ecl-4',
        shortLabel: 'Lampu Darurat & Ventilasi Kabin',
        label: 'Lampu penerangan darurat kabin dan kipas ventilasi cadangan berfungsi normal saat suplai daya utama diputus',
        criterion: 'Baterai emergency kabin terisi baik',
      },
      {
        id: 'ecl-5',
        shortLabel: 'ARD & Mode Fireman Lift (Homing)',
        label: 'Automatic Rescue Device (ARD) dan kunci/mode Fireman Switch berfungsi membawa lift turun otomatis ke lantai dasar saat kondisi darurat',
        criterion: 'Kunci Fireman Lift tersedia di kotak kaca lobi lantai 1',
      },
      {
        id: 'ecl-6',
        shortLabel: 'Stiker Instruksi & Nomor Darurat',
        label: 'Instruksi evakuasi penumpang terjebak, kapasitas beban, larangan menggunakan lift saat kebakaran, dan nomor ekstensi darurat terpasang jelas',
        criterion: 'Signage utuh, bersih, dan terbaca jelas di dalam & depan pintu lift',
      },
    ],
  },

  kotak_k3_check: {
    key: 'kotak_k3_check',
    subCategory: 'Uji Coba — Checklist Kotak K3',
    legacyMatches: [/checklist kotak k3|pemeriksaan kotak k3/i],
    title: 'Checklist Pemeriksaan Berkala Kotak K3 (Emergency Fire Box)',
    shortTitle: 'Checklist Kotak K3',
    subtitle:
      'Pemeriksaan rutin segel, kondisi fisik lemari, dan kelengkapan peralatan tanggap darurat kebakaran (Fire Blanket, Helm, Kapak, Masker, Senter, Megaphone) pada 17 Kotak K3.',
    codePrefix: 'CK3',
    documentRefLabel: 'Kode / Area Kotak K3',
    documentRefPlaceholder: 'Contoh: KK3-01 s/d KK3-06 (Lt. 1–5)',
    defaultLocations: [
      'Basement & Lantai 1 (Pos Security, IGD & OT)',
      'Lantai 2 – 3 (OPD, Lab, Radiologi & Farmasi)',
      'Lantai 5 – 6 (IPD, ICU, NICU/PICU & Cathlab)',
      'Lantai 7 – 9 (IPD, LDR & OPD Lt. 9)',
      'Gedung Binakarsa Lantai 6 & 15',
    ],
    items: [
      {
        id: 'ck3-1',
        shortLabel: 'Kondisi Lemari, Kaca & Kunci',
        label: 'Box/lemari Kotak K3 bersih, bebas karat, kaca utuh, mudah dibuka saat darurat, dan tidak terhalang barang di depannya',
        criterion: 'Akses 100% bebas hambatan dan label Kotak K3 terbaca jelas',
      },
      {
        id: 'ck3-2',
        shortLabel: 'Kelengkapan Helm Safety & Rompi/Identitas',
        label: 'Helm tim Code Red (Merah, Kuning, Biru, Putih) lengkap sesuai daftar inventaris kotak dan tali pengaman utuh',
        criterion: 'Tidak retak dan siap langsung dikenakan petugas',
      },
      {
        id: 'ck3-3',
        shortLabel: 'Fire Blanket & Sarung Tangan Tahan Panas',
        label: 'Selimut api (Fire Blanket) terlipat rapi dalam kemasan standar, siap tarik, dan sarung tangan pelindung dalam kondisi layak pakai',
        criterion: 'Tidak kosong/hilang dan kemasan tidak sobek',
      },
      {
        id: 'ck3-4',
        shortLabel: 'Alat Pemecah / Kapak & Linggis Darurat',
        label: 'Kapak pemadam/crowbar (bila terdaftar pada box) terpasang aman pada bracket, gagang kokoh, dan bebas karat berat',
        criterion: 'Siap pakai untuk membuka akses terkunci darurat',
      },
      {
        id: 'ck3-5',
        shortLabel: 'Senter Darurat & Megaphone (Baterai Aktif)',
        label: 'Senter LED darurat dan megaphone/peluit menyala terang serta berbunyi nyaring (baterai tidak bocor/habis)',
        criterion: 'Diuji nyala langsung saat pemeriksaan rutin',
      },
      {
        id: 'ck3-6',
        shortLabel: 'Daftar Inventaris & Kartu Cek Terbarui',
        label: 'Daftar isi Kotak K3 tertempel di bagian dalam pintu dan kartu pemeriksaan bulanan telah diparaf petugas HSE',
        criterion: 'Sesuai dengan Data Inventaris 17 Kotak K3 MHKN',
      },
    ],
  },

  mkkg_audit: {
    key: 'mkkg_audit',
    subCategory: 'Audit MKKG',
    legacyMatches: [/mkkg|sertifikasi keselamatan kebakaran|skk/i],
    title: 'Audit Manajemen Keselamatan Kebakaran Gedung (MKKG)',
    shortTitle: 'Audit MKKG',
    subtitle: '',
    codePrefix: 'MKKG',
    documentRefLabel: 'No. SKK / Masa Berlaku',
    documentRefPlaceholder: 'Contoh: SKK-GULKARMAT-2026 · Berlaku s/d Des 2027',
    defaultLocations: [
      'Seluruh Gedung Mayapada Hospital Kuningan (MHKN)',
      'Gedung Utama MHKN (Basement – Rooftop)',
      'Gedung Binakarsa (Lantai 6 & 15)',
    ],
    items: [
      {
        id: 'mkkg-1',
        shortLabel: 'SK & Struktur Organisasi MKKG Aktif',
        label: 'Tersedia Surat Keputusan (SK) Direktur mengenai struktur organisasi MKKG dan Tim Penanggulangan Kebakaran (Code Red) yang mutakhir',
        criterion: 'Struktur meliputi Kepala MKKG, Koordinator Lantai, Tim Pemadam, Evakuasi & P3K',
      },
      {
        id: 'mkkg-2',
        shortLabel: 'Sertifikat Keselamatan Kebakaran (SKK) Berlaku',
        label: 'Sertifikat Keselamatan Kebakaran (SKK) / Rekomendasi Keselamatan Kebakaran (RKK) dari Dinas Gulkarmat masih aktif dan terarsip',
        criterion: 'Salinan SKK terpasang/terarsip dan jadwal perpanjangan dipantau',
      },
      {
        id: 'mkkg-3',
        shortLabel: 'Dokumen Fire Emergency Plan (FEP) & SPO',
        label: 'Pedoman Rencana Tanggap Darurat Kebakaran (FEP), SPO Code Red, dan SPO Evakuasi Pasien tersedia, disahkan, serta disosialisasikan',
        criterion: 'Direview berkala minimal setiap 1 tahun atau pasca-simulasi',
      },
      {
        id: 'mkkg-4',
        shortLabel: 'Pelatihan & Sertifikasi Petugas Peran Kebakaran',
        label: 'Anggota MKKG dan staf RS telah mengikuti pelatihan penanggulangan kebakaran (APAR, Hydrant, Evakuasi) dengan bukti daftar hadir/sertifikat',
        criterion: 'Pelatihan berkala terdokumentasi minimal 1 kali per tahun',
      },
      {
        id: 'mkkg-5',
        shortLabel: 'Kelayakan Sistem Proteksi Aktif',
        label: 'APAR, Hydrant Indoor/Outdoor, Sprinkler, MCFA, Smoke/Heat Detector, dan APAR Sumato terpelihara serta memiliki rekaman uji bulanan',
        criterion: '100% logbook pemeriksaan aktif terdokumentasi dan temuan ditindaklanjuti',
      },
      {
        id: 'mkkg-6',
        shortLabel: 'Kelayakan Sistem Proteksi Pasif & Sarana Penyelamatan',
        label: 'Jalur evakuasi, pintu tahan api, tangga darurat, lampu EXIT, kompartemenisasi, dan Titik Kumpul memenuhi persyaratan teknis',
        criterion: 'Bebas hambatan dan dilengkapi denah evakuasi setiap lantai',
      },
      {
        id: 'mkkg-7',
        shortLabel: 'Pompa Kebakaran & Cadangan Air (Ground Tank)',
        label: 'Pompa Jockey, Electric, dan Diesel Fire Pump lulus uji jalan mingguan dengan cadangan air pemadam dan BBM genset/diesel mencukupi',
        criterion: 'Tekanan header stabil dan catatan weekly running test lengkap',
      },
      {
        id: 'mkkg-8',
        shortLabel: 'Akses Mobil Damkar & Siamese Connection',
        label: 'Jalur perkerasan akses mobil pemadam kebakaran bebas parkir/halangan dan sambungan Dinas Pemadam (Siamese Connection) dalam kondisi baik',
        criterion: 'Tutup kopling utuh, rambu jelas, dan mudah dijangkau dari jalan utama',
      },
      {
        id: 'mkkg-9',
        shortLabel: 'Pelaksanaan Simulasi / Fire Drill Berkala',
        label: 'Simulasi kebakaran & evakuasi (Fire Drill / Code Red / Code Purple) dilaksanakan rutin disertai laporan evaluasi dan rencana perbaikan',
        criterion: 'Minimal 1 kali/tahun dengan evaluasi waktu evakuasi tercatat',
      },
      {
        id: 'mkkg-10',
        shortLabel: 'Kajian Risiko FSRA & Tindak Lanjut Audit',
        label: 'Pengkajian Risiko Kebakaran (FSRA) telah dilakukan dan seluruh rekomendasi hasil inspeksi internal maupun Dinas Gulkarmat telah ditindaklanjuti',
        criterion: 'Bukti penutupan temuan (CAPA) terdokumentasi lengkap',
      },
    ],
  },
};

export function createDefaultFireChecklist(categoryKey: FireChecklistCategoryKey): ChecklistItem[] {
  return FIRE_CHECKLIST_CONFIGS[categoryKey].items.map((item) => ({
    id: item.id,
    label: item.label,
    checked: true,
    note: '',
  }));
}

export function computeFireChecklistCompliance(checklist?: ChecklistItem[]): {
  passed: number;
  total: number;
  percent: number;
  findings: ChecklistItem[];
} {
  const items = checklist && checklist.length > 0 ? checklist : [];
  const total = items.length;
  const passed = items.filter((item) => item.checked).length;
  const percent = total > 0 ? Math.round((passed / total) * 100) : 0;
  const findings = items.filter((item) => !item.checked);
  return { passed, total, percent, findings };
}

export function matchesFireChecklistCategory(
  rec: HseRecord,
  categoryKey: FireChecklistCategoryKey
): boolean {
  if (rec.moduleId !== 'k3_proteksi_kebakaran') return false;
  const cfg = FIRE_CHECKLIST_CONFIGS[categoryKey];
  if (rec.subCategory === cfg.subCategory || rec.subCategory === categoryKey) return true;
  if (cfg.legacyMatches?.some((re) => re.test(rec.subCategory || ''))) return true;
  return false;
}

/**
 * Item gabungan "MCFA & Emergency Lift" pada bagian Pemeriksaan Uji Coba &
 * Pemeliharaan. Kedua kategori lama ('mcfa_check' dan 'emergency_call_lift')
 * tetap menjadi kunci penyimpanan data: entri tersimpan lama maupun baru
 * tetap terbaca karena pencocokan dilakukan ke kedua kunci tersebut, dan
 * formulir baru tetap menyimpan subCategory kategori asalnya.
 */
export const MCFA_EMERGENCY_LIFT_CATEGORY_KEYS: FireChecklistCategoryKey[] = [
  'mcfa_check',
  'emergency_call_lift',
];

export const MCFA_EMERGENCY_LIFT_TITLE = 'Pengujian MCFA';

export const MCFA_EMERGENCY_LIFT_SUBTITLE =
  'Pengujian MCFA (Pemeriksaan dan Pengujian MCFA Gedung MHKN) dan uji coba emergency call lift. Pengujian MCFA bukan checklist.';

/** True bila record termasuk salah satu kategori pada daftar kunci. */
export function matchesAnyFireChecklistCategory(
  rec: HseRecord,
  categoryKeys: FireChecklistCategoryKey[]
): boolean {
  return categoryKeys.some((key) => matchesFireChecklistCategory(rec, key));
}

/** Kunci kategori asal record dari daftar kunci, atau null bila tidak cocok. */
export function resolveFireChecklistCategoryKey(
  rec: HseRecord,
  categoryKeys: FireChecklistCategoryKey[]
): FireChecklistCategoryKey | null {
  return categoryKeys.find((key) => matchesFireChecklistCategory(rec, key)) ?? null;
}

export function createInitialFireProtectionSubRecords(): HseRecord[] {
  const mkChecklist = (
    key: FireChecklistCategoryKey,
    failedMap: Record<string, string> = {}
  ): ChecklistItem[] =>
    FIRE_CHECKLIST_CONFIGS[key].items.map((item) => {
      const failNote = failedMap[item.id];
      return {
        id: item.id,
        label: item.label,
        checked: !failNote,
        ...(failNote ? { note: failNote } : {}),
      };
    });

  return [
    // 1. FSRA
    {
      id: 'rec-fire-fsra-01',
      code: 'FSRA-2026-Q4',
      moduleId: 'k3_proteksi_kebakaran',
      branch: 'K3',
      subCategory: FIRE_CHECKLIST_CONFIGS.fsra.subCategory,
      flowDetail: 'HSE → Proteksi Kebakaran → Pengkajian Risiko Kebakaran (FSRA)',
      title: 'Kajian Risiko Kebakaran (FSRA) — IGD, Lobi Utama & Utility Basement',
      reportTitle: 'Checklist FSRA Area Kritis Lantai 1 & Basement Q4 2026',
      location: 'Instalasi Gawat Darurat (IGD) & Lobi Utama Lt. 1',
      date: '2026-11-22',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'FSRA-MHKN-2026-01',
      checklist: mkChecklist('fsra'),
      notes: 'Seluruh 10 parameter FSRA area IGD & Lobi Utama memenuhi standar keselamatan kebakaran RS.',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-11-23T09:30:00.000Z',
      verificationNote: 'Kajian FSRA diverifikasi dan disetujui.',
      createdAt: '2026-11-22T10:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-fire-fsra-02',
      code: 'FSRA-2026-Q4B',
      moduleId: 'k3_proteksi_kebakaran',
      branch: 'K3',
      subCategory: FIRE_CHECKLIST_CONFIGS.fsra.subCategory,
      flowDetail: 'HSE → Proteksi Kebakaran → Pengkajian Risiko Kebakaran (FSRA)',
      title: 'Kajian Risiko Kebakaran (FSRA) — Dapur Gizi, Kantin & Tenant LG',
      reportTitle: 'Checklist FSRA Area Dapur & Tenant Lower Ground Q4 2026',
      location: 'Dapur Gizi, Kantin & Area Tenant Lower Ground',
      date: '2026-11-27',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Agus Prasetyo',
      assigneeUnit: 'FMSGA',
      numericValue: 90,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'FSRA-MHKN-2026-02',
      checklist: mkChecklist('fsra', {
        'fsra-2': 'Ditemukan tumpukan kardus logistik sementara dekat panel sub-distribusi tenant; diminta relokasi ke gudang kering.',
      }),
      notes: '1 temuan minor penyimpanan kardus di dekat panel listrik tenant, telah diinstruksikan pembersihan hari yang sama.',
      createdAt: '2026-11-27T14:00:00.000Z',
      createdBy: 'Agus Prasetyo',
    },

    // 2. Pelatihan Penanggulangan Kebakaran (APAR & Hydrant)
    {
      id: 'rec-fire-train-01',
      code: 'TRN-APAR-2026-01',
      moduleId: 'k3_proteksi_kebakaran',
      branch: 'K3',
      subCategory: FIRE_TRAINING_SUBCATEGORY,
      flowDetail: 'HSE → Proteksi Kebakaran → Pelatihan Penanggulangan Kebakaran',
      title: 'Pelatihan & Praktik Penggunaan APAR (Metode PASS) Batch II 2026',
      reportTitle: 'Laporan & Bukti Pelatihan APAR Staf Klinis & Penunjang MHKN',
      location: 'Area Terbuka Belakang / Halaman Parkir MHKN',
      date: '2026-10-24',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'Human Capital',
      numericValue: 48,
      numericUnit: 'Orang',
      documentRef: 'Pelatihan APAR',
      rcaSummary: 'Perawat IGD, ICU, Rawat Inap Lt. 5–8, Farmasi, Security & Housekeeping',
      notes: 'Seluruh 48 peserta lulus praktik pemadaman api awal menggunakan APAR Powder & CO2. Daftar hadir dan dokumentasi foto terarsip.',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-10-25T11:00:00.000Z',
      createdAt: '2026-10-24T15:30:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-fire-train-02',
      code: 'TRN-HYD-2026-01',
      moduleId: 'k3_proteksi_kebakaran',
      branch: 'K3',
      subCategory: FIRE_TRAINING_SUBCATEGORY,
      flowDetail: 'HSE → Proteksi Kebakaran → Pelatihan Penanggulangan Kebakaran',
      title: 'Pelatihan Operasional Hydrant Pillar, Nozzle & Pompa Kebakaran Tim Damkar Internal',
      reportTitle: 'Laporan & Bukti Pelatihan Hydrant Tim Security & Engineering FMSGA',
      location: 'Hydrant Outdoor Halaman Samping & Ruang Pompa Basement',
      date: '2026-11-16',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Agus Prasetyo',
      assigneeUnit: 'FMSGA',
      numericValue: 22,
      numericUnit: 'Orang',
      documentRef: 'Pelatihan Hydrant',
      rcaSummary: 'Tim Security, Teknisi Engineering FMSGA & Tim Code Red',
      notes: 'Praktik gelar selang 30 meter, pengoperasian nozzle jet/spray, dan aktivasi pompa hydrant elektrik/diesel berjalan lancar dalam 2 menit 40 detik.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-11-17T10:00:00.000Z',
      createdAt: '2026-11-16T14:20:00.000Z',
      createdBy: 'Agus Prasetyo',
    },

    // 4d. MCFA Checklist
    {
      id: 'rec-fire-mcfa-01',
      code: 'MCFA-2026-11A',
      moduleId: 'k3_proteksi_kebakaran',
      branch: 'K3',
      subCategory: FIRE_CHECKLIST_CONFIGS.mcfa_check.subCategory,
      flowDetail: 'HSE → Proteksi Kebakaran → Inventaris & Checklist MCFA',
      title: 'Checklist Panel Utama MCFA Addressable & Loop 1–12',
      reportTitle: 'Checklist Pemeriksaan Panel MCFA & Detector November 2026',
      location: 'Pos Security / Ruang Kontrol FCC Lantai 1 (Panel Utama MCFA)',
      date: '2026-11-26',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Agus Prasetyo',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'MHKN-MCFA-01 · Loop 1–12',
      checklist: mkChecklist('mcfa_check'),
      notes: 'Seluruh 12 loop aktif normal, 0 trouble/fault, baterai cadangan 24V DC optimal dan interkoneksi lift/pressurized fan lulus uji.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-11-26T16:00:00.000Z',
      createdAt: '2026-11-26T13:15:00.000Z',
      createdBy: 'Agus Prasetyo',
    },

    // 5a. Jalur Evakuasi
    {
      id: 'rec-fire-jev-01',
      code: 'EVK-2026-11',
      moduleId: 'k3_proteksi_kebakaran',
      branch: 'K3',
      subCategory: FIRE_CHECKLIST_CONFIGS.jalur_evakuasi.subCategory,
      flowDetail: 'HSE → Proteksi Kebakaran → Proteksi Pasif → Jalur Evakuasi',
      title: 'Checklist Jalur Evakuasi & Lampu EXIT — Koridor Lantai 1–3',
      reportTitle: 'Pemeriksaan Kelayakan Jalur Evakuasi & Signage EXIT Lt. 1–3',
      location: 'Koridor Lantai 1 (Lobi Utama, IGD & Akses Keluar)',
      date: '2026-11-24',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'JEV-LT1-LT3',
      checklist: mkChecklist('jalur_evakuasi'),
      notes: 'Seluruh koridor bebas hambatan, lampu EXIT menyala baik saat uji baterai, dan denah evakuasi terpasang lengkap.',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-11-24T17:00:00.000Z',
      createdAt: '2026-11-24T11:20:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // 5b. Titik Kumpul
    {
      id: 'rec-fire-tk-01',
      code: 'TK-2026-11',
      moduleId: 'k3_proteksi_kebakaran',
      branch: 'K3',
      subCategory: FIRE_CHECKLIST_CONFIGS.titik_kumpul.subCategory,
      flowDetail: 'HSE → Proteksi Kebakaran → Proteksi Pasif → Titik Kumpul',
      title: 'Checklist Titik Kumpul 1 — Halaman Depan & Drop-Off Utama MHKN',
      reportTitle: 'Pemeriksaan Titik Kumpul (Assembly Point) MHKN November 2026',
      location: 'Titik Kumpul 1 — Halaman Depan / Area Drop-Off Utama MHKN',
      date: '2026-11-24',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'AP-MHKN-01',
      checklist: mkChecklist('titik_kumpul'),
      notes: 'Rambu Titik Kumpul jelas dan kokoh, area bebas parkir kendaraan, dan jalur akses mobil Damkar terbuka penuh.',
      createdAt: '2026-11-24T11:45:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // 5c & 6f. Tangga Darurat
    {
      id: 'rec-fire-td-01',
      code: 'TD-2026-11',
      moduleId: 'k3_proteksi_kebakaran',
      branch: 'K3',
      subCategory: FIRE_CHECKLIST_CONFIGS.tangga_darurat.subCategory,
      flowDetail: 'HSE → Proteksi Kebakaran → Tangga Darurat',
      title: 'Pemantauan Tangga Darurat Timur',
      reportTitle: 'Formulir Pemantauan Tangga Darurat Timur (MHKN/K3/031/2025-00)',
      location: 'Tangga Darurat Timur — Gedung MHKN',
      date: '2026-11-25',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Agus Prasetyo',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'MHKN-TD-TIMUR',
      checklist: mkChecklist('tangga_darurat'),
      notes: 'Pintu tahan api menutup rapat, door closer berfungsi normal, bebas barang simpanan, dan pressurized fan bekerja baik.',
      createdAt: '2026-11-25T09:40:00.000Z',
      createdBy: 'Agus Prasetyo',
    },

    // 6d. Emergency Call Lift
    {
      id: 'rec-fire-ecl-01',
      code: 'ECL-2026-11',
      moduleId: 'k3_proteksi_kebakaran',
      branch: 'K3',
      subCategory: FIRE_CHECKLIST_CONFIGS.emergency_call_lift.subCategory,
      flowDetail: 'HSE → Proteksi Kebakaran → Uji Coba → Emergency Call Lift',
      title: 'Uji Coba Emergency Call, Intercom & ARD — Lift Pasien 1 & 2',
      reportTitle: 'Checklist Uji Fungsi Emergency Call Lift Pasien & Pengunjung',
      location: 'Lift Pasien 1 & 2 (Bed Elevator — Tower Utama)',
      date: '2026-11-26',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Agus Prasetyo',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'LIFT-PASIEN-01/02',
      checklist: mkChecklist('emergency_call_lift'),
      notes: 'Intercom terhubung jernih ke Pos Security dalam 3 detik, bel darurat berbunyi, dan mode Fireman Lift berfungsi normal.',
      createdAt: '2026-11-26T10:30:00.000Z',
      createdBy: 'Agus Prasetyo',
    },

    // 6e. Checklist Kotak K3
    {
      id: 'rec-fire-ck3-01',
      code: 'CK3-2026-11',
      moduleId: 'k3_proteksi_kebakaran',
      branch: 'K3',
      subCategory: FIRE_CHECKLIST_CONFIGS.kotak_k3_check.subCategory,
      flowDetail: 'HSE → Proteksi Kebakaran → Uji Coba → Checklist Kotak K3',
      title: 'Checklist Kelengkapan 17 Unit Kotak K3 (Gedung Utama & Binakarsa)',
      reportTitle: 'Pemeriksaan Rutin Isi & Segel Kotak K3 November 2026',
      location: 'Gedung Binakarsa Lantai 6 & 15',
      date: '2026-11-27',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      numericValue: 83,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'KK3-01 s/d KK3-17',
      checklist: mkChecklist('kotak_k3_check', {
        'ck3-3': 'Unit KK3-BK-14 (Binakarsa) terpantau Fire Blanket kosong — dalam proses pengadaan ulang oleh FMSGA.',
      }),
      notes: '16 dari 17 unit Kotak K3 lengkap 100%; 1 unit di Binakarsa perlu pengisian ulang Fire Blanket.',
      createdAt: '2026-11-27T11:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // 7. Audit MKKG & Sertifikat Keselamatan Kebakaran
    {
      id: 'rec-fire-mkkg-01',
      code: 'MKKG-2026-S2',
      moduleId: 'k3_proteksi_kebakaran',
      branch: 'K3',
      subCategory: FIRE_CHECKLIST_CONFIGS.mkkg_audit.subCategory,
      flowDetail: 'HSE → Proteksi Kebakaran → MKKG',
      title: 'Audit Manajemen Keselamatan Kebakaran Gedung (MKKG) 2026',
      reportTitle: 'Laporan Audit Internal MKKG & Kesiapan SKK Dinas Gulkarmat 2026',
      location: 'Seluruh Gedung Mayapada Hospital Kuningan (MHKN)',
      date: '2026-11-20',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'SKK-GULKARMAT-MHKN-2026',
      checklist: mkChecklist('mkkg_audit'),
      notes: 'Seluruh 10 elemen Audit MKKG terpenuhi 100%. SKK aktif, struktur organisasi MKKG & FEP mutakhir, serta dokumen uji aktif/pasif lengkap.',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-11-21T10:00:00.000Z',
      verificationNote: 'Siap untuk pengawasan berkala Dinas Gulkarmat DKI Jakarta.',
      createdAt: '2026-11-20T16:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
  ];
}
