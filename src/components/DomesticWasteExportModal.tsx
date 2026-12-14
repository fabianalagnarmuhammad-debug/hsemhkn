import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Printer,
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
  buildDomesticWasteLogbookReport,
  type PrintableReportData,
} from '../utils/exportHelpers';

interface DomesticWasteExportModalProps {
  open: boolean;
  onClose: () => void;
  entries: DomesticWasteEntry[];
  defaultPenanggungJawab: string;
  preparedBy: string;
  customLogoUrl?: string | null;
  onOpenPrintReport: (report: PrintableReportData) => void;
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
  preparedBy,
  customLogoUrl,
  onOpenPrintReport,
  onExportSuccess,
}: DomesticWasteExportModalProps) {
  const [selection, setSelection] = useState<DomesticWastePeriodSelection>(() =>
    inferInitialSelection(entries)
  );
  const [namaPerusahaan, setNamaPerusahaan] = useState('Mayapada Hospital Kuningan');
  const [penanggungJawabTps, setPenanggungJawabTps] = useState(
    defaultPenanggungJawab || 'Unit Lingkungan (HSE)'
  );
  const [includeSummarySheet, setIncludeSummarySheet] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const slotCounts = useMemo(
    () =>
      monthSlots.map((slot) => {
        const count = entries.filter((e) => entryMatchesMonthSlot(e, slot)).length;
        return { slot, count };
      }),
    [entries, monthSlots]
  );

  if (!open) return null;

  const handleDownloadExcel = async () => {
    setExporting(true);
    setErrorMsg(null);
    try {
      const res = await exportDomesticWasteOfficialExcel(entries, {
        selection,
        namaPerusahaan: namaPerusahaan.trim() || 'Mayapada Hospital Kuningan',
        penanggungJawabTps: penanggungJawabTps.trim(),
        includeSummarySheet: selection.mode !== 'monthly' && includeSummarySheet,
        customLogoUrl,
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
      setExporting(false);
    }
  };

  const handlePreviewPdf = () => {
    const report = buildDomesticWasteLogbookReport(filteredEntries, {
      periodLabel: periodDesc.titleLabel,
      penanggungJawabTps: penanggungJawabTps.trim() || 'Unit Lingkungan (HSE)',
      preparedBy,
    });
    onOpenPrintReport(report);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-domestic-waste-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden my-auto">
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
                Export Log Book Sampah Domestik (.xlsx)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Format resmi Formulir Pencatatan Harian Pengelolaan Sampah di TPS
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

        {/* Body */}
        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Step 1: Pilih Periode */}
          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
              1. Pilih Periode Rekapitulasi
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PERIOD_MODES.map((m) => {
                const active = selection.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelection((prev) => ({ ...prev, mode: m.id }))}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0054A6] text-white border-[#0054A6]'
                        : 'bg-slate-50/70 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
                    }`}
                  >
                    <p className="text-xs font-bold leading-tight">{m.label}</p>
                    <p
                      className={`text-[11px] mt-0.5 ${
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

          {/* Step 2: Detail Rentang Waktu */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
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

            {selection.mode === 'monthly' && (
              <div className="sm:col-span-8">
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
              </div>
            )}

            {selection.mode === 'quarterly' && (
              <div className="sm:col-span-8">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Pilih Triwulan (3 Bulan)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {QUARTERS.map((q) => {
                    const active = selection.quarter === q.id;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() =>
                          setSelection((prev) => ({ ...prev, quarter: q.id }))
                        }
                        className={`px-2 py-2 rounded-lg border text-center transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#00A651] text-white border-[#00A651]'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#00A651]/60'
                        }`}
                      >
                        <span className="block text-[11px] font-bold">{q.label}</span>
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
              </div>
            )}

            {selection.mode === 'semiannual' && (
              <div className="sm:col-span-8">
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
                        className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#00A651] text-white border-[#00A651]'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#00A651]/60'
                        }`}
                      >
                        <span className="block text-xs font-bold">{s.label}</span>
                        <span
                          className={`block text-[11px] ${
                            active ? 'text-emerald-50' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {s.months} {selection.year}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selection.mode === 'yearly' && (
              <div className="sm:col-span-8">
                <div className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <Calendar className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400 shrink-0" />
                  <span>
                    Mencakup seluruh 12 bulan:{' '}
                    <strong className="text-slate-900 dark:text-white">
                      Januari – Desember {selection.year}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Step 3: Identitas Dokumen */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label
                htmlFor="export-company-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Nama Perusahaan (Header Excel)
              </label>
              <input
                id="export-company-input"
                type="text"
                value={namaPerusahaan}
                onChange={(e) => setNamaPerusahaan(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>
            <div>
              <label
                htmlFor="export-pj-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Penanggung Jawab TPS
              </label>
              <input
                id="export-pj-input"
                type="text"
                value={penanggungJawabTps}
                onChange={(e) => setPenanggungJawabTps(e.target.value)}
                placeholder="Kosongkan jika diisi manual saat cetak"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>
          </div>

          {selection.mode !== 'monthly' && (
            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeSummarySheet}
                onChange={(e) => setIncludeSummarySheet(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#00A651] focus:ring-[#00A651]"
              />
              <span>
                Sertakan 1 sheet tambahan <strong>REKAP</strong> (ringkasan total bulanan
                dengan rumus <span className="font-mono">=SUM</span>)
              </span>
            </label>
          )}

          {/* Live Export Preview Box */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-800">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0054A6] dark:text-sky-400">
                  Pratinjau Isi Workbook
                </p>
                <p className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
                  {periodDesc.rangeText}
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                {filteredEntries.length} baris · {formatKgId(summary.totalMasuk, false)} kg
              </span>
            </div>

            {/* Sheet Tabs Preview */}
            <div className="space-y-1.5">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Daftar sheet Excel yang akan dibuat ({slotCounts.length + (selection.mode !== 'monthly' && includeSummarySheet ? 1 : 0)}{' '}
                tab):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {slotCounts.map(({ slot, count }) => (
                  <span
                    key={slot.ymKey}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] font-mono ${
                      count > 0
                        ? 'bg-white dark:bg-[#111C2E] border-emerald-300/80 dark:border-emerald-800 text-slate-800 dark:text-slate-100'
                        : 'bg-white/60 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    <span>{slot.sheetName}</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        count > 0
                          ? 'text-[#00A651] dark:text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    >
                      ({count})
                    </span>
                  </span>
                ))}
                {selection.mode !== 'monthly' && includeSummarySheet && (
                  <span className="inline-flex items-center px-2 py-1 rounded border border-[#0054A6]/30 bg-sky-50/70 dark:bg-sky-950/40 text-[11px] font-mono font-semibold text-[#0054A6] dark:text-sky-300">
                    REKAP PERIODE
                  </span>
                )}
              </div>
            </div>

            {/* Numeric Summary Strip */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800 text-center">
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Kardus</p>
                <p className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  {formatKgId(summary.kardus, false)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Botol</p>
                <p className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  {formatKgId(summary.botol, false)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Kertas</p>
                <p className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  {formatKgId(summary.kertas, false)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Daur Lain</p>
                <p className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  {formatKgId(summary.lainnya, false)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Residu</p>
                <p className="font-mono text-xs font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
                  {formatKgId(summary.residu, false)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Organik</p>
                <p className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  {formatKgId(summary.mudahTerurai, false)}
                </p>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#00A651] shrink-0 mt-0.5" />
              <span>
                File Excel mengikuti format resmi TPS: logo Mayapada Hospital, kolom (A)–(M)
                dengan pemisah S, rumus <span className="font-mono">=SUM</span> pada baris Total
                Sampah, dan kolom tanda tangan Mengetahui / Penanggung Jawab TPS.
              </span>
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handlePreviewPdf}
            className="min-h-[40px] px-3.5 rounded-lg border border-[#0054A6]/30 dark:border-sky-500/40 bg-white dark:bg-[#111C2E] hover:bg-sky-50 dark:hover:bg-sky-950/40 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Pratinjau &amp; Cetak PDF</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadExcel}
              className="min-h-[40px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008A43] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {exporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {exporting ? 'Menyiapkan Excel...' : 'Download Excel (.xlsx)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
