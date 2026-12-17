import type { AparUnit } from '../types/hse';

/**
 * Generates the canonical scannable Barcode/QR identifier for every APAR unit at MHKN.
 * Format: MHKN-APAR-<NOMOR> (e.g., MHKN-APAR-AB-01, MHKN-APAR-A.L1-23).
 */
export function getAparBarcodeValue(unit: Pick<AparUnit, 'nomor'>): string {
  const cleaned = unit.nomor.trim().toUpperCase().replace(/\s+/g, '-');
  return `MHKN-APAR-${cleaned}`;
}

/**
 * Extracts a normalized APAR code from a scanned 1D Barcode, 2D QR Code, URL, or JSON payload.
 */
export function extractAparCodeFromScan(rawPayload: string): string {
  const trimmed = rawPayload.trim();
  if (!trimmed) return '';

  // 1. JSON payload: {"apar":"AB-01"} or {"code":"MHKN-APAR-AB-01"} or {"nomor":"AB-01"}
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate = parsed.apar ?? parsed.nomor ?? parsed.code ?? parsed.id;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim().toUpperCase();
      }
    } catch {
      // fall through
    }
  }

  // 2. URL payload: https://.../?apar=AB-01 or #apar=AB-01
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('?apar=') || trimmed.includes('&apar=')) {
    try {
      const url = new URL(trimmed, 'https://mhkn.local');
      const param = url.searchParams.get('apar') || url.searchParams.get('code');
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
 * Matches a scanned barcode/QR string against the hospital's live APAR inventory.
 */
export function resolveAparFromBarcode(rawPayload: string, units: AparUnit[]): AparUnit | null {
  const extracted = extractAparCodeFromScan(rawPayload);
  if (!extracted) return null;

  const stripPrefix = (s: string) => s.replace(/^MHKN-APAR-/i, '').trim().toUpperCase();
  const normalizeLoose = (s: string) => s.replace(/[^A-Z0-9]/g, '');

  const targetNoPrefix = stripPrefix(extracted);
  const targetLoose = normalizeLoose(targetNoPrefix);

  // 1. Exact canonical barcode or exact nomor or exact id
  for (const unit of units) {
    const canonical = getAparBarcodeValue(unit);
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

  // 2. Loose alphanumeric match (handles scanners that omit dots/hyphens)
  if (targetLoose.length >= 2) {
    for (const unit of units) {
      if (normalizeLoose(unit.nomor.toUpperCase()) === targetLoose) {
        return unit;
      }
    }
  }

  return null;
}

/**
 * Compresses an uploaded/captured inspection photo into a crisp JPEG data URL
 * so mobile camera images upload quickly and stay compact in storage.
 */
export function compressEvidencePhoto(
  file: File,
  maxDimension = 1080,
  quality = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Berkas harus berupa gambar (JPG, PNG, atau WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas foto.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat diproses.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height, 1));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
