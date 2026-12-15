import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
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
import { downloadPdfFromPreviewElement, resolvePngLogoDataUrl } from '../utils/exportHelpers';
import { K3LogoMark } from './A6HangingBarcodeCardModal';
import { OFFICIAL_MAYAPADA_DARK_LOGO_URL } from './MayapadaLogo';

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
  const [resolvedLogoUrl, setResolvedLogoUrl] = useState<string>(
    customLogoUrl || OFFICIAL_MAYAPADA_DARK_LOGO_URL
  );
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const posterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setTargetUrl(getTpsQrInputUrl());
  }, [open]);

  useEffect(() => {
    let active = true;
    const src = customLogoUrl || OFFICIAL_MAYAPADA_DARK_LOGO_URL;
    resolvePngLogoDataUrl(src).then((png) => {
      if (active) setResolvedLogoUrl(png);
    });
    return () => {
      active = false;
    };
  }, [customLogoUrl]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const urlToEncode = targetUrl.trim() || defaultUrl;
    QRCode.toDataURL(urlToEncode, {
      width: 420,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#00356B',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [open, targetUrl, defaultUrl]);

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
    if (!posterRef.current) return;
    setDownloadingPdf(true);
    try {
      await downloadPdfFromPreviewElement(
        posterRef.current,
        'POSTER-QR-TPS-SAMPAH-DOMESTIK-MHKN',
        12
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrintPoster = () => {
    const cleanup = () => {
      document.body.classList.remove('printing-barcode-sheet');
      window.removeEventListener('afterprint', cleanup);
    };
    document.body.classList.add('printing-barcode-sheet');
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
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
          {/* Printable Wall Poster Preview */}
          <div className="lg:col-span-7 flex justify-center barcode-a4-print-root">
            <div
              ref={posterRef}
              className="print-only-sheet barcode-a4-print-card w-full max-w-[440px] bg-white text-slate-900 rounded-2xl border-2 border-[#00356B] overflow-hidden shadow-md flex flex-col"
            >
              {/* Top Brand Banner */}
              <div className="barcode-a4-header bg-gradient-to-r from-[#00356B] via-[#0054A6] to-[#008C45] px-5 py-4 text-white">
                <div className="barcode-a4-logo-row flex items-center justify-between gap-3 pb-2.5 border-b border-white/20">
                  <img
                    src={resolvedLogoUrl}
                    alt="Mayapada Hospital Kuningan"
                    className="barcode-a4-logo-mayapada h-8 w-auto max-w-[165px] object-contain"
                  />
                  <K3LogoMark white className="barcode-a4-logo-k3 w-8 h-8 shrink-0" />
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <p className="barcode-a4-subtitle text-[10px] font-bold tracking-wider uppercase text-sky-100">
                    Unit Lingkungan &amp; HSE
                  </p>
                  <p className="barcode-a4-badge text-xs font-bold text-white">TPS Sampah Domestik</p>
                </div>
                <h4 className="barcode-a4-title mt-2 text-lg font-extrabold tracking-tight leading-snug text-white">
                  SCAN QR UNTUK INPUT LOG BOOK SAMPAH DOMESTIK
                </h4>
              </div>

              {/* QR Center Frame */}
              <div className="barcode-a4-body px-6 py-5 flex-1 flex flex-col items-center justify-between text-center bg-white">
                <div className="flex flex-col items-center justify-center flex-1">
                  <div className="barcode-a4-qr-frame p-3.5 rounded-2xl border-2 border-[#0054A6]/25 bg-white shadow-sm">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="QR Code Input Sampah Domestik TPS"
                        className="barcode-a4-qr-img w-56 h-56 object-contain block"
                      />
                    ) : (
                      <div className="barcode-a4-qr-img w-56 h-56 flex items-center justify-center text-slate-400 text-xs">
                        Membuat QR Code...
                      </div>
                    )}
                  </div>

                  <p className="barcode-a4-location mt-3 text-xs font-bold text-[#00356B]">
                    Arahkan kamera HP atau pemindai QR ke kode di atas
                  </p>
                  <p className="mt-0.5 text-[10px] font-mono text-slate-500 break-all max-w-[340px]">
                    {targetUrl.trim() || defaultUrl}
                  </p>
                </div>

                {/* 4 Simple Field Steps */}
                <div className="mt-4 w-full grid grid-cols-2 gap-2 text-left">
                  {[
                    { num: '1', text: 'Scan QR Code di dinding TPS' },
                    { num: '2', text: 'Isi berat sampah (Kg) per lantai' },
                    { num: '3', text: 'Pilih/ketik Nama & goreskan Paraf' },
                    { num: '4', text: 'Klik Simpan — otomatis terekap' },
                  ].map((step) => (
                    <div
                      key={step.num}
                      className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#00A651] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        {step.num}
                      </span>
                      <span className="barcode-a4-meta-value text-[11px] font-semibold text-slate-700 leading-tight">
                        {step.text}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Footer Strip */}
              <div className="px-5 py-2.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-[10px] font-semibold text-slate-600">
                <span>Mayapada Hospital Kuningan (MHKN)</span>
                <span className="text-[#007A3D]">Pencatatan Harian Tanpa Kertas</span>
              </div>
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
                onClick={handlePrintPoster}
                className="w-full min-h-[42px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Poster QR</span>
              </button>

              <button
                type="button"
                disabled={downloadingPdf}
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
    </div>
  );
}
