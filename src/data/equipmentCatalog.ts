import type { HseRecord, ModuleId } from '../types/hse';

export interface EquipmentAsset {
  qrCode: string;
  assetName: string;
  category: string;
  location: string;
  moduleId: ModuleId;
  subCategory: string;
  specs: string;
  lastStatus: 'Laik Operasi' | 'Perlu Isi Ulang / Servis' | 'Menunggu Kalibrasi';
  nextInspectionDate: string;
}

export interface QrResolutionResult {
  matched: boolean;
  normalizedCode: string;
  asset: EquipmentAsset | null;
  maintenanceHistory: HseRecord[];
}

export const EQUIPMENT_CATALOG: EquipmentAsset[] = [
  {
    qrCode: 'MHKN-APAR-L1-014',
    assetName: 'APAR Dry Chemical Powder 3 kg — Koridor IGD',
    category: 'Proteksi Kebakaran (APAR)',
    location: 'IGD Lantai 1',
    moduleId: 'k3_proteksi_kebakaran',
    subCategory: 'Inspeksi APAR Bulanan',
    specs: 'Serbuk Kimia Kering 3 kg · Isi Ulang 27/02/2026 · Kedaluwarsa 27-Feb-28',
    lastStatus: 'Laik Operasi',
    nextInspectionDate: '2026-12-20',
  },
  {
    qrCode: 'MHKN-HYD-B1-003',
    assetName: 'Pompa Hidran Elektrik, Diesel & Jockey — Basement',
    category: 'Proteksi Kebakaran (Hidran)',
    location: 'Ruang Utility, Genset & Panel Basement B2',
    moduleId: 'k3_proteksi_kebakaran',
    subCategory: 'Hidran, Sprinkler & Pompa Kebakaran',
    specs: 'Kepala Statis 7,2 Bar · Mingguan Running Tes Auto Mode',
    lastStatus: 'Laik Operasi',
    nextInspectionDate: '2026-12-01',
  },
  {
    qrCode: 'MHKN-MCFA-01',
    assetName: 'Main Control Fire Alarm (MCFA) Addressable 12 Loop',
    category: 'Proteksi Kebakaran (MCFA)',
    location: 'Lobi Utama & Registrasi Lantai 1',
    moduleId: 'k3_proteksi_kebakaran',
    subCategory: 'Alarm Kebakaran (MCFA) & Smoke Detector',
    specs: 'Addressable 12 Loop · Cadangan Battery 24V DC · 0 Fault',
    lastStatus: 'Laik Operasi',
    nextInspectionDate: '2026-12-23',
  },
  {
    qrCode: 'MHKN-SPK-LAB-02',
    assetName: 'Kit Penanganan Tumpahan B3 & Infeksius — Laboratorium Patologi',
    category: 'Lingkungan (Kit Penanganan Tumpahan)',
    location: 'Laboratorium Patologi & Bank Darah Lantai 2',
    moduleId: 'ling_inventaris',
    subCategory: 'Kit Penanganan Tumpahan',
    specs: 'Absorbent Pad, APD Lengkap, Kantong B3 & MSDS Aktif',
    lastStatus: 'Laik Operasi',
    nextInspectionDate: '2026-12-21',
  },
  {
    qrCode: 'MHKN-P3K-B2-018',
    assetName: 'Kotak P3K Tipe B — Area Utility Basement B2',
    category: 'Keselamatan Kerja (P3K)',
    location: 'Ruang Utility, Genset & Panel Basement B2',
    moduleId: 'k3_keselamatan_kerja',
    subCategory: 'Inspeksi Kotak P3K',
    specs: 'Standar Permenaker 15/2008 · Segel Inspeksi Utuh',
    lastStatus: 'Laik Operasi',
    nextInspectionDate: '2026-12-20',
  },
  {
    qrCode: 'MHKN-IPAL-OUT-01',
    assetName: 'Flowmeter & Sensor pH Outlet IPAL MHKN',
    category: 'Lingkungan (IPAL)',
    location: 'IPAL & TPS Limbah B3 Area Belakang',
    moduleId: 'ling_air_limbah',
    subCategory: 'Rekap Debit Air Limbah',
    specs: 'Kapasitas Izin 180 m³/hari · Rentang Baku Mutu pH 6,0–9,0',
    lastStatus: 'Laik Operasi',
    nextInspectionDate: '2026-12-03',
  },
];

export function extractCodeFromQrPayload(rawPayload: string): string {
  const trimmed = rawPayload.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate = parsed.qrCode ?? parsed.code ?? parsed.assetCode ?? parsed.id;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim().toUpperCase();
      }
    } catch {
      // Fall through to URL/plain parsing
    }
  }

  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const url = new URL(trimmed);
      const fromQuery =
        url.searchParams.get('code') ||
        url.searchParams.get('qrCode') ||
        url.searchParams.get('asset') ||
        url.searchParams.get('id');
      if (fromQuery?.trim()) {
        return fromQuery.trim().toUpperCase();
      }
      const segments = url.pathname.split('/').filter(Boolean);
      const last = segments[segments.length - 1];
      if (last) {
        return decodeURIComponent(last).trim().toUpperCase();
      }
    }
  } catch {
    // Fall through to plain code
  }

  return trimmed.toUpperCase();
}

export function resolveEquipmentFromQr(rawPayload: string, records: HseRecord[]): QrResolutionResult {
  const normalizedCode = extractCodeFromQrPayload(rawPayload);
  if (!normalizedCode) {
    return {
      matched: false,
      normalizedCode: '',
      asset: null,
      maintenanceHistory: [],
    };
  }

  const asset =
    EQUIPMENT_CATALOG.find((item) => item.qrCode.toUpperCase() === normalizedCode) ?? null;

  const maintenanceHistory = records
    .filter((rec) => {
      const haystack = `${rec.code} ${rec.title} ${rec.reportTitle ?? ''} ${rec.notes ?? ''}`.toUpperCase();
      if (haystack.includes(normalizedCode)) return true;
      if (asset && rec.moduleId === asset.moduleId && rec.subCategory === asset.subCategory) {
        return rec.location.toLowerCase() === asset.location.toLowerCase();
      }
      return false;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    matched: Boolean(asset || maintenanceHistory.length > 0),
    normalizedCode,
    asset,
    maintenanceHistory,
  };
}
