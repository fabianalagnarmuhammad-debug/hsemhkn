import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ClipboardCheck, Download, Loader2, Printer, QrCode, X } from 'lucide-react';
import { renderEquipmentBarcodeCardImage } from '../utils/barcodeCardRenderer';
import { BarcodePrintPortal } from './BarcodePrintPortal';

export const OFFICIAL_K3_LOGO_URL = '/assets/logo-k3-transparent.png';

export type BarcodeEquipmentThemeKey =
  | 'apar'
  | 'hydrant'
  | 'kotak_emergency'
  | 'kotak_p3k'
  | 'eye_wash'
  | 'spill_kit'
  | 'tangga_darurat'
  | 'emergency_call_lift';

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
  tangga_darurat: {
    key: 'tangga_darurat',
    colorName: 'Hijau Evakuasi – Biru Mayapada',
    gradientStops: ['#065F46', '#00A651', '#0054A6'],
    borderHex: '#00A651',
    accentHex: '#0054A6',
    qrDarkHex: '#0F172A',
    headerGradientClass: 'from-[#065F46] via-[#00A651] to-[#0054A6]',
    primaryButtonClass: 'bg-[#00A651] hover:bg-[#008742]',
  },
  emergency_call_lift: {
    key: 'emergency_call_lift',
    colorName: 'Biru Lift – Cyan',
    gradientStops: ['#0B3A5C', '#005EB8', '#06B6D4'],
    borderHex: '#005EB8',
    accentHex: '#0369A1',
    qrDarkHex: '#0F172A',
    headerGradientClass: 'from-[#0B3A5C] via-[#005EB8] to-cyan-500',
    primaryButtonClass: 'bg-[#0054A6] hover:bg-[#003B73]',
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
  onClose,
  onOpenInspectionCard,
}: A6HangingBarcodeCardModalProps) {
  const palette = BARCODE_EQUIPMENT_THEMES[themeKey];
  const [cardImageUrl, setCardImageUrl] = useState<string>('');
  const [rendering, setRendering] = useState<boolean>(true);

  const metadataKey = useMemo(
    () => metadataItems.map((m) => `${m.label}:${m.value}`).join('|'),
    [metadataItems]
  );

  useEffect(() => {
    if (!barcodeValue) return;
    let cancelled = false;
    setRendering(true);

    renderEquipmentBarcodeCardImage({
      themeKey,
      equipmentCategoryTitle,
      headerBadge,
      unitCode,
      unitPrimaryLocation,
      unitSubLocation,
      barcodeValue,
      metadataItems,
      variant: 'single',
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setCardImageUrl(dataUrl);
          setRendering(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCardImageUrl('');
          setRendering(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    themeKey,
    equipmentCategoryTitle,
    headerBadge,
    unitCode,
    unitPrimaryLocation,
    unitSubLocation,
    barcodeValue,
    metadataKey,
  ]);

  const handlePrintBarcode = () => {
    if (!cardImageUrl) return;
    window.print();
  };

  const handleDownloadCardPng = () => {
    if (!cardImageUrl) return;
    const link = document.createElement('a');
    link.download = `kartu-barcode-${downloadFileSlug}.png`;
    link.href = cardImageUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <>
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
            {/* Exact 1:1 Compact Sticker Preview (same 740×800 bitmap printed at 62mm × 67mm) */}
            <div className="flex flex-col items-center justify-center rounded-xl bg-slate-200/75 dark:bg-slate-950/80 p-5 sm:p-6">
              <div className="w-full max-w-[300px] aspect-[740/800] bg-white rounded-xl shadow-lg border border-slate-300 box-border flex items-center justify-center overflow-hidden">
                {cardImageUrl && !rendering ? (
                  <img
                    src={cardImageUrl}
                    alt={`Kartu Barcode ${unitCode}`}
                    className="w-full h-full block object-contain select-none"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Menyiapkan pratinjau cetak...</span>
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400 text-center">
                Ukuran stiker ringkas siap tempel · tampilan cetak sama persis dengan pratinjau
              </p>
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
                  disabled={rendering || !cardImageUrl}
                  onClick={handlePrintBarcode}
                  className="min-h-[38px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak</span>
                </button>
                <button
                  type="button"
                  disabled={rendering || !cardImageUrl}
                  onClick={handleDownloadCardPng}
                  className={`min-h-[38px] px-4 rounded-lg ${palette.primaryButtonClass} disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{rendering ? 'Menyiapkan...' : 'Unduh Stiker (PNG)'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Prints the EXACT same compact sticker bitmap at physical 62mm × 67mm size */}
      <BarcodePrintPortal active={Boolean(cardImageUrl)}>
        <div className="barcode-print-page barcode-print-page-sticker">
          {cardImageUrl && (
            <img
              src={cardImageUrl}
              alt={`Kartu Barcode ${unitCode}`}
              className="barcode-sticker-single-img"
            />
          )}
        </div>
      </BarcodePrintPortal>
    </>
  );
}
