import { History, Trash2 } from 'lucide-react';
import { formatDraftTimeId } from '../utils/formDraft';

interface DraftResumeBannerProps {
  /** Judul banner, mis. "Draf Audit Tenant Belum Selesai". */
  title: string;
  /** Waktu draf tersimpan (ISO). */
  savedAt: string;
  /** Keterangan isi draf, mis. nama tenant dan jumlah temuan. */
  detail?: string;
  /** True bila draf tersimpan tanpa foto (penyimpanan penuh saat itu). */
  photosDropped?: boolean;
  onResume: () => void;
  onDiscard: () => void;
}

/**
 * Banner bersama "Draf Belum Selesai": muncul saat formulir dibuka lagi
 * dan masih ada draf isian sebelumnya di perangkat ini. Penghapusan draf
 * tetap melalui pop-up konfirmasi di komponen pemakai.
 */
export function DraftResumeBanner({
  title,
  savedAt,
  detail,
  photosDropped = false,
  onResume,
  onDiscard,
}: DraftResumeBannerProps) {
  return (
    <div
      className="rounded-xl border border-sky-300 bg-sky-50 dark:border-sky-800 dark:bg-sky-950/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3"
      role="status"
    >
      <div className="flex items-start gap-2.5 flex-1 min-w-0">
        <History className="w-5 h-5 shrink-0 text-[#0054A6] dark:text-sky-400 mt-0.5" />
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900 dark:text-white">{title}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Tersimpan otomatis {formatDraftTimeId(savedAt)} di perangkat ini.
            {detail ? ` ${detail}` : ''} Lanjutkan untuk meneruskan isian persis dari posisi
            terakhir.
            {photosDropped
              ? ' Catatan: draf ini tersimpan tanpa foto karena penyimpanan browser saat itu penuh.'
              : ''}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onResume}
          className="h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#00457F] text-white text-xs font-semibold cursor-pointer"
        >
          Lanjutkan Draf
        </button>
        <button
          type="button"
          onClick={onDiscard}
          className="h-9 px-3 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Hapus Draf
        </button>
      </div>
    </div>
  );
}

interface DraftSavedMarkerProps {
  savedAt: string | null;
  warning?: string;
}

/** Penanda kecil "Draf tersimpan otomatis · jam" pada formulir. */
export function DraftSavedMarker({ savedAt, warning }: DraftSavedMarkerProps) {
  if (!savedAt && !warning) return null;
  return (
    <div className="space-y-1">
      {savedAt && (
        <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
          Draf tersimpan otomatis · {formatDraftTimeId(savedAt)} (di perangkat ini)
        </p>
      )}
      {warning && (
        <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">{warning}</p>
      )}
    </div>
  );
}
