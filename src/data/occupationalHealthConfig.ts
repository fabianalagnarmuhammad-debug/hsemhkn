import type { ChecklistItem, HseRecord, RiskLevel } from '../types/hse';

export const INFECTION_STAFF_SUBCATEGORY = 'Identifikasi Staf Terpapar Infeksi';
export const INFECTION_AREA_SUBCATEGORY = 'Mapping Area Kerja Berbasis Risiko Infeksi';
export const STAFF_MCU_SUBCATEGORY = 'Monitoring Pemeriksaan Kesehatan Staf';
export const VIOLENCE_AREA_SUBCATEGORY = 'Daftar Area Berpotensi Kekerasan';

export type InfectionTransmissionRoute =
  | 'Airborne (TB / Aerosol)'
  | 'Bloodborne (HBV / HCV / HIV / NSI)'
  | 'Droplet (ISPA / Influenza / COVID-19)'
  | 'Kontak (MDRO / Cairan Tubuh)';

export type McuExamType =
  | 'MCU Berkala Tahunan'
  | 'Pemeriksaan Khusus (Risiko Infeksi / Radiasi)'
  | 'Pemeriksaan Khusus (Food Handler / Gizi)'
  | 'MCU Pra-Penempatan'
  | 'Evaluasi Pasca-Pajanan';

export type McuFitnessResult =
  | 'Fit to Work'
  | 'Fit dengan Catatan / Pengawasan'
  | 'Perlu Tindak Lanjut Medis';

export type ViolenceRiskCategory =
  | 'Kekerasan Fisik & Agitasi Pasien'
  | 'Kekerasan Verbal & Intimidasi'
  | 'Gangguan Akses & Keamanan Area';

export interface HealthChecklistTemplate {
  id: string;
  label: string;
  criterion: string;
}

export const HOSPITAL_HEALTH_UNITS: string[] = [
  'IGD & Triase Lantai 1',
  'ICU / ICCU / HCU Lantai 3',
  'NICU / PICU & Perinatologi',
  'Ruang Isolasi Tekanan Negatif (Airborne)',
  'Kamar Operasi (OK) & Ruang Pemulihan',
  'Laboratorium Patologi Klinik & Mikrobiologi',
  'CSSD & Laundry Infeksius',
  'Radiologi & Kedokteran Nuklir',
  'Poliklinik Paru / TB DOTS & Rawat Jalan',
  'Rawat Inap Tower A & Tower B',
  'Farmasi & Gudang Obat',
  'Instalasi Gizi / Dapur Utama',
  'Kasir, Admisi & Front Office Lantai 1',
  'TPS Limbah B3 Medis & Sanitasi',
  'Pos Keamanan, Lobby & Parkir Basement',
];

export const INFECTION_ROUTES: InfectionTransmissionRoute[] = [
  'Airborne (TB / Aerosol)',
  'Bloodborne (HBV / HCV / HIV / NSI)',
  'Droplet (ISPA / Influenza / COVID-19)',
  'Kontak (MDRO / Cairan Tubuh)',
];

export const MCU_EXAM_TYPES: McuExamType[] = [
  'MCU Berkala Tahunan',
  'Pemeriksaan Khusus (Risiko Infeksi / Radiasi)',
  'Pemeriksaan Khusus (Food Handler / Gizi)',
  'MCU Pra-Penempatan',
  'Evaluasi Pasca-Pajanan',
];

export const MCU_FITNESS_RESULTS: McuFitnessResult[] = [
  'Fit to Work',
  'Fit dengan Catatan / Pengawasan',
  'Perlu Tindak Lanjut Medis',
];

export const VIOLENCE_CATEGORIES: Array<{
  category: ViolenceRiskCategory;
  shortLabel: string;
  description: string;
}> = [
  {
    category: 'Kekerasan Fisik & Agitasi Pasien',
    shortLabel: 'Fisik & Agitasi',
    description:
      'Potensi kontak fisik, amuk/agitasi pasien gaduh gelisah, atau konflik di area layanan akut & triase.',
  },
  {
    category: 'Kekerasan Verbal & Intimidasi',
    shortLabel: 'Verbal & Intimidasi',
    description:
      'Potensi bentakan, ancaman, atau tekanan psikologis terhadap staf di area pendaftaran, kasir, dan antrean padat.',
  },
  {
    category: 'Gangguan Akses & Keamanan Area',
    shortLabel: 'Akses & Keamanan',
    description:
      'Potensi penyusupan, pencurian, atau kerawanan pada jam besuk malam, area parkir, dan akses terbatas.',
  },
];

// Checklist untuk Pendataan Staf Terpapar Infeksi (Pilar 1A)
export const STAFF_EXPOSURE_CHECKLIST_ITEMS: HealthChecklistTemplate[] = [
  {
    id: 'inf-staff-1',
    label: 'Identifikasi kelompok staf & lama paparan kerja terdokumentasi',
    criterion: 'Nama/kelompok staf, profesi, dan jam kerja pada zona berisiko telah dicatat.',
  },
  {
    id: 'inf-staff-2',
    label: 'Ketersediaan & kepatuhan pemakaian APD sesuai jalur transmisi',
    criterion: 'Masker N95/bedah, sarung tangan nitril, gown, dan pelindung mata tersedia & digunakan.',
  },
  {
    id: 'inf-staff-3',
    label: 'Status imunisasi dasar & booster (Hepatitis B / Influenza) terverifikasi',
    criterion: 'Titer Anti-HBs ≥ 10 mIU/mL atau jadwal vaksinasi lanjutan tercatat di HC/K3.',
  },
  {
    id: 'inf-staff-4',
    label: 'Pelatihan kewaspadaan isolasi & protokol pasca-pajanan (NSI/PPP) diikuti',
    criterion: 'Staf memahami alur cuci luka, pelaporan 1x24 jam ke K3/PPI, dan profilaksis.',
  },
  {
    id: 'inf-staff-5',
    label: 'Skrining kesehatan & tindak lanjut pemantauan pasca-paparan berjalan',
    criterion: 'Evaluasi klinis atau pemeriksaan serologi/foto toraks terjadwal sesuai risiko unit.',
  },
];

// Checklist untuk Mapping Area Kerja Berbasis Risiko Infeksi (Pilar 1B)
export const INFECTION_AREA_CONTROL_ITEMS: HealthChecklistTemplate[] = [
  {
    id: 'inf-area-1',
    label: 'Sistem ventilasi / tekanan udara (HEPA / ACH ≥ 12) memenuhi standar',
    criterion: 'Sirkulasi udara, filter HEPA, atau monitoring tekanan negatif ruang isolasi terukur.',
  },
  {
    id: 'inf-area-2',
    label: 'Fasilitas hand hygiene (wastafel, sabun, handrub) lengkap di setiap titik',
    criterion: 'Tersedia di pintu masuk, ruang tindakan, dan area kerja staf dengan isi terisi penuh.',
  },
  {
    id: 'inf-area-3',
    label: 'Stok APD khusus risiko infeksi & sharp container anti-tusuk memadai',
    criterion: 'Kotak Pengaman Benda Tajam tidak melebihi batas 3/4 dan APD sesuai matriks risiko selalu tersedia.',
  },
  {
    id: 'inf-area-4',
    label: 'Pemisahan alur bersih-kotor & pemilahan limbah infeksius (kuning) sesuai SOP',
    criterion: 'Tidak terjadi persilangan jalur alat steril/linen kotor dan limbah medis tertutup rapat.',
  },
  {
    id: 'inf-area-5',
    label: 'Dekontaminasi permukaan & jadwal disinfeksi area berjalan konsisten',
    criterion: 'Log pembersihan berkala serta kit penanganan tumpahan infeksius/cairan tubuh tersedia dan lengkap.',
  },
  {
    id: 'inf-area-6',
    label: 'Signage zona risiko infeksi & pembatasan akses non-petugas terpasang',
    criterion: 'Rambu peringatan airborne/droplet/kontak terlihat jelas di akses masuk unit.',
  },
];

// Checklist untuk Monitoring Pemeriksaan Kesehatan Staf / MCU (Pilar 2)
export const STAFF_MCU_CHECKLIST_ITEMS: HealthChecklistTemplate[] = [
  {
    id: 'mcu-1',
    label: 'Pemeriksaan fisik lengkap & tanda vital oleh dokter pemeriksa',
    criterion: 'Anamnesis riwayat kerja, tekanan darah, BMI, visus, dan status klinis umum tercatat.',
  },
  {
    id: 'mcu-2',
    label: 'Pemeriksaan laboratorium darah rutin, fungsi hati & metabolik',
    criterion: 'Hematologi lengkap, SGOT/SGPT, ureum/kreatinin, glukosa, dan profil lipid diperiksa.',
  },
  {
    id: 'mcu-3',
    label: 'Skrining penyakit menular & imunitas (HBsAg, Anti-HBs, Foto Toraks)',
    criterion: 'Wajib untuk staf klinis, IGD, ICU, OK, Lab, CSSD, dan unit risiko infeksi tinggi.',
  },
  {
    id: 'mcu-4',
    label: 'Pemeriksaan khusus sesuai bahaya unit (Audiometri / Dosimetri / Rectal Swab)',
    criterion: 'Disesuaikan bagi staf Radiologi, Gizi/Food Handler, Genset/Utility, atau Lab.',
  },
  {
    id: 'mcu-5',
    label: 'Klasifikasi kelaikan kerja (Layak Kerja / Layak dengan Catatan) diterbitkan',
    criterion: 'Rekomendasi dokter kesehatan kerja telah disampaikan ke Human Capital & unit terkait.',
  },
  {
    id: 'mcu-6',
    label: 'Tindak lanjut medis & jadwal evaluasi MCU berikutnya ditetapkan',
    criterion: 'Staf dengan temuan klinis mendapatkan rujukan/konseling dan tanggal MCU lanjutan.',
  },
];

// Checklist Mitigasi untuk Daftar Area Berpotensi Kekerasan (Pilar 3)
export const VIOLENCE_AREA_MITIGATION_ITEMS: HealthChecklistTemplate[] = [
  {
    id: 'vio-1',
    label: 'Tombol panik (Panic Tombol) / sistem aktivasi Kode Abu-abu aktif & teruji',
    criterion: 'Akses aktivasi cepat di meja layanan/nurse station terhubung ke pos sekuriti 24 jam.',
  },
  {
    id: 'vio-2',
    label: 'Pemantauan CCTV sudut penuh & pencahayaan area memadai 24 jam',
    criterion: 'Tidak ada titik buta (blind spot) dan rekaman tersimpan sesuai masa retensi.',
  },
  {
    id: 'vio-3',
    label: 'Kontrol akses pintu staf (access card / barrier fisik) berfungsi baik',
    criterion: 'Pemisahan jelas antara zona publik dan ruang kerja/istirahat petugas.',
  },
  {
    id: 'vio-4',
    label: 'Respons tim sekuriti (Code Grey) terlatih dengan waktu tanggap ≤ 3 menit',
    criterion: 'Jadwal patroli rutin dan simulasi penanganan pasien/pengunjung agitasi berjalan.',
  },
  {
    id: 'vio-5',
    label: 'Staf telah mengikuti pelatihan komunikasi terapeutik & teknik de-eskalasi',
    criterion: 'Petugas garda depan mampu meredakan konflik verbal dan menjaga jarak aman.',
  },
  {
    id: 'vio-6',
    label: 'Alur pelaporan insiden kekerasan & pendampingan psikologis/hukum tersedia',
    criterion: 'SOP Code Grey, poster Zero Tolerance kekerasan, dan mekanisme dukungan pasca-insiden aktif.',
  },
];

export function createHealthChecklist(
  templates: HealthChecklistTemplate[],
  defaultChecked = true
): ChecklistItem[] {
  return templates.map((t) => ({
    id: t.id,
    label: t.label,
    checked: defaultChecked,
    note: '',
  }));
}

export function computeHealthChecklistScore(checklist?: ChecklistItem[]): {
  passed: number;
  total: number;
  pct: number;
  findings: ChecklistItem[];
} {
  const items = checklist ?? [];
  const total = items.length;
  const passed = items.filter((item) => item.checked).length;
  const pct = total > 0 ? Math.round((passed / total) * 100) : 100;
  const findings = items.filter((item) => !item.checked);
  return { passed, total, pct, findings };
}

export function evaluateMcuScheduleStatus(dueDate?: string): {
  state: 'aman' | 'segera' | 'lewat' | 'belum_diatur';
  label: string;
  daysLeft: number | null;
} {
  if (!dueDate) {
    return { state: 'belum_diatur', label: 'Belum Dijadwalkan', daysLeft: null };
  }
  const target = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return { state: 'belum_diatur', label: 'Format Tanggal Tidak Valid', daysLeft: null };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return {
      state: 'lewat',
      label: `Lewat Jadwal (${Math.abs(diffDays)} hari)`,
      daysLeft: diffDays,
    };
  }
  if (diffDays <= 60) {
    return {
      state: 'segera',
      label: `Segera MCU (${diffDays} hari lagi)`,
      daysLeft: diffDays,
    };
  }
  return {
    state: 'aman',
    label: `Terjadwal (${diffDays} hari lagi)`,
    daysLeft: diffDays,
  };
}

// Matchers for k3_kesehatan_kerja records
export function isStaffInfectionExposureRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_kesehatan_kerja') return false;
  const sub = (record.subCategory || '').toLowerCase();
  return (
    sub.includes('identifikasi staf terpapar') ||
    sub.includes('staf terpapar infeksi') ||
    sub.includes('paparan infeksi staf')
  );
}

export function isInfectionRiskAreaRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_kesehatan_kerja') return false;
  const sub = (record.subCategory || '').toLowerCase();
  return (
    sub.includes('mapping area') ||
    sub.includes('berbasis risiko infeksi') ||
    sub.includes('area kerja berbasis risiko')
  );
}

export function isStaffMcuRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_kesehatan_kerja') return false;
  const sub = (record.subCategory || '').toLowerCase();
  return (
    sub.includes('pemeriksaan kesehatan') ||
    sub.includes('mcu') ||
    sub.includes('vaksinasi')
  );
}

export function isViolenceRiskAreaRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_kesehatan_kerja') return false;
  const sub = (record.subCategory || '').toLowerCase();
  return (
    sub.includes('berpotensi kekerasan') ||
    sub.includes('kekerasan') ||
    sub.includes('workplace violence')
  );
}

export function resolveViolenceCategory(record: HseRecord): ViolenceRiskCategory {
  const hay = `${record.documentRef || ''} ${record.title || ''} ${record.rcaSummary || ''}`.toLowerCase();
  if (hay.includes('verbal') || hay.includes('intimidasi') || hay.includes('ancaman')) {
    return 'Kekerasan Verbal & Intimidasi';
  }
  if (hay.includes('akses') || hay.includes('keamanan') || hay.includes('parkir') || hay.includes('penyusup')) {
    return 'Gangguan Akses & Keamanan Area';
  }
  return 'Kekerasan Fisik & Agitasi Pasien';
}

export function resolveInfectionRoute(record: HseRecord): InfectionTransmissionRoute {
  const hay = `${record.documentRef || ''} ${record.flowDetail || ''} ${record.rcaSummary || ''}`.toLowerCase();
  if (hay.includes('blood') || hay.includes('hbv') || hay.includes('nsi') || hay.includes('jarum')) {
    return 'Bloodborne (HBV / HCV / HIV / NSI)';
  }
  if (hay.includes('droplet') || hay.includes('ispa') || hay.includes('covid')) {
    return 'Droplet (ISPA / Influenza / COVID-19)';
  }
  if (hay.includes('kontak') || hay.includes('mdro') || hay.includes('cairan tubuh')) {
    return 'Kontak (MDRO / Cairan Tubuh)';
  }
  return 'Airborne (TB / Aerosol)';
}

export function resolveMcuExamType(record: HseRecord): McuExamType {
  const hay = `${record.documentRef || ''} ${record.title || ''} ${record.flowDetail || ''}`.toLowerCase();
  if (hay.includes('food') || hay.includes('gizi') || hay.includes('rectal')) {
    return 'Pemeriksaan Khusus (Food Handler / Gizi)';
  }
  if (hay.includes('pasca') || hay.includes('pajanan')) {
    return 'Evaluasi Pasca-Pajanan';
  }
  if (hay.includes('pra-penempatan') || hay.includes('karyawan baru')) {
    return 'MCU Pra-Penempatan';
  }
  if (hay.includes('khusus') || hay.includes('radiasi') || hay.includes('hepatitis') || hay.includes('infeksi')) {
    return 'Pemeriksaan Khusus (Risiko Infeksi / Radiasi)';
  }
  return 'MCU Berkala Tahunan';
}

export function createInitialOccupationalHealthSubRecords(): HseRecord[] {
  return [
    // === PILAR 1A: IDENTIFIKASI STAF TERPAPAR INFEKSI ===
    {
      id: 'rec-oh-inf-staff-01',
      code: 'INF-STF-2026-01',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: INFECTION_STAFF_SUBCATEGORY,
      flowDetail: 'Perawat & Dokter Jaga IGD / Triase Respirasi',
      title: 'Pendataan Staf IGD Terpapar Risiko Bloodborne & Airborne (28 Staf)',
      reportTitle: 'Identifikasi Staf Berisiko Paparan Infeksi — Unit IGD Lantai 1',
      location: 'IGD & Triase Lantai 1',
      date: '2026-11-18',
      dueDate: '2027-05-18',
      status: 'Sesuai',
      riskLevel: 'Tinggi',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 28,
      numericTarget: 28,
      numericUnit: 'Staf',
      documentRef: 'Bloodborne (HBV / HCV / HIV / NSI)',
      rcaSummary:
        'Paparan prosedur invasif, pemasangan infus/vena, cairan tubuh pasien emergensi, serta pasien suspek infeksi saluran napas akut.',
      checklist: createHealthChecklist(STAFF_EXPOSURE_CHECKLIST_ITEMS, true),
      notes:
        'Seluruh 28 staf IGD memiliki titer Anti-HBs protektif, fit-test N95 lulus, dan terlatih protokol pasca-pajanan NSI.',
      verifiedBy: 'Dr. Hendra Wijaya (PPI)',
      verifiedAt: '2026-11-19T09:15:00.000Z',
      createdAt: '2026-11-18T08:30:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-oh-inf-staff-02',
      code: 'INF-STF-2026-02',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: INFECTION_STAFF_SUBCATEGORY,
      flowDetail: 'Analis Kesehatan & Petugas Sampling Laboratorium',
      title: 'Pendataan Staf Laboratorium Patologi Klinik & Mikrobiologi (16 Staf)',
      reportTitle: 'Identifikasi Staf Terpapar Spesimen Infeksius — Laboratorium',
      location: 'Laboratorium Patologi Klinik & Mikrobiologi',
      date: '2026-11-22',
      dueDate: '2027-02-22',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Tinggi',
      pic: 'Dedi Handoko',
      assigneeUnit: 'PPI',
      numericValue: 16,
      numericTarget: 16,
      numericUnit: 'Staf',
      documentRef: 'Airborne (TB / Aerosol)',
      rcaSummary:
        'Penanganan spesimen sputum BTA/TB, darah vena, kultur mikrobiologi, dan potensi aerosol saat sentrifugasi.',
      checklist: STAFF_EXPOSURE_CHECKLIST_ITEMS.map((item, idx) => ({
        id: item.id,
        label: item.label,
        checked: idx !== 2,
        note:
          idx === 2
            ? '2 staf analis baru dijadwalkan booster vaksin Hepatitis B dosis ke-3 bulan Desember 2026.'
            : '',
      })),
      notes:
        '14 dari 16 staf sudah memiliki imunisasi lengkap; 2 staf baru dalam jadwal booster Hepatitis B bersama HC & PPI.',
      createdAt: '2026-11-22T10:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-oh-inf-staff-03',
      code: 'INF-STF-2026-03',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: INFECTION_STAFF_SUBCATEGORY,
      flowDetail: 'Petugas CSSD, Laundry Infeksius & Pengangkut Limbah B3',
      title: 'Pendataan Staf CSSD, Laundry & Sanitasi Limbah Infeksius (14 Staf)',
      reportTitle: 'Identifikasi Staf Terpapar Instrumen & Limbah Medis',
      location: 'CSSD & Laundry Infeksius',
      date: '2026-11-25',
      dueDate: '2027-05-25',
      status: 'Sesuai',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'PPI',
      numericValue: 14,
      numericTarget: 14,
      numericUnit: 'Staf',
      documentRef: 'Kontak (MDRO / Cairan Tubuh)',
      rcaSummary:
        'Kontak dengan instrumen bekas operasi, linen terkontaminasi darah/cairan tubuh, serta pengangkutan kantong kuning infeksius.',
      checklist: createHealthChecklist(STAFF_EXPOSURE_CHECKLIST_ITEMS, true),
      notes:
        'APD heavy-duty (apron kedap air, sarung tangan karet panjang, sepatu boots, face shield) tersedia lengkap dan teraudit.',
      createdAt: '2026-11-25T09:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // === PILAR 1B: MAPPING AREA KERJA BERBASIS RISIKO INFEKSI ===
    {
      id: 'rec-oh-inf-area-01',
      code: 'MAP-INF-2026-01',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: INFECTION_AREA_SUBCATEGORY,
      flowDetail: 'Zona Risiko Sangat Tinggi · Tekanan Negatif & HEPA Filter',
      title: 'Ruang Isolasi Tekanan Negatif (Airborne) & Triase Respirasi',
      reportTitle: 'Pemetaan Area Berbasis Risiko Infeksi — Ruang Isolasi & Triase',
      location: 'Ruang Isolasi Tekanan Negatif (Airborne)',
      date: '2026-11-20',
      status: 'Sesuai',
      riskLevel: 'Kritis',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 22,
      numericUnit: 'Staf',
      documentRef: 'Airborne (TB / Aerosol)',
      rcaSummary:
        'Paparan aerosol patogen airborne (TB paru aktif, infeksi respirasi berat) pada ruang perawatan bertekanan negatif.',
      checklist: createHealthChecklist(INFECTION_AREA_CONTROL_ITEMS, true),
      notes:
        'Diferensial tekanan magnehelic -15 Pa terverifikasi harian, pergantian udara 14 ACH, anteroom & masker N95 tersedia penuh.',
      verifiedBy: 'Dr. Hendra Wijaya (PPI)',
      verifiedAt: '2026-11-21T08:00:00.000Z',
      createdAt: '2026-11-20T13:00:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-oh-inf-area-02',
      code: 'MAP-INF-2026-02',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: INFECTION_AREA_SUBCATEGORY,
      flowDetail: 'Zona Risiko Tinggi · Prosedur Invasif & Cairan Tubuh',
      title: 'Kamar Operasi (OK), ICU & Laboratorium Mikrobiologi',
      reportTitle: 'Mapping Area Berbasis Risiko Infeksi — OK, ICU & Lab',
      location: 'Kamar Operasi (OK) & Ruang Pemulihan',
      date: '2026-11-21',
      status: 'Sesuai',
      riskLevel: 'Tinggi',
      pic: 'Dedi Handoko',
      assigneeUnit: 'PPI',
      numericValue: 46,
      numericUnit: 'Staf',
      documentRef: 'Bloodborne (HBV / HCV / HIV / NSI)',
      rcaSummary:
        'Tindakan pembedahan, pemasangan kateter sentral, penanganan benda tajam medis, dan paparan darah/cairan tubuh.',
      checklist: createHealthChecklist(INFECTION_AREA_CONTROL_ITEMS, true),
      notes:
        'Kotak Pengaman Benda Tajam benda tajam container, neutral zona passing instrumen tajam, dan double gloving diterapkan penuh.',
      createdAt: '2026-11-21T14:20:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-oh-inf-area-03',
      code: 'MAP-INF-2026-03',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: INFECTION_AREA_SUBCATEGORY,
      flowDetail: 'Zona Risiko Sedang · Layanan Rawat Jalan & Poliklinik',
      title: 'Poliklinik Paru / TB DOTS & Ruang Tunggu Rawat Jalan',
      reportTitle: 'Mapping Area Berbasis Risiko Infeksi — Poliklinik Rawat Jalan',
      location: 'Poliklinik Paru / TB DOTS & Rawat Jalan',
      date: '2026-11-24',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 19,
      numericUnit: 'Staf',
      documentRef: 'Droplet (ISPA / Influenza / COVID-19)',
      rcaSummary:
        'Kepadatan pasien batuk/ISPA pada jam puncak poli pagi berpotensi menimbulkan paparan droplet kepada perawat dan front office.',
      checklist: INFECTION_AREA_CONTROL_ITEMS.map((item, idx) => ({
        id: item.id,
        label: item.label,
        checked: idx !== 0,
        note:
          idx === 0
            ? 'Jadwal pembersihan pre-filter portable HEPA ruang tunggu poli paru dijadwalkan ulang minggu depan.'
            : '',
      })),
      notes:
        'Pemisahan kursi tunggu pasien batuk dan etika batuk sudah aktif; kalibrasi & penggantian pre-filter HEPA dalam proses FMSGA.',
      createdAt: '2026-11-24T11:10:00.000Z',
      createdBy: 'Siti Rahayu',
    },

    // === PILAR 2: MONITORING PEMERIKSAAN KESEHATAN STAF (MCU) ===
    {
      id: 'rec-oh-mcu-01',
      code: 'MCU-KH-2026-01',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: STAFF_MCU_SUBCATEGORY,
      flowDetail: 'Layak Kerja · 38/40 Staf Selesai (95%)',
      title: 'Pemeriksaan Khusus Risiko Infeksi & Anti-HBs Staf IGD, ICU & OK',
      reportTitle: 'Rekap Pemeriksaan Khusus Staf Risiko Infeksi Tinggi 2026',
      location: 'ICU / ICCU / HCU Lantai 3',
      date: '2026-11-15',
      dueDate: '2027-11-15',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'Human Capital',
      numericValue: 38,
      numericTarget: 40,
      numericUnit: 'Staf',
      documentRef: 'Pemeriksaan Khusus (Risiko Infeksi / Radiasi)',
      rcaSummary: 'Fit to Work',
      checklist: createHealthChecklist(STAFF_MCU_CHECKLIST_ITEMS, true),
      notes:
        '38 staf dinyatakan Layak Kerja dengan titer Anti-HBs protektif; 2 staf sedang cuti melahirkan dan dijadwalkan susulan.',
      verifiedBy: 'Human Capital MHKN',
      verifiedAt: '2026-11-16T10:00:00.000Z',
      createdAt: '2026-11-15T15:00:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-oh-mcu-02',
      code: 'MCU-GZ-2026-02',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: STAFF_MCU_SUBCATEGORY,
      flowDetail: 'Layak Kerja · 24/24 Penjamah Makanan (100%)',
      title: 'Pemeriksaan Khusus Food Handler (Rectal Swab & HBsAg) Instalasi Gizi',
      reportTitle: 'Monitoring Pemeriksaan Khusus Penjamah Makanan Semester II 2026',
      location: 'Instalasi Gizi / Dapur Utama',
      date: '2026-07-10',
      dueDate: '2027-01-10',
      status: 'Dalam Proses',
      riskLevel: 'Sedang',
      pic: 'Siti Rahayu',
      assigneeUnit: 'Human Capital',
      numericValue: 24,
      numericTarget: 24,
      numericUnit: 'Staf',
      documentRef: 'Pemeriksaan Khusus (Food Handler / Gizi)',
      rcaSummary: 'Fit to Work',
      checklist: createHealthChecklist(STAFF_MCU_CHECKLIST_ITEMS, true),
      notes:
        'Seluruh 24 penjamah makanan negatif Salmonella/Shigella pada Semester II; penjadwalan ulang Semester I 2027 segera dibuka.',
      createdAt: '2026-07-10T09:30:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-oh-mcu-03',
      code: 'MCU-RAD-2026-03',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: STAFF_MCU_SUBCATEGORY,
      flowDetail: 'Fit dengan Catatan / Pengawasan · 12/12 Radiografer',
      title: 'Pemeriksaan Khusus Pekerja Radiasi (Hematologi & Evaluasi TLD)',
      reportTitle: 'Rekap Pemeriksaan Kesehatan Khusus Radiografer & Dokter Radiologi',
      location: 'Radiologi & Kedokteran Nuklir',
      date: '2026-11-21',
      dueDate: '2027-05-21',
      status: 'Sesuai',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'Human Capital',
      numericValue: 12,
      numericTarget: 12,
      numericUnit: 'Staf',
      documentRef: 'Pemeriksaan Khusus (Risiko Infeksi / Radiasi)',
      rcaSummary: 'Fit dengan Catatan / Pengawasan',
      checklist: createHealthChecklist(STAFF_MCU_CHECKLIST_ITEMS, true),
      notes:
        'Dosis efektif TLD seluruh staf jauh di bawah NBD BAPETEN (20 mSv/tahun); 1 staf dengan catatan evaluasi tajam penglihatan ringan.',
      createdAt: '2026-11-21T11:45:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // === PILAR 3: DAFTAR AREA BERPOTENSI KEKERASAN (WORKPLACE VIOLENCE) ===
    {
      id: 'rec-oh-vio-01',
      code: 'VIO-AREA-2026-01',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: VIOLENCE_AREA_SUBCATEGORY,
      flowDetail: 'Code Grey Priority 1 · Layanan 24 Jam',
      title: 'Area Triase & Ruang Tunggu IGD (Shift Malam & Akhir Pekan)',
      reportTitle: 'Pemetaan Area Berpotensi Kekerasan — IGD & Triase Lantai 1',
      location: 'IGD & Triase Lantai 1',
      date: '2026-11-19',
      status: 'Sesuai',
      riskLevel: 'Tinggi',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      documentRef: 'Kekerasan Fisik & Agitasi Pasien',
      rcaSummary:
        'Tingginya tekanan emosional keluarga pasien gawat darurat, pasien gaduh gelisah/intoksikasi, dan potensi ketidakpuasan waktu tunggu triase.',
      checklist: createHealthChecklist(VIOLENCE_AREA_MITIGATION_ITEMS, true),
      notes:
        'Panic button meja triase terhubung langsung ke pos sekuriti (respon < 2 menit), 1 personel sekuriti standby 24 jam di pintu IGD, dan pelatihan de-eskalasi staf telah selesai.',
      verifiedBy: 'Suwari (Kadep FMSGA)',
      verifiedAt: '2026-11-20T09:00:00.000Z',
      createdAt: '2026-11-19T10:30:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-oh-vio-02',
      code: 'VIO-AREA-2026-02',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: VIOLENCE_AREA_SUBCATEGORY,
      flowDetail: 'Code Grey Priority 2 · Area Transaksi & Antrean',
      title: 'Konter Kasir, Billing, Admisi & Pengambilan Obat Farmasi',
      reportTitle: 'Pemetaan Area Berpotensi Kekerasan — Kasir, Admisi & Farmasi',
      location: 'Kasir, Admisi & Front Office Lantai 1',
      date: '2026-11-23',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Siti Rahayu',
      assigneeUnit: 'FMSGA',
      documentRef: 'Kekerasan Verbal & Intimidasi',
      rcaSummary:
        'Potensi konflik verbal/intimidasi terkait verifikasi penjaminan asuransi, estimasi biaya perawatan, serta antrean farmasi pada jam sibuk.',
      checklist: VIOLENCE_AREA_MITIGATION_ITEMS.map((item, idx) => ({
        id: item.id,
        label: item.label,
        checked: idx !== 0,
        note:
          idx === 0
            ? 'Penambahan tombol panik silent alarm di konter billing sayap barat sedang dalam instalasi FMSGA.'
            : '',
      })),
      notes:
        'Poster Zero Tolerance kekerasan terhadap tenaga kesehatan terpasang; ruang konseling privat penjaminan aktif digunakan untuk meredam komplain.',
      createdAt: '2026-11-23T13:15:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-oh-vio-03',
      code: 'VIO-AREA-2026-03',
      moduleId: 'k3_kesehatan_kerja',
      branch: 'K3',
      subCategory: VIOLENCE_AREA_SUBCATEGORY,
      flowDetail: 'Code Grey Priority 2 · Akses Malam & Parkir',
      title: 'Akses Parkir Basement, Lift Servis & Pintu Jam Besuk Rawat Inap',
      reportTitle: 'Pemetaan Area Berpotensi Kekerasan — Parkir Basement & Akses Malam',
      location: 'Pos Keamanan, Lobby & Parkir Basement',
      date: '2026-11-24',
      status: 'Sesuai',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      documentRef: 'Gangguan Akses & Keamanan Area',
      rcaSummary:
        'Kerawanan pulang shift malam karyawan di area parkir basement serta potensi pengunjung memaksa masuk di luar jam besuk rawat inap.',
      checklist: createHealthChecklist(VIOLENCE_AREA_MITIGATION_ITEMS, true),
      notes:
        'Pencahayaan LED basement 100% menyala, patroli sekuriti tiap 60 menit dengan guard tour, serta access card karyawan wajib aktif setelah pukul 21.00 WIB.',
      createdAt: '2026-11-24T16:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
  ];
}

export function normalizeRiskLevel(level?: RiskLevel): RiskLevel {
  return level ?? 'Sedang';
}
