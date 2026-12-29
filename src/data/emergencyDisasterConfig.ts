import type { ChecklistItem, HseRecord, RiskLevel } from '../types/hse';

export const HVA_SUBCATEGORY = 'Identifikasi Risiko Bencana Internal dan Eksternal (HVA)';
export const DISASTER_DRILL_SUBCATEGORY =
  'Pelaksanaan Simulasi Wabah dan Kedaruratan Bencana (Disaster Drill)';
export const HSI_SUBCATEGORY = 'Hospital Safety Index (HSI)';
// Nilai subCategory lama sebelum penamaan diperbaiki; tetap dikenali agar data tersimpan lama terbaca.
export const LEGACY_HSI_SUBCATEGORY = 'Hospitality Indeks Keselamatan';

export type HvaScope = 'Internal' | 'Eksternal';

export type HvaHazardGroup =
  | 'Bencana Alam (Natural)'
  | 'Teknologi & Utilitas'
  | 'Manusia & Keamanan'
  | 'Wabah / Biologis & Hazmat';

export type DisasterDrillCategory =
  | 'Pelatihan Tim Tanggap Darurat dan Evakuasi'
  | 'Simulasi Penanggulangan Wabah / KLB'
  | 'Simulasi Gempa Bumi & Evakuasi (Code Green)'
  | 'Simulasi Korban Massal / MCI (Code Yellow)'
  | 'Simulasi Kegagalan Utilitas / Listrik / Gas Medis'
  | 'Simulasi Hazmat / Tumpahan B3 (Code Orange)';

export interface HvaScores {
  probability: number; // 0-3 (0=N/A, 1=Rendah, 2=Sedang, 3=Tinggi)
  humanImpact: number; // 0-3
  propertyImpact: number; // 0-3
  businessImpact: number; // 0-3
  preparedness: number; // 0-3 (1=Baik/Siap, 2=Cukup, 3=Kurang/Rentan)
  internalResponse: number; // 0-3 (1=Baik/Cepat, 2=Cukup, 3=Lemah)
  externalResponse: number; // 0-3 (1=Baik/Cepat, 2=Cukup, 3=Lemah)
}

export interface DrillChecklistTemplate {
  id: string;
  label: string;
  criterion: string;
}

export const HVA_HAZARD_GROUPS: HvaHazardGroup[] = [
  'Bencana Alam (Natural)',
  'Teknologi & Utilitas',
  'Manusia & Keamanan',
  'Wabah / Biologis & Hazmat',
];

export const DISASTER_DRILL_CATEGORIES: DisasterDrillCategory[] = [
  'Pelatihan Tim Tanggap Darurat dan Evakuasi',
  'Simulasi Penanggulangan Wabah / KLB',
  'Simulasi Gempa Bumi & Evakuasi (Code Green)',
  'Simulasi Korban Massal / MCI (Code Yellow)',
  'Simulasi Kegagalan Utilitas / Listrik / Gas Medis',
  'Simulasi Hazmat / Tumpahan B3 (Code Orange)',
];

export const DISASTER_LOCATIONS: string[] = [
  'Seluruh Gedung Mayapada Hospital Kuningan',
  'IGD, Triase & Area Dekontaminasi Lantai 1',
  'Ruang Isolasi Tekanan Negatif & ICU Lantai 3',
  'Rawat Inap Tower A & Tower B (Lantai 5–9)',
  'Ruang Utility, Genset, Panel Listrik & Gas Medis Basement',
  'Kamar Operasi (OK) & CSSD',
  'Lobi Utama, Parkir & Titik Kumpul (Assembly Point)',
];

export const HVA_SCORE_FACTORS: Array<{
  key: keyof HvaScores;
  id: string;
  label: string;
  scaleHint: string;
}> = [
  {
    key: 'probability',
    id: 'hva-prob',
    label: 'Probabilitas Kejadian',
    scaleHint: '0=N/A · 1=Rendah · 2=Sedang · 3=Tinggi',
  },
  {
    key: 'humanImpact',
    id: 'hva-human',
    label: 'Dampak Manusia (Cedera / Jiwa)',
    scaleHint: '0=N/A · 1=Ringan · 2=Sedang · 3=Berat/Tinggi',
  },
  {
    key: 'propertyImpact',
    id: 'hva-prop',
    label: 'Dampak Properti & Fasilitas',
    scaleHint: '0=N/A · 1=Ringan · 2=Sedang · 3=Kerusakan Berat',
  },
  {
    key: 'businessImpact',
    id: 'hva-biz',
    label: 'Dampak Operasional & Layanan RS',
    scaleHint: '0=N/A · 1=Minimal · 2=Terganggu · 3=Henti Layanan',
  },
  {
    key: 'preparedness',
    id: 'hva-prep',
    label: 'Kesiapsiagaan Pra-Bencana',
    scaleHint: '0=N/A · 1=Tinggi/Siap · 2=Sedang · 3=Rendah/Rentan',
  },
  {
    key: 'internalResponse',
    id: 'hva-int',
    label: 'Kapasitas Respons Internal RS',
    scaleHint: '0=N/A · 1=Kuat/Cepat · 2=Sedang · 3=Terbatas',
  },
  {
    key: 'externalResponse',
    id: 'hva-ext',
    label: 'Dukungan Respons Eksternal (BPBD/Dinkes)',
    scaleHint: '0=N/A · 1=Kuat/Tersedia · 2=Sedang · 3=Terbatas',
  },
];

export const DISASTER_DRILL_CHECKLIST_ITEMS: DrillChecklistTemplate[] = [
  {
    id: 'dd-1',
    label: 'Aktivasi sistem komando bencana (HICS) & pembagian peran tim berjalan jelas',
    criterion: 'Komandan bencana, koordinator medis, logistik, dan keamanan menjalankan tugas sesuai SOP.',
  },
  {
    id: 'dd-2',
    label: 'Aktivasi kode darurat, sistem paging/komunikasi & alur pelaporan berjalan tepat waktu',
    criterion: 'Pengumuman kode darurat terdengar jelas dan komunikasi antar unit tidak terputus.',
  },
  {
    id: 'dd-3',
    label: 'Prosedur triase / isolasi wabah / evakuasi pasien ke titik kumpul sesuai standar',
    criterion: 'Alur pemilahan pasien (merah/kuning/hijau/isolasi) dan penggunaan tandu/babevac/ski sheet tepat.',
  },
  {
    id: 'dd-4',
    label: 'Kesiapan logistik darurat, obat/APD khusus wabah & utilitas cadangan teruji',
    criterion: 'APD level sesuai skenario, oksigen cadangan, serta jalur akses ambulans siap digunakan.',
  },
  {
    id: 'dd-5',
    label: 'Koordinasi lintas unit & simulasi rujukan / jejaring eksternal terdokumentasi',
    criterion: 'Alur komunikasi dengan Dinkes, BPBD, Damkar, atau RS rujukan tercakup dalam skenario.',
  },
  {
    id: 'dd-6',
    label: 'Debriefing pasca-simulasi, evaluasi waktu respons & rencana tindak lanjut disusun',
    criterion: 'Daftar hadir, dokumentasi foto/dokumen laporan, dan daftar perbaikan telah diarsipkan.',
  },
];

/**
 * Standard Hospital HVA Relative Risk (%) calculation (Kaiser Permanente model):
 * Risk (%) = (Probability / 3) * ((Human + Property + Business + Preparedness + Internal + External) / 18) * 100
 */
export function computeHvaRelativeRisk(scores: HvaScores): {
  relativeRiskPct: number;
  severitySum: number;
  riskLevel: RiskLevel;
} {
  const clamp = (n: number) => Math.max(0, Math.min(3, Math.round(n)));
  const prob = clamp(scores.probability);
  const severitySum =
    clamp(scores.humanImpact) +
    clamp(scores.propertyImpact) +
    clamp(scores.businessImpact) +
    clamp(scores.preparedness) +
    clamp(scores.internalResponse) +
    clamp(scores.externalResponse);
  const relativeRiskPct = Math.round((prob / 3) * (severitySum / 18) * 100);
  const riskLevel: RiskLevel =
    relativeRiskPct >= 60
      ? 'Kritis'
      : relativeRiskPct >= 40
        ? 'Tinggi'
        : relativeRiskPct >= 22
          ? 'Sedang'
          : 'Rendah';

  return { relativeRiskPct, severitySum, riskLevel };
}

export function encodeHvaScoresToChecklist(scores: HvaScores): ChecklistItem[] {
  return HVA_SCORE_FACTORS.map((f) => {
    const val = Math.max(0, Math.min(3, Math.round(scores[f.key])));
    return {
      id: f.id,
      label: f.label,
      checked: val <= 1,
      note: String(val),
    };
  });
}

export function extractHvaScoresFromRecord(record: HseRecord): HvaScores {
  const defaults: HvaScores = {
    probability: 2,
    humanImpact: 2,
    propertyImpact: 2,
    businessImpact: 2,
    preparedness: 1,
    internalResponse: 1,
    externalResponse: 1,
  };
  if (!record.checklist || record.checklist.length === 0) return defaults;

  const result: HvaScores = { ...defaults };
  for (const factor of HVA_SCORE_FACTORS) {
    const found = record.checklist.find(
      (item) => item.id === factor.id || item.label.toLowerCase() === factor.label.toLowerCase()
    );
    if (found && found.note !== undefined) {
      const parsed = Number(found.note);
      if (Number.isFinite(parsed)) {
        result[factor.key] = Math.max(0, Math.min(3, Math.round(parsed)));
      }
    }
  }
  return result;
}

export function createDrillChecklist(defaultChecked = true): ChecklistItem[] {
  return DISASTER_DRILL_CHECKLIST_ITEMS.map((item) => ({
    id: item.id,
    label: item.label,
    checked: defaultChecked,
    note: '',
  }));
}

export function computeDrillScore(checklist?: ChecklistItem[]): {
  passed: number;
  total: number;
  pct: number;
  findings: ChecklistItem[];
} {
  const items = checklist ?? [];
  const total = items.length;
  const passed = items.filter((c) => c.checked).length;
  const pct = total > 0 ? Math.round((passed / total) * 100) : 100;
  return {
    passed,
    total,
    pct,
    findings: items.filter((c) => !c.checked),
  };
}

export interface HsiDomainItem {
  id: string;
  label: string;
  moduleGroup: 'Struktural' | 'Non-Struktural' | 'Manajemen Darurat' | 'Hospitality & Layanan';
  criterion: string;
}

export const HSI_ASSESSMENT_ITEMS: HsiDomainItem[] = [
  {
    id: 'hsi-1',
    label: 'Keamanan Struktural Gedung & Ketahanan Gempa',
    moduleGroup: 'Struktural',
    criterion: 'Struktur kolom, balok, fondasi, serta integritas bangunan memenuhi standar keselamatan gedung RS.',
  },
  {
    id: 'hsi-2',
    label: 'Keandalan Utilitas Kritis (Listrik/Genset, Air Bersih, Gas Medis & HVAC)',
    moduleGroup: 'Non-Struktural',
    criterion: 'Cadangan daya genset, pasokan air bersih, tangki oksigen/gas medis, dan tata udara darurat siap beroperasi.',
  },
  {
    id: 'hsi-3',
    label: 'Proteksi Kebakaran, Jalur Evakuasi & Titik Kumpul Aman',
    moduleGroup: 'Non-Struktural',
    criterion: 'Sistem deteksi/alarm kebakaran, sprinkler, APAR, tangga darurat bebas hambatan, dan rambu evakuasi lengkap.',
  },
  {
    id: 'hsi-4',
    label: 'Kesiapan Komite Bencana (HICS) & Prosedur Tanggap Darurat',
    moduleGroup: 'Manajemen Darurat',
    criterion: 'Struktur komando, SOP kode darurat, logistik bencana, dan jadwal simulasi rutin terdokumentasi.',
  },
  {
    id: 'hsi-5',
    label: 'Keamanan Pasien, Pengunjung & Area Publik (Hospitality Keselamatan)',
    moduleGroup: 'Hospitality & Layanan',
    criterion: 'Aksesibilitas ramah pasien, pencahayaan, lantai anti-slip, pengamanan akses, dan signage informasi jelas.',
  },
  {
    id: 'hsi-6',
    label: 'Kontinuitas Layanan Klinis & Rujukan Saat Kedaruratan',
    moduleGroup: 'Hospitality & Layanan',
    criterion: 'Kesiapan IGD, triase massal, ruang isolasi, rekam medis cadangan, serta jejaring rujukan eksternal terjaga.',
  },
];

export function computeHsiCategory(scorePct: number): {
  category: 'A' | 'B' | 'C';
  label: string;
  riskLevel: RiskLevel;
  description: string;
} {
  const safe = Math.max(0, Math.min(100, Math.round(scorePct)));
  if (safe >= 66) {
    return {
      category: 'A',
      label: 'Kategori A — Aman Beroperasi',
      riskLevel: 'Rendah',
      description: 'Rumah sakit mampu melindungi nyawa dan tetap beroperasi optimal dalam kondisi darurat.',
    };
  }
  if (safe >= 36) {
    return {
      category: 'B',
      label: 'Kategori B — Perlu Intervensi Jangka Pendek',
      riskLevel: 'Sedang',
      description: 'Diperlukan perbaikan bertahap pada komponen non-struktural atau manajemen darurat.',
    };
  }
  return {
    category: 'C',
    label: 'Kategori C — Intervensi Segera',
    riskLevel: 'Tinggi',
    description: 'Diperlukan langkah perbaikan prioritas tinggi untuk menjamin keselamatan fasilitas dan pasien.',
  };
}

// Matchers for k3_kedaruratan_bencana records
export function isHvaRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_kedaruratan_bencana') return false;
  const sub = (record.subCategory || '').toLowerCase();
  const code = (record.code || '').toLowerCase();
  return sub.includes('hva') || sub.includes('risiko bencana') || code.startsWith('hva-');
}

export function isHsiRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_kedaruratan_bencana') return false;
  const sub = (record.subCategory || '').toLowerCase();
  const code = (record.code || '').toLowerCase();
  return (
    sub === HSI_SUBCATEGORY.toLowerCase() ||
    sub === LEGACY_HSI_SUBCATEGORY.toLowerCase() ||
    sub.includes('safety index') ||
    sub.includes('hospitality safety') ||
    sub.includes('hospitality indeks') ||
    sub.includes('hsi') ||
    code.startsWith('hsi-')
  );
}

export function isDisasterDrillRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_kedaruratan_bencana') return false;
  return !isHvaRecord(record) && !isHsiRecord(record);
}

export function resolveHvaScope(record: HseRecord): HvaScope {
  const hay = `${record.documentRef || ''} ${record.flowDetail || ''} ${record.title || ''}`.toLowerCase();
  if (hay.includes('eksternal') || hay.includes('gempa') || hay.includes('banjir') || hay.includes('wabah') || hay.includes('massal')) {
    return 'Eksternal';
  }
  return 'Internal';
}

export function resolveHvaHazardGroup(record: HseRecord): HvaHazardGroup {
  const hay = `${record.flowDetail || ''} ${record.documentRef || ''} ${record.title || ''}`.toLowerCase();
  if (hay.includes('wabah') || hay.includes('biologis') || hay.includes('hazmat') || hay.includes('b3') || hay.includes('klb')) {
    return 'Wabah / Biologis & Hazmat';
  }
  if (hay.includes('alam') || hay.includes('gempa') || hay.includes('banjir') || hay.includes('badai')) {
    return 'Bencana Alam (Natural)';
  }
  if (hay.includes('manusia') || hay.includes('keamanan') || hay.includes('massal') || hay.includes('bom') || hay.includes('huru')) {
    return 'Manusia & Keamanan';
  }
  return 'Teknologi & Utilitas';
}

export function resolveDisasterDrillCategory(record: HseRecord): DisasterDrillCategory {
  const hay = `${record.documentRef || ''} ${record.title || ''} ${record.flowDetail || ''}`.toLowerCase();
  // Dicek sebelum aturan evakuasi -> Code Green agar kategori
  // pelatihan tim tanggap darurat tidak tertelan kategori gempa.
  if (
    hay.includes('pelatihan tim tanggap darurat') ||
    hay.includes('tanggap darurat dan evakuasi')
  ) {
    return 'Pelatihan Tim Tanggap Darurat dan Evakuasi';
  }
  if (hay.includes('wabah') || hay.includes('klb') || hay.includes('emerging') || hay.includes('infeksi')) {
    return 'Simulasi Penanggulangan Wabah / KLB';
  }
  if (hay.includes('gempa') || (hay.includes('code green') || hay.includes('kode hijau')) || hay.includes('evakuasi')) {
    return 'Simulasi Gempa Bumi & Evakuasi (Code Green)';
  }
  if (hay.includes('massal') || hay.includes('mci') || (hay.includes('code yellow') || hay.includes('kode kuning'))) {
    return 'Simulasi Korban Massal / MCI (Code Yellow)';
  }
  if (hay.includes('hazmat') || hay.includes('tumpahan') || (hay.includes('code orange') || hay.includes('kode oranye'))) {
    return 'Simulasi Hazmat / Tumpahan B3 (Code Orange)';
  }
  return 'Simulasi Kegagalan Utilitas / Listrik / Gas Medis';
}

export function createInitialEmergencyDisasterSubRecords(): HseRecord[] {
  const sGempa: HvaScores = {
    probability: 3,
    humanImpact: 3,
    propertyImpact: 3,
    businessImpact: 3,
    preparedness: 1,
    internalResponse: 1,
    externalResponse: 2,
  };
  const rGempa = computeHvaRelativeRisk(sGempa);

  const sWabah: HvaScores = {
    probability: 2,
    humanImpact: 3,
    propertyImpact: 1,
    businessImpact: 3,
    preparedness: 1,
    internalResponse: 1,
    externalResponse: 2,
  };
  const rWabah = computeHvaRelativeRisk(sWabah);

  const sListrik: HvaScores = {
    probability: 2,
    humanImpact: 2,
    propertyImpact: 2,
    businessImpact: 3,
    preparedness: 1,
    internalResponse: 1,
    externalResponse: 1,
  };
  const rListrik = computeHvaRelativeRisk(sListrik);

  const sBanjir: HvaScores = {
    probability: 2,
    humanImpact: 1,
    propertyImpact: 2,
    businessImpact: 2,
    preparedness: 1,
    internalResponse: 1,
    externalResponse: 2,
  };
  const rBanjir = computeHvaRelativeRisk(sBanjir);

  const sHazmat: HvaScores = {
    probability: 2,
    humanImpact: 2,
    propertyImpact: 2,
    businessImpact: 2,
    preparedness: 1,
    internalResponse: 2,
    externalResponse: 1,
  };
  const rHazmat = computeHvaRelativeRisk(sHazmat);

  return [
    // === PILAR 1: HVA (RISIKO BENCANA INTERNAL & EKSTERNAL) ===
    {
      id: 'rec-emg-hva-01',
      code: 'HVA-EKS-2026-01',
      moduleId: 'k3_kedaruratan_bencana',
      branch: 'K3',
      subCategory: HVA_SUBCATEGORY,
      flowDetail: 'Bencana Alam (Natural)',
      title: 'Gempa Bumi Struktural & Evakuasi Vertikal Gedung',
      reportTitle: 'Analisis HVA — Gempa Bumi (Bencana Eksternal)',
      location: 'Seluruh Gedung Mayapada Hospital Kuningan',
      date: '2026-11-10',
      status: 'Sesuai',
      riskLevel: rGempa.riskLevel,
      pic: 'Dedi Handoko',
      assigneeUnit: 'QR',
      numericValue: rGempa.relativeRiskPct,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Eksternal',
      rcaSummary:
        'Potensi guncangan megathrust/sesar aktif Jabodetabek yang berdampak pada evakuasi pasien non-ambulan (ICU, OK, NICU, Rawat Inap).',
      checklist: encodeHvaScoresToChecklist(sGempa),
      notes:
        'Mitigasi: penguatan pengikatan (anchoring) alat medis kritis, kesiapan 100% Tandu/Babevac/Lembar Evakuasi Ski, serta simulasi Kode Hijau berkala.',
      verifiedBy: 'Tim QR & Unit Head HSE MHKN',
      verifiedAt: '2026-11-11T10:00:00.000Z',
      createdAt: '2026-11-10T09:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-emg-hva-02',
      code: 'HVA-EKS-2026-02',
      moduleId: 'k3_kedaruratan_bencana',
      branch: 'K3',
      subCategory: HVA_SUBCATEGORY,
      flowDetail: 'Wabah / Biologis & Hazmat',
      title: 'Lonjakan Kasus Wabah / KLB Penyakit Infeksi Emerging (Airborne)',
      reportTitle: 'Analisis HVA — Wabah / KLB Penyakit Menular (Eksternal)',
      location: 'IGD, Triase & Ruang Isolasi Tekanan Negatif',
      date: '2026-11-12',
      status: 'Sesuai',
      riskLevel: rWabah.riskLevel,
      pic: 'Siti Rahayu',
      assigneeUnit: 'QR',
      numericValue: rWabah.relativeRiskPct,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Eksternal',
      rcaSummary:
        'Potensi lonjakan pasien suspek penyakit infeksi menular/wabah yang memerlukan ekspansi ruang isolasi, triase respirasi, dan buffer stok APD N95.',
      checklist: encodeHvaScoresToChecklist(sWabah),
      notes:
        'Mitigasi: protokol surge capacity ruang isolasi tekanan negatif, buffer stock APD 14 hari, dan koordinasi rujukan Dinkes DKI Jakarta.',
      createdAt: '2026-11-12T10:30:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-emg-hva-03',
      code: 'HVA-INT-2026-01',
      moduleId: 'k3_kedaruratan_bencana',
      branch: 'K3',
      subCategory: HVA_SUBCATEGORY,
      flowDetail: 'Teknologi & Utilitas',
      title: 'Kegagalan Suplai Listrik Utama (PLN), UPS & Genset Cadangan',
      reportTitle: 'Analisis HVA — Kegagalan Utilitas Listrik (Internal)',
      location: 'Ruang Utility, Genset, Panel Listrik & Gas Medis Basement',
      date: '2026-11-14',
      status: 'Sesuai',
      riskLevel: rListrik.riskLevel,
      pic: 'Agus Prasetyo',
      assigneeUnit: 'FMSGA',
      numericValue: rListrik.relativeRiskPct,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Internal',
      rcaSummary:
        'Gangguan pasokan listrik berisiko menghentikan ventilator ICU, peralatan OK, rantai dingin vaksin/darah, dan lift pasien.',
      checklist: encodeHvaScoresToChecklist(sListrik),
      notes:
        'Mitigasi: uji beban genset mingguan (transfer ATS < 10 detik), UPS online di OK/ICU/IGD, serta stok solar cadangan minimal 72 jam.',
      createdAt: '2026-11-14T11:00:00.000Z',
      createdBy: 'Agus Prasetyo',
    },
    {
      id: 'rec-emg-hva-04',
      code: 'HVA-INT-2026-02',
      moduleId: 'k3_kedaruratan_bencana',
      branch: 'K3',
      subCategory: HVA_SUBCATEGORY,
      flowDetail: 'Wabah / Biologis & Hazmat',
      title: 'Tumpahan Bahan Berbahaya & Beracun (Hazmat / Sitotoksik / Formalin)',
      reportTitle: 'Analisis HVA — Tumpahan Hazmat Internal (Kode Oranye)',
      location: 'Laboratorium Patologi Klinik, Farmasi & TPS Limbah B3',
      date: '2026-11-16',
      status: 'Perlu Tindak Lanjut',
      riskLevel: rHazmat.riskLevel,
      pic: 'Dedi Handoko',
      assigneeUnit: 'QR',
      numericValue: rHazmat.relativeRiskPct,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Internal',
      rcaSummary:
        'Kebocoran atau tumpahan reagen formalin/sitotoksik dalam jumlah besar di area laboratorium atau jalur angkut B3 internal.',
      checklist: encodeHvaScoresToChecklist(sHazmat),
      notes:
        'Mitigasi: penempatan Kit Penanganan Tumpahan B3 terstandar di seluruh titik penyimpanan, mata-pencuci/pancuran keselamatan aktif, dan penyegaran tim Kode Oranye.',
      createdAt: '2026-11-16T14:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-emg-hva-05',
      code: 'HVA-EKS-2026-03',
      moduleId: 'k3_kedaruratan_bencana',
      branch: 'K3',
      subCategory: HVA_SUBCATEGORY,
      flowDetail: 'Bencana Alam (Natural)',
      title: 'Banjir / Genangan Ekstrem Akses Jalan Rasuna Said & Basement',
      reportTitle: 'Analisis HVA — Banjir & Gangguan Akses (Eksternal)',
      location: 'Lobi Utama, Parkir & Titik Kumpul (Assembly Point)',
      date: '2026-11-18',
      status: 'Sesuai',
      riskLevel: rBanjir.riskLevel,
      pic: 'Agus Prasetyo',
      assigneeUnit: 'FMSGA',
      numericValue: rBanjir.relativeRiskPct,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Eksternal',
      rcaSummary:
        'Curah hujan ekstrem berpotensi menghambat akses ambulans, kedatangan staf shift, serta menimbulkan rembesan pada area ramp basement.',
      checklist: encodeHvaScoresToChecklist(sBanjir),
      notes:
        'Mitigasi: pompa sump-pit otomatis dual-redundancy, flood barrier portable di pintu basement, dan skema mobilisasi shift staf.',
      createdAt: '2026-11-18T08:45:00.000Z',
      createdBy: 'Agus Prasetyo',
    },

    // === PILAR 2: PELAKSANAAN SIMULASI WABAH & KEDARURATAN BENCANA (DISASTER DRILL) ===
    {
      id: 'rec-emg-drill-wabah-01',
      code: 'DRILL-WBH-2026-01',
      moduleId: 'k3_kedaruratan_bencana',
      branch: 'K3',
      subCategory: DISASTER_DRILL_SUBCATEGORY,
      flowDetail: 'Skenario Suspek Penyakit Infeksi Emerging (Airborne) di Triase IGD',
      title: 'Laporan Simulasi Penanggulangan Wabah & Aktivasi Ruang Isolasi 2026',
      reportTitle: 'Laporan Evaluasi Disaster Drill — Penanggulangan Wabah & KLB 2026',
      location: 'IGD, Triase & Area Dekontaminasi Lantai 1',
      date: '2026-11-20',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'QR',
      numericValue: 6.5,
      numericTarget: 42,
      numericUnit: 'Menit',
      documentRef: 'Simulasi Penanggulangan Wabah / KLB',
      rcaSummary:
        'Simulasi penanganan 3 pasien suspek infeksi emerging dari ambulans menuju ruang isolasi tekanan negatif termasuk donning/doffing APD level 3 dan sterilisasi jalur transfer.',
      checklist: createDrillChecklist(true),
      notes:
        '42 peserta lintas unit (IGD, PPI, HSE, Sekuriti, CS). Waktu transfer isolasi 6,5 menit (target ≤ 10 menit), seluruh alur dekontaminasi berjalan sesuai SOP.',
      verifiedBy: 'Tim QR & PPI MHKN',
      verifiedAt: '2026-11-21T11:00:00.000Z',
      createdAt: '2026-11-20T15:30:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-emg-drill-gempa-01',
      code: 'DRILL-GRN-2026-02',
      moduleId: 'k3_kedaruratan_bencana',
      branch: 'K3',
      subCategory: DISASTER_DRILL_SUBCATEGORY,
      flowDetail: 'Skenario Gempa 6.5 SR · Evakuasi Pasien Rawat Inap & Bayi (Babevac)',
      title: 'Laporan Simulasi Bencana Gempa Bumi (Code Green) & Evakuasi Vertikal',
      reportTitle: 'Laporan Disaster Drill Code Green Gempa Bumi MHKN 2026',
      location: 'Rawat Inap Tower A & Tower B (Lantai 5–9)',
      date: '2026-10-29',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'QR',
      numericValue: 8.4,
      numericTarget: 85,
      numericUnit: 'Menit',
      documentRef: 'Simulasi Gempa Bumi & Evakuasi (Code Green)',
      rcaSummary:
        'Latihan aktivasi HICS, prosedur Drop-Cover-Hold On, evakuasi pasien non-ambulan memakai Ski Sheet dan evakuasi bayi menggunakan Babevac menuju Assembly Point.',
      checklist: createDrillChecklist(true),
      notes:
        '85 peserta dari keperawatan, FMSGA, sekuriti, dan manajemen. Seluruh pasien simulasi tiba di titik kumpul dalam 8,4 menit tanpa hambatan tangga darurat.',
      verifiedBy: 'Suwari (Kadep FMSGA)',
      verifiedAt: '2026-10-30T09:00:00.000Z',
      createdAt: '2026-10-29T16:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-emg-drill-mci-01',
      code: 'DRILL-YLW-2026-03',
      moduleId: 'k3_kedaruratan_bencana',
      branch: 'K3',
      subCategory: DISASTER_DRILL_SUBCATEGORY,
      flowDetail: 'Skenario Kecelakaan Massal (15 Korban) · Triase START IGD',
      title: 'Laporan Simulasi Korban Massal / Mass Casualty Incident (Code Yellow)',
      reportTitle: 'Laporan Disaster Drill Code Yellow (MCI) MHKN 2026',
      location: 'IGD, Triase & Area Dekontaminasi Lantai 1',
      date: '2026-11-24',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'QR',
      numericValue: 9.2,
      numericTarget: 54,
      numericUnit: 'Menit',
      documentRef: 'Simulasi Korban Massal / MCI (Code Yellow)',
      rcaSummary:
        'Uji kesiapan ekspansi area triase lapangan IGD, aktivasi tim cadangan dokter/perawat, serta pengaturan alur keluarga pasien dan media.',
      checklist: DISASTER_DRILL_CHECKLIST_ITEMS.map((item, idx) => ({
        id: item.id,
        label: item.label,
        checked: idx !== 3,
        note:
          idx === 3
            ? 'Penambahan 2 set tenda/tanda zona triase portable merah-kuning-hijau di gudang IGD dijadwalkan pengadaannya.'
            : '',
      })),
      notes:
        '54 peserta terlibat aktif; rekomendasi perbaikan berupa penambahan papan penanda zona triase START dan pengeras suara cadangan di drop-off IGD.',
      createdAt: '2026-11-24T17:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
  ];
}
