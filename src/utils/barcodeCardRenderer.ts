import QRCode from 'qrcode';
import { resolvePngLogoDataUrl } from './exportHelpers';
import { buildEquipmentQrScanUrl } from './equipmentQrUrl';
import {
  BARCODE_EQUIPMENT_THEMES,
  OFFICIAL_K3_LOGO_URL,
  type BarcodeEquipmentThemeKey,
} from '../components/A6HangingBarcodeCardModal';
import { OFFICIAL_MAYAPADA_DARK_LOGO_URL } from '../components/MayapadaLogo';

export interface EquipmentBarcodeRenderInput {
  themeKey: BarcodeEquipmentThemeKey;
  equipmentCategoryTitle: string;
  headerBadge: string;
  unitCode: string;
  unitPrimaryLocation: string;
  unitSubLocation?: string;
  barcodeValue: string;
  metadataItems: { label: string; value: string }[];
  variant: 'single' | 'batch';
}

export interface TpsPosterRenderInput {
  variant: 'domestic' | 'b3';
  targetUrl: string;
  customLogoUrl?: string | null;
}

/**
 * Exact print page dimensions in mm:
 * - A4 portrait: 210mm × 296mm (296mm avoids 1px trailing blank page across browsers)
 * - Uniform safe page margin: 8mm
 * - Single card printable box: 194mm × 280mm (ratio 0.69286)
 * - Batch 2×2 card slot (with 5mm gap): 94.5mm × 137.5mm (ratio 0.68727)
 */
export const BARCODE_SINGLE_CANVAS_WIDTH = 1240;
export const BARCODE_SINGLE_CANVAS_HEIGHT = 1790;
export const BARCODE_BATCH_CANVAS_WIDTH = 760;
export const BARCODE_BATCH_CANVAS_HEIGHT = 1106;

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
let whiteK3CanvasPromise: Promise<HTMLCanvasElement | null> | null = null;

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getCachedLogoImage(srcUrl: string): Promise<HTMLImageElement | null> {
  const cached = imageCache.get(srcUrl);
  if (cached) return cached;
  const promise = resolvePngLogoDataUrl(srcUrl)
    .then((dataUrl) => (dataUrl ? loadImageElement(dataUrl) : null))
    .catch(() => null);
  imageCache.set(srcUrl, promise);
  return promise;
}

function getCachedWhiteK3Canvas(): Promise<HTMLCanvasElement | null> {
  if (whiteK3CanvasPromise) return whiteK3CanvasPromise;
  whiteK3CanvasPromise = resolvePngLogoDataUrl(OFFICIAL_K3_LOGO_URL)
    .then((dataUrl) => {
      if (!dataUrl) return null;
      return loadImageElement(dataUrl).then((img) => {
        if (!img) return null;
        const w = Math.max(1, img.naturalWidth || 256);
        const h = Math.max(1, img.naturalHeight || 256);
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const offCtx = off.getContext('2d');
        if (!offCtx) return null;
        offCtx.drawImage(img, 0, 0, w, h);
        offCtx.globalCompositeOperation = 'source-in';
        offCtx.fillStyle = '#FFFFFF';
        offCtx.fillRect(0, 0, w, h);
        return off;
      });
    })
    .catch(() => null);
  return whiteK3CanvasPromise;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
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
    size -= 0.75;
  }
  ctx.font = `${weight} ${minSize}px ${family}`;
  return minSize;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        const rest = words.slice(i).join(' ');
        current = rest;
        break;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function wrapBreakAllLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const lines: string[] = [];
  let current = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = current + ch;
    if (ctx.measureText(next).width <= maxWidth || current.length === 0) {
      current = next;
    } else {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines - 1) {
        let rest = text.slice(i);
        while (rest.length > 3 && ctx.measureText(`${rest}…`).width > maxWidth) {
          rest = rest.slice(0, -1);
        }
        lines.push(rest.length < text.slice(i).length ? `${rest}…` : rest);
        return lines;
      }
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

export function filterPrintableCardMetadata(
  items: { label: string; value: string }[]
): { label: string; value: string }[] {
  return items
    .filter((m) => !/inspeksi\s*terakhir|ceklis\s*terakhir/i.test(m.label))
    .slice(0, 4);
}

/**
 * Renders an exact canonical equipment barcode card bitmap used identically for:
 * - On-screen preview
 * - Browser Print (via BarcodePrintPortal)
 * - Single PNG download / 4-up PDF export
 *
 * Rendering to a single canonical bitmap guarantees 100% pixel parity between preview
 * and print, and ensures full-color gradient headers and white logos always print even
 * when browser "Background graphics" is disabled.
 */
export async function renderEquipmentBarcodeCardImage(
  input: EquipmentBarcodeRenderInput,
  reusableCanvas?: HTMLCanvasElement
): Promise<string> {
  const palette = BARCODE_EQUIPMENT_THEMES[input.themeKey];
  const isBatch = input.variant === 'batch';
  const W = isBatch ? BARCODE_BATCH_CANVAS_WIDTH : BARCODE_SINGLE_CANVAS_WIDTH;
  const H = isBatch ? BARCODE_BATCH_CANVAS_HEIGHT : BARCODE_SINGLE_CANVAS_HEIGHT;
  const s = W / BARCODE_SINGLE_CANVAS_WIDTH;

  const canvas = reusableCanvas ?? document.createElement('canvas');
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const qrPayload = buildEquipmentQrScanUrl(input.themeKey, input.barcodeValue);
  const [mayapadaImg, whiteK3Canvas, qrDataUrl] = await Promise.all([
    getCachedLogoImage(OFFICIAL_MAYAPADA_DARK_LOGO_URL),
    getCachedWhiteK3Canvas(),
    QRCode.toDataURL(qrPayload, {
      width: isBatch ? 520 : 860,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: palette.qrDarkHex, light: '#FFFFFF' },
    }),
  ]);
  const qrImg = await loadImageElement(qrDataUrl);

  const visibleMetadata = filterPrintableCardMetadata(input.metadataItems);
  const sansFont = '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  // 1. White base + crisp outer border frame
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  const frameInset = isBatch ? 3 : 4;
  const frameRadius = isBatch ? 8 : 26;
  const frameBorderWidth = isBatch ? 5 : 5;
  const frameBorderColor = isBatch ? '#0F172A' : '#CBD5E1';

  drawRoundedRect(
    ctx,
    frameInset,
    frameInset,
    W - frameInset * 2,
    H - frameInset * 2,
    frameRadius
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Clip inner card content so header corners sit cleanly inside outer frame
  ctx.save();
  drawRoundedRect(
    ctx,
    frameInset + frameBorderWidth / 2,
    frameInset + frameBorderWidth / 2,
    W - (frameInset + frameBorderWidth / 2) * 2,
    H - (frameInset + frameBorderWidth / 2) * 2,
    Math.max(2, frameRadius - 2)
  );
  ctx.clip();

  // 2. Unified Equipment-Colored Gradient Header with White Mayapada & White K3 Logos
  const innerLeft = frameInset + frameBorderWidth / 2;
  const innerTop = frameInset + frameBorderWidth / 2;
  const innerW = W - innerLeft * 2;
  const padX = Math.round(52 * s);
  const bandH = Math.round(274 * s);

  const grad = ctx.createLinearGradient(innerLeft, innerTop, innerLeft + innerW, innerTop + bandH);
  grad.addColorStop(0, palette.gradientStops[0]);
  grad.addColorStop(0.55, palette.gradientStops[1]);
  grad.addColorStop(1, palette.gradientStops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(innerLeft, innerTop, innerW, bandH);

  // Top row INSIDE colored header: White Mayapada Logo (left) + White K3 Logo (right)
  if (mayapadaImg) {
    const targetH = Math.round(80 * s);
    const ratio = mayapadaImg.naturalWidth / Math.max(1, mayapadaImg.naturalHeight);
    const targetW = Math.min(Math.round(380 * s), targetH * ratio);
    ctx.drawImage(mayapadaImg, innerLeft + padX, innerTop + Math.round(24 * s), targetW, targetH);
  }

  if (whiteK3Canvas) {
    const k3H = Math.round(86 * s);
    const k3Ratio = whiteK3Canvas.width / Math.max(1, whiteK3Canvas.height);
    const k3W = k3H * k3Ratio;
    ctx.drawImage(
      whiteK3Canvas,
      innerLeft + innerW - padX - k3W,
      innerTop + Math.round(20 * s),
      k3W,
      k3H
    );
  }

  // Translucent white divider inside header
  const headerDividerY = innerTop + Math.round(126 * s);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = Math.max(1.5, 2 * s);
  ctx.beginPath();
  ctx.moveTo(innerLeft + padX, headerDividerY);
  ctx.lineTo(innerLeft + innerW - padX, headerDividerY);
  ctx.stroke();

  // Right-aligned badge (auto-fitted)
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  fitSingleLineFont(
    ctx,
    input.headerBadge,
    '700',
    28 * s,
    17 * s,
    monoFont,
    340 * s
  );
  const badgeW = ctx.measureText(input.headerBadge).width;
  ctx.fillText(input.headerBadge, innerLeft + innerW - padX, innerTop + Math.round(188 * s));

  // Left-aligned category title + subtitle (auto-fitted, zero clipping)
  const fullTitle = `${input.equipmentCategoryTitle.toUpperCase()} · MHKN`;
  const maxTitleW = Math.max(420 * s, innerW - padX * 2 - badgeW - 28 * s);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  fitSingleLineFont(ctx, fullTitle, '800', 40 * s, 22 * s, sansFont, maxTitleW);
  ctx.fillText(fullTitle, innerLeft + padX, innerTop + Math.round(188 * s));

  ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
  const subtitleText = 'Mayapada Hospital Kuningan · Health Safety Environment';
  fitSingleLineFont(ctx, subtitleText, '600', 23 * s, 15 * s, sansFont, innerW - padX * 2);
  ctx.fillText(subtitleText, innerLeft + padX, innerTop + Math.round(236 * s));

  // 3. Bottom Unit Identity & Metadata Block (anchored cleanly from bottom edge)
  const metaRows = Math.max(1, Math.ceil(visibleMetadata.length / 2));
  const bottomMargin = Math.round(46 * s);
  const metaRowHeight = Math.round(86 * s);
  const unitHeaderBlockH = Math.round(156 * s); // divider -> unitCode -> location -> gap
  const infoSectionHeight = unitHeaderBlockH + metaRows * metaRowHeight;
  const dividerY = H - bottomMargin - infoSectionHeight;

  // Divider line above unit info
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = Math.max(2, 3 * s);
  ctx.beginPath();
  ctx.moveTo(innerLeft + padX, dividerY);
  ctx.lineTo(innerLeft + innerW - padX, dividerY);
  ctx.stroke();

  // Unit Code
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  fitSingleLineFont(ctx, input.unitCode, '800', 56 * s, 28 * s, monoFont, innerW - padX * 2);
  ctx.fillText(input.unitCode, innerLeft + padX, dividerY + Math.round(74 * s));

  // Unit Primary & Sub Location
  const locationStr = input.unitSubLocation
    ? `${input.unitPrimaryLocation} · ${input.unitSubLocation}`
    : input.unitPrimaryLocation;
  ctx.fillStyle = palette.accentHex;
  fitSingleLineFont(ctx, locationStr, '700', 31 * s, 18 * s, sansFont, innerW - padX * 2);
  ctx.fillText(locationStr, innerLeft + padX, dividerY + Math.round(126 * s));

  // 2-Column Metadata Grid (Inspeksi Terakhir excluded)
  const colLeftX = innerLeft + padX;
  const colRightX = W / 2 + Math.round(18 * s);
  const maxColW = W / 2 - padX - Math.round(32 * s);
  visibleMetadata.forEach((meta, idx) => {
    const x = idx % 2 === 0 ? colLeftX : colRightX;
    const rowY = dividerY + Math.round(186 * s) + Math.floor(idx / 2) * metaRowHeight;

    ctx.fillStyle = '#64748B';
    fitSingleLineFont(ctx, meta.label, '600', 21 * s, 14 * s, sansFont, maxColW);
    ctx.fillText(meta.label, x, rowY);

    ctx.fillStyle = '#0F172A';
    fitSingleLineFont(ctx, meta.value || '-', '700', 26 * s, 16 * s, sansFont, maxColW);
    ctx.fillText(meta.value || '-', x, rowY + Math.round(35 * s));
  });

  // 4. Center Zone: Dominant Scannable QR Code + Monospace Barcode Pill
  const centerTop = innerTop + bandH;
  const centerBottom = dividerY;
  const centerAvailH = Math.max(200 * s, centerBottom - centerTop);

  const pillH = Math.round(64 * s);
  const qrFramePad = Math.round(22 * s);
  const gapBetweenQrAndPill = Math.round(32 * s);
  const verticalBreathing = Math.round(52 * s);

  const maxQrByHeight = centerAvailH - verticalBreathing * 2 - qrFramePad * 2 - gapBetweenQrAndPill - pillH;
  const maxQrByWidth = innerW - padX * 2 - qrFramePad * 2 - Math.round(60 * s);
  const qrSize = Math.max(Math.round(240 * s), Math.min(Math.round(780 * s), maxQrByHeight, maxQrByWidth));

  const totalCenterContentH = qrSize + qrFramePad * 2 + gapBetweenQrAndPill + pillH;
  const blockStartY = centerTop + (centerAvailH - totalCenterContentH) / 2;
  const qrX = (W - qrSize) / 2;
  const qrY = blockStartY + qrFramePad;

  // QR outer frame
  drawRoundedRect(
    ctx,
    qrX - qrFramePad,
    qrY - qrFramePad,
    qrSize + qrFramePad * 2,
    qrSize + qrFramePad * 2,
    Math.round(24 * s)
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = Math.max(2.5, 4 * s);
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  }

  // Monospace Barcode Pill directly below QR frame
  const pillW = Math.min(innerW - padX * 2, Math.max(qrSize + qrFramePad * 2, Math.round(740 * s)));
  const pillX = (W - pillW) / 2;
  const pillY = qrY + qrSize + qrFramePad + gapBetweenQrAndPill;

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, Math.round(14 * s));
  ctx.fillStyle = '#F1F5F9';
  ctx.fill();
  ctx.lineWidth = Math.max(2, 3 * s);
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0F172A';
  fitSingleLineFont(ctx, input.barcodeValue, '700', 33 * s, 18 * s, monoFont, pillW - Math.round(44 * s));
  ctx.fillText(input.barcodeValue, W / 2, pillY + pillH / 2 + 1);

  ctx.restore();

  // Draw crisp outer frame border on top
  drawRoundedRect(
    ctx,
    frameInset,
    frameInset,
    W - frameInset * 2,
    H - frameInset * 2,
    frameRadius
  );
  ctx.lineWidth = frameBorderWidth;
  ctx.strokeStyle = frameBorderColor;
  ctx.stroke();

  return isBatch ? canvas.toDataURL('image/jpeg', 0.94) : canvas.toDataURL('image/png');
}

/**
 * Renders an exact canonical TPS QR Wall Poster (Sampah Domestik or Limbah B3)
 * at 1240×1790 (exact 194mm × 280mm A4 print ratio) so Preview, Browser Print,
 * and Downloaded Poster PDF are 100% visually identical.
 */
export async function renderTpsPosterImage(input: TpsPosterRenderInput): Promise<string> {
  const isB3 = input.variant === 'b3';
  const W = BARCODE_SINGLE_CANVAS_WIDTH;
  const H = BARCODE_SINGLE_CANVAS_HEIGHT;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const theme = isB3
    ? {
        borderColor: '#B45309',
        gradStops: ['#7C2D12', '#B45309', '#D97706'] as [string, string, string],
        qrDark: '#7C2D12',
        qrBorder: 'rgba(217, 119, 6, 0.45)',
        subtitleColor: '#FEF3C7',
        badgeText: 'TPS Limbah B3',
        titleText: 'SCAN QR UNTUK INPUT LOGBOOK LIMBAH B3 HARIAN',
        promptColor: '#7C2D12',
        promptText: 'Arahkan kamera HP ke kode QR di atas sebelum menaruh limbah B3',
        stepBg: '#FFFBEB',
        stepBorder: '#FDE68A',
        stepNumBg: '#D97706',
        footerBg: '#FFFBEB',
        footerBorder: '#FDE68A',
        footerRightColor: '#92400E',
        footerRightText: 'Logbook B3 Tanpa Kertas',
        steps: [
          { num: '1', text: 'Scan QR Code di area TPS B3' },
          { num: '2', text: 'Pilih jenis, sumber & berat (Kg)' },
          { num: '3', text: 'Isi Nama & goreskan Paraf petugas' },
          { num: '4', text: 'Simpan — otomatis masuk neraca Ton' },
        ],
      }
    : {
        borderColor: '#00356B',
        gradStops: ['#00356B', '#0054A6', '#008C45'] as [string, string, string],
        qrDark: '#00356B',
        qrBorder: 'rgba(0, 84, 166, 0.28)',
        subtitleColor: '#E0F2FE',
        badgeText: 'TPS Sampah Domestik',
        titleText: 'SCAN QR UNTUK INPUT LOG BOOK SAMPAH DOMESTIK',
        promptColor: '#00356B',
        promptText: 'Arahkan kamera HP atau pemindai QR ke kode di atas',
        stepBg: '#F8FAFC',
        stepBorder: '#E2E8F0',
        stepNumBg: '#00A651',
        footerBg: '#F1F5F9',
        footerBorder: '#E2E8F0',
        footerRightColor: '#007A3D',
        footerRightText: 'Pencatatan Harian Tanpa Kertas',
        steps: [
          { num: '1', text: 'Scan QR Code di dinding TPS' },
          { num: '2', text: 'Isi berat sampah (Kg) per lantai' },
          { num: '3', text: 'Pilih/ketik Nama & goreskan Paraf' },
          { num: '4', text: 'Klik Simpan — otomatis terekap' },
        ],
      };

  const logoSrc = input.customLogoUrl || OFFICIAL_MAYAPADA_DARK_LOGO_URL;
  const [mayapadaImg, whiteK3Canvas, qrDataUrl] = await Promise.all([
    getCachedLogoImage(logoSrc),
    getCachedWhiteK3Canvas(),
    QRCode.toDataURL(input.targetUrl, {
      width: 780,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: theme.qrDark, light: '#FFFFFF' },
    }),
  ]);
  const qrImg = await loadImageElement(qrDataUrl);

  const sansFont = '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  // White background + clipped card container
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  const frameInset = 4;
  const frameRadius = 28;
  const frameBorderWidth = 6;

  ctx.save();
  drawRoundedRect(
    ctx,
    frameInset + frameBorderWidth / 2,
    frameInset + frameBorderWidth / 2,
    W - (frameInset + frameBorderWidth / 2) * 2,
    H - (frameInset + frameBorderWidth / 2) * 2,
    frameRadius - 2
  );
  ctx.clip();

  const innerLeft = frameInset + frameBorderWidth / 2;
  const innerTop = frameInset + frameBorderWidth / 2;
  const innerW = W - innerLeft * 2;
  const innerH = H - innerTop * 2;
  const padX = 56;

  // 1. Colored Header Banner
  const headerH = 360;
  const grad = ctx.createLinearGradient(innerLeft, innerTop, innerLeft + innerW, innerTop + headerH);
  grad.addColorStop(0, theme.gradStops[0]);
  grad.addColorStop(0.55, theme.gradStops[1]);
  grad.addColorStop(1, theme.gradStops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(innerLeft, innerTop, innerW, headerH);

  // Logos inside header
  if (mayapadaImg) {
    const targetH = 82;
    const ratio = mayapadaImg.naturalWidth / Math.max(1, mayapadaImg.naturalHeight);
    const targetW = Math.min(390, targetH * ratio);
    ctx.drawImage(mayapadaImg, innerLeft + padX, innerTop + 28, targetW, targetH);
  }
  if (whiteK3Canvas) {
    const k3H = 88;
    const k3Ratio = whiteK3Canvas.width / Math.max(1, whiteK3Canvas.height);
    const k3W = k3H * k3Ratio;
    ctx.drawImage(whiteK3Canvas, innerLeft + innerW - padX - k3W, innerTop + 24, k3W, k3H);
  }

  // Translucent divider
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerLeft + padX, innerTop + 134);
  ctx.lineTo(innerLeft + innerW - padX, innerTop + 134);
  ctx.stroke();

  // Subtitle + Badge row
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = theme.subtitleColor;
  ctx.font = `700 24px ${sansFont}`;
  ctx.fillText('UNIT LINGKUNGAN & HSE', innerLeft + padX, innerTop + 184);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 28px ${sansFont}`;
  ctx.fillText(theme.badgeText, innerLeft + innerW - padX, innerTop + 184);

  // Main Poster Title (wrapped up to 2 lines)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 46px ${sansFont}`;
  const titleLines = wrapTextLines(ctx, theme.titleText, innerW - padX * 2, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, innerLeft + padX, innerTop + 258 + idx * 58);
  });

  // 2. Bottom Footer Strip
  const footerH = 82;
  const footerY = innerTop + innerH - footerH;
  ctx.fillStyle = theme.footerBg;
  ctx.fillRect(innerLeft, footerY, innerW, footerH);
  ctx.strokeStyle = theme.footerBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerLeft, footerY);
  ctx.lineTo(innerLeft + innerW, footerY);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = `600 24px ${sansFont}`;
  ctx.fillText('Mayapada Hospital Kuningan (MHKN)', innerLeft + padX, footerY + footerH / 2);

  ctx.textAlign = 'right';
  ctx.fillStyle = theme.footerRightColor;
  ctx.font = `700 24px ${sansFont}`;
  ctx.fillText(theme.footerRightText, innerLeft + innerW - padX, footerY + footerH / 2);

  // 3. 4 Field Steps Grid (anchored above footer)
  const stepGap = 24;
  const stepCardH = 118;
  const stepsTotalH = stepCardH * 2 + stepGap;
  const stepsTopY = footerY - 46 - stepsTotalH;
  const stepCardW = (innerW - padX * 2 - stepGap) / 2;

  theme.steps.forEach((step, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = innerLeft + padX + col * (stepCardW + stepGap);
    const sy = stepsTopY + row * (stepCardH + stepGap);

    drawRoundedRect(ctx, sx, sy, stepCardW, stepCardH, 18);
    ctx.fillStyle = theme.stepBg;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = theme.stepBorder;
    ctx.stroke();

    // Circle number badge
    const circleR = 26;
    const cx = sx + 22 + circleR;
    const cy = sy + stepCardH / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, circleR, 0, Math.PI * 2);
    ctx.fillStyle = theme.stepNumBg;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 26px ${sansFont}`;
    ctx.fillText(step.num, cx, cy + 1);

    // Step text (1-2 lines)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1E293B';
    ctx.font = `700 25px ${sansFont}`;
    const textX = cx + circleR + 18;
    const textMaxW = stepCardW - (textX - sx) - 18;
    const lines = wrapTextLines(ctx, step.text, textMaxW, 2);
    const lineHeight = 32;
    const startTextY = cy - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, lIdx) => {
      ctx.fillText(line, textX, startTextY + lIdx * lineHeight);
    });
  });

  // 4. Center Dominant QR Code + Prompt + URL
  const qrAreaTop = innerTop + headerH;
  const qrAreaBottom = stepsTopY;
  const qrAreaH = qrAreaBottom - qrAreaTop;

  const qrSize = 680;
  const qrFramePad = 30;
  const promptOffset = 58;
  const urlLineHeight = 28;
  ctx.font = `500 21px ${monoFont}`;
  const urlLines = wrapBreakAllLines(ctx, input.targetUrl, innerW - padX * 2 - 40, 2);
  const totalQrBlockH =
    qrSize + qrFramePad * 2 + promptOffset + 34 + urlLines.length * urlLineHeight;
  const qrBlockTop = qrAreaTop + (qrAreaH - totalQrBlockH) / 2;

  const qrX = (W - qrSize) / 2;
  const qrY = qrBlockTop + qrFramePad;

  drawRoundedRect(
    ctx,
    qrX - qrFramePad,
    qrY - qrFramePad,
    qrSize + qrFramePad * 2,
    qrSize + qrFramePad * 2,
    30
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = theme.qrBorder;
  ctx.stroke();

  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  }

  // Prompt text below QR
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = theme.promptColor;
  fitSingleLineFont(ctx, theme.promptText, '700', 30, 20, sansFont, innerW - padX * 2);
  ctx.fillText(theme.promptText, W / 2, qrY + qrSize + qrFramePad + promptOffset);

  // URL below prompt
  ctx.fillStyle = '#64748B';
  ctx.font = `500 21px ${monoFont}`;
  urlLines.forEach((line, idx) => {
    ctx.fillText(
      line,
      W / 2,
      qrY + qrSize + qrFramePad + promptOffset + 40 + idx * urlLineHeight
    );
  });

  ctx.restore();

  // Crisp outer poster border
  drawRoundedRect(
    ctx,
    frameInset,
    frameInset,
    W - frameInset * 2,
    H - frameInset * 2,
    frameRadius
  );
  ctx.lineWidth = frameBorderWidth;
  ctx.strokeStyle = theme.borderColor;
  ctx.stroke();

  return canvas.toDataURL('image/png');
}
