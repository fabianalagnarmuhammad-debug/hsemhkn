import type { B3WasteLogbookEntry } from '../types/hse';

export const B3_WASTE_TYPES: readonly {
  name: string;
  defaultDays: number;
  category: 'Infeksius / Klinis (+2 Hari)' | 'Kimia / Non-Infeksius (+90 Hari)';
}[] = [
  { name: 'Medis Padat', defaultDays: 2, category: 'Infeksius / Klinis (+2 Hari)' },
  { name: 'Medis Tajam', defaultDays: 2, category: 'Infeksius / Klinis (+2 Hari)' },
  { name: 'Sitotoksik', defaultDays: 2, category: 'Infeksius / Klinis (+2 Hari)' },
  { name: 'Limbah Lab (B3)', defaultDays: 90, category: 'Kimia / Non-Infeksius (+90 Hari)' },
  { name: 'Drygen', defaultDays: 90, category: 'Kimia / Non-Infeksius (+90 Hari)' },
  { name: 'Sisa Kemasan B3', defaultDays: 90, category: 'Kimia / Non-Infeksius (+90 Hari)' },
  { name: 'Kontaminasi B3', defaultDays: 90, category: 'Kimia / Non-Infeksius (+90 Hari)' },
  { name: 'Obat Kadaluarsa', defaultDays: 90, category: 'Kimia / Non-Infeksius (+90 Hari)' },
  { name: 'Limbah Elektronik', defaultDays: 90, category: 'Kimia / Non-Infeksius (+90 Hari)' },
  { name: 'Patologi', defaultDays: 2, category: 'Infeksius / Klinis (+2 Hari)' },
  { name: 'Cair Infeksius', defaultDays: 2, category: 'Infeksius / Klinis (+2 Hari)' },
  { name: 'Toner Bekas', defaultDays: 90, category: 'Kimia / Non-Infeksius (+90 Hari)' },
  { name: 'Oli Bekas', defaultDays: 90, category: 'Kimia / Non-Infeksius (+90 Hari)' },
];

export const B3_WASTE_SOURCES: readonly string[] = [
  'OT 1',
  'OT 2',
  'OT',
  'OT Endoskopi',
  'IGD',
  'ICU',
  'LDR',
  'Lantai 9 (Poli)',
  'Lantai 8',
  'Lantai 7',
  'Lantai 6 (Kemoterapi)',
  'Lantai 6 (HD)',
  'Lantai 6 (Hemodialisa)',
  'Lantai 6 (Cathlab)',
  'Lantai 6 (ICU)',
  'Lantai 6 (LDR)',
  'Lantai 5',
  'Lantai 3 (Farmasi)',
  'Lantai 3 (LAB)',
  'LAB',
  'Lantai 2 (Poli)',
  'Lantai 2 (Dental)',
  'Lantai 2 (Radiologi)',
  'Lantai 1',
  'B1 / Linen',
  'Ruang Linen Kotor',
  'CSSD',
  'All Area',
];

export const B3_DAILY_QUICK_PRESETS: readonly {
  jenisLimbah: string;
  sumberLimbah: string;
}[] = [
  { jenisLimbah: 'Medis Padat', sumberLimbah: 'OT 1' },
  { jenisLimbah: 'Medis Padat', sumberLimbah: 'OT 2' },
  { jenisLimbah: 'Medis Padat', sumberLimbah: 'IGD' },
  { jenisLimbah: 'Medis Padat', sumberLimbah: 'Lantai 9 (Poli)' },
  { jenisLimbah: 'Medis Padat', sumberLimbah: 'Lantai 8' },
  { jenisLimbah: 'Medis Padat', sumberLimbah: 'Lantai 7' },
  { jenisLimbah: 'Medis Padat', sumberLimbah: 'Lantai 6 (HD)' },
  { jenisLimbah: 'Medis Padat', sumberLimbah: 'Lantai 5' },
  { jenisLimbah: 'Medis Tajam', sumberLimbah: 'Lantai 3 (Farmasi)' },
  { jenisLimbah: 'Medis Tajam', sumberLimbah: 'ICU' },
  { jenisLimbah: 'Sitotoksik', sumberLimbah: 'Lantai 6 (Kemoterapi)' },
  { jenisLimbah: 'Limbah Lab (B3)', sumberLimbah: 'LAB' },
];

export const B3_WASTE_TRANSPORTERS: readonly string[] = [
  'PT Wastec International',
  'PT Prasadha Pamunah Limbah Industri (PPLI)',
  'PT Jasa Medivest',
  'PT Arah Environmental Indonesia',
];

export const DEFAULT_B3_TRANSPORTER = 'PT Wastec International';
export const DEFAULT_B3_SIGNATORY_NAME = 'Dhea Rossana Mellyasari Yuddy, S.Tr.Kes.';
export const DEFAULT_B3_SIGNATORY_ROLE = 'Staf Kesling';

const MONTHS_UPPER = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
] as const;

const MONTHS_TITLE = [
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
] as const;

const MONTHS_SHORT_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function roundTon(val: number): number {
  return Math.round(val * 1_000_000) / 1_000_000;
}

export function roundB3Kg(val: number): number {
  return Math.round(val * 1000) / 1000;
}

export function kgToTon(kg: number): number {
  return roundTon(kg / 1000);
}

export function tonToKg(ton: number): number {
  return roundB3Kg(ton * 1000);
}

export function formatTonId(val: number | null | undefined, showZero = false): string {
  if (val === null || val === undefined || !Number.isFinite(val)) {
    return showZero ? '0' : '';
  }
  const rounded = roundTon(val);
  if (rounded === 0) return showZero ? '0' : '';
  // Format up to 5-6 significant decimals without trailing zeros, Indonesian comma
  return String(Number(rounded.toFixed(6))).replace('.', ',');
}

export function formatB3KgId(val: number | null | undefined, showZero = false): string {
  if (val === null || val === undefined || !Number.isFinite(val)) {
    return showZero ? '0' : '';
  }
  const rounded = roundB3Kg(val);
  if (rounded === 0) return showZero ? '0' : '';
  return rounded.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
}

export function inferDefaultStorageDays(jenisLimbah: string): number {
  const lower = jenisLimbah.trim().toLowerCase();
  if (
    lower.includes('lab') ||
    lower.includes('kemasan') ||
    lower.includes('kontaminasi') ||
    lower.includes('obat') ||
    lower.includes('exp') ||
    lower.includes('drygen') ||
    lower.includes('elektronik') ||
    lower.includes('lampu') ||
    lower.includes('toner') ||
    lower.includes('catridge') ||
    lower.includes('oli') ||
    lower.includes('baterai') ||
    lower.includes('kimia') ||
    lower.includes('jerigen') ||
    lower.includes('botol') ||
    lower.includes('farmasi')
  ) {
    return 90;
  }
  return 2;
}

export function normalizeB3JenisLimbah(raw: string): string {
  const clean = raw.trim();
  const lower = clean.toLowerCase();
  if (lower === 'infeksius' || lower === 'medis padat') return 'Medis Padat';
  if (lower === 'tajam' || lower === 'medis tajam') return 'Medis Tajam';
  if (lower === 'sikotoksik' || lower === 'sikotoksis' || lower === 'sitotoksik') {
    return 'Sitotoksik';
  }
  if (lower === 'limbah lab b3' || lower === 'limbah lab (b3)' || lower === 'limbah lab') {
    return 'Limbah Lab (B3)';
  }
  return clean || 'Medis Padat';
}

export function addDaysIso(isoDate: string, days: number): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoDate;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  dt.setUTCDate(dt.getUTCDate() + days);
  const y = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

export function formatIsoToB3ShortDate(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoDate;
  const d = Number(m[3]); // no leading zero matching Screenshot 127 ("1-Aug-26", "22-Sep-26")
  const mon = MONTHS_SHORT_EN[Number(m[2]) - 1] ?? 'Agu';
  const yy = m[1].slice(-2);
  return `${d}-${mon}-${yy}`;
}

export function formatIsoToJakartaDate(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return `Jakarta, ${isoDate}`;
  const d = Number(m[3]);
  const mon = MONTHS_TITLE[Number(m[2]) - 1] ?? 'Desember';
  return `Jakarta, ${d} ${mon} ${m[1]}`;
}

export function deriveB3PeriodLabelFromIso(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})/);
  if (!m) return 'DESEMBER 2026';
  const monthIdx = Number(m[2]) - 1;
  const monthUpper = MONTHS_UPPER[monthIdx] ?? 'DESEMBER';
  return `${monthUpper} ${m[1]}`;
}

export function formatB3SheetTabLabel(year: number, month: number): string {
  const title = MONTHS_TITLE[month - 1] ?? 'Desember';
  return `${title} ${year}`;
}

export function sortB3PeriodLabelsChronologically(labels: string[]): string[] {
  const rank = (label: string): number => {
    const parts = label.trim().toUpperCase().split(/\s+/);
    const mIdx = MONTHS_UPPER.indexOf(parts[0] as (typeof MONTHS_UPPER)[number]);
    const year = Number(parts[1]) || 2026;
    return year * 100 + (mIdx >= 0 ? mIdx + 1 : 0);
  };
  return [...labels].sort((a, b) => rank(a) - rank(b));
}

export function getB3TpsQrInputUrl(): string {
  if (typeof window === 'undefined') return '?mode=tps-b3-input';
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?mode=tps-b3-input`;
}

// Helper to construct authentic seed rows concisely
function makeSeedRows(
  prefix: string,
  periodLabel: string,
  pickup: {
    batchId?: string;
    tanggalKeluar?: string;
    tujuanPenyerahan?: string;
    nomorManifest?: string;
    sisaTpsKg?: number;
    keterangan?: string;
  },
  items: Array<[string, string, string, number, string?]> // [jenisLimbah, tanggalMasuk, sumberLimbah, jumlahTon, petugas?]
): B3WasteLogbookEntry[] {
  const batchTotalTon = pickup.tanggalKeluar
    ? roundTon(items.reduce((s, r) => s + r[3], 0))
    : null;

  return items.map(([jenis, tanggalMasuk, sumber, ton, petugas], idx) => {
    const maksDays = inferDefaultStorageDays(jenis);
    return {
      id: `${prefix}-${idx + 1}`,
      no: idx + 1,
      periodLabel,
      jenisLimbah: jenis,
      tanggalMasuk,
      sumberLimbah: sumber,
      jumlahKg: tonToKg(ton),
      jumlahTon: roundTon(ton),
      maksSimpanHari: maksDays,
      maksSimpanTanggal: addDaysIso(tanggalMasuk, maksDays),
      pickupBatchId: pickup.batchId,
      tanggalKeluar: pickup.tanggalKeluar,
      jumlahKeluarTon: batchTotalTon,
      tujuanPenyerahan: pickup.tujuanPenyerahan,
      nomorManifest: pickup.nomorManifest,
      sisaTpsKg: pickup.tanggalKeluar ? (pickup.sisaTpsKg ?? 0) : tonToKg(ton),
      keterangan: pickup.keterangan,
      petugas: petugas || 'Firdaus',
      updatedAt: '2026-12-14T08:00:00.000Z',
    };
  });
}

export function createInitialB3WasteLogbookSeed(): B3WasteLogbookEntry[] {
  // 1. AGUSTUS 2026 — exact match to Screenshot 127 (1-Aug-26 + 2-Aug-26 from CSV)
  const augBatch1 = makeSeedRows(
    'b3-aug26-b1',
    'AGUSTUS 2026',
    {
      batchId: 'pickup-2026-08-01',
      tanggalKeluar: '2026-08-01',
      tujuanPenyerahan: 'PT Wastec International',
      nomorManifest: 'HLO20260803-1288',
      sisaTpsKg: 0,
    },
    [
      ['Sitotoksik', '2026-08-01', 'Lantai 6 (Kemoterapi)', 0.0028, 'Firdaus'],
      ['Medis Tajam', '2026-08-01', 'OT', 0.00168, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'OT 2', 0.0113, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'OT 1', 0.00664, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'OT 1', 0.01152, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'Lantai 5', 0.0044, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'Lantai 6 (HD)', 0.00782, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'Lantai 2 (Dental)', 0.00144, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'Lantai 9 (Poli)', 0.00156, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'Lantai 6 (Cathlab)', 0.00206, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'Lantai 7', 0.00574, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'OT 2', 0.00404, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'OT 1', 0.00998, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'All Area', 0.00346, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'OT 2', 0.00686, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'IGD', 0.00496, 'Firdaus'],
      ['Medis Padat', '2026-08-01', 'LDR', 0.00492, 'Firdaus'],
    ]
  );

  const augBatch2 = makeSeedRows(
    'b3-aug26-b2',
    'AGUSTUS 2026',
    {
      batchId: 'pickup-2026-08-03',
      tanggalKeluar: '2026-08-03',
      tujuanPenyerahan: 'PT Wastec International',
      nomorManifest: 'HLO20260803-1410',
      sisaTpsKg: 0,
    },
    [
      ['Medis Tajam', '2026-08-02', 'OT', 0.00156, 'Arif'],
      ['Medis Tajam', '2026-08-02', 'TNC', 0.00142, 'Arif'],
      ['Medis Tajam', '2026-08-02', 'Lantai 3', 0.00292, 'Arif'],
      ['Medis Padat', '2026-08-02', 'OT 1', 0.00512, 'Arif'],
      ['Medis Padat', '2026-08-02', 'OT 2', 0.01262, 'Arif'],
      ['Medis Padat', '2026-08-02', 'Lantai 6 (HD)', 0.00458, 'Arif'],
      ['Medis Padat', '2026-08-02', 'Lantai 7', 0.00482, 'Arif'],
      ['Medis Padat', '2026-08-02', 'IGD', 0.00478, 'Arif'],
      ['Limbah Lab (B3)', '2026-08-11', 'LAB', 0.0229, 'Firdaus'],
      ['Obat Kadaluarsa', '2026-08-11', 'Lantai 3 (Farmasi)', 0.0163, 'Firdaus'],
    ]
  );

  // 2. SEPTEMBER 2026 — exact match to Screenshots 128 & 129 (including Limbah Lab B3 +90 hari!)
  const sepBatch1 = makeSeedRows(
    'b3-sep26-b1',
    'SEPTEMBER 2026',
    {
      batchId: 'pickup-2026-09-23',
      tanggalKeluar: '2026-09-23',
      tujuanPenyerahan: 'PT Wastec International',
      nomorManifest: 'HLO20260923-2104',
      sisaTpsKg: 0,
    },
    [
      ['Medis Padat', '2026-09-22', 'OT 2', 0.0046, 'Firdaus'],
      ['Medis Padat', '2026-09-22', 'OT 1', 0.00815, 'Firdaus'],
      ['Medis Padat', '2026-09-22', 'OT 1', 0.0054, 'Firdaus'],
      ['Medis Padat', '2026-09-22', 'OT 1', 0.01195, 'Firdaus'],
      ['Medis Padat', '2026-09-22', 'Lantai 5', 0.0026, 'Firdaus'],
      ['Medis Padat', '2026-09-22', 'OT 2', 0.00745, 'Firdaus'],
      ['Medis Padat', '2026-09-22', 'OT Endoskopi', 0.0024, 'Firdaus'],
      ['Medis Padat', '2026-09-22', 'Lantai 10', 0.0007, 'Firdaus'],
      ['Limbah Lab (B3)', '2026-09-18', 'Lantai 6 (Hemodialisa)', 0.0027, 'Firdaus'],
      ['Limbah Lab (B3)', '2026-09-22', 'LAB', 0.006, 'Firdaus'],
      ['Limbah Lab (B3)', '2026-09-23', 'LAB', 0.0013, 'Firdaus'],
      ['Medis Tajam', '2026-09-23', 'IGD', 0.00175, 'Firdaus'],
      ['Medis Tajam', '2026-09-23', 'Lantai 7', 0.00095, 'Firdaus'],
      ['Medis Tajam', '2026-09-23', 'Lantai 3', 0.0002, 'Firdaus'],
      ['Medis Padat', '2026-09-23', 'OT', 0.00295, 'Firdaus'],
      ['Medis Padat', '2026-09-23', 'OT 1', 0.0036, 'Firdaus'],
      ['Medis Padat', '2026-09-23', 'OT 1', 0.00545, 'Firdaus'],
      ['Medis Padat', '2026-09-23', 'Lantai 7', 0.00595, 'Firdaus'],
      ['Medis Padat', '2026-09-23', 'IGD', 0.0045, 'Firdaus'],
      ['Medis Padat', '2026-09-23', 'Lantai 8', 0.0146, 'Firdaus'],
    ]
  );

  const sepBatch2 = makeSeedRows(
    'b3-sep26-b2',
    'SEPTEMBER 2026',
    {
      batchId: 'pickup-2026-09-30',
      tanggalKeluar: '2026-09-30',
      tujuanPenyerahan: 'PT Wastec International',
      nomorManifest: 'HLO20260930-2218',
      sisaTpsKg: 0,
    },
    [
      ['Medis Padat', '2026-09-29', 'Lantai 8', 0.0078, 'Haikal'],
      ['Medis Padat', '2026-09-29', 'IGD', 0.008, 'Haikal'],
      ['Medis Padat', '2026-09-29', 'Lantai 3 (LAB)', 0.013, 'Haikal'],
      ['Medis Padat', '2026-09-29', 'Lantai 5', 0.01265, 'Haikal'],
      ['Medis Padat', '2026-09-29', 'Lantai 7', 0.0105, 'Haikal'],
      ['Medis Tajam', '2026-09-30', 'ICU', 0.0007, 'Haikal'],
      ['Medis Tajam', '2026-09-30', 'Lantai 3 (Farmasi)', 0.00185, 'Haikal'],
      ['Medis Tajam', '2026-09-30', 'Lantai 3 (Farmasi)', 0.00185, 'Haikal'],
      ['Medis Tajam', '2026-09-30', 'Lantai 3 (Farmasi)', 0.00185, 'Haikal'],
      ['Medis Padat', '2026-09-30', 'B1 / Linen', 0.00205, 'Haikal'],
      ['Medis Padat', '2026-09-30', 'Lantai 6 (Hemodialisa)', 0.0043, 'Haikal'],
      ['Medis Padat', '2026-09-30', 'Lantai 2 (Poli)', 0.00195, 'Haikal'],
      ['Medis Padat', '2026-09-30', 'OT 1', 0.0045, 'Haikal'],
      ['Medis Padat', '2026-09-30', 'OT 2', 0.0023, 'Haikal'],
      ['Medis Padat', '2026-09-30', 'Lantai 8', 0.0005, 'Haikal'],
    ]
  );

  // 3. OKTOBER 2026 — authentic MHKN rows from CSV (including Drygen & Limbah Lab)
  const oktBatch1 = makeSeedRows(
    'b3-okt26-b1',
    'OKTOBER 2026',
    {
      batchId: 'pickup-2026-10-02',
      tanggalKeluar: '2026-10-02',
      tujuanPenyerahan: 'PT Wastec International',
      nomorManifest: 'HLO20261002-2311',
      sisaTpsKg: 0,
    },
    [
      ['Medis Tajam', '2026-10-01', 'Lantai 3 (Farmasi)', 0.0015, 'Firdaus'],
      ['Medis Tajam', '2026-10-01', 'Lantai 3 (Farmasi)', 0.0013, 'Firdaus'],
      ['Medis Tajam', '2026-10-01', 'Lantai 8', 0.00345, 'Firdaus'],
      ['Medis Padat', '2026-10-01', 'Lantai 2 (Dental)', 0.0012, 'Firdaus'],
      ['Medis Padat', '2026-10-01', 'OT 1', 0.00425, 'Firdaus'],
      ['Medis Padat', '2026-10-01', 'OT 1', 0.0084, 'Firdaus'],
      ['Medis Padat', '2026-10-01', 'ICU', 0.00705, 'Firdaus'],
      ['Medis Padat', '2026-10-01', 'Lantai 7', 0.0102, 'Firdaus'],
      ['Medis Padat', '2026-10-01', 'OT 2', 0.0062, 'Firdaus'],
      ['Medis Padat', '2026-10-01', 'Lantai 6 (Hemodialisa)', 0.0057, 'Firdaus'],
      ['Medis Padat', '2026-10-01', 'Lantai 5', 0.01095, 'Firdaus'],
      ['Medis Padat', '2026-10-01', 'Lantai 8', 0.01675, 'Firdaus'],
      ['Drygen', '2026-10-09', 'Lantai 6 (Hemodialisa)', 0.005, 'Firdaus'],
      ['Drygen', '2026-10-09', 'Lantai 6 (Hemodialisa)', 0.0029, 'Firdaus'],
    ]
  );

  // 4. DESEMBER 2026 — transcribed from user's paper form (Firdaus & Dapa), with latest entries pending pickup in TPS!
  const decBatch1 = makeSeedRows(
    'b3-dec26-b1',
    'DESEMBER 2026',
    {
      batchId: 'pickup-2026-12-12',
      tanggalKeluar: '2026-12-12',
      tujuanPenyerahan: 'PT Wastec International',
      nomorManifest: 'HLO20261212-3041',
      sisaTpsKg: 0,
    },
    [
      ['Medis Padat', '2026-12-11', 'Lantai 9 (Poli)', 0.0065, 'Firdaus'],
      ['Medis Padat', '2026-12-11', 'Lantai 8', 0.00485, 'Firdaus'],
      ['Medis Padat', '2026-12-11', 'Lantai 7', 0.00525, 'Firdaus'],
      ['Medis Padat', '2026-12-11', 'OT 1', 0.00815, 'Firdaus'],
      ['Medis Tajam', '2026-12-11', 'ICU', 0.0011, 'Firdaus'],
      ['Medis Tajam', '2026-12-11', 'Lantai 3 (Farmasi)', 0.00165, 'Firdaus'],
      ['Medis Tajam', '2026-12-11', 'Lantai 3 (Farmasi)', 0.0018, 'Firdaus'],
      ['Medis Padat', '2026-12-12', 'IGD', 0.007, 'Dapa'],
      ['Medis Padat', '2026-12-12', 'Ruang Linen Kotor', 0.0042, 'Firdaus'],
    ]
  );

  // Pending today's entries (2026-12-14) not yet picked up so TPS balance & pickup flow are immediately demonstrable
  const decPending = makeSeedRows(
    'b3-dec26-pend',
    'DESEMBER 2026',
    {},
    [
      ['Sitotoksik', '2026-12-14', 'Lantai 6 (Kemoterapi)', 0.0019, 'Firdaus'],
      ['Medis Tajam', '2026-12-14', 'Lantai 3 (Farmasi)', 0.00175, 'Firdaus'],
      ['Medis Padat', '2026-12-14', 'OT 1', 0.0084, 'Firdaus'],
      ['Medis Padat', '2026-12-14', 'OT 2', 0.0068, 'Firdaus'],
      ['Medis Padat', '2026-12-14', 'IGD', 0.0052, 'Dapa'],
      ['Limbah Lab (B3)', '2026-12-14', 'LAB', 0.0036, 'Dapa'],
    ]
  );

  const all = [
    ...augBatch1,
    ...augBatch2,
    ...sepBatch1,
    ...sepBatch2,
    ...oktBatch1,
    ...decBatch1,
    ...decPending,
  ];
  return all.map((item, idx) => ({ ...item, no: idx + 1 }));
}
