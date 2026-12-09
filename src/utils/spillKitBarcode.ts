import type { HseRecord } from '../types/hse';

/**
 * Generates the canonical scannable Barcode/QR identifier for every Spill Kit box at MHKN.
 * Format: MHKN-SPK-<CODE> (preserves existing MHKN-SPK-* codes verbatim).
 */
export function getSpillKitBarcodeValue(
  record: Pick<HseRecord, 'code' | 'inventoryData'>
): string {
  const raw = (record.inventoryData?.assetCode || record.code || '').trim().toUpperCase();
  const cleaned = raw.replace(/\s+/g, '-');
  if (!cleaned) return 'MHKN-SPK-UNIT';
  if (/^MHKN-SPK-/i.test(cleaned)) return cleaned;
  return `MHKN-SPK-${cleaned.replace(/^SPK-/i, '')}`;
}

/**
 * Extracts a normalized Spill Kit code from a scanned 1D Barcode, 2D QR Code, URL, or JSON payload.
 */
export function extractSpillKitCodeFromScan(rawPayload: string): string {
  const trimmed = rawPayload.trim();
  if (!trimmed) return '';

  // 1. JSON payload: {"spillkit":"MHKN-SPK-LAB-02"} or {"code":"MHKN-SPK-LAB-02"}
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate = parsed.spillkit ?? parsed.spillKit ?? parsed.code ?? parsed.id;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim().toUpperCase();
      }
    } catch {
      // fall through
    }
  }

  // 2. URL payload: https://.../?spillkit=MHKN-SPK-LAB-02
  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.includes('?spillkit=') ||
    trimmed.includes('&spillkit=')
  ) {
    try {
      const url = new URL(trimmed, 'https://mhkn.local');
      const param = url.searchParams.get('spillkit') || url.searchParams.get('code');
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
 * Matches a scanned barcode/QR string against the hospital's live Spill Kit inventory.
 */
export function resolveSpillKitFromBarcode(
  rawPayload: string,
  spillKitRecords: HseRecord[]
): HseRecord | null {
  const extracted = extractSpillKitCodeFromScan(rawPayload);
  if (!extracted) return null;

  const stripPrefix = (s: string) =>
    s.replace(/^MHKN-(SPK|SPILLKIT|SPILL-KIT)-/i, '').trim().toUpperCase();
  const normalizeLoose = (s: string) => s.replace(/[^A-Z0-9]/g, '');

  const targetNoPrefix = stripPrefix(extracted);
  const targetLoose = normalizeLoose(targetNoPrefix);

  for (const rec of spillKitRecords) {
    const canonical = getSpillKitBarcodeValue(rec);
    const codeUpper = (rec.inventoryData?.assetCode || rec.code).trim().toUpperCase();
    const recNoPrefix = stripPrefix(codeUpper);
    if (
      extracted === canonical ||
      extracted === codeUpper ||
      extracted === rec.code.toUpperCase() ||
      extracted === rec.id.toUpperCase() ||
      targetNoPrefix === recNoPrefix
    ) {
      return rec;
    }
  }

  if (targetLoose.length >= 3) {
    for (const rec of spillKitRecords) {
      const codeUpper = (rec.inventoryData?.assetCode || rec.code).trim().toUpperCase();
      if (
        normalizeLoose(codeUpper) === targetLoose ||
        normalizeLoose(stripPrefix(codeUpper)) === targetLoose
      ) {
        return rec;
      }
    }
  }

  return null;
}
