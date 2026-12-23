import { apiFetch } from './toastBus';
import { getLocalStoreSnapshot } from './localHseApi';
import {
  monthlyCorrectionKey,
  type MonthlyCorrectionFormId,
} from './monthlyCorrections';
import { isMonthlyEntryFilled } from './monthlyChecklistLock';
import type { ChecklistVerificationEntry, ExportSheet } from '../types/hse';

export type ChecklistFormId = MonthlyCorrectionFormId | 'tangga-darurat';

export const CHECKLIST_MONTH_KEYS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
] as const;

export function checklistVerificationKey(
  formId: ChecklistFormId,
  year: number,
  monthIndex: number
): string {
  return monthlyCorrectionKey(formId as MonthlyCorrectionFormId, year, monthIndex);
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
    case 'emergency-call-lift':
    case 'tangga-darurat':
      return [];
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
  if (formId === 'emergency-call-lift') {
    const periode = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const snapshot = getLocalStoreSnapshot();
    const filledUnits = new Set(
      (snapshot.records ?? [])
        .filter((r) => r.emergencyCallLiftData?.periode === periode)
        .map((r) => r.emergencyCallLiftData?.unitId)
    );
    const total = 4;
    return {
      totalUnits: total,
      filledUnits: filledUnits.size,
      complete: filledUnits.size >= total,
    };
  }
  if (formId === 'tangga-darurat') {
    const periode = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const snapshot = getLocalStoreSnapshot();
    const filledUnits = new Set(
      (snapshot.records ?? [])
        .filter((r) => r.tanggaDaruratData?.tanggalInspeksi?.startsWith(periode))
        .map((r) => r.tanggaDaruratData?.unitId)
    );
    return { totalUnits: 2, filledUnits: filledUnits.size, complete: filledUnits.size >= 2 };
  }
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

export type ChecklistSignStage = 'menunggu-unit-head' | 'menunggu-kadept' | 'tuntas';

export function checklistSignStage(
  entry: ChecklistVerificationEntry | null,
  complete: boolean
): ChecklistSignStage | 'belum-selesai' {
  if (!complete && !entry) return 'belum-selesai';
  if (entry?.kadept) return 'tuntas';
  if (entry?.unitHead || entry?.verifiedBy) return 'menunggu-kadept';
  return 'menunggu-unit-head';
}

export async function recordChecklistVerification(input: {
  formId: ChecklistFormId;
  year: number;
  monthIndex: number;
  note?: string;
  photoDataUrl?: string;
  photoName?: string;
  signStage?: 'unitHead' | 'kadept';
  signerName?: string;
  signatureDataUrl?: string;
}): Promise<ChecklistVerificationEntry> {
  const res = await apiFetch('/api/checklist-verifications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Gagal menyimpan verifikasi checklist.');
  }
  return data.verification as ChecklistVerificationEntry;
}

export const CHECKLIST_FORM_LABELS: Record<ChecklistFormId, string> = {
  apar: 'Inspeksi Bulanan APAR',
  hydrant: 'Checklist Bulanan Hydrant',
  'kotak-p3k': 'Checklist Kotak P3K',
  'kotak-k3': 'Kartu Kotak K3',
  'emergency-call-lift': 'Ceklist Emergency Call Lift',
  'tangga-darurat': 'Pemantauan Tangga Darurat',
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
      entry.unitHead
        ? `${entry.unitHead.name} (${entry.unitHead.title}) — ${new Date(entry.unitHead.signedAt).toLocaleString('id-ID')}${entry.unitHead.signatureDataUrl ? ' — tanda tangan digital terlampir' : ''}`
        : entry.verifiedBy
          ? `${entry.verifiedBy} (Unit Head HSE)`
          : 'Menunggu tanda tangan Unit Head',
      entry.kadept
        ? `${entry.kadept.name} (${entry.kadept.title}) — ${new Date(entry.kadept.signedAt).toLocaleString('id-ID')}${entry.kadept.signatureDataUrl ? ' — tanda tangan digital terlampir' : ''}`
        : 'Menunggu tanda tangan Kadept',
      entry.kadept ? 'Tuntas' : entry.unitHead || entry.verifiedBy ? 'Menunggu Kadept' : 'Menunggu Unit Head',
    ]);
  }
  // Periode selesai yang masih menunggu di Antrean Verifikator ikut
  // terbaca statusnya di export walau belum ada tanda tangan.
  try {
    const queue = JSON.parse(
      window.localStorage.getItem('mhkn_hse_export_verification_queue_v1') ?? '[]'
    ) as Array<{ status?: string; payload?: { kind?: string; formId?: string; year?: number; monthIndex?: number; stage?: string } }>;
    for (const entry of queue) {
      const payload = entry.payload;
      if (payload?.kind !== 'checklist' || payload.formId !== formId) continue;
      const period = `${payload.year}-${(payload.monthIndex ?? 0) + 1}`;
      if (rows.some((r) => r[0] === period)) continue;
      rows.push([
        period, '', '', '', '',
        payload.stage === 'kadept' ? 'Sudah tanda tangan Unit Head' : 'Menunggu tanda tangan Unit Head',
        payload.stage === 'kadept' ? 'Menunggu tanda tangan Kadept' : 'Menunggu tanda tangan Kadept',
        entry.status === 'ditolak'
          ? 'Ditolak di Antrean Verifikator'
          : payload.stage === 'kadept'
            ? 'Menunggu Kadept'
            : 'Menunggu Unit Head',
      ]);
    }
  } catch { /* antrean tidak terbaca: sheet dari verifikasi saja */ }
  if (rows.length === 0) return null;
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  return {
    name: `Verifikasi ${CHECKLIST_FORM_LABELS[formId]}`.slice(0, 31),
    title: `Verifikasi Periode Checklist — ${CHECKLIST_FORM_LABELS[formId]}`,
    headers: ['Periode', 'Diverifikasi Oleh', 'Waktu Verifikasi', 'Catatan HSE', 'Foto Verifikasi', 'Tanda Tangan Unit Head', 'Tanda Tangan Kadept', 'Status Penandatanganan'],
    rows,
  };
}
