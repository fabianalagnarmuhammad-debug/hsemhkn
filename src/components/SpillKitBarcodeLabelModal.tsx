import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ClipboardCheck, Download, Package, Printer, QrCode, X } from 'lucide-react';
import { SPILL_KIT_CARD_DOC_CODE, createSpillKitBoxContents } from '../data/inventoryConfig';
import type { HseRecord } from '../types/hse';
import { getSpillKitBarcodeValue } from '../utils/spillKitBarcode';

interface SpillKitBarcodeLabelModalProps {
  record: HseRecord | null;
  onClose: () => void;
  onOpenInspectionCard?: (record: HseRecord) => void;
}

export function SpillKitBarcodeLabelModal({
  record,
  onClose,
  onOpenInspectionCard,
}: SpillKitBarcodeLabelModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  const barcodeValue = record ? getSpillKitBarcodeValue(record) : '';
  const inv = record?.inventoryData;
  const boxContents = inv?.boxContents && inv.boxContents.length > 0
    ? inv.boxContents
    : createSpillKitBoxContents();
  const availableCount = boxContents.filter((c) => c.available).length;
  const totalCount = boxContents.length;

  useEffect(() => {
    if (!record || !barcodeValue) return;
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
  }, [record, barcodeValue]);

  if (!record) return null;

  const itemName = inv?.itemName || record.title;
  const spillKitType = inv?.spillKitType || 'Spill Kit B3 & Infeksius';
  const assetCode = inv?.assetCode || record.code;

  const handleDownloadStickerPng = async () => {
    setDownloading(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 420;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

      const grad = ctx.createLinearGradient(14, 14, canvas.width - 14, 14);
      grad.addColorStop(0, '#003B73');
      grad.addColorStop(0.55, '#0054A6');
      grad.addColorStop(1, '#00A651');
      ctx.fillStyle = grad;
      ctx.fillRect(14, 14, canvas.width - 28, 92);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('KARTU QR CODE SPILL KIT B3 — MHKN', 42, 58);
      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText('Mayapada Hospital Kuningan · Lingkungan & HSE', 42, 88);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 36px monospace';
      ctx.fillText(assetCode, 42, 166);

      ctx.font = 'bold 21px sans-serif';
      ctx.fillStyle = '#0054A6';
      ctx.fillText(itemName.slice(0, 44), 42, 206);

      ctx.font = '19px sans-serif';
      ctx.fillStyle = '#334155';
      ctx.fillText(`Unit / Area   : ${record.location.slice(0, 38)}`, 42, 248);
      ctx.fillText(`Jenis Kit     : ${spillKitType}`, 42, 282);
      ctx.fillText(`Isi Standar   : ${availableCount}/${totalCount} Komponen · Dok: ${SPILL_KIT_CARD_DOC_CODE}`, 42, 316);
      ctx.fillText(`Kode QR       : ${barcodeValue}`, 42, 350);

      if (qrDataUrl) {
        await new Promise<void>((resolve) => {
          const qrImg = new Image();
          qrImg.onload = () => {
            ctx.drawImage(qrImg, 628, 126, 224, 224);
            ctx.font = 'bold 14px monospace';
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
      const slug = assetCode.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      link.download = `qr-spillkit-${slug}.png`;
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
      aria-label={`Label QR Code Spill Kit ${assetCode}`}
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl my-auto overflow-hidden">
        <div className="no-print px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <QrCode className="w-5 h-5 text-[#0054A6] dark:text-sky-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#00A651] dark:text-emerald-400">
                Label QR Code Spill Kit B3 ({SPILL_KIT_CARD_DOC_CODE})
              </p>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                {assetCode} — {record.location}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal QR Spill Kit"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="print-only-sheet rounded-xl border-2 border-slate-300 bg-white text-slate-900 overflow-hidden shadow-xs">
            <div className="bg-gradient-to-r from-[#003B73] via-[#0054A6] to-[#00A651] px-4 py-2.5 flex items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 shrink-0" />
                <span className="font-display font-bold text-xs tracking-wide uppercase">
                  Label QR Code Spill Kit B3 · MHKN
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold opacity-95">
                {SPILL_KIT_CARD_DOC_CODE}
              </span>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <p className="font-mono text-lg font-bold text-slate-900 leading-none truncate">
                    {assetCode}
                  </p>
                  <p className="text-xs font-bold text-[#0054A6] truncate">{itemName}</p>
                  <p className="text-[11px] text-slate-600 truncate">Unit / Area: {record.location}</p>
                  <p className="text-[11px] text-slate-700">
                    Jenis: <span className="font-semibold">{spillKitType}</span>
                  </p>
                  <p className="text-[11px] font-mono text-slate-700">
                    Isi Kotak:{' '}
                    <span className="font-bold text-[#007A3D]">
                      {availableCount}/{totalCount} Komponen
                    </span>
                  </p>
                  <p className="inline-block font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded px-2 py-0.5 mt-0.5">
                    {barcodeValue}
                  </p>
                </div>

                {qrDataUrl && (
                  <div className="shrink-0 text-center">
                    <img
                      src={qrDataUrl}
                      alt={`QR Code Spill Kit ${assetCode}`}
                      className="w-28 h-28 rounded-lg border border-slate-200 p-1.5 bg-white"
                    />
                    <p className="text-[9px] font-semibold text-slate-500 mt-1">Scan via Portal HSE</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <p className="no-print text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Tempelkan stiker QR Code ini pada tutup kotak Spill Kit. Saat petugas memindai QR Code melalui fitur{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">Scan</span> di portal ini,
            sistem akan langsung membuka{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Kartu Pemeriksaan Peralatan/Isi Spill Kit B3 ({SPILL_KIT_CARD_DOC_CODE})
            </span>{' '}
            untuk kotak ini.
          </p>

          <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {onOpenInspectionCard ? (
              <button
                type="button"
                onClick={() => {
                  onOpenInspectionCard(record);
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
