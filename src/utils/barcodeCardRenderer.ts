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
 * Compact square QR sticker dimensions in mm (matching reference sticker layout):
 * - A4 portrait: 210mm × 296mm (296mm prevents trailing blank page across browsers)
 * - Uniform safe page margin: 8mm
 * - Batch 3×4 grid (12 stickers per A4 sheet, 4mm gap): 62mm × 67mm per sticker (ratio 0.925)
 * - Single sticker uses the exact same 62mm × 67mm proportions so preview & print are 100% identical.
 */
export const BARCODE_SINGLE_CANVAS_WIDTH = 1240;
export const BARCODE_SINGLE_CANVAS_HEIGHT = 1790;
export const BARCODE_STICKER_CANVAS_WIDTH = 740;
export const BARCODE_STICKER_CANVAS_HEIGHT = 800;
export const BARCODE_BATCH_CANVAS_WIDTH = 740;
export const BARCODE_BATCH_CANVAS_HEIGHT = 800;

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

function drawCategoryIconBadge(
  ctx: CanvasRenderingContext2D,
  themeKey: BarcodeEquipmentThemeKey,
  x: number,
  y: number,
  size: number,
  gradientStops: [string, string, string]
) {
  ctx.save();
  const radius = Math.round(size * 0.24);
  drawRoundedRect(ctx, x, y, size, size, radius);
  const grad = ctx.createLinearGradient(x, y, x + size, y + size);
  grad.addColorStop(0, gradientStops[0]);
  grad.addColorStop(0.55, gradientStops[1]);
  grad.addColorStop(1, gradientStops[2]);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle crisp inner highlight ring
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.stroke();

  // Draw crisp white category vector icon centered inside the colored badge
  const cx = x + size / 2;
  const cy = y + size / 2;
  const u = size / 64; // normalized 64x64 coordinate scale
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (themeKey === 'apar') {
    // Bold Flame / Fire Extinguisher icon
    ctx.beginPath();
    ctx.moveTo(cx + 2 * u, cy - 20 * u);
    ctx.bezierCurveTo(cx + 12 * u, cy - 10 * u, cx + 17 * u, cy - 1 * u, cx + 15 * u, cy + 9 * u);
    ctx.bezierCurveTo(cx + 13 * u, cy + 17 * u, cx + 6 * u, cy + 21 * u, cx, cy + 21 * u);
    ctx.bezierCurveTo(cx - 8 * u, cy + 21 * u, cx - 15 * u, cy + 15 * u, cx - 15 * u, cy + 6 * u);
    ctx.bezierCurveTo(cx - 15 * u, cy - 2 * u, cx - 9 * u, cy - 8 * u, cx - 5 * u, cy - 12 * u);
    ctx.bezierCurveTo(cx - 6 * u, cy - 6 * u, cx - 3 * u, cy - 3 * u, cx - 1 * u, cy - 4 * u);
    ctx.bezierCurveTo(cx + 2 * u, cy - 7 * u, cx + 3 * u, cy - 14 * u, cx + 2 * u, cy - 20 * u);
    ctx.closePath();
    ctx.fill();
    // Inner flame cutout tint
    ctx.fillStyle = gradientStops[1];
    ctx.beginPath();
    ctx.moveTo(cx + 1 * u, cy + 1 * u);
    ctx.bezierCurveTo(cx + 6 * u, cy + 6 * u, cx + 6 * u, cy + 14 * u, cx, cy + 14 * u);
    ctx.bezierCurveTo(cx - 5 * u, cy + 14 * u, cx - 6 * u, cy + 7 * u, cx + 1 * u, cy + 1 * u);
    ctx.closePath();
    ctx.fill();
  } else if (themeKey === 'hydrant') {
    // Water droplet + hydrant body silhouette
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20 * u);
    ctx.bezierCurveTo(cx + 11 * u, cy - 6 * u, cx + 16 * u, cy + 3 * u, cx + 15 * u, cy + 10 * u);
    ctx.bezierCurveTo(cx + 14 * u, cy + 17 * u, cx + 8 * u, cy + 21 * u, cx, cy + 21 * u);
    ctx.bezierCurveTo(cx - 8 * u, cy + 21 * u, cx - 14 * u, cy + 17 * u, cx - 15 * u, cy + 10 * u);
    ctx.bezierCurveTo(cx - 16 * u, cy + 3 * u, cx - 11 * u, cy - 6 * u, cx, cy - 20 * u);
    ctx.closePath();
    ctx.fill();
    // Crisp specular droplet shine
    ctx.strokeStyle = gradientStops[1];
    ctx.lineWidth = 3.2 * u;
    ctx.beginPath();
    ctx.arc(cx - 2 * u, cy + 8 * u, 6.5 * u, Math.PI * 0.72, Math.PI * 1.18);
    ctx.stroke();
  } else if (themeKey === 'kotak_emergency') {
    // Shield + Emergency alert exclamation
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20 * u);
    ctx.lineTo(cx + 16 * u, cy - 13 * u);
    ctx.lineTo(cx + 15 * u, cy + 2 * u);
    ctx.bezierCurveTo(cx + 14 * u, cy + 12 * u, cx + 7 * u, cy + 18 * u, cx, cy + 21 * u);
    ctx.bezierCurveTo(cx - 7 * u, cy + 18 * u, cx - 14 * u, cy + 12 * u, cx - 15 * u, cy + 2 * u);
    ctx.lineTo(cx - 16 * u, cy - 13 * u);
    ctx.closePath();
    ctx.fill();
    // Exclamation inside shield
    ctx.fillStyle = gradientStops[0];
    drawRoundedRect(ctx, cx - 2.6 * u, cy - 10 * u, 5.2 * u, 14 * u, 2.5 * u);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + 10 * u, 3 * u, 0, Math.PI * 2);
    ctx.fill();
  } else if (themeKey === 'kotak_p3k') {
    // Crisp Medical First-Aid Cross
    drawRoundedRect(ctx, cx - 6.5 * u, cy - 18 * u, 13 * u, 36 * u, 3.5 * u);
    ctx.fill();
    drawRoundedRect(ctx, cx - 18 * u, cy - 6.5 * u, 36 * u, 13 * u, 3.5 * u);
    ctx.fill();
  } else if (themeKey === 'eye_wash') {
    // Eye outline + twin rinsing droplets
    ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.moveTo(cx - 18 * u, cy - 3 * u);
    ctx.quadraticCurveTo(cx, cy - 18 * u, cx + 18 * u, cy - 3 * u);
    ctx.quadraticCurveTo(cx, cy + 11 * u, cx - 18 * u, cy - 3 * u);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - 3 * u, 5.5 * u, 0, Math.PI * 2);
    ctx.fill();
    // Spray droplets underneath
    for (const dx of [-10, 0, 10]) {
      ctx.beginPath();
      ctx.arc(cx + dx * u, cy + 15 * u, 3.2 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (themeKey === 'tangga_darurat') {
    // Emergency stairs: descending steps + handrail + exit arrow
    ctx.lineWidth = 4.5 * u;
    ctx.beginPath();
    ctx.moveTo(cx - 18 * u, cy + 18 * u);
    ctx.lineTo(cx - 6 * u, cy + 18 * u);
    ctx.lineTo(cx - 6 * u, cy + 8 * u);
    ctx.lineTo(cx + 5 * u, cy + 8 * u);
    ctx.lineTo(cx + 5 * u, cy - 2 * u);
    ctx.lineTo(cx + 17 * u, cy - 2 * u);
    ctx.lineTo(cx + 17 * u, cy - 12 * u);
    ctx.stroke();
    ctx.lineWidth = 3.5 * u;
    ctx.beginPath();
    ctx.moveTo(cx - 17 * u, cy + 6 * u);
    ctx.lineTo(cx + 16 * u, cy - 20 * u);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 11 * u, cy - 17 * u, 3.4 * u, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // spill_kit: Erlenmeyer Chemical Flask + containment wave
    ctx.beginPath();
    ctx.moveTo(cx - 6 * u, cy - 19 * u);
    ctx.lineTo(cx + 6 * u, cy - 19 * u);
    ctx.lineTo(cx + 6 * u, cy - 8 * u);
    ctx.lineTo(cx + 17 * u, cy + 13 * u);
    ctx.bezierCurveTo(cx + 19 * u, cy + 17 * u, cx + 16 * u, cy + 20 * u, cx + 11 * u, cy + 20 * u);
    ctx.lineTo(cx - 11 * u, cy + 20 * u);
    ctx.bezierCurveTo(cx - 16 * u, cy + 20 * u, cx - 19 * u, cy + 17 * u, cx - 17 * u, cy + 13 * u);
    ctx.lineTo(cx - 6 * u, cy - 8 * u);
    ctx.closePath();
    ctx.fill();
    // Liquid wave band inside flask
    ctx.fillStyle = gradientStops[1];
    ctx.beginPath();
    ctx.moveTo(cx - 10 * u, cy + 6 * u);
    ctx.lineTo(cx + 10 * u, cy + 6 * u);
    ctx.lineTo(cx + 13 * u, cy + 14 * u);
    ctx.lineTo(cx - 13 * u, cy + 14 * u);
    ctx.closePath();
    ctx.fill();
    // Top flask lip
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, cx - 9 * u, cy - 21 * u, 18 * u, 4 * u, 2 * u);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders a compact, scannable square QR sticker bitmap matching the hospital sticker
 * format while preserving each category's distinctive colored icon & theme accent
 * (dashed cut border, colored category icon badge, hospital title, colored SCAN QR CEKLIS
 * header, high-contrast centered QR code, bold unit code + location, and bottom code bar).
 *
 * Used identically for Single Preview, Single Print, Multi-Card A4 Batch Preview,
 * Batch Print, and Batch PDF export so preview and print always match 1:1.
 */
export async function renderEquipmentBarcodeCardImage(
  input: EquipmentBarcodeRenderInput,
  reusableCanvas?: HTMLCanvasElement
): Promise<string> {
  const palette = BARCODE_EQUIPMENT_THEMES[input.themeKey];
  const isBatch = input.variant === 'batch';
  const W = BARCODE_STICKER_CANVAS_WIDTH;
  const H = BARCODE_STICKER_CANVAS_HEIGHT;

  const canvas = reusableCanvas ?? document.createElement('canvas');
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const qrPayload = buildEquipmentQrScanUrl(input.themeKey, input.barcodeValue);
  const { default: QRCode } = await import('qrcode');
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 600,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });
  const qrImg = await loadImageElement(qrDataUrl);

  const sansFont = '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  // 1. Clean pure white sticker canvas
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Subtle dashed outer cut-guide border tinted lightly by category color
  const inset = 14;
  const radius = 24;
  ctx.save();
  drawRoundedRect(ctx, inset, inset, W - inset * 2, H - inset * 2, radius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#94A3B8';
  ctx.stroke();
  ctx.restore();

  // Top colored accent ribbon clipped cleanly inside the rounded sticker
  ctx.save();
  drawRoundedRect(ctx, inset + 2, inset + 2, W - (inset + 2) * 2, H - (inset + 2) * 2, radius - 2);
  ctx.clip();
  const topBarGrad = ctx.createLinearGradient(inset, 0, W - inset, 0);
  topBarGrad.addColorStop(0, palette.gradientStops[0]);
  topBarGrad.addColorStop(0.55, palette.gradientStops[1]);
  topBarGrad.addColorStop(1, palette.gradientStops[2]);
  ctx.fillStyle = topBarGrad;
  ctx.fillRect(inset, inset, W - inset * 2, 16);
  ctx.restore();

  const padX = 38;
  const contentW = W - padX * 2;

  // 2. Top Header Row: Colored Category Icon Badge (Left) + Hospital Title & Colored Prompt (Right)
  const iconSize = 86;
  const iconX = padX;
  const iconY = 48;
  drawCategoryIconBadge(ctx, input.themeKey, iconX, iconY, iconSize, palette.gradientStops);

  const textStartX = iconX + iconSize + 20;
  const textMaxW = W - padX - textStartX;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const topHeaderText = 'MAYAPADA HOSPITAL KUNINGAN';
  ctx.fillStyle = '#64748B';
  fitSingleLineFont(ctx, topHeaderText, '700', 22, 14, sansFont, textMaxW);
  ctx.fillText(topHeaderText, textStartX, iconY + 33);

  const categoryShort = input.equipmentCategoryTitle.replace(/^kartu\s+/i, '').toUpperCase();
  const scanPromptText = `SCAN QR · ${categoryShort}`;
  ctx.fillStyle = palette.borderHex;
  fitSingleLineFont(ctx, scanPromptText, '800', 27, 15, sansFont, textMaxW);
  ctx.fillText(scanPromptText, textStartX, iconY + 72);

  // Thin divider under header
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, 150);
  ctx.lineTo(W - padX, 150);
  ctx.stroke();

  // 3. Large Dominant Centered QR Code
  const qrSize = 392;
  const qrX = Math.round((W - qrSize) / 2);
  const qrY = 162;

  if (qrImg) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
    ctx.imageSmoothingEnabled = true;
  }

  // 4. Unit Code + Location directly beneath QR
  const unitHeading = input.unitCode.trim();
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  fitSingleLineFont(ctx, unitHeading, '800', 42, 22, sansFont, contentW);
  ctx.fillText(unitHeading, W / 2, 602);

  const locationStr = input.unitSubLocation
    ? `${input.unitPrimaryLocation} · ${input.unitSubLocation}`
    : input.unitPrimaryLocation;
  ctx.fillStyle = '#475569';
  ctx.font = `600 22px ${sansFont}`;
  const locLines = wrapTextLines(ctx, locationStr, contentW, 2);
  if (locLines.length === 1) {
    fitSingleLineFont(ctx, locLines[0], '600', 23, 15, sansFont, contentW);
    ctx.fillText(locLines[0], W / 2, 642);
  } else {
    locLines.forEach((line, idx) => {
      fitSingleLineFont(ctx, line, '600', 20, 14, sansFont, contentW);
      ctx.fillText(line, W / 2, 634 + idx * 25);
    });
  }

  // 5. Bottom Rounded Colored-Border Barcode Code Bar
  const barH = 64;
  const barW = contentW;
  const barX = padX;
  const barY = H - inset - 24 - barH;

  drawRoundedRect(ctx, barX, barY, barW, barH, 16);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = palette.borderHex;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.accentHex;
  fitSingleLineFont(ctx, input.barcodeValue, '800', 26, 15, monoFont, barW - 28);
  ctx.fillText(input.barcodeValue, W / 2, barY + barH / 2 + 1);

  return isBatch ? canvas.toDataURL('image/jpeg', 0.95) : canvas.toDataURL('image/png');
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
    import('qrcode').then((m) =>
      m.default.toDataURL(input.targetUrl, {
        width: 780,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: theme.qrDark, light: '#FFFFFF' },
      })
    ),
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
