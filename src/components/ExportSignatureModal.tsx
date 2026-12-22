import { useEffect, useRef, useState } from 'react';
import { PenLine, Send, SkipForward, X } from 'lucide-react';
import { SignaturePad } from './SignaturePad';
import { SignatureModalShell } from './SignatureModalShell';
import {
  loadExportRecipients,
  registerExportSignatureStepHandler,
  type ChosenExportSignatory,
  type ExportRecipient,
  type ExportSignatureStepRequest,
  type ExportSignatureStepResult,
} from '../utils/exportSignature';
import {
  loadExportSignatoryOptions,
  type ExportSignatoryOption,
} from '../utils/exportSignatories';

interface ExportSignatureModalProps {
  /** Nama pengguna sesi saat ini (nilai awal nama pengekspor). */
  defaultExporterName: string;
}

/**
 * Langkah opsional "Tanda Tangan Export" yang muncul sebelum
 * dokumen ekspor diunduh. Pengguna dapat menandatangani digital,
 * memilih mengirim dokumen ke antrean verifikator, melewati langkah
 * ini, atau membatalkan ekspor.
 */
export function ExportSignatureModal({ defaultExporterName }: ExportSignatureModalProps) {
  const [request, setRequest] = useState<ExportSignatureStepRequest | null>(null);
  const [name, setName] = useState('');
  const [signature, setSignature] = useState<string | undefined>(undefined);
  const [sendToQueue, setSendToQueue] = useState(false);
  const [recipientId, setRecipientId] = useState('');
  const [recipients, setRecipients] = useState<ExportRecipient[]>([]);
  const [signatoryOptions, setSignatoryOptions] = useState<ExportSignatoryOption[]>([]);
  /** Pilihan penandatangan per indeks peran; '' = bawaan dokumen. */
  const [signatoryChoice, setSignatoryChoice] = useState<Record<number, string>>({});
  const resolverRef = useRef<((result: ExportSignatureStepResult) => void) | null>(null);

  useEffect(() => {
    registerExportSignatureStepHandler(
      (req) =>
        new Promise<ExportSignatureStepResult>((resolve) => {
          resolverRef.current = resolve;
          setName(defaultExporterName || '');
          setSignature(undefined);
          setSendToQueue(false);
          const list = loadExportRecipients();
          setRecipients(list);
          setRecipientId(list[0]?.id ?? '');
          setSignatoryOptions(loadExportSignatoryOptions());
          setSignatoryChoice({});
          setRequest(req);
        })
    );
    return () => registerExportSignatureStepHandler(null);
  }, [defaultExporterName]);

  const finish = (result: ExportSignatureStepResult) => {
    resolverRef.current?.(result);
    resolverRef.current = null;
    setRequest(null);
  };

  if (!request) return null;

  const recipient = recipients.find((r) => r.id === recipientId) ?? null;
  const signatorySlots = request.signatorySlots ?? [];
  const chosenSignatories: ChosenExportSignatory[] | null =
    signatorySlots.length > 0
      ? signatorySlots.map((slot, idx) => {
          const option = signatoryOptions.find((o) => o.id === signatoryChoice[idx]);
          return option
            ? { roleLabel: slot.roleLabel, name: option.name, title: option.title }
            : {
                roleLabel: slot.roleLabel,
                name: slot.defaultName,
                title: slot.defaultTitle,
              };
        })
      : null;
  const canSign = name.trim().length > 0 && Boolean(signature);
  const canQueue = sendToQueue && recipient !== null;

  const handleSignAndExport = () => {
    finish({
      exporterSignature: canSign
        ? {
            name: name.trim(),
            signatureDataUrl: signature,
            signedAt: new Date().toISOString(),
          }
        : null,
      recipient: canQueue ? recipient : null,
      signatories: chosenSignatories,
      cancelled: false,
    });
  };

  return (
    <SignatureModalShell
      open
      ariaLabel="Tanda Tangan Export"
      onClose={() => finish({ exporterSignature: null, recipient: null, cancelled: true })}
    >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <PenLine className="w-5 h-5 text-emerald-600 shrink-0" />
              Tanda Tangan Export
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {request.title} · {request.formatLabel}. Langkah ini opsional — tanda tangan
              tampil pada dokumen sebagai "Di-export dan ditandatangani oleh".
            </p>
          </div>
          <button
            type="button"
            aria-label="Batalkan export"
            onClick={() => finish({ exporterSignature: null, recipient: null, cancelled: true })}
            className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pb-5 space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Nama yang Melakukan Export
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama lengkap yang melakukan export"
              className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-white"
            />
          </label>

          {signatorySlots.length > 0 && (
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Penandatangan Dokumen
              </span>
              {signatorySlots.map((slot, idx) => (
                <label key={`${slot.roleLabel}-${idx}`} className="block">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {slot.roleLabel.replace(/:$/, '')}
                  </span>
                  <select
                    value={signatoryChoice[idx] ?? ''}
                    onChange={(e) =>
                      setSignatoryChoice((prev) => ({ ...prev, [idx]: e.target.value }))
                    }
                    aria-label={`Penandatangan ${slot.roleLabel.replace(/:$/, '')}`}
                    className="mt-0.5 w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="">
                      Bawaan dokumen — {slot.defaultName} — {slot.defaultTitle}
                    </option>
                    {signatoryOptions.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} — {o.title}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Pilihan nama dan jabatan diatur Admin di Kontrol Pengguna. Tanpa diubah,
                dokumen memakai penandatangan bawaannya.
              </span>
            </div>
          )}

          <div>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Tanda tangan digital
            </span>
            <div className="mt-1">
              <SignaturePad value={signature} onChange={setSignature} />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={sendToQueue}
              onChange={(e) => setSendToQueue(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-emerald-600"
            />
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                Kirim ke Antrean Verifikator
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Dokumen masuk antrean verifikasi untuk ditandatangani penerima tujuan.
                Antrean tersimpan di perangkat/browser ini.
              </span>
            </span>
          </label>

          {sendToQueue && (
            <label className="block">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Ditujukan kepada
              </span>
              <select
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-white"
              >
                {recipients.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} — {r.title}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">
                {recipient?.email
                  ? `Notifikasi email akan dikirim ke ${recipient.email} bila notifikasi email aktif.`
                  : 'Penerima ini belum punya alamat email, jadi notifikasi email tidak terkirim; dokumen tetap masuk antrean.'}
              </span>
            </label>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="button"
              onClick={handleSignAndExport}
              disabled={sendToQueue && !canQueue}
              className="flex-1 min-h-[44px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {canSign ? 'Tandatangani & Export' : 'Export'}
            </button>
            <button
              type="button"
              onClick={() =>
                finish({ exporterSignature: null, recipient: null, cancelled: false })
              }
              className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-2 px-4 cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
              Lewati
            </button>
          </div>
          {!canSign && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Isi nama dan gambar tanda tangan untuk menandatangani, atau ketuk Lewati untuk
              meng-export seperti biasa.
            </p>
          )}
        </div>
    </SignatureModalShell>
  );
}
