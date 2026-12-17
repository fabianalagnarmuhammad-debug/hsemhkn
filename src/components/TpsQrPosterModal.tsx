import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  Loader2,
  Printer,
  QrCode,
  RotateCcw,
  X,
} from 'lucide-react';
import { getTpsQrInputUrl } from '../utils/domesticWasteOfficers';
import { renderTpsPosterImage } from '../utils/barcodeCardRenderer';
import { BarcodePrintPortal } from './BarcodePrintPortal';

interface TpsQrPosterModalProps {
  open: boolean;
  onClose: () => void;
  customLogoUrl?: string | null;
  onOpenScanPage?: () => void;
}

export function TpsQrPosterModal({
  open,
  onClose,
  customLogoUrl,
  onOpenScanPage,
}: TpsQrPosterModalProps) {
  const defaultUrl = getTpsQrInputUrl();
  const [targetUrl, setTargetUrl] = useState<string>(defaultUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [posterImageUrl, setPosterImageUrl] = useState<string>('');
  const [renderingPoster, setRenderingPoster] = useState<boolean>(false);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTargetUrl(getTpsQrInputUrl());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const urlToEncode = targetUrl.trim() || defaultUrl;
    setRenderingPoster(true);

    Promise.all([
      import('qrcode').then((m) =>
        m.default.toDataURL(urlToEncode, {
          width: 560,
          margin: 2,
          errorCorrectionLevel: 'H',
          color: {
            dark: '#00356B',
            light: '#FFFFFF',
          },
        })
      ),
      renderTpsPosterImage({
        variant: 'domestic',
        targetUrl: urlToEncode,
        customLogoUrl,
      }),
    ])
      .then(([rawQr, posterUrl]) => {
        if (active) {
          setQrDataUrl(rawQr);
          setPosterImageUrl(posterUrl);
          setRenderingPoster(false);
        }
      })
      .catch(() => {
        if (active) {
          setQrDataUrl('');
          setPosterImageUrl('');
          setRenderingPoster(false);
        }
      });

    return () => {
      active = false;
    };
  }, [open, targetUrl, defaultUrl, customLogoUrl]);

  if (!open) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl.trim() || defaultUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadQrPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'QR-CODE-INPUT-SAMPAH-DOMESTIK-TPS-MHKN.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadPosterPdf = async () => {
    if (!posterImageUrl) return;
    setDownloadingPdf(true);
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });
      pdf.addImage(posterImageUrl, 'PNG', 8, 8, 194, 280, undefined, 'FAST');
      pdf.save('POSTER-QR-TPS-SAMPAH-DOMESTIK-MHKN.pdf');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrintPoster = () => {
    if (!posterImageUrl) return;
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-start justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tps-qr-poster-title"
    >
      <div className="w-full max-w-4xl bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0054A6]/10 dark:bg-sky-950/60 border border-[#0054A6]/25 flex items-center justify-center text-[#0054A6] dark:text-sky-300 shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="tps-qr-poster-title"
                className="font-display font-bold text-base text-slate-900 dark:text-white"
              >
                QR Barcode TPS — Input Sampah Domestik
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cetak dan tempel poster QR ini di area TPS agar petugas cukup scan dengan kamera
                HP untuk langsung membuka laman input logbook harian.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal QR TPS"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Exact 1:1 Printable Wall Poster Sheet Preview */}
          <div className="lg:col-span-7 flex justify-center rounded-xl bg-slate-200/75 dark:bg-slate-950/80 p-3 sm:p-4">
            <div
              className="w-full max-w-[420px] aspect-[210/296] bg-white shadow-lg border border-slate-300 box-border flex items-center justify-center"
              style={{ padding: '2.703% 3.81%' }}
            >
              {posterImageUrl && !renderingPoster ? (
                <img
                  src={posterImageUrl}
                  alt="Poster QR Input Sampah Domestik TPS"
                  className="w-full h-full block object-contain select-none"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Menyiapkan pratinjau cetak...</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Link Settings & Download / Test Controls */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="tps-qr-url-input"
                  className="text-xs font-bold text-slate-800 dark:text-slate-100"
                >
                  Alamat Tautan Tujuan QR
                </label>
                <button
                  type="button"
                  onClick={() => setTargetUrl(defaultUrl)}
                  className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Default</span>
                </button>
              </div>

              <input
                id="tps-qr-url-input"
                type="url"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Parameter <span className="font-mono font-semibold">?mode=tps-input</span> akan
                langsung membuka laman pencatatan harian TPS khusus petugas di HP tanpa perlu masuk
                ke menu admin.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#00A651]" />
                      <span>Tautan Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#0054A6]" />
                      <span>Salin Tautan</span>
                    </>
                  )}
                </button>

                {onOpenScanPage && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenScanPage();
                    }}
                    className="min-h-[38px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka Laman Scan TPS</span>
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/40 p-4 space-y-2.5">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Unduh &amp; Cetak untuk Ditempel di TPS
              </p>
              <button
                type="button"
                disabled={renderingPoster || !posterImageUrl}
                onClick={handlePrintPoster}
                className="w-full min-h-[42px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Poster QR</span>
              </button>

              <button
                type="button"
                disabled={downloadingPdf || renderingPoster || !posterImageUrl}
                onClick={handleDownloadPosterPdf}
                className="w-full min-h-[42px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008A43] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {downloadingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileDown className="w-4 h-4" />
                )}
                <span>
                  {downloadingPdf
                    ? 'Menyiapkan Poster PDF...'
                    : 'Download Poster QR Siap Cetak (PDF)'}
                </span>
              </button>

              <button
                type="button"
                disabled={!qrDataUrl}
                onClick={handleDownloadQrPng}
                className="w-full min-h-[40px] px-4 rounded-lg border border-[#0054A6]/35 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>Download Gambar QR Saja (PNG)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <BarcodePrintPortal active={open && Boolean(posterImageUrl)}>
        <div className="barcode-print-page">
          {posterImageUrl && (
            <img
              src={posterImageUrl}
              alt="Poster QR Input Sampah Domestik TPS"
              className="barcode-sheet-img"
            />
          )}
        </div>
      </BarcodePrintPortal>
    </div>
  );
}
