import { useEffect, useRef, useState } from 'react';
import { ChevronDown, FileSpreadsheet, FileText, FileType2, Loader2 } from 'lucide-react';
import { EXPORT_FORMAT_LABELS, type ExportFormat } from '../utils/exportAllData';

/**
 * Tombol "Export Semua Data" bersama: pengguna memilih format unduhan
 * (Excel, PDF, atau Word) untuk seluruh dataset sebuah bagian/subbagian
 * (menghormati filter tahun terpilih). Handler ekspor wajib memakai
 * dynamic import (lihat exportAllData.ts).
 */
interface ExportAllButtonProps {
  onExport: (format: ExportFormat) => Promise<void>;
  label?: string;
  title?: string;
  disabled?: boolean;
  className?: string;
}

const FORMAT_OPTIONS: { format: ExportFormat; hint: string }[] = [
  { format: 'xlsx', hint: 'Workbook .xlsx multi-sheet' },
  { format: 'pdf', hint: 'Dokumen .pdf siap cetak' },
  { format: 'docx', hint: 'Dokumen .docx dapat disunting' },
];

const FORMAT_ICONS: Record<ExportFormat, typeof FileSpreadsheet> = {
  xlsx: FileSpreadsheet,
  pdf: FileText,
  docx: FileType2,
};

export function ExportAllButton({
  onExport,
  label = 'Export Semua Data',
  title,
  disabled,
  className,
}: ExportAllButtonProps) {
  const [busyFormat, setBusyFormat] = useState<ExportFormat | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleSelect = async (format: ExportFormat) => {
    if (busyFormat || disabled) return;
    setOpen(false);
    setBusyFormat(format);
    setFailed(false);
    try {
      await onExport(format);
    } catch {
      setFailed(true);
      window.setTimeout(() => setFailed(false), 4000);
    } finally {
      setBusyFormat(null);
    }
  };

  const busy = busyFormat !== null;

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={busy || disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        title={title ?? 'Unduh seluruh data bagian ini sebagai Excel, PDF, atau Word'}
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
        <span>
          {busy
            ? `Menyiapkan ${EXPORT_FORMAT_LABELS[busyFormat]}…`
            : failed
              ? 'Gagal — coba lagi'
              : label}
        </span>
        {!busy && <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {open && !busy && (
        <div
          role="menu"
          aria-label="Pilih format export"
          className="absolute left-0 sm:left-auto sm:right-0 top-full z-50 mt-1.5 w-52 sm:w-60 max-w-[calc(100vw-3rem)] overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg"
        >
          <p className="px-3.5 pt-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Pilih format
          </p>
          {FORMAT_OPTIONS.map(({ format, hint }) => {
            const Icon = FORMAT_ICONS[format];
            return (
              <button
                key={format}
                type="button"
                role="menuitem"
                onClick={() => void handleSelect(format)}
                className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
              >
                <Icon className="w-[18px] h-[18px] shrink-0 text-emerald-700 dark:text-emerald-300" />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {EXPORT_FORMAT_LABELS[format]}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    {hint}
                  </span>
                </span>
              </button>
            );
          })}
          <div className="pb-1.5" />
        </div>
      )}
    </div>
  );
}
