import type {
  ChecklistItem,
  ContractorAuditItem,
  HseRecord,
  PcraDailyChecklistItem,
  PcraEvaluationItem,
  PcraParameterAssessment,
  PcraParameterKey,
  PcraPatientRiskGroup,
  PcraRiskClass,
  PcraRiskMatrixRow,
  PcraWorkType,
  RiskLevel,
} from '../types/hse';

// Sub-category constants for the pillars of Konstruksi & Renovasi (k3_konstruksi_renovasi)
export const PCRA_ASSESSMENT_SUBCATEGORY = 'Asesmen Risiko PCRA';
export const PCRA_EVALUATION_SUBCATEGORY = 'Penilaian Asesmen PCRA';
export const PCRA_FOLLOWUP_SUBCATEGORY = 'Tindak Lanjut PCRA';
export const CONTRACTOR_AUDIT_SUBCATEGORY = 'Audit Kepatuhan Kontraktor';
export const CONSTRUCTION_DRILL_SUBCATEGORY = 'Simulasi Wabah & Kedaruratan Konstruksi';
export const PCRA_DAILY_CHECKLIST_SUBCATEGORY = 'Checklist Harian PCRA';
export const PCRA_MONITORING_SUBCATEGORY = 'Monitoring PCRA';
export const PCRA_HASIL_MONITORING_SUBCATEGORY = 'Hasil Monitoring PCRA';

export interface PcraParameterMeta {
  key: PcraParameterKey;
  label: string;
  shortLabel: string;
  description: string;
  defaultHazard: string;
  defaultMitigation: string;
}

export const PCRA_PARAMETERS: PcraParameterMeta[] = [
  {
    key: 'kualitas_udara',
    label: 'Kualitas Udara',
    shortLabel: 'Kualitas Udara',
    description: 'Pengendalian debu konstruksi, partikulat PM2.5/PM10, bau cat/pelarut, dan ventilasi/HEPA.',
    defaultHazard: 'Sebaran debu renovasi, aerosol material, dan bau pelarut ke koridor perawatan.',
    defaultMitigation: 'Pasang partisi kedap debu lantai-ke-plafon, exhaust fan HEPA, dan sticky mat di pintu proyek.',
  },
  {
    key: 'ppi',
    label: 'PPI (Pencegahan dan Pengendalian Infeksi)',
    shortLabel: 'PPI / ICRA',
    description: 'Pencegahan infeksi nosokomial (Aspergillus spp.), tekanan negatif ruang, jalur material & limbah.',
    defaultHazard: 'Kontaminasi spora jamur/debu konstruksi menuju ruang pasien risiko tinggi/imunokompromais.',
    defaultMitigation: 'Terapkan kontrol ICRA sesuai kelas risiko, tekanan negatif kontinu, dan jalur angkut tertutup.',
  },
  {
    key: 'utilitas',
    label: 'Utilitas',
    shortLabel: 'Utilitas',
    description: 'Keberlangsungan listrik, HVAC, air bersih, vakum, gas medis (O2/N2O), dan sistem komunikasi.',
    defaultHazard: 'Gangguan suplai listrik, kebocoran pipa air/gas medis, atau terhentinya AHU/HVAC area sekitar.',
    defaultMitigation: 'Koordinasi shut-down terjadwal bersama FMS, pasang LOTO, dan siapkan jalur backup utilitas.',
  },
  {
    key: 'kebisingan',
    label: 'Kebisingan',
    shortLabel: 'Kebisingan',
    description: 'Pembatasan tingkat kebisingan (dBA) dari bor, gerinda, pemotongan besi/keramik agar tidak mengganggu pasien.',
    defaultHazard: 'Kebisingan > 75 dBA mengganggu istirahat pasien rawat inap, tindakan medis, dan komunikasi staf.',
    defaultMitigation: 'Jadwalkan pekerjaan bising di jam non-kritis, pasang peredam akustik, dan wajibkan ear plug pekerja.',
  },
  {
    key: 'getaran',
    label: 'Getaran',
    shortLabel: 'Getaran',
    description: 'Pengendalian getaran struktural dari pembobokan/jackhammer yang memengaruhi alat medis presisi.',
    defaultHazard: 'Getaran memengaruhi kalibrasi alat radiologi/cathlab/laboratorium serta kenyamanan pasien.',
    defaultMitigation: 'Gunakan metode potong rendah getaran, jadwalkan di luar jam operasional alat presisi, dan pantau struktur.',
  },
  {
    key: 'b3',
    label: 'B3 (Bahan Berbahaya & Beracun)',
    shortLabel: 'B3',
    description: 'Pengelolaan lem, cat, thinner, pelarut, semen kimia, tabung gas las, MSDS, dan limbah B3 proyek.',
    defaultHazard: 'Tumpahan pelarut/bahan kimia, paparan uap beracun, dan pembuangan sisa B3 tidak terpilah.',
    defaultMitigation: 'Sediakan MSDS di lokasi, simpan di lemari/area B3 berlabel dengan spill kit, dan serahkan limbah ke TPS B3.',
  },
  {
    key: 'keselamatan_kebakaran',
    label: 'Keselamatan Kebakaran',
    shortLabel: 'Keselamatan Kebakaran',
    description: 'Izin kerja panas (Hot Work Permit), proteksi sprinkler/detektor, ketersediaan APAR proyek, dan kompartemenisasi.',
    defaultHazard: 'Percikan las/gerinda memicu kebakaran material mudah terbakar atau menonaktifkan detektor tanpa kompensasi.',
    defaultMitigation: 'Terbitkan Hot Work Permit, sediakan APAR ABC 6 kg di area kerja, fire watch 60 menit, dan jaga sprinkler aktif.',
  },
  {
    key: 'prosedur_darurat',
    label: 'Prosedur Darurat (termasuk Layanan Darurat)',
    shortLabel: 'Prosedur & Layanan Darurat',
    description: 'Akses jalur evakuasi, akses IGD/ambulans/layanan darurat, nomor kode darurat RS, dan titik kumpul.',
    defaultHazard: 'Jalur evakuasi atau akses ambulans/layanan darurat terhalang material proyek saat kondisi darurat.',
    defaultMitigation: 'Pastikan koridor evakuasi & akses layanan darurat 100% bebas hambatan serta lakukan safety induction kode darurat RS.',
  },
];

export const PCRA_PARAMETER_MAP: Record<PcraParameterKey, PcraParameterMeta> = PCRA_PARAMETERS.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<PcraParameterKey, PcraParameterMeta>
);

export const PCRA_WORK_TYPES: Array<{ value: PcraWorkType; label: string; desc: string }> = [
  {
    value: 'Tipe A',
    label: 'Tipe A — Inspeksi & Non-Invasif',
    desc: 'Pekerjaan ringan tanpa debu (buka plafon terbatas, pengecatan ringan tanpa pengamplasan).',
  },
  {
    value: 'Tipe B',
    label: 'Tipe B — Skala Kecil, Durasi Singkat',
    desc: 'Pekerjaan durasi singkat dengan debu minimal (instalasi kabel, akses pipa/dinding terbatas).',
  },
  {
    value: 'Tipe C',
    label: 'Tipe C — Debu Sedang–Tinggi / Pembongkaran Terbatas',
    desc: 'Pembongkaran dinding/lantai sebagian, pengamplasan dinding, atau pekerjaan mekanikal/elektrikal besar.',
  },
  {
    value: 'Tipe D',
    label: 'Tipe D — Konstruksi / Renovasi Besar Multi-Shift',
    desc: 'Konstruksi mayor, pembongkaran penuh, renovasi struktur, atau pekerjaan > 1 shift berturut-turut.',
  },
];

export const PCRA_PATIENT_RISK_GROUPS: Array<{ value: PcraPatientRiskGroup; label: string; examples: string }> = [
  {
    value: 'Rendah',
    label: 'Kelompok 1 — Risiko Rendah',
    examples: 'Area perkantoran, ruang administrasi, gudang non-klinis, koridor publik.',
  },
  {
    value: 'Sedang',
    label: 'Kelompok 2 — Risiko Sedang',
    examples: 'Poliklinik rawat jalan, rehabilitasi medik, radiologi diagnostik, ruang tunggu pasien.',
  },
  {
    value: 'Tinggi',
    label: 'Kelompok 3 — Risiko Tinggi',
    examples: 'IGD, rawat inap, laboratorium, farmasi, endoskopi, hemodialisa, radiologi intervensi.',
  },
  {
    value: 'Sangat Tinggi',
    label: 'Kelompok 4 — Risiko Sangat Tinggi',
    examples: 'Kamar Operasi (OK), ICU/NICU/PICU, Cathlab, CSSD, Ruang Isolasi Tekanan Negatif, Kemoterapi.',
  },
];

export const CONSTRUCTION_LOCATIONS = [
  'Poliklinik Rawat Jalan Lantai 3',
  'Radiologi & Cathlab Lantai 2',
  'ICU / HCU & Ruang Isolasi Lantai 5',
  'Kamar Operasi (OK) Lantai 4',
  'IGD & Akses Ambulans Lantai 1',
  'Rawat Inap Tower B Lantai 10-12',
  'CSSD & Farmasi Sentral Lantai 2',
  'Lobi Utama & Koridor Layanan Darurat Lantai 1',
  'Ruang Utility, Chiller & Panel Basement B2',
];

export function computePcraRiskMatrix(
  workType: PcraWorkType,
  patientRiskGroup: PcraPatientRiskGroup
): { riskClass: PcraRiskClass; riskLevel: RiskLevel } {
  const matrix: Record<PcraPatientRiskGroup, Record<PcraWorkType, PcraRiskClass>> = {
    Rendah: { 'Tipe A': 'Kelas I', 'Tipe B': 'Kelas II', 'Tipe C': 'Kelas II', 'Tipe D': 'Kelas III' },
    Sedang: { 'Tipe A': 'Kelas I', 'Tipe B': 'Kelas II', 'Tipe C': 'Kelas III', 'Tipe D': 'Kelas IV' },
    Tinggi: { 'Tipe A': 'Kelas I', 'Tipe B': 'Kelas II', 'Tipe C': 'Kelas III', 'Tipe D': 'Kelas IV' },
    'Sangat Tinggi': { 'Tipe A': 'Kelas II', 'Tipe B': 'Kelas III', 'Tipe C': 'Kelas IV', 'Tipe D': 'Kelas IV' },
  };
  const riskClass = matrix[patientRiskGroup][workType];
  const riskLevel: RiskLevel =
    riskClass === 'Kelas IV'
      ? 'Kritis'
      : riskClass === 'Kelas III'
        ? 'Tinggi'
        : riskClass === 'Kelas II'
          ? 'Sedang'
          : 'Rendah';
  return { riskClass, riskLevel };
}

export function createDefaultPcraParameters(): PcraParameterAssessment[] {
  return PCRA_PARAMETERS.map((p) => ({
    key: p.key,
    label: p.label,
    impactScore: 2,
    potentialHazard: p.defaultHazard,
    mitigationPlan: p.defaultMitigation,
  }));
}

export function computePcraParametersAverage(parameters: PcraParameterAssessment[]): {
  totalScore: number;
  maxScore: number;
  percentage: number;
  highImpactCount: number;
} {
  if (parameters.length === 0) {
    return { totalScore: 0, maxScore: 24, percentage: 0, highImpactCount: 0 };
  }
  const totalScore = parameters.reduce((sum, p) => sum + p.impactScore, 0);
  const maxScore = parameters.length * 3;
  const percentage = Math.round((totalScore / maxScore) * 100);
  const highImpactCount = parameters.filter((p) => p.impactScore === 3).length;
  return { totalScore, maxScore, percentage, highImpactCount };
}

// === OFFICIAL MHKN 10-DOMAIN PCRA RISK MATRIX (D × P = R) ===
export interface PcraOfficialDomainMeta {
  no: number;
  formPemeriksaan: string;
  shortLabel: string;
  defaultHazard: string;
  defaultConsequence: string;
  defaultControlType: string;
  defaultMitigation: string;
  defaultPic: string;
  defaultInitialD: 1 | 2 | 3 | 4;
  defaultInitialP: 1 | 2 | 3 | 4;
  defaultResidualD: 1 | 2 | 3 | 4;
  defaultResidualP: 1 | 2 | 3 | 4;
}

export const PCRA_OFFICIAL_10_DOMAINS: PcraOfficialDomainMeta[] = [
  {
    no: 1,
    formPemeriksaan: 'Kualitas Udara (Eksternal, HVAC)',
    shortLabel: 'Kualitas Udara (HVAC)',
    defaultHazard: 'Sebaran partikulat debu konstruksi dari pembongkaran/pemasangan partisi dan potensi masuknya debu ke saluran duktus HVAC lokal.',
    defaultConsequence: 'Penurunan kualitas udara ruangan melebihi NAB debu (0,5 mg/m³), potensi kontaminasi sistem duktus HVAC, dan gangguan pernapasan/iritasi mata.',
    defaultControlType: 'Rekayasa Teknik (Engineering Control), Administrasi, APD',
    defaultMitigation: '1. Isolasi sistem HVAC area kerja & tutup ventilasi udara.\n2. Pasang partisi plastik/terpal rapat tanpa celah.\n3. Jaga tekanan negatif dengan HEPA filter/exhaust fan & vakum HEPA.\n4. Wajib masker & kacamata pelindung debu (goggle).',
    defaultPic: 'Kontraktor, FMSGA, PPI, K3RS (Dedi Handoko)',
    defaultInitialD: 3,
    defaultInitialP: 4,
    defaultResidualD: 2,
    defaultResidualP: 1,
  },
  {
    no: 2,
    formPemeriksaan: 'Pencegahan dan Pengendalian Infeksi (ICRA)',
    shortLabel: 'PPI (ICRA)',
    defaultHazard: 'Pekerjaan konstruksi di area risiko pasien/steril serta mobilitas petugas renovasi antara area renovasi dan non-renovasi.',
    defaultConsequence: 'Kontaminasi silang spora jamur/bakteri dan partikel debu konstruksi serta peningkatan risiko infeksi nosokomial (HAIs).',
    defaultControlType: 'Rekayasa Teknik (Engineering Control), Administrasi, APD',
    defaultMitigation: '1. Penerbitan Izin Konstruksi PPI & edukasi risiko infeksi.\n2. Pasang barrier tertutup rapat, keset rekat (adhesive mat), HEPA filter, dan shoe cover.\n3. Batasi akses keluar-masuk melalui jalur khusus.\n4. Pengepelan basah desinfektan, 5S/6S, dan general cleaning pasca renovasi.',
    defaultPic: 'KPPI / IPCN, Kontraktor, Unit Terkait, Kesling, K3RS',
    defaultInitialD: 4,
    defaultInitialP: 4,
    defaultResidualD: 2,
    defaultResidualP: 1,
  },
  {
    no: 3,
    formPemeriksaan: 'Utilitas',
    shortLabel: 'Utilitas',
    defaultHazard: 'Penonaktifan sementara utilitas (air domestik/RO, listrik, smoke detector), bahaya sengatan listrik saat wiring/MCB, dan risiko kebocoran pipa.',
    defaultConsequence: 'Terganggunya pasokan air/listrik lokal serta risiko kecelakaan kerja tersetrum, korsleting listrik, atau kebocoran pipa air/drainase.',
    defaultControlType: 'Rekayasa Teknik (Engineering Control), Administrasi (Izin Kerja Elektrik), APD',
    defaultMitigation: '1. Koordinasi & pemberitahuan penonaktifan sementara utilitas ke unit terkait.\n2. Cek tegangan/arus dengan Avometer, pastikan kabel tidak tertukar.\n3. General Connection Check pipa & kabel sebelum Power ON.\n4. Pengujian fungsi pasca renovasi & aktifkan kembali smoke detector.',
    defaultPic: 'FMSGA / Engineering, Kontraktor, K3RS',
    defaultInitialD: 4,
    defaultInitialP: 3,
    defaultResidualD: 2,
    defaultResidualP: 1,
  },
  {
    no: 4,
    formPemeriksaan: 'Kebisingan',
    shortLabel: 'Kebisingan',
    defaultHazard: 'Suara bising lokal saat pekerjaan pembongkaran (palu/pahat) dan pengeboran instalasi partisi/peralatan.',
    defaultConsequence: 'Gangguan kenyamanan pendengaran dan konsentrasi pada pekerja konstruksi maupun staf/pasien apabila melebihi NAB (85 dB).',
    defaultControlType: 'Rekayasa Teknik (Penutupan Area), Administrasi, APD',
    defaultMitigation: '1. Tutup rapat pintu akses & pasang partisi penghalang peredam suara.\n2. Pengaturan waktu kerja pekerjaan bising sesuai jadwal disepakati.\n3. Penggunaan APD pelindung telinga (ear plug / ear muff).\n4. Pemantauan harian keluhan kebisingan oleh Security & K3RS.',
    defaultPic: 'Kontraktor, K3RS, Security',
    defaultInitialD: 2,
    defaultInitialP: 3,
    defaultResidualD: 1,
    defaultResidualP: 1,
  },
  {
    no: 5,
    formPemeriksaan: 'Getaran',
    shortLabel: 'Getaran',
    defaultHazard: 'Paparan getaran mekanis lokal pada lengan/tangan saat membongkar/pengeboran serta getaran lantai saat pemindahan mesin/material.',
    defaultConsequence: 'Kelelahan otot tangan/lengan apabila getaran alat melebihi NAB (4 m/det² lengan/tangan, 0,5 m/det² seluruh tubuh).',
    defaultControlType: 'Administrasi, APD',
    defaultMitigation: '1. Pastikan peralatan kerja dan alat bantu pemindahan layak pakai saat briefing pagi.\n2. Wajibkan sarung tangan keselamatan (safety gloves) dan sepatu safety.\n3. Pemantauan harian oleh Security & K3RS terhadap gangguan pelayanan.',
    defaultPic: 'Kontraktor, K3RS, Security',
    defaultInitialD: 2,
    defaultInitialP: 2,
    defaultResidualD: 1,
    defaultResidualP: 1,
  },
  {
    no: 6,
    formPemeriksaan: 'Bahan dan Limbah Berbahaya',
    shortLabel: 'Bahan & Limbah B3',
    defaultHazard: 'Timbulan limbah konstruksi/puing serta penggunaan material perekat/las pipa PVC, pelarut, atau bahan cat saat finishing.',
    defaultConsequence: 'Sebaran debu/kotoran puing di jalur transportasi serta risiko iritasi kulit, mata, dan saluran pernapasan akibat uap bahan kimia/cat.',
    defaultControlType: 'Rekayasa Teknik, Administrasi, APD',
    defaultMitigation: '1. Tempatkan puing/limbah dalam wadah & troli tertutup rapat.\n2. Alur pembuangan melalui pintu khusus ke TPS berkoordinasi dengan Kesling.\n3. Sediakan kajian B3/MSDS & wajibkan APD lengkap (masker, sarung tangan, goggle, sepatu safety).\n4. Laksanakan 5S/6S setiap selesai bekerja.',
    defaultPic: 'Kontraktor, Kesling, PPI, K3RS, Security',
    defaultInitialD: 3,
    defaultInitialP: 3,
    defaultResidualD: 1,
    defaultResidualP: 1,
  },
  {
    no: 7,
    formPemeriksaan: 'Keselamatan Kebakaran',
    shortLabel: 'Keselamatan Kebakaran',
    defaultHazard: 'Potensi percikan api/bahaya kebakaran dari pekerjaan elektrikal/las serta penutupan sementara smoke detector selama pekerjaan berdebu.',
    defaultConsequence: 'Risiko kebakaran akibat korsleting/percikan api serta berkurangnya fungsi deteksi asap otomatis atau kepanikan akibat false alarm.',
    defaultControlType: 'Rekayasa Teknik (Proteksi Aktif), Administrasi (Izin Kerja & Sosialisasi), Alat Pemadam (APAR)',
    defaultMitigation: '1. Tutup sementara smoke detector secara terkontrol & wajib lepas + uji fungsi kembali pasca renovasi.\n2. Sediakan APAR siap pakai, pastikan sprinkler terhubung & akses APAR tidak terhalang.\n3. Terapkan aturan dilarang merokok, Izin Kerja Elektrikal, dan sosialisasi Code Red.',
    defaultPic: 'K3RS / Fire Safety, FMSGA, Kontraktor, Security',
    defaultInitialD: 4,
    defaultInitialP: 3,
    defaultResidualD: 2,
    defaultResidualP: 1,
  },
  {
    no: 8,
    formPemeriksaan: 'Keamanan',
    shortLabel: 'Keamanan',
    defaultHazard: 'Aktivitas keluar-masuk pekerja kontraktor eksternal, pengiriman/unloading material, serta potensi pekerja melewati area non-renovasi.',
    defaultConsequence: 'Risiko masuknya pihak tidak berkepentingan ke area terbatas/steril, gangguan keamanan aset RS, dan ketidaktertiban alur sirkulasi.',
    defaultControlType: 'Rekayasa Teknik (Pembatas Fisik), Administrasi (Izin Kerja & Pengawasan Security)',
    defaultMitigation: '1. Pendataan man power kontraktor (KTP, No HP, shift), wajib ID card/seragam, dan pengesahan Formulir Izin Kerja.\n2. Pasang barikade konstruksi & rambu "Area Akses Terbatas".\n3. Atur jalur khusus mobilisasi pekerja dan monitoring harian oleh Security (Code Grey & Code Black).',
    defaultPic: 'Security MHKN, Kontraktor, FMSGA, K3RS',
    defaultInitialD: 3,
    defaultInitialP: 3,
    defaultResidualD: 1,
    defaultResidualP: 1,
  },
  {
    no: 9,
    formPemeriksaan: 'Prosedur Kedaruratan, termasuk jalur/keluar alternatif dan akses ke layanan darurat',
    shortLabel: 'Prosedur Kedaruratan',
    defaultHazard: 'Potensi terhalangnya koridor/jalur evakuasi saat unloading material serta ketidaktahuan pekerja kontraktor terhadap prosedur evakuasi & kode darurat RS.',
    defaultConsequence: 'Hambatan jalur evakuasi darurat atau keterlambatan respon pekerja kontraktor apabila terjadi keadaan darurat medis, kebakaran, atau gempa.',
    defaultControlType: 'Administrasi (Sosialisasi Kode Darurat & Inspeksi), Rekayasa Teknik (Jalur Evakuasi)',
    defaultMitigation: '1. Pastikan konstruksi tidak memblokir jalur evakuasi & akses ke IGD (min. 2 akses keluar).\n2. Sosialisasi wajib prosedur evakuasi, lokasi APAR, titik kumpul, dan 8 Kode Darurat RS.\n3. Sediakan kotak P3K lengkap di lokasi proyek & pantau harian oleh Security.',
    defaultPic: 'K3RS, Security, Kontraktor, FMSGA',
    defaultInitialD: 3,
    defaultInitialP: 2,
    defaultResidualD: 1,
    defaultResidualP: 1,
  },
  {
    no: 10,
    formPemeriksaan: 'Bahaya lain yang mempengaruhi perawatan, pengobatan dan layanan',
    shortLabel: 'Bahaya Layanan & K3 Proyek',
    defaultHazard: 'Pelayanan unit klinis tetap berjalan di dekat area kerja serta bahaya keselamatan kerja konstruksi (tertimpa material, terjepit, jatuh dari tangga, terpeleset, ergonomi).',
    defaultConsequence: 'Gangguan kelancaran operasional pelayanan medis serta kecelakaan kerja personil kontraktor (luka memar/patah tulang, jatuh dari ketinggian, terkilir, ergonomi).',
    defaultControlType: 'Rekayasa Teknik (Alat Bantu & Barrier), Administrasi (JSA, Briefing, Jam Kerja, 5S), APD Lengkap',
    defaultMitigation: '1. Atur alur & waktu kerja sesuai izin kerja serta koordinasi operasional unit klinis.\n2. Briefing pagi setiap awal shift untuk cek kesehatan man power & kelayakan tools.\n3. Gunakan alat bantu kerja, komunikasi komando Leader, serta Body Harness saat bekerja di ketinggian.\n4. Wajib APD lengkap (helm, sepatu safety, sarung tangan, masker, rompi, kacamata safety) & 5S.',
    defaultPic: 'Kontraktor, Unit Klinis Terkait, FMSGA, K3RS',
    defaultInitialD: 4,
    defaultInitialP: 3,
    defaultResidualD: 2,
    defaultResidualP: 1,
  },
];

export function createDefaultPcraRiskRows(
  defaultPeriodLabel = '',
  defaultPicOverride?: string
): PcraRiskMatrixRow[] {
  return PCRA_OFFICIAL_10_DOMAINS.map((d) => ({
    no: d.no,
    formPemeriksaan: d.formPemeriksaan,
    identifikasiBahaya: d.defaultHazard,
    konsekuensiDampak: d.defaultConsequence,
    initialD: d.defaultInitialD,
    initialP: d.defaultInitialP,
    initialR: d.defaultInitialD * d.defaultInitialP,
    jenisPengendali: d.defaultControlType,
    langkahPerbaikan: d.defaultMitigation,
    residualD: d.defaultResidualD,
    residualP: d.defaultResidualP,
    residualR: d.defaultResidualD * d.defaultResidualP,
    pic: defaultPicOverride || d.defaultPic,
    tanggalPenyelesaian: defaultPeriodLabel || '-',
    status: 'Open (Proses)',
  }));
}

export function resolvePcraRiskRows(record: HseRecord): PcraRiskMatrixRow[] {
  const existing = record.pcraData?.riskRows;
  if (existing && existing.length > 0) {
    return existing.map((row, idx) => ({
      ...row,
      no: row.no || idx + 1,
      initialR: row.initialD * row.initialP,
      residualR: row.residualD * row.residualP,
    }));
  }

  // Backward-compatible mapping from legacy 8-parameter records into the official D × P = R table
  const legacyParams = record.pcraData?.parameters ?? [];
  const periodLabel =
    record.pcraData?.executionPeriod ||
    (record.pcraData?.startDate && record.pcraData?.endDate
      ? `${record.pcraData.startDate} s/d ${record.pcraData.endDate}`
      : record.date);
  const isClosed = record.status === 'Sesuai';

  return legacyParams.map((pm, idx) => {
    const initialD: 1 | 2 | 3 | 4 = pm.impactScore === 3 ? 4 : pm.impactScore === 2 ? 3 : 2;
    const initialP: 1 | 2 | 3 | 4 = pm.impactScore === 3 ? 3 : pm.impactScore === 2 ? 3 : 2;
    const residualD: 1 | 2 | 3 | 4 = pm.impactScore === 3 ? 2 : 1;
    const residualP: 1 | 2 | 3 | 4 = 1;
    return {
      no: idx + 1,
      formPemeriksaan: pm.label,
      identifikasiBahaya: pm.potentialHazard || '-',
      konsekuensiDampak: `Potensi gangguan keselamatan pasien, staf, dan operasional terkait ${pm.label}.`,
      initialD,
      initialP,
      initialR: initialD * initialP,
      jenisPengendali: 'Rekayasa Teknik (Engineering Control), Administrasi, APD',
      langkahPerbaikan: pm.mitigationPlan || '-',
      residualD,
      residualP,
      residualR: residualD * residualP,
      pic: `${record.pcraData?.contractorName || 'Kontraktor'}, K3RS (${record.pic})`,
      tanggalPenyelesaian: periodLabel,
      status: isClosed ? 'Closed (Selesai)' : 'Open (Proses)',
    };
  });
}

export function getPcraRiskScoreBand(score: number): 'high' | 'medium' | 'low' {
  if (score >= 12) return 'high';
  if (score >= 5) return 'medium';
  return 'low';
}

export function computePcraRiskMatrixSummary(rows: PcraRiskMatrixRow[]): {
  totalRows: number;
  maxInitialR: number;
  maxResidualR: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  closedCount: number;
  openCount: number;
  reductionPct: number;
} {
  if (rows.length === 0) {
    return {
      totalRows: 0,
      maxInitialR: 0,
      maxResidualR: 0,
      highCount: 0,
      mediumCount: 0,
      lowCount: 0,
      closedCount: 0,
      openCount: 0,
      reductionPct: 0,
    };
  }
  const initialSum = rows.reduce((s, r) => s + r.initialD * r.initialP, 0);
  const residualSum = rows.reduce((s, r) => s + r.residualD * r.residualP, 0);
  const maxInitialR = Math.max(...rows.map((r) => r.initialD * r.initialP));
  const maxResidualR = Math.max(...rows.map((r) => r.residualD * r.residualP));
  const highCount = rows.filter((r) => r.initialD * r.initialP >= 12).length;
  const mediumCount = rows.filter((r) => {
    const v = r.initialD * r.initialP;
    return v >= 5 && v < 12;
  }).length;
  const lowCount = rows.filter((r) => r.initialD * r.initialP < 5).length;
  const closedCount = rows.filter((r) => r.status === 'Closed (Selesai)').length;
  const openCount = rows.length - closedCount;
  const reductionPct =
    initialSum > 0 ? Math.max(0, Math.round(((initialSum - residualSum) / initialSum) * 100)) : 0;

  return {
    totalRows: rows.length,
    maxInitialR,
    maxResidualR,
    highCount,
    mediumCount,
    lowCount,
    closedCount,
    openCount,
    reductionPct,
  };
}

export const CSSD_PCRA_2025_RISK_ROWS: PcraRiskMatrixRow[] = [
  {
    no: 1,
    formPemeriksaan: 'Kualitas Udara (Eksternal, HVAC)',
    identifikasiBahaya:
      '1. Sebaran partikulat debu konstruksi sedang hingga tinggi (Tipe C) dari pembongkaran partisi mesin lama, pemasangan partisi gypsum baru, pengamplasan/finishing, dan pengecatan di ruang CSSD (area ruang sempit).\n2. Potensi masuknya debu konstruksi ke saluran ventilasi/sistem duktus HVAC lokal di area kerja CSSD (temuan audit intra-renovasi 15 Juli 2025: masih ditemukan debu renovasi di area kerja).',
    konsekuensiDampak:
      '1. Penurunan kualitas udara ruangan melebihi NAB debu (0,5 mg/m³) dan potensi kontaminasi sistem duktus udara/HVAC.\n2. Gangguan kesehatan pernapasan dan iritasi mata pada pekerja maupun staf CSSD serta risiko paparan debu ke area penyimpanan alat/bahan steril CSSD.',
    initialD: 3,
    initialP: 4,
    initialR: 12,
    jenisPengendali: 'Rekayasa Teknik (Engineering Control), Administrasi, APD',
    langkahPerbaikan:
      '1. Mengisolasi/menjauhkan sistem HVAC di area kerja dan menutup ventilasi udara untuk mencegah kontaminasi sistem duktus.\n2. Memasang penghalang debu (partisi plastik/terpal rapat tanpa celah) yang memisahkan area renovasi dengan area steril CSSD.\n3. Menjaga tekanan udara negatif di area kerja menggunakan unit filtrasi HEPA, mengoperasikan exhaust fan, serta menyiagakan tim vakum HEPA.\n4. Menyegel lubang, pipa, dan celah saluran, serta melakukan pembersihan debu sistem udara utama, penggantian/pembersihan filter, dan verifikasi keseimbangan tekanan udara pasca renovasi (23 Juli 2025).\n5. Mewajibkan pekerja menggunakan masker dan kacamata pelindung debu (goggle).',
    residualD: 2,
    residualP: 1,
    residualR: 2,
    pic: 'Kontraktor (Pak Eko), FMSGA (Agus Sujoko), PPI (Meyti Ramona), K3RS (Dedi Handoko)',
    tanggalPenyelesaian: '14 - 23 Juli 2025',
    status: 'Closed (Selesai)',
  },
  {
    no: 2,
    formPemeriksaan: 'Pencegahan dan Pengendalian Infeksi (ICRA)',
    identifikasiBahaya:
      '1. Pekerjaan konstruksi Tipe C pada area Kelompok Risiko 4 (Risiko Tertinggi / Level ICRA Kelas IV) di Ruang Sterilisasi (CSSD) yang berbatasan langsung dengan Ruang Penyimpanan Alat/Bahan Steril, Kamar Bedah/OT (lantai atas - Risiko Tertinggi), dan Ruang Linen (samping kiri - Risiko Tinggi).\n2. Mobilitas petugas renovasi yang terlihat masih bolak-balik antara area renovasi dan non-renovasi (temuan supervisi intra-renovasi 18 Juli 2025).',
    konsekuensiDampak:
      '1. Kontaminasi silang spora jamur/bakteri dan partikel debu konstruksi pada instrumen/bahan medis steril di CSSD serta linen rumah sakit.\n2. Peningkatan risiko infeksi nosokomial (HAIs) pada pasien kamar bedah (OT) dan pasien immunocompromised.',
    initialD: 4,
    initialP: 4,
    initialR: 16,
    jenisPengendali: 'Rekayasa Teknik (Engineering Control), Administrasi, APD',
    langkahPerbaikan:
      '1. Penerbitan Izin Konstruksi PPI (11 Juli 2025), edukasi risiko infeksi kepada staf & kontraktor, serta penerapan Tata Laksana ICRA Kelas IV secara penuh.\n2. Pemasangan barrier debu plastik/terpal tertutup rapat (metode kontrol kubus), penempatan keset rekat (adhesive mat) di pintu akses, penggunaan HEPA filter & vakum HEPA, serta pemakaian pelindung sepatu (shoe cover) yang wajib diganti setiap keluar area kerja.\n3. Pembatasan akses keluar-masuk dan penetapan jalur khusus mobilisasi petugas renovasi melalui pintu mengarah ke TPS, penggunaan toilet khusus di mushola/toilet portable, serta penutupan pintu akses umum.\n4. Pengepelan basah dengan desinfektan, program 5S/6S setiap akhir shift, dan general cleaning pasca renovasi sebelum barrier dibuka setelah diinspeksi Tim PPI.',
    residualD: 2,
    residualP: 1,
    residualR: 2,
    pic: 'KPPI / IPCN (Meyti Ramona), Kontraktor (Pak Eko), CSSD (Fajar), Kesling (Dea), K3RS (Dedi Handoko)',
    tanggalPenyelesaian: '14 - 23 Juli 2025',
    status: 'Closed (Selesai)',
  },
  {
    no: 3,
    formPemeriksaan: 'Utilitas',
    identifikasiBahaya:
      '1. Gangguan/penonaktifan sementara utilitas lokal di area dalam CSSD (saluran air domestik/RO, aliran listrik, dan penutupan sementara smoke detector).\n2. Bahaya sengatan listrik (tersetrum) saat instalasi trafo stepdown, wiring kabel mesin, pengeboran cover MCB, cek tegangan/arus listrik, dan Power ON.\n3. Risiko kesalahan koneksi atau kebocoran pada instalasi pipa air bersih, pipa pembuangan/drainase, dan penantian kesiapan sistem RO.',
    konsekuensiDampak:
      '1. Terganggunya pasokan air dan listrik lokal di area kerja CSSD serta tertundanya operasional mesin autoclave baru hingga sistem RO siap.\n2. Risiko kecelakaan kerja tersetrum listrik, hubungan arus pendek (korsleting), atau kebocoran pipa air/drainase di ruang CSSD.',
    initialD: 4,
    initialP: 3,
    initialR: 12,
    jenisPengendali: 'Rekayasa Teknik (Engineering Control), Administrasi (Izin Kerja Elektrik), APD',
    langkahPerbaikan:
      '1. Koordinasi dan pemberitahuan potensi penonaktifan sementara utilitas pada area dalam CSSD kepada unit terkait sebelum pekerjaan dimulai.\n2. Memastikan keamanan sumber listrik, mengecek tegangan/arus menggunakan Avometer saat menyambung kabel, memastikan tegangan sesuai kebutuhan mesin dan tidak ada kabel tertukar, serta memastikan tidak ada kabel di area pengeboran saat memasang cover MCB.\n3. Melakukan General Connection Check pada pipa drainase, pipa air, dan kabel sebelum Power ON & Trial, serta menunggu instalasi RO selesai sebelum training & operasional mesin.\n4. Melakukan pengujian fungsi pasca renovasi (23 Juli 2025) meliputi switch/tombol listrik, sumber & suhu air, kelancaran pipa pembuangan, serta pembukaan dan pengujian kembali smoke detector.',
    residualD: 2,
    residualP: 1,
    residualR: 2,
    pic: 'FMSGA / Engineering (Agus Sujoko, Reo), Kontraktor (Pak Eko, Ibnu Afan, Agus Sumantri), K3RS (Dedi Handoko)',
    tanggalPenyelesaian: '14 - 23 Juli 2025',
    status: 'Closed (Selesai)',
  },
  {
    no: 4,
    formPemeriksaan: 'Kebisingan',
    identifikasiBahaya:
      '1. Timbulnya suara bising lokal di dalam ruang CSSD saat pekerjaan pembongkaran partisi mesin lama (menggunakan palu dan pahat) serta pengeboran instalasi partisi baru dan cover MCB.\n2. Berdasarkan asesmen PCRA Poin D, kebisingan diperkirakan tidak mengganggu penghuni RS di lantai atas/bawah/sekitar, namun tetap berisiko bagi pekerja di area kerja.',
    konsekuensiDampak:
      '1. Gangguan kenyamanan pendengaran dan konsentrasi pada pekerja konstruksi maupun staf di dalam ruang CSSD apabila terpapar bising melebihi NAB (85 dB).',
    initialD: 2,
    initialP: 3,
    initialR: 6,
    jenisPengendali: 'Rekayasa Teknik (Penutupan Area), Administrasi, APD',
    langkahPerbaikan:
      '1. Menutup rapat pintu akses area kerja CSSD dan memasang partisi penghalang selama proses pembongkaran dan instalasi untuk meredam rambatan suara.\n2. Pengaturan waktu kerja pekerjaan sipil/pembongkaran partisi (14 - 15 Juli 2025) sesuai jadwal yang disepakati.\n3. Penyediaan dan penggunaan APD pelindung telinga (ear plug / ear muff) bagi pekerja konstruksi sesuai persyaratan K3 (NAB <= 85 dB).\n4. Pemantauan harian potensi gangguan kebisingan dan keluhan staf/pasien/pengunjung oleh tim Security dan K3RS setiap hari.',
    residualD: 1,
    residualP: 1,
    residualR: 1,
    pic: 'Kontraktor (Pak Eko), K3RS (Dedi Handoko), Security (Dede Suhardi, Sodiki, Gomes)',
    tanggalPenyelesaian: '14 - 22 Juli 2025',
    status: 'Closed (Selesai)',
  },
  {
    no: 5,
    formPemeriksaan: 'Getaran',
    identifikasiBahaya:
      '1. Paparan getaran mekanis lokal pada lengan dan tangan pekerja saat membongkar partisi beton/dinding dengan palu/pahat dan pengeboran, serta getaran lantai lokal saat unloading dan transfer mesin autoclave.\n2. Berdasarkan asesmen PCRA Poin E dan ICRA Langkah 8, kegiatan tidak menimbulkan risiko kerusakan struktur bangunan (tembok, atap, plafon) dan tidak mengganggu penghuni RS.',
    konsekuensiDampak:
      '1. Kelelahan otot tangan dan lengan pada pekerja konstruksi apabila getaran alat kerja melebihi NAB (4 m/det² pada lengan/tangan dan 0,5 m/det² pada seluruh tubuh).',
    initialD: 2,
    initialP: 2,
    initialR: 4,
    jenisPengendali: 'Administrasi, APD',
    langkahPerbaikan:
      '1. Memastikan seluruh peralatan kerja (part & tools) dan alat bantu pemindahan mesin dalam kondisi layak pakai saat briefing pagi agar getaran terkendali di bawah NAB.\n2. Mewajibkan penggunaan sarung tangan keselamatan (safety gloves) dan sepatu safety oleh seluruh pekerja saat membongkar partisi dan memindahkan mesin.\n3. Melakukan pemantauan harian oleh Security dan K3RS untuk memastikan kegiatan renovasi bebas dari getaran yang mengganggu pelayanan (khususnya kamar bedah/OT di lantai atas).',
    residualD: 1,
    residualP: 1,
    residualR: 1,
    pic: 'Kontraktor (Pak Eko), K3RS (Dedi Handoko), Security (Dede Suhardi, Sodiki, Gomes)',
    tanggalPenyelesaian: '14 - 22 Juli 2025',
    status: 'Closed (Selesai)',
  },
  {
    no: 6,
    formPemeriksaan: 'Bahan dan Limbah Berbahaya',
    identifikasiBahaya:
      '1. Timbulan limbah konstruksi dan sisa puing dari pembongkaran partisi beton lama serta pemasangan partisi gypsum baru (tidak mengandung asbes).\n2. Penggunaan material perekat/las pipa PVC saat instalasi pipa air & drainase (17 Juli 2025) serta bahan cat saat finishing pengecatan partisi mesin (19 Juli 2025).',
    konsekuensiDampak:
      '1. Sebaran debu dan kotoran dari sisa puing konstruksi di area kerja maupun jalur transportasi apabila tidak dikelola dalam wadah tertutup.\n2. Risiko iritasi kulit, mata, dan saluran pernapasan pada pekerja akibat paparan uap/bahan las PVC dan cat.',
    initialD: 3,
    initialP: 3,
    initialR: 9,
    jenisPengendali: 'Rekayasa Teknik, Administrasi, APD',
    langkahPerbaikan:
      '1. Menempatkan limbah konstruksi dan sisa puing di dalam wadah yang tertutup rapat sebelum diangkut serta menutup rapat troli/gerobak transportasi limbah.\n2. Mengatur alur pembuangan limbah dan puing melalui pintu khusus yang mengarah ke TPS di tempat yang telah ditentukan berkoordinasi dengan unit Kesling.\n3. Memberikan salinan dan kajian pengelolaan bahan berbahaya kepada kontraktor, memastikan posisi aman saat mengelas pipa PVC dan mengecat partisi, serta memakai APD lengkap (masker, sarung tangan, goggle, sepatu safety).\n4. Melaksanakan 5S/6S (General Cleaning) setiap selesai bekerja dan membersihkan seluruh sisa bahan bangunan pada akhir proyek.',
    residualD: 1,
    residualP: 1,
    residualR: 1,
    pic: 'Kontraktor (Pak Eko), Kesling (Dea), PPI (Meyti Ramona), K3RS (Dedi Handoko), Security',
    tanggalPenyelesaian: '14 - 23 Juli 2025',
    status: 'Closed (Selesai)',
  },
  {
    no: 7,
    formPemeriksaan: 'Keselamatan Kebakaran',
    identifikasiBahaya:
      '1. Potensi percikan api dan bahaya kebakaran dari pekerjaan elektrikal (instalasi trafo stepdown, wiring kabel mesin, penyambungan arus listrik, dan proses las pipa PVC).\n2. Penutupan sementara smoke detector di area sekitar renovasi CSSD selama pekerjaan berlangsung untuk meminimalisir terjadinya false alarm akibat debu konstruksi.',
    konsekuensiDampak:
      '1. Risiko terjadinya kebakaran akibat hubungan arus pendek (korsleting) atau percikan api di area kerja CSSD.\n2. Berkurangnya fungsi deteksi asap otomatis secara lokal selama smoke detector ditutup sementara, atau potensi kepanikan akibat false alarm jika detektor terpapar debu konstruksi.',
    initialD: 4,
    initialP: 3,
    initialR: 12,
    jenisPengendali:
      'Rekayasa Teknik (Proteksi Aktif), Administrasi (Izin Kerja & Sosialisasi), Alat Pemadam (APAR)',
    langkahPerbaikan:
      '1. Melakukan penutupan sementara secara terkontrol pada smoke detector di area sekitar renovasi selama aktivitas berdebu untuk mencegah false alarm, serta wajib melepaskan kembali penutup detektor dan menguji fungsinya dari panel kontrol saat post-renovasi (23 Juli 2025).\n2. Menyediakan APAR yang siap digunakan di lokasi kerja, memastikan jaringan sprinkler tetap terhubung ke saluran utama dengan tekanan cukup, dan menjaga akses APAR tidak terhalang.\n3. Menerapkan aturan bebas asap rokok dan api (rambu dilarang merokok), penerbitan Izin Kerja Elektrikal, pengecekan arus dengan Avometer, serta sosialisasi lokasi APAR, prosedur penanggulangan kebakaran, dan Code Red kepada seluruh pekerja.',
    residualD: 2,
    residualP: 1,
    residualR: 2,
    pic: 'K3RS / Fire Safety (Dedi Handoko), FMSGA (Agus Sujoko), Kontraktor (Pak Eko, Ibnu Afan), Security',
    tanggalPenyelesaian: '14 - 23 Juli 2025',
    status: 'Closed (Selesai)',
  },
  {
    no: 8,
    formPemeriksaan: 'Keamanan',
    identifikasiBahaya:
      '1. Aktivitas keluar-masuk 8 pekerja kontraktor eksternal (PT. Paramount Bed Indonesia & PT. Nusa Daya Engineering) serta proses pengiriman/unloading mesin autoclave dari parkir sisi utara melewati basement ke ruang CSSD.\n2. Temuan supervisi intra-renovasi (18 Juli 2025) di mana petugas renovasi terlihat masih bolak-balik antara area renovasi dan non-renovasi.',
    konsekuensiDampak:
      '1. Risiko masuknya pihak yang tidak berkepentingan ke area terbatas/steril CSSD serta potensi gangguan keamanan aset rumah sakit.\n2. Ketidaktertiban alur sirkulasi di sekitar area pelayanan penunjang rumah sakit.',
    initialD: 3,
    initialP: 3,
    initialR: 9,
    jenisPengendali: 'Rekayasa Teknik (Pembatas Fisik), Administrasi (Izin Kerja & Pengawasan Security)',
    langkahPerbaikan:
      '1. Pendataan daftar man power kontraktor (8 personil lengkap dengan identitas KTP, No HP, alamat, dan shift), kewajiban penggunaan ID card/seragam, serta pengesahan Formulir Izin Kerja oleh Security MHKN, K3RS, dan FMS.\n2. Pemasangan pembatas/barikade konstruksi, penutupan seluruh akses pintu untuk umum, serta pemasangan rambu "Area Akses Terbatas" dan "Tanda Pintu Harus Tertutup".\n3. Koordinasi dengan pelaksana renovasi untuk membatasi akses keluar-masuk dan mengatur jalur khusus mobilisasi pekerja (pintu arah TPS dan toilet khusus).\n4. Sosialisasi Code Grey & Code Black serta pelaksanaan monitoring harian kepatuhan tata tertib konstruksi oleh Team Leader Security setiap hari (14 - 22 Juli 2025).',
    residualD: 1,
    residualP: 1,
    residualR: 1,
    pic: 'Security MHKN (Dede Suhardi, Sodiki, Gomes), Kontraktor (Pak Eko, Ibnu Afan, Agus Sumantri), FMSGA (Agus Sujoko), K3RS (Dedi Handoko)',
    tanggalPenyelesaian: '14 - 22 Juli 2025',
    status: 'Closed (Selesai)',
  },
  {
    no: 9,
    formPemeriksaan:
      'Prosedur Kedaruratan, termasuk jalur/keluar alternatif dan akses ke layanan darurat',
    identifikasiBahaya:
      '1. Potensi terhalangnya koridor atau jalur keluar saat proses unloading mesin di parkir utara, unboxing palet, dan transfer mesin autoclave melalui basement menuju CSSD maupun penempatan peralatan kerja.\n2. Risiko ketidaktahuan pekerja kontraktor baru terhadap prosedur evakuasi bencana, lokasi titik kumpul, dan kode-kode darurat di Mayapada Hospital Kuningan.',
    konsekuensiDampak:
      '1. Hambatan pada jalur evakuasi darurat atau keterlambatan respon pekerja kontraktor apabila terjadi keadaan darurat medis, kebakaran, gempa bumi, atau bencana di rumah sakit.',
    initialD: 3,
    initialP: 2,
    initialR: 6,
    jenisPengendali: 'Administrasi (Sosialisasi Kode Darurat & Inspeksi), Rekayasa Teknik (Jalur Evakuasi)',
    langkahPerbaikan:
      '1. Memastikan konstruksi tidak memblokir jalan keluar yang disetujui maupun akses lalu lintas ke IGD/Emergency Room, serta tersedia minimal 2 akses keluar jalur evakuasi yang teridentifikasi jelas.\n2. Melakukan sosialisasi wajib kepada seluruh pekerja kontraktor mengenai prosedur evakuasi bencana, lokasi APAR, lokasi titik kumpul, dan 8 Kode Darurat RS (Code Blue, Red, Yellow, Grey, Black, Purple, Green, Pink).\n3. Menyediakan kotak P3K yang lengkap dan siap pakai di lokasi proyek.\n4. Melakukan pemantauan harian oleh Security (Poin E Form Monitoring) untuk memastikan tidak ada perubahan atau pemblokiran jalur evakuasi dan APAR selama proyek berlangsung.',
    residualD: 1,
    residualP: 1,
    residualR: 1,
    pic: 'K3RS (Dedi Handoko), Security (Dede Suhardi, Sodiki, Gomes), Kontraktor (Pak Eko), FMSGA (Agus Sujoko)',
    tanggalPenyelesaian: '14 - 22 Juli 2025',
    status: 'Closed (Selesai)',
  },
  {
    no: 10,
    formPemeriksaan: 'Bahaya lain yang mempengaruhi perawatan, pengobatan dan layanan',
    identifikasiBahaya:
      '1. Pelayanan sterilisasi di ruang CSSD tetap berjalan selama proyek berlangsung di area kerja yang sempit/terbatas di bagian belakang CSSD dekat area steril, serta mesin baru harus menunggu instalasi RO selesai sebelum dapat digunakan.\n2. Bahaya keselamatan kerja konstruksi (berdasarkan JSA 14 - 22 Juli 2025 & Izin Kerja): risiko tertimpa material beton/gypsum, terkena palu/pahat saat bongkar partisi, terjepit/tertimpa/terbentur saat unloading, transfer & positioning mesin autoclave, terjatuh dari tangga saat wiring kabel/instalasi pintu/finishing & pengecatan partisi, terpeleset/tersandung, cedera tulang belakang/ergonomi, serta risiko man power tidak sehat atau tools tidak layak pakai.',
    konsekuensiDampak:
      '1. Potensi gangguan kelancaran operasional sterilisasi alat medis di CSSD apabila jadwal dan batas area kerja tidak dikendalikan.\n2. Kecelakaan kerja pada personil kontraktor (luka memar/patah tulang akibat tertimpa/terjepit mesin atau terkena palu/pahat, cedera jatuh dari ketinggian/tangga, terkilir akibat terpeleset/tersandung, dan gangguan otot/ergonomi).',
    initialD: 4,
    initialP: 3,
    initialR: 12,
    jenisPengendali:
      'Rekayasa Teknik (Alat Bantu & Barrier), Administrasi (JSA, Briefing, Jam Kerja, 5S), APD Lengkap',
    langkahPerbaikan:
      '1. Pengaturan alur dan waktu kerja instalasi (dimulai pukul 08.00/09.00 pagi dan sesuai izin kerja), penutupan area kerja dengan terpal/partisi di belakang CSSD, pemindahan barang sekitar, serta koordinasi penyelesaian RO & training agar operasional CSSD tetap berjalan aman.\n2. Pelaksanaan Briefing Pagi di setiap awal shift untuk memastikan man power dalam kondisi sehat serta seluruh part & tools layak pakai.\n3. Penggunaan alat bantu kerja dan tali standar saat unloading & transfer mesin autoclave, penerapan komunikasi 1 arah/2 arah sesuai komando Leader, memastikan tidak ada orang di bawah saat memasang gypsum, serta wajib ada rekan yang memegangi tangga dan memakai Safety Body Harness saat bekerja di tangga/ketinggian.\n4. Pemakaian APD lengkap (helm safety, sepatu safety, sarung tangan, masker, rompi, kacamata safety) dan pelaksanaan 5S (General Cleaning) setiap selesai bekerja agar area bersih dan tidak ada benda kerja tertinggal.',
    residualD: 2,
    residualP: 1,
    residualR: 2,
    pic: 'Kontraktor (Pak Eko, Ibnu Afan, Agus Sumantri), CSSD (Fajar), FMSGA (Agus Sujoko, Kadek Sita), K3RS (Dedi Handoko)',
    tanggalPenyelesaian: '14 - 22 Juli 2025',
    status: 'Closed (Selesai)',
  },
];

// === SUB-SECTION 2: CHECKLIST PENILAIAN RISIKO PCRA (24 KRITERIA / 8 PARAMETER) ===
export interface PcraEvaluationTemplateItem {
  id: string;
  parameter: PcraParameterKey;
  label: string;
  weight: number;
}

export const PCRA_EVALUATION_TEMPLATE: PcraEvaluationTemplateItem[] = [
  // 1. Kualitas Udara
  {
    id: 'pcra-eval-01',
    parameter: 'kualitas_udara',
    label: 'Pekerjaan menghasilkan debu/partikulat halus dari pembongkaran, pemotongan, atau pengamplasan.',
    weight: 5,
  },
  {
    id: 'pcra-eval-02',
    parameter: 'kualitas_udara',
    label: 'Area proyek terhubung langsung dengan ducting HVAC/AHU zona pasien atau koridor klinis.',
    weight: 5,
  },
  {
    id: 'pcra-eval-03',
    parameter: 'kualitas_udara',
    label: 'Menggunakan material cat, lem, atau pelarut yang menimbulkan bau menyengat/VOC.',
    weight: 3,
  },
  // 2. PPI
  {
    id: 'pcra-eval-04',
    parameter: 'ppi',
    label: 'Berbatasan atau berada di atas/bawah ruang pasien risiko tinggi/sangat tinggi (OK, ICU, Isolasi, Cathlab).',
    weight: 6,
  },
  {
    id: 'pcra-eval-05',
    parameter: 'ppi',
    label: 'Memerlukan partisi kedap debu penuh (lantai ke plafon) dan sistem tekanan negatif HEPA.',
    weight: 5,
  },
  {
    id: 'pcra-eval-06',
    parameter: 'ppi',
    label: 'Jalur mobilisasi material & puing konstruksi melintasi area klinis/publik rumah sakit.',
    weight: 4,
  },
  // 3. Utilitas
  {
    id: 'pcra-eval-07',
    parameter: 'utilitas',
    label: 'Melibatkan pemutusan sementara (shut-down) listrik, air bersih, HVAC, atau gas medis.',
    weight: 6,
  },
  {
    id: 'pcra-eval-08',
    parameter: 'utilitas',
    label: 'Pekerjaan berdekatan dengan jalur pipa gas medis, kabel feeder utama, atau panel kelistrikan vital.',
    weight: 5,
  },
  {
    id: 'pcra-eval-09',
    parameter: 'utilitas',
    label: 'Memerlukan koordinasi backup utilitas (genset/UPS/tabung cadangan) dan prosedur LOTO.',
    weight: 4,
  },
  // 4. Kebisingan
  {
    id: 'pcra-eval-10',
    parameter: 'kebisingan',
    label: 'Menggunakan mesin/alat bertingkat bising tinggi (> 75 dBA: bor beton, gerinda, pemotong besi).',
    weight: 4,
  },
  {
    id: 'pcra-eval-11',
    parameter: 'kebisingan',
    label: 'Lokasi proyek berdekatan dengan ruang rawat inap, poliklinik, atau ruang tindakan pasien.',
    weight: 4,
  },
  {
    id: 'pcra-eval-12',
    parameter: 'kebisingan',
    label: 'Memerlukan pembatasan jam kerja bising serta peredam akustik sementara.',
    weight: 3,
  },
  // 5. Getaran
  {
    id: 'pcra-eval-13',
    parameter: 'getaran',
    label: 'Melibatkan pembobokan struktur/dinding/lantai (jackhammer/chipping) yang menimbulkan getaran.',
    weight: 4,
  },
  {
    id: 'pcra-eval-14',
    parameter: 'getaran',
    label: 'Berdekatan dengan alat medis presisi sensitif getaran (MRI, CT-Scan, Cathlab, Mikroskop OK/Lab).',
    weight: 5,
  },
  {
    id: 'pcra-eval-15',
    parameter: 'getaran',
    label: 'Memerlukan inspeksi struktur/plafon area sekitar sebelum dan sesudah pekerjaan.',
    weight: 3,
  },
  // 6. B3
  {
    id: 'pcra-eval-16',
    parameter: 'b3',
    label: 'Menyimpan atau menggunakan bahan B3 (thinner, resin, epoksi, gas las, bahan kimia korosif).',
    weight: 4,
  },
  {
    id: 'pcra-eval-17',
    parameter: 'b3',
    label: 'Berpotensi menghasilkan limbah B3 konstruksi (kaleng cat, pelarut, lampu TL, asbes/insulasi).',
    weight: 4,
  },
  {
    id: 'pcra-eval-18',
    parameter: 'b3',
    label: 'Memerlukan penempatan lemari/area B3 khusus, MSDS lengkap, dan spill kit di zona proyek.',
    weight: 3,
  },
  // 7. Keselamatan Kebakaran
  {
    id: 'pcra-eval-19',
    parameter: 'keselamatan_kebakaran',
    label: 'Melibatkan pekerjaan panas (pengelasan, pemotongan api, gerinda percik) yang memerlukan Hot Work Permit.',
    weight: 6,
  },
  {
    id: 'pcra-eval-20',
    parameter: 'keselamatan_kebakaran',
    label: 'Memengaruhi fungsi detektor asap, sprinkler, alarm kebakaran, atau kompartemenisasi tahan api.',
    weight: 5,
  },
  {
    id: 'pcra-eval-21',
    parameter: 'keselamatan_kebakaran',
    label: 'Memerlukan penempatan APAR proyek tambahan dan tindakan kompensasi Interim Life Safety Measures (ILSM).',
    weight: 4,
  },
  // 8. Prosedur Darurat (termasuk Layanan Darurat)
  {
    id: 'pcra-eval-22',
    parameter: 'prosedur_darurat',
    label: 'Berpotensi memengaruhi jalur evakuasi, pintu darurat, atau tangga darurat eksisting.',
    weight: 5,
  },
  {
    id: 'pcra-eval-23',
    parameter: 'prosedur_darurat',
    label: 'Berada di sekitar akses layanan darurat (IGD, jalur ambulans, akses pemadam kebakaran, atau Code Blue).',
    weight: 6,
  },
  {
    id: 'pcra-eval-24',
    parameter: 'prosedur_darurat',
    label: 'Memerlukan pengalihan rute evakuasi sementara dan briefing kode darurat RS bagi seluruh pekerja proyek.',
    weight: 4,
  },
];

export function createDefaultPcraEvaluationItems(): PcraEvaluationItem[] {
  return PCRA_EVALUATION_TEMPLATE.map((item) => ({
    id: item.id,
    parameter: item.parameter,
    label: item.label,
    weight: item.weight,
    answer: 'TIDAK',
    note: '',
  }));
}

export function computePcraEvaluationSummary(items: PcraEvaluationItem[]): {
  riskScore: number;
  maxApplicableScore: number;
  riskPercentage: number;
  yesCount: number;
  noCount: number;
  naCount: number;
  riskClass: PcraRiskClass;
  riskLevel: RiskLevel;
} {
  let riskScore = 0;
  let maxApplicableScore = 0;
  let yesCount = 0;
  let noCount = 0;
  let naCount = 0;

  for (const item of items) {
    if (item.answer === 'NA') {
      naCount += 1;
      continue;
    }
    maxApplicableScore += item.weight;
    if (item.answer === 'YA') {
      yesCount += 1;
      riskScore += item.weight;
    } else {
      noCount += 1;
    }
  }

  const riskPercentage =
    maxApplicableScore > 0 ? Math.round((riskScore / maxApplicableScore) * 100) : 0;

  let riskClass: PcraRiskClass = 'Kelas I';
  let riskLevel: RiskLevel = 'Rendah';

  if (riskPercentage >= 70) {
    riskClass = 'Kelas IV';
    riskLevel = 'Kritis';
  } else if (riskPercentage >= 45) {
    riskClass = 'Kelas III';
    riskLevel = 'Tinggi';
  } else if (riskPercentage >= 20) {
    riskClass = 'Kelas II';
    riskLevel = 'Sedang';
  }

  return {
    riskScore,
    maxApplicableScore,
    riskPercentage,
    yesCount,
    noCount,
    naCount,
    riskClass,
    riskLevel,
  };
}

// === SUB-SECTION 4: CHECKLIST AUDIT KEPATUHAN KONTRAKTOR (6 KATEGORI / 24 ITEM) ===
export interface ContractorAuditTemplateItem {
  id: string;
  category: string;
  item: string;
  criteria: string;
}

export const CONTRACTOR_AUDIT_CATEGORIES = [
  '1. Administrasi & Izin Kerja',
  '2. APD & Keselamatan Pekerja',
  '3. Pengendalian Debu & PPI / ICRA',
  '4. Utilitas & Pengelolaan B3',
  '5. Proteksi Kebakaran & Hot Work',
  '6. Jalur Evakuasi, Layanan Darurat & Housekeeping',
] as const;

export const CONTRACTOR_AUDIT_TEMPLATE: ContractorAuditTemplateItem[] = [
  // 1. Administrasi & Izin Kerja
  {
    id: 'ca-01',
    category: '1. Administrasi & Izin Kerja',
    item: 'Dokumen PCRA/ICRA & Izin Kerja (PTW)',
    criteria: 'Dokumen PCRA/ICRA dan Permit to Work (PTW) sah, masih berlaku, dan tertempel di pintu proyek.',
  },
  {
    id: 'ca-02',
    category: '1. Administrasi & Izin Kerja',
    item: 'Safety Induction & Daftar Pekerja',
    criteria: 'Seluruh pekerja telah mengikuti Safety Induction K3 RS dan terdaftar resmi di FMSGA/Security.',
  },
  {
    id: 'ca-03',
    category: '1. Administrasi & Izin Kerja',
    item: 'Identitas / ID Card Kontraktor',
    criteria: 'Setiap pekerja mengenakan ID Card Kontraktor/Visitor selama berada di lingkungan MHKN.',
  },
  {
    id: 'ca-04',
    category: '1. Administrasi & Izin Kerja',
    item: 'Rambu Peringatan & Pembatasan Akses',
    criteria: 'Terpasang rambu "Area Konstruksi — Dilarang Masuk Selain Petugas" dan informasi PIC proyek.',
  },
  // 2. APD & Keselamatan Pekerja
  {
    id: 'ca-05',
    category: '2. APD & Keselamatan Pekerja',
    item: 'Helm Keselamatan & Sepatu Safety',
    criteria: 'Seluruh pekerja di dalam zona proyek menggunakan safety helmet dan safety shoes standar.',
  },
  {
    id: 'ca-06',
    category: '2. APD & Keselamatan Pekerja',
    item: 'Rompi Reflektif, Masker & Sarung Tangan',
    criteria: 'Pekerja mengenakan rompi proyek, masker debu/respirator, dan sarung tangan sesuai jenis pekerjaan.',
  },
  {
    id: 'ca-07',
    category: '2. APD & Keselamatan Pekerja',
    item: 'Proteksi Kerja Ketinggian / Scaffolding',
    criteria: 'Tangga/scaffolding layak pakai, ber-tag aman, dan full body harness digunakan untuk kerja > 1,8 meter.',
  },
  {
    id: 'ca-08',
    category: '2. APD & Keselamatan Pekerja',
    item: 'Pelindung Mata & Telinga (Goggles/Ear Plug)',
    criteria: 'Pekerjaan pemotongan, gerinda, bor, atau las dilengkapi kacamata pelindung/face shield dan ear plug.',
  },
  // 3. Pengendalian Debu & PPI / ICRA
  {
    id: 'ca-09',
    category: '3. Pengendalian Debu & PPI / ICRA',
    item: 'Partisi Kedap Debu (Floor-to-Ceiling)',
    criteria: 'Partisi penghalang debu rapat tanpa celah, pintu tertutup otomatis/ber-zipper kedap debu.',
  },
  {
    id: 'ca-10',
    category: '3. Pengendalian Debu & PPI / ICRA',
    item: 'Exhaust HEPA & Tekanan Negatif',
    criteria: 'Mesin exhaust HEPA beroperasi, indikator tekanan negatif terpantau, dan exhaust mengarah aman.',
  },
  {
    id: 'ca-11',
    category: '3. Pengendalian Debu & PPI / ICRA',
    item: 'Sticky Mat / Keset Penangkap Debu',
    criteria: 'Sticky mat terpasang di pintu keluar proyek dalam kondisi bersih dan diganti secara berkala.',
  },
  {
    id: 'ca-12',
    category: '3. Pengendalian Debu & PPI / ICRA',
    item: 'Pengangkutan Material & Puing Tertutup',
    criteria: 'Material & puing diangkut dalam troli tertutup melalui lift barang/rute khusus di luar jam padat.',
  },
  // 4. Utilitas & Pengelolaan B3
  {
    id: 'ca-13',
    category: '4. Utilitas & Pengelolaan B3',
    item: 'Instalasi Kabel Listrik Sementara & ELCB',
    criteria: 'Kabel kerja tidak terkelupas, digantung aman dari genangan air, dan panel sementara dilengkapi ELCB.',
  },
  {
    id: 'ca-14',
    category: '4. Utilitas & Pengelolaan B3',
    item: 'Kepatuhan LOTO & Isolasi Utilitas',
    criteria: 'Pekerjaan pada panel listrik, HVAC, atau pipa utilitas menggunakan gembok/label LOTO dan izin FMS.',
  },
  {
    id: 'ca-15',
    category: '4. Utilitas & Pengelolaan B3',
    item: 'Penyimpanan B3, Label & MSDS',
    criteria: 'Cat, thinner, lem, dan bahan kimia proyek tersimpan rapi berlabel simbol B3 dengan MSDS tersedia.',
  },
  {
    id: 'ca-16',
    category: '4. Utilitas & Pengelolaan B3',
    item: 'Spill Kit & Pemilahan Limbah B3 Proyek',
    criteria: 'Tersedia spill kit B3 serta wadah khusus sisa B3 yang tidak dibuang ke saluran air/sampah umum.',
  },
  // 5. Proteksi Kebakaran & Hot Work
  {
    id: 'ca-17',
    category: '5. Proteksi Kebakaran & Hot Work',
    item: 'Hot Work Permit (Pekerjaan Panas)',
    criteria: 'Setiap pengelasan/gerinda percik memiliki Hot Work Permit aktif, fire blanket, dan petugas fire watch.',
  },
  {
    id: 'ca-18',
    category: '5. Proteksi Kebakaran & Hot Work',
    item: 'Ketersediaan APAR Proyek Siap Pakai',
    criteria: 'Minimal 1 unit APAR ABC 6 kg tersedia di area kerja, tidak kedaluwarsa, tekanan jarum di zona hijau.',
  },
  {
    id: 'ca-19',
    category: '5. Proteksi Kebakaran & Hot Work',
    item: 'Proteksi Detektor Asap & Sprinkler',
    criteria: 'Penutupan sementara smoke detector tercatat pada log kompensasi ILSM dan dibuka kembali seusai shift.',
  },
  {
    id: 'ca-20',
    category: '5. Proteksi Kebakaran & Hot Work',
    item: 'Larangan Merokok & Pengendalian Material Mudah Terbakar',
    criteria: 'Zero smoking di area proyek dan tidak ada penumpukan kardus/kayu/thinner dekat sumber panas.',
  },
  // 6. Jalur Evakuasi, Layanan Darurat & Housekeeping
  {
    id: 'ca-21',
    category: '6. Jalur Evakuasi, Layanan Darurat & Housekeeping',
    item: 'Jalur Evakuasi & Akses Layanan Darurat Bebas Hambatan',
    criteria: 'Koridor evakuasi, pintu darurat, hidran, dan akses menuju IGD/layanan darurat 100% bebas material.',
  },
  {
    id: 'ca-22',
    category: '6. Jalur Evakuasi, Layanan Darurat & Housekeeping',
    item: 'Pemahaman Nomor & Kode Darurat RS',
    criteria: 'Pengawas & pekerja kontraktor memahami Code Red, jalur evakuasi terdekat, dan titik kumpul MHKN.',
  },
  {
    id: 'ca-23',
    category: '6. Jalur Evakuasi, Layanan Darurat & Housekeeping',
    item: 'Kebersihan Area (Housekeeping) & Kontrol Bising/Getaran',
    criteria: 'Area kerja bersih dari paku/puing berserakan serta mematuhi jadwal pembatasan kebisingan & getaran.',
  },
  {
    id: 'ca-24',
    category: '6. Jalur Evakuasi, Layanan Darurat & Housekeeping',
    item: 'Kotak P3K Proyek Lengkap',
    criteria: 'Tersedia kotak P3K proyek dengan isi memadai dan tidak kedaluwarsa di area kerja kontraktor.',
  },
];

export function createDefaultContractorAuditItems(
  defaultMark: 'S' | 'TS' | 'NA' | '' = 'S'
): ContractorAuditItem[] {
  return CONTRACTOR_AUDIT_TEMPLATE.map((t) => ({
    id: t.id,
    category: t.category,
    item: t.item,
    criteria: t.criteria,
    mark: defaultMark,
    finding: '',
    actionPlan: '',
  }));
}

export function computeContractorAuditSummary(items: ContractorAuditItem[]): {
  sesuai: number;
  tidakSesuai: number;
  na: number;
  unanswered: number;
  applicable: number;
  compliancePct: number;
  riskLevel: RiskLevel;
} {
  let sesuai = 0;
  let tidakSesuai = 0;
  let na = 0;
  let unanswered = 0;

  for (const item of items) {
    if (item.mark === 'S') sesuai += 1;
    else if (item.mark === 'TS') tidakSesuai += 1;
    else if (item.mark === 'NA') na += 1;
    else unanswered += 1;
  }

  const applicable = sesuai + tidakSesuai;
  const compliancePct = applicable > 0 ? Math.round((sesuai / applicable) * 100) : 100;
  const riskLevel: RiskLevel =
    compliancePct < 70
      ? 'Kritis'
      : compliancePct < 85
        ? 'Tinggi'
        : compliancePct < 95
          ? 'Sedang'
          : 'Rendah';

  return { sesuai, tidakSesuai, na, unanswered, applicable, compliancePct, riskLevel };
}

// === SUB-SECTION 5: SIMULASI WABAH & KEDARURATAN BENCANA KONSTRUKSI ===
export const CONSTRUCTION_DRILL_CATEGORIES = [
  'Simulasi Kebakaran Area Konstruksi (Code Red)',
  'Simulasi Kebocoran Utilitas / Gas Medis / Listrik Proyek',
  'Simulasi Tumpahan B3 & Bahan Kimia Konstruksi',
  'Simulasi Paparan Debu / Wabah Infeksi (PPI / ICRA Breach)',
  'Simulasi Evakuasi Pasien Sekitar Area Renovasi',
] as const;

export type ConstructionDrillCategory = (typeof CONSTRUCTION_DRILL_CATEGORIES)[number];

export const CONSTRUCTION_DRILL_CHECKLIST_ITEMS: string[] = [
  'Pengawas proyek & tim HSE mengaktifkan kode darurat RS sesuai skenario konstruksi',
  'Seluruh pekerja kontraktor menghentikan pekerjaan & memutus sumber daya/gas proyek dengan aman',
  'Tim tanggap darurat merespons lokasi proyek sesuai target waktu tanggap (< 5 menit)',
  'Jalur evakuasi & akses layanan darurat (IGD/ambulans) tetap terbuka tanpa hambatan material',
  'Koordinasi lintas unit (HSE, FMS, PPI, Security, Unit Klinis sekitar) berjalan efektif',
  'Penggunaan APAR proyek / spill kit B3 / isolasi debu diperagakan sesuai SOP',
  'Seluruh pekerja kontraktor & staf sekitar tercatat lengkap saat absensi di titik kumpul',
  'Evaluasi pasca-simulasi (debriefing) & RTL perbaikan terdokumentasi dalam Laporan Simulasi',
];

export function createConstructionDrillChecklist(defaultChecked = true): ChecklistItem[] {
  return CONSTRUCTION_DRILL_CHECKLIST_ITEMS.map((label, idx) => ({
    id: `cd-chk-${idx + 1}`,
    label,
    checked: defaultChecked,
    note: '',
  }));
}

export function computeConstructionDrillScore(checklist?: ChecklistItem[]): {
  passed: number;
  total: number;
  percentage: number;
} {
  const list = checklist ?? [];
  if (list.length === 0) return { passed: 0, total: 0, percentage: 100 };
  const passed = list.filter((c) => c.checked).length;
  return {
    passed,
    total: list.length,
    percentage: Math.round((passed / list.length) * 100),
  };
}

// === CLASSIFIERS FOR ROUTING RECORDS ACROSS THE 5 PILLARS ===
export function isPcraRiskAssessmentRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_konstruksi_renovasi') return false;
  if (record.pcraData?.kind === 'pcra_assessment') return true;
  const sub = record.subCategory.toLowerCase();
  return (
    sub === PCRA_ASSESSMENT_SUBCATEGORY.toLowerCase() ||
    sub === 'asesmen pcra & icra' ||
    (sub.includes('asesmen') && !sub.includes('penilaian'))
  );
}

export function isPcraChecklistEvaluationRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_konstruksi_renovasi') return false;
  if (record.pcraData?.kind === 'pcra_evaluation') return true;
  const sub = record.subCategory.toLowerCase();
  return sub === PCRA_EVALUATION_SUBCATEGORY.toLowerCase() || sub.includes('penilaian');
}

export function isPcraFollowUpRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_konstruksi_renovasi') return false;
  if (record.pcraData?.kind === 'pcra_followup') return true;
  const sub = record.subCategory.toLowerCase();
  return sub === PCRA_FOLLOWUP_SUBCATEGORY.toLowerCase() || sub.includes('tindak lanjut');
}

export function isContractorAuditRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_konstruksi_renovasi') return false;
  if (record.pcraData?.kind === 'contractor_audit') return true;
  const sub = record.subCategory.toLowerCase();
  return (
    sub === CONTRACTOR_AUDIT_SUBCATEGORY.toLowerCase() ||
    sub.includes('audit') ||
    sub.includes('kontraktor')
  );
}

export function isConstructionDisasterDrillRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_konstruksi_renovasi') return false;
  if (record.pcraData?.kind === 'construction_drill') return true;
  const sub = record.subCategory.toLowerCase();
  return (
    sub === CONSTRUCTION_DRILL_SUBCATEGORY.toLowerCase() ||
    sub.includes('simulasi') ||
    sub.includes('drill') ||
    sub.includes('wabah')
  );
}


// === CHECKLIST HARIAN PCRA & MONITORING ===
// Pemeriksaan harian area konstruksi/renovasi mengikuti 8 parameter PCRA:
// dua butir per parameter, dijawab Sesuai (S) / Tidak Sesuai (TS) / N/A.
export const PCRA_DAILY_CHECKLIST_TEMPLATE: Array<{
  id: string;
  parameter: PcraParameterKey;
  label: string;
}> = [
  { id: 'harian-udara-1', parameter: 'kualitas_udara', label: 'Partisi kedap debu lantai-ke-plafon terpasang rapat, tidak ada celah kebocoran debu ke koridor perawatan' },
  { id: 'harian-udara-2', parameter: 'kualitas_udara', label: 'Exhaust/HEPA dan sticky mat berfungsi, area sekitar proyek bebas debu kasat mata' },
  { id: 'harian-ppi-1', parameter: 'ppi', label: 'Tekanan negatif ruang proyek terjaga dan jalur angkut material/limbah tertutup sesuai kelas ICRA' },
  { id: 'harian-ppi-2', parameter: 'ppi', label: 'Pekerja memakai APD sesuai ketentuan PPI dan tidak melintasi area pasien risiko tinggi' },
  { id: 'harian-utilitas-1', parameter: 'utilitas', label: 'Utilitas area sekitar (listrik, HVAC, air, gas medis) berfungsi normal, shut-down hanya sesuai jadwal koordinasi FMS' },
  { id: 'harian-utilitas-2', parameter: 'utilitas', label: 'LOTO terpasang pada pekerjaan utilitas yang sedang berlangsung dan jalur backup siap' },
  { id: 'harian-bising-1', parameter: 'kebisingan', label: 'Pekerjaan bising hanya pada jam yang disepakati dan tidak mengganggu pasien/staf' },
  { id: 'harian-bising-2', parameter: 'kebisingan', label: 'Peredam akustik terpasang dan pekerja memakai ear plug pada pekerjaan bising' },
  { id: 'harian-getaran-1', parameter: 'getaran', label: 'Metode kerja rendah getaran dipakai, tidak ada keluhan getaran dari unit sekitar' },
  { id: 'harian-getaran-2', parameter: 'getaran', label: 'Pekerjaan bergetar tidak bersamaan dengan operasional alat medis presisi di area terdampak' },
  { id: 'harian-b3-1', parameter: 'b3', label: 'Bahan kimia/B3 tersimpan berlabel di area B3 dengan MSDS tersedia dan spill kit siap' },
  { id: 'harian-b3-2', parameter: 'b3', label: 'Limbah B3 proyek terpilah dan diserahkan ke TPS B3, tidak ada tumpahan' },
  { id: 'harian-api-1', parameter: 'keselamatan_kebakaran', label: 'APAR tersedia dan tidak terhalang, jalur evakuasi dan pintu darurat bebas hambatan' },
  { id: 'harian-api-2', parameter: 'keselamatan_kebakaran', label: 'Pekerjaan panas (las/gerinda) berizin, ada fire watch dan bahan mudah terbakar dijauhkan' },
  { id: 'harian-darurat-1', parameter: 'prosedur_darurat', label: 'Rambu proyek, penanda jalur alternatif, dan nomor kontak darurat terpasang jelas' },
  { id: 'harian-darurat-2', parameter: 'prosedur_darurat', label: 'Akses ambulans/IGD dan jalur layanan darurat tidak terhalang material atau kendaraan proyek' },
];

export function createDefaultPcraDailyChecklistItems(): PcraDailyChecklistItem[] {
  return PCRA_DAILY_CHECKLIST_TEMPLATE.map((t) => ({ ...t, mark: '' as const, note: '' }));
}

export function computePcraDailyChecklistSummary(items: PcraDailyChecklistItem[]): {
  sesuai: number;
  tidakSesuai: number;
  na: number;
  belumDiisi: number;
  applicable: number;
  compliancePct: number;
} {
  const sesuai = items.filter((i) => i.mark === 'S').length;
  const tidakSesuai = items.filter((i) => i.mark === 'TS').length;
  const na = items.filter((i) => i.mark === 'NA').length;
  const belumDiisi = items.filter((i) => !i.mark).length;
  const applicable = sesuai + tidakSesuai;
  return {
    sesuai,
    tidakSesuai,
    na,
    belumDiisi,
    applicable,
    compliancePct: applicable === 0 ? 100 : Math.round((sesuai / applicable) * 100),
  };
}

/** Parameter yang lazim dipantau pada Monitoring PCRA beserta satuan bawaannya. */
export const PCRA_MONITORING_PARAMETERS: Array<{ label: string; unit: string }> = [
  { label: 'Kebisingan', unit: 'dBA' },
  { label: 'Debu / Partikulat (PM2.5)', unit: 'µg/m³' },
  { label: 'Debu / Partikulat (PM10)', unit: 'µg/m³' },
  { label: 'Tekanan Negatif Ruang Proyek', unit: 'Pa' },
  { label: 'Getaran', unit: 'mm/s' },
  { label: 'Suhu Ruangan', unit: '°C' },
  { label: 'Kelembaban Ruangan', unit: '%RH' },
  { label: 'Kualitas Udara / Bau Pelarut', unit: 'ppm' },
  { label: 'Lainnya', unit: '' },
];

export function isPcraDailyChecklistRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_konstruksi_renovasi') return false;
  if (record.pcraData?.kind === 'pcra_daily_checklist') return true;
  const sub = record.subCategory.toLowerCase();
  return sub === PCRA_DAILY_CHECKLIST_SUBCATEGORY.toLowerCase() || sub.includes('checklist harian');
}

export function isPcraMonitoringRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_konstruksi_renovasi') return false;
  if (record.pcraData?.kind === 'pcra_hasil_monitoring') return false;
  if (record.pcraData?.kind === 'pcra_monitoring') return true;
  const sub = record.subCategory.toLowerCase();
  if (sub.includes('hasil monitoring')) return false;
  return sub === PCRA_MONITORING_SUBCATEGORY.toLowerCase() || sub.includes('monitoring');
}

export function isPcraHasilMonitoringRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_konstruksi_renovasi') return false;
  if (record.pcraData?.kind === 'pcra_hasil_monitoring') return true;
  const sub = record.subCategory.toLowerCase();
  return sub === PCRA_HASIL_MONITORING_SUBCATEGORY.toLowerCase() || sub.includes('hasil monitoring');
}

// === SEED RECORDS FOR ALL 5 PILLARS OF KONSTRUKSI & RENOVASI (MHKN) ===
export function createInitialConstructionRenovationSubRecords(): HseRecord[] {
  // Helper to build evaluation items with specific 'YA' IDs
  const makeEvalItems = (yesIds: string[], naIds: string[] = []): PcraEvaluationItem[] => {
    const yesSet = new Set(yesIds);
    const naSet = new Set(naIds);
    return PCRA_EVALUATION_TEMPLATE.map((t) => ({
      id: t.id,
      parameter: t.parameter,
      label: t.label,
      weight: t.weight,
      answer: naSet.has(t.id) ? 'NA' : yesSet.has(t.id) ? 'YA' : 'TIDAK',
      note: yesSet.has(t.id) ? 'Teridentifikasi pada kajian pra-konstruksi, wajib mitigasi.' : '',
    }));
  };

  // Helper to build contractor audit items with specific 'TS' and 'NA' overrides
  const makeAuditItems = (
    tsNotes: Record<string, { finding: string; actionPlan: string }>,
    naIds: string[] = []
  ): ContractorAuditItem[] => {
    const naSet = new Set(naIds);
    return CONTRACTOR_AUDIT_TEMPLATE.map((t) => {
      const ts = tsNotes[t.id];
      if (ts) {
        return {
          ...t,
          mark: 'TS',
          finding: ts.finding,
          actionPlan: ts.actionPlan,
        };
      }
      if (naSet.has(t.id)) {
        return {
          ...t,
          mark: 'NA',
          finding: '',
          actionPlan: 'Tidak berlaku pada tahap pekerjaan saat ini.',
        };
      }
      return {
        ...t,
        mark: 'S',
        finding: '',
        actionPlan: '',
      };
    });
  };

  // 1. Asesmen Risiko PCRA — Proyek 1 (Renovasi Cathlab & Radiologi Lantai 2 — Kelas IV / Kritis)
  const cathlabParams: PcraParameterAssessment[] = [
    {
      key: 'kualitas_udara',
      label: 'Kualitas Udara',
      impactScore: 3,
      potentialHazard: 'Debu beton & partikulat renovasi berisiko masuk ke ruang tindakan Cathlab & Radiologi.',
      mitigationPlan: 'Partisi gypsum + plastik kedap floor-to-ceiling, 2 unit exhaust HEPA 24 jam, monitoring PM2.5.',
    },
    {
      key: 'ppi',
      label: 'PPI (Pencegahan dan Pengendalian Infeksi)',
      impactScore: 3,
      potentialHazard: 'Risiko kontaminasi Aspergillus spp. pada zona semi-steril Cathlab.',
      mitigationPlan: 'Terapkan ICRA Kelas IV, anteroom tekanan negatif (-2.5 Pa), sticky mat ganda, rute puing tertutup.',
    },
    {
      key: 'utilitas',
      label: 'Utilitas',
      impactScore: 3,
      potentialHazard: 'Pengalihan feeder listrik panel Cathlab dan jaringan gas medis O2/vakum dinding.',
      mitigationPlan: 'Shut-down terjadwal Minggu pukul 00.00–04.00 bersama FMS, penerapan LOTO dan backup UPS aktif.',
    },
    {
      key: 'kebisingan',
      label: 'Kebisingan',
      impactScore: 2,
      potentialHazard: 'Suara gerinda dan bor dinding mencapai 80 dBA saat jam pelayanan poliklinik radiologi.',
      mitigationPlan: 'Pekerjaan bising dibatasi pukul 18.00–21.00, sekat peredam akustik, wajib ear plug pekerja.',
    },
    {
      key: 'getaran',
      label: 'Getaran',
      impactScore: 3,
      potentialHazard: 'Getaran pembobokan lantai memengaruhi kalibrasi alat CT-Scan & C-Arm ruang sebelah.',
      mitigationPlan: 'Gunakan concrete cutter rendah getaran di luar jadwal tindakan, verifikasi kalibrasi oleh ATEM.',
    },
    {
      key: 'b3',
      label: 'B3 (Bahan Berbahaya & Beracun)',
      impactScore: 2,
      potentialHazard: 'Penggunaan epoksi lantai, lem vinyl, dan thinner menimbulkan uap VOC.',
      mitigationPlan: 'Lemari B3 terkunci, MSDS tertempel di pintu proyek, spill kit tersedia, exhaust aktif penuh.',
    },
    {
      key: 'keselamatan_kebakaran',
      label: 'Keselamatan Kebakaran',
      impactScore: 3,
      potentialHazard: 'Pekerjaan pengelasan bracket ceiling & penutupan sementara smoke detector area kerja.',
      mitigationPlan: 'Wajib Hot Work Permit, 2 unit APAR ABC 6 kg, fire blanket, fire watch 60 menit & log ILSM.',
    },
    {
      key: 'prosedur_darurat',
      label: 'Prosedur Darurat (termasuk Layanan Darurat)',
      impactScore: 2,
      potentialHazard: 'Material proyek berpotensi menyempitkan akses brankar emergensi dari IGD menuju Cathlab.',
      mitigationPlan: 'Koridor akses darurat dijaga minimal lebar 2,4 m bebas material; briefing Code Red/Blue seluruh pekerja.',
    },
  ];

  // 2. Asesmen Risiko PCRA — Proyek 2 (Renovasi Ruang Poliklinik Rawat Jalan Lantai 3 — Kelas III / Tinggi)
  const poliParams: PcraParameterAssessment[] = [
    {
      key: 'kualitas_udara',
      label: 'Kualitas Udara',
      impactScore: 2,
      potentialHazard: 'Debu pembongkaran partisi dan pengamplasan dinding di koridor poliklinik.',
      mitigationPlan: 'Partisi kedap debu, exhaust HEPA portabel, pembersihan basah (wet mopping) tiap akhir shift.',
    },
    {
      key: 'ppi',
      label: 'PPI (Pencegahan dan Pengendalian Infeksi)',
      impactScore: 2,
      potentialHazard: 'Perpindahan debu menuju ruang tunggu pasien & ruang tindakan poliklinik.',
      mitigationPlan: 'Terapkan ICRA Kelas III, sticky mat di pintu proyek, angkut puing dengan troli tertutup.',
    },
    {
      key: 'utilitas',
      label: 'Utilitas',
      impactScore: 2,
      potentialHazard: 'Relokasi titik stop kontak, penerangan LED, dan diffuser AC ruang periksa.',
      mitigationPlan: 'Isolasi MCB zona kerja dengan LOTO, uji kontinuitas & grounding bersama teknisi FMS.',
    },
    {
      key: 'kebisingan',
      label: 'Kebisingan',
      impactScore: 3,
      potentialHazard: 'Kebisingan pekerjaan pemasangan rangka hollow mengganggu konsultasi dokter-pasien.',
      mitigationPlan: 'Pekerjaan bising dilaksanakan setelah jam operasional poli (pukul 17.00–21.00 WIB).',
    },
    {
      key: 'getaran',
      label: 'Getaran',
      impactScore: 1,
      potentialHazard: 'Getaran ringan pemasangan sekrup & partisi gypsum.',
      mitigationPlan: 'Gunakan bor elektrik non-impact untuk area yang berbatasan langsung ruang periksa.',
    },
    {
      key: 'b3',
      label: 'B3 (Bahan Berbahaya & Beracun)',
      impactScore: 2,
      potentialHazard: 'Cat dinding low-VOC dan lem karpet/vinyl.',
      mitigationPlan: 'Pilih cat water-based low-VOC, simpan rapi berlabel B3 + MSDS, buang kaleng ke TPS B3.',
    },
    {
      key: 'keselamatan_kebakaran',
      label: 'Keselamatan Kebakaran',
      impactScore: 2,
      potentialHazard: 'Penggunaan alat potong elektrik dan material kardus/plastik kemasan.',
      mitigationPlan: 'Sediakan 1 unit APAR ABC 6 kg di area kerja dan bersihkan material mudah terbakar setiap hari.',
    },
    {
      key: 'prosedur_darurat',
      label: 'Prosedur Darurat (termasuk Layanan Darurat)',
      impactScore: 2,
      potentialHazard: 'Pemasangan partisi dekat koridor tangga darurat Lantai 3.',
      mitigationPlan: 'Pasang rambu arah evakuasi sementara yang jelas dan jaga akses pintu darurat tetap terbuka.',
    },
  ];

  // 3. Asesmen Risiko PCRA — Proyek 3 (Upgrade Sistem Tata Udara Ruang Isolasi ICU Lantai 5 — Kelas IV / Kritis)
  const icuParams: PcraParameterAssessment[] = [
    {
      key: 'kualitas_udara',
      label: 'Kualitas Udara',
      impactScore: 3,
      potentialHazard: 'Pekerjaan ducting AHU berisiko melepaskan debu lama dari dalam saluran udara.',
      mitigationPlan: 'Isolasi damper ruang aktif, vakum HEPA industrial, uji hitung partikel sebelum serah terima.',
    },
    {
      key: 'ppi',
      label: 'PPI (Pencegahan dan Pengendalian Infeksi)',
      impactScore: 3,
      potentialHazard: 'Paparan patogen/jamur pada pasien kritis di ICU dan Ruang Isolasi.',
      mitigationPlan: 'ICRA Kelas IV ketat, validasi tekanan negatif (-5 Pa) & 12 ACH bersama Komite PPI.',
    },
    {
      key: 'utilitas',
      label: 'Utilitas',
      impactScore: 3,
      potentialHazard: 'Pengalihan daya blower AHU & sensor differential pressure.',
      mitigationPlan: 'Backup unit AHU cadangan aktif, pemindahan beban dilakukan bertahap dengan izin FMS & Ka. Ruang ICU.',
    },
    {
      key: 'kebisingan',
      label: 'Kebisingan',
      impactScore: 2,
      potentialHazard: 'Suara pemasangan ducting & kipas uji coba mengganggu pasien ICU.',
      mitigationPlan: 'Pekerjaan fabrikasi ducting dilakukan di luar gedung; pemasangan di lokasi memakai alat rendah bising.',
    },
    {
      key: 'getaran',
      label: 'Getaran',
      impactScore: 2,
      potentialHazard: 'Getaran dudukan unit blower baru pada ruang mesin AHU lantai 5.',
      mitigationPlan: 'Pasang rubber vibration isolator pada dudukan blower dan cek kekencangan gantungan ducting.',
    },
    {
      key: 'b3',
      label: 'B3 (Bahan Berbahaya & Beracun)',
      impactScore: 2,
      potentialHazard: 'Sealant ducting, cairan pembersih koil, dan insulasi glasswool.',
      mitigationPlan: 'Gunakan sealant low-odor, MSDS tersedia, pekerja wajib masker N95 & sarung tangan.',
    },
    {
      key: 'keselamatan_kebakaran',
      label: 'Keselamatan Kebakaran',
      impactScore: 2,
      potentialHazard: 'Pengujian fire damper dan pemotongan besi siku gantungan ducting.',
      mitigationPlan: 'Pemotongan besi di workshop luar; APAR CO2 & ABC disiagakan di ruang AHU.',
    },
    {
      key: 'prosedur_darurat',
      label: 'Prosedur Darurat (termasuk Layanan Darurat)',
      impactScore: 3,
      potentialHazard: 'Jalur koridor menuju ICU merupakan jalur utama respons Code Blue dan transportasi pasien kritis.',
      mitigationPlan: 'Dilarang meletakkan material di koridor ICU; seluruh material ditarik masuk ke ruang AHU tertutup.',
    },
  ];

  // Evaluation checklists
  const evalCathlabItems = makeEvalItems([
    'pcra-eval-01',
    'pcra-eval-02',
    'pcra-eval-03',
    'pcra-eval-04',
    'pcra-eval-05',
    'pcra-eval-06',
    'pcra-eval-07',
    'pcra-eval-08',
    'pcra-eval-09',
    'pcra-eval-10',
    'pcra-eval-13',
    'pcra-eval-14',
    'pcra-eval-15',
    'pcra-eval-16',
    'pcra-eval-17',
    'pcra-eval-18',
    'pcra-eval-19',
    'pcra-eval-20',
    'pcra-eval-21',
    'pcra-eval-23',
    'pcra-eval-24',
  ]);
  const evalCathlabSummary = computePcraEvaluationSummary(evalCathlabItems);

  const evalPoliItems = makeEvalItems(
    [
      'pcra-eval-01',
      'pcra-eval-03',
      'pcra-eval-05',
      'pcra-eval-06',
      'pcra-eval-07',
      'pcra-eval-10',
      'pcra-eval-11',
      'pcra-eval-12',
      'pcra-eval-16',
      'pcra-eval-18',
      'pcra-eval-21',
      'pcra-eval-22',
      'pcra-eval-24',
    ],
    ['pcra-eval-14', 'pcra-eval-19']
  );
  const evalPoliSummary = computePcraEvaluationSummary(evalPoliItems);

  // Contractor audits
  const auditCathlabItems = makeAuditItems(
    {
      'ca-11': {
        finding: 'Sticky mat di pintu anteroom sisi timur sudah jenuh debu dan belum diganti sejak pagi.',
        actionPlan: 'Kontraktor wajib mengganti lembar sticky mat setiap 4 jam dan mencatat pada log harian PPI.',
      },
      'ca-15': {
        finding: '2 kaleng lem vinyl belum ditempeli label simbol B3 mudah menyala di rak proyek.',
        actionPlan: 'Tempel stiker simbol B3 + lampirkan MSDS terbaru maksimal 1×24 jam sebelum pekerjaan dilanjutkan.',
      },
    },
    ['ca-07']
  );
  const auditCathlabSummary = computeContractorAuditSummary(auditCathlabItems);

  const auditPoliItems = makeAuditItems(
    {
      'ca-08': {
        finding: '1 pekerja pemotong profil aluminium belum mengenakan kacamata safety (goggles).',
        actionPlan: 'Hentikan pemotongan sementara, wajibkan pemakaian safety goggles dan lakukan toolbox meeting ulang.',
      },
    },
    ['ca-17']
  );
  const auditPoliSummary = computeContractorAuditSummary(auditPoliItems);

  return [
    // ==================== 1. ASESMEN RISIKO PCRA ====================
    {
      id: 'rec-pcra-cssd-2025',
      code: 'PCRA-2025-CSSD',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: PCRA_ASSESSMENT_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Asesmen Risiko PCRA (10 Form Pemeriksaan)',
      title: 'Pekerjaan Instalasi Mesin Autoclave & Renovasi Partisi di Ruang CSSD Mayapada Hospital Kuningan',
      reportTitle: 'IDENTIFIKASI RISIKO PRE CONSTRUCTION RISK ASSESSMENT (PCRA) TAHUN 2025 — Ruang CSSD',
      location: 'CSSD & Farmasi Sentral Lantai 2',
      date: '2025-07-11',
      dueDate: '2025-07-23',
      status: 'Sesuai',
      riskLevel: 'Kritis',
      pic: 'Dedi Handoko',
      assigneeUnit: 'PPI',
      documentRef: 'Kelas IV',
      numericValue: computePcraRiskMatrixSummary(CSSD_PCRA_2025_RISK_ROWS).reductionPct,
      numericUnit: '%',
      notes:
        'Seluruh 10 domain pemeriksaan PCRA (Tipe C, Risiko Tertinggi, ICRA Kelas IV) telah diverifikasi selesai (10/10 Closed) bersama KPPI/IPCN, FMSGA, CSSD, Kesling, Security, dan Kontraktor.',
      pcraData: {
        kind: 'pcra_assessment',
        projectName:
          'Pekerjaan Instalasi Mesin Autoclave & Renovasi Partisi di Ruang CSSD Mayapada Hospital Kuningan',
        contractorName: 'PT. Paramount Bed Indonesia & PT. Nusa Daya Engineering',
        contractorPic: 'Pak Eko, Ibnu Afan, Agus Sumantri',
        workType: 'Tipe C',
        patientRiskGroup: 'Sangat Tinggi',
        riskClass: 'Kelas IV',
        startDate: '2025-07-14',
        endDate: '2025-07-22',
        executionPeriod: '14 - 22 Juli 2025',
        assessmentYear: 2025,
        signDateLabel: 'Jakarta, 11 Juli 2025',
        preparedByName: 'Dedi Handoko',
        preparedByRole: 'Unit Head HSE',
        approvedByName: 'Suwari',
        approvedByRole: 'Kadept FMSGA',
        impactedAreas:
          'Ruang Penyimpanan Alat/Bahan Steril CSSD, Kamar Bedah/OT (lantai atas), Ruang Linen (samping kiri)',
        parameters: cathlabParams,
        riskRows: CSSD_PCRA_2025_RISK_ROWS,
      },
      createdAt: '2025-07-11T09:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-pcra-01',
      code: 'PCRA-2026-008',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: PCRA_ASSESSMENT_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Asesmen Risiko PCRA (8 Parameter)',
      title: 'Asesmen Risiko PCRA Renovasi Ruang Poliklinik Rawat Jalan Lantai 3',
      reportTitle: 'Kajian Risiko Pra-Konstruksi (PCRA) Renovasi Poliklinik Lantai 3',
      location: 'Poliklinik Rawat Jalan Lantai 3',
      date: '2026-11-10',
      dueDate: '2026-12-20',
      status: 'Sesuai',
      riskLevel: 'Tinggi',
      pic: 'Dedi Handoko',
      assigneeUnit: 'PPI',
      documentRef: 'Kelas III',
      numericValue: computePcraParametersAverage(poliParams).percentage,
      numericUnit: '%',
      notes: 'Kajian 8 parameter PCRA selesai; partisi kedap debu & pembatasan jam bising setelah pukul 17.00 disetujui bersama PPI dan FMS.',
      pcraData: {
        kind: 'pcra_assessment',
        projectName: 'Renovasi Ruang Periksa & Koridor Poliklinik Lantai 3',
        contractorName: 'PT Graha Karya Medika',
        contractorPic: 'Ir. Hendra Wijaya',
        workType: 'Tipe C',
        patientRiskGroup: 'Sedang',
        riskClass: 'Kelas III',
        startDate: '2026-11-12',
        endDate: '2026-12-20',
        impactedAreas: 'Poli Penyakit Dalam, Poli Anak, Ruang Tunggu & Tangga Darurat Lantai 3',
        parameters: poliParams,
      },
      createdAt: '2026-11-10T10:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-pcra-assess-02',
      code: 'PCRA-2026-011',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: PCRA_ASSESSMENT_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Asesmen Risiko PCRA (8 Parameter)',
      title: 'Asesmen Risiko PCRA Renovasi Ruang Tindakan Cathlab & Radiologi Lantai 2',
      reportTitle: 'Kajian Risiko Pra-Konstruksi (PCRA) Renovasi Cathlab Lantai 2',
      location: 'Radiologi & Cathlab Lantai 2',
      date: '2026-11-18',
      dueDate: '2026-12-30',
      status: 'Sesuai',
      riskLevel: 'Kritis',
      pic: 'Dedi Handoko',
      assigneeUnit: 'PPI',
      documentRef: 'Kelas IV',
      numericValue: computePcraParametersAverage(cathlabParams).percentage,
      numericUnit: '%',
      notes: 'Proyek Kelas IV (Kritis): wajib anteroom tekanan negatif HEPA, LOTO gas medis/listrik, Hot Work Permit, dan akses emergensi IGD-Cathlab 100% bebas hambatan.',
      pcraData: {
        kind: 'pcra_assessment',
        projectName: 'Renovasi Ruang Tindakan Cathlab & Pemasangan Ceiling Bracket',
        contractorName: 'PT Pilar Konstruksi Nusantara',
        contractorPic: 'Rudi Hartono, ST',
        workType: 'Tipe D',
        patientRiskGroup: 'Sangat Tinggi',
        riskClass: 'Kelas IV',
        startDate: '2026-11-20',
        endDate: '2026-12-30',
        impactedAreas: 'Cathlab, CT-Scan Radiologi, Koridor Akses Brankar Emergensi Lantai 2',
        parameters: cathlabParams,
      },
      createdAt: '2026-11-18T09:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-pcra-assess-03',
      code: 'PCRA-2026-012',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: PCRA_ASSESSMENT_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Asesmen Risiko PCRA (8 Parameter)',
      title: 'Asesmen Risiko PCRA Upgrade Tata Udara & HEPA Ruang Isolasi ICU Lantai 5',
      reportTitle: 'Kajian Risiko Pra-Konstruksi (PCRA) Upgrade AHU Isolasi ICU Lantai 5',
      location: 'ICU / HCU & Ruang Isolasi Lantai 5',
      date: '2026-11-25',
      dueDate: '2026-12-28',
      status: 'Dalam Proses',
      riskLevel: 'Kritis',
      pic: 'Agus Prasetyo',
      assigneeUnit: 'PPI',
      documentRef: 'Kelas IV',
      numericValue: computePcraParametersAverage(icuParams).percentage,
      numericUnit: '%',
      notes: 'Menunggu persetujuan akhir jadwal pengalihan AHU cadangan dari Komite PPI dan Kepala Ruang ICU.',
      pcraData: {
        kind: 'pcra_assessment',
        projectName: 'Upgrade Ducting AHU & Filter HEPA Ruang Isolasi ICU',
        contractorName: 'PT Tata Udara Medika Mandiri',
        contractorPic: 'Bambang Suryanto',
        workType: 'Tipe C',
        patientRiskGroup: 'Sangat Tinggi',
        riskClass: 'Kelas IV',
        startDate: '2026-12-02',
        endDate: '2026-12-28',
        impactedAreas: 'Ruang Isolasi ICU 1-2, Ruang Mesin AHU Lantai 5, Koridor Code Blue ICU',
        parameters: icuParams,
      },
      createdAt: '2026-11-25T13:30:00.000Z',
      createdBy: 'Agus Prasetyo',
    },

    // ==================== 2. PENILAIAN ASESMEN PCRA ====================
    {
      id: 'rec-pcra-eval-01',
      code: 'PCRA-VAL-2026-01',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: PCRA_EVALUATION_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Checklist Penilaian Risiko PCRA',
      title: 'Checklist Penilaian Risiko PCRA — Renovasi Ruang Tindakan Cathlab Lantai 2',
      reportTitle: 'Formulir Penilaian Checklist Risiko PCRA Proyek Cathlab Lantai 2',
      location: 'Radiologi & Cathlab Lantai 2',
      date: '2026-11-19',
      status: 'Sesuai',
      riskLevel: evalCathlabSummary.riskLevel,
      pic: 'Dedi Handoko',
      assigneeUnit: 'PPI',
      documentRef: evalCathlabSummary.riskClass,
      numericValue: evalCathlabSummary.riskPercentage,
      numericTarget: evalCathlabSummary.maxApplicableScore,
      numericUnit: '%',
      secondaryValue: evalCathlabSummary.riskScore,
      secondaryLabel: 'Skor Risiko PCRA',
      checklist: evalCathlabItems.map((it) => ({
        id: it.id,
        label: `[${PCRA_PARAMETER_MAP[it.parameter].shortLabel}] ${it.label}`,
        checked: it.answer === 'YA',
        note: `${it.answer}${it.note ? ` — ${it.note}` : ''}`,
      })),
      notes: `Hasil penilaian 24 indikator PCRA: ${evalCathlabSummary.yesCount} kriteria risiko aktif (${evalCathlabSummary.riskScore}/${evalCathlabSummary.maxApplicableScore} poin = ${evalCathlabSummary.riskPercentage}%), ditetapkan ${evalCathlabSummary.riskClass} (${evalCathlabSummary.riskLevel}).`,
      pcraData: {
        kind: 'pcra_evaluation',
        linkedPcraCode: 'PCRA-2026-011',
        projectName: 'Renovasi Ruang Tindakan Cathlab & Pemasangan Ceiling Bracket',
        contractorName: 'PT Pilar Konstruksi Nusantara',
        workType: 'Tipe D',
        patientRiskGroup: 'Sangat Tinggi',
        riskClass: evalCathlabSummary.riskClass,
        evaluationItems: evalCathlabItems,
      },
      createdAt: '2026-11-19T11:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-pcra-eval-02',
      code: 'PCRA-VAL-2026-02',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: PCRA_EVALUATION_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Checklist Penilaian Risiko PCRA',
      title: 'Checklist Penilaian Risiko PCRA — Renovasi Poliklinik Rawat Jalan Lantai 3',
      reportTitle: 'Formulir Penilaian Checklist Risiko PCRA Proyek Poliklinik Lantai 3',
      location: 'Poliklinik Rawat Jalan Lantai 3',
      date: '2026-11-11',
      status: 'Sesuai',
      riskLevel: evalPoliSummary.riskLevel,
      pic: 'Dedi Handoko',
      assigneeUnit: 'PPI',
      documentRef: evalPoliSummary.riskClass,
      numericValue: evalPoliSummary.riskPercentage,
      numericTarget: evalPoliSummary.maxApplicableScore,
      numericUnit: '%',
      secondaryValue: evalPoliSummary.riskScore,
      secondaryLabel: 'Skor Risiko PCRA',
      checklist: evalPoliItems.map((it) => ({
        id: it.id,
        label: `[${PCRA_PARAMETER_MAP[it.parameter].shortLabel}] ${it.label}`,
        checked: it.answer === 'YA',
        note: `${it.answer}${it.note ? ` — ${it.note}` : ''}`,
      })),
      notes: `Hasil penilaian checklist PCRA: ${evalPoliSummary.yesCount} kriteria aktif (${evalPoliSummary.riskPercentage}%), ditetapkan ${evalPoliSummary.riskClass} (${evalPoliSummary.riskLevel}).`,
      pcraData: {
        kind: 'pcra_evaluation',
        linkedPcraCode: 'PCRA-2026-008',
        projectName: 'Renovasi Ruang Periksa & Koridor Poliklinik Lantai 3',
        contractorName: 'PT Graha Karya Medika',
        workType: 'Tipe C',
        patientRiskGroup: 'Sedang',
        riskClass: evalPoliSummary.riskClass,
        evaluationItems: evalPoliItems,
      },
      createdAt: '2026-11-11T14:20:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // ==================== 3. TINDAK LANJUT PCRA ====================
    {
      id: 'rec-pcra-fu-01',
      code: 'PCRA-TL-2026-01',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: PCRA_FOLLOWUP_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Tindak Lanjut & Mitigasi PCRA',
      title: 'Pemasangan Anteroom Tekanan Negatif HEPA & Sticky Mat Proyek Cathlab',
      reportTitle: 'Dokumentasi Tindak Lanjut Mitigasi PCRA Cathlab Lantai 2',
      location: 'Radiologi & Cathlab Lantai 2',
      date: '2026-11-20',
      dueDate: '2026-11-22',
      status: 'Selesai',
      riskLevel: 'Kritis',
      pic: 'Rudi Hartono, ST',
      assigneeUnit: 'PPI',
      documentRef: 'PCRA-2026-011',
      numericValue: 100,
      numericUnit: '%',
      rcaSummary:
        'Partisi gypsum floor-to-ceiling terpasang rapat, magnehelic gauge menunjukkan -3.2 Pa stabil, dan 2 unit exhaust HEPA telah diverifikasi bersama IPCN PPI.',
      notes: 'Verifikasi lapangan oleh Komite PPI & HSE dinyatakan memenuhi syarat Kelas IV sebelum pembongkaran dimulai.',
      pcraData: {
        kind: 'pcra_followup',
        linkedPcraCode: 'PCRA-2026-011',
        projectName: 'Renovasi Ruang Tindakan Cathlab & Pemasangan Ceiling Bracket',
        contractorName: 'PT Pilar Konstruksi Nusantara',
        impactedParameters: ['kualitas_udara', 'ppi', 'keselamatan_kebakaran'],
        mitigationSummary:
          'Pemasangan partisi kedap debu, anteroom tekanan negatif (-3.2 Pa), 2 unit APAR ABC 6 kg, serta log ILSM penutupan sementara smoke detector.',
        followUpStage: 'Terverifikasi',
        progressPct: 100,
      },
      createdAt: '2026-11-20T16:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-pcra-fu-02',
      code: 'PCRA-TL-2026-02',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: PCRA_FOLLOWUP_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Tindak Lanjut & Mitigasi PCRA',
      title: 'Penggantian Sticky Mat, Pelabelan B3 Lem Vinyl & Penempatan Spill Kit Proyek Cathlab',
      reportTitle: 'Tindak Lanjut Temuan Mitigasi B3 & PPI Proyek Cathlab',
      location: 'Radiologi & Cathlab Lantai 2',
      date: '2026-11-25',
      dueDate: '2026-11-27',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Tinggi',
      pic: 'Rudi Hartono, ST',
      assigneeUnit: 'PPI',
      documentRef: 'PCRA-2026-011',
      numericValue: 65,
      numericUnit: '%',
      rcaSummary:
        'Sticky mat sudah diganti berkala setiap 4 jam; pelabelan simbol B3 & pembaruan binder MSDS lem vinyl sedang dilengkapi pengawas proyek.',
      notes: 'Target verifikasi ulang oleh Tim HSE & PPI pada 27 Nov 2026 pukul 10.00 WIB.',
      pcraData: {
        kind: 'pcra_followup',
        linkedPcraCode: 'PCRA-2026-011',
        projectName: 'Renovasi Ruang Tindakan Cathlab & Pemasangan Ceiling Bracket',
        contractorName: 'PT Pilar Konstruksi Nusantara',
        impactedParameters: ['ppi', 'b3'],
        mitigationSummary:
          'Jadwal ganti sticky mat per 4 jam, pemasangan stiker simbol B3 pada seluruh kemasan lem/pelarut, dan penempatan 1 set spill kit kimia di gudang proyek.',
        followUpStage: 'Dalam Proses',
        progressPct: 65,
      },
      createdAt: '2026-11-25T10:20:00.000Z',
      createdBy: 'Agus Prasetyo',
    },
    {
      id: 'rec-pcra-fu-03',
      code: 'PCRA-TL-2026-03',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: PCRA_FOLLOWUP_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Tindak Lanjut & Mitigasi PCRA',
      title: 'Pemasangan Rambu Pengalihan Evakuasi & Sekat Peredam Bising Poliklinik Lantai 3',
      reportTitle: 'Dokumentasi Mitigasi Kebisingan & Jalur Evakuasi Proyek Poliklinik Lantai 3',
      location: 'Poliklinik Rawat Jalan Lantai 3',
      date: '2026-11-14',
      dueDate: '2026-11-16',
      status: 'Selesai',
      riskLevel: 'Sedang',
      pic: 'Ir. Hendra Wijaya',
      assigneeUnit: 'FMSGA',
      documentRef: 'PCRA-2026-008',
      numericValue: 100,
      numericUnit: '%',
      rcaSummary:
        'Rambu jalur evakuasi sementara berlampu terpasang di koridor timur; pengukuran kebisingan saat jam poli tercatat 54 dBA (di bawah ambang batas 65 dBA).',
      notes: 'Pekerjaan potong material dipindahkan ke jadwal malam pukul 18.00–21.00 WIB.',
      pcraData: {
        kind: 'pcra_followup',
        linkedPcraCode: 'PCRA-2026-008',
        projectName: 'Renovasi Ruang Periksa & Koridor Poliklinik Lantai 3',
        contractorName: 'PT Graha Karya Medika',
        impactedParameters: ['kebisingan', 'prosedur_darurat'],
        mitigationSummary:
          'Pemasangan sekat akustik sementara, pembatasan jam pekerjaan bising, dan signage arah tangga darurat Lantai 3.',
        followUpStage: 'Selesai',
        progressPct: 100,
      },
      createdAt: '2026-11-14T15:40:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // ==================== 4. AUDIT KEPATUHAN KONTRAKTOR ====================
    {
      id: 'rec-pcra-02',
      code: 'PCRA-2026-009',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: CONTRACTOR_AUDIT_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Checklist Audit Kepatuhan Kontraktor',
      title: 'Audit Kepatuhan Kontraktor PCRA — Proyek Renovasi Cathlab Lantai 2',
      reportTitle: 'Laporan Audit Kepatuhan Kontraktor Proyek PCRA Cathlab',
      location: 'Radiologi & Cathlab Lantai 2',
      date: '2026-11-24',
      status: 'Menunggu Verifikasi',
      riskLevel: auditCathlabSummary.riskLevel,
      pic: 'Agus Prasetyo',
      assigneeUnit: 'PPI',
      documentRef: 'PCRA-2026-011',
      numericValue: auditCathlabSummary.compliancePct,
      numericTarget: 100,
      numericUnit: '%',
      secondaryValue: 16,
      secondaryLabel: 'Jumlah Pekerja Aktif',
      checklist: auditCathlabItems.map((it) => ({
        id: it.id,
        label: `[${it.category}] ${it.item}`,
        checked: it.mark === 'S',
        note: it.mark === 'TS' ? `TS — ${it.finding}` : it.mark === 'NA' ? 'N/A' : 'Sesuai',
      })),
      notes: `Skor kepatuhan kontraktor PT Pilar Konstruksi Nusantara ${auditCathlabSummary.compliancePct}% (${auditCathlabSummary.sesuai} Sesuai, ${auditCathlabSummary.tidakSesuai} Tidak Sesuai, ${auditCathlabSummary.na} N/A). Temuan minor pada sticky mat dan label B3 lem vinyl.`,
      pcraData: {
        kind: 'contractor_audit',
        linkedPcraCode: 'PCRA-2026-011',
        projectName: 'Renovasi Ruang Tindakan Cathlab & Pemasangan Ceiling Bracket',
        contractorName: 'PT Pilar Konstruksi Nusantara',
        contractorPic: 'Rudi Hartono, ST',
        workerCount: 16,
        auditItems: auditCathlabItems,
      },
      createdAt: '2026-11-24T16:30:00.000Z',
      createdBy: 'Agus Prasetyo',
    },
    {
      id: 'rec-pcra-audit-02',
      code: 'PCRA-AUD-2026-02',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: CONTRACTOR_AUDIT_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Checklist Audit Kepatuhan Kontraktor',
      title: 'Audit Kepatuhan Kontraktor PCRA — Proyek Renovasi Poliklinik Lantai 3',
      reportTitle: 'Laporan Audit Kepatuhan Kontraktor Proyek PCRA Poliklinik Lantai 3',
      location: 'Poliklinik Rawat Jalan Lantai 3',
      date: '2026-11-21',
      status: 'Sesuai',
      riskLevel: auditPoliSummary.riskLevel,
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      documentRef: 'PCRA-2026-008',
      numericValue: auditPoliSummary.compliancePct,
      numericTarget: 100,
      numericUnit: '%',
      secondaryValue: 11,
      secondaryLabel: 'Jumlah Pekerja Aktif',
      checklist: auditPoliItems.map((it) => ({
        id: it.id,
        label: `[${it.category}] ${it.item}`,
        checked: it.mark === 'S',
        note: it.mark === 'TS' ? `TS — ${it.finding}` : it.mark === 'NA' ? 'N/A' : 'Sesuai',
      })),
      notes: `Skor kepatuhan kontraktor PT Graha Karya Medika ${auditPoliSummary.compliancePct}% (${auditPoliSummary.sesuai} Sesuai, ${auditPoliSummary.tidakSesuai} Tidak Sesuai, ${auditPoliSummary.na} N/A). Temuan safety goggles langsung diperbaiki di tempat.`,
      pcraData: {
        kind: 'contractor_audit',
        linkedPcraCode: 'PCRA-2026-008',
        projectName: 'Renovasi Ruang Periksa & Koridor Poliklinik Lantai 3',
        contractorName: 'PT Graha Karya Medika',
        contractorPic: 'Ir. Hendra Wijaya',
        workerCount: 11,
        auditItems: auditPoliItems,
      },
      createdAt: '2026-11-21T14:10:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // ==================== 5. SIMULASI WABAH & KEDARURATAN KONSTRUKSI ====================
    {
      id: 'rec-pcra-03',
      code: 'PCRA-2026-010',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: CONSTRUCTION_DRILL_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Simulasi Wabah & Kedaruratan Bencana (Disaster Drill)',
      title: 'Simulasi Code Red & Evakuasi Pekerja Proyek PCRA Renovasi Cathlab Lantai 2',
      reportTitle: 'Laporan Simulasi Kebakaran Area Konstruksi (Code Red) Proyek PCRA Cathlab',
      location: 'Radiologi & Cathlab Lantai 2',
      date: '2026-11-19',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      documentRef: 'Simulasi Kebakaran Area Konstruksi (Code Red)',
      numericValue: 3.8,
      numericTarget: 26,
      numericUnit: 'Menit',
      rcaSummary:
        'Skenario percikan las memicu api pada kemasan material di zona renovasi Cathlab; 16 pekerja kontraktor & 10 staf Radiologi berhasil mengevakuasi diri dan memadamkan titik api simulasi dalam 3,8 menit tanpa menghalangi jalur IGD.',
      checklist: createConstructionDrillChecklist(true),
      notes: 'Seluruh pekerja kontraktor telah menguasai aktivasi Code Red, penggunaan APAR ABC proyek, dan titik kumpul Timur MHKN.',
      pcraData: {
        kind: 'construction_drill',
        linkedPcraCode: 'PCRA-2026-011',
        projectName: 'Renovasi Ruang Tindakan Cathlab & Pemasangan Ceiling Bracket',
        contractorName: 'PT Pilar Konstruksi Nusantara',
        drillScenarioCategory: 'Simulasi Kebakaran Area Konstruksi (Code Red)',
      },
      createdAt: '2026-11-19T09:45:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-pcra-drill-02',
      code: 'PCRA-DRL-2026-02',
      moduleId: 'k3_konstruksi_renovasi',
      branch: 'K3',
      subCategory: CONSTRUCTION_DRILL_SUBCATEGORY,
      flowDetail: 'K3 → Konstruksi & Renovasi → Simulasi Wabah & Kedaruratan Bencana (Disaster Drill)',
      title: 'Simulasi Penanggulangan Kebocoran Debu / Wabah PPI (ICRA Breach) Area Poliklinik Lantai 3',
      reportTitle: 'Laporan Simulasi Wabah & Kegagalan Partisi ICRA Renovasi Poliklinik Lantai 3',
      location: 'Poliklinik Rawat Jalan Lantai 3',
      date: '2026-11-15',
      status: 'Selesai',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'PPI',
      documentRef: 'Simulasi Paparan Debu / Wabah Infeksi (PPI / ICRA Breach)',
      numericValue: 4.5,
      numericTarget: 22,
      numericUnit: 'Menit',
      rcaSummary:
        'Skenario kerusakan segel partisi proyek & gangguan exhaust HEPA saat jam layanan poli; tim kontraktor segera menghentikan pekerjaan, menyegel ulang partisi, melakukan wet cleaning, dan tim PPI memindahkan pasien rentan ke ruang aman.',
      checklist: createConstructionDrillChecklist(true).map((c, idx) =>
        idx === 4
          ? { ...c, checked: false, note: 'Waktu pelaporan dari pengawas proyek ke IPCN perlu dipercepat < 2 menit.' }
          : c
      ),
      notes: 'Disepakati penambahan nomor hotline IPCN dan HSE langsung di papan informasi setiap pintu proyek.',
      pcraData: {
        kind: 'construction_drill',
        linkedPcraCode: 'PCRA-2026-008',
        projectName: 'Renovasi Ruang Periksa & Koridor Poliklinik Lantai 3',
        contractorName: 'PT Graha Karya Medika',
        drillScenarioCategory: 'Simulasi Paparan Debu / Wabah Infeksi (PPI / ICRA Breach)',
      },
      createdAt: '2026-11-15T11:20:00.000Z',
      createdBy: 'Dedi Handoko',
    },
  ];
}
