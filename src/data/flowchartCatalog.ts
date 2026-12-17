import type { FlowchartBranchId, ModuleDefinition, ModuleId } from '../types/hse';

export interface FlowchartBranchMeta {
  id: FlowchartBranchId;
  label: string;
  sidebarLabel: string;
  subtitle: string;
}

export const FLOWCHART_BRANCHES: FlowchartBranchMeta[] = [
  {
    id: 'TATA_KELOLA',
    label: 'Tata Kelola HSE',
    sidebarLabel: 'Tata Kelola HSE',
    subtitle: '',
  },
  {
    id: 'K3',
    label: 'Keselamatan & Kesehatan Kerja (K3)',
    sidebarLabel: 'Keselamatan & Kesehatan Kerja',
    subtitle: '',
  },
  {
    id: 'LINGKUNGAN',
    label: 'Lingkungan',
    sidebarLabel: 'Lingkungan',
    subtitle: '',
  },
];

export const HOSPITAL_LOCATIONS: string[] = [
  'Lobi Utama & Registrasi Lantai 1',
  'IGD Lantai 1',
  'Radiologi & Cathlab Lantai 2',
  'Laboratorium Patologi & Bank Darah Lantai 2',
  'Farmasi & Gudang B3 Lantai 2',
  'Poliklinik Rawat Jalan Lantai 3',
  'Instalasi Bedah Sentral (OK) Lantai 4',
  'ICU / HCU / NICU Lantai 5',
  'Rawat Inap Tower A Lantai 6-9',
  'Rawat Inap Tower B Lantai 10-12',
  'Ruang Utility, Genset & Panel Basement B2',
  'Area Tenant & Kafetaria Lower Ground',
  'IPAL & TPS Limbah B3 Area Belakang',
  'TPS Sampah Domestik & Area Bongkar Muat',
  'Area Parkir & Tangga Darurat',
];

export const MODULE_CATALOG: ModuleDefinition[] = [
  // === TATA KELOLA HSE ===
  {
    id: 'sustainability_report',
    branch: 'TATA_KELOLA',
    order: 1,
    title: 'Laporan Keberlanjutan (ESG & Energi)',
    shortTitle: 'Laporan Keberlanjutan',
    description: 'Pemantauan konsumsi energi, air, pengurangan emisi karbon, dan pelaporan ESG MHKN.',
    flowchartChain: ['Tata Kelola HSE', 'Laporan Keberlanjutan'],
    defaultVerifierUnit: 'FMSGA',
    subFlows: [
      {
        id: 'sr_energi',
        label: 'Energi & Emisi',
        flowPath: 'Tata Kelola HSE → Sustainability → Energi & Emisi',
        defaultChecklist: [
          'Rekap kWh PLN & BBM Genset bulanan terverifikasi',
          'Evaluasi efisiensi pencahayaan LED & HVAC',
          'Perhitungan intensitas emisi karbon tercatat',
        ],
        metricLabel: 'Konsumsi Energi',
        metricUnit: 'MWh',
      },
      {
        id: 'sr_air',
        label: 'Konservasi Air & Limbah',
        flowPath: 'Tata Kelola HSE → Sustainability → Konservasi Air',
        defaultChecklist: [
          'Meteran air bersih PDAM & recycle tercatat',
          'Rasio daur ulang sampah non-medis dievaluasi',
        ],
        metricLabel: 'Penggunaan Air',
        metricUnit: 'm³',
      },
    ],
  },
  {
    id: 'pelatihan',
    branch: 'TATA_KELOLA',
    order: 2,
    title: 'Pelatihan & Kompetensi HSE',
    shortTitle: 'Pelatihan',
    description: 'Program pelatihan K3 umum, APAR, Kode Merah, Kit Penanganan Tumpahan B3, dan kompetensi keselamatan staf.',
    flowchartChain: ['Tata Kelola HSE', 'Pelatihan'],
    defaultVerifierUnit: 'Human Capital',
    subFlows: [
      {
        id: 'trn_k3',
        label: 'Pelatihan K3 Umum & Orientasi',
        flowPath: 'Tata Kelola HSE → Pelatihan → K3 Umum & Kode Merah',
        defaultChecklist: [
          'Daftar hadir peserta terarsip',
          'Materi & uji praktik APAR/evakuasi selesai',
          'Evaluasi post-test peserta >= 80%',
        ],
        metricLabel: 'Jumlah Peserta',
        metricUnit: 'Staf',
      },
      {
        id: 'trn_b3',
        label: 'Pelatihan B3 & Kit Penanganan Tumpahan',
        flowPath: 'Tata Kelola HSE → Pelatihan → B3 & Kit Penanganan Tumpahan',
        defaultChecklist: [
          'Simulasi penanganan tumpahan B3 dilaksanakan',
          'Pemahaman SDS/MSDS & APD terverifikasi',
        ],
        metricLabel: 'Jumlah Peserta',
        metricUnit: 'Staf',
      },
    ],
  },

  // === K3 BRANCH ===
  {
    id: 'k3_keselamatan_kerja',
    branch: 'K3',
    order: 1,
    title: 'Keselamatan Kerja',
    shortTitle: 'Keselamatan Kerja',
    description:
      'Izin Kerja (JSA: High Work, Confined Space & Pekerjaan Panas), Ronde Fasilitas, Inspeksi Tenant, Daftar Area Berpotensi (Keselamatan, Keamanan & Self-Harm), Daftar Periksa Kotak P3K, dan Inventaris Kotak Emergency.',
    flowchartChain: ['K3', 'Keselamatan Kerja'],
    defaultVerifierUnit: 'FMSGA',
    subFlows: [
      {
        id: 'kk_ptw',
        label: 'Izin Kerja (Izin Kerja & JSA)',
        flowPath: 'K3 → Keselamatan Kerja → Izin Kerja (JSA)',
        defaultChecklist: [
          'Dokumen JSA & identifikasi bahaya disetujui',
          'APD khusus & barikade area kerja terpasang',
          'Pengawas keselamatan aktif di lokasi',
        ],
      },
      {
        id: 'kk_ronde',
        label: 'Ronde Fasilitas',
        flowPath: 'K3 → Keselamatan Kerja → Ronde Fasilitas',
        defaultChecklist: [
          'Lantai & jalur pejalan kaki aman tidak licin',
          'Panel listrik & tabung gas medis aman',
          'Jalur evakuasi bebas hambatan',
        ],
      },
      {
        id: 'kk_tenant',
        label: 'Inspeksi Tenant / Penyewa Lahan',
        flowPath: 'K3 → Keselamatan Kerja → Inspeksi Tenant',
        defaultChecklist: [
          'Instalasi listrik & peralatan masak tenant aman',
          'APAR tenant tersedia aktif & bebas merokok (KDM)',
          'Grease trap & pemilahan sampah tenant bersih',
        ],
      },
      {
        id: 'kk_area_berpotensi',
        label: 'Daftar Area Berpotensi',
        flowPath: 'K3 → Keselamatan Kerja → Daftar Area Berpotensi',
        defaultChecklist: [
          'Pengendalian fisik & pembatas akses terpasang',
          'Bebas ligature point / benda berbahaya self-harm',
          'CCTV & rambu peringatan aktif',
        ],
      },
      {
        id: 'kk_p3k',
        label: 'Daftar Periksa Kotak P3K',
        flowPath: 'K3 → Keselamatan Kerja → Daftar Periksa Kotak P3K',
        defaultChecklist: [
          'Isi kotak P3K lengkap sesuai Permenaker 15/2008',
          'Tidak ada obat/alkes kedaluwarsa',
          'Kotak mudah diakses dan tersegel rapi',
        ],
        metricLabel: 'Jumlah Kotak',
        metricUnit: 'Kotak',
      },
      {
        id: 'kk_apd',
        label: 'Inventaris Kotak Darurat',
        flowPath: 'K3 → Keselamatan Kerja → Inventaris Kotak Darurat',
        defaultChecklist: [
          'Ketersediaan APD di unit sesuai risiko',
          'Kondisi APD layak pakai & terinventarisir',
        ],
      },
    ],
  },
  {
    id: 'k3_kesehatan_kerja',
    branch: 'K3',
    order: 2,
    title: 'Kesehatan Kerja',
    shortTitle: 'Kesehatan Kerja',
    description:
      'Identifikasi Staf Terpapar Infeksi & Mapping Area Kerja Berbasis Risiko, Monitoring Pemeriksaan Kesehatan Staf (MCU Berkala & Khusus), serta Daftar Area Berpotensi Kekerasan.',
    flowchartChain: ['K3', 'Kesehatan Kerja'],
    defaultVerifierUnit: 'Human Capital',
    hasDocumentRef: true,
    subFlows: [
      {
        id: 'kes_infeksi_staf',
        label: 'Identifikasi Staf Terpapar Infeksi',
        flowPath: 'K3 → Kesehatan Kerja → Identifikasi Staf Terpapar Infeksi',
        defaultChecklist: [
          'Identifikasi kelompok staf & lama paparan kerja terdokumentasi',
          'Ketersediaan & kepatuhan pemakaian APD sesuai jalur transmisi',
          'Status imunisasi dasar & booster (Hepatitis B / Influenza) terverifikasi',
          'Pelatihan kewaspadaan isolasi & protokol pasca-pajanan (NSI/PPP) diikuti',
          'Skrining kesehatan & tindak lanjut pemantauan pasca-paparan berjalan',
        ],
        metricLabel: 'Jumlah Staf Teridentifikasi',
        metricUnit: 'Staf',
      },
      {
        id: 'kes_mapping_infeksi',
        label: 'Mapping Area Kerja Berbasis Risiko Infeksi',
        flowPath: 'K3 → Kesehatan Kerja → Mapping Area Kerja Berbasis Risiko',
        defaultChecklist: [
          'Sistem ventilasi / tekanan udara (HEPA / ACH ≥ 12) memenuhi standar',
          'Fasilitas hand hygiene lengkap di setiap titik',
          'Stok APD khusus risiko infeksi & sharp container anti-tusuk memadai',
          'Pemisahan alur bersih-kotor & pemilahan limbah infeksius sesuai SOP',
          'Dekontaminasi permukaan & jadwal disinfeksi area berjalan konsisten',
          'Signage zona risiko infeksi & pembatasan akses non-petugas terpasang',
        ],
      },
      {
        id: 'kes_mcu',
        label: 'Monitoring Pemeriksaan Kesehatan Staf',
        flowPath: 'K3 → Kesehatan Kerja → Monitoring MCU & Pemeriksaan Khusus',
        defaultChecklist: [
          'Pemeriksaan fisik lengkap & tanda vital oleh dokter pemeriksa',
          'Pemeriksaan laboratorium darah rutin, fungsi hati & metabolik',
          'Skrining penyakit menular & imunitas (HBsAg, Anti-HBs, Foto Toraks)',
          'Pemeriksaan khusus sesuai bahaya unit kerja',
          'Klasifikasi kelaikan kerja (Layak Kerja / Layak dengan Catatan) diterbitkan',
          'Tindak lanjut medis & jadwal evaluasi MCU berikutnya ditetapkan',
        ],
        metricLabel: 'Cakupan MCU',
        metricUnit: 'Staf',
      },
      {
        id: 'kes_kekerasan',
        label: 'Daftar Area Berpotensi Kekerasan',
        flowPath: 'K3 → Kesehatan Kerja → Daftar Area Berpotensi Kekerasan (Code Grey)',
        defaultChecklist: [
          'Tombol panik (Panic Tombol) / sistem aktivasi Kode Abu-abu aktif & teruji',
          'Pemantauan CCTV sudut penuh & pencahayaan area memadai 24 jam',
          'Kontrol akses pintu staf (access card / barrier fisik) berfungsi baik',
          'Respons tim sekuriti (Code Grey) terlatih dengan waktu tanggap ≤ 3 menit',
          'Staf telah mengikuti pelatihan komunikasi terapeutik & teknik de-eskalasi',
          'Alur pelaporan insiden kekerasan & pendampingan psikologis/hukum tersedia',
        ],
      },
    ],
  },
  {
    id: 'k3_proteksi_kebakaran',
    branch: 'K3',
    order: 3,
    title: 'Proteksi Kebakaran',
    shortTitle: 'Proteksi Kebakaran',
    description:
      'Pengkajian Risiko Kebakaran (FSRA), Pelatihan APAR & Hidran, Simulasi Latihan Penanggulangan Kebakaran/Code Red/Code Purple, Proteksi Aktif & Pasif, Uji Coba & Pemeliharaan, serta Audit MKKG.',
    flowchartChain: ['K3', 'Proteksi Kebakaran'],
    defaultVerifierUnit: 'FMSGA',
    hasDocumentRef: true,
    subFlows: [
      {
        id: 'fire_fsra',
        label: 'Pengkajian Risiko Kebakaran (FSRA)',
        flowPath: 'K3 → Proteksi Kebakaran → Pengkajian Risiko Kebakaran (FSRA)',
        defaultChecklist: [
          'Pengendalian sumber panas, kelistrikan & bahan mudah terbakar',
          'Kesiapan proteksi aktif, pasif & jalur evakuasi area',
        ],
        metricLabel: 'Kepatuhan FSRA',
        metricUnit: '%',
      },
      {
        id: 'fire_pelatihan',
        label: 'Pelatihan Penanggulangan Kebakaran',
        flowPath: 'K3 → Proteksi Kebakaran → Pelatihan APAR & Hidran',
        defaultChecklist: [
          'Pelatihan APAR & Hidran terlaksana sesuai jadwal',
          'Bukti daftar hadir, dokumentasi & evaluasi peserta terarsip',
        ],
        metricLabel: 'Jumlah Peserta',
        metricUnit: 'Orang',
      },
      {
        id: 'fire_aktif',
        label: 'Proteksi Kebakaran Aktif (APAR, Hidran, Sumato, MCFA)',
        flowPath: 'K3 → Proteksi Kebakaran → Proteksi Aktif',
        defaultChecklist: [
          'Inventaris & daftar periksa APAR, Hidran, dan MCFA mutakhir',
          'Data inventaris APAR Sumato (SM-05) lengkap',
        ],
      },
      {
        id: 'fire_pasif',
        label: 'Proteksi Kebakaran Pasif (Jalur Evakuasi, Titik Kumpul, Tangga Darurat)',
        flowPath: 'K3 → Proteksi Kebakaran → Proteksi Pasif',
        defaultChecklist: [
          'Jalur evakuasi & rambu EXIT bebas hambatan',
          'Titik kumpul & tangga darurat layak pakai',
        ],
      },
      {
        id: 'fire_uji',
        label: 'Pemeriksaan Uji Coba & Pemeliharaan',
        flowPath: 'K3 → Proteksi Kebakaran → Uji Coba & Pemeliharaan',
        defaultChecklist: [
          'Daftar Periksa APAR, Hidran, MCFA, Darurat Call Lift, Kotak K3 & Tangga Darurat terlaksana',
        ],
      },
      {
        id: 'fire_skk',
        label: 'Audit MKKG & Sertifikat Keselamatan Kebakaran',
        flowPath: 'K3 → Proteksi Kebakaran → Sertifikat Keselamatan Kebakaran',
        defaultChecklist: [
          'Daftar Periksa Audit MKKG & Sertifikat Keselamatan Kebakaran (SKK) aktif',
        ],
      },
    ],
  },
  {
    id: 'k3_kedaruratan_bencana',
    branch: 'K3',
    order: 4,
    title: 'Penanganan Kedaruratan Bencana',
    shortTitle: 'Kedaruratan & Bencana',
    description:
      'Identifikasi Risiko Bencana Internal & Eksternal (HVA / Analisis Kerentanan Bahaya), Pelaksanaan & Arsip Simulasi Wabah serta Kedaruratan Bencana (Bencana Latihan), dan Kesiapan Alat Evakuasi.',
    flowchartChain: ['K3', 'Penanganan Kedaruratan Bencana'],
    defaultVerifierUnit: 'QR',
    hasDocumentRef: true,
    subFlows: [
      {
        id: 'emg_hva',
        label: 'Identifikasi Risiko Bencana Internal dan Eksternal (HVA)',
        flowPath: 'K3 → Penanganan Kedaruratan Bencana → HVA Internal & Eksternal',
        defaultChecklist: [
          'Skoring probabilitas & dampak (Manusia, Properti, Layanan) ditetapkan',
          'Evaluasi kesiapsiagaan & kapasitas respons internal/eksternal dilakukan',
          'Prioritas mitigasi top risiko HVA terdokumentasi',
        ],
        metricLabel: 'Risiko Relatif HVA',
        metricUnit: '%',
      },
      {
        id: 'emg_drill',
        label: 'Pelaksanaan Simulasi Wabah dan Kedaruratan Bencana (Latihan Penanggulangan Bencana)',
        flowPath: 'K3 → Penanganan Kedaruratan Bencana → Simulasi Wabah & Latihan Penanggulangan Bencana',
        defaultChecklist: [
          'Aktivasi HICS & pembagian peran tim darurat berjalan jelas',
          'Komunikasi kode darurat, triase/isolasi/evakuasi & logistik teruji',
          'Debriefing, dokumen laporan simulasi & rencana perbaikan diarsipkan',
        ],
        metricLabel: 'Waktu Respons',
        metricUnit: 'Menit',
      },
      {
        id: 'emg_hsi',
        label: 'Hospitality Indeks Keselamatan',
        flowPath: 'K3 → Penanganan Kedaruratan Bencana → Hospitality Indeks Keselamatan',
        defaultChecklist: [
          'Evaluasi keamanan struktural & non-struktural fasilitas RS dilaksanakan',
          'Kesiapan manajemen darurat & kontinuitas layanan dinilai',
          'Skor & kategori Hospitality Indeks Keselamatan (/B/C) terdokumentasi',
        ],
        metricLabel: 'Skor HSI',
        metricUnit: '%',
      },
    ],
  },
  {
    id: 'k3_konstruksi_renovasi',
    branch: 'K3',
    order: 5,
    title: 'Konstruksi & Renovasi (PCRA / ICRA)',
    shortTitle: 'Konstruksi & Renovasi',
    description:
      'Asesmen risiko pra-konstruksi (PCRA 8 parameter), Daftar Periksa Penilaian Risiko, tindak lanjut mitigasi, audit kepatuhan kontraktor, dan simulasi kedaruratan proyek.',
    flowchartChain: ['K3', 'Konstruksi & Renovasi (PCRA)'],
    defaultVerifierUnit: 'PPI',
    subFlows: [
      {
        id: 'pcra_assess',
        label: 'Asesmen Risiko PCRA',
        flowPath: 'K3 → Konstruksi & Renovasi → Asesmen Risiko PCRA',
        defaultChecklist: [
          'Kajian 8 parameter (Kualitas Udara, PPI, Utilitas, Kebisingan, Getaran, B3, Kebakaran, Prosedur Darurat)',
          'Penetapan tipe pekerjaan (A–D) dan kelompok risiko pasien disetujui bersama PPI & FMS',
        ],
      },
      {
        id: 'pcra_eval',
        label: 'Penilaian Asesmen PCRA',
        flowPath: 'K3 → Konstruksi & Renovasi → Daftar Periksa Penilaian Risiko PCRA',
        defaultChecklist: [
          'Daftar Periksa penilaian 24 indikator PCRA telah diisi lengkap',
          'Kelas risiko proyek (Kelas I–IV) ditetapkan & dikomunikasikan',
        ],
        metricLabel: 'Indeks Risiko PCRA',
        metricUnit: '%',
      },
      {
        id: 'pcra_followup',
        label: 'Tindak Lanjut PCRA',
        flowPath: 'K3 → Konstruksi & Renovasi → Tindak Lanjut & Mitigasi PCRA',
        defaultChecklist: [
          'Langkah mitigasi risiko PCRA telah dilaksanakan di lapangan',
          'Bukti dokumentasi mitigasi & verifikasi unit terkait telah terarsip',
        ],
        metricLabel: 'Progres Mitigasi',
        metricUnit: '%',
      },
      {
        id: 'pcra_audit',
        label: 'Audit Kepatuhan Kontraktor',
        flowPath: 'K3 → Konstruksi & Renovasi → Audit Kepatuhan Kontraktor',
        defaultChecklist: [
          'Pekerja kontraktor mengenakan APD lengkap & mematuhi izin kerja (PTW)',
          'Partisi debu, APAR proyek, pengelolaan B3 & jalur evakuasi sesuai standar',
        ],
        metricLabel: 'Skor Kepatuhan',
        metricUnit: '%',
      },
      {
        id: 'pcra_sim',
        label: 'Simulasi Wabah & Kedaruratan Konstruksi',
        flowPath: 'K3 → Konstruksi & Renovasi → Simulasi Wabah & Bencana Latihan Konstruksi',
        defaultChecklist: [
          'Simulasi kedaruratan proyek & induksi keselamatan kode darurat RS dilaksanakan',
          'Laporan Simulasi terdokumentasi & diarsipkan oleh Admin HSE',
        ],
        metricLabel: 'Waktu Respons',
        metricUnit: 'Menit',
      },
    ],
  },
  {
    id: 'k3_pelaporan_insiden',
    branch: 'K3',
    order: 6,
    title: 'Pelaporan Insiden K3 (KAK, PAK, Nyaris Celaka & KTA)',
    shortTitle: 'Pelaporan Insiden',
    description: 'Pelaporan insiden waktu nyata dan alur verifikasi lintas unit (Human Capital, PPI, QR & Admin HSE).',
    flowchartChain: ['K3', 'Pelaporan Insiden'],
    defaultVerifierUnit: 'Human Capital',
    isIncidentModule: true,
    subFlows: [
      {
        id: 'inc_kak',
        label: 'Kecelakaan Kerja (KAK)',
        flowPath: 'K3 → Insiden → KAK',
        defaultChecklist: ['Tindakan pertolongan pertama diberikan', 'Investigasi akar masalah dilakukan'],
      },
      {
        id: 'inc_pak',
        label: 'Penyakit Akibat Kerja (PAK)',
        flowPath: 'K3 → Insiden → PAK',
        defaultChecklist: ['Evaluasi medis okupasi dilakukan', 'Pengendalian paparan ditetapkan'],
      },
      {
        id: 'inc_nm',
        label: 'Nyaris Celaka & Kondisi Tidak Aman',
        flowPath: 'K3 → Insiden → Nyaris Celaka & KTA',
        defaultChecklist: ['Area diamankan sementara', 'Tindakan korektif permanen dijadwalkan'],
      },
    ],
  },
  {
    id: 'k3_laporan_p2k3',
    branch: 'K3',
    order: 7,
    title: 'Laporan Komite K3 (P2K3)',
    shortTitle: 'Laporan Komite K3',
    description: 'Pengarsipan laporan Komite K3 (P2K3) yang telah selesai disusun per semester.',
    flowchartChain: ['K3', 'Laporan Komite K3'],
    defaultVerifierUnit: 'Human Capital',
    isP2K3Reminder: false,
    hasDocumentRef: true,
    subFlows: [
      {
        id: 'p2k3_semester_1',
        label: 'Semester I (Januari – Juni)',
        flowPath: 'K3 → Komite K3 → Laporan Semester I (Januari – Juni)',
        defaultChecklist: [
          'Rekap kegiatan K3, pelatihan & insiden Semester I lengkap',
          'Ditandatangani Ketua & Sekretaris Komite K3',
          'Dokumen laporan resmi telah diarsipkan',
        ],
      },
      {
        id: 'p2k3_semester_2',
        label: 'Semester II (Juli – Desember)',
        flowPath: 'K3 → Komite K3 → Laporan Semester II (Juli – Desember)',
        defaultChecklist: [
          'Rekap kegiatan K3, pelatihan & insiden Semester II lengkap',
          'Ditandatangani Ketua & Sekretaris Komite K3',
          'Dokumen laporan resmi telah diarsipkan',
        ],
      },
    ],
  },

  // === LINGKUNGAN BRANCH ===
  {
    id: 'ling_sla',
    branch: 'LINGKUNGAN',
    order: 1,
    title: 'SLA Vendor Lingkungan',
    shortTitle: 'SLA Vendor',
    description: '',
    flowchartChain: ['Lingkungan', 'SLA Vendor'],
    defaultVerifierUnit: 'FMSGA',
    subFlows: [
      {
        id: 'sla_lb3',
        label: 'SLA Vendor Limbah B3',
        flowPath: 'Lingkungan → SLA Vendor → Transporter Limbah B3',
        defaultChecklist: [
          'Jadwal pengangkutan sesuai kontrak',
          'Manifest Festronik KLHK diterbitkan tepat waktu',
          'Izin transporter & pengolah masih berlaku',
        ],
        metricLabel: 'Skor SLA',
        metricUnit: '%',
      },
    ],
  },
  {
    id: 'ling_inventaris',
    branch: 'LINGKUNGAN',
    order: 2,
    title: 'Data Inventaris (B3, Kit Penanganan Tumpahan, Daftar Periksa & Pemantauan)',
    shortTitle: 'Data Inventaris',
    description:
      'Pendataan inventaris B3 (Bahan Berbahaya & Beracun) dan Kit Penanganan Tumpahan yang terhubung langsung ke Daftar Periksa pemeriksaan berkala serta rekapitulasi Pemantauan terpusat.',
    flowchartChain: ['Lingkungan', 'Data Inventaris (B3 & Kit Penanganan Tumpahan)'],
    defaultVerifierUnit: 'PPI',
    subFlows: [
      {
        id: 'inv_b3',
        label: 'Inventaris B3',
        flowPath: 'Lingkungan → Data Inventaris → Inventaris B3 & MSDS',
        defaultChecklist: [
          'Simbol & label B3 sesuai GHS terpasang jelas',
          'Lembar MSDS Bahasa Indonesia tersedia & mutakhir di lokasi',
        ],
      },
      {
        id: 'inv_spillkit',
        label: 'Inventaris Kit Penanganan Tumpahan',
        flowPath: 'Lingkungan → Data Inventaris → Inventaris Kit Penanganan Tumpahan',
        defaultChecklist: [
          'Isi Kit Penanganan Tumpahan (absorbent, APD, plastik kuning/ungu) lengkap',
          'Segel utuh dan tidak melewati tanggal kedaluwarsa',
        ],
        metricLabel: 'Jumlah Set',
        metricUnit: 'Set',
      },
      {
        id: 'inv_checklist',
        label: 'Daftar Periksa Pemeriksaan Berkala',
        flowPath: 'Lingkungan → Data Inventaris → Daftar Periksa B3 & Kit Penanganan Tumpahan',
        defaultChecklist: [
          'Kelengkapan, kondisi penyimpanan, label GHS, dan MSDS diperiksa berkala',
          'Temuan tidak sesuai (TS) dilengkapi rencana tindak lanjut',
        ],
        metricLabel: 'Skor Kepatuhan',
        metricUnit: '%',
      },
      {
        id: 'inv_monitoring',
        label: 'Pemantauan Terpusat',
        flowPath: 'Lingkungan → Data Inventaris → Rekap Pemantauan Kepatuhan',
        defaultChecklist: [
          'Status kepatuhan seluruh inventaris B3 & Kit Penanganan Tumpahan terekapitulasi',
          'Tindak lanjut temuan daftar periksa terpantau hingga tuntas',
        ],
      },
    ],
  },
  {
    id: 'ling_pest_control',
    branch: 'LINGKUNGAN',
    order: 3,
    title: 'Pengendalian Hama & Pengendalian Vektor',
    shortTitle: 'Pengendalian Hama',
    description: 'Monitoring komplain vektor harian, tren bulanan, dan analisis akar masalah (RCA) pengendalian hama.',
    flowchartChain: ['Lingkungan', 'Pengendalian Hama'],
    defaultVerifierUnit: 'FMSGA',
    hasRca: true,
    subFlows: [
      {
        id: 'pest_rekap_komplain',
        label: 'Rekap Komplain Unit Harian',
        flowPath: 'Lingkungan → Pengendalian Hama → Rekap Komplain Unit Harian',
        defaultChecklist: [
          'Seluruh komplain unit ditangani < 24 jam',
          'Lokasi spesifik & jenis hama terdokumentasi',
          'Tindakan awal / treatment tercatat',
        ],
        metricLabel: 'Jumlah Komplain',
        metricUnit: 'Kasus',
        secondaryMetricLabel: 'Tindakan Selesai',
      },
      {
        id: 'pest_temuan_petugas',
        label: 'Temuan Petugas',
        flowPath: 'Lingkungan → Pengendalian Hama → Temuan Petugas HSE & Vendor',
        defaultChecklist: [
          'Bait station & insect killer diperiksa rutin',
          'Indikator lapangan & metode treatment tercatat',
          'Rekomendasi perbaikan unit tersampaikan',
        ],
        metricLabel: 'Jumlah Temuan',
        metricUnit: 'Titik',
      },
      {
        id: 'pest_rca',
        label: 'Analisis RCA Pengendalian Hama',
        flowPath: 'Lingkungan → Pengendalian Hama → Grafik Pemantauan → Analisis RCA',
        defaultChecklist: [
          'Faktor penyebab kemunculan hama teridentifikasi',
          'Analisis akar masalah (5-Why) terdokumentasi',
          'Rencana tindakan perbaikan (CAPA) memiliki PIC & target',
        ],
      },
    ],
  },
  {
    id: 'ling_air_limbah',
    branch: 'LINGKUNGAN',
    order: 4,
    title: 'Pengelolaan Air Limbah (IPAL) & Air Bersih/RO',
    shortTitle: 'Air Limbah (IPAL)',
    description:
      'Pencatatan harian/berkala debit inlet & outlet IPAL, baku mutu pH/suhu/klorin, serta operasional sistem Air Bersih (PDAM/GWT) & instalasi Reverse Osmosis (RO).',
    flowchartChain: ['Lingkungan', 'Air Limbah (IPAL) & Air Bersih/RO'],
    defaultVerifierUnit: 'FMSGA',
    subFlows: [
      {
        id: 'ipal_debit',
        label: 'Rekap Debit Air Limbah',
        flowPath: 'Lingkungan → Air Limbah → Rekap Debit Inlet & Outlet IPAL',
        defaultChecklist: [
          'Flowmeter inlet & outlet berfungsi normal',
          'pH efluen berada pada rentang baku mutu (6,0–9,0)',
          'Blower aerasi, pompa transfer & klorinasi berjalan optimal',
        ],
        metricLabel: 'Debit Outlet IPAL',
        metricUnit: 'm³/hari',
        secondaryMetricLabel: 'pH Outlet',
      },
      {
        id: 'air_bersih_ro',
        label: 'Air Bersih & RO (Reverse Osmosis)',
        flowPath: 'Lingkungan → Air Limbah → Operasional Air Bersih & Instalasi RO',
        defaultChecklist: [
          'Meter pemakaian air bersih PDAM / GWT tercatat berkala',
          'Parameter TDS & konduktivitas air produk RO memenuhi standar unit',
          'Tekanan membran RO dan sistem backwash beroperasi normal',
        ],
        metricLabel: 'Volume Air / Produksi RO',
        metricUnit: 'm³',
        secondaryMetricLabel: 'TDS (ppm)',
      },
      {
        id: 'air_pengukuran_lab',
        label: 'Pengukuran & Uji Laboratorium Kualitas Air',
        flowPath: 'Lingkungan → Air Limbah → Pemantauan → Pengukuran Uji Lab & Evaluasi Baku Mutu',
        defaultChecklist: [
          'Sampling dan pengujian dilakukan oleh laboratorium terakreditasi KAN',
          'Parameter pH, Suhu, BOD, COD, TSS, Amonia / standar air bersih & RO memenuhi baku mutu',
          'Sertifikat Laporan Hasil Uji (LHU) terunggah dan dievaluasi Admin',
        ],
        metricLabel: 'Kepatuhan Parameter Lab',
        metricUnit: '%',
        secondaryMetricLabel: 'Parameter Memenuhi',
      },
    ],
  },
  {
    id: 'ling_pengukuran_kerja',
    branch: 'LINGKUNGAN',
    order: 5,
    title: 'Pengukuran Lingkungan Kerja',
    shortTitle: 'Pengukuran Lingkungan Kerja',
    description:
      'Pusat pengelolaan jadwal pelaksanaan pengukuran faktor fisik, kimia, biologi, dan ergonomi lingkungan kerja — terintegrasi antara Rencana Jadwal dan Realisasi Pelaksanaan.',
    flowchartChain: ['Lingkungan', 'Pengukuran Lingkungan Kerja'],
    defaultVerifierUnit: 'PPI',
    hasScheduleComparison: true,
    subFlows: [
      {
        id: 'ukur_rencana_jadwal',
        label: 'Rencana Jadwal Pelaksanaan',
        flowPath: 'Lingkungan → Pengukuran Lingkungan Kerja → Rencana Jadwal Pelaksanaan',
        defaultChecklist: [
          'Target bulan/tanggal pengukuran ditetapkan per unit/area rumah sakit',
          'Parameter faktor fisik, kimia, biologi, atau ergonomi ditentukan sesuai risiko unit',
          'Pihak pelaksana atau laboratorium terakreditasi KAN terkonfirmasi',
        ],
        metricLabel: 'Rencana Titik',
        metricUnit: 'Titik',
      },
      {
        id: 'ukur_realisasi_jadwal',
        label: 'Realisasi Jadwal Pelaksanaan',
        flowPath: 'Lingkungan → Pengukuran Lingkungan Kerja → Realisasi Jadwal Pelaksanaan',
        defaultChecklist: [
          'Tanggal aktual pengukuran dan jumlah titik terealisasi tercatat lengkap',
          'Dokumen laporan hasil uji / pengukuran telah diunggah ke arsip',
          'Indikator kesesuaian rencana vs realisasi dan kepatuhan NAB telah dievaluasi',
        ],
        metricLabel: 'Realisasi Titik',
        metricUnit: 'Titik',
        secondaryMetricLabel: 'Capaian (%)',
      },
      {
        id: 'ukur_ergonomi',
        label: 'Pengukuran & Evaluasi Ergonomi',
        flowPath: 'Lingkungan → Pengukuran Lingkungan Kerja → Pengukuran Ergonomi Kerja',
        defaultChecklist: [
          'Penilaian postur kerja (REBA / RULA / ROSA / NIOSH Lifting) dilakukan per unit',
          'Keluhan muskuloskeletal (MSDs) dan faktor risiko stasiun kerja teridentifikasi',
          'Rekomendasi perbaikan ergonomi & tindak lanjut unit terdokumentasi',
        ],
        metricLabel: 'Staf Dievaluasi',
        metricUnit: 'Staf',
      },
      {
        id: 'ukur_jadwal',
        label: 'Rencana vs Realisasi Pengukuran',
        flowPath: 'Lingkungan → Pengukuran Lingkungan Kerja → Rencana vs Realisasi',
        defaultChecklist: [
          'Titik sampling ruangan kritis (OK, ICU, Lab) tercakup',
          'Hasil uji laboratorium KAN memenuhi NAB',
        ],
        metricLabel: 'Rencana Titik',
        metricUnit: 'Titik',
        secondaryMetricLabel: 'Realisasi',
      },
    ],
  },
  {
    id: 'ling_kdm',
    branch: 'LINGKUNGAN',
    order: 6,
    title: 'Kawasan Dilarang Merokok (KDM)',
    shortTitle: 'Kawasan Dilarang Merokok',
    description:
      'Pemantauan kepatuhan Kawasan Dilarang Merokok (KDM), status rambu/poster, catatan temuan pelanggaran/puntung rokok, serta formulir Daftar Periksa inspeksi rutin per lokasi/lantai dan tindak lanjutnya.',
    flowchartChain: [
      'Lingkungan',
      'Kawasan Dilarang Merokok',
      'Pemantauan',
      'Daftar Periksa',
    ],
    defaultVerifierUnit: 'FMSGA',
    subFlows: [
      {
        id: 'kdm_pemantauan',
        label: 'Pemantauan KDM',
        flowPath: 'Lingkungan → Kawasan Dilarang Merokok → Pemantauan',
        defaultChecklist: [
          'Tidak ditemukan orang yang merokok atau menggunakan rokok elektrik (vape) di area rumah sakit',
          'Tidak tercium bau asap rokok di ruangan, koridor, tangga darurat, maupun toilet',
          'Tidak ditemukan puntung rokok, abu rokok, korek api, atau bungkus rokok di area pemantauan',
          'Tidak terdapat asbak atau tempat khusus membuang puntung rokok di dalam kawasan RS',
          'Rambu atau poster "Kawasan Dilarang Merokok" terpasang jelas, mudah terlihat, dan kondisi baik',
          'Tidak ditemukan iklan, promosi, sponsor, atau penjualan produk rokok di lingkungan RS',
        ],
        metricLabel: 'Kepatuhan KDM',
        metricUnit: '%',
      },
      {
        id: 'kdm_checklist',
        label: 'Daftar Periksa Kawasan Dilarang Merokok',
        flowPath: 'Lingkungan → Kawasan Dilarang Merokok → Daftar Periksa',
        defaultChecklist: [
          'Tidak ditemukan orang yang merokok atau menggunakan rokok elektrik (vape) di area rumah sakit',
          'Tidak tercium bau asap rokok di ruangan, koridor, tangga darurat, maupun toilet',
          'Tidak ditemukan puntung rokok, abu rokok, korek api, atau bungkus rokok di area pemantauan',
          'Tidak terdapat asbak atau tempat khusus membuang puntung rokok di dalam kawasan RS',
          'Rambu atau poster "Kawasan Dilarang Merokok" terpasang jelas, mudah terlihat, dan kondisi baik',
          'Tidak ditemukan iklan, promosi, sponsor, atau penjualan produk rokok di lingkungan RS',
        ],
        metricLabel: 'Kepatuhan Daftar Periksa',
        metricUnit: '%',
      },
    ],
  },
  {
    id: 'ling_limbah_b3',
    branch: 'LINGKUNGAN',
    order: 7,
    title: 'Pengelolaan Limbah B3 Medis',
    shortTitle: 'Limbah B3',
    description:
      'Pemantauan timbulan limbah B3 harian/berkala tiap unit, penyimpanan di TPS Limbah B3, status masa simpan maksimal, rekap pengangkutan pihak ketiga berizin, serta Daftar Periksa Pengelolaan Limbah B3.',
    flowchartChain: [
      'Lingkungan',
      'Limbah B3',
      'Pemantauan',
      'Daftar Periksa',
    ],
    defaultVerifierUnit: 'FMSGA',
    hasDocumentRef: true,
    subFlows: [
      {
        id: 'lb3_pemantauan',
        label: 'Pemantauan Limbah B3',
        flowPath: 'Lingkungan → Limbah B3 → Pemantauan',
        defaultChecklist: [
          'Penimbangan timbulan limbah B3 harian/berkala tercatat per unit',
          'Penyimpanan di TPS Limbah B3 sesuai masa simpan maksimal',
          'Pengangkutan oleh pihak ketiga berizin lengkap dengan Manifest Festronik',
        ],
        metricLabel: 'Timbulan / Volume',
        metricUnit: 'Kg',
      },
      {
        id: 'lb3_checklist',
        label: 'Daftar Periksa Pengelolaan Limbah B3',
        flowPath: 'Lingkungan → Limbah B3 → Daftar Periksa',
        defaultChecklist: [
          'Pemilahan wadah, kantong kuning, dan Kotak Pengaman Benda Tajam sesuai jenis limbah B3',
          'Pelabelan simbol B3 lengkap dan terbaca jelas',
          'Kondisi ruang TPS Limbah B3 memenuhi standar teknis & suhu',
          'Kelengkapan dokumen manifes Festronik dan buku catatan harian terjaga',
        ],
        metricLabel: 'Kepatuhan Daftar Periksa',
        metricUnit: '%',
      },
    ],
  },
  {
    id: 'ling_sampah_domestik',
    branch: 'LINGKUNGAN',
    order: 8,
    title: 'Buku Catatan Sampah Domestik (TPS)',
    shortTitle: 'Sampah Domestik',
    description: 'Pencatatan harian sampah domestik (daur ulang, residu, mudah terurai) dan pemantauan efisiensi TPS.',
    flowchartChain: ['Lingkungan', 'Sampah Domestik (TPS)'],
    defaultVerifierUnit: 'FMSGA',
    subFlows: [
      {
        id: 'dw_logbook',
        label: 'Buku Catatan Harian TPS',
        flowPath: 'Lingkungan → Sampah Domestik → Buku Catatan TPS',
        defaultChecklist: [
          'Pemilahan sampah daur ulang dan residu dilakukan',
          'Penimbangan harian oleh petugas TPS terdokumentasi',
        ],
        metricLabel: 'Total Berat',
        metricUnit: 'Kg',
      },
    ],
  },
  {
    id: 'ling_laporan_lingkungan',
    branch: 'LINGKUNGAN',
    order: 9,
    title: 'Laporan Lingkungan (Bukti Dokumen SKL & SIMPEL)',
    shortTitle: 'Pelaporan Lingkungan',
    description:
      'Pusat pengelolaan, unggah, notifikasi tenggat, dan arsip Bukti Dokumen pelaporan lingkungan hidup rumah sakit melalui platform SKL dan SIMPEL KLHK (RKL-RPL / UKL-UPL / TTE).',
    flowchartChain: [
      'Lingkungan',
      'Laporan Lingkungan',
      'Bukti Dokumen',
      'SKL & SIMPEL',
    ],
    defaultVerifierUnit: 'FMSGA',
    hasDocumentRef: true,
    subFlows: [
      {
        id: 'lap_skl',
        label: 'Bukti Dokumen — SKL',
        flowPath: 'Lingkungan → Laporan Lingkungan → Bukti Dokumen → SKL',
        defaultChecklist: [
          'Dokumen pelaporan SKL tersusun lengkap sesuai periode',
          'Tanda terima pelaporan SKL diunggah dan terarsip',
        ],
      },
      {
        id: 'lap_simpel',
        label: 'Bukti Dokumen — SIMPEL (KLHK)',
        flowPath: 'Lingkungan → Laporan Lingkungan → Bukti Dokumen → SIMPEL',
        defaultChecklist: [
          'Data RKL-RPL / UKL-UPL / swapantau diunggah ke SIMPEL KLHK',
          'Bukti Tanda Terima Elektronik (TTE) diterbitkan dan diarsipkan',
        ],
      },
    ],
  },
];

export const MODULE_MAP: Record<ModuleId, ModuleDefinition> = MODULE_CATALOG.reduce(
  (acc, mod) => {
    acc[mod.id] = mod;
    return acc;
  },
  {} as Record<ModuleId, ModuleDefinition>
);
