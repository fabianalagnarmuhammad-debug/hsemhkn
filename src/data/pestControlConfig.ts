import type {
  HseRecord,
  PestControlRecordPayload,
  PestInspectorSource,
  PestRcaCorrectiveAction,
  PestRcaFactorCategory,
  PestType,
} from '../types/hse';

export const PEST_COMPLAINT_SUBCATEGORY = 'Rekap Komplain Unit Harian';
export const PEST_FINDING_SUBCATEGORY = 'Temuan Petugas';
export const PEST_RCA_SUBCATEGORY = 'Analisis RCA Pengendalian Hama';

export const PEST_MONTHLY_TARGET_MAX = 10;
export const PEST_HOTSPOT_THRESHOLD = 4;

export const PEST_TYPES: PestType[] = [
  'Semut',
  'Kecoa',
  'Tikus / Rodent',
  'Lalat',
  'Nyamuk',
  'Kucing Liar',
  'Rayap',
  'Lainnya',
];

export const PEST_INSPECTOR_SOURCES: PestInspectorSource[] = [
  'Petugas HSE / Lingkungan',
  'Vendor Pengendalian Hama',
];

export const PEST_HOSPITAL_UNITS: string[] = [
  'Area Tenant & Kafetaria Lower Ground',
  'TPS Sampah Domestik & Area Bongkar Muat',
  'Gizi & Dapur Utama (Kitchen LG)',
  'IGD & Triase Lantai 1',
  'Rawat Inap Lantai 6',
  'Rawat Inap Lantai 7',
  'Rawat Inap Lantai 8',
  'Poliklinik Rawat Jalan Lantai 2',
  'Laboratorium Patologi Klinik Lt. 2',
  'Farmasi Central Lantai 3',
  'ICU / NICU Lantai 5',
  'Kamar Operasi (OK) Lantai 5',
  'CSSD & Laundry Basement',
  'Basement Parkir & Ruang Utility',
  'Taman & Area Eksterior RS',
];

export const PEST_FINDING_INDICATORS: string[] = [
  'Hama Hidup Terlihat',
  'Kotoran / Droppings',
  'Sarang / Jalur Aktif',
  'Perangkap Terisi (Bait / Glue Trap)',
  'Celah Struktural / Akses Masuk',
  'Sanitasi / Sisa Makanan Terbuka',
];

export const PEST_TREATMENT_METHODS: string[] = [
  'Gel Baiting (Semut / Kecoa)',
  'Residual Spraying',
  'Rodent Bait Station & Glue Trap',
  'ULV / Dingin Fogging',
  'Larvasida Saluran Air',
  'Sealing / Structural Proofing',
  'Penggantian Lampu / Glue Board Insect Killer',
  'Penangkapan & Relokasi Humanis',
];

export const PEST_RCA_FACTOR_CATEGORIES: PestRcaFactorCategory[] = [
  'Lingkungan & Struktural',
  'Sanitasi & Housekeeping',
  'Perilaku & Kepatuhan Unit',
  'Material & Logistik Masuk',
  'Efektivitas Treatment / Vendor',
];

// === CLASSIFIERS ===
export function isPestRecord(record: HseRecord): boolean {
  return record.moduleId === 'ling_pest_control';
}

export function isPestComplaintRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_pest_control') return false;
  if (record.pestData?.kind === 'pest_complaint') return true;
  if (record.pestData?.kind) return false;
  const sub = record.subCategory.toLowerCase();
  return sub.includes('komplain') && !sub.includes('rca');
}

export function isPestFindingRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_pest_control') return false;
  if (record.pestData?.kind === 'pest_finding') return true;
  if (record.pestData?.kind) return false;
  return record.subCategory.toLowerCase().includes('temuan');
}

export function isPestRcaRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_pest_control') return false;
  if (record.pestData?.kind === 'pest_rca') return true;
  if (record.pestData?.kind) return false;
  return record.subCategory.toLowerCase().includes('rca');
}

export function getPestCaseCount(record: HseRecord): number {
  const count = record.pestData?.caseCount ?? record.numericValue ?? 1;
  return Number.isFinite(count) && count > 0 ? Math.round(count) : 1;
}

// === INTEGRATED ANALYTICS FOR GRAFIK PEMANTAUAN & RCA ===
export interface PestMonitoringFilter {
  monthKey?: string; // 'ALL' or 'YYYY-MM'
  unit?: string; // 'ALL' or unit name
  pestType?: string; // 'ALL' or PestType
  source?: 'ALL' | 'COMPLAINT' | 'FINDING';
}

export interface PestMonthlyPoint {
  monthKey: string; // YYYY-MM
  period: string; // e.g., 'Agu 26'
  komplain: number;
  temuan: number;
  total: number;
  target: number;
}

export interface PestUnitStat {
  unit: string;
  komplain: number;
  temuan: number;
  total: number;
  dominantPest: PestType;
  isHotspot: boolean;
  hasRca: boolean;
  latestRcaCode?: string;
}

export interface PestTypeStat {
  pestType: PestType;
  komplain: number;
  temuan: number;
  total: number;
  sharePct: number;
}

export function filterPestSourceRecords(
  records: HseRecord[],
  filter: PestMonitoringFilter = {}
): HseRecord[] {
  return records.filter((rec) => {
    const isComp = isPestComplaintRecord(rec);
    const isFind = isPestFindingRecord(rec);
    if (!isComp && !isFind) return false;
    if (filter.source === 'COMPLAINT' && !isComp) return false;
    if (filter.source === 'FINDING' && !isFind) return false;
    if (filter.monthKey && filter.monthKey !== 'ALL' && !rec.date.startsWith(filter.monthKey)) {
      return false;
    }
    if (filter.unit && filter.unit !== 'ALL' && rec.location !== filter.unit) {
      return false;
    }
    if (
      filter.pestType &&
      filter.pestType !== 'ALL' &&
      (rec.pestData?.pestType ?? 'Lainnya') !== filter.pestType
    ) {
      return false;
    }
    return true;
  });
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const LONG_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatPestMonthLabel(monthKey: string, long = false): string {
  const [yr, mo] = monthKey.split('-');
  const idx = Math.max(0, Math.min(11, Number(mo) - 1));
  if (long) {
    return `${LONG_MONTHS[idx]} ${yr}`;
  }
  return `${SHORT_MONTHS[idx]} ${yr?.slice(2) ?? ''}`;
}

export function buildPestMonthlyBreakdown(
  records: HseRecord[],
  filter: PestMonitoringFilter = {}
): PestMonthlyPoint[] {
  const sourceRecs = filterPestSourceRecords(records, filter);
  const byMonth = new Map<string, { komplain: number; temuan: number; target: number }>();

  for (const rec of sourceRecs) {
    const monthKey = rec.date.slice(0, 7);
    if (!monthKey || monthKey.length < 7) continue;
    const entry = byMonth.get(monthKey) ?? {
      komplain: 0,
      temuan: 0,
      target: rec.numericTarget ?? PEST_MONTHLY_TARGET_MAX,
    };
    const count = getPestCaseCount(rec);
    if (isPestComplaintRecord(rec)) {
      entry.komplain += count;
    } else if (isPestFindingRecord(rec)) {
      entry.temuan += count;
    }
    byMonth.set(monthKey, entry);
  }

  return Array.from(byMonth.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([monthKey, val]) => ({
      monthKey,
      period: formatPestMonthLabel(monthKey, false),
      komplain: val.komplain,
      temuan: val.temuan,
      total: val.komplain + val.temuan,
      target: val.target,
    }));
}

export function buildPestUnitBreakdown(
  records: HseRecord[],
  filter: PestMonitoringFilter = {}
): PestUnitStat[] {
  const sourceRecs = filterPestSourceRecords(records, filter);
  const rcaRecs = records
    .filter(isPestRcaRecord)
    .sort((a, b) => b.date.localeCompare(a.date));

  const map = new Map<
    string,
    { komplain: number; temuan: number; pestCounts: Map<PestType, number> }
  >();

  for (const rec of sourceRecs) {
    const unit = rec.location || 'Unit Umum';
    const entry = map.get(unit) ?? { komplain: 0, temuan: 0, pestCounts: new Map() };
    const count = getPestCaseCount(rec);
    const pest = rec.pestData?.pestType ?? 'Lainnya';

    if (isPestComplaintRecord(rec)) entry.komplain += count;
    else if (isPestFindingRecord(rec)) entry.temuan += count;

    entry.pestCounts.set(pest, (entry.pestCounts.get(pest) ?? 0) + count);
    map.set(unit, entry);
  }

  return Array.from(map.entries())
    .map(([unit, data]) => {
      const total = data.komplain + data.temuan;
      let dominantPest: PestType = 'Lainnya';
      let maxPest = -1;
      for (const [p, c] of data.pestCounts.entries()) {
        if (c > maxPest) {
          maxPest = c;
          dominantPest = p;
        }
      }
      const linkedRca = rcaRecs.find(
        (r) =>
          (r.pestData?.targetUnit || r.location).toLowerCase() === unit.toLowerCase()
      );
      return {
        unit,
        komplain: data.komplain,
        temuan: data.temuan,
        total,
        dominantPest,
        isHotspot: total >= PEST_HOTSPOT_THRESHOLD,
        hasRca: Boolean(linkedRca),
        latestRcaCode: linkedRca?.code,
      };
    })
    .sort((a, b) => b.total - a.total || a.unit.localeCompare(b.unit));
}

export function buildPestTypeBreakdown(
  records: HseRecord[],
  filter: PestMonitoringFilter = {}
): PestTypeStat[] {
  const sourceRecs = filterPestSourceRecords(records, filter);
  const map = new Map<PestType, { komplain: number; temuan: number }>();

  let grandTotal = 0;
  for (const rec of sourceRecs) {
    const pest = rec.pestData?.pestType ?? 'Lainnya';
    const entry = map.get(pest) ?? { komplain: 0, temuan: 0 };
    const count = getPestCaseCount(rec);
    if (isPestComplaintRecord(rec)) entry.komplain += count;
    else if (isPestFindingRecord(rec)) entry.temuan += count;
    grandTotal += count;
    map.set(pest, entry);
  }

  return Array.from(map.entries())
    .map(([pestType, data]) => {
      const total = data.komplain + data.temuan;
      return {
        pestType,
        komplain: data.komplain,
        temuan: data.temuan,
        total,
        sharePct: grandTotal > 0 ? Math.round((total / grandTotal) * 100) : 0,
      };
    })
    .sort((a, b) => b.total - a.total || a.pestType.localeCompare(b.pestType));
}

export function createDefaultRcaCorrectiveAction(index = 1): PestRcaCorrectiveAction {
  return {
    id: `capa-${Date.now()}-${index}`,
    action: '',
    pic: 'FMSGA / Unit Terkait',
    targetDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    status: 'Dalam Proses',
  };
}

// === OFFICIAL MHKN SEED DATA ===
// Monthly complaint counts match baseline executive analytics invariants:
// Agu 2026 = 14 komplain, Sep 2026 = 11 komplain, Okt 2026 = 9 komplain, Nov 2026 = 6 komplain.
// Zero 'Menunggu Verifikasi' or 'Terlambat' records so global KPI invariants remain intact.
export function createInitialPestControlSubRecords(): HseRecord[] {
  const makeComplaint = (p: {
    id: string;
    code: string;
    date: string;
    time: string;
    unit: string;
    spot: string;
    reporter: string;
    pestType: PestType;
    caseCount: number;
    status: HseRecord['status'];
    riskLevel: HseRecord['riskLevel'];
    responseHours: number;
    initialAction: string;
    pic: string;
  }): HseRecord => {
    const pestData: PestControlRecordPayload = {
      kind: 'pest_complaint',
      pestType: p.pestType,
      caseCount: p.caseCount,
      specificSpot: p.spot,
      reportTime: p.time,
      reporterName: p.reporter,
      responseWithin24h: p.responseHours <= 24,
      responseTimeHours: p.responseHours,
      initialAction: p.initialAction,
    };
    return {
      id: p.id,
      code: p.code,
      moduleId: 'ling_pest_control',
      branch: 'LINGKUNGAN',
      subCategory: PEST_COMPLAINT_SUBCATEGORY,
      title: `Komplain ${p.pestType} — ${p.unit} (${p.spot})`,
      reportTitle: `Rekap Komplain Harian Pengendalian Hama — ${p.unit}`,
      location: p.unit,
      date: p.date,
      status: p.status,
      riskLevel: p.riskLevel,
      pic: p.pic,
      assigneeUnit: 'FMSGA',
      numericValue: p.caseCount,
      numericTarget: PEST_MONTHLY_TARGET_MAX,
      numericUnit: 'Kasus',
      notes: p.initialAction,
      pestData,
      createdAt: `${p.date}T${p.time}:00.000Z`,
      createdBy: p.reporter,
    };
  };

  const makeFinding = (p: {
    id: string;
    code: string;
    date: string;
    unit: string;
    spot: string;
    source: PestInspectorSource;
    vendorName?: string;
    inspector: string;
    pestType: PestType;
    caseCount: number;
    indicator: string;
    treatment: string;
    deviceStatus: PestControlRecordPayload['deviceStatus'];
    recommendation: string;
    status: HseRecord['status'];
    riskLevel: HseRecord['riskLevel'];
  }): HseRecord => {
    const pestData: PestControlRecordPayload = {
      kind: 'pest_finding',
      pestType: p.pestType,
      caseCount: p.caseCount,
      specificSpot: p.spot,
      inspectorSource: p.source,
      vendorName: p.vendorName,
      findingIndicator: p.indicator,
      treatmentMethod: p.treatment,
      deviceStatus: p.deviceStatus,
      unitRecommendation: p.recommendation,
    };
    return {
      id: p.id,
      code: p.code,
      moduleId: 'ling_pest_control',
      branch: 'LINGKUNGAN',
      subCategory: PEST_FINDING_SUBCATEGORY,
      title: `Temuan ${p.pestType} (${p.source === 'Vendor Pest Control' ? 'Vendor' : 'HSE'}) — ${p.unit}`,
      reportTitle: `Laporan Temuan Lapangan Pengendalian Hama — ${p.unit}`,
      location: p.unit,
      date: p.date,
      status: p.status,
      riskLevel: p.riskLevel,
      pic: p.inspector,
      assigneeUnit: 'FMSGA',
      numericValue: p.caseCount,
      numericUnit: 'Titik',
      notes: `${p.indicator}. Tindakan: ${p.treatment}. Rekomendasi: ${p.recommendation}`,
      pestData,
      createdAt: `${p.date}T10:30:00.000Z`,
      createdBy: p.inspector,
    };
  };

  const complaints: HseRecord[] = [
    // === AGUSTUS 2026 (Total = 14 kasus) ===
    makeComplaint({
      id: 'rec-pest-01',
      code: 'PEST-KMP-2026-0801',
      date: '2026-08-08',
      time: '08:40',
      unit: 'Area Tenant & Kafetaria Lower Ground',
      spot: 'Pantry & Meja Kasir Tenant F&B',
      reporter: 'Koordinator Tenant LG',
      pestType: 'Semut',
      caseCount: 6,
      status: 'Selesai',
      riskLevel: 'Tinggi',
      responseHours: 4,
      initialAction: 'Aplikasi gel baiting semut pada 6 titik koloni dan koordinasi sealing celah keramik.',
      pic: 'Rudi Hartono',
    }),
    makeComplaint({
      id: 'rec-pest-cmp-0802',
      code: 'PEST-KMP-2026-0802',
      date: '2026-08-19',
      time: '13:15',
      unit: 'Gizi & Dapur Utama (Kitchen LG)',
      spot: 'Saluran Grease Trap & Area Cuci',
      reporter: 'Kepala Instalasi Gizi',
      pestType: 'Kecoa',
      caseCount: 5,
      status: 'Selesai',
      riskLevel: 'Tinggi',
      responseHours: 3,
      initialAction: 'Gel baiting kecoa Jerman & flushing saluran drainase grease trap.',
      pic: 'Rudi Hartono',
    }),
    makeComplaint({
      id: 'rec-pest-cmp-0803',
      code: 'PEST-KMP-2026-0803',
      date: '2026-08-27',
      time: '10:05',
      unit: 'TPS Sampah Domestik & Area Bongkar Muat',
      spot: 'Area Kontainer Sampah Organik',
      reporter: 'Petugas Kebersihan TPS',
      pestType: 'Lalat',
      caseCount: 3,
      status: 'Selesai',
      riskLevel: 'Sedang',
      responseHours: 6,
      initialAction: 'Residual spraying dinding TPS & peningkatan jadwal pengangkutan sampah organik.',
      pic: 'Rudi Hartono',
    }),

    // === SEPTEMBER 2026 (Total = 11 kasus) ===
    makeComplaint({
      id: 'rec-pest-02',
      code: 'PEST-KMP-2026-0901',
      date: '2026-09-09',
      time: '09:20',
      unit: 'Area Tenant & Kafetaria Lower Ground',
      spot: 'Area Belakang Kitchen Tenant',
      reporter: 'PIC Tenant MM Juice',
      pestType: 'Kecoa',
      caseCount: 5,
      status: 'Selesai',
      riskLevel: 'Sedang',
      responseHours: 5,
      initialAction: 'Pengaplikasian gel baiting dan pembersihan bawah chiller tenant.',
      pic: 'Rudi Hartono',
    }),
    makeComplaint({
      id: 'rec-pest-cmp-0902',
      code: 'PEST-KMP-2026-0902',
      date: '2026-09-18',
      time: '14:30',
      unit: 'Rawat Inap Lantai 7',
      spot: 'Pantry Perawat Sayap Timur',
      reporter: 'Ns. Dewi Kartika',
      pestType: 'Semut',
      caseCount: 4,
      status: 'Selesai',
      riskLevel: 'Sedang',
      responseHours: 4,
      initialAction: 'Spot gel baiting area pantry & edukasi penyimpanan gula/minuman tertutup.',
      pic: 'Rudi Hartono',
    }),
    makeComplaint({
      id: 'rec-pest-cmp-0903',
      code: 'PEST-KMP-2026-0903',
      date: '2026-09-26',
      time: '16:10',
      unit: 'Basement Parkir & Ruang Utility',
      spot: 'Jalur Pipa Dekat TPS',
      reporter: 'Teknisi Engineering',
      pestType: 'Tikus / Rodent',
      caseCount: 2,
      status: 'Selesai',
      riskLevel: 'Tinggi',
      responseHours: 5,
      initialAction: 'Pemasangan tambahan 2 unit Rodent Bait Station & glue trap pada jalur pipa.',
      pic: 'Rudi Hartono',
    }),

    // === OKTOBER 2026 (Total = 9 kasus) ===
    makeComplaint({
      id: 'rec-pest-03',
      code: 'PEST-KMP-2026-1001',
      date: '2026-10-11',
      time: '07:50',
      unit: 'TPS Sampah Domestik & Area Bongkar Muat',
      spot: 'Pintu Dock Penerimaan Logistik',
      reporter: 'Petugas Logistik',
      pestType: 'Lalat',
      caseCount: 4,
      status: 'Selesai',
      riskLevel: 'Sedang',
      responseHours: 4,
      initialAction: 'Penggantian glue board insect killer & residual spraying area dock.',
      pic: 'Rudi Hartono',
    }),
    makeComplaint({
      id: 'rec-pest-cmp-1002',
      code: 'PEST-KMP-2026-1002',
      date: '2026-10-20',
      time: '11:40',
      unit: 'Gizi & Dapur Utama (Kitchen LG)',
      spot: 'Gudang Bahan Kering',
      reporter: 'Staf Gizi',
      pestType: 'Semut',
      caseCount: 3,
      status: 'Selesai',
      riskLevel: 'Rendah',
      responseHours: 3,
      initialAction: 'Gel baiting rak gudang kering dan penataan ulang palet berjarak 15 cm dari dinding.',
      pic: 'Rudi Hartono',
    }),
    makeComplaint({
      id: 'rec-pest-cmp-1003',
      code: 'PEST-KMP-2026-1003',
      date: '2026-10-28',
      time: '15:25',
      unit: 'Taman & Area Eksterior RS',
      spot: 'Saluran Drainase Taman Samping',
      reporter: 'Security Lobby',
      pestType: 'Nyamuk',
      caseCount: 2,
      status: 'Selesai',
      riskLevel: 'Rendah',
      responseHours: 8,
      initialAction: 'Penaburan larvasida pada bak kontrol & fogging ringan area taman sore hari.',
      pic: 'Rudi Hartono',
    }),

    // === NOVEMBER 2026 (Total = 6 kasus) ===
    makeComplaint({
      id: 'rec-pest-04',
      code: 'PEST-KMP-2026-1101',
      date: '2026-11-06',
      time: '09:10',
      unit: 'Area Tenant & Kafetaria Lower Ground',
      spot: 'Area Display Bakery Tenant',
      reporter: 'PIC Imperial Cakery',
      pestType: 'Semut',
      caseCount: 2,
      status: 'Sesuai',
      riskLevel: 'Rendah',
      responseHours: 3,
      initialAction: 'Spot gel baiting dan pembersihan remah roti pada celah etalase.',
      pic: 'Rudi Hartono',
    }),
    makeComplaint({
      id: 'rec-pest-cmp-1102',
      code: 'PEST-KMP-2026-1102',
      date: '2026-11-15',
      time: '12:35',
      unit: 'Rawat Inap Lantai 6',
      spot: 'Pantry Ruang Perawat',
      reporter: 'Ns. Ratna Sari',
      pestType: 'Kecoa',
      caseCount: 2,
      status: 'Selesai',
      riskLevel: 'Sedang',
      responseHours: 4,
      initialAction: 'Aplikasi gel baiting bawah sink & pengecekan floor drain tertutup rapat.',
      pic: 'Rudi Hartono',
    }),
    makeComplaint({
      id: 'rec-pest-cmp-1103',
      code: 'PEST-KMP-2026-1103',
      date: '2026-11-22',
      time: '16:45',
      unit: 'TPS Sampah Domestik & Area Bongkar Muat',
      spot: 'Sudut Saluran Udara Area Bongkar Muat',
      reporter: 'Petugas Lingkungan Shift Sore',
      pestType: 'Tikus / Rodent',
      caseCount: 2,
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Tinggi',
      responseHours: 2,
      initialAction: 'Pemasangan perangkap massal & inspeksi jalur celah bawah rolling door.',
      pic: 'Rudi Hartono',
    }),
  ];

  const findings: HseRecord[] = [
    makeFinding({
      id: 'rec-pest-fnd-01',
      code: 'PEST-TMN-2026-0801',
      date: '2026-08-22',
      unit: 'Area Tenant & Kafetaria Lower Ground',
      spot: 'Bawah Sink & Saluran Pembuangan Tenant',
      source: 'Vendor Pest Control',
      vendorName: 'PT Rentokil Indonesia',
      inspector: 'Teknisi Vendor — Hendra Wijaya',
      pestType: 'Kecoa',
      caseCount: 4,
      indicator: 'Sarang / Jalur Aktif',
      treatment: 'Gel Baiting (Semut / Kecoa)',
      deviceStatus: 'Normal / Berfungsi',
      recommendation: 'Lakukan deep cleaning lemak di bawah sink dan tutup nat keramik terbuka.',
      status: 'Selesai',
      riskLevel: 'Tinggi',
    }),
    makeFinding({
      id: 'rec-pest-fnd-02',
      code: 'PEST-TMN-2026-0901',
      date: '2026-09-14',
      unit: 'TPS Sampah Domestik & Area Bongkar Muat',
      spot: 'Rodent Bait Station #04 & #05',
      source: 'Vendor Pest Control',
      vendorName: 'PT Rentokil Indonesia',
      inspector: 'Teknisi Vendor — Hendra Wijaya',
      pestType: 'Tikus / Rodent',
      caseCount: 3,
      indicator: 'Perangkap Terisi (Bait / Glue Trap)',
      treatment: 'Rodent Bait Station & Glue Trap',
      deviceStatus: 'Perlu Penggantian / Refill',
      recommendation: 'Isi Ulang umpan blok rodentisida dan pasang door sweep karet pada pintu dock.',
      status: 'Selesai',
      riskLevel: 'Tinggi',
    }),
    makeFinding({
      id: 'rec-pest-fnd-03',
      code: 'PEST-TMN-2026-1001',
      date: '2026-10-16',
      unit: 'Gizi & Dapur Utama (Kitchen LG)',
      spot: 'Insect Killer Wall-Mount Area Persiapan',
      source: 'Petugas HSE / Lingkungan',
      inspector: 'Rudi Hartono (Lingkungan)',
      pestType: 'Lalat',
      caseCount: 3,
      indicator: 'Perangkap Terisi (Bait / Glue Trap)',
      treatment: 'Penggantian Lampu / Glue Board Insect Killer',
      deviceStatus: 'Perlu Penggantian / Refill',
      recommendation: 'Ganti glue board insect killer dan pastikan plastic curtain pintu dapur tertutup rapat.',
      status: 'Selesai',
      riskLevel: 'Sedang',
    }),
    makeFinding({
      id: 'rec-pest-fnd-04',
      code: 'PEST-TMN-2026-1101',
      date: '2026-11-12',
      unit: 'Area Tenant & Kafetaria Lower Ground',
      spot: 'Jalur Pipa Plafon Pantry Tenant',
      source: 'Petugas HSE / Lingkungan',
      inspector: 'Dedi Handoko (HSE)',
      pestType: 'Semut',
      caseCount: 2,
      indicator: 'Celah Struktural / Akses Masuk',
      treatment: 'Sealing / Structural Proofing',
      deviceStatus: 'Normal / Berfungsi',
      recommendation: 'Penutupan celah pipa dengan sealant silikon bersama tim Engineering.',
      status: 'Sesuai',
      riskLevel: 'Rendah',
    }),
    makeFinding({
      id: 'rec-pest-fnd-05',
      code: 'PEST-TMN-2026-1102',
      date: '2026-11-21',
      unit: 'TPS Sampah Domestik & Area Bongkar Muat',
      spot: 'Celah Bawah Rolling Door & Drainase Terbuka',
      source: 'Vendor Pest Control',
      vendorName: 'PT Rentokil Indonesia',
      inspector: 'Teknisi Vendor — Hendra Wijaya',
      pestType: 'Tikus / Rodent',
      caseCount: 3,
      indicator: 'Kotoran / Droppings',
      treatment: 'Rodent Bait Station & Glue Trap',
      deviceStatus: 'Normal / Berfungsi',
      recommendation: 'Pasang kawat kasa stainless pada grill drainase dan perbaiki karet bawah rolling door.',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Tinggi',
    }),
  ];

  const rcas: HseRecord[] = [
    {
      id: 'rec-pest-rca-01',
      code: 'RCA-PEST-2026-09',
      moduleId: 'ling_pest_control',
      branch: 'LINGKUNGAN',
      subCategory: PEST_RCA_SUBCATEGORY,
      title: 'Analisis RCA Kemunculan Semut & Kecoa — Area Tenant & Kafetaria Lower Ground',
      reportTitle: 'Laporan Analisis RCA Pengendalian Hama — Area Tenant & Kafetaria LG',
      location: 'Area Tenant & Kafetaria Lower Ground',
      date: '2026-09-25',
      status: 'Selesai',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      rcaSummary:
        'Akar masalah utama: celah nat keramik di bawah sink & residu makanan pada area pantry tenant memicu koloni semut dan kecoa. Setelah sealing dan audit sanitasi mingguan, kasus turun 73% pada November.',
      pestData: {
        kind: 'pest_rca',
        evaluationPeriod: 'Agustus – September 2026',
        targetUnit: 'Area Tenant & Kafetaria Lower Ground',
        dominantPest: 'Semut',
        relatedCasesCount: 15,
        problemStatement:
          'Tren komplain dan temuan semut serta kecoa di Area Tenant & Kafetaria Lower Ground mencapai 15 kasus selama Agustus–September 2026 (melebihi ambang hotspot).',
        contributingFactors: [
          {
            category: 'Lingkungan & Struktural',
            detail: 'Terdapat celah nat keramik dan lubang jalur pipa air bersih di bawah meja cuci tenant.',
          },
          {
            category: 'Sanitasi & Housekeeping',
            detail: 'Sisa remah makanan dan lemak pada area belakang chiller belum dibersihkan menyeluruh saat closing.',
          },
          {
            category: 'Perilaku & Kepatuhan Unit',
            detail: 'Wadah bahan baku manis sempat disimpan tanpa penutup kedap udara.',
          },
        ],
        whyChain: [
          'Why 1: Muncul koloni semut dan kecoa berulang di area pantry dan belakang meja kasir tenant.',
          'Why 2: Terdapat sisa remah makanan dan celah lembab di bawah sink yang menjadi tempat bersarang.',
          'Why 3: Pembersihan mendalam (deep cleaning) area tersembunyi serta penutupan celah nat belum terjadwal rutin bersama Engineering.',
        ],
        rootCauseConclusion:
          'Kombinasi celah struktural bawah sink dan kurangnya jadwal deep cleaning area tersembunyi tenant menciptakan sumber pakan dan sarang vektor.',
        correctiveActions: [
          {
            id: 'capa-01-1',
            action: 'Sealing seluruh celah nat keramik dan jalur pipa bawah sink dengan silikon anti-jamur.',
            pic: 'Engineering / FMS',
            targetDate: '2026-10-05',
            status: 'Selesai',
          },
          {
            id: 'capa-01-2',
            action: 'Penerapan daftar periksa closing sanitasi harian tenant & penyimpanan bahan kedap udara.',
            pic: 'GA & PIC Tenant LG',
            targetDate: '2026-10-10',
            status: 'Selesai',
          },
          {
            id: 'capa-01-3',
            action: 'Peningkatan frekuensi gel baiting mingguan oleh vendor Pengendalian Hama selama 1 bulan.',
            pic: 'Lingkungan & Vendor Pengendalian Hama',
            targetDate: '2026-10-30',
            status: 'Selesai',
          },
        ],
        effectivenessNote:
          'Efektif — total komplain di Area Tenant turun dari 6 kasus (Agu) menjadi 2 kasus (Nov 2026).',
      },
      createdAt: '2026-09-25T14:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-pest-rca-02',
      code: 'RCA-PEST-2026-11',
      moduleId: 'ling_pest_control',
      branch: 'LINGKUNGAN',
      subCategory: PEST_RCA_SUBCATEGORY,
      title: 'Analisis RCA Temuan Tikus & Lalat — TPS Sampah Domestik & area bongkar muat',
      reportTitle: 'Laporan Analisis RCA Pengendalian Hama — TPS Sampah & area bongkar muat',
      location: 'TPS Sampah Domestik & Area Bongkar Muat',
      date: '2026-11-23',
      status: 'Dalam Proses',
      riskLevel: 'Tinggi',
      pic: 'Rudi Hartono',
      assigneeUnit: 'FMSGA',
      rcaSummary:
        'Akar masalah utama: celah 2 cm di bawah rolling door area bongkar muat serta grill saluran udara belum berkasa memungkinkan akses tikus dari saluran eksterior.',
      pestData: {
        kind: 'pest_rca',
        evaluationPeriod: 'Oktober – November 2026',
        targetUnit: 'TPS Sampah Domestik & Area Bongkar Muat',
        dominantPest: 'Tikus / Rodent',
        relatedCasesCount: 9,
        problemStatement:
          'Ditemukan aktivitas tikus (kotoran & konsumsi umpan bait stasiun) serta lalat secara berulang di area TPS Sampah Domestik dan area bongkar muat.',
        contributingFactors: [
          {
            category: 'Lingkungan & Struktural',
            detail: 'Karet door sweep bawah rolling door aus meninggalkan celah ±2 cm dan grill drainase belum dipasangi kasa stainless.',
          },
          {
            category: 'Material & Logistik Masuk',
            detail: 'Kardus logistik supplier sempat ditumpuk sementara di dekat kontainer sampah basah.',
          },
          {
            category: 'Efektivitas Treatment / Vendor',
            detail: 'Perlu penambahan 2 unit bait station perimeter luar sebelum pintu masuk dock.',
          },
        ],
        whyChain: [
          'Mengapa 1: Terdeteksi kotoran tikus dan konsumsi umpan pada bait stasiun #04 dan #05 di area bongkar muat.',
          'Why 2: Tikus dapat masuk dari saluran drainase luar dan celah bawah rolling door saat malam hari.',
          'Why 3: Proteksi fisik (door sweep & wiremesh drainase) mengalami keausan dan belum masuk inspeksi preventif bulanan.',
        ],
        rootCauseConclusion:
          'Celah akses fisik pada pintu rolling door dan saluran drainase eksterior memungkinkan penetrasi rodent menuju area TPS.',
        correctiveActions: [
          {
            id: 'capa-02-1',
            action: 'Pemasangan karet door sweep baru pada rolling door & kasa kawat stainless pada seluruh grill drainase TPS.',
            pic: 'Engineering / FMS',
            targetDate: '2026-12-05',
            status: 'Dalam Proses',
          },
          {
            id: 'capa-02-2',
            action: 'Penambahan 2 titik Rodent Bait Station perimeter eksterior dan rotasi jenis umpan.',
            pic: 'Vendor Pengendalian Hama (PT Rentokil)',
            targetDate: '2026-12-02',
            status: 'Selesai',
          },
          {
            id: 'capa-02-3',
            action: 'Pemisahan zona bongkar muat logistik dari kontainer sampah basah serta penutupan kontainer rapat.',
            pic: 'Logistik & Housekeeping',
            targetDate: '2026-12-07',
            status: 'Dalam Proses',
          },
        ],
        effectivenessNote:
          'Monitoring mingguan berjalan hingga pemasangan kasa drainase & door sweep selesai 100%.',
      },
      createdAt: '2026-11-23T15:20:00.000Z',
      createdBy: 'Rudi Hartono',
    },
  ];

  return [...complaints, ...findings, ...rcas];
}
