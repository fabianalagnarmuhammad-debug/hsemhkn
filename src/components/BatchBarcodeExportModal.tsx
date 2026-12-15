import { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  Grid2x2,
  Loader2,
  Printer,
  X,
} from 'lucide-react';
import { resolvePngLogoDataUrl } from '../utils/exportHelpers';
import { buildEquipmentQrScanUrl } from '../utils/equipmentQrUrl';
import {
  BARCODE_EQUIPMENT_THEMES,
  K3LogoMark,
  OFFICIAL_K3_LOGO_URL,
  type BarcodeEquipmentThemeKey,
} from './A6HangingBarcodeCardModal';
import { BarcodePrintPortal } from './BarcodePrintPortal';
import { OFFICIAL_MAYAPADA_DARK_LOGO_URL } from './MayapadaLogo';

export interface BatchBarcodeCardItem {
  id: string;
  equipmentCategoryTitle: string;
  headerBadge: string;
  unitCode: string;
  unitPrimaryLocation: string;
  unitSubLocation?: string;
  barcodeValue: string;
  metadataItems: { label: string; value: string }[];
}

interface BatchBarcodeExportModalProps {
  open: boolean;
  themeKey: BarcodeEquipmentThemeKey;
  categoryLabel: string;
  items: BatchBarcodeCardItem[];
  fileSlug: string;
  onClose: () => void;
}

const CARDS_PER_PAGE = 4;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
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

async function createWhiteTintedImage(src: string): Promise<HTMLCanvasElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || 256;
        const h = img.naturalHeight || 256;
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const octx = off.getContext('2d');
        if (!octx) {
          resolve(null);
          return;
        }
        octx.drawImage(img, 0, 0, w, h);
        octx.globalCompositeOperation = 'source-in';
        octx.fillStyle = '#FFFFFF';
        octx.fillRect(0, 0, w, h);
        resolve(off);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function filterCardMetadata(items: { label: string; value: string }[]) {
  return items
    .filter((m) => !/inspeksi\s*terakhir|ceklis\s*terakhir/i.test(m.label))
    .slice(0, 4);
}

/**
 * Draws a single crisp equipment barcode card onto a reusable 740x1046 canvas
 * for embedding into a 2x2 (4 cards per page) multi-page PDF.
 */
async function renderCardToCanvas(
  canvas: HTMLCanvasElement,
  item: BatchBarcodeCardItem,
  themeKey: BarcodeEquipmentThemeKey,
  qrDataUrl: string,
  mayapadaImg: HTMLImageElement | null,
  whiteK3Canvas: HTMLCanvasElement | null
): Promise<string> {
  const palette = BARCODE_EQUIPMENT_THEMES[themeKey];
  const W = canvas.width; // 740
  const H = canvas.height; // 1046
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const visibleMetadata = filterCardMetadata(item.metadataItems);

  // Clean white background + crisp outer border (matches 4-up printable card sheet)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, W - 5, H - 5);

  // Equipment-colored gradient header containing White Mayapada Logo + White K3 Logo + Title
  const bandX = 6;
  const bandY = 6;
  const bandW = W - 12;
  const bandH = 166;
  const grad = ctx.createLinearGradient(bandX, bandY, bandX + bandW, bandY + bandH);
  grad.addColorStop(0, palette.gradientStops[0]);
  grad.addColorStop(0.55, palette.gradientStops[1]);
  grad.addColorStop(1, palette.gradientStops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(bandX, bandY, bandW, bandH);

  // Top row inside colored header: White Mayapada Logo (left) + White K3 Logo (right)
  if (mayapadaImg) {
    const targetH = 50;
    const ratio = mayapadaImg.naturalWidth / Math.max(1, mayapadaImg.naturalHeight);
    const targetW = Math.min(235, targetH * ratio);
    ctx.drawImage(mayapadaImg, 28, bandY + 14, targetW, targetH);
  }

  if (whiteK3Canvas) {
    const k3H = 54;
    const k3Ratio = whiteK3Canvas.width / Math.max(1, whiteK3Canvas.height);
    const k3W = k3H * k3Ratio;
    ctx.drawImage(whiteK3Canvas, W - 28 - k3W, bandY + 12, k3W, k3H);
  }

  // Translucent divider inside header
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(28, bandY + 76);
  ctx.lineTo(W - 28, bandY + 76);
  ctx.stroke();

  // Right-aligned badge (auto-fitted)
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  fitSingleLineFont(ctx, item.headerBadge, 'bold', 18, 12, 'monospace', 220);
  const badgeW = ctx.measureText(item.headerBadge).width;
  ctx.fillText(item.headerBadge, W - 28, bandY + 114);

  // Left-aligned title + subtitle (auto-fitted so zero clipping)
  const fullTitle = `${item.equipmentCategoryTitle} · MHKN`;
  const maxTitleW = Math.max(280, W - 56 - badgeW - 18);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  fitSingleLineFont(ctx, fullTitle, 'bold', 26, 15, 'sans-serif', maxTitleW);
  ctx.fillText(fullTitle, 28, bandY + 114);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  fitSingleLineFont(
    ctx,
    'Mayapada Hospital Kuningan · Health Safety Environment',
    '600',
    14,
    11,
    'sans-serif',
    W - 56
  );
  ctx.fillText(
    'Mayapada Hospital Kuningan · Health Safety Environment',
    28,
    bandY + 144
  );

  // Centered dominant scannable QR Code
  const qrSize = 468;
  const qrX = (W - qrSize) / 2;
  const qrY = bandY + bandH + 26;

  drawRoundedRect(ctx, qrX - 14, qrY - 14, qrSize + 28, qrSize + 28, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();

  const qrImg = await loadImageElement(qrDataUrl);
  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  }

  // Monospace Barcode Pill directly below QR
  const pillW = 460;
  const pillH = 40;
  const pillY = qrY + qrSize + 24;
  drawRoundedRect(ctx, (W - pillW) / 2, pillY, pillW, pillH, 10);
  ctx.fillStyle = '#F1F5F9';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F172A';
  fitSingleLineFont(ctx, item.barcodeValue, 'bold', 21, 13, 'monospace', pillW - 28);
  ctx.fillText(item.barcodeValue, W / 2, pillY + 27);

  // Divider line
  const dividerY = pillY + pillH + 22;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, dividerY);
  ctx.lineTo(W - 32, dividerY);
  ctx.stroke();

  // Unit Code + Primary/Sub Location
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  fitSingleLineFont(ctx, item.unitCode, 'bold', 36, 20, 'monospace', W - 68);
  ctx.fillText(item.unitCode, 34, dividerY + 46);

  ctx.fillStyle = palette.accentHex;
  const locText = item.unitSubLocation
    ? `${item.unitPrimaryLocation} · ${item.unitSubLocation}`
    : item.unitPrimaryLocation;
  fitSingleLineFont(ctx, locText, 'bold', 20, 13, 'sans-serif', W - 68);
  ctx.fillText(locText, 34, dividerY + 78);

  // 2-Column Metadata Grid
  const colLeftX = 34;
  const colRightX = W / 2 + 12;
  const maxColW = W / 2 - 54;
  visibleMetadata.forEach((meta, idx) => {
    const x = idx % 2 === 0 ? colLeftX : colRightX;
    const y = dividerY + 122 + Math.floor(idx / 2) * 54;

    ctx.fillStyle = '#64748B';
    ctx.font = '600 13px sans-serif';
    ctx.fillText(meta.label, x, y);

    ctx.fillStyle = '#0F172A';
    fitSingleLineFont(ctx, meta.value || '-', 'bold', 17, 11, 'sans-serif', maxColW);
    ctx.fillText(meta.value || '-', x, y + 22);
  });

  return canvas.toDataURL('image/jpeg', 0.93);
}

export function BatchBarcodeExportModal({
  open,
  themeKey,
  categoryLabel,
  items,
  fileSlug,
  onClose,
}: BatchBarcodeExportModalProps) {
  const palette = BARCODE_EQUIPMENT_THEMES[themeKey];
  const [currentPage, setCurrentPage] = useState(0);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [exportingPdf, setExportingPdf] = useState(false);
  const [preparingPrint, setPreparingPrint] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [printAllReady, setPrintAllReady] = useState(false);

  const pages = useMemo(() => {
    const chunked: BatchBarcodeCardItem[][] = [];
    for (let i = 0; i < items.length; i += CARDS_PER_PAGE) {
      chunked.push(items.slice(i, i + CARDS_PER_PAGE));
    }
    return chunked;
  }, [items]);

  const totalPages = Math.max(1, pages.length);
  const safePage = Math.min(currentPage, totalPages - 1);
  const visiblePageItems = pages[safePage] ?? [];

  // Reset pagination when modal opens or item list changes
  useEffect(() => {
    if (open) {
      setCurrentPage(0);
      setPrintAllReady(false);
    }
  }, [open, items.length, themeKey]);

  // Generate QR codes lazily for the currently viewed 4-card page so preview opens instantaneously
  useEffect(() => {
    if (!open || visiblePageItems.length === 0) return;
    let cancelled = false;
    const missing = visiblePageItems.filter((it) => !qrMap[it.id]);
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (it) => {
        const urlPayload = buildEquipmentQrScanUrl(themeKey, it.barcodeValue);
        const dataUrl = await QRCode.toDataURL(urlPayload, {
          width: 460,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: palette.qrDarkHex, light: '#FFFFFF' },
        });
        return [it.id, dataUrl] as const;
      })
    )
      .then((entries) => {
        if (!cancelled) {
          setQrMap((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
        }
      })
      .catch(() => {
        // ignore QR generation errors
      });

    return () => {
      cancelled = true;
    };
  }, [open, visiblePageItems, qrMap, themeKey, palette.qrDarkHex]);

  if (!open) return null;

  const handleDownloadPdf = async () => {
    if (items.length === 0 || exportingPdf) return;
    setExportingPdf(true);
    setProgress({ done: 0, total: items.length });

    try {
      const [mayapadaDataUrl, whiteK3Canvas] = await Promise.all([
        resolvePngLogoDataUrl(OFFICIAL_MAYAPADA_DARK_LOGO_URL),
        createWhiteTintedImage(OFFICIAL_K3_LOGO_URL),
      ]);
      const mayapadaImg = mayapadaDataUrl ? await loadImageElement(mayapadaDataUrl) : null;

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const marginX = 8;
      const marginY = 8;
      const gapX = 5;
      const gapY = 5;
      const cardW = (210 - marginX * 2 - gapX) / 2; // 94.5 mm
      const cardH = (297 - marginY * 2 - gapY) / 2; // 138 mm

      const canvas = document.createElement('canvas');
      canvas.width = 740;
      canvas.height = 1046;

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const slot = i % CARDS_PER_PAGE;
        if (i > 0 && slot === 0) {
          pdf.addPage();
        }

        const urlPayload = buildEquipmentQrScanUrl(themeKey, item.barcodeValue);
        const qrDataUrl =
          qrMap[item.id] ||
          (await QRCode.toDataURL(urlPayload, {
            width: 460,
            margin: 1,
            errorCorrectionLevel: 'M',
            color: { dark: palette.qrDarkHex, light: '#FFFFFF' },
          }));

        const cardImg = await renderCardToCanvas(
          canvas,
          item,
          themeKey,
          qrDataUrl,
          mayapadaImg,
          whiteK3Canvas
        );

        const col = slot % 2;
        const row = Math.floor(slot / 2);
        const x = marginX + col * (cardW + gapX);
        const y = marginY + row * (cardH + gapY);

        if (cardImg) {
          pdf.addImage(cardImg, 'JPEG', x, y, cardW, cardH, undefined, 'FAST');
        }

        setProgress({ done: i + 1, total: items.length });

        // Yield every 4 cards to keep browser UI responsive
        if (slot === CARDS_PER_PAGE - 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 0));
        }
      }

      const today = new Date().toISOString().slice(0, 10);
      pdf.save(`Barcode-${fileSlug}-${today}.pdf`);
    } finally {
      setExportingPdf(false);
      setProgress(null);
    }
  };

  const handlePrintAll = async () => {
    if (items.length === 0 || preparingPrint) return;
    setPreparingPrint(true);
    setProgress({ done: 0, total: items.length });

    try {
      const nextMap: Record<string, string> = { ...qrMap };
      for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        if (!nextMap[it.id]) {
          const urlPayload = buildEquipmentQrScanUrl(themeKey, it.barcodeValue);
          nextMap[it.id] = await QRCode.toDataURL(urlPayload, {
            width: 420,
            margin: 1,
            errorCorrectionLevel: 'M',
            color: { dark: palette.qrDarkHex, light: '#FFFFFF' },
          });
        }
        if ((i + 1) % 8 === 0 || i === items.length - 1) {
          setProgress({ done: i + 1, total: items.length });
          await new Promise((resolve) => window.setTimeout(resolve, 0));
        }
      }
      setQrMap(nextMap);
      setPrintAllReady(true);

      // Give React + browser one frame to paint all QR images into BarcodePrintPortal before window.print()
      await new Promise((resolve) => window.setTimeout(resolve, 140));
      window.print();
    } finally {
      setPreparingPrint(false);
      setProgress(null);
    }
  };

  const renderSheetCard = (item: BatchBarcodeCardItem, compactForPrint = false) => {
    const visibleMeta = filterCardMetadata(item.metadataItems);
    const qrSrc = qrMap[item.id];
    const locationStr = item.unitSubLocation
      ? `${item.unitPrimaryLocation} · ${item.unitSubLocation}`
      : item.unitPrimaryLocation;

    return (
      <div
        key={item.id}
        className={`barcode-batch-4up-card bg-white text-slate-900 border-[1.5px] border-slate-900 overflow-hidden flex flex-col ${
          compactForPrint ? '' : 'rounded-sm shadow-2xs'
        }`}
      >
        {/* Colored Gradient Header with White Mayapada + White K3 Logos */}
        <div
          className={`barcode-batch-header bg-gradient-to-r ${palette.headerGradientClass} px-2.5 pt-1.5 pb-2 text-white shrink-0`}
        >
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/25">
            <img
              src={OFFICIAL_MAYAPADA_DARK_LOGO_URL}
              alt="Logo Mayapada Hospital"
              className="barcode-batch-logo-mayapada h-4 w-auto max-w-[92px] object-contain"
            />
            <K3LogoMark white className="barcode-batch-logo-k3 w-4.5 h-4.5 shrink-0" />
          </div>
          <div className="flex items-start justify-between gap-1.5 pt-1">
            <div className="min-w-0 flex-1">
              <p className="barcode-batch-title font-display font-bold text-[8.5px] leading-tight uppercase tracking-wide truncate">
                {item.equipmentCategoryTitle} · MHKN
              </p>
              <p className="barcode-batch-subtitle text-[6.5px] text-white/85 leading-tight truncate">
                Mayapada Hospital Kuningan · HSE
              </p>
            </div>
            <span className="barcode-batch-badge font-mono text-[7px] font-semibold opacity-95 shrink-0 text-right leading-tight max-w-[82px] truncate">
              {item.headerBadge}
            </span>
          </div>
        </div>

        {/* Body: QR Code + Barcode Pill + Unit Details */}
        <div className="barcode-batch-body p-2.5 flex-1 flex flex-col justify-between gap-1.5 min-h-0">
          <div className="flex-1 flex flex-col items-center justify-center min-h-0">
            <div className="barcode-batch-qr-frame rounded-md border border-slate-300 bg-white p-1.5">
              {qrSrc ? (
                <img
                  src={qrSrc}
                  alt={`QR ${item.unitCode}`}
                  className="barcode-batch-qr-img w-32 h-32 sm:w-36 sm:h-36 object-contain"
                />
              ) : (
                <div className="barcode-batch-qr-img w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center text-[10px] text-slate-400">
                  Menyiapkan QR...
                </div>
              )}
            </div>
            <div className="barcode-batch-code-pill mt-1.5 px-2.5 py-0.5 rounded border border-slate-300 bg-slate-100 font-mono text-[8.5px] font-bold text-slate-900 tracking-wide max-w-full truncate">
              {item.barcodeValue}
            </div>
          </div>

          <div className="barcode-batch-info pt-1.5 border-t border-slate-200 shrink-0">
            <p className="barcode-batch-unit-code font-mono font-bold text-[12px] text-slate-900 leading-tight truncate">
              {item.unitCode}
            </p>
            <p
              className="barcode-batch-location text-[8.5px] font-semibold leading-tight mt-0.5 truncate"
              style={{ color: palette.accentHex }}
            >
              {locationStr}
            </p>
            <div className="barcode-batch-meta-grid grid grid-cols-2 gap-x-2 gap-y-1 mt-1.5">
              {visibleMeta.map((meta) => (
                <div key={meta.label} className="min-w-0">
                  <p className="barcode-batch-meta-label text-[6.5px] text-slate-500 font-medium leading-tight truncate">
                    {meta.label}
                  </p>
                  <p className="barcode-batch-meta-value text-[8px] font-semibold text-slate-900 leading-tight truncate">
                    {meta.value || '-'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto no-print"
        onClick={onClose}
      >
        <div
          className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[94vh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Top Bar */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl bg-gradient-to-br ${palette.headerGradientClass} text-white flex items-center justify-center shrink-0`}
              >
                <Grid2x2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                  Export Semua Barcode {categoryLabel}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {items.length} barcode · {totalPages} halaman · 4 barcode per halaman (2 × 2)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exportingPdf || preparingPrint || items.length === 0}
                onClick={handleDownloadPdf}
                className={`min-h-[38px] px-3.5 rounded-lg ${palette.primaryButtonClass} text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60`}
              >
                {exportingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                <span>
                  {exportingPdf && progress
                    ? `Membuat PDF (${progress.done}/${progress.total})...`
                    : 'Unduh PDF (4/Halaman)'}
                </span>
              </button>

              <button
                type="button"
                disabled={exportingPdf || preparingPrint || items.length === 0}
                onClick={handlePrintAll}
                className="min-h-[38px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {preparingPrint ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Printer className="w-3.5 h-3.5" />
                )}
                <span>
                  {preparingPrint && progress
                    ? `Menyiapkan (${progress.done}/${progress.total})...`
                    : 'Cetak Semua'}
                </span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Progress Bar while exporting PDF or preparing Print */}
          {progress && (
            <div className="px-5 py-2 bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                <span>
                  {exportingPdf
                    ? 'Merender halaman PDF (4 barcode per halaman)...'
                    : 'Menyiapkan seluruh halaman cetak...'}
                </span>
                <span className="font-mono font-bold">
                  {progress.done} / {progress.total} ({Math.round((progress.done / Math.max(1, progress.total)) * 100)}%)
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%`,
                    backgroundColor: palette.accentHex,
                  }}
                />
              </div>
            </div>
          )}

          {/* Page Navigation Bar */}
          <div className="px-4 sm:px-5 py-2.5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Pratinjau Halaman{' '}
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {safePage + 1} / {totalPages}
              </span>{' '}
              <span className="text-slate-400">
                (Menampilkan barcode #{safePage * CARDS_PER_PAGE + 1}–
                {Math.min((safePage + 1) * CARDS_PER_PAGE, items.length)} dari {items.length})
              </span>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </button>
                <select
                  value={safePage}
                  onChange={(e) => setCurrentPage(Number(e.target.value))}
                  aria-label="Pilih halaman pratinjau"
                  className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-semibold text-slate-800 dark:text-slate-100"
                >
                  {pages.map((_, idx) => (
                    <option key={idx} value={idx}>
                      Hal. {idx + 1}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Live 4-Up Sheet Preview */}
          <div className="p-4 sm:p-6 bg-slate-200/80 dark:bg-slate-950/90 overflow-y-auto flex-1 flex justify-center">
            {items.length === 0 ? (
              <div className="text-center py-14 text-sm text-slate-500 dark:text-slate-400">
                Belum ada unit {categoryLabel} yang tersedia untuk diekspor.
              </div>
            ) : (
              <div className="w-full max-w-[660px] aspect-[210/297] bg-white shadow-xl border border-slate-300 p-4 sm:p-5 grid grid-cols-2 grid-rows-2 gap-3 sm:gap-4 shrink-0 self-start">
                {visiblePageItems.map((item) => renderSheetCard(item, false))}
              </div>
            )}
          </div>

          {/* Footer Quick Action */}
          <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Setiap QR dapat langsung dipindai via kamera HP untuk membuka kartu ceklis unit terkait.
            </span>
            <button
              type="button"
              disabled={exportingPdf || preparingPrint || items.length === 0}
              onClick={handleDownloadPdf}
              className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Simpan PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated multi-page 4-per-page print portal rendered at document.body */}
      {printAllReady && pages.length > 0 && (
        <BarcodePrintPortal active={printAllReady}>
          {pages.map((pageItems, pageIdx) => (
            <div
              key={pageIdx}
              className={`barcode-batch-4up-page ${
                pageIdx === pages.length - 1 ? 'barcode-batch-4up-page-last' : ''
              }`}
            >
              {pageItems.map((item) => renderSheetCard(item, true))}
            </div>
          ))}
        </BarcodePrintPortal>
      )}
    </>
  );
}
