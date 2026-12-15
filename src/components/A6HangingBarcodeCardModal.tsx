import { useEffect, useState, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { ClipboardCheck, Download, Printer, QrCode, X } from 'lucide-react';
import { resolvePngLogoDataUrl } from '../utils/exportHelpers';
import { OFFICIAL_MAYAPADA_DARK_LOGO_URL } from './MayapadaLogo';

export const OFFICIAL_K3_LOGO_URL = '/assets/logo-k3-transparent.png';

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

/**
 * User-uploaded official K3 logo rendered either in original green or crisp pure white
 * (for placement directly inside colored barcode headers).
 */
export function K3LogoMark({
  className = 'w-9 h-9',
  white = false,
}: {
  className?: string;
  white?: boolean;
}) {
  return (
    <img
      src={OFFICIAL_K3_LOGO_URL}
      alt="Logo K3 (Keselamatan dan Kesehatan Kerja)"
      className={`${className} object-contain select-none ${white ? 'brightness-0 invert' : ''}`}
    />
  );
}

/**
 * Loads an image data URL and tints all opaque pixels pure white on an offscreen canvas
 * so the user's K3 logo renders crisp pure white over colored gradients in PNG exports.
 */
async function createWhiteTintedImage(srcUrl: string): Promise<HTMLCanvasElement | null> {
  const dataUrl = await resolvePngLogoDataUrl(srcUrl);
  if (!dataUrl) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = Math.max(1, img.naturalWidth || 256);
      const h = Math.max(1, img.naturalHeight || 256);
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const offCtx = off.getContext('2d');
      if (!offCtx) {
        resolve(null);
        return;
      }
      offCtx.drawImage(img, 0, 0, w, h);
      offCtx.globalCompositeOperation = 'source-in';
      offCtx.fillStyle = '#FFFFFF';
      offCtx.fillRect(0, 0, w, h);
      resolve(off);
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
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
  openInspectionLabel = 'Buka Kartu Pemeriksaan',
  downloadFileSlug,
  icon,
  onClose,
  onOpenInspectionCard,
}: A6HangingBarcodeCardModalProps) {
  const palette = BARCODE_EQUIPMENT_THEMES[themeKey];
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  // Never show "Inspeksi Terakhir" / "Ceklis Terakhir" on printed barcode cards
  const visibleMetadata = metadataItems
    .filter((item) => !/inspeksi\s*terakhir|ceklis\s*terakhir/i.test(item.label))
    .slice(0, 4);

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

  const handlePrintBarcode = () => {
    const cleanup = () => {
      document.body.classList.remove('printing-barcode-sheet');
      window.removeEventListener('afterprint', cleanup);
    };
    document.body.classList.add('printing-barcode-sheet');
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
  };

  const handleDownloadCardPng = async () => {
    setDownloading(true);
    try {
      // Exact portrait 210:297 print aspect ratio at high resolution
      const W = 1240;
      const H = 1754;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Load White Mayapada Logo & White-Tinted User K3 Logo
      const [whiteMayapadaDataUrl, whiteK3Canvas] = await Promise.all([
        resolvePngLogoDataUrl(OFFICIAL_MAYAPADA_DARK_LOGO_URL),
        createWhiteTintedImage(OFFICIAL_K3_LOGO_URL),
      ]);

      // 1. Clean white card canvas with subtle outer frame
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();

      // 2. Unified Equipment-Colored Gradient Header containing White Logo Mayapada + White Logo K3 + Equipment Title
      const bandTop = 27;
      const bandH = 268;
      ctx.save();
      drawRoundedRect(ctx, 27, bandTop, W - 54, bandH, 24);
      ctx.clip();
      const grad = ctx.createLinearGradient(27, bandTop, W - 27, bandTop + bandH);
      grad.addColorStop(0, palette.gradientStops[0]);
      grad.addColorStop(0.55, palette.gradientStops[1]);
      grad.addColorStop(1, palette.gradientStops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(27, bandTop, W - 54, bandH);
      ctx.restore();

      // Square off bottom corners of gradient header so it sits flush with white body
      ctx.save();
      const flatGrad = ctx.createLinearGradient(27, bandTop, W - 27, bandTop + bandH);
      flatGrad.addColorStop(0, palette.gradientStops[0]);
      flatGrad.addColorStop(0.55, palette.gradientStops[1]);
      flatGrad.addColorStop(1, palette.gradientStops[2]);
      ctx.fillStyle = flatGrad;
      ctx.fillRect(27, bandTop + bandH - 28, W - 54, 28);
      ctx.restore();

      // Top row INSIDE colored header: White Logo Mayapada (Left) + White Logo K3 (Right)
      if (whiteMayapadaDataUrl) {
        await new Promise<void>((resolve) => {
          const logoImg = new Image();
          logoImg.onload = () => {
            const targetH = 82;
            const ratio = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
            const targetW = Math.min(390, targetH * ratio);
            ctx.drawImage(logoImg, 64, bandTop + 26, targetW, targetH);
            resolve();
          };
          logoImg.onerror = () => resolve();
          logoImg.src = whiteMayapadaDataUrl;
        });
      }

      if (whiteK3Canvas) {
        const k3TargetH = 88;
        const k3Ratio = whiteK3Canvas.width / Math.max(1, whiteK3Canvas.height);
        const k3TargetW = k3TargetH * k3Ratio;
        ctx.drawImage(whiteK3Canvas, W - 64 - k3TargetW, bandTop + 22, k3TargetW, k3TargetH);
      }

      // Subtle translucent divider inside colored header
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(64, bandTop + 128);
      ctx.lineTo(W - 64, bandTop + 128);
      ctx.stroke();

      // Right-aligned badge (auto-fitted)
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      fitSingleLineFont(ctx, headerBadge, 'bold', 28, 19, 'monospace', 340);
      const badgeWidth = ctx.measureText(headerBadge).width;
      ctx.fillText(headerBadge, W - 64, bandTop + 190);

      // Left-aligned title + subtitle auto-fitted to available space
      const fullHeaderTitle = `${equipmentCategoryTitle} · MHKN`;
      const maxTitleWidth = Math.max(460, W - 128 - badgeWidth - 32);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      fitSingleLineFont(ctx, fullHeaderTitle, 'bold', 42, 24, 'sans-serif', maxTitleWidth);
      ctx.fillText(fullHeaderTitle, 64, bandTop + 190);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      fitSingleLineFont(
        ctx,
        'Mayapada Hospital Kuningan · Health Safety Environment',
        '600',
        23,
        18,
        'sans-serif',
        W - 128
      );
      ctx.fillText(
        'Mayapada Hospital Kuningan · Health Safety Environment',
        64,
        bandTop + 236
      );

      // 3. Large Dominant Square QR Code in the center of the white canvas
      const qrSize = 800;
      const qrX = (W - qrSize) / 2;
      const qrY = bandTop + bandH + 46;

      drawRoundedRect(ctx, qrX - 22, qrY - 22, qrSize + 44, qrSize + 44, 24);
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
      drawRoundedRect(ctx, W / 2 - 360, qrY + qrSize + 40, 720, 64, 14);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      fitSingleLineFont(ctx, barcodeValue, 'bold', 34, 20, 'monospace', 680);
      ctx.fillText(barcodeValue, W / 2, qrY + qrSize + 84);

      // Subtle divider line
      const dividerY = qrY + qrSize + 138;
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(72, dividerY);
      ctx.lineTo(W - 72, dividerY);
      ctx.stroke();

      // 4. Clean Unit Identity & Info Lines (auto-fitted so zero clipping)
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0F172A';
      fitSingleLineFont(ctx, unitCode, 'bold', 58, 32, 'monospace', W - 152);
      ctx.fillText(unitCode, 76, dividerY + 76);

      ctx.fillStyle = palette.accentHex;
      const locationStr = unitSubLocation
        ? `${unitPrimaryLocation} · ${unitSubLocation}`
        : unitPrimaryLocation;
      fitSingleLineFont(ctx, locationStr, 'bold', 33, 20, 'sans-serif', W - 152);
      ctx.fillText(locationStr, 76, dividerY + 132);

      // Clean Metadata Rows (2 columns, auto-fitted — Inspeksi Terakhir excluded)
      const colLeftX = 76;
      const colRightX = W / 2 + 24;
      const maxColWidth = W / 2 - 110;
      visibleMetadata.forEach((item, idx) => {
        const x = idx % 2 === 0 ? colLeftX : colRightX;
        const y = dividerY + 206 + Math.floor(idx / 2) * 86;

        ctx.fillStyle = '#64748B';
        ctx.font = '600 22px sans-serif';
        ctx.fillText(item.label, x, y);

        ctx.fillStyle = '#0F172A';
        fitSingleLineFont(ctx, item.value, 'bold', 27, 18, 'sans-serif', maxColWidth);
        ctx.fillText(item.value, x, y + 36);
      });

      const link = document.createElement('a');
      link.download = `kartu-barcode-${downloadFileSlug}.png`;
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
      aria-label={`Kartu Barcode ${unitCode}`}
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl my-auto overflow-hidden">
        {/* Modal Header */}
        <div className="no-print px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <QrCode className="w-5 h-5 shrink-0" style={{ color: palette.borderHex }} />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold" style={{ color: palette.borderHex }}>
                Barcode ({palette.colorName})
              </p>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white leading-snug">
                {unitCode} — {unitPrimaryLocation}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal Barcode"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Portrait Card with White Logo Mayapada + White Logo K3 inside Colored Header + LARGE QR Code */}
          <div className="flex justify-center barcode-a4-print-root">
            <div className="print-only-sheet barcode-a4-print-card a6-mika-print-card w-full max-w-[396px] aspect-[210/297] rounded-xl border-2 border-slate-300 bg-white text-slate-900 overflow-hidden shadow-sm flex flex-col">
              {/* Unified Colored Gradient Header: White Logos (Mayapada + K3) + Title */}
              <div
                className={`barcode-a4-header bg-gradient-to-r ${palette.headerGradientClass} px-4 pt-3 pb-3.5 text-white space-y-2.5`}
              >
                {/* White Brand Logos Inside Colored Header */}
                <div className="barcode-a4-logo-row flex items-center justify-between gap-3 pb-2 border-b border-white/20">
                  <img
                    src={OFFICIAL_MAYAPADA_DARK_LOGO_URL}
                    alt="Logo Mayapada Hospital"
                    className="barcode-a4-logo-mayapada h-7 w-auto max-w-[155px] object-contain"
                  />
                  <K3LogoMark white className="barcode-a4-logo-k3 w-8 h-8 shrink-0" />
                </div>

                {/* Equipment Title + Badge — Zero Clipping */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <span className="barcode-a4-icon shrink-0 mt-0.5">{icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="barcode-a4-title font-display font-bold text-[11.5px] leading-tight tracking-wide uppercase break-words">
                        {equipmentCategoryTitle} · MHKN
                      </p>
                      <p className="barcode-a4-subtitle text-[9.5px] text-white/85 leading-tight mt-0.5">
                        Mayapada Hospital Kuningan · HSE
                      </p>
                    </div>
                  </div>
                  <span className="barcode-a4-badge font-mono text-[9.5px] font-semibold opacity-95 shrink-0 text-right leading-tight max-w-[118px] break-words">
                    {headerBadge}
                  </span>
                </div>
              </div>

              {/* Airy White Body: Big Scannable QR Code + Complete Info */}
              <div className="barcode-a4-body p-4 flex-1 flex flex-col justify-between gap-3">
                {/* LARGE Dominant QR Code */}
                <div className="barcode-a4-qr-section flex flex-col items-center justify-center flex-1">
                  <div className="barcode-a4-qr-frame rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR Code ${unitCode}`}
                        className="barcode-a4-qr-img w-56 h-56 sm:w-60 sm:h-60 object-contain"
                      />
                    ) : (
                      <div className="barcode-a4-qr-img w-56 h-56 sm:w-60 sm:h-60 flex items-center justify-center text-xs text-slate-400">
                        Menyiapkan QR...
                      </div>
                    )}
                  </div>
                  <p className="barcode-a4-code-pill mt-2.5 inline-block font-mono text-[11.5px] font-bold text-slate-800 bg-slate-100 border border-slate-200 rounded px-3 py-0.5 break-all text-center">
                    {barcodeValue}
                  </p>
                </div>

                {/* Clean Horizontal Divider + Full Info Block */}
                <div className="barcode-a4-info border-t border-slate-200 pt-3 space-y-2">
                  <div>
                    <p className="barcode-a4-unit-code font-mono text-lg sm:text-xl font-bold text-slate-900 leading-tight break-words">
                      {unitCode}
                    </p>
                    <p
                      className="barcode-a4-location text-xs font-bold leading-snug mt-0.5 break-words"
                      style={{ color: palette.accentHex }}
                    >
                      {unitSubLocation
                        ? `${unitPrimaryLocation} · ${unitSubLocation}`
                        : unitPrimaryLocation}
                    </p>
                  </div>

                  <div className="barcode-a4-meta-grid grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                    {visibleMetadata.map((item) => (
                      <div key={item.label} className="min-w-0">
                        <span className="barcode-a4-meta-label text-[9.5px] text-slate-500 block leading-tight">
                          {item.label}
                        </span>
                        <span className="barcode-a4-meta-value font-semibold text-slate-800 leading-snug break-words block">
                          {item.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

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
                onClick={handlePrintBarcode}
                className="min-h-[38px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak</span>
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadCardPng}
                className={`min-h-[38px] px-4 rounded-lg ${palette.primaryButtonClass} disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloading ? 'Menyiapkan...' : 'Unduh Kartu (PNG)'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
