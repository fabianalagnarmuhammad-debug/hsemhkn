import { AlertTriangle, Trash2, X } from 'lucide-react';

interface ConfirmDeleteModalProps {
  open: boolean;
  /** Nama/judul data yang akan dihapus, ditampilkan pada peringatan. */
  itemName: string;
  /** Keterangan tambahan (opsional), mis. kode atau kategori data. */
  itemDetail?: string;
  deleting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Pop-up peringatan bersama sebelum data dihapus permanen.
 * Dipakai semua bagian agar pola konfirmasi hapus konsisten:
 * menampilkan nama data, tombol Batal, dan tombol Hapus.
 */
export function ConfirmDeleteModal({
  open,
  itemName,
  itemDetail,
  deleting = false,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="alertdialog"
      aria-modal="true"
      aria-label="Konfirmasi hapus data"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 flex items-start gap-3">
          <span className="p-2.5 rounded-full bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Hapus data ini?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              Data <span className="font-semibold text-slate-900 dark:text-slate-100">“{itemName}”</span>
              {itemDetail ? <span> ({itemDetail})</span> : null} akan dihapus permanen dan tidak dapat
              dikembalikan.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Batal menghapus data"
            className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-white rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="min-h-[40px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="min-h-[40px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{deleting ? 'Menghapus...' : 'Ya, Hapus Data'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
