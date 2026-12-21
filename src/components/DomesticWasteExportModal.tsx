import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Download,
  FileDown,
  FileSpreadsheet,
  Loader2,
  X,
} from 'lucide-react';
import { formatKgId } from '../data/domesticWasteSeed';
import type { DomesticWasteEntry } from '../types/hse';
import {
  describePeriodSelection,
  entryMatchesMonthSlot,
  exportDomesticWasteOfficialExcel,
  filterDomesticWasteBySelection,
  getMonthSlotsForSelection,
  INDONESIAN_MONTHS_TITLE,
  summarizeDomesticWasteEntries,
  type DomesticWasteExportPeriodMode,
  type DomesticWastePeriodSelection,
} from '../utils/domesticWasteExcelExport';
import {
  downloadPdfFromPreviewElement,
  resolvePngLogoDataUrl,
  type PrintableReportData,
} from '../utils/exportHelpers';
import { DomesticWasteOfficialSheet } from './DomesticWasteOfficialSheet';
import { OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';

interface DomesticWasteExportModalProps {
  open: boolean;
  onClose: () => void;
  entries: DomesticWasteEntry[];
  defaultPenanggungJawab: string;
  preparedBy: string;
  customLogoUrl?: string | null;
  onOpenPrintReport?: (report: PrintableReportData) => void;
  onExportSuccess?: (message: string) => void;
}

const PERIOD_MODES: Array<{
  id: DomesticWasteExportPeriodMode;
  label: string;
  sublabel: string;
}> = [
  { id: 'monthly', label: 'Per Bulan', sublabel: '1 Sheet Bulanan' },
  { id: 'quarterly', label: 'Per 3 Bulan', sublabel: 'Triwulan (3 Sheet)' },
  { id: 'semiannual', label: 'Per 6 Bulan', sublabel: 'Semester (6 Sheet)' },
  { id: 'yearly', label: 'Per Tahun', sublabel: 'Tahunan (12 Sheet)' },
];

const QUARTERS: Array<{ id: 1 | 2 | 3 | 4; label: string; months: string }> = [
  { id: 1, label: 'Triwulan 1', months: 'Jan – Mar' },
  { id: 2, label: 'Triwulan 2', months: 'Apr – Jun' },
  { id: 3, label: 'Triwulan 3', months: 'Jul – Sep' },
  { id: 4, label: 'Triwulan 4', months: 'Okt – Des' },
];

const SEMESTERS: Array<{ id: 1 | 2; label: string; months: string }> = [
  { id: 1, label: 'Semester 1', months: 'Januari – Juni' },
  { id: 2, label: 'Semester 2', months: 'Juli – Desember' },
];

function inferInitialSelection(entries: DomesticWasteEntry[]): DomesticWastePeriodSelection {
  const now = new Date();
  let latestYear = now.getFullYear();
  let latestMonth = now.getMonth() + 1;

  if (entries.length > 0) {
    const sorted = [...entries]
      .filter((e) => /^\d{4}-\d{2}-\d{2}/.test(e.date))
      .sort((a, b) => b.date.localeCompare(a.date));
    if (sorted[0]) {
      const y = Number(sorted[0].date.slice(0, 4));
      const m = Number(sorted[0].date.slice(5, 7));
      if (Number.isFinite(y) && Number.isFinite(m) && m >= 1 && m <= 12) {
        latestYear = y;
        latestMonth = m;
      }
    }
  }

  const quarter = (Math.floor((latestMonth - 1) / 3) + 1) as 1 | 2 | 3 | 4;
  const semester = (latestMonth <= 6 ? 1 : 2) as 1 | 2;

  return {
    mode: 'monthly',
    year: latestYear,
    month: latestMonth,
    quarter,
    semester,
  };
}

export function DomesticWasteExportModal({
  open,
  onClose,
  entries,
  defaultPenanggungJawab,
  customLogoUrl,
  onExportSuccess,
}: DomesticWasteExportModalProps) {
  const [selection, setSelection] = useState<DomesticWastePeriodSelection>(() =>
    inferInitialSelection(entries)
  );
  const [namaPerusahaan, setNamaPerusahaan] = useState('');
  const [penanggungJawabTps, setPenanggungJawabTps] = useState(
    defaultPenanggungJawab === 'Unit Lingkungan (HSE)' ? '' : defaultPenanggungJawab || ''
  );
  const [includeSummarySheet, setIncludeSummarySheet] = useState(false);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [resolvedLogoUrl, setResolvedLogoUrl] = useState<string>(
    customLogoUrl || OFFICIAL_MAYAPADA_LOGO_URL
  );
  const [exportingType, setExportingType] = useState<'excel' | 'pdf' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const previewSheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const src = customLogoUrl || OFFICIAL_MAYAPADA_LOGO_URL;
    resolvePngLogoDataUrl(src).then((pngDataUrl) => {
      if (active) setResolvedLogoUrl(pngDataUrl);
    });
    return () => {
      active = false;
    };
  }, [customLogoUrl]);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    const currentYear = new Date().getFullYear();
    years.add(currentYear);
    years.add(currentYear - 1);
    years.add(currentYear + 1);
    years.add(2026);
    for (const e of entries) {
      const y = Number(e.date?.slice(0, 4));
      if (Number.isFinite(y) && y >= 2020 && y <= 2035) {
        years.add(y);
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [entries]);

  const monthSlots = useMemo(() => getMonthSlotsForSelection(selection), [selection]);
  const periodDesc = useMemo(() => describePeriodSelection(selection), [selection]);
  const filteredEntries = useMemo(
    () => filterDomesticWasteBySelection(entries, selection),
    [entries, selection]
  );
  const summary = useMemo(
    () => summarizeDomesticWasteEntries(filteredEntries),
    [filteredEntries]
  );

  const slotData = useMemo(
    () =>
      monthSlots.map((slot) => {
        const slotEntries = entries.filter((e) => entryMatchesMonthSlot(e, slot));
        return { slot, entries: slotEntries };
      }),
    [entries, monthSlots]
  );

  // Pick a valid active sheet tab (prefer last populated tab when selection changes)
  useEffect(() => {
    const lastNonEmpty = [...slotData]
      .map((s, i) => ({ count: s.entries.length, i }))
      .reverse()
      .find((x) => x.count > 0);
    setActiveSheetIdx(lastNonEmpty ? lastNonEmpty.i : 0);
  }, [selection.mode, selection.year, selection.month, selection.quarter, selection.semester]);

  if (!open) return null;

  const safeSheetIdx = Math.min(activeSheetIdx, Math.max(0, slotData.length - 1));
  const activeSlotObj = slotData[safeSheetIdx] ?? slotData[0];

  const handleDownloadExcel = async () => {
    setExportingType('excel');
    setErrorMsg(null);
    try {
      const res = await exportDomesticWasteOfficialExcel(entries, {
        selection,
        namaPerusahaan: namaPerusahaan.trim(),
        penanggungJawabTps: penanggungJawabTps.trim(),
        includeSummarySheet: selection.mode !== 'monthly' && includeSummarySheet,
        customLogoUrl: resolvedLogoUrl,
      });
      onExportSuccess?.(
        `Berhasil mengunduh ${res.filename} (${res.sheetCount} sheet, ${res.rowCount} baris data tercatat).`
      );
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membuat file Excel Log Book TPS.'
      );
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!previewSheetRef.current || !activeSlotObj) return;
    setExportingType('pdf');
    setErrorMsg(null);
    try {
      const slug = activeSlotObj.slot.sheetName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      await downloadPdfFromPreviewElement(
        previewSheetRef.current,
        `LOG-BOOK-SAMPAH-DOMESTIK-MHKN-${slug.toUpperCase()}`,
        14
      );
      onExportSuccess?.(
        `Berhasil mengunduh PDF format resmi untuk sheet ${activeSlotObj.slot.sheetName}.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membuat file PDF Log Book TPS.'
      );
    } finally {
      setExportingType(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-start justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-domestic-waste-title"
    >
      <div className="w-full max-w-6xl bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 flex items-center justify-center text-[#00A651] dark:text-emerald-400 shrink-0">
              <FileSpreadsheet className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3
                id="export-domestic-waste-title"
                className="font-display font-bold text-base text-slate-900 dark:text-white"
              >
                Export Log Book Sampah Domestik (Format Resmi TPS)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Format tabel, kolom (A)–(M) dengan pemisah S, baris Total Sampah, dan tanda
                tangan identik dengan formulir resmi Excel TPS.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog export"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controls Section */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-4">
          {/* Row 1: 4 Period Options + Year + Period Sub-Selector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Periode Export
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {PERIOD_MODES.map((m) => {
                  const active = selection.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelection((prev) => ({ ...prev, mode: m.id }))}
                      className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0054A6] text-white border-[#0054A6]'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
                      }`}
                    >
                      <p className="text-[11px] font-bold leading-tight">{m.label}</p>
                      <p
                        className={`text-[10px] mt-0.5 truncate ${
                          active ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {m.sublabel}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="export-year-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Tahun
              </label>
              <select
                id="export-year-select"
                value={selection.year}
                onChange={(e) =>
                  setSelection((prev) => ({ ...prev, year: Number(e.target.value) }))
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-5">
              {selection.mode === 'monthly' && (
                <>
                  <label
                    htmlFor="export-month-select"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Bulan
                  </label>
                  <select
                    id="export-month-select"
                    value={selection.month}
                    onChange={(e) =>
                      setSelection((prev) => ({ ...prev, month: Number(e.target.value) }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    {INDONESIAN_MONTHS_TITLE.map((label, idx) => (
                      <option key={label} value={idx + 1}>
                        {label} {selection.year}
                      </option>
                    ))}
                  </select>
                </>
              )}

              {selection.mode === 'quarterly' && (
                <>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Pilih Triwulan (3 Bulan)
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {QUARTERS.map((q) => {
                      const active = selection.quarter === q.id;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() =>
                            setSelection((prev) => ({ ...prev, quarter: q.id }))
                          }
                          className={`px-2 py-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#00A651] text-white border-[#00A651]'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#00A651]/60'
                          }`}
                        >
                          <span className="block text-[11px] font-bold">TW {q.id}</span>
                          <span
                            className={`block text-[10px] ${
                              active ? 'text-emerald-50' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {q.months}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {selection.mode === 'semiannual' && (
                <>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Pilih Semester (6 Bulan)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {SEMESTERS.map((s) => {
                      const active = selection.semester === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() =>
                            setSelection((prev) => ({ ...prev, semester: s.id }))
                          }
                          className={`px-3 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#00A651] text-white border-[#00A651]'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#00A651]/60'
                          }`}
                        >
                          <span className="block text-[11px] font-bold">{s.label}</span>
                          <span
                            className={`block text-[10px] ${
                              active ? 'text-emerald-50' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {s.months} {selection.year}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {selection.mode === 'yearly' && (
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Cakupan Tahunan
                  </span>
                  <div className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <Calendar className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400 shrink-0" />
                    <span>
                      12 sheet bulanan:{' '}
                      <strong className="text-slate-900 dark:text-white">
                        Januari – Desember {selection.year}
                      </strong>
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Row 2: Optional Header Fields + Summary Toggle */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center pt-1">
            <div className="md:col-span-4">
              <label
                htmlFor="export-company-input"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Nama Perusahaan (kosongkan jika mengikuti form kosong)
              </label>
              <input
                id="export-company-input"
                type="text"
                value={namaPerusahaan}
                onChange={(e) => setNamaPerusahaan(e.target.value)}
                placeholder="Contoh: Mayapada Hospital Kuningan"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>
            <div className="md:col-span-4">
              <label
                htmlFor="export-pj-input"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Penanggung Jawab TPS (kosongkan jika diisi manual)
              </label>
              <input
                id="export-pj-input"
                type="text"
                value={penanggungJawabTps}
                onChange={(e) => setPenanggungJawabTps(e.target.value)}
                placeholder="Kosongkan untuk ':' seperti format asli"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>
            <div className="md:col-span-4 flex flex-col justify-end">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                {periodDesc.rangeText} ·{' '}
                <strong className="font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                  {filteredEntries.length} baris ({formatKgId(summary.totalMasuk, false)} kg)
                </strong>
              </p>
              {selection.mode !== 'monthly' && (
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeSummarySheet}
                    onChange={(e) => setIncludeSummarySheet(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-[#00A651] focus:ring-[#00A651]"
                  />
                  <span>Tambah sheet REKAP gabungan periode</span>
                </label>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Live Exact-Format Spreadsheet Preview (matches Screenshots 126 & 125 verbatim) */}
        <div className="bg-slate-200/75 dark:bg-slate-950/80 p-3 sm:p-5">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
            <span className="font-semibold">
              Pratinjau Sheet: {activeSlotObj?.slot.sheetName} ({activeSlotObj?.entries.length ?? 0} baris)
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              ← Geser ke samping untuk melihat seluruh kolom A–L →
            </span>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-label="Pratinjau sheet Sampah Domestik, dapat digeser ke samping untuk melihat seluruh kolom"
            className="print-only-sheet max-h-[46vh] overflow-auto rounded-lg border border-slate-300 dark:border-slate-700 shadow-sm bg-white preview-horizontal-scroll max-w-full focus:outline-none focus:ring-2 focus:ring-[#0054A6]/40"
          >
            {activeSlotObj && (
              <DomesticWasteOfficialSheet
                ref={previewSheetRef}
                entries={activeSlotObj.entries}
                namaPerusahaan={namaPerusahaan}
                penanggungJawabTps={penanggungJawabTps}
                periodLabel={activeSlotObj.slot.periodLabel}
                logoUrl={resolvedLogoUrl}
                minBlankTrailingRows={5}
                minTotalRows={12}
              />
            )}
          </div>

          {/* Excel-Style Bottom Worksheet Tabs matching Screenshot 125 & 126 */}
          <div className="mt-2.5 flex items-center gap-1 overflow-x-auto pb-1">
            {slotData.map((item, idx) => {
              const active = idx === safeSheetIdx;
              return (
                <button
                  key={item.slot.ymKey}
                  type="button"
                  onClick={() => setActiveSheetIdx(idx)}
                  className={`px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#007A3D] border-slate-300 border-b-2 border-b-[#00A651] rounded-t-sm'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800 rounded-t-sm'
                  }`}
                >
                  {item.slot.sheetName}{' '}
                  <span className="font-mono text-[10px] opacity-75">
                    ({item.entries.length})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Excel (.xlsx) meng-export seluruh {slotData.length} sheet sesuai periode terpilih;
            PDF meng-export sheet aktif ({activeSlotObj?.slot.sheetName}).
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={exportingType !== null}
              onClick={handleDownloadPdf}
              className="min-h-[40px] px-3.5 rounded-lg border border-[#0054A6]/35 dark:border-sky-500/40 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {exportingType === 'pdf' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>{exportingType === 'pdf' ? 'Menyiapkan PDF...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              disabled={exportingType !== null}
              onClick={handleDownloadExcel}
              className="min-h-[40px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008A43] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {exportingType === 'excel' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {exportingType === 'excel'
                  ? 'Menyiapkan Excel...'
                  : 'Download Excel (.xlsx)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
