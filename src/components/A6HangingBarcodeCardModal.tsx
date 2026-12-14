import { useEffect, useState, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { ClipboardCheck, Download, Printer, QrCode, X } from 'lucide-react';

export type BarcodeEquipmentThemeKey =
  | 'apar'
  | 'hydrant'
  | 'kotak_emergency'
  | 'kotak_p3k'
  | 'eye_wash'
  | 'spill_kit';

export interface BarcodeEquipmentTheme {
  key: BarcodeEquipmentThemeKey;
  colorName: string;
  gradientStops: [string, string, string];
  borderHex: string;
  accentHex: string;
  qrDarkHex: string;
  headerGradientClass: string;
  primaryButtonClass: string;
}

export const BARCODE_EQUIPMENT_THEMES: Record<BarcodeEquipmentThemeKey, BarcodeEquipmentTheme> = {
  apar: {
    key: 'apar',
    colorName: 'Merah – Biru',
    gradientStops: ['#991B1B', '#DC2626', '#0054A6'],
    borderHex: '#DC2626',
    accentHex: '#0054A6',
    qrDarkHex: '#0F172A',
    headerGradientClass: 'from-[#991B1B] via-[#DC2626] to-[#0054A6]',
    primaryButtonClass: 'bg-[#0054A6] hover:bg-[#003B73]',
  },
  hydrant: {
    key: 'hydrant',
    colorName: 'Merah Tua – Oranye',
    gradientStops: ['#881337', '#C2410C', '#EA580C'],
    borderHex: '#C2410C',
    accentHex: '#C2410C',
    qrDarkHex: '#0F172A',
    headerGradientClass: 'from-[#881337] via-[#C2410C] to-[#EA580C]',
    primaryButtonClass: 'bg-[#C2410C] hover:bg-[#9A3412]',
  },
  kotak_emergency: {
    key: 'kotak_emergency',
    colorName: 'Kuning Amber – Biru Tua',
    gradientStops: ['#B45309', '#D97706', '#00356B'],
    borderHex: '#D97706',
    accentHex: '#00356B',
    qrDarkHex: '#0F172A',
    headerGradientClass: 'from-[#B45309] via-[#D97706] to-[#00356B]',
    primaryButtonClass: 'bg-[#D97706] hover:bg-[#B45309]',
  },
  kotak_p3k: {
    key: 'kotak_p3k',
    colorName: 'Hijau Medis – Emerald',
    gradientStops: ['#065F46', '#00A651', '#059669'],
    borderHex: '#00A651',
    accentHex: '#047857',
    qrDarkHex: '#0F172A',
    headerGradientClass: 'from-[#065F46] via-[#00A651] to-[#059669]',
    primaryButtonClass: 'bg-[#00A651] hover:bg-[#008742]',
  },
  eye_wash: {
    key: 'eye_wash',
    colorName: 'Biru Cyan – Teal',
    gradientStops: ['#0369A1', '#0284C7', '#0D9488'],
    borderHex: '#0284C7',
    accentHex: '#0369A1',
    qrDarkHex: '#0F172A',
    headerGradientClass: 'from-[#0369A1] via-[#0284C7] to-[#0D9488]',
    primaryButtonClass: 'bg-[#0284C7] hover:bg-[#0369A1]',
  },
  spill_kit: {
    key: 'spill_kit',
    colorName: 'Ungu B3 – Amber',
    gradientStops: ['#5B21B6', '#7C3AED', '#D97706'],
    borderHex: '#7C3AED',
    accentHex: '#6D28D9',
    qrDarkHex: '#0F172A',
    headerGradientClass: 'from-[#5B21B6] via-[#7C3AED] to-[#D97706]',
    primaryButtonClass: 'bg-[#7C3AED] hover:bg-[#6D28D9]',
  },
};

export interface A6CardMetaItem {
  label: string;
  value: string;
}

interface A6HangingBarcodeCardModalProps {
  themeKey: BarcodeEquipmentThemeKey;
  equipmentCategoryTitle: string;
  headerBadge: string;
  unitCode: string;
  unitPrimaryLocation: string;
  unitSubLocation?: string;
  barcodeValue: string;
  metadataItems: A6CardMetaItem[];
  hangingInstructionTarget: string;
  inspectionCardTitle: string;
  openInspectionLabel?: string;
  downloadFileSlug: string;
  icon: ReactNode;
  onClose: () => void;
  onOpenInspectionCard?: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fitSingleLineFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: string,
  maxSize: number,
  minSize: number,
  family: string,
  maxWidth: number
): number {
  let size = maxSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 1;
  }
  ctx.font = `${weight} ${minSize}px ${family}`;
  return minSize;
}

export function A6HangingBarcodeCardModal({
  themeKey,
  equipmentCategoryTitle,
  headerBadge,
  unitCode,
  unitPrimaryLocation,
  unitSubLocation,
  barcodeValue,
  metadataItems,
  hangingInstructionTarget,
  inspectionCardTitle,
  openInspectionLabel = 'Buka Kartu Pemeriksaan',
  downloadFileSlug,
  icon,
  onClose,
  onOpenInspectionCard,
}: A6HangingBarcodeCardModalProps) {
  const palette = BARCODE_EQUIPMENT_THEMES[themeKey];
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!barcodeValue) return;
    let active = true;

    QRCode.toDataURL(barcodeValue, {
      width: 860,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: palette.qrDarkHex, light: '#FFFFFF' },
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
  }, [barcodeValue, palette.qrDarkHex]);

  const handleDownloadA6Png = async () => {
    setDownloading(true);
    try {
      // Exact A6 Portrait (105mm × 148mm) at crisp 300 DPI print resolution
      const W = 1240;
      const H = 1748;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Clean white A6 card with subtle slate border
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();

      // 2. Equipment-colored gradient top header bar (NO punch-hole cutout)
      ctx.save();
      drawRoundedRect(ctx, 27, 27, W - 54, 182, 24);
      ctx.clip();
      const grad = ctx.createLinearGradient(27, 27, W - 27, 27);
      grad.addColorStop(0, palette.gradientStops[0]);
      grad.addColorStop(0.55, palette.gradientStops[1]);
      grad.addColorStop(1, palette.gradientStops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(27, 27, W - 54, 182);
      ctx.restore();

      // Measure badge width first so title never collides or clips
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      fitSingleLineFont(ctx, headerBadge, 'bold', 28, 20, 'monospace', 340);
      const badgeWidth = ctx.measureText(headerBadge).width;
      ctx.fillText(headerBadge, W - 64, 102);

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '22px monospace';
      ctx.fillText('A6 (105×148mm)', W - 64, 154);

      // Left-aligned title + subtitle auto-fitted to available space
      const fullHeaderTitle = `${equipmentCategoryTitle} · MHKN`;
      const maxTitleWidth = Math.max(460, W - 128 - badgeWidth - 32);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      fitSingleLineFont(ctx, fullHeaderTitle, 'bold', 42, 24, 'sans-serif', maxTitleWidth);
      ctx.fillText(fullHeaderTitle, 64, 102);

      ctx.fillStyle = '#E2E8F0';
      fitSingleLineFont(
        ctx,
        'Mayapada Hospital Kuningan · Health Safety Environment',
        '600',
        23,
        18,
        'sans-serif',
        W - 128 - 220
      );
      ctx.fillText('Mayapada Hospital Kuningan · Health Safety Environment', 64, 154);

      // 3. Large Dominant Square QR Code in the center-top of the white canvas
      const qrSize = 820;
      const qrX = (W - qrSize) / 2;
      const qrY = 256;

      drawRoundedRect(ctx, qrX - 24, qrY - 24, qrSize + 48, qrSize + 48, 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#E2E8F0';
      ctx.stroke();

      if (qrDataUrl) {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = qrDataUrl;
        });
      }

      // Monospace Barcode Pill directly below QR
      ctx.textAlign = 'center';
      drawRoundedRect(ctx, W / 2 - 360, qrY + qrSize + 46, 720, 68, 14);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      fitSingleLineFont(ctx, barcodeValue, 'bold', 34, 20, 'monospace', 680);
      ctx.fillText(barcodeValue, W / 2, qrY + qrSize + 92);

      // Subtle divider line
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(72, 1236);
      ctx.lineTo(W - 72, 1236);
      ctx.stroke();

      // 4. Clean Unit Identity & Info Lines (auto-fitted so zero clipping)
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0F172A';
      fitSingleLineFont(ctx, unitCode, 'bold', 60, 32, 'monospace', W - 152);
      ctx.fillText(unitCode, 76, 1326);

      ctx.fillStyle = palette.accentHex;
      const locationStr = unitSubLocation
        ? `${unitPrimaryLocation} · ${unitSubLocation}`
        : unitPrimaryLocation;
      fitSingleLineFont(ctx, locationStr, 'bold', 34, 20, 'sans-serif', W - 152);
      ctx.fillText(locationStr, 76, 1384);

      // Clean Metadata Rows (2 columns, auto-fitted)
      const visibleMeta = metadataItems.slice(0, 4);
      const colLeftX = 76;
      const colRightX = W / 2 + 24;
      const maxColWidth = W / 2 - 110;
      visibleMeta.forEach((item, idx) => {
        const x = idx % 2 === 0 ? colLeftX : colRightX;
        const y = 1468 + Math.floor(idx / 2) * 84;

        ctx.fillStyle = '#64748B';
        ctx.font = '600 22px sans-serif';
        ctx.fillText(item.label, x, y);

        ctx.fillStyle = '#0F172A';
        fitSingleLineFont(ctx, item.value, 'bold', 27, 18, 'sans-serif', maxColWidth);
        ctx.fillText(item.value, x, y + 36);
      });

      // Subtle bottom scan hint
      ctx.textAlign = 'center';
      ctx.fillStyle = '#64748B';
      ctx.font = '600 22px sans-serif';
      ctx.fillText('Scan via Portal HSE · Mayapada Hospital Kuningan', W / 2, H - 56);

      const link = document.createElement('a');
      link.download = `kartu-barcode-a6-${downloadFileSlug}.png`;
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
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Kartu Barcode A6 ${unitCode}`}
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl my-auto overflow-hidden">
        {/* Modal Header */}
        <div className="no-print px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <QrCode className="w-5 h-5 shrink-0" style={{ color: palette.borderHex }} />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold" style={{ color: palette.borderHex }}>
                Barcode A6 ({palette.colorName})
              </p>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white leading-snug">
                {unitCode} — {unitPrimaryLocation}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal Barcode A6"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Clean Portrait A6 (105 × 148 mm) Card with LARGE QR Code — Zero Truncation */}
          <div className="flex justify-center">
            <div className="print-only-sheet a6-mika-print-card w-full max-w-[386px] min-h-[540px] rounded-xl border-2 border-slate-300 bg-white text-slate-900 overflow-hidden shadow-sm flex flex-col">
              {/* Sleek Gradient Header Bar — Full Title Visible, Zero Clipping */}
              <div
                className={`bg-gradient-to-r ${palette.headerGradientClass} px-3.5 py-2.5 flex items-start justify-between gap-2 text-white`}
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <span className="shrink-0 mt-0.5">{icon}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-bold text-[11.5px] leading-tight tracking-wide uppercase break-words">
                      {equipmentCategoryTitle} · MHKN
                    </p>
                    <p className="text-[9.5px] text-white/85 leading-tight mt-0.5">
                      Mayapada Hospital Kuningan · HSE
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[9.5px] font-semibold opacity-95 shrink-0 text-right leading-tight max-w-[118px] break-words">
                  {headerBadge}
                </span>
              </div>

              {/* Airy White Body: Big Scannable QR Code + Complete Info */}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                {/* LARGE Dominant QR Code */}
                <div className="flex flex-col items-center justify-center pt-1">
                  <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-2xs">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR Code ${unitCode}`}
                        className="w-56 h-56 sm:w-60 sm:h-60 object-contain"
                      />
                    ) : (
                      <div className="w-56 h-56 sm:w-60 sm:h-60 flex items-center justify-center text-xs text-slate-400">
                        Menyiapkan QR...
                      </div>
                    )}
                  </div>
                  <p className="mt-2 inline-block font-mono text-[11.5px] font-bold text-slate-800 bg-slate-100 border border-slate-200 rounded px-2.5 py-0.5 break-all text-center">
                    {barcodeValue}
                  </p>
                </div>

                {/* Clean Horizontal Divider + Full Info Block */}
                <div className="border-t border-slate-200 pt-2.5 space-y-2">
                  <div>
                    <p className="font-mono text-lg sm:text-xl font-bold text-slate-900 leading-tight break-words">
                      {unitCode}
                    </p>
                    <p
                      className="text-xs font-bold leading-snug mt-0.5 break-words"
                      style={{ color: palette.accentHex }}
                    >
                      {unitSubLocation
                        ? `${unitPrimaryLocation} · ${unitSubLocation}`
                        : unitPrimaryLocation}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                    {metadataItems.slice(0, 4).map((item) => (
                      <div key={item.label} className="min-w-0">
                        <span className="text-[9.5px] text-slate-500 block leading-tight">
                          {item.label}
                        </span>
                        <span className="font-semibold text-slate-800 leading-snug break-words block">
                          {item.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  <p className="text-[9.5px] font-semibold text-slate-400 text-center pt-0.5">
                    Scan via Portal HSE · Ukuran A6 (105 × 148 mm)
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Instruction Copy */}
          <p className="no-print text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Cetak kartu ini pada kertas ukuran <strong className="text-slate-700 dark:text-slate-200">A6 (105 × 148 mm)</strong>,
            masukkan ke dalam <strong className="text-slate-700 dark:text-slate-200">plastik mika</strong>, lalu gantungkan pada{' '}
            {hangingInstructionTarget}. Saat petugas memindai QR Code melalui fitur{' '}
            <strong className="text-slate-700 dark:text-slate-200">Scan QR</strong>, sistem langsung membuka{' '}
            <strong className="text-slate-700 dark:text-slate-200">{inspectionCardTitle}</strong>.
          </p>

          {/* Footer Action Buttons */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {onOpenInspectionCard ? (
              <button
                type="button"
                onClick={() => {
                  onOpenInspectionCard();
                  onClose();
                }}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651]/12 hover:bg-[#00A651]/20 text-[#007A3D] dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>{openInspectionLabel}</span>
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
                <span>Cetak A6</span>
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadA6Png}
                className={`min-h-[38px] px-4 rounded-lg ${palette.primaryButtonClass} disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloading ? 'Menyiapkan A6...' : 'Unduh Kartu A6 (PNG)'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
