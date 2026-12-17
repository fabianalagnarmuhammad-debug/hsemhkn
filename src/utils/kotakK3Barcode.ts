import type {
  AparMonthKey,
  KotakK3CheckMark,
  KotakK3MonthlyInspection,
  KotakK3Unit,
} from '../types/hse';

export const KOTAK_K3_CHECKLIST_DOC_CODE = 'MHKN/K3/030/2025-00';
export const KOTAK_K3_CHECKLIST_TITLE = 'KARTU PEMERIKSAAN KOTAK DARURAT';
export const KOTAK_K3_EQUIPMENT_LIST_TITLE = 'DAFTAR PERALATAN KOTAK K3 — MAYAPADA HOSPITAL KUNINGAN';

export const KOTAK_K3_MONTHS: AparMonthKey[] = [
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
];

export interface KotakK3StandardEquipmentItem {
  key: string;
  no: number;
  cardLabel: string; // Label on Kartu Pemeriksaan Emergency Box (MHKN/K3/030/2025-00)
  posterLabel: string; // Label on List Equipment Box K3 poster
  qty: number;
  unitLabel: string;
  colorHex: string;
  iconType: 'helmet' | 'fire_blanket' | 'flashlight' | 'axe' | 'respirator';
  roleNote: string;
}

/**
 * Exact 9-item official Equipment Box K3 checklist & contents list
 * from Mayapada Hospital Kuningan (MHKN/K3/030/2025-00 & List Equipment Box K3).
 */
export const KOTAK_K3_STANDARD_EQUIPMENT_LIST: KotakK3StandardEquipmentItem[] = [
  {
    key: 'helmMerah',
    no: 1,
    cardLabel: 'Helm Merah',
    posterLabel: 'Helm Merah',
    qty: 1,
    unitLabel: '1 pcs',
    colorHex: '#DC2626',
    iconType: 'helmet',
    roleNote: 'Tim Pemadam Kebakaran (Kode Merah)',
  },
  {
    key: 'helmOrange',
    no: 2,
    cardLabel: 'Helm Orange',
    posterLabel: 'Helm Orange',
    qty: 1,
    unitLabel: '1 pcs',
    colorHex: '#EA580C',
    iconType: 'helmet',
    roleNote: 'Tim Penyelamatan Aset & Dokumen',
  },
  {
    key: 'helmKuning',
    no: 3,
    cardLabel: 'Helm Kuning',
    posterLabel: 'Helm Kuning',
    qty: 1,
    unitLabel: '1 pcs',
    colorHex: '#EAB308',
    iconType: 'helmet',
    roleNote: 'Tim Evakuasi Pasien & Pengunjung',
  },
  {
    key: 'helmBiru',
    no: 4,
    cardLabel: 'Helm Biru',
    posterLabel: 'Helm Biru',
    qty: 1,
    unitLabel: '1 pcs',
    colorHex: '#2563EB',
    iconType: 'helmet',
    roleNote: 'Tim Penyelamatan Alat Medis / Teknis',
  },
  {
    key: 'helmPutih',
    no: 5,
    cardLabel: 'Helm Putih',
    posterLabel: 'Helm Putih',
    qty: 2,
    unitLabel: '2 pcs',
    colorHex: '#E2E8F0',
    iconType: 'helmet',
    roleNote: 'Koordinator / Komandan Lantai',
  },
  {
    key: 'fireBlanket',
    no: 6,
    cardLabel: 'Selimut Api',
    posterLabel: 'Selimut Api',
    qty: 1,
    unitLabel: '1 pcs',
    colorHex: '#DC2626',
    iconType: 'fire_blanket',
    roleNote: 'Selimut Tahan Api (Pemadaman Awal)',
  },
  {
    key: 'headLamp',
    no: 7,
    cardLabel: 'Head Lamp',
    posterLabel: 'Head Lamp',
    qty: 1,
    unitLabel: '1 pcs',
    colorHex: '#0F172A',
    iconType: 'flashlight',
    roleNote: 'Penerangan Kepala Darurat Saat Listrik Padam',
  },
  {
    key: 'kampak',
    no: 8,
    cardLabel: 'Kampak',
    posterLabel: 'Kampak',
    qty: 1,
    unitLabel: '1 pcs',
    colorHex: '#B91C1C',
    iconType: 'axe',
    roleNote: 'Akses Pintu / Pembongkaran Darurat',
  },
  {
    key: 'maskerRespirator',
    no: 9,
    cardLabel: 'Masker Respirator',
    posterLabel: 'Masker Respirator',
    qty: 2,
    unitLabel: '2 pcs',
    colorHex: '#475569',
    iconType: 'respirator',
    roleNote: 'Pelindung Pernapasan Asap & Partikulat',
  },
];

export const KOTAK_K3_CHECKLIST_NOTES: string[] = [
  'Periksa jumlah item sesuai dengan list.',
  'Periksa semua item dapat berfungsi baik/tidak.',
  'Apabila terdapat item dengan kondisi rusak, laporkan segera kepada petugas.',
];

/**
 * Generates canonical scannable QR identifier for every Kotak Emergency (Box K3) at MHKN.
 * Format: MHKN-KK3-<NOMOR>
 */
export function getKotakK3BarcodeValue(unit: Pick<KotakK3Unit, 'nomor'>): string {
  const cleaned = unit.nomor.trim().toUpperCase().replace(/\s+/g, '-');
  if (!cleaned) return 'MHKN-KK3-UNIT';
  if (/^MHKN-KK3-/i.test(cleaned)) return cleaned;
  return `MHKN-KK3-${cleaned.replace(/^(KK3|K3|EB)-/i, '')}`;
}

export function extractKotakK3CodeFromScan(rawPayload: string): string {
  const trimmed = rawPayload.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate =
        parsed.emergencyBox ??
        parsed.emergencybox ??
        parsed.kotakK3 ??
        parsed.kotakk3 ??
        parsed.kk3 ??
        parsed.code ??
        parsed.nomor;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim().toUpperCase();
      }
    } catch {
      // fall through
    }
  }

  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.includes('?kotakk3=') ||
    trimmed.includes('&kotakk3=') ||
    trimmed.includes('?emergencybox=') ||
    trimmed.includes('&emergencybox=') ||
    trimmed.includes('?kk3=') ||
    trimmed.includes('?eb=')
  ) {
    try {
      const url = new URL(trimmed, 'https://mhkn.local');
      const param =
        url.searchParams.get('kotakk3') ||
        url.searchParams.get('emergencybox') ||
        url.searchParams.get('kk3') ||
        url.searchParams.get('eb') ||
        url.searchParams.get('code');
      if (param && param.trim()) {
        return param.trim().toUpperCase();
      }
    } catch {
      // fall through
    }
  }

  return trimmed.toUpperCase();
}

export function resolveKotakK3FromBarcode(
  rawPayload: string,
  units: KotakK3Unit[]
): KotakK3Unit | null {
  const extracted = extractKotakK3CodeFromScan(rawPayload);
  if (!extracted) return null;

  const stripPrefix = (s: string) =>
    s
      .replace(/^MHKN-(KK3|KOTAKK3|KOTAK-K3|EB|EMERGENCY-?BOX)-/i, '')
      .replace(/^(KK3|K3|EB)[\s-]+/i, '')
      .trim()
      .toUpperCase();
  const normalizeLoose = (s: string) => s.replace(/[^A-Z0-9]/g, '');

  const targetNoPrefix = stripPrefix(extracted);
  const targetLoose = normalizeLoose(targetNoPrefix);

  for (const unit of units) {
    const canonical = getKotakK3BarcodeValue(unit);
    const nomorUpper = unit.nomor.trim().toUpperCase();
    const unitNoPrefix = stripPrefix(nomorUpper);
    if (
      extracted === canonical ||
      extracted === nomorUpper ||
      extracted === unit.id.toUpperCase() ||
      (targetNoPrefix && targetNoPrefix === unitNoPrefix)
    ) {
      return unit;
    }
  }

  if (targetLoose.length >= 3) {
    for (const unit of units) {
      const nomorUpper = unit.nomor.trim().toUpperCase();
      if (
        normalizeLoose(nomorUpper) === targetLoose ||
        normalizeLoose(stripPrefix(nomorUpper)) === targetLoose
      ) {
        return unit;
      }
    }
  }

  return null;
}

export function isKotakK3InspectionFilled(
  inspection?: KotakK3MonthlyInspection | null
): boolean {
  if (!inspection) return false;
  const checks = inspection.itemChecks || {};
  return (
    Object.values(checks).some((v) => v === 'B' || v === 'R' || v === 'T/A') ||
    Boolean(inspection.tanggalInspeksi?.trim()) ||
    Boolean(inspection.paraf?.trim())
  );
}

export function getKotakK3LatestMonth(unit: KotakK3Unit): {
  month: AparMonthKey | null;
  inspection: KotakK3MonthlyInspection | null;
  hasIssue: boolean;
} {
  const inspections = unit.inspections || {};
  for (let i = KOTAK_K3_MONTHS.length - 1; i >= 0; i--) {
    const m = KOTAK_K3_MONTHS[i];
    const entry = inspections[m];
    if (isKotakK3InspectionFilled(entry)) {
      const vals = Object.values(entry?.itemChecks || {}) as KotakK3CheckMark[];
      const hasIssue = vals.some((v) => v === 'R' || v === 'T/A');
      return { month: m, inspection: entry || null, hasIssue };
    }
  }
  return { month: null, inspection: null, hasIssue: false };
}

export function computeKotakK3InspectionSummary(units: KotakK3Unit[]): {
  total: number;
  inspectedCount: number;
  issueCount: number;
  percentage: number;
} {
  const total = units.length;
  let inspectedCount = 0;
  let issueCount = 0;
  for (const unit of units) {
    const latest = getKotakK3LatestMonth(unit);
    if (latest.month) {
      inspectedCount += 1;
      if (latest.hasIssue) issueCount += 1;
    }
  }
  const percentage = total > 0 ? Math.round((inspectedCount / total) * 100) : 0;
  return { total, inspectedCount, issueCount, percentage };
}
