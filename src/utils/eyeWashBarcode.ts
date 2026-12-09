import type {
  AparMonthKey,
  EyeWashMonthlyInspection,
  EyeWashUnit,
  EyeWashWeekEntry,
  EyeWashWeekKey,
  EyeWashWeekMark,
} from '../types/hse';

export const EYE_WASH_DOC_CODE = 'FRM/MHG/FGA/004-01';
export const EYE_WASH_DOC_TITLE = 'INSPEKSI EYE WASH / BODY WASHER';

export const EYE_WASH_MONTHS: AparMonthKey[] = [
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

export const EYE_WASH_WEEKS: { key: EyeWashWeekKey; label: string; shortLabel: string }[] = [
  { key: 'M1', label: 'MINGGU KE 1', shortLabel: 'M-1' },
  { key: 'M2', label: 'MINGGU KE 2', shortLabel: 'M-2' },
  { key: 'M3', label: 'MINGGU KE 3', shortLabel: 'M-3' },
  { key: 'M4', label: 'MINGGU KE 4', shortLabel: 'M-4' },
];

export interface EyeWashChecklistItemDef {
  no: number;
  key: string;
  label: string;
}

/**
 * Exact 6-item official weekly checklist matching FRM/MHG/FGA/004-01
 * (Inspeksi Eye Wash / Body Washer — Mayapada Hospital Kuningan).
 */
export const EYE_WASH_CHECKLIST_ITEMS: EyeWashChecklistItemDef[] = [
  { no: 1, key: 'pipaTidakBocor', label: 'Tidak ada kebocoran pada pipa' },
  { no: 2, key: 'tidakAdaKorosi', label: 'Kondisi instalasi tidak ada korosi' },
  { no: 3, key: 'bebasDebuKotoran', label: 'Instalasi bebas dari debu dan kotoran' },
  { no: 4, key: 'aliranAirEfektif', label: 'Aliran air efektif dan kontinyu' },
  { no: 5, key: 'airBersihJernih', label: 'Kondisi air bersih/jernih' },
  { no: 6, key: 'berfungsiDenganBaik', label: 'Eye wash/body washer berfungsi dengan baik' },
];

export const EYE_WASH_NOTES: string[] = [
  'Beri tanda (✓) pada item yang terpenuhi sesuai kondisi dan tanda (X) yang tidak terpenuhi sesuai kondisi.',
  'Bila ada kerusakan segera hubungi maintenance.',
];

export function getEyeWashBarcodeValue(
  unit: Pick<EyeWashUnit, 'nomor' | 'equipmentType'>
): string {
  const cleaned = unit.nomor.trim().toUpperCase().replace(/\s+/g, '-');
  const prefix = unit.equipmentType === 'Body Washer' ? 'MHKN-BW-' : 'MHKN-EW-';
  if (!cleaned) return `${prefix}UNIT`;
  if (/^MHKN-(EW|BW)-/i.test(cleaned)) return cleaned;
  return `${prefix}${cleaned.replace(/^(EW|BW)-/i, '')}`;
}

export function extractEyeWashCodeFromScan(rawPayload: string): string {
  const trimmed = rawPayload.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate =
        parsed.eyewash ?? parsed.eyeWash ?? parsed.bodyWasher ?? parsed.code ?? parsed.nomor;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim().toUpperCase();
      }
    } catch {
      // fall through
    }
  }

  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.includes('?eyewash=') ||
    trimmed.includes('&eyewash=') ||
    trimmed.includes('?bw=')
  ) {
    try {
      const url = new URL(trimmed, 'https://mhkn.local');
      const param =
        url.searchParams.get('eyewash') ||
        url.searchParams.get('bw') ||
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

export function resolveEyeWashFromBarcode(
  rawPayload: string,
  units: EyeWashUnit[]
): EyeWashUnit | null {
  const extracted = extractEyeWashCodeFromScan(rawPayload);
  if (!extracted) return null;

  const stripPrefix = (s: string) =>
    s
      .replace(/^MHKN-(EW|BW|EYEWASH|BODYWASHER)-/i, '')
      .replace(/^(EW|BW)-/i, '')
      .trim()
      .toUpperCase();
  const normalizeLoose = (s: string) => s.replace(/[^A-Z0-9]/g, '');

  const targetNoPrefix = stripPrefix(extracted);
  const targetLoose = normalizeLoose(targetNoPrefix);

  for (const unit of units) {
    const canonical = getEyeWashBarcodeValue(unit);
    const nomorUpper = unit.nomor.trim().toUpperCase();
    const unitNoPrefix = stripPrefix(nomorUpper);
    if (
      extracted === canonical ||
      extracted === nomorUpper ||
      extracted === unit.id.toUpperCase() ||
      (targetNoPrefix && targetNoPrefix === unitNoPrefix &&
        // Keep EW vs BW distinct when prefix is explicit
        !((extracted.includes('MHKN-EW-') || extracted.startsWith('EW-')) && unit.equipmentType === 'Body Washer') &&
        !((extracted.includes('MHKN-BW-') || extracted.startsWith('BW-')) && unit.equipmentType === 'Eye Wash'))
    ) {
      return unit;
    }
  }

  if (targetLoose.length >= 3) {
    for (const unit of units) {
      const nomorUpper = unit.nomor.trim().toUpperCase();
      if (normalizeLoose(nomorUpper) === targetLoose) {
        return unit;
      }
    }
  }

  return null;
}

export function isEyeWashWeekFilled(week?: EyeWashWeekEntry | null): boolean {
  if (!week) return false;
  const checks = week.checks || {};
  return (
    Object.values(checks).some((v) => v === 'V' || v === 'X') ||
    Boolean(week.tanggal?.trim())
  );
}

export function isEyeWashMonthFilled(monthData?: EyeWashMonthlyInspection | null): boolean {
  if (!monthData || !monthData.weeks) return false;
  return EYE_WASH_WEEKS.some((w) => isEyeWashWeekFilled(monthData.weeks[w.key]));
}

export function getEyeWashLatestInspection(unit: EyeWashUnit): {
  month: AparMonthKey | null;
  filledWeeks: number;
  hasIssue: boolean;
  latestDate: string;
} {
  const inspections = unit.inspections || {};
  for (let i = EYE_WASH_MONTHS.length - 1; i >= 0; i--) {
    const m = EYE_WASH_MONTHS[i];
    const monthData = inspections[m];
    if (isEyeWashMonthFilled(monthData)) {
      let filledWeeks = 0;
      let hasIssue = false;
      let latestDate = '';
      for (const w of EYE_WASH_WEEKS) {
        const entry = monthData?.weeks?.[w.key];
        if (isEyeWashWeekFilled(entry)) {
          filledWeeks += 1;
          if (entry?.tanggal) latestDate = entry.tanggal;
          const vals = Object.values(entry?.checks || {}) as EyeWashWeekMark[];
          if (vals.some((v) => v === 'X')) hasIssue = true;
        }
      }
      return { month: m, filledWeeks, hasIssue, latestDate };
    }
  }
  return { month: null, filledWeeks: 0, hasIssue: false, latestDate: '' };
}

export function computeEyeWashInspectionSummary(units: EyeWashUnit[]): {
  total: number;
  inspectedCount: number;
  issueCount: number;
  percentage: number;
} {
  const total = units.length;
  let inspectedCount = 0;
  let issueCount = 0;
  for (const unit of units) {
    const latest = getEyeWashLatestInspection(unit);
    if (latest.month) {
      inspectedCount += 1;
      if (latest.hasIssue) issueCount += 1;
    }
  }
  const percentage = total > 0 ? Math.round((inspectedCount / total) * 100) : 0;
  return { total, inspectedCount, issueCount, percentage };
}
