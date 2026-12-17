import { useState } from 'react';
import { History, ShieldAlert } from 'lucide-react';
import type {
  MonthlyCorrectionEntry,
  MonthlyCorrectionFormId,
} from '../types/hse';
import type { MonthlyPeriodLockState } from '../utils/monthlyChecklistLock';
import {
  MONTHLY_CORRECTION_MARKER_LABEL,
  formatMonthlyCorrectionDateTime,
  formatMonthlyPeriodLabel,
} from '../utils/monthlyCorrections';

/**
 * Panel jalur koreksi Admin HSE untuk ceklis bulanan terkunci.
 *
 * Ditampilkan pada periode terkunci (bukan tanggal 1): tombol
 * "Koreksi Admin HSE" membuka formulir alasan tertulis wajib; setelah
 * dikonfirmasi form periode itu terbuka dalam mode koreksi (state lokal
 * per periode di komponen induk) dan setiap penyimpanan mencatat jejak.
 * Periode masa depan tidak menampilkan tombol koreksi. Riwayat koreksi
 * periode terkait selalu ditampilkan bila ada.
 */
export interface MonthlyCorrectionPanelProps {
  formId: MonthlyCorrectionFormId;
  year: number;
  monthIndex: number;
  lock: MonthlyPeriodLockState;
  /** Periode sudah terisi (sesuai isMonthlyEntryFilled). */
  filled: boolean;
  entries: MonthlyCorrectionEntry[];
  correctionActive: boolean;
  activeReason?: string;
  onStartCorrection: (reason: string) => void;
  onCancelCorrection: () => void;
}

export function MonthlyCorrectionPanel({
  formId,
  year,
  monthIndex,
  lock,
  filled,
  entries,
  correctionActive,
  activeReason,
  onStartCorrection,
  onCancelCorrection,
}: MonthlyCorrectionPanelProps) {
  const [reasonFormOpen, setReasonFormOpen] = useState(false);
  const [reasonText, setReasonText] = useState('');

  const periodLabel = formatMonthlyPeriodLabel(year, monthIndex);
  const canCorrect = lock.locked && lock.reason !== 'future';
  const hasHistory = entries.length > 0;

  if (!canCorrect && !hasHistory) return null;

  const handleConfirm = () => {
    const reason = reasonText.trim();
    if (!reason) return;
    onStartCorrection(reason);
    setReasonText('');
    setReasonFormOpen(false);
  };

  return (
    <div className="space-y-2">
      {correctionActive ? (
        <div
          className="rounded-lg px-3.5 py-2.5 text-xs font-medium bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-2"
          role="status"
        >
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 space-y-1.5">
            <span className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold uppercase tracking-wide">
                Mode Koreksi Admin HSE
              </span>
              <span>
                Periode {periodLabel} dibuka untuk koreksi di luar tanggal 1.
              </span>
            </span>
            {activeReason && (
              <p className="font-normal">
                Alasan koreksi: <span className="font-semibold">“{activeReason}”</span>
              </p>
            )}
            <p className="font-normal">
              Setiap penyimpanan dalam mode ini tercatat sebagai jejak koreksi
              (alasan &amp; waktu) pada data lokal dan ikut pada ekspor.
              Mengakhiri mode tanpa menyimpan tidak mencatat jejak.
            </p>
            <button
              type="button"
              onClick={onCancelCorrection}
              className="px-2.5 py-1 rounded-md border border-amber-400 dark:border-amber-700 bg-white/70 dark:bg-amber-950/60 text-amber-900 dark:text-amber-100 text-[11px] font-semibold cursor-pointer hover:bg-white dark:hover:bg-amber-900/60"
            >
              Akhiri Mode Koreksi
            </button>
          </div>
        </div>
      ) : (
        canCorrect && (
          <div className="rounded-lg px-3.5 py-2.5 text-xs bg-white dark:bg-slate-900/60 border border-amber-200 dark:border-amber-900 text-slate-700 dark:text-slate-200">
            {!reasonFormOpen ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-normal">
                  Periode ini terkunci. Admin HSE dapat mengoreksinya dengan
                  alasan tertulis yang tercatat.
                </span>
                <button
                  type="button"
                  onClick={() => setReasonFormOpen(true)}
                  className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Koreksi Admin HSE
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <label
                  htmlFor={`monthly-correction-reason-${formId}-${year}-${monthIndex}`}
                  className="block font-semibold text-slate-800 dark:text-slate-100"
                >
                  Alasan koreksi (wajib)
                </label>
                <textarea
                  id={`monthly-correction-reason-${formId}-${year}-${monthIndex}`}
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder={`Contoh: Ceklis ${periodLabel} terlewat pada tanggal 1 karena petugas cuti; diisi susulan berdasarkan pemeriksaan lapangan.`}
                  className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
                <p className="font-normal text-slate-500 dark:text-slate-400">
                  Alasan ini tersimpan sebagai jejak koreksi bersama tanggal
                  &amp; waktu penyimpanan, dan tampil pada riwayat serta ekspor.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleConfirm}
                    disabled={!reasonText.trim()}
                    className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Buka Koreksi Periode {periodLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReasonFormOpen(false);
                      setReasonText('');
                    }}
                    className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      )}

      {hasHistory && (
        <div className="rounded-lg px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <History className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              Riwayat Koreksi Admin HSE — {periodLabel}
            </span>
            {filled && (
              <span className="px-2 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold uppercase tracking-wide">
                {MONTHLY_CORRECTION_MARKER_LABEL}
              </span>
            )}
          </div>
          <ul className="space-y-1.5">
            {entries.map((entry, idx) => (
              <li key={`${entry.correctedAt}-${idx}`} className="font-normal">
                <span className="font-semibold">
                  {formatMonthlyCorrectionDateTime(entry.correctedAt)}
                </span>
                {entry.correctedBy ? ` · oleh ${entry.correctedBy}` : ''} —{' '}
                {entry.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
