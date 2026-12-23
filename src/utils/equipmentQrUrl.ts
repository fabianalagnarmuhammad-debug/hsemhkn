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

/**
 * Detects whether the current page URL contains any equipment QR deep-link query param.
 */
export function hasEquipmentDeepLinkParam(search: string): boolean {
  try {
    const params = new URLSearchParams(search);
    return EQUIPMENT_DEEP_LINK_PARAMS.some((key) => {
      const val = params.get(key);
      return Boolean(val && val.trim().length > 0);
    });
  } catch {
    return false;
  }
}
