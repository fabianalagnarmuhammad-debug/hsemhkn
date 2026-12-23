/**
 * Penandatanganan ceklis lewat Antrean Verifikator (umum untuk
 * semua checklist): periode ceklis yang selesai terisi otomatis
 * masuk antrean ditujukan ke Unit Head, sesudah Unit Head
 * menandatangani di antrean lanjut masuk antrean ditujukan ke
 * Kadept, sesudah Kadept tuntas. Panel penandatanganan terpisah
 * di halaman ceklis dihapus atas permintaan pengguna
 * (2026-12-23); status tahap terbaca di Antrean Verifikator,
 * baris status kecil di halaman ceklis, dan export.
 *
 * Id entri antrean deterministik per form+periode+tahap sehingga
 * sinkronisasi berulang tidak membuat entri dobel.
 */

import {
  CHECKLIST_FORM_LABELS,
  CHECKLIST_MONTH_KEYS,
  checklistSignStage,
  getChecklistPeriodProgress,
  getChecklistVerification,
  recordChecklistVerification,
  type ChecklistFormId,
} from './checklistVerifications';
import {
  enqueueExport,
  loadExportQueue,
  loadExportRecipients,
  type ExportQueueEntry,
  type ExportRecipient,
  type ExportSignature,
} from './exportSignature';

export const CHECKLIST_QUEUE_FORM_IDS: ChecklistFormId[] = [
  'apar',
  'hydrant',
  'kotak-p3k',
  'kotak-k3',
  'emergency-call-lift',
  'tangga-darurat',
];

export type ChecklistQueueStage = 'unitHead' | 'kadept';

function recipientFor(stage: ChecklistQueueStage): ExportRecipient {
  const recipients = loadExportRecipients();
  const wantedName = stage === 'kadept' ? 'Suwari' : 'Dedi Handoko';
  const wantedTitle = stage === 'kadept' ? 'Kadept' : 'Unit Head HSE';
  return (
    recipients.find((r) => r.name === wantedName) ??
    recipients.find((r) => r.title.includes(wantedTitle)) ?? {
      id: stage === 'kadept' ? 'suwari' : 'dedi-handoko',
      name: wantedName,
      title: stage === 'kadept' ? 'Kadept FMS-GA' : 'Unit Head HSE',
    }
  );
}

export function checklistQueueEntryId(
  formId: ChecklistFormId,
  year: number,
  monthIndex: number,
  stage: ChecklistQueueStage
): string {
  return `ceklis-${formId}-${year}-${monthIndex + 1}-${stage}`;
}

/**
 * Pastikan periode ceklis yang selesai punya entri antrean untuk
 * tahap berikutnya. Mengembalikan entri yang dibuat/ditemukan,
 * atau null bila periode belum selesai / sudah tuntas.
 */
export function ensureChecklistQueueEntry(
  formId: ChecklistFormId,
  year: number,
  monthIndex: number
): ExportQueueEntry | null {
  const progress = getChecklistPeriodProgress(formId, year, monthIndex);
  const verification = getChecklistVerification(formId, year, monthIndex);
  const stage = checklistSignStage(verification, progress.complete);
  if (stage === 'belum-selesai' || stage === 'tuntas') return null;
  const queueStage: ChecklistQueueStage =
    stage === 'menunggu-kadept' ? 'kadept' : 'unitHead';
  const id = checklistQueueEntryId(formId, year, monthIndex, queueStage);
  const existing = loadExportQueue().find((e) => e.id === id);
  if (existing) return existing;
  const recipient = recipientFor(queueStage);
  const periodLabel = `${CHECKLIST_MONTH_KEYS[monthIndex]} ${year}`;
  return enqueueExport({
    id,
    title: `${CHECKLIST_FORM_LABELS[formId]} Periode ${periodLabel} — Tanda Tangan ${
      queueStage === 'kadept' ? 'Kadept' : 'Unit Head'
    }`,
    formatLabel: 'Ceklis',
    exportedAt: new Date().toISOString(),
    exporter: { name: 'Unit HSE', signedAt: new Date().toISOString() },
    recipientId: recipient.id,
    recipientName: recipient.name,
    recipientTitle: recipient.title,
    recipientEmail: recipient.email,
    payload: { kind: 'checklist', formId, year, monthIndex, stage: queueStage },
  });
}

/**
 * Sinkronkan semua checklist: periode selesai tahun berjalan dan
 * tahun sebelumnya masuk antrean tahap berikutnya. Dipanggil saat
 * halaman ceklis dibuka dan saat Antrean Verifikator dibuka.
 */
export function syncChecklistQueue(
  only?: { formId: ChecklistFormId; year: number; monthIndex: number }
): void {
  try {
    if (only) {
      ensureChecklistQueueEntry(only.formId, only.year, only.monthIndex);
      return;
    }
    const now = new Date();
    for (const formId of CHECKLIST_QUEUE_FORM_IDS) {
      for (const year of [now.getFullYear() - 1, now.getFullYear()]) {
        for (let monthIndex = 0; monthIndex < 12; monthIndex += 1) {
          ensureChecklistQueueEntry(formId, year, monthIndex);
        }
      }
    }
  } catch {
    // Sinkronisasi gagal tidak boleh mengganggu halaman; dicoba
    // lagi pada pembukaan berikutnya.
  }
}

/**
 * Catat tanda tangan antrean untuk entri ceklis ke verifikasi
 * periode (tampil di export), lalu masukkan tahap berikutnya.
 */
export async function recordChecklistQueueSignature(
  entry: ExportQueueEntry,
  signature: ExportSignature
): Promise<void> {
  if (entry.payload.kind !== 'checklist') return;
  const { formId, year, monthIndex, stage } = entry.payload;
  await recordChecklistVerification({
    formId: formId as ChecklistFormId,
    year,
    monthIndex,
    signStage: stage,
    signerName: signature.name,
    signatureDataUrl: signature.signatureDataUrl,
  });
  ensureChecklistQueueEntry(formId as ChecklistFormId, year, monthIndex);
}
