import type {
  AparMonthKey,
  KotakP3kCheckMark,
  KotakP3kMonthlyInspection,
  KotakP3kUnit,
} from '../types/hse';

export const KOTAK_P3K_DOC_TITLE = 'CEKLIS PEMERIKSAAN KOTAK P3K TYPE A';
export const KOTAK_P3K_DOC_SUBTITLE = 'Permenakertrans No. PER.15/MEN/VIII/2008 · Mayapada Hospital Kuningan';

export const KOTAK_P3K_MONTHS: AparMonthKey[] = [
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

export const KOTAK_P3K_TATA_CARA: string[] = [
  'Periksa Jumlah isi list P3K didalam Kotak.',
  'Periksa masa berlaku obat dan item yang lain.',
  'Isi ulang jika obat yang tersedia berkurang atau sudah tidak tersedia.',
  'Catat pemakaian atau kejadian pada buku catatan di dalam kotak P3K.',
];

export interface KotakP3kStandardItem {
  no: number;
  key: string;
  deskripsi: string;
  jumlah: string;
  qtyNum: number;
}

/**
 * Exact 19-item official Kotak P3K Type A inspection checklist
 * matching CEKLIS PEMERIKSAAN KOTAK P3K TYPE A at Mayapada Hospital Kuningan.
 */
export const KOTAK_P3K_TYPE_A_ITEMS: KotakP3kStandardItem[] = [
  { no: 1, key: 'kasaSteril', deskripsi: 'Kasa steril terbungkus', jumlah: '20 pcs', qtyNum: 20 },
  { no: 2, key: 'perban5cm', deskripsi: 'Perban 5 cm', jumlah: '2', qtyNum: 2 },
  { no: 3, key: 'perban10cm', deskripsi: 'Perban 10 cm', jumlah: '2', qtyNum: 2 },
  { no: 4, key: 'plester125cm', deskripsi: 'Plester (lebar 1,25cm)', jumlah: '2', qtyNum: 2 },
  { no: 5, key: 'plesterCepat', deskripsi: 'Plester Cepat', jumlah: '10', qtyNum: 10 },
  { no: 6, key: 'kapas25gr', deskripsi: 'Kapas 25 gr', jumlah: '1', qtyNum: 1 },
  { no: 7, key: 'kainMitella', deskripsi: 'Kain Segi Tiga Mitella', jumlah: '2', qtyNum: 2 },
  { no: 8, key: 'guntingPerban', deskripsi: 'Gunting Perban', jumlah: '1', qtyNum: 1 },
  { no: 9, key: 'peniti', deskripsi: 'Peniti', jumlah: '12', qtyNum: 12 },
  { no: 10, key: 'sarungTangan', deskripsi: 'Sarung tangan sekali pakai', jumlah: '2', qtyNum: 2 },
  { no: 11, key: 'masker', deskripsi: 'Masker', jumlah: '2', qtyNum: 2 },
  { no: 12, key: 'pinset', deskripsi: 'Pinset', jumlah: '1', qtyNum: 1 },
  { no: 13, key: 'lampuSenter', deskripsi: 'Lampu Senter', jumlah: '1', qtyNum: 1 },
  { no: 14, key: 'gelasCuciMata', deskripsi: 'Gelas Cuci Mata', jumlah: '1', qtyNum: 1 },
  { no: 15, key: 'kantongPlastik', deskripsi: 'Kantong Plastik Bersih', jumlah: '1', qtyNum: 1 },
  { no: 16, key: 'aquades100ml', deskripsi: 'Aquades 100 ml', jumlah: '1', qtyNum: 1 },
  { no: 17, key: 'povidoneIodine', deskripsi: 'Povidone Iodine 60 ml', jumlah: '1', qtyNum: 1 },
  { no: 18, key: 'bukuPanduan', deskripsi: 'Buku panduan P3K', jumlah: '1', qtyNum: 1 },
  { no: 19, key: 'bukuCatatan', deskripsi: 'Buku Catatan', jumlah: '1', qtyNum: 1 },
];

export function getKotakP3kBarcodeValue(unit: Pick<KotakP3kUnit, 'nomor'>): string {
  const cleaned = unit.nomor.trim().toUpperCase().replace(/\s+/g, '-');
  if (!cleaned) return 'MHKN-P3K-UNIT';
  if (/^MHKN-P3K-/i.test(cleaned)) return cleaned;
  return `MHKN-P3K-${cleaned.replace(/^P3K-/i, '')}`;
}

export function extractKotakP3kCodeFromScan(rawPayload: string): string {
  const trimmed = rawPayload.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate = parsed.p3k ?? parsed.kotakP3k ?? parsed.code ?? parsed.nomor;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim().toUpperCase();
      }
    } catch {
      // fall through
    }
  }

  if (
    /^https?:\/\//i.test(trimmed) ||
    /[?&](kotakp3k|p3k)=/i.test(trimmed)
  ) {
    try {
      const url = new URL(trimmed, 'https://mhkn.local');
      const param =
        url.searchParams.get('kotakp3k') ||
        url.searchParams.get('p3k') ||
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

export function resolveKotakP3kFromBarcode(
  rawPayload: string,
  units: KotakP3kUnit[]
): KotakP3kUnit | null {
  const extracted = extractKotakP3kCodeFromScan(rawPayload);
  if (!extracted) return null;

  const stripPrefix = (s: string) =>
    s.replace(/^MHKN-(P3K|KOTAKP3K|KOTAK-P3K)-/i, '').replace(/^P3K-/i, '').trim().toUpperCase();
  const normalizeLoose = (s: string) => s.replace(/[^A-Z0-9]/g, '');

  const targetNoPrefix = stripPrefix(extracted);
  const targetLoose = normalizeLoose(targetNoPrefix);

  for (const unit of units) {
    const canonical = getKotakP3kBarcodeValue(unit);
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

export function isKotakP3kInspectionFilled(
  inspection?: KotakP3kMonthlyInspection | null
): boolean {
  if (!inspection) return false;
  const checks = inspection.itemChecks || {};
  return (
    Object.values(checks).some((v) => v === 'V' || v === 'X') ||
    Boolean(inspection.tanggalDiperiksa?.trim()) ||
    Boolean(inspection.pemeriksaName?.trim())
  );
}

export function getKotakP3kLatestMonth(unit: KotakP3kUnit): {
  month: AparMonthKey | null;
  inspection: KotakP3kMonthlyInspection | null;
  hasIssue: boolean;
} {
  const inspections = unit.inspections || {};
  for (let i = KOTAK_P3K_MONTHS.length - 1; i >= 0; i--) {
    const m = KOTAK_P3K_MONTHS[i];
    const entry = inspections[m];
    if (isKotakP3kInspectionFilled(entry)) {
      const vals = Object.values(entry?.itemChecks || {}) as KotakP3kCheckMark[];
      const hasIssue = vals.some((v) => v === 'X') || entry?.kotakTertutup === 'Tidak';
      return { month: m, inspection: entry || null, hasIssue };
    }
  }
  return { month: null, inspection: null, hasIssue: false };
}

export function computeKotakP3kInspectionSummary(units: KotakP3kUnit[]): {
  total: number;
  inspectedCount: number;
  issueCount: number;
  percentage: number;
} {
  const total = units.length;
  let inspectedCount = 0;
  let issueCount = 0;
  for (const unit of units) {
    const latest = getKotakP3kLatestMonth(unit);
    if (latest.month) {
      inspectedCount += 1;
      if (latest.hasIssue) issueCount += 1;
    }
  }
  const percentage = total > 0 ? Math.round((inspectedCount / total) * 100) : 0;
  return { total, inspectedCount, issueCount, percentage };
}
