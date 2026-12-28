import type { BarcodeEquipmentThemeKey } from '../components/A6HangingBarcodeCardModal';

const THEME_TO_QUERY_PARAM: Record<BarcodeEquipmentThemeKey, string> = {
  apar: 'apar',
  hydrant: 'hydrant',
  kotak_emergency: 'emergencybox',
  kotak_p3k: 'kotakp3k',
  eye_wash: 'eyewash',
  spill_kit: 'spillkit',
  tangga_darurat: 'tanggadarurat',
  emergency_call_lift: 'emergencycalllift',
};

export const EQUIPMENT_DEEP_LINK_PARAMS = [
  'apar',
  'hydrant',
  'emergencybox',
  'kotakk3',
  'kotakp3k',
  'p3k',
  'eyewash',
  'bw',
  'spillkit',
  'tanggadarurat',
  'emergencycalllift',
] as const;

/**
 * Builds an absolute deep-link URL for printed/downloaded equipment QR codes
 * so scanning with any smartphone camera (iOS/Android/Google Lens) directly opens
 * the deployed HSE Portal and navigates straight into that equipment's checklist.
 *
 * The in-app scanner also understands both full URLs and plain short codes.
 */
export function buildEquipmentQrScanUrl(
  themeKey: BarcodeEquipmentThemeKey,
  barcodeValue: string
): string {
  const cleaned = barcodeValue.trim();
  if (!cleaned) return '';

  // If already a full HTTP(S) URL, keep it intact
  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned;
  }

  const paramName = THEME_TO_QUERY_PARAM[themeKey] ?? 'apar';

  try {
    if (typeof window !== 'undefined' && window.location && window.location.origin) {
      const origin = window.location.origin;
      const pathname = window.location.pathname || '/';
      if (/^https?:\/\//i.test(origin)) {
        const url = new URL(pathname, origin);
        url.searchParams.set(paramName, cleaned);
        return url.toString();
      }
    }
  } catch {
    // Fallback to raw code if window.location is unavailable
  }

  return cleaned;
}

/* ------------------------------------------------------------------ */
/* Tautan label lama Tangga Darurat & Emergency Call Lift              */
/*                                                                     */
/* Sebagian label yang sudah beredar memakai format                    */
/*   ?checklist=tangga-darurat&unit=MHKN-TD-TIMUR                      */
/*   ?checklist=emergency-call-lift&unit=<kode unit>                   */
/* bukan format kanonis ?tanggadarurat=<kode> /                        */
/* ?emergencycalllift=<kode>. Keduanya harus membuka ceklis unit       */
/* yang sama, termasuk varian wajar penulisan nilainya (tanda hubung,  */
/* garis bawah, tanpa pemisah, huruf besar/kecil) dan nama parameter   */
/* pendampingnya (unit/code/kode/id/barcode).                          */
/* ------------------------------------------------------------------ */

export type ChecklistUnitDeepLinkKind = 'tangga_darurat' | 'emergency_call_lift';

export interface ChecklistUnitDeepLink {
  kind: ChecklistUnitDeepLinkKind;
  /** Kode unit dari tautan (mis. MHKN-TD-TIMUR); kosong bila tidak ada. */
  unitCode: string;
  /** Nama parameter yang dikenali, untuk dibersihkan dari URL. */
  paramNames: string[];
}

/** Normalisasi nilai/nama parameter: huruf kecil, hanya a-z0-9. */
function normalizeDeepLinkToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const CHECKLIST_KIND_BY_TOKEN: Record<string, ChecklistUnitDeepLinkKind> = {
  tanggadarurat: 'tangga_darurat',
  td: 'tangga_darurat',
  emergencycalllift: 'emergency_call_lift',
  emergencylift: 'emergency_call_lift',
  ecl: 'emergency_call_lift',
};

/** Nama parameter kanonis (dan variannya) -> jenis ceklis unit. */
const CANONICAL_PARAM_KIND: Record<string, ChecklistUnitDeepLinkKind> = {
  tanggadarurat: 'tangga_darurat',
  emergencycalllift: 'emergency_call_lift',
};

/** Nama parameter penunjuk jenis ceklis pada format label lama. */
const CHECKLIST_PARAM_NAMES = new Set(['checklist', 'modul', 'module', 'jenis', 'type']);

/** Nama parameter pendamping berisi kode unit pada format label lama. */
const UNIT_PARAM_NAMES = new Set(['unit', 'unitid', 'code', 'kode', 'id', 'barcode']);

/**
 * Kenali tautan ceklis unit Tangga Darurat / Emergency Call Lift dari
 * query string, baik format kanonis (?tanggadarurat=<kode>,
 * ?emergencycalllift=<kode>, termasuk varian tanda hubung/garis bawah
 * pada nama parameternya) maupun format label lama
 * (?checklist=tangga-darurat&unit=<kode> dan varian wajarnya).
 * Mengembalikan null bila tidak ada tautan ceklis unit di query itu.
 */
export function parseChecklistUnitDeepLink(
  search: string
): ChecklistUnitDeepLink | null {
  try {
    const params = new URLSearchParams(
      search.startsWith('?') ? search.slice(1) : search
    );
    let checklistKind: ChecklistUnitDeepLinkKind | null = null;
    let checklistParamName: string | null = null;
    let unitCode = '';
    let unitParamName: string | null = null;

    for (const [rawName, rawValue] of params.entries()) {
      const name = normalizeDeepLinkToken(rawName);
      const value = rawValue.trim();

      // Format kanonis: nama parameternya sendiri menunjuk jenis ceklis,
      // nilainya adalah kode unit.
      const canonicalKind = CANONICAL_PARAM_KIND[name];
      if (canonicalKind && value) {
        return { kind: canonicalKind, unitCode: value, paramNames: [rawName] };
      }

      if (!checklistKind && CHECKLIST_PARAM_NAMES.has(name)) {
        const kind = CHECKLIST_KIND_BY_TOKEN[normalizeDeepLinkToken(value)];
        if (kind) {
          checklistKind = kind;
          checklistParamName = rawName;
        }
        continue;
      }

      if (!unitParamName && UNIT_PARAM_NAMES.has(name) && value) {
        unitCode = value;
        unitParamName = rawName;
      }
    }

    if (checklistKind && checklistParamName) {
      const paramNames = [checklistParamName];
      if (unitParamName) paramNames.push(unitParamName);
      return { kind: checklistKind, unitCode, paramNames };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Detects whether the current page URL contains any equipment QR deep-link query param.
 * Termasuk format label lama ?checklist=tangga-darurat&unit=<kode> dan
 * ?checklist=emergency-call-lift&unit=<kode> supaya sesi otomatis masuk
 * sama seperti format kanonisnya.
 */
export function hasEquipmentDeepLinkParam(search: string): boolean {
  try {
    const params = new URLSearchParams(search);
    if (
      EQUIPMENT_DEEP_LINK_PARAMS.some((key) => {
        const val = params.get(key);
        return Boolean(val && val.trim().length > 0);
      })
    ) {
      return true;
    }
    return parseChecklistUnitDeepLink(search) !== null;
  } catch {
    return false;
  }
}
