import type { HydrantUnit } from '../types/hse';

/**
 * Generates the canonical scannable Barcode/QR identifier for every Hydrant unit at MHKN.
 * Format: MHKN-HYD-<NOMOR> (e.g., MHKN-HYD-HB-01, MHKN-HYD-L1-02).
 */
export function getHydrantBarcodeValue(unit: Pick<HydrantUnit, 'nomor'>): string {
  const cleaned = unit.nomor.trim().toUpperCase().replace(/\s+/g, '-');
  return `MHKN-HYD-${cleaned}`;
}

/**
 * Extracts a normalized Hydrant code from a scanned 1D Barcode, 2D QR Code, URL, or JSON payload.
 */
export function extractHydrantCodeFromScan(rawPayload: string): string {
  const trimmed = rawPayload.trim();
  if (!trimmed) return '';

  // 1. JSON payload: {"hydrant":"HB-01"} or {"code":"MHKN-HYD-HB-01"} or {"nomor":"HB-01"}
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate = parsed.hydrant ?? parsed.nomor ?? parsed.code ?? parsed.id;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim().toUpperCase();
      }
    } catch {
      // fall through
    }
  }

  // 2. URL payload: https://.../?hydrant=HB-01
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('?hydrant=') || trimmed.includes('&hydrant=')) {
    try {
      const url = new URL(trimmed, 'https://mhkn.local');
      const param = url.searchParams.get('hydrant') || url.searchParams.get('code');
      if (param && param.trim()) {
        return param.trim().toUpperCase();
      }
    } catch {
      // fall through
    }
  }

  return trimmed.toUpperCase();
}

/**
 * Matches a scanned barcode/QR string against the hospital's live Hydrant inventory.
 */
export function resolveHydrantFromBarcode(
  rawPayload: string,
  units: HydrantUnit[]
): HydrantUnit | null {
  const extracted = extractHydrantCodeFromScan(rawPayload);
  if (!extracted) return null;

  const stripPrefix = (s: string) => s.replace(/^MHKN-(HYD|HYDRANT)-/i, '').trim().toUpperCase();
  const normalizeLoose = (s: string) => s.replace(/[^A-Z0-9]/g, '');

  const targetNoPrefix = stripPrefix(extracted);
  const targetLoose = normalizeLoose(targetNoPrefix);

  for (const unit of units) {
    const canonical = getHydrantBarcodeValue(unit);
    const nomorUpper = unit.nomor.trim().toUpperCase();
    if (
      extracted === canonical ||
      extracted === nomorUpper ||
      targetNoPrefix === nomorUpper ||
      extracted === unit.id.toUpperCase()
    ) {
      return unit;
    }
  }

  if (targetLoose.length >= 2) {
    for (const unit of units) {
      if (normalizeLoose(unit.nomor.toUpperCase()) === targetLoose) {
        return unit;
      }
    }
  }

  return null;
}
