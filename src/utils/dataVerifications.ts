import { apiFetch } from './toastBus';
import { getLocalStoreSnapshot } from './localHseApi';
import type { DataVerificationEntry, ExportSheet } from '../types/hse';

/**
 * Verifikasi Unit Head HSE generik untuk semua data portal.
 *
 * Satu stempel verifikasi disimpan per pasangan (jenis data, id data) di
 * `dataVerifications` pada store lokal, mengikuti pola verifikasi periode
 * checklist (checklistVerifications). Data lama tanpa stempel tampil normal;
 * data yang sudah terverifikasi menampilkan nama verifikator, tanggal, dan
 * catatan opsional.
 */
export type DataVerificationKind =
  | 'incident'
  | 'record'
  | 'b3-logbook'
  | 'domestic-waste'
  | 'apar-unit'
  | 'hydrant-unit'
  | 'kotak-p3k-unit'
  | 'kotak-k3-unit'
  | 'eye-wash-unit'
  | 'sumato-unit'
  | 'apd-inventory'
  | 'tenant';

export const DATA_VERIFICATION_LABELS: Record<DataVerificationKind, string> = {
  incident: 'Pelaporan Insiden',
  record: 'Data Modul HSE & Lingkungan',
  'b3-logbook': 'Logbook Limbah B3',
  'domestic-waste': 'Sampah Domestik',
  'apar-unit': 'Unit APAR',
  'hydrant-unit': 'Unit Hydrant',
  'kotak-p3k-unit': 'Unit Kotak P3K',
  'kotak-k3-unit': 'Unit Kotak K3',
  'eye-wash-unit': 'Unit Eye Wash',
  'sumato-unit': 'Unit APAR Sumato',
  'apd-inventory': 'Inventaris APD / Kotak Emergency',
  tenant: 'Data Tenant',
};

export function dataVerificationKey(kind: string, dataId: string): string {
  return `${kind}:${dataId}`;
}

export function readDataVerificationsMap(): Record<string, DataVerificationEntry> {
  try {
    const snapshot = getLocalStoreSnapshot();
    return snapshot.dataVerifications ?? {};
  } catch {
    return {};
  }
}

export function getDataVerification(
  kind: DataVerificationKind | string,
  dataId: string
): DataVerificationEntry | null {
  if (!dataId) return null;
  const map = readDataVerificationsMap();
  return map[dataVerificationKey(kind, dataId)] ?? null;
}

export async function recordDataVerification(input: {
  dataKind: DataVerificationKind | string;
  dataId: string;
  note?: string;
}): Promise<DataVerificationEntry> {
  const res = await apiFetch('/api/data-verifications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Gagal menyimpan verifikasi Unit Head HSE.');
  }
  return data.verification as DataVerificationEntry;
}

export async function revokeDataVerification(input: {
  dataKind: DataVerificationKind | string;
  dataId: string;
}): Promise<void> {
  const res = await apiFetch('/api/data-verifications', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Gagal membatalkan verifikasi Unit Head HSE.');
  }
}

/** Kolom verifikasi Unit Head HSE untuk baris ekspor berbentuk objek. */
export function verificationExportFields(
  kind: DataVerificationKind | string,
  dataId: string
): {
  verifikasiUnitHeadHse: string;
  diverifikasiUnitHeadOleh: string;
  tanggalVerifikasiUnitHead: string;
  catatanUnitHeadHse: string;
} {
  const entry = getDataVerification(kind, dataId);
  if (!entry) {
    return {
      verifikasiUnitHeadHse: 'Belum Terverifikasi',
      diverifikasiUnitHeadOleh: '',
      tanggalVerifikasiUnitHead: '',
      catatanUnitHeadHse: '',
    };
  }
  return {
    verifikasiUnitHeadHse: 'Terverifikasi',
    diverifikasiUnitHeadOleh: entry.verifiedBy,
    tanggalVerifikasiUnitHead: entry.verifiedAt,
    catatanUnitHeadHse: entry.note ?? '',
  };
}

/**
 * Sheet ekspor berisi daftar data terverifikasi Unit Head HSE untuk satu
 * jenis data. Mengembalikan null bila belum ada data terverifikasi agar
 * ekspor lama tidak berubah.
 */
export function buildDataVerificationSheet(
  kind: DataVerificationKind,
  labelById?: (dataId: string) => string
): ExportSheet | null {
  const map = readDataVerificationsMap();
  const prefix = `${kind}:`;
  const rows: string[][] = [];
  for (const [key, entry] of Object.entries(map)) {
    if (!key.startsWith(prefix)) continue;
    rows.push([
      labelById ? labelById(entry.dataId) : entry.dataId,
      entry.verifiedBy,
      new Date(entry.verifiedAt).toLocaleString('id-ID'),
      entry.note ?? '',
      entry.dataId,
    ]);
  }
  if (rows.length === 0) return null;
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  const label = DATA_VERIFICATION_LABELS[kind];
  return {
    name: `Verifikasi UH ${label}`.slice(0, 31),
    title: `Verifikasi Unit Head HSE — ${label}`,
    headers: ['Data', 'Diverifikasi Oleh', 'Waktu Verifikasi', 'Catatan Unit Head HSE', 'ID Data'],
    rows,
    note: 'Stempel verifikasi Unit Head HSE per data (nama verifikator, waktu, dan catatan).',
  };
}
