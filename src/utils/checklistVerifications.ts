import { apiFetch } from './toastBus';
import { getLocalStoreSnapshot } from './localHseApi';
import {
  getStoredSessionToken,
  monthlyCorrectionKey,
  type MonthlyCorrectionFormId,
} from './monthlyCorrections';
import { isMonthlyEntryFilled } from './monthlyChecklistLock';
import type { ChecklistVerificationEntry, ExportSheet } from '../types/hse';

export type ChecklistFormId = MonthlyCorrectionFormId;

export const CHECKLIST_MONTH_KEYS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
] as const;

export function checklistVerificationKey(
  formId: ChecklistFormId,
  year: number,
  monthIndex: number
): string {
  return monthlyCorrectionKey(formId, year, monthIndex);
}

export function readChecklistVerificationsMap(): Record<string, ChecklistVerificationEntry> {
  try {
    const snapshot = getLocalStoreSnapshot();
    return snapshot.checklistVerifications ?? {};
  } catch {
    return {};
  }
}

export function getChecklistVerification(
  formId: ChecklistFormId,
  year: number,
  monthIndex: number
): ChecklistVerificationEntry | null {
  const map = readChecklistVerificationsMap();
  return map[checklistVerificationKey(formId, year, monthIndex)] ?? null;
}

interface PeriodUnitLike {
  nomor?: string;
  year?: number;
  inspections?: Record<string, unknown>;
}

function unitsForForm(formId: ChecklistFormId): PeriodUnitLike[] {
  const snapshot = getLocalStoreSnapshot();
  switch (formId) {
    case 'apar':
      return snapshot.aparUnits ?? [];
    case 'hydrant':
      return snapshot.hydrantUnits ?? [];
    case 'kotak-p3k':
      return snapshot.kotakP3kUnits ?? [];
    case 'kotak-k3':
      return snapshot.kotakK3Units ?? [];
    default:
      return [];
  }
}

export interface ChecklistPeriodProgress {
  totalUnits: number;
  filledUnits: number;
  complete: boolean;
}

/**
 * Kemajuan satu periode checklist: unit dihitung per nomor unik; unit terisi
 * bila unit tahun tersebut (salinan per tahun) memiliki inspeksi bulan itu.
 */
export function getChecklistPeriodProgress(
  formId: ChecklistFormId,
  year: number,
  monthIndex: number
): ChecklistPeriodProgress {
  const units = unitsForForm(formId);
  const monthKey = CHECKLIST_MONTH_KEYS[monthIndex];
  const byNomor = new Map<string, PeriodUnitLike[]>();
  for (const unit of units) {
    const nomor = String(unit.nomor ?? '').trim();
    if (!nomor) continue;
    const list = byNomor.get(nomor) ?? [];
    list.push(unit);
    byNomor.set(nomor, list);
  }
  let filled = 0;
  for (const siblings of byNomor.values()) {
    const yearUnit = siblings.find((u) => (u.year ?? year) === year);
    if (yearUnit && isMonthlyEntryFilled(yearUnit.inspections?.[monthKey])) {
      filled += 1;
    }
  }
  const total = byNomor.size;
  return { totalUnits: total, filledUnits: filled, complete: total > 0 && filled >= total };
}

export async function recordChecklistVerification(input: {
  formId: ChecklistFormId;
  year: number;
  monthIndex: number;
  note?: string;
  photoDataUrl?: string;
  photoName?: string;
}): Promise<ChecklistVerificationEntry> {
  const token = getStoredSessionToken();
  const res = await apiFetch('/api/checklist-verifications', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Gagal menyimpan verifikasi checklist.');
  }
  return data.verification as ChecklistVerificationEntry;
}

const FORM_LABELS: Record<ChecklistFormId, string> = {
  apar: 'Inspeksi Bulanan APAR',
  hydrant: 'Checklist Bulanan Hydrant',
  'kotak-p3k': 'Checklist Kotak P3K',
  'kotak-k3': 'Kartu Kotak K3',
};

export function buildChecklistVerificationSheet(
  formId: ChecklistFormId
): ExportSheet | null {
  const map = readChecklistVerificationsMap();
  const prefix = `${formId}:`;
  const rows: string[][] = [];
  for (const [key, entry] of Object.entries(map)) {
    if (!key.startsWith(prefix)) continue;
    const period = key.slice(prefix.length);
    rows.push([
      period,
      entry.verifiedBy,
      new Date(entry.verifiedAt).toLocaleString('id-ID'),
      entry.note ?? '',
      entry.photoName ?? (entry.photoDataUrl ? 'Foto verifikasi terlampir di aplikasi' : ''),
    ]);
  }
  if (rows.length === 0) return null;
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  return {
    name: `Verifikasi ${FORM_LABELS[formId]}`.slice(0, 31),
    title: `Verifikasi Periode Checklist — ${FORM_LABELS[formId]}`,
    headers: ['Periode', 'Diverifikasi Oleh', 'Waktu Verifikasi', 'Catatan HSE', 'Foto Verifikasi'],
    rows,
  };
}
