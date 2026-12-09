import type {
  ChecklistItem,
  ContractorAuditItem,
  HseRecord,
  PcraEvaluationItem,
  PcraParameterAssessment,
  PcraParameterKey,
  PcraPatientRiskGroup,
  PcraRiskClass,
  PcraWorkType,
  RiskLevel,
} from '../types/hse';

// Sub-category constants for the 5 pillars of Konstruksi & Renovasi (k3_konstruksi_renovasi)
export const PCRA_ASSESSMENT_SUBCATEGORY = 'Asesmen Risiko PCRA';
export const PCRA_EVALUATION_SUBCATEGORY = 'Penilaian Asesmen PCRA';
export const PCRA_FOLLOWUP_SUBCATEGORY = 'Tindak Lanjut PCRA';
export const CONTRACTOR_AUDIT_SUBCATEGORY = 'Audit Kepatuhan Kontraktor';
export const CONSTRUCTION_DRILL_SUBCATEGORY = 'Simulasi Wabah & Kedaruratan Konstruksi';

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
