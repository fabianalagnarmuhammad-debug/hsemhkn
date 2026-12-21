import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Download,
  FileDown,
  FileSpreadsheet,
  Loader2,
  X,
} from 'lucide-react';
import {
  B3_WASTE_TRANSPORTERS,
  DEFAULT_B3_SIGNATORY_NAME,
  DEFAULT_B3_SIGNATORY_ROLE,
  DEFAULT_B3_TRANSPORTER,
  formatB3KgId,
  formatTonId,
} from '../data/b3WasteLogbookSeed';
import type { B3WasteLogbookEntry } from '../types/hse';
import {
  B3_INDONESIAN_MONTHS_TITLE,
  b3EntryMatchesMonthSlot,
  describeB3PeriodSelection,
  exportB3WasteOfficialExcel,
  filterB3WasteBySelection,
  getB3MonthSlotsForSelection,
  summarizeB3WasteEntries,
  type B3WasteExportPeriodMode,
  type B3WastePeriodSelection,
} from '../utils/b3WasteExcelExport';
import { downloadPdfFromPreviewElement } from '../utils/exportHelpers';
import { B3WasteOfficialSheet } from './B3WasteOfficialSheet';

interface B3WasteExportModalProps {
  open: boolean;
  onClose: () => void;
  entries: B3WasteLogbookEntry[];
  onExportSuccess?: (message: string) => void;
}

const PERIOD_MODES: Array<{
  id: B3WasteExportPeriodMode;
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

function inferInitialB3Selection(entries: B3WasteLogbookEntry[]): B3WastePeriodSelection {
  const now = new Date();
  let latestYear = now.getFullYear();
  let latestMonth = now.getMonth() + 1;

  if (entries.length > 0) {
    const sorted = [...entries]
      .filter((e) => /^\d{4}-\d{2}-\d{2}/.test(e.tanggalMasuk))
      .sort((a, b) => b.tanggalMasuk.localeCompare(a.tanggalMasuk));
    if (sorted[0]) {
      const y = Number(sorted[0].tanggalMasuk.slice(0, 4));
      const m = Number(sorted[0].tanggalMasuk.slice(5, 7));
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

export function B3WasteExportModal({
  open,
  onClose,
  entries,
  onExportSuccess,
}: B3WasteExportModalProps) {
  const [selection, setSelection] = useState<B3WastePeriodSelection>(() =>
    inferInitialB3Selection(entries)
  );
  const [transporter, setTransporter] = useState<string>(DEFAULT_B3_TRANSPORTER);
  const [signDateIso, setSignDateIso] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [signatoryName, setSignatoryName] = useState<string>(DEFAULT_B3_SIGNATORY_NAME);
  const [signatoryRole, setSignatoryRole] = useState<string>(DEFAULT_B3_SIGNATORY_ROLE);
  const [includeSummarySheet, setIncludeSummarySheet] = useState(false);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [exportingType, setExportingType] = useState<'excel' | 'pdf' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const previewSheetRef = useRef<HTMLDivElement | null>(null);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    const currentYear = new Date().getFullYear();
    years.add(currentYear);
    years.add(currentYear - 1);
    years.add(currentYear + 1);
    years.add(2026);
    for (const e of entries) {
      const y = Number(e.tanggalMasuk?.slice(0, 4));
      if (Number.isFinite(y) && y >= 2020 && y <= 2035) {
        years.add(y);
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [entries]);

  const monthSlots = useMemo(() => getB3MonthSlotsForSelection(selection), [selection]);
  const periodDesc = useMemo(() => describeB3PeriodSelection(selection), [selection]);
  const filteredEntries = useMemo(
    () => filterB3WasteBySelection(entries, selection),
    [entries, selection]
  );
  const summary = useMemo(() => summarizeB3WasteEntries(filteredEntries), [filteredEntries]);

  const slotData = useMemo(
    () =>
      monthSlots.map((slot) => {
        const items = entries.filter((e) => b3EntryMatchesMonthSlot(e, slot));
        return { slot, entries: items };
      }),
    [entries, monthSlots]
  );

  useEffect(() => {
    const firstWithData = slotData.findIndex((s) => s.entries.length > 0);
    setActiveSheetIdx(firstWithData >= 0 ? firstWithData : 0);
  }, [selection.mode, selection.year, selection.month, selection.quarter, selection.semester, slotData]);

  if (!open) return null;

  const activeSlot = slotData[activeSheetIdx] ?? slotData[0];

  const handleDownloadExcel = async () => {
    setErrorMsg(null);
    setExportingType('excel');
    try {
      const result = await exportB3WasteOfficialExcel(entries, {
        selection,
        transporter: transporter.trim() || DEFAULT_B3_TRANSPORTER,
        signDateIso,
        signatoryName: signatoryName.trim() || DEFAULT_B3_SIGNATORY_NAME,
        signatoryRole: signatoryRole.trim() || DEFAULT_B3_SIGNATORY_ROLE,
        includeSummarySheet: selection.mode !== 'monthly' && includeSummarySheet,
      });
      onExportSuccess?.(
        `Berhasil meng-export ${result.fileName} (${result.sheetCount} sheet, ${result.exportedRows} baris data B3).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat file Excel Logbook B3.');
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!previewSheetRef.current || !activeSlot) return;
    setErrorMsg(null);
    setExportingType('pdf');
    try {
      await downloadPdfFromPreviewElement(
        previewSheetRef.current,
        `LOGBOOK_NERACA_LIMBAH_B3_MHKN_${activeSlot.slot.periodLabel.replace(/\s+/g, '_')}`,
        8
      );
      onExportSuccess?.(`Berhasil mengunduh PDF sheet ${activeSlot.slot.sheetName}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat PDF Logbook B3.');
    } finally {
      setExportingType(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="b3-waste-export-title"
    >
      <div className="w-full max-w-6xl max-h-[94vh] bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 dark:bg-amber-900/40 border border-amber-500/30 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="b3-waste-export-title"
                className="font-display font-bold text-base text-slate-900 dark:text-white truncate"
              >
                Export Logbook Neraca Limbah B3 — Format Resmi MHKN
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Format Excel (.xlsx) identik template MHKN (header kuning Masuk, pemisah kolom,
                header hijau Keluar/Sisa, merge sel, rumus otomatis =SUM &amp; =D+hari, tanda tangan).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog export"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Period Selector Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {PERIOD_MODES.map((m) => {
              const active = selection.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelection((prev) => ({ ...prev, mode: m.id }))}
                  className={`text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? 'border-[#0054A6] bg-[#0054A6]/10 dark:bg-sky-950/50 text-[#00356B] dark:text-sky-200 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{m.label}</span>
                    <Calendar className="w-3.5 h-3.5 opacity-70" />
                  </div>
                  <p className="text-[11px] opacity-75 mt-0.5">{m.sublabel}</p>
                </button>
              );
            })}
          </div>

          {/* Period Sub-Selectors & Header Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Tahun
              </label>
              <select
                value={selection.year}
                onChange={(e) =>
                  setSelection((prev) => ({ ...prev, year: Number(e.target.value) }))
                }
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {selection.mode === 'monthly' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Bulan
                </label>
                <select
                  value={selection.month}
                  onChange={(e) =>
                    setSelection((prev) => ({ ...prev, month: Number(e.target.value) }))
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  {B3_INDONESIAN_MONTHS_TITLE.map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selection.mode === 'quarterly' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Triwulan (3 Bulan)
                </label>
                <select
                  value={selection.quarter}
                  onChange={(e) =>
                    setSelection((prev) => ({
                      ...prev,
                      quarter: Number(e.target.value) as 1 | 2 | 3 | 4,
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  {QUARTERS.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.label} ({q.months})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selection.mode === 'semiannual' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Semester (6 Bulan)
                </label>
                <select
                  value={selection.semester}
                  onChange={(e) =>
                    setSelection((prev) => ({
                      ...prev,
                      semester: Number(e.target.value) as 1 | 2,
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  {SEMESTERS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.months})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Transporter
              </label>
              <input
                type="text"
                list="b3-export-transporter-list"
                value={transporter}
                onChange={(e) => setTransporter(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
              />
              <datalist id="b3-export-transporter-list">
                {B3_WASTE_TRANSPORTERS.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Tanggal Tanda Tangan
              </label>
              <input
                type="date"
                value={signDateIso}
                onChange={(e) => setSignDateIso(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
              />
            </div>

            <div className={selection.mode === 'yearly' ? 'lg:col-span-2' : ''}>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Penandatangan ({signatoryRole || 'Staf Kesling'})
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={signatoryName}
                  onChange={(e) => setSignatoryName(e.target.value)}
                  placeholder="Nama penandatangan"
                  className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={signatoryRole}
                  onChange={(e) => setSignatoryRole(e.target.value)}
                  placeholder="Jabatan"
                  className="w-28 h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Summary Strip + Optional Rekap Sheet Checkbox */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/40">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Periode: </span>
                <span className="font-bold text-slate-900 dark:text-white">{periodDesc.title}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Baris Data: </span>
                <span className="font-bold text-[#0054A6] dark:text-sky-300">
                  {summary.rowCount}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Masuk: </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {formatTonId(summary.totalMasukTon, true)} Ton (
                  {formatB3KgId(summary.totalMasukKg, true)} Kg)
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Diangkut: </span>
                <span className="font-bold text-[#008C45] dark:text-emerald-400">
                  {formatTonId(summary.totalKeluarTon, true)} Ton
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Sisa TPS: </span>
                <span className="font-bold text-amber-700 dark:text-amber-300">
                  {formatB3KgId(summary.totalSisaTpsKg, true)} Kg
                </span>
              </div>
            </div>

            {selection.mode !== 'monthly' && (
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSummarySheet}
                  onChange={(e) => setIncludeSummarySheet(e.target.checked)}
                  className="rounded border-slate-300 text-[#0054A6] focus:ring-[#0054A6]"
                />
                <span>Sertakan sheet REKAP NERACA B3</span>
              </label>
            )}
          </div>

          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-xs font-semibold text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {/* Live Sheet Preview Container (Excel-like Tabs at Bottom) */}
          <div className="rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-900">
            <div className="px-3.5 py-2 bg-slate-200/80 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                Pratinjau Sheet Excel: {activeSlot?.slot.sheetName} (
                {activeSlot?.entries.length ?? 0} baris)
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Geser ke kanan jika layar kecil untuk melihat seluruh kolom B–O
              </span>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Pratinjau sheet B3, dapat digeser ke samping untuk melihat seluruh kolom"
              className="overflow-x-auto max-h-[420px] overflow-y-auto bg-white preview-horizontal-scroll max-w-full focus:outline-none focus:ring-2 focus:ring-[#0054A6]/40"
            >
              {activeSlot && (
                <div ref={previewSheetRef}>
                  <B3WasteOfficialSheet
                    slot={activeSlot.slot}
                    entries={activeSlot.entries}
                    transporter={transporter}
                    signDateIso={signDateIso}
                    signatoryName={signatoryName}
                    signatoryRole={signatoryRole}
                  />
                </div>
              )}
            </div>

            {/* Excel-style Bottom Worksheet Tabs */}
            <div className="px-2 py-1.5 bg-slate-200/90 dark:bg-slate-800 border-t border-slate-300 dark:border-slate-700 flex items-center gap-1 overflow-x-auto">
              {slotData.map((sd, idx) => {
                const isActive = idx === activeSheetIdx;
                return (
                  <button
                    key={sd.slot.periodLabel}
                    type="button"
                    onClick={() => setActiveSheetIdx(idx)}
                    className={`px-3 py-1 rounded-t-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-white text-[#007A3D] border-b-2 border-[#00A651] shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-300/60 dark:hover:bg-slate-700'
                    }`}
                  >
                    {sd.slot.sheetName}{' '}
                    <span className="opacity-65">({sd.entries.length})</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Tutup
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={exportingType !== null}
              onClick={handleDownloadPdf}
              className="h-10 px-4 rounded-xl border border-[#0054A6] bg-white dark:bg-slate-900 text-[#0054A6] dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {exportingType === 'pdf' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>Download PDF (Sheet Aktif)</span>
            </button>

            <button
              type="button"
              disabled={exportingType !== null}
              onClick={handleDownloadExcel}
              className="h-10 px-5 rounded-xl bg-[#00A651] hover:bg-[#008C45] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-60"
            >
              {exportingType === 'excel' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {exportingType === 'excel'
                  ? 'Menyusun Excel...'
                  : `Download Excel (.xlsx) — ${periodDesc.shortLabel}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
