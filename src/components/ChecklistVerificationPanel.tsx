import { useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import type { SessionUser } from '../types/hse';
import {
  CHECKLIST_MONTH_KEYS,
  checklistSignStage,
  getChecklistPeriodProgress,
  getChecklistVerification,
  type ChecklistFormId,
} from '../utils/checklistVerifications';
import { syncChecklistQueue } from '../utils/checklistQueue';
import { EXPORT_QUEUE_CHANGED_EVENT } from '../utils/exportSignature';

interface ChecklistVerificationPanelProps {
  formId: ChecklistFormId;
  year: number;
  monthIndex: number;
  user: SessionUser;
  onVerified?: () => void;
}

/**
 * Panel penandatanganan ceklis terpisah dihapus atas permintaan
 * pengguna (2026-12-23): alur tanda tangan ceklis masuk Antrean
 * Verifikator agar umum untuk semua checklist. Komponen ini kini
 * hanya menyinkronkan periode selesai ke antrean dan menampilkan
 * satu baris status tahap; tanda tangan dilakukan di antrean.
 */
export function ChecklistVerificationPanel({
  formId,
  year,
  monthIndex,
}: ChecklistVerificationPanelProps) {
  const [, setTick] = useState(0);

  useEffect(() => {
    syncChecklistQueue({ formId, year, monthIndex });
    setTick((t) => t + 1);
    const refresh = () => setTick((t) => t + 1);
    window.addEventListener(EXPORT_QUEUE_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(EXPORT_QUEUE_CHANGED_EVENT, refresh);
  }, [formId, year, monthIndex]);

  const progress = getChecklistPeriodProgress(formId, year, monthIndex);
  const verification = getChecklistVerification(formId, year, monthIndex);
  const stage = checklistSignStage(verification, progress.complete);
  if (stage === 'belum-selesai') return null;

  const monthLabel = `${CHECKLIST_MONTH_KEYS[monthIndex]} ${year}`;
  const statusText =
    stage === 'menunggu-unit-head'
      ? 'menunggu tanda tangan Unit Head di Antrean Verifikator'
      : stage === 'menunggu-kadept'
        ? 'Unit Head sudah tanda tangan, menunggu Kadept di Antrean Verifikator'
        : 'penandatanganan tuntas (Unit Head dan Kadept sudah tanda tangan)';

  return (
    <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
      <ClipboardCheck className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-300 shrink-0" />
      <span>
        Status penandatanganan ceklis periode {monthLabel}: {statusText}.
      </span>
      {verification?.unitHead?.signatureDataUrl && (
        <img
          src={verification.unitHead.signatureDataUrl}
          alt="Tanda tangan Unit Head"
          className="h-7 w-auto bg-white rounded border border-slate-200 px-1"
        />
      )}
      {verification?.kadept?.signatureDataUrl && (
        <img
          src={verification.kadept.signatureDataUrl}
          alt="Tanda tangan Kadept"
          className="h-7 w-auto bg-white rounded border border-slate-200 px-1"
        />
      )}
    </p>
  );
}
