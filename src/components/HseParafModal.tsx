import { useEffect, useState } from 'react';
import { BadgeCheck, Loader2, PenTool, Trash2, X } from 'lucide-react';
import {
  buildHseParafPayload,
  DEFAULT_HSE_PARAF_TITLE,
  formatHseParafDateTime,
  hasHseParaf,
  hseParafSignerLabel,
  type HseParafPayload,
  type LogbookHseParafFields,
} from '../utils/hseLogbookParaf';
import { TpsInlineParafPad } from './TpsInlineParafPad';

/**
 * Lencana status paraf HSE pada baris logbook: chip Terparaf/Belum,
 * nama — jabatan penandatangan, tanggal paraf, dan gambar paraf kecil.
 */
export function HseParafBadge({ entry }: { entry: LogbookHseParafFields }) {
  if (!hasHseParaf(entry)) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[11px] font-bold">
        Belum diparaf HSE
      </span>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">
        <BadgeCheck className="w-3 h-3 shrink-0" />
        Terparaf HSE
      </span>
      <div className="flex items-center gap-1.5">
        {entry.hseParaf && entry.hseParaf.startsWith('data:image/') && (
          <img
            src={entry.hseParaf}
            alt={`Paraf HSE ${entry.hseParafName || ''}`.trim()}
            className="h-6 w-12 object-contain rounded border border-slate-200 bg-white px-0.5"
          />
        )}
        <div className="min-w-0">
          <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 leading-tight">
            {hseParafSignerLabel(entry)}
          </span>
          {entry.hseParafAt && (
            <span className="block text-[10px] text-slate-400 leading-tight">
              {formatHseParafDateTime(entry)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

interface HseParafModalProps {
  open: boolean;
  /** Kunci unik entri target agar isian modal ter-reset per entri. */
  entryKey: string;
  /** Judul entri yang diparaf, mis. "Medis Padat · OT 1 · 18-Des-26". */
  entryTitle: string;
  /** Keterangan tambahan entri (petugas pencatat, berat, dsb.). */
  entrySubtitle?: string;
  /** Nama awal penandatangan (nama sesi Admin HSE). */
  defaultSignerName: string;
  /** Paraf HSE yang sudah tersimpan pada entri (bila ada). */
  existing?: LogbookHseParafFields | null;
  saving?: boolean;
  onClose: () => void;
  onSave: (payload: HseParafPayload) => Promise<void>;
  /** Hapus paraf HSE dari entri (ditampilkan bila entri sudah terparaf). */
  onRemove?: () => Promise<void>;
}

/**
 * Modal paraf HSE untuk satu entri logbook: HSE mengisi nama + jabatan
 * penandatangan (dapat diedit) dan menggoreskan paraf; tanggal paraf
 * terisi otomatis saat disimpan.
 */
export function HseParafModal({
  open,
  entryKey,
  entryTitle,
  entrySubtitle,
  defaultSignerName,
  existing,
  saving = false,
  onClose,
  onSave,
  onRemove,
}: HseParafModalProps) {
  const [signerName, setSignerName] = useState('');
  const [signerTitle, setSignerTitle] = useState(DEFAULT_HSE_PARAF_TITLE);
  const [signature, setSignature] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);

  const alreadySigned = hasHseParaf(existing);

  useEffect(() => {
    if (!open) return;
    setSignerName(existing?.hseParafName?.trim() || defaultSignerName);
    setSignerTitle(existing?.hseParafTitle?.trim() || DEFAULT_HSE_PARAF_TITLE);
    setSignature(existing?.hseParaf || '');
    setError(null);
    setConfirmRemove(false);
    setRemoving(false);
  }, [open, entryKey, defaultSignerName, existing]);

  if (!open) return null;

  const busy = saving || removing;

  const handleSave = async () => {
    const result = buildHseParafPayload({
      name: signerName,
      title: signerTitle,
      signatureDataUrl: signature,
    });
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setError(null);
    try {
      await onSave(result.payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan paraf HSE.');
    }
  };

  const handleRemove = async () => {
    if (!onRemove) return;
    setRemoving(true);
    setError(null);
    try {
      await onRemove();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus paraf HSE.');
      setRemoving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Paraf HSE entri logbook"
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl my-auto overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#00A651] dark:text-emerald-400 inline-flex items-center gap-1.5">
              <PenTool className="w-3.5 h-3.5" />
              Paraf HSE
            </p>
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
              {entryTitle}
            </h3>
            {entrySubtitle && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {entrySubtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup modal paraf HSE"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {alreadySigned && (
            <div className="rounded-lg px-3.5 py-2.5 text-xs font-medium border bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200">
              Entri ini sudah terparaf oleh {hseParafSignerLabel(existing)}
              {existing?.hseParafAt ? ` pada ${formatHseParafDateTime(existing)}` : ''}.
              Menyimpan ulang akan memperbarui paraf dan tanggal paraf.
            </div>
          )}

          {error && (
            <p
              className="text-xs font-medium text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 rounded-lg px-3.5 py-2.5"
              role="alert"
            >
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="hse-paraf-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Nama Penandatangan HSE *
              </label>
              <input
                id="hse-paraf-name"
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Nama HSE penandatangan"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>
            <div>
              <label
                htmlFor="hse-paraf-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Jabatan Penandatangan
              </label>
              <input
                id="hse-paraf-title"
                type="text"
                value={signerTitle}
                onChange={(e) => setSignerTitle(e.target.value)}
                placeholder={DEFAULT_HSE_PARAF_TITLE}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>
          </div>

          <TpsInlineParafPad
            value={signature}
            onChange={setSignature}
            officerName={signerName}
            label="Paraf HSE (Wajib sebelum Simpan)"
            required
            height={120}
          />

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Tanggal paraf terisi otomatis saat paraf disimpan dan tampil pada
            entri serta hasil ekspor logbook.
          </p>

          {confirmRemove ? (
            <div className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 px-3.5 py-3 space-y-2">
              <p className="text-xs font-semibold text-red-700 dark:text-red-300">
                Hapus paraf HSE dari entri ini? Entri kembali berstatus Belum
                diparaf HSE.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRemove()}
                  className="min-h-[36px] px-4 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {removing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Ya, Hapus Paraf
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmRemove(false)}
                  className="min-h-[36px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                {alreadySigned && onRemove && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmRemove(true)}
                    className="min-h-[38px] px-3 rounded-lg border border-red-200 dark:border-red-900/70 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Paraf</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onClose}
                  className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSave()}
                  className="min-h-[38px] px-5 rounded-lg bg-[#00582B] hover:bg-[#00451F] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <BadgeCheck className="w-3.5 h-3.5" />
                  Simpan Paraf HSE
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
