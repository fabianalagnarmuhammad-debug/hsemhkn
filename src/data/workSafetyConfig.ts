import type { ChecklistItem, HseRecord } from '../types/hse';
import {
  FACILITY_TOUR_DOC_CODE,
  FACILITY_TOUR_REFERENCE_PDF_URL,
  buildChecklistItemsFromFacilityTour,
  createSeedFacilityTourBasementAug2026,
  createSeedFacilityTourLobbyCompliant,
} from './facilityTourConfig';
import {
  TENANT_AUDIT_REFERENCE_PDF_URL,
  buildChecklistItemsFromTenantAudit,
  createSeedTenantAuditCafeteriaFindings,
  createSeedTenantAuditCompliant,
} from './tenantAuditConfig';

export type WorkPermitSubType =
  | 'High Work Permit'
  | 'Confined Space Permit'
  | 'Hot Work Permit'
  | 'Izin Kerja Umum';

export type RiskAreaCategory =
  | 'Keselamatan'
  | 'Keamanan'
  | 'Bunuh Diri & Self-Harm';

export type FirstAidBoxType =
  | 'Tipe A (≤ 25 Pekerja)'
  | 'Tipe B (26–50 Pekerja)'
  | 'Tipe C (51–100 Pekerja)';

export interface SafetyChecklistTemplateItem {
  id: string;
  label: string;
  criterion: string;
}

export const WORK_PERMIT_SUBCATEGORY = 'Izin Kerja (Work Permit & JSA)';
export const RONDE_FASILITAS_SUBCATEGORY = 'Ronde Fasilitas';
export const INSPEKSI_TENANT_SUBCATEGORY = 'Inspeksi Tenant / Penyewa Lahan';
/** Subkategori resmi Daftar Area Berisiko (tampil di Perpustakaan Dokumen). */
export const AREA_BERISIKO_SUBCATEGORY = 'Daftar Area Berisiko';
/**
 * Subkategori lama sebelum penggantian nama. Dipertahankan hanya untuk
 * mencocokkan data tersimpan lama agar tetap terbaca; data baru memakai
 * AREA_BERISIKO_SUBCATEGORY.
 */
export const AREA_BERPOTENSI_SUBCATEGORY = 'Daftar Area Berpotensi';
export const KOTAK_P3K_SUBCATEGORY = 'Checklist Kotak P3K';

export const WORK_PERMIT_TYPES: Array<{
  type: WorkPermitSubType;
  indonesianLabel: string;
  shortLabel: string;
  description: string;
  defaultChecklist: SafetyChecklistTemplateItem[];
}> = [
  {
    type: 'High Work Permit',
    indonesianLabel: 'Izin Kerja di Ketinggian',
    shortLabel: 'Ketinggian',
    description:
      'Pekerjaan pada ketinggian >= 1,8 meter (perawatan chiller rooftop, fasad kaca, plafon tinggi, lampu atrium, dan pemeliharaan atap).',
    defaultChecklist: [
      {
        id: 'hw-1',
        label: 'Dokumen JSA & Identifikasi Bahaya Jatuh',
        criterion: 'Tahapan kerja, bahaya jatuh, dan langkah mitigasi tertulis & disetujui HSE',
      },
      {
        id: 'hw-2',
        label: 'Full Body Harness & Double Lanyard',
        criterion: 'Harness standar SNI/ANSI terpasang baik, tidak sobek, dengan shock absorber',
      },
      {
        id: 'hw-3',
        label: 'Titik Tambat (Anchor Point) & Lifeline',
        criterion: 'Titik tambat kokoh dan mampu menahan beban kejut minimal 22 kN',
      },
      {
        id: 'hw-4',
        label: 'Perancah (Scaffolding) / Tangga Terinspeksi',
        criterion: 'Scaffolding bertag hijau (aman) atau tangga non-konduktif dengan pengunci',
      },
      {
        id: 'hw-5',
        label: 'Barikade & Rambu Area Bawah (Drop Zone)',
        criterion: 'Area di bawah pekerjaan diberi safety line dan rambu bahaya benda jatuh',
      },
      {
        id: 'hw-6',
        label: 'Kondisi Cuaca & Kesehatan Pekerja (Fit to Work)',
        criterion: 'Pekerja sehat/tidak vertigo, kecepatan angin aman, dan tidak hujan/petir',
      },
    ],
  },
  {
    type: 'Confined Space Permit',
    indonesianLabel: 'Izin Kerja di Ruang Terbatas',
    shortLabel: 'Ruang Terbatas',
    description:
      'Pekerjaan di area tertutup/akses terbatas (ground water tank, bak IPAL, pit lift, shaft utilitas, tangki BBM genset, dan ruang pompa tertutup).',
    defaultChecklist: [
      {
        id: 'cs-1',
        label: 'Dokumen JSA Ruang Terbatas & Rencana Penyelamatan',
        criterion: 'Analisis bahaya atmosfer & prosedur evakuasi darurat (rescue plan) tersedia',
      },
      {
        id: 'cs-2',
        label: 'Pengukuran Gas Atmosfer (O2, LEL, H2S, CO)',
        criterion: 'O2 19,5%–23,5%, LEL < 10%, H2S < 10 ppm, CO < 25 ppm tercatat sebelum masuk',
      },
      {
        id: 'cs-3',
        label: 'Sistem Ventilasi / Blower Mekanis Aktif',
        criterion: 'Blower udara segar beroperasi terus-menerus selama pekerjaan berlangsung',
      },
      {
        id: 'cs-4',
        label: 'Isolasi Energi & LOTO (Lock Out Tag Out)',
        criterion: 'Katup aliran air/limbah/listrik dikunci dan diberi label LOTO terverifikasi',
      },
      {
        id: 'cs-5',
        label: 'Petugas Jaga (Standby Man) & Komunikasi',
        criterion: 'Standby man berada di luar akses dengan HT/alat komunikasi aktif tanpa henti',
      },
      {
        id: 'cs-6',
        label: 'APD Khusus, Tripod Rescue & Pencahayaan Aman',
        criterion: 'Harness rescue, lampu tahan ledak/tegangan rendah, dan respirator siap pakai',
      },
    ],
  },
  {
    type: 'Hot Work Permit',
    indonesianLabel: 'Izin Kerja Panas',
    shortLabel: 'Kerja Panas',
    description:
      'Pekerjaan menghasilkan panas, percikan api, atau nyala terbuka (pengelasan, pemotongan gerinda, brazing pipa medis/AC, dan soldering).',
    defaultChecklist: [
      {
        id: 'hot-1',
        label: 'Dokumen JSA Pekerjaan Panas Disetujui',
        criterion: 'Uraian pekerjaan panas, area terdampak, dan personel tersertifikasi tercatat',
      },
      {
        id: 'hot-2',
        label: 'Area Bebas Bahan Mudah Terbakar (Radius 11 m)',
        criterion: 'Kertas, pelarut, gas medis, dan material mudah terbakar dipindahkan/dilindungi',
      },
      {
        id: 'hot-3',
        label: 'APAR Siaga & Fire Blanket di Lokasi Kerja',
        criterion: 'Minimal 1 unit APAR aktif (tekanan hijau) & fire blanket siap dalam jarak < 5 m',
      },
      {
        id: 'hot-4',
        label: 'Koordinasi Sistem Deteksi Kebakaran (MCFA)',
        criterion: 'Smoke detector zona terkait dikoordinasikan dengan FMSGA/Security selama kerja',
      },
      {
        id: 'hot-5',
        label: 'Kelayakan Mesin Las, Kabel & Tabung Gas',
        criterion: 'Kabel las tanpa terkelupas, flashback arrestor terpasang, dan grounding baik',
      },
      {
        id: 'hot-6',
        label: 'APD Kerja Panas & Pengawasan Fire Watch (30 Menit)',
        criterion: 'Kedok/kacamata las, sarung tangan kulit, apron dipakai & patroli pasca kerja 30 mnt',
      },
    ],
  },
  {
    type: 'Izin Kerja Umum',
    indonesianLabel: 'Izin Kerja Umum',
    shortLabel: 'Umum',
    description:
      'Formulir Izin Kerja umum MHKN/FMS-GA/015/2024/00 untuk pekerjaan ketinggian, ruang terbatas, elektrik, panas, dan lainnya.',
    defaultChecklist: [],
  },
];

export const RISK_AREA_CATEGORIES: Array<{
  category: RiskAreaCategory;
  shortLabel: string;
  description: string;
}> = [
  {
    category: 'Keselamatan',
    shortLabel: 'Keselamatan (Safety)',
    description: 'Area berisiko kecelakaan kerja, terjatuh, sengatan listrik, paparan B3, atau bahaya mekanikal.',
  },
  {
    category: 'Keamanan',
    shortLabel: 'Keamanan (Security)',
    description: 'Area berisiko akses tidak berwenang, pencurian aset/obat narkotika, penculikan bayi (Code Pink), atau gangguan keamanan.',
  },
  {
    category: 'Bunuh Diri & Self-Harm',
    shortLabel: 'Risiko Bunuh Diri & Self-Harm',
    description: 'Area berisiko pasien/pengunjung melukai diri sendiri atau bunuh diri (ligature points, jendela lantai tinggi, benda tajam, akses rooftop).',
  },
];

export const FIRST_AID_BOX_TYPES: FirstAidBoxType[] = [
  'Tipe A (≤ 25 Pekerja)',
  'Tipe B (26–50 Pekerja)',
  'Tipe C (51–100 Pekerja)',
];

export const RONDE_FASILITAS_ITEMS: SafetyChecklistTemplateItem[] = [
  {
    id: 'rf-1',
    label: 'Kondisi Lantai & Jalur Pejalan Kaki',
    criterion: 'Lantai rata, kering, tidak licin, bebas kabel melintang dan hambatan barang',
  },
  {
    id: 'rf-2',
    label: 'Pencahayaan Koridor, Tangga & Area Publik',
    criterion: 'Seluruh lampu penerangan dan lampu darurat berfungsi terang dan merata',
  },
  {
    id: 'rf-3',
    label: 'Handrail Tangga, Ramp & Pegangan Toilet Pasien',
    criterion: 'Handrail terpasang kokoh, tidak goyah, dan permukaan anti-slip utuh',
  },
  {
    id: 'rf-4',
    label: 'Keamanan Panel Listrik & Stop Kontak',
    criterion: 'Panel terkunci, berlabel bahaya tegangan, tidak ada kabel terkelupas atau overload',
  },
  {
    id: 'rf-5',
    label: 'Penyimpanan Tabung Gas Medis & Bahan B3',
    criterion: 'Tabung gas terikat rantai pengaman, berlabel isi/kosong, dan B3 ber-MSDS',
  },
  {
    id: 'rf-6',
    label: 'Akses Jalur Evakuasi & Pintu Darurat',
    criterion: 'Jalur keluar, tangga darurat, dan depan APAR/Hydrant 100% bebas barang',
  },
  {
    id: 'rf-7',
    label: 'Kondisi Plafon, Dinding & Kebocoran Air',
    criterion: 'Tidak ada rembesan air, plafon menggantung, atau kerusakan struktur berbahaya',
  },
  {
    id: 'rf-8',
    label: 'Housekeeping, Rambu K3 & Penanda Lantai Basah',
    criterion: 'Area kerja rapi, rambu K3 terbaca jelas, dan wet floor sign digunakan saat pembersihan',
  },
];

export const INSPEKSI_TENANT_ITEMS: SafetyChecklistTemplateItem[] = [
  {
    id: 'tn-1',
    label: 'Instalasi Listrik & Penggunaan Stop Kontak Tenant',
    criterion: 'Tidak ada sambungan kabel bertumpuk/daisy-chain, MCB rapi dan bebas panas berlebih',
  },
  {
    id: 'tn-2',
    label: 'Keamanan Peralatan Masak / Pemanas & Tabung Gas',
    criterion: 'Selang/regulator standar SNI, bebas kebocoran, atau kompor listrik terawat aman',
  },
  {
    id: 'tn-3',
    label: 'Ketersediaan APAR Aktif di Area Tenant',
    criterion: 'APAR sesuai kelas kebakaran tersedia, jarum tekanan hijau, tidak kedaluwarsa & mudah diakses',
  },
  {
    id: 'tn-4',
    label: 'Kebersihan Grease Trap & Saluran Pembuangan Cair',
    criterion: 'Grease trap dibersihkan rutin, saluran tidak tersumbat, dan tidak berbau',
  },
  {
    id: 'tn-5',
    label: 'Pemilahan & Pengelolaan Sampah Tenant',
    criterion: 'Tempat sampah tertutup, terpilah organik/anorganik, dibuang sesuai jadwal ke TPS',
  },
  {
    id: 'tn-6',
    label: 'Higiene Area Penyimpanan & Penjamah Makanan',
    criterion: 'Bahan makanan tersimpan di rak (tidak di lantai), staf menggunakan apron & penutup kepala',
  },
  {
    id: 'tn-7',
    label: 'Kepatuhan Kawasan Dilarang Merokok (KDM)',
    criterion: 'Tidak ada aktivitas merokok/vape di area tenant dan rambu KDM terpasang jelas',
  },
  {
    id: 'tn-8',
    label: 'Ketertiban Koridor & Akses Evakuasi Sekitar Tenant',
    criterion: 'Barang dagangan, meja, atau stok dus tidak menghalangi koridor dan jalur evakuasi RS',
  },
];

export const RISK_AREA_CONTROL_ITEMS: SafetyChecklistTemplateItem[] = [
  {
    id: 'ra-1',
    label: 'Pengendalian Fisik / Pembatas Akses (Engineering Control)',
    criterion: 'Kunci akses kartu, pembatas bukaan jendela (<= 10 cm), railing tinggi, atau penghalang fisik terpasang',
  },
  {
    id: 'ra-2',
    label: 'Eliminasi Titik Gantung / Benda Berbahaya (Anti-Ligature)',
    criterion: 'Bebas titik ikat/gantung berisiko self-harm, benda tajam/kabel panjang/bahan kimia diamankan',
  },
  {
    id: 'ra-3',
    label: 'Pengawasan CCTV & Patroli Keamanan Berkala',
    criterion: 'Area tercakup kamera CCTV aktif dengan pemantauan 24 jam dan patroli security terjadwal',
  },
  {
    id: 'ra-4',
    label: 'Rambu Peringatan & Penanda Area Terbatas',
    criterion: 'Signage bahaya keselamatan, akses khusus staf, atau informasi tanggap darurat terpasang jelas',
  },
  {
    id: 'ra-5',
    label: 'Prosedur Tanggap Darurat & Edukasi Staf Unit',
    criterion: 'Staf memahami eskalasi kode darurat (Code Red/Grey/Pink/Blue) & skrining risiko pasien',
  },
];

export const KOTAK_P3K_ITEMS: SafetyChecklistTemplateItem[] = [
  {
    id: 'p3k-1',
    label: 'Kasa Steril Terbungkus & Perban (5 cm & 10 cm)',
    criterion: 'Jumlah lengkap sesuai tipe kotak Permenaker 15/2008, kemasan utuh dan steril',
  },
  {
    id: 'p3k-2',
    label: 'Plester (1,25 cm) & Plester Cepat',
    criterion: 'Tersedia lengkap, daya rekat baik, dan kemasan tidak lembap/rusak',
  },
  {
    id: 'p3k-3',
    label: 'Kapas Putih & Kain Segitiga (Mittela)',
    criterion: 'Bersih, terbungkus rapat, dan jumlah sesuai standar tipe kotak',
  },
  {
    id: 'p3k-4',
    label: 'Gunting, Peniti & Pinset',
    criterion: 'Lengkap, bersih, tidak berkarat, dan berfungsi baik',
  },
  {
    id: 'p3k-5',
    label: 'Sarung Tangan Sekali Pakai & Masker Medis',
    criterion: 'Tersedia minimal sesuai kuota tipe kotak dan kemasan steril/bersih',
  },
  {
    id: 'p3k-6',
    label: 'Cairan Antiseptik (Povidone Iodine 60 ml) & Aquades/NaCl',
    criterion: 'Volume cukup, botol tertutup rapat, dan belum melewati tanggal kedaluwarsa',
  },
  {
    id: 'p3k-7',
    label: 'Lampu Senter, Gelas Cuci Mata & Kantong Plastik Bersih',
    criterion: 'Senter menyala (baterai baik), gelas cuci mata bersih, dan kantong plastik tersedia',
  },
  {
    id: 'p3k-8',
    label: 'Buku Panduan P3K, Buku Catatan & Segel/Akses Kotak',
    criterion: 'Kotak mudah dijangkau, tanda palang hijau jelas, tersegel rapi, dan kartu kendali terisi',
  },
];

export const SAFETY_LOCATIONS: string[] = [
  'Lobi Utama & Registrasi Lantai 1',
  'IGD Lantai 1',
  'Area Tenant & Kafetaria Lower Ground',
  'Minimarket & Kafe Lobi Lantai 1',
  'Radiologi & Cathlab Lantai 2',
  'Laboratorium & Farmasi Lantai 2',
  'Poliklinik Rawat Jalan Lantai 3',
  'Instalasi Bedah Sentral (OK) Lantai 4',
  'ICU / HCU / NICU Lantai 5',
  'Rawat Inap Tower A Lantai 6–9',
  'Rawat Inap Tower B Lantai 10–12',
  'Ruang Utility, Genset & Panel Basement B2',
  'Ground Water Tank & Area IPAL Basement',
  'Rooftop Chiller & Helipad Area',
  'Tangga Darurat & Akses Parkir Basement',
];

export function createChecklistFromTemplate(
  items: SafetyChecklistTemplateItem[],
  allChecked = true
): ChecklistItem[] {
  return items.map((item) => ({
    id: item.id,
    label: item.label,
    checked: allChecked,
    note: '',
  }));
}

export function computeSafetyChecklistScore(checklist?: ChecklistItem[]): {
  passed: number;
  total: number;
  pct: number;
  findings: ChecklistItem[];
} {
  if (!checklist || checklist.length === 0) {
    return { passed: 0, total: 0, pct: 100, findings: [] };
  }
  const passed = checklist.filter((c) => c.checked).length;
  const total = checklist.length;
  const findings = checklist.filter((c) => !c.checked);
  return {
    passed,
    total,
    pct: total > 0 ? Math.round((passed / total) * 100) : 100,
    findings,
  };
}

export function evaluateP3kExpiryStatus(dueDate?: string): {
  status: 'SAFE' | 'EXPIRING_SOON' | 'EXPIRED' | 'UNKNOWN';
  label: string;
  daysLeft: number | null;
} {
  if (!dueDate) {
    return { status: 'UNKNOWN', label: 'Belum Diisi', daysLeft: null };
  }
  const exp = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(exp.getTime())) {
    return { status: 'UNKNOWN', label: dueDate, daysLeft: null };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { status: 'EXPIRED', label: `Kedaluwarsa (${Math.abs(diffDays)} hari lalu)`, daysLeft: diffDays };
  }
  if (diffDays <= 90) {
    return { status: 'EXPIRING_SOON', label: `Mendekati Exp (${diffDays} hari)`, daysLeft: diffDays };
  }
  return { status: 'SAFE', label: `Aman (${diffDays} hari)`, daysLeft: diffDays };
}

export function isWorkPermitRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_keselamatan_kerja') return false;
  return (
    record.subCategory === WORK_PERMIT_SUBCATEGORY ||
    /izin kerja|work permit|jsa|ptw/i.test(record.subCategory || '')
  );
}

export function resolveWorkPermitSubType(record: HseRecord): WorkPermitSubType {
  if (record.workPermitFormData) {
    return record.workPermitFormData.kind === 'hot'
      ? 'Hot Work Permit'
      : record.workPermitFormData.kind === 'umum'
        ? 'Izin Kerja Umum'
        : 'High Work Permit';
  }
  const hay = `${record.documentRef || ''} ${record.title || ''} ${record.reportTitle || ''}`.toLowerCase();
  if (hay.includes('izin kerja umum')) return 'Izin Kerja Umum';
  if (hay.includes('confined') || hay.includes('ruang terbatas') || hay.includes('tangki') || hay.includes('gwt')) {
    return 'Confined Space Permit';
  }
  if (hay.includes('hot work') || hay.includes('kerja panas') || hay.includes('las') || hay.includes('gerinda')) {
    return 'Hot Work Permit';
  }
  return 'High Work Permit';
}

export function isRondeFasilitasRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_keselamatan_kerja') return false;
  // Ronde Fasilitas MHG punya bagian tersendiri, bukan daftar MHKN.
  if (record.rondeMhgData) return false;
  return (
    record.subCategory === RONDE_FASILITAS_SUBCATEGORY ||
    /ronde fasilitas|inspeksi keselamatan/i.test(record.subCategory || '')
  );
}

export function isInspeksiTenantRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_keselamatan_kerja') return false;
  return (
    record.subCategory === INSPEKSI_TENANT_SUBCATEGORY ||
    /tenant|penyewa lahan/i.test(record.subCategory || '')
  );
}

export function isRiskAreaRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_keselamatan_kerja') return false;
  return (
    record.subCategory === AREA_BERISIKO_SUBCATEGORY ||
    record.subCategory === AREA_BERPOTENSI_SUBCATEGORY ||
    /area berpotensi|area berisiko|self-harm|bunuh diri/i.test(record.subCategory || '')
  );
}

/**
 * Label tampil subkategori record Daftar Area Berisiko: record lama yang
 * tersimpan dengan subkategori "Daftar Area Berpotensi" ditampilkan dengan
 * nama baru tanpa mengubah data tersimpan.
 */
export function displayRiskAreaSubCategory(record: HseRecord): string {
  return isRiskAreaRecord(record)
    ? AREA_BERISIKO_SUBCATEGORY
    : record.subCategory || '';
}

/**
 * Judul tampil record: reportTitle lama "Pemetaan Area Berpotensi ..."
 * pada record Daftar Area Berisiko ditampilkan dengan nama baru di
 * permukaan generik (pencarian global, verifikator) tanpa mengubah data
 * tersimpan. Record lain (termasuk Area Berpotensi Kekerasan) tidak diubah.
 */
export function displayRecordReportTitle(record: HseRecord): string {
  const title = record.reportTitle || record.title;
  return isRiskAreaRecord(record)
    ? title.replace(/Area Berpotensi/g, 'Area Berisiko')
    : title;
}

export function resolveRiskAreaCategory(record: HseRecord): RiskAreaCategory {
  const hay = `${record.documentRef || ''} ${record.title || ''} ${record.notes || ''}`.toLowerCase();
  if (hay.includes('bunuh diri') || hay.includes('self-harm') || hay.includes('ligature')) {
    return 'Bunuh Diri & Self-Harm';
  }
  if (hay.includes('keamanan') || hay.includes('security') || hay.includes('code pink') || hay.includes('akses')) {
    return 'Keamanan';
  }
  return 'Keselamatan';
}

export function isKotakP3kRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'k3_keselamatan_kerja') return false;
  return (
    record.subCategory === KOTAK_P3K_SUBCATEGORY ||
    /p3k/i.test(record.subCategory || '')
  );
}

export function createInitialWorkSafetySubRecords(): HseRecord[] {
  const hwChecklist = createChecklistFromTemplate(WORK_PERMIT_TYPES[0].defaultChecklist, true);
  const csChecklist = createChecklistFromTemplate(WORK_PERMIT_TYPES[1].defaultChecklist, true);
  const hotChecklist = createChecklistFromTemplate(WORK_PERMIT_TYPES[2].defaultChecklist, true);

  const rondeLobbyData = createSeedFacilityTourLobbyCompliant();
  const rondeBasementData = createSeedFacilityTourBasementAug2026();
  const rondeOk = buildChecklistItemsFromFacilityTour(rondeLobbyData);
  const rondeFinding = buildChecklistItemsFromFacilityTour(rondeBasementData);

  const tenantCompliantData = createSeedTenantAuditCompliant();
  const tenantFindingsData = createSeedTenantAuditCafeteriaFindings();
  const tenantOk = buildChecklistItemsFromTenantAudit(tenantCompliantData);
  const tenantFinding = buildChecklistItemsFromTenantAudit(tenantFindingsData);

  const riskCtrlOk = createChecklistFromTemplate(RISK_AREA_CONTROL_ITEMS, true);
  const riskCtrlFinding = RISK_AREA_CONTROL_ITEMS.map((item) => ({
    id: item.id,
    label: item.label,
    checked: item.id !== 'ra-2',
    note: item.id === 'ra-2' ? 'Gantungan baju kamar mandi pasien perlu diganti tipe break-away anti-ligature.' : '',
  }));

  const p3kOk = createChecklistFromTemplate(KOTAK_P3K_ITEMS, true);
  const p3kFinding = KOTAK_P3K_ITEMS.map((item) => ({
    id: item.id,
    label: item.label,
    checked: item.id !== 'p3k-6',
    note: item.id === 'p3k-6' ? 'Povidone Iodine 60 ml mendekati kedaluwarsa (Jan 2027), diajukan penggantian.' : '',
  }));

  return [
    // 1. Izin Kerja (Work Permit) — JSA: High Work, Confined Space, Hot Work
    {
      id: 'rec-ws-jsa-cs-01',
      code: 'JSA-CS-2026-01',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: WORK_PERMIT_SUBCATEGORY,
      flowDetail: 'HSE → Keselamatan Kerja → Izin Kerja (JSA) → Confined Space Permit',
      title: 'Pembersihan & Inspeksi Ground Water Tank (GWT) Basement B2',
      reportTitle: 'JSA & Confined Space Permit Pembersihan GWT Basement B2',
      location: 'Ground Water Tank & Area IPAL Basement',
      date: '2026-11-24',
      dueDate: '2026-11-26',
      status: 'Sesuai',
      riskLevel: 'Tinggi',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-11-24T08:30:00.000Z',
      verificationNote: 'Pengukuran gas O2 20,9%, LEL 0%, H2S 0 ppm & LOTO terverifikasi aman.',
      documentRef: 'Confined Space Permit',
      rcaSummary: 'PT Tirta Bersih Mandiri (Tim Teknisi 4 Orang) · Standby Man: Agus Prasetyo',
      checklist: csChecklist,
      notes: 'Blower ventilasi mekanis beroperasi kontinu, tripod rescue dan harness siap di mulut manhole.',
      createdAt: '2026-11-24T07:45:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-ws-jsa-hot-01',
      code: 'JSA-HW-2026-02',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: WORK_PERMIT_SUBCATEGORY,
      flowDetail: 'HSE → Keselamatan Kerja → Izin Kerja (JSA) → Hot Work Permit',
      title: 'Pengelasan Bracket Pipa Chiller & Pemotongan Besi Ruang Utility',
      reportTitle: 'JSA & Hot Work Permit Pengelasan Bracket Pipa Chiller B2',
      location: 'Ruang Utility, Genset & Panel Basement B2',
      date: '2026-11-27',
      dueDate: '2026-11-28',
      status: 'Sesuai',
      riskLevel: 'Tinggi',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-11-27T09:10:00.000Z',
      verificationNote: 'APAR Powder 6 kg, fire blanket, dan fire watch 30 menit pasca kerja lengkap.',
      documentRef: 'Hot Work Permit',
      rcaSummary: 'Tim Engineering FMSGA MHKN · Welder Tersertifikasi',
      checklist: hotChecklist,
      notes: 'Radius 11 meter bebas material mudah terbakar; smoke detector zona B2 dikoordinasikan ke Security.',
      createdAt: '2026-11-27T08:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-ws-jsa-high-01',
      code: 'JSA-HI-2026-03',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: WORK_PERMIT_SUBCATEGORY,
      flowDetail: 'HSE → Keselamatan Kerja → Izin Kerja (JSA) → High Work Permit',
      title: 'Pembersihan Kaca Fasad Luar & Perawatan Lampu Atrium Lantai 5',
      reportTitle: 'JSA & High Work Permit Pembersihan Kaca Fasad Tower A',
      location: 'Rooftop Chiller & Helipad Area',
      date: '2026-12-01',
      dueDate: '2026-12-03',
      status: 'Menunggu Verifikasi',
      riskLevel: 'Tinggi',
      pic: 'Agus Prasetyo',
      assigneeUnit: 'FMSGA',
      documentRef: 'High Work Permit',
      rcaSummary: 'PT Graha Fasad Nusantara (3 Teknisi Rope Access)',
      checklist: hwChecklist,
      notes: 'Full body harness, double lanyard, dan barikade drop zone Lobi Utama telah terpasang.',
      createdAt: '2026-12-01T07:50:00.000Z',
      createdBy: 'Agus Prasetyo',
    },

    // 2. Ronde Fasilitas (Formulir Inspeksi Keselamatan di Ruangan/Instalasi — MHKN/K3/032/2025-00)
    {
      id: 'rec-ws-ronde-01',
      code: 'RND-2026-11',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: RONDE_FASILITAS_SUBCATEGORY,
      flowDetail: 'HSE → Keselamatan Kerja → Ronde Fasilitas',
      title: 'Inspeksi Keselamatan di Ruangan/Instalasi — Lobi Utama, IGD & Poliklinik Lantai 1–3',
      reportTitle: 'Formulir Inspeksi Keselamatan Ronde Fasilitas Lantai 1–3',
      location: 'Lobi Utama, IGD & Poliklinik Lantai 1–3',
      date: '2026-11-26',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-11-26T14:20:00.000Z',
      verificationNote: 'Seluruh 53 indikator berlaku (Bagian A–D) terpenuhi 100% tanpa temuan fisik.',
      documentRef: FACILITY_TOUR_DOC_CODE,
      rcaSummary: 'Pelayanan Rawat Jalan, Gawat Darurat & Area Publik · 53/53 Indikator Sesuai (2 NA)',
      checklist: rondeOk,
      facilityTourData: rondeLobbyData,
      notes: 'Kondisi fisik gedung, sarana proteksi kebakaran, sarana penunjang, dan material B3 memenuhi standar keselamatan MHKN.',
      createdAt: '2026-11-26T10:30:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-ws-ronde-02',
      code: 'RND-2026-08',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: RONDE_FASILITAS_SUBCATEGORY,
      flowDetail: 'HSE → Keselamatan Kerja → Ronde Fasilitas',
      title: 'Inspeksi Keselamatan di Ruangan/Instalasi — Lantai Basement (Agustus 2026)',
      reportTitle: 'Formulir Inspeksi Keselamatan Ronde Fasilitas Lantai Basement — Agustus 2026',
      location: 'Lantai Basement',
      date: '2026-08-27',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Tinggi',
      pic: 'Dhea Rosana',
      assigneeUnit: 'FMSGA',
      documentRef: FACILITY_TOUR_DOC_CODE,
      rcaSummary: 'Penunjang, Utilitas, Rekam Medis & Parkir · 4 Temuan Ceklis + 34 Temuan Lapangan · 8 Peserta Hadir',
      checklist: rondeFinding,
      facilityTourData: rondeBasementData,
      notes:
        'Ditemukan 4 ketidaksesuaian pada tabel ceklis (lantai rusak/berlubang, plafon rusak/bolong, plafon bocor, kabel tidak rapi) serta 34 catatan temuan lapangan di Lantai Basement. Tindak lanjut dipantau melalui Notulen MFK (On Progress Perbaikan).',
      attachment: {
        fileName: 'Ceklist_ronde_fasilitas_bulan_agustus_2026.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 3420000,
        uploadedAt: '2026-08-27T15:30:00.000Z',
        dataUrl: FACILITY_TOUR_REFERENCE_PDF_URL,
      },
      createdAt: '2026-08-27T14:30:00.000Z',
      createdBy: 'Dhea Rosana',
    },

    // 3. Inspeksi Tenant / Penyewa Lahan (Ceklist Audit Keselamatan & Kepatuhan Tenant — 8 Kategori · 93 Item)
    {
      id: 'rec-ws-tenant-01',
      code: 'TNT-2026-11',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: INSPEKSI_TENANT_SUBCATEGORY,
      flowDetail: 'HSE → Keselamatan Kerja → Inspeksi Tenant / Penyewa Lahan',
      title: 'Audit Keselamatan & Kepatuhan Tenant — Tahta Coffee',
      reportTitle: 'Ceklist Audit Keselamatan & Kepatuhan Tenant Tahta Coffee (November 2026)',
      location: 'Area Tenant Lobi Lantai 1',
      date: '2026-11-25',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-11-25T15:00:00.000Z',
      verificationNote: 'Seluruh 93 indikator pada 8 kategori audit tenant Tahta Coffee terpenuhi 100% pada Week 1–4.',
      documentRef: 'November 2026',
      rcaSummary: 'Tenant: Tahta Coffee · PIC Tenant: Rina Kartika · 4/4 Minggu · 100% Sesuai',
      checklist: tenantOk,
      tenantAuditData: tenantCompliantData,
      notes: tenantCompliantData.catatanTambahan,
      createdAt: '2026-11-25T13:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-ws-tenant-02',
      code: 'TNT-2026-12',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: INSPEKSI_TENANT_SUBCATEGORY,
      flowDetail: 'HSE → Keselamatan Kerja → Inspeksi Tenant / Penyewa Lahan',
      title: 'Audit Keselamatan & Kepatuhan Tenant — Aerofood ACS',
      reportTitle: 'Ceklist Audit Keselamatan & Kepatuhan Tenant Aerofood ACS (Desember 2026)',
      location: 'Area Dapur & Gizi Lower Ground',
      date: '2026-12-08',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      documentRef: 'Desember 2026',
      rcaSummary: 'Tenant: Aerofood ACS · PIC Tenant: Hendra Wijaya · 2/4 Minggu · 4 Item TS',
      checklist: tenantFinding,
      tenantAuditData: tenantFindingsData,
      notes: tenantFindingsData.catatanTambahan,
      attachment: {
        fileName: 'Ceklist_Audit_Tenant_Revisi.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 2450000,
        uploadedAt: '2026-12-08T14:00:00.000Z',
        dataUrl: TENANT_AUDIT_REFERENCE_PDF_URL,
      },
      createdAt: '2026-12-01T14:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // 4. Daftar Area Berisiko (Keselamatan, Keamanan, Bunuh Diri & Self-Harm) — tampil di Perpustakaan Dokumen
    {
      id: 'rec-ws-area-safety-01',
      code: 'ARB-KSL-01',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: AREA_BERISIKO_SUBCATEGORY,
      flowDetail: 'HSE → Perpustakaan Dokumen → Daftar Area Berisiko → Keselamatan',
      title: 'Ruang Genset, Trafo & Panel Tegangan Menengah Basement B2',
      reportTitle: 'Pemetaan Area Berisiko Keselamatan — Ruang Genset & Panel B2',
      location: 'Ruang Utility, Genset & Panel Basement B2',
      date: '2026-11-22',
      status: 'Sesuai',
      riskLevel: 'Tinggi',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-11-22T11:00:00.000Z',
      verificationNote: 'Akses terbatas khusus engineering, ear muff & APD listrik tersedia lengkap.',
      documentRef: 'Keselamatan',
      rcaSummary: 'Bahaya sengatan listrik tegangan tinggi, kebisingan > 85 dB, dan potensi kebakaran BBM solar.',
      checklist: riskCtrlOk,
      notes: 'Pintu terkunci akses khusus, keset isolasi karet terpasang, rambu bahaya listrik dan wajib ear muff aktif.',
      createdAt: '2026-11-22T09:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-ws-area-security-01',
      code: 'ARB-KMN-02',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: AREA_BERISIKO_SUBCATEGORY,
      flowDetail: 'HSE → Perpustakaan Dokumen → Daftar Area Berisiko → Keamanan',
      title: 'Ruang Perinatologi / NICU & Penyimpanan Obat Narkotika Farmasi',
      reportTitle: 'Pemetaan Area Berisiko Keamanan — NICU & Farmasi Narkotika',
      location: 'ICU / HCU / NICU Lantai 5',
      date: '2026-11-23',
      status: 'Sesuai',
      riskLevel: 'Tinggi',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-11-23T10:30:00.000Z',
      verificationNote: 'Access card, CCTV 24 jam, dan protokol Code Pink aktif.',
      documentRef: 'Keamanan',
      rcaSummary: 'Potensi akses tidak berwenang, penculikan bayi (Code Pink), dan penyalahgunaan obat narkotika/psikotropika.',
      checklist: riskCtrlOk,
      notes: 'Pintu akses kartu terkunci otomatis, CCTV mengarah ke koridor masuk, lemari narkotika double-lock.',
      createdAt: '2026-11-23T09:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-ws-area-selfharm-01',
      code: 'ARB-SHM-03',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: AREA_BERISIKO_SUBCATEGORY,
      flowDetail: 'HSE → Perpustakaan Dokumen → Daftar Area Berisiko → Risiko Bunuh Diri & Self-Harm',
      title: 'Kamar Rawat Inap Lantai Tinggi (Lt. 6–12), Toilet Pasien & Akses Rooftop',
      reportTitle: 'Pemetaan Area Berisiko Bunuh Diri & Self-Harm — Rawat Inap & Rooftop',
      location: 'Rawat Inap Tower A Lantai 6–9',
      date: '2026-12-01',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Tinggi',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      documentRef: 'Bunuh Diri & Self-Harm',
      rcaSummary: 'Potensi pasien melompat dari jendela lantai tinggi/rooftop serta ligature points pada kamar mandi pasien.',
      checklist: riskCtrlFinding,
      notes: 'Jendela rawat inap telah dilengkapi window restrictor (bukaan <= 10 cm) & pintu rooftop terkunci alarm; gantungan kamar mandi dijadwalkan ganti tipe break-away.',
      createdAt: '2026-12-01T10:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // 5. Checklist Kotak P3K (Inventaris, Kelengkapan & Masa Kedaluwarsa)
    {
      id: 'rec-ws-p3k-01',
      code: 'P3K-LG-01',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: KOTAK_P3K_SUBCATEGORY,
      flowDetail: 'HSE → Keselamatan Kerja → Checklist Kotak P3K',
      title: 'Kotak P3K Posko Security & Lobi Utama Lantai 1 (MHKN-P3K-01)',
      reportTitle: 'Checklist Kelengkapan & Kedaluwarsa Kotak P3K MHKN-P3K-01',
      location: 'Lobi Utama & Registrasi Lantai 1',
      date: '2026-11-28',
      dueDate: '2027-08-31',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-11-28T13:00:00.000Z',
      verificationNote: 'Seluruh 8 kategori isi sesuai Permenaker 15/2008, masa kedaluwarsa aman s/d Agu 2027.',
      documentRef: 'Tipe B (26–50 Pekerja)',
      rcaSummary: 'Kode Box: MHKN-P3K-01 · Penanggung Jawab Unit: Komandan Regu Security',
      checklist: p3kOk,
      notes: 'Segel terpasang rapi, kasa steril, NaCl, Povidone Iodine, dan APD P3K lengkap serta masih panjang masa berlakunya.',
      createdAt: '2026-11-28T10:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-ws-p3k-02',
      code: 'P3K-B2-02',
      moduleId: 'k3_keselamatan_kerja',
      branch: 'K3',
      subCategory: KOTAK_P3K_SUBCATEGORY,
      flowDetail: 'HSE → Keselamatan Kerja → Checklist Kotak P3K',
      title: 'Kotak P3K Ruang Admin FMSGA & Workshop Engineering B2 (MHKN-P3K-02)',
      reportTitle: 'Checklist Kelengkapan & Kedaluwarsa Kotak P3K MHKN-P3K-02',
      location: 'Ruang Utility, Genset & Panel Basement B2',
      date: '2026-12-02',
      dueDate: '2027-01-20',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Agus Prasetyo',
      assigneeUnit: 'FMSGA',
      documentRef: 'Tipe B (26–50 Pekerja)',
      rcaSummary: 'Kode Box: MHKN-P3K-02 · Penanggung Jawab Unit: Admin FMSGA',
      checklist: p3kFinding,
      notes: 'Povidone Iodine 60 ml mendekati tanggal kedaluwarsa (20 Jan 2027), diajukan pengadaan pengganti ke Farmasi.',
      createdAt: '2026-12-02T09:30:00.000Z',
      createdBy: 'Agus Prasetyo',
    },
  ];
}
