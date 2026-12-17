import { useState } from 'react';
import { FileSpreadsheet, Loader2 } from 'lucide-react';

/**
 * Tombol "Export Semua Data" bersama: mengunduh workbook Excel seluruh
 * dataset sebuah bagian/subbagian (menghormati filter tahun terpilih).
 * Handler ekspor wajib memakai dynamic import (lihat exportAllData.ts).
 */
interface ExportAllButtonProps {
  onExport: () => Promise<void>;
  label?: string;
  title?: string;
  disabled?: boolean;
  className?: string;
}

export function ExportAllButton({
  onExport,
  label = 'Export Semua Data',
  title,
  disabled,
  className,
}: ExportAllButtonProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleClick = async () => {
    if (busy || disabled) return;
    setBusy(true);
    setFailed(false);
    try {
      await onExport();
    } catch {
      setFailed(true);
      window.setTimeout(() => setFailed(false), 4000);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={busy || disabled}
      title={title ?? 'Unduh seluruh data bagian ini sebagai Excel (.xlsx)'}
      className={
        className ??
        'min-h-[40px] px-3.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-wait'
      }
    >
      {busy ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <FileSpreadsheet className="w-4 h-4" />
      )}
      <span>{busy ? 'Menyiapkan Excel…' : failed ? 'Gagal — coba lagi' : label}</span>
    </button>
  );
}
