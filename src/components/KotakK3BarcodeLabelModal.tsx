import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { BriefcaseMedical, ClipboardCheck, Download, Printer, QrCode, X } from 'lucide-react';
import type { KotakK3Unit } from '../types/hse';
import {
  KOTAK_K3_CHECKLIST_DOC_CODE,
  getKotakK3BarcodeValue,
  getKotakK3LatestMonth,
} from '../utils/kotakK3Barcode';

interface KotakK3BarcodeLabelModalProps {
  unit: KotakK3Unit | null;
  onClose: () => void;
  onOpenInspectionCard?: (unit: KotakK3Unit) => void;
}

export function KotakK3BarcodeLabelModal({
  unit,
  onClose,
  onOpenInspectionCard,
}: KotakK3BarcodeLabelModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  const barcodeValue = unit ? getKotakK3BarcodeValue(unit) : '';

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

  const latest = getKotakK3LatestMonth(unit);
  const totalQty = unit.items.reduce((sum, i) => sum + i.jumlah, 0);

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
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('KARTU QR KOTAK EMERGENCY — MHKN', 42, 58);
      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(`Mayapada Hospital Kuningan · Dok: ${KOTAK_K3_CHECKLIST_DOC_CODE}`, 42, 88);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 38px monospace';
      ctx.fillText(unit.nomor, 42, 168);

      ctx.font = 'bold 21px sans-serif';
      ctx.fillStyle = '#0054A6';
      ctx.fillText(`${unit.lantai} — ${unit.posisi}`.slice(0, 42), 42, 208);

      ctx.font = '19px sans-serif';
      ctx.fillStyle = '#334155';
      ctx.fillText(`Klasifikasi : ${unit.jenisBox}`, 42, 248);
      ctx.fillText(`PIC / PJ    : ${unit.pic || 'Dedi Handoko'} (Unit Head HSE)`, 42, 282);
      ctx.fillText(`Total Isi   : ${totalQty} pcs (${unit.items.length} jenis alat)`, 42, 316);
      ctx.fillText(`Kode QR     : ${barcodeValue}`, 42, 350);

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
      const slug = unit.nomor.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      link.download = `qr-kotak-emergency-${slug}.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Label QR Code Kotak K3 ${unit.nomor}`}
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl my-auto overflow-hidden">
        <div className="no-print px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <QrCode className="w-5 h-5 text-[#0054A6] dark:text-sky-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#00A651] dark:text-emerald-400">
                Label QR Code Kotak Emergency ({KOTAK_K3_CHECKLIST_DOC_CODE})
              </p>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                {unit.nomor} — {unit.lantai} · {unit.posisi}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal QR Kotak Emergency"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="print-only-sheet rounded-xl border-2 border-slate-300 bg-white text-slate-900 overflow-hidden shadow-xs">
            <div className="bg-gradient-to-r from-[#003B73] via-[#0054A6] to-[#00A651] px-4 py-2.5 flex items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2">
                <BriefcaseMedical className="w-4 h-4 shrink-0" />
                <span className="font-display font-bold text-xs tracking-wide uppercase">
                  Kotak Emergency (Emergency Box) · MHKN
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold opacity-95">
                {KOTAK_K3_CHECKLIST_DOC_CODE}
              </span>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <p className="font-mono text-xl font-bold text-slate-900 leading-none truncate">
                    {unit.nomor}
                  </p>
                  <p className="text-xs font-bold text-[#0054A6] truncate">
                    {unit.lantai} — {unit.posisi}
                  </p>
                  <p className="text-[11px] text-slate-600 truncate">
                    Klasifikasi: <span className="font-semibold">{unit.jenisBox}</span>
                  </p>
                  <p className="text-[11px] text-slate-700">
                    PIC: <span className="font-semibold">{unit.pic || 'Dedi Handoko'}</span>
                  </p>
                  <p className="text-[11px] font-mono text-slate-700">
                    Inspeksi Terakhir:{' '}
                    <span className="font-bold text-[#007A3D]">
                      {latest.month ? `${latest.month} ${unit.year || 2026}` : 'Belum dicek'}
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
                      alt={`QR Code Kotak K3 ${unit.nomor}`}
                      className="w-28 h-28 rounded-lg border border-slate-200 p-1.5 bg-white"
                    />
                    <p className="text-[9px] font-semibold text-slate-500 mt-1">
                      Scan via Portal HSE
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <p className="no-print text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Tempelkan stiker QR Code ini pada pintu Kotak Emergency. Saat petugas memindai QR Code
            melalui tombol <span className="font-semibold text-slate-700 dark:text-slate-200">Scan QR</span>,
            sistem langsung membuka{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Kartu Pemeriksaan Emergency Box ({KOTAK_K3_CHECKLIST_DOC_CODE})
            </span>{' '}
            beserta daftar isi 9 item standarnya.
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
                onClick={() => window.print()}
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
