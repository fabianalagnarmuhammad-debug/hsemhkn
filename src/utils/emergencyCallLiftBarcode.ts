import {
  EMERGENCY_CALL_LIFT_UNITS,
  type EmergencyCallLiftUnit,
} from '../data/emergencyCallLiftConfig';

/**
 * Nilai barcode/QR kanonis tiap unit Emergency Call Lift MHKN.
 * Memindainya membuka ceklis bulanan unit tersebut
 * (deep link ?emergencycalllift=<kode>).
 */
export function getEmergencyCallLiftBarcodeValue(
  unit: EmergencyCallLiftUnit
): string {
  return unit.barcodeValue;
}

export function extractEmergencyCallLiftCodeFromScan(rawPayload: string): string {
  const trimmed = rawPayload.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate =
        parsed.emergencycalllift ?? parsed.emergencyCallLift ?? parsed.code ?? parsed.id;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim().toUpperCase();
      }
    } catch {
      // lanjut ke pola berikutnya
    }
  }
  if (/emergencycalllift=/i.test(trimmed)) {
    try {
      const url = new URL(trimmed, 'https://mhkn.local');
      const param = url.searchParams.get('emergencycalllift') || url.searchParams.get('code');
      if (param && param.trim()) return param.trim().toUpperCase();
    } catch {
      // lanjut ke pola berikutnya
    }
  }
  return trimmed.toUpperCase();
}

export function resolveEmergencyCallLiftFromBarcode(
  rawPayload: string,
  units: EmergencyCallLiftUnit[] = EMERGENCY_CALL_LIFT_UNITS
): EmergencyCallLiftUnit | null {
  const extracted = extractEmergencyCallLiftCodeFromScan(rawPayload);
  if (!extracted) return null;
  const loose = extracted.replace(/[^A-Z0-9]/g, '');
  for (const unit of units) {
    if (
      extracted === unit.barcodeValue ||
      extracted === unit.id.toUpperCase() ||
      loose === unit.barcodeValue.replace(/[^A-Z0-9]/g, '')
    ) {
      return unit;
    }
  }
  return null;
}
