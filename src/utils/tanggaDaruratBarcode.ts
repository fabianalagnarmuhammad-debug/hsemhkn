import {
  TANGGA_DARURAT_UNITS,
  type TanggaDaruratUnit,
} from '../data/tanggaDaruratConfig';

/**
 * Nilai barcode/QR kanonis tiap unit Tangga Darurat MHKN:
 * MHKN-TD-TIMUR dan MHKN-TD-BARAT. Memindainya membuka pemantauan
 * tangga darurat unit tersebut (deep link ?tanggadarurat=<kode>).
 */
export function getTanggaDaruratBarcodeValue(unit: TanggaDaruratUnit): string {
  return unit.barcodeValue;
}

/** Ekstrak kode tangga darurat dari pindaian barcode/QR/URL/JSON. */
export function extractTanggaDaruratCodeFromScan(rawPayload: string): string {
  const trimmed = rawPayload.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate =
        parsed.tanggadarurat ?? parsed.tanggaDarurat ?? parsed.code ?? parsed.id;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim().toUpperCase();
      }
    } catch {
      // lanjut ke pola berikutnya
    }
  }

  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.includes('?tanggadarurat=') ||
    trimmed.includes('&tanggadarurat=')
  ) {
    try {
      const url = new URL(trimmed, 'https://mhkn.local');
      const param = url.searchParams.get('tanggadarurat') || url.searchParams.get('code');
      if (param && param.trim()) return param.trim().toUpperCase();
    } catch {
      // lanjut ke pola berikutnya
    }
  }

  return trimmed.toUpperCase();
}

/** Cocokkan hasil pindaian dengan inventaris tangga darurat (Timur/Barat). */
export function resolveTanggaDaruratFromBarcode(
  rawPayload: string,
  units: TanggaDaruratUnit[] = TANGGA_DARURAT_UNITS
): TanggaDaruratUnit | null {
  const extracted = extractTanggaDaruratCodeFromScan(rawPayload);
  if (!extracted) return null;
  const loose = extracted.replace(/[^A-Z0-9]/g, '');

  for (const unit of units) {
    if (
      extracted === unit.barcodeValue ||
      extracted === unit.id.toUpperCase() ||
      extracted === unit.sisi.toUpperCase() ||
      loose === unit.barcodeValue.replace(/[^A-Z0-9]/g, '') ||
      loose === `TD${unit.sisi.toUpperCase()}` ||
      loose === unit.sisi.toUpperCase()
    ) {
      return unit;
    }
  }
  return null;
}
