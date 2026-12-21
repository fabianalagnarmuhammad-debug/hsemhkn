import { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  BARCODE_BATCH_CANVAS_HEIGHT,
  BARCODE_BATCH_CANVAS_WIDTH,
  renderEquipmentBarcodeCardImage,
} from '../utils/barcodeCardRenderer';
import {
  BARCODE_EQUIPMENT_THEMES,
  type BarcodeEquipmentThemeKey,
} from './A6HangingBarcodeCardModal';
import { BarcodePrintPortal } from './BarcodePrintPortal';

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

type SheetDensityId = '20up' | '16up' | '12up';

interface SheetDensityConfig {
  id: SheetDensityId;
  cols: number;
  rows: number;
  perPage: number;
  marginMm: number;
  gapMm: number;
  label: string;
  printClass: string;
}

const SHEET_DENSITY_OPTIONS: Record<SheetDensityId, SheetDensityConfig> = {
  '20up': {
    id: '20up',
    cols: 4,
    rows: 5,
    perPage: 20,
    marginMm: 6,
    gapMm: 3,
    label: '20 kartu (4 × 5)',
    printClass: 'barcode-batch-grid-4x5',
  },
  '16up': {
    id: '16up',
    cols: 4,
    rows: 4,
    perPage: 16,
    marginMm: 6,
    gapMm: 4,
    label: '16 kartu (4 × 4)',
    printClass: 'barcode-batch-grid-4x4',
  },
  '12up': {
    id: '12up',
    cols: 3,
    rows: 4,
    perPage: 12,
    marginMm: 8,
    gapMm: 4,
    label: '12 kartu (3 × 4)',
    printClass: 'barcode-batch-grid-3x4',
  },
};

export function BatchBarcodeExportModal({
  open,
  themeKey,
  categoryLabel,
  items,
  fileSlug,
  onClose,
}: BatchBarcodeExportModalProps) {
  const palette = BARCODE_EQUIPMENT_THEMES[themeKey];
  const [densityId, setDensityId] = useState<SheetDensityId>('20up');
  const [currentPage, setCurrentPage] = useState(0);
  const [cardImageMap, setCardImageMap] = useState<Record<string, string>>({});
  const [exportingPdf, setExportingPdf] = useState(false);
  const [preparingPrint, setPreparingPrint] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [printAllReady, setPrintAllReady] = useState(false);
  const cardCacheRef = useRef<Record<string, string>>({});

  const density = SHEET_DENSITY_OPTIONS[densityId];
  const cardsPerPage = density.perPage;

  const pages = useMemo(() => {
    const chunked: BatchBarcodeCardItem[][] = [];
    for (let i = 0; i < items.length; i += cardsPerPage) {
      chunked.push(items.slice(i, i + cardsPerPage));
    }
    return chunked;
  }, [items, cardsPerPage]);

  const totalPages = Math.max(1, pages.length);
  const safePage = Math.min(currentPage, totalPages - 1);
  const visiblePageItems = pages[safePage] ?? [];

  // Reset pagination & cache when modal switches category or opens fresh
  useEffect(() => {
    if (open) {
      setCurrentPage(0);
      setPrintAllReady(false);
    } else {
      cardCacheRef.current = {};
      setCardImageMap({});
    }
  }, [open, themeKey, items.length]);

  useEffect(() => {
    setCurrentPage(0);
  }, [densityId]);

  // Render the exact printable card bitmaps for the currently previewed page
  useEffect(() => {
    if (!open || visiblePageItems.length === 0) return;
    let cancelled = false;
    const missing = visiblePageItems.filter((it) => !cardCacheRef.current[it.id]);
    if (missing.length === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = BARCODE_BATCH_CANVAS_WIDTH;
    canvas.height = BARCODE_BATCH_CANVAS_HEIGHT;

    (async () => {
      const generated: Record<string, string> = {};
      for (const it of missing) {
        if (cancelled) return;
        const dataUrl = await renderEquipmentBarcodeCardImage(
          {
            themeKey,
            equipmentCategoryTitle: it.equipmentCategoryTitle,
            headerBadge: it.headerBadge,
            unitCode: it.unitCode,
            unitPrimaryLocation: it.unitPrimaryLocation,
            unitSubLocation: it.unitSubLocation,
            barcodeValue: it.barcodeValue,
            metadataItems: it.metadataItems,
            variant: 'batch',
          },
          canvas
        );
        if (dataUrl) {
          generated[it.id] = dataUrl;
          cardCacheRef.current[it.id] = dataUrl;
        }
      }
      if (!cancelled && Object.keys(generated).length > 0) {
        setCardImageMap((prev) => ({ ...prev, ...generated }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, visiblePageItems, themeKey]);

  if (!open) return null;

  const ensureAllCardImages = async (
    onStep?: (done: number, total: number) => void
  ): Promise<Record<string, string>> => {
    const nextMap: Record<string, string> = { ...cardCacheRef.current };
    const canvas = document.createElement('canvas');
    canvas.width = BARCODE_BATCH_CANVAS_WIDTH;
    canvas.height = BARCODE_BATCH_CANVAS_HEIGHT;

    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (!nextMap[it.id]) {
        const dataUrl = await renderEquipmentBarcodeCardImage(
          {
            themeKey,
            equipmentCategoryTitle: it.equipmentCategoryTitle,
            headerBadge: it.headerBadge,
            unitCode: it.unitCode,
            unitPrimaryLocation: it.unitPrimaryLocation,
            unitSubLocation: it.unitSubLocation,
            barcodeValue: it.barcodeValue,
            metadataItems: it.metadataItems,
            variant: 'batch',
          },
          canvas
        );
        if (dataUrl) {
          nextMap[it.id] = dataUrl;
          cardCacheRef.current[it.id] = dataUrl;
        }
      }
      onStep?.(i + 1, items.length);
      if ((i + 1) % 4 === 0 || i === items.length - 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
    }

    setCardImageMap({ ...nextMap });
    return nextMap;
  };

  const handleDownloadPdf = async () => {
    if (items.length === 0 || exportingPdf) return;
    setExportingPdf(true);
    setProgress({ done: 0, total: items.length });

    try {
      const allImages = await ensureAllCardImages((done, total) => {
        setProgress({ done, total });
      });

      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const { cols, rows, marginMm, gapMm } = density;
      const slotW = (210 - marginMm * 2 - gapMm * (cols - 1)) / cols;
      const slotH = (297 - marginMm * 2 - gapMm * (rows - 1)) / rows;
      const cardAspect = BARCODE_BATCH_CANVAS_WIDTH / BARCODE_BATCH_CANVAS_HEIGHT;

      let drawW = slotW;
      let drawH = slotW / cardAspect;
      if (drawH > slotH) {
        drawH = slotH;
        drawW = slotH * cardAspect;
      }
      const offsetX = (slotW - drawW) / 2;
      const offsetY = (slotH - drawH) / 2;

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const slot = i % cardsPerPage;
        if (i > 0 && slot === 0) {
          pdf.addPage();
        }
        const imgData = allImages[item.id];
        if (imgData) {
          const col = slot % cols;
          const row = Math.floor(slot / cols);
          const x = marginMm + col * (slotW + gapMm) + offsetX;
          const y = marginMm + row * (slotH + gapMm) + offsetY;
          pdf.addImage(imgData, 'JPEG', x, y, drawW, drawH, undefined, 'FAST');
        }
      }

      const today = new Date().toISOString().slice(0, 10);
      pdf.save(`Barcode-${fileSlug}-${cardsPerPage}perA4-${today}.pdf`);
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
      await ensureAllCardImages((done, total) => {
        setProgress({ done, total });
      });
      setPrintAllReady(true);

      // Give React + browser paint frames to decode all card images inside BarcodePrintPortal
      await new Promise((resolve) => window.setTimeout(resolve, 220));
      window.print();
    } finally {
      setPreparingPrint(false);
      setProgress(null);
    }
  };

  const padYPercent = `${((density.marginMm / 296) * 100).toFixed(3)}%`;
  const padXPercent = `${((density.marginMm / 210) * 100).toFixed(3)}%`;
  const colGapPercent = `${((density.gapMm / 210) * 100).toFixed(3)}%`;
  const rowGapPercent = `${((density.gapMm / 296) * 100).toFixed(3)}%`;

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
                  {items.length} stiker barcode · {totalPages} lembar HVS A4 · {density.label} per lembar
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
                    : `Unduh PDF (${cardsPerPage}/Lembar)`}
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
                    ? `Merender halaman PDF (${cardsPerPage} stiker barcode per lembar HVS A4)...`
                    : 'Menyiapkan seluruh lembar cetak...'}
                </span>
                <span className="font-mono font-bold">
                  {progress.done} / {progress.total} (
                  {Math.round((progress.done / Math.max(1, progress.total)) * 100)}%)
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

          {/* Density Selector + Page Navigation Bar */}
          <div className="px-4 sm:px-5 py-2.5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Isi per HVS A4:
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                {(['20up', '16up', '12up'] as SheetDensityId[]).map((id) => {
                  const opt = SHEET_DENSITY_OPTIONS[id];
                  const active = densityId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDensityId(id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#0054A6] text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.perPage} ({opt.cols}×{opt.rows})
                    </button>
                  );
                })}
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                · Hal.{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {safePage + 1}/{totalPages}
                </strong>{' '}
                (#{safePage * cardsPerPage + 1}–
                {Math.min((safePage + 1) * cardsPerPage, items.length)})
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

          {/* Exact 1:1 Multi-Card HVS A4 Sheet Preview (matches PDF & Print Portal identically) */}
          <div className="p-4 sm:p-6 bg-slate-200/80 dark:bg-slate-950/90 overflow-y-auto flex-1 flex justify-center">
            {items.length === 0 ? (
              <div className="text-center py-14 text-sm text-slate-500 dark:text-slate-400">
                Belum ada unit {categoryLabel} yang tersedia untuk di-export.
              </div>
            ) : (
              <div
                className="w-full max-w-[660px] aspect-[210/296] bg-white shadow-xl border border-slate-300 grid shrink-0 self-start box-border"
                style={{
                  gridTemplateColumns: `repeat(${density.cols}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${density.rows}, minmax(0, 1fr))`,
                  padding: `${padYPercent} ${padXPercent}`,
                  columnGap: colGapPercent,
                  rowGap: rowGapPercent,
                }}
              >
                {visiblePageItems.map((item) => {
                  const imgSrc = cardImageMap[item.id];
                  return (
                    <div
                      key={item.id}
                      className="w-full h-full overflow-hidden bg-white flex items-center justify-center"
                    >
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={`Kartu Barcode ${item.unitCode}`}
                          className="w-full h-full block object-contain select-none"
                        />
                      ) : (
                        <div className="w-full h-full border border-slate-200 flex flex-col items-center justify-center gap-1 text-[10px] text-slate-400">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>{item.unitCode}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Quick Action */}
          <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Setiap stiker berukuran ringkas (≈ 4,7 × 5,1 cm pada 20/lembar) dan langsung dapat dipindai lewat HP.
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

      {/* Dedicated multi-page print portal using the EXACT same rendered card bitmaps & selected A4 grid */}
      {printAllReady && pages.length > 0 && (
        <BarcodePrintPortal active={printAllReady}>
          {pages.map((pageItems, pageIdx) => (
            <div
              key={pageIdx}
              className={`barcode-batch-4up-page ${density.printClass} ${
                pageIdx === pages.length - 1 ? 'barcode-batch-4up-page-last' : ''
              }`}
            >
              {pageItems.map((item) => (
                <div key={item.id} className="barcode-batch-4up-slot">
                  {cardImageMap[item.id] && (
                    <img
                      src={cardImageMap[item.id]}
                      alt={`Kartu Barcode ${item.unitCode}`}
                      className="barcode-sheet-img"
                    />
                  )}
                </div>
              ))}
            </div>
          ))}
        </BarcodePrintPortal>
      )}
    </>
  );
}
