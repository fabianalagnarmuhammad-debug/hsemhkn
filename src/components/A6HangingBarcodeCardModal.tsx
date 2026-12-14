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
  softBgHex: string;
  qrDarkHex: string;
  badgeText: string;
  headerGradientClass: string;
  frameBorderClass: string;
  accentTextClass: string;
  primaryButtonClass: string;
}

export const BARCODE_EQUIPMENT_THEMES: Record<BarcodeEquipmentThemeKey, BarcodeEquipmentTheme> = {
  apar: {
    key: 'apar',
    colorName: 'Merah – Biru',
    gradientStops: ['#B91C1C', '#DC2626', '#0054A6'],
    borderHex: '#DC2626',
    accentHex: '#0054A6',
    softBgHex: '#FEF2F2',
    qrDarkHex: '#1E1B4B',
    badgeText: 'APAR · MERAH BIRU',
    headerGradientClass: 'from-[#B91C1C] via-[#DC2626] to-[#0054A6]',
    frameBorderClass: 'border-[#DC2626]',
    accentTextClass: 'text-[#B91C1C]',
    primaryButtonClass: 'bg-[#DC2626] hover:bg-[#B91C1C]',
  },
  hydrant: {
    key: 'hydrant',
    colorName: 'Merah Tua – Oranye',
    gradientStops: ['#881337', '#C2410C', '#EA580C'],
    borderHex: '#C2410C',
    accentHex: '#9A3412',
    softBgHex: '#FFF7ED',
    qrDarkHex: '#431407',
    badgeText: 'HYDRANT · MERAH ORANYE',
    headerGradientClass: 'from-[#881337] via-[#C2410C] to-[#EA580C]',
    frameBorderClass: 'border-[#EA580C]',
    accentTextClass: 'text-[#C2410C]',
    primaryButtonClass: 'bg-[#C2410C] hover:bg-[#9A3412]',
  },
  kotak_emergency: {
    key: 'kotak_emergency',
    colorName: 'Kuning Amber – Biru Tua',
    gradientStops: ['#B45309', '#D97706', '#00356B'],
    borderHex: '#D97706',
    accentHex: '#00356B',
    softBgHex: '#FFFBEB',
    qrDarkHex: '#0F172A',
    badgeText: 'EMERGENCY BOX · AMBER NAVY',
    headerGradientClass: 'from-[#B45309] via-[#D97706] to-[#00356B]',
    frameBorderClass: 'border-[#D97706]',
    accentTextClass: 'text-[#B45309]',
    primaryButtonClass: 'bg-[#D97706] hover:bg-[#B45309]',
  },
  kotak_p3k: {
    key: 'kotak_p3k',
    colorName: 'Hijau Medis – Emerald',
    gradientStops: ['#065F46', '#00A651', '#059669'],
    borderHex: '#00A651',
    accentHex: '#047857',
    softBgHex: '#ECFDF5',
    qrDarkHex: '#064E3B',
    badgeText: 'KOTAK P3K · HIJAU MEDIS',
    headerGradientClass: 'from-[#065F46] via-[#00A651] to-[#059669]',
    frameBorderClass: 'border-[#00A651]',
    accentTextClass: 'text-[#047857]',
    primaryButtonClass: 'bg-[#00A651] hover:bg-[#008742]',
  },
  eye_wash: {
    key: 'eye_wash',
    colorName: 'Biru Cyan – Teal',
    gradientStops: ['#0369A1', '#0284C7', '#0D9488'],
    borderHex: '#0284C7',
    accentHex: '#0F766E',
    softBgHex: '#F0F9FF',
    qrDarkHex: '#082F49',
    badgeText: 'EYE WASH · CYAN TEAL',
    headerGradientClass: 'from-[#0369A1] via-[#0284C7] to-[#0D9488]',
    frameBorderClass: 'border-[#0284C7]',
    accentTextClass: 'text-[#0369A1]',
    primaryButtonClass: 'bg-[#0284C7] hover:bg-[#0369A1]',
  },
  spill_kit: {
    key: 'spill_kit',
    colorName: 'Ungu B3 – Amber',
    gradientStops: ['#5B21B6', '#7C3AED', '#D97706'],
    borderHex: '#7C3AED',
    accentHex: '#6D28D9',
    softBgHex: '#F5F3FF',
    qrDarkHex: '#2E1065',
    badgeText: 'SPILL KIT B3 · UNGU AMBER',
    headerGradientClass: 'from-[#5B21B6] via-[#7C3AED] to-[#D97706]',
    frameBorderClass: 'border-[#7C3AED]',
    accentTextClass: 'text-[#6D28D9]',
    primaryButtonClass: 'bg-[#7C3AED] hover:bg-[#6D28D9]',
  },
};

export interface A6CardMetaItem {
  label: string;
  value: string;
}

interface A6HangingBarcodeCardModalProps {
  themeKey: BarcodeEquipmentThemeKey;
  equipmentCategoryTitle: string; // e.g., "KARTU GANTUNG APAR"
  headerBadge: string; // e.g., "CO2 5 kg" or "FRM/MHG/FGA/014-00"
  unitCode: string; // e.g., "APAR-01"
  unitPrimaryLocation: string; // e.g., "Lobby Utama"
  unitSubLocation?: string; // e.g., "Lantai 1"
  barcodeValue: string;
  metadataItems: A6CardMetaItem[];
  hangingInstructionTarget: string; // e.g., "tabung APAR"
  inspectionCardTitle: string; // e.g., "Kartu Pemeriksaan APAR APAR-01"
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
      width: 820,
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
      // Exact A6 Portrait ratio (105mm × 148mm) at crisp 300 DPI print resolution
      const W = 1240;
      const H = 1748;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Crisp white A6 paper background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      // Outer color-themed frame (margin 28px)
      drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 36);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = palette.borderHex;
      ctx.stroke();

      // 2. Top color gradient header band with punch-hole hanging slot guide
      ctx.save();
      drawRoundedRect(ctx, 32, 32, W - 64, 300, 32);
      ctx.clip();
      const grad = ctx.createLinearGradient(32, 32, W - 32, 332);
      grad.addColorStop(0, palette.gradientStops[0]);
      grad.addColorStop(0.55, palette.gradientStops[1]);
      grad.addColorStop(1, palette.gradientStops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(32, 32, W - 64, 300);
      ctx.restore();

      // Hanging Mika Slot Guide (Top center oval cutout visual guide)
      drawRoundedRect(ctx, W / 2 - 74, 62, 148, 30, 15);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MAYAPADA HOSPITAL KUNINGAN · HEALTH SAFETY ENVIRONMENT', W / 2, 148);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 54px sans-serif';
      ctx.fillText(equipmentCategoryTitle.toUpperCase(), W / 2, 224);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.font = 'bold 28px monospace';
      ctx.fillText(`${headerBadge}  ·  KERTAS MIKA A6 (105 × 148 mm)`, W / 2, 282);

      // 3. Unit Identity Strip
      drawRoundedRect(ctx, 76, 368, W - 152, 178, 22);
      ctx.fillStyle = palette.softBgHex;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = palette.borderHex;
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 64px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(unitCode.slice(0, 22), W / 2, 444);

      ctx.fillStyle = palette.accentHex;
      ctx.font = 'bold 34px sans-serif';
      const locLine = unitSubLocation
        ? `${unitPrimaryLocation} — ${unitSubLocation}`
        : unitPrimaryLocation;
      ctx.fillText(locLine.slice(0, 44), W / 2, 508);

      // 4. HUGE Dominant QR Code Container (designed for effortless scanning through clear mika)
      const qrBoxSize = 780;
      const qrBoxX = (W - qrBoxSize) / 2;
      const qrBoxY = 582;

      drawRoundedRect(ctx, qrBoxX - 24, qrBoxY - 24, qrBoxSize + 48, qrBoxSize + 108, 32);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = palette.borderHex;
      ctx.stroke();

      if (qrDataUrl) {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            ctx.drawImage(img, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = qrDataUrl;
        });
      }

      // Prominent monospace code right below QR
      ctx.fillStyle = palette.qrDarkHex;
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(barcodeValue, W / 2, qrBoxY + qrBoxSize + 48);

      // 5. Compact 2-Column Metadata Grid below QR
      const visibleMeta = metadataItems.slice(0, 4);
      const gridTop = 1482;
      const colW = (W - 180) / 2;
      visibleMeta.forEach((item, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 76 + col * (colW + 28);
        const y = gridTop + row * 72;

        drawRoundedRect(ctx, x, y, colW, 60, 12);
        ctx.fillStyle = '#F8FAFC';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#E2E8F0';
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#64748B';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText(item.label.toUpperCase(), x + 18, y + 24);

        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(item.value.slice(0, 30), x + 18, y + 50);
      });

      // 6. Colored Bottom Footer Bar
      ctx.save();
      drawRoundedRect(ctx, 32, H - 108, W - 64, 76, 20);
      ctx.clip();
      const footGrad = ctx.createLinearGradient(32, H - 108, W - 32, H - 32);
      footGrad.addColorStop(0, palette.gradientStops[0]);
      footGrad.addColorStop(0.55, palette.gradientStops[1]);
      footGrad.addColorStop(1, palette.gradientStops[2]);
      ctx.fillStyle = footGrad;
      ctx.fillRect(32, H - 108, W - 64, 76);
      ctx.restore();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SCAN QR VIA PORTAL HSE MHKN  ·  KARTU GANTUNG MIKA A6', W / 2, H - 60);

      const link = document.createElement('a');
      link.download = `kartu-gantung-a6-${downloadFileSlug}.png`;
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
      aria-label={`Kartu Gantung Barcode A6 ${unitCode}`}
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl my-auto overflow-hidden">
        {/* Modal Header */}
        <div className="no-print px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <QrCode className="w-5 h-5 shrink-0" style={{ color: palette.borderHex }} />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: palette.borderHex }}>
                Kartu Gantung Barcode · Mika A6 ({palette.colorName})
              </p>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                {unitCode} — {unitPrimaryLocation}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal Kartu Gantung Barcode"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* A6 Portrait Hanging Mika Card Preview (105mm × 148mm Ratio) */}
          <div className="flex justify-center">
            <div
              className={`print-only-sheet a6-mika-print-card w-full max-w-[360px] aspect-[105/148] rounded-2xl border-[3px] ${palette.frameBorderClass} bg-white text-slate-900 overflow-hidden shadow-lg flex flex-col justify-between`}
            >
              {/* Colored Gradient Header Band + Mika Punch-Hole Slot */}
              <div
                className={`bg-gradient-to-r ${palette.headerGradientClass} px-4 pt-2.5 pb-3 text-white text-center relative`}
              >
                {/* Visual Hanging Mika Slot Guide */}
                <div className="mx-auto mb-2 w-12 h-2.5 rounded-full bg-white/90 border border-slate-900/20 shadow-inner" />
                <p className="text-[9px] font-bold tracking-[0.14em] uppercase text-white/85">
                  Mayapada Hospital Kuningan · HSE
                </p>
                <div className="mt-0.5 flex items-center justify-center gap-1.5">
                  <span className="shrink-0">{icon}</span>
                  <span className="font-display font-extrabold text-sm tracking-wide uppercase">
                    {equipmentCategoryTitle}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[10px] font-semibold text-white/90">
                  {headerBadge} · Ukuran A6 (105 × 148 mm)
                </p>
              </div>

              {/* Card Body: Unit Identity + HUGE Scannable QR Code */}
              <div className="px-4 py-3 flex-1 flex flex-col items-center justify-between gap-2.5">
                {/* Unit Code & Location Box */}
                <div
                  className="w-full rounded-xl border px-3 py-2 text-center"
                  style={{
                    backgroundColor: palette.softBgHex,
                    borderColor: palette.borderHex,
                  }}
                >
                  <p className="font-mono text-xl font-extrabold text-slate-900 leading-tight truncate">
                    {unitCode}
                  </p>
                  <p
                    className="text-xs font-bold truncate mt-0.5"
                    style={{ color: palette.accentHex }}
                  >
                    {unitSubLocation
                      ? `${unitPrimaryLocation} — ${unitSubLocation}`
                      : unitPrimaryLocation}
                  </p>
                </div>

                {/* LARGE Dominant QR Code for Easy Scanning Through Mika Plastic */}
                <div
                  className="rounded-2xl border-[2.5px] bg-white p-2.5 shadow-xs flex flex-col items-center"
                  style={{ borderColor: palette.borderHex }}
                >
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR Code ${unitCode}`}
                      className="w-52 h-52 sm:w-56 sm:h-56 object-contain"
                    />
                  ) : (
                    <div className="w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center text-xs text-slate-400">
                      Menyiapkan QR...
                    </div>
                  )}
                  <p
                    className="mt-1.5 font-mono text-xs font-bold tracking-tight"
                    style={{ color: palette.qrDarkHex }}
                  >
                    {barcodeValue}
                  </p>
                </div>

                {/* Compact 2-Column Metadata Grid */}
                <div className="w-full grid grid-cols-2 gap-1.5 text-left">
                  {metadataItems.slice(0, 4).map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 min-w-0"
                    >
                      <p className="text-[8.5px] font-bold uppercase tracking-wider text-slate-500 truncate">
                        {item.label}
                      </p>
                      <p className="text-[10.5px] font-bold text-slate-900 truncate">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Matching Colored Bottom Footer Band */}
              <div
                className={`bg-gradient-to-r ${palette.headerGradientClass} px-3 py-1.5 text-center text-[9.5px] font-bold tracking-wide text-white uppercase`}
              >
                Scan via Portal HSE MHKN · Kartu Gantung Mika A6
              </div>
            </div>
          </div>

          {/* Instruction Copy */}
          <p className="no-print text-xs text-slate-500 dark:text-slate-400 leading-relaxed text-center">
            Cetak kartu ini pada kertas ukuran <strong className="text-slate-700 dark:text-slate-200">A6 (105 × 148 mm)</strong>,
            masukkan ke dalam <strong className="text-slate-700 dark:text-slate-200">plastik mika</strong>, lalu gantungkan pada{' '}
            {hangingInstructionTarget}. Saat dipindai melalui fitur{' '}
            <strong className="text-slate-700 dark:text-slate-200">Scan QR</strong>, sistem langsung membuka{' '}
            <strong className="text-slate-700 dark:text-slate-200">{inspectionCardTitle}</strong>.
          </p>

          {/* Footer Action Buttons */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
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
