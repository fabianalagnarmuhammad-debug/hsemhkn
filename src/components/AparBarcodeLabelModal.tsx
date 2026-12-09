import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ClipboardCheck, Download, Flame, Printer, QrCode, X } from 'lucide-react';
import type { AparUnit } from '../types/hse';
import { getAparBarcodeValue } from '../utils/aparBarcode';

interface AparBarcodeLabelModalProps {
  unit: AparUnit | null;
  onClose: () => void;
  onOpenInspectionCard?: (unit: AparUnit) => void;
}

export function AparBarcodeLabelModal({
  unit,
  onClose,
  onOpenInspectionCard,
}: AparBarcodeLabelModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  const barcodeValue = unit ? getAparBarcodeValue(unit) : '';

  useEffect(() => {
    if (!unit || !barcodeValue) return;
    let active = true;

    QRCode.toDataURL(barcodeValue, {
      width: 260,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [unit, barcodeValue]);

  if (!unit) return null;

  const handleDownloadStickerPng = async () => {
    setDownloading(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 420;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // White card background + outer border
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

      // Header band (Fire Red + MHKN Blue)
      const grad = ctx.createLinearGradient(14, 14, canvas.width - 14, 14);
      grad.addColorStop(0, '#991B1B');
      grad.addColorStop(0.5, '#DC2626');
      grad.addColorStop(1, '#0054A6');
      ctx.fillStyle = grad;
      ctx.fillRect(14, 14, canvas.width - 28, 92);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('KARTU QR CODE APAR — MHKN', 42, 58);
      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText('Mayapada Hospital Kuningan · Health Safety Environment', 42, 88);

      // Metadata section (left side)
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 42px monospace';
      ctx.fillText(unit.nomor, 42, 168);

      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = '#0054A6';
      ctx.fillText(`${unit.posisi}`, 42, 208);

      ctx.font = '20px sans-serif';
      ctx.fillStyle = '#334155';
      ctx.fillText(`Area / Lantai : ${unit.lantai}`, 42, 250);
      ctx.fillText(`Media / Kap.  : ${unit.jenis} (${unit.kapasitasKg} kg)`, 42, 284);
      ctx.fillText(`Exp Date      : ${unit.expDate}`, 42, 318);
      ctx.fillText(`Kode QR       : ${barcodeValue}`, 42, 352);

      // Square QR Code (right side)
      if (qrDataUrl) {
        await new Promise<void>((resolve) => {
          const qrImg = new Image();
          qrImg.onload = () => {
            ctx.drawImage(qrImg, 628, 126, 224, 224);
            ctx.font = 'bold 15px monospace';
            ctx.fillStyle = '#0F172A';
            ctx.textAlign = 'center';
            ctx.fillText(barcodeValue, 740, 372);
            ctx.font = '13px sans-serif';
            ctx.fillStyle = '#475569';
            ctx.fillText('Scan via Portal HSE', 740, 392);
            ctx.textAlign = 'left';
            resolve();
          };
          qrImg.onerror = () => resolve();
          qrImg.src = qrDataUrl;
        });
      }

      const link = document.createElement('a');
      const slug = unit.nomor.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      link.download = `qr-apar-${slug}.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  const handlePrintSticker = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Label QR Code APAR ${unit.nomor}`}
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl my-auto overflow-hidden">
        <div className="no-print px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <QrCode className="w-5 h-5 text-[#0054A6] dark:text-sky-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#00A651] dark:text-emerald-400">
                Label QR Code Pemeriksaan APAR
              </p>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                {unit.nomor} — {unit.posisi}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal QR APAR"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Printable Physical Label Preview (Square QR Only) */}
          <div className="print-only-sheet rounded-xl border-2 border-slate-300 bg-white text-slate-900 overflow-hidden shadow-xs">
            <div className="bg-gradient-to-r from-[#991B1B] via-[#DC2626] to-[#0054A6] px-4 py-2.5 flex items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 shrink-0" />
                <span className="font-display font-bold text-xs tracking-wide uppercase">
                  Label QR Code APAR · MHKN
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold opacity-95">
                {unit.jenis} {unit.kapasitasKg} kg
              </span>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <p className="font-mono text-xl font-bold text-slate-900 leading-none">{unit.nomor}</p>
                  <p className="text-xs font-bold text-[#0054A6] truncate">{unit.posisi}</p>
                  <p className="text-[11px] text-slate-600">{unit.lantai}</p>
                  <p className="text-[11px] font-mono text-slate-700">
                    Refill: {unit.refillDate} · Exp: <span className="font-bold">{unit.expDate}</span>
                  </p>
                  <p className="inline-block font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded px-2 py-0.5 mt-1">
                    {barcodeValue}
                  </p>
                </div>

                {qrDataUrl && (
                  <div className="shrink-0 text-center">
                    <img
                      src={qrDataUrl}
                      alt={`QR Code APAR ${unit.nomor}`}
                      className="w-28 h-28 rounded-lg border border-slate-200 p-1.5 bg-white"
                    />
                    <p className="text-[9px] font-semibold text-slate-500 mt-1">Scan via Portal HSE</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <p className="no-print text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Tempelkan stiker QR Code ini pada tabung APAR. Saat petugas memindai QR Code melalui fitur{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">Scan APAR</span> di portal ini,
            sistem akan langsung membuka{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Kartu Pemeriksaan APAR {unit.nomor}
            </span>
            .
          </p>

          <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {onOpenInspectionCard ? (
              <button
                type="button"
                onClick={() => {
                  onOpenInspectionCard(unit);
                  onClose();
                }}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651]/12 hover:bg-[#00A651]/20 text-[#007A3D] dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>Buka Kartu Pemeriksaan</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrintSticker}
                className="min-h-[38px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak</span>
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadStickerPng}
                className="min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloading ? 'Menyiapkan...' : 'Unduh Stiker PNG'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
