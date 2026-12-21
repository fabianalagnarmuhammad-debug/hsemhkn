import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCountRecapSheet,
  buildRecordSheets,
  downloadExportWorkbook,
  type ExportFormat,
  objectsToSheet,
} from '../utils/exportAllData';
import { B3_FLOW } from '../utils/exportFlows';
import {
  buildDataVerificationSheet,
  verificationExportFields,
} from '../utils/dataVerifications';
import {
  buildYearOptions,
  extractYear,
  filterByYear,
  filterRecordsByYear,
  recordYear,
  yearFilterLabel,
} from '../utils/yearOptions';
import { ExportAllButton } from './ExportAllButton';
import { YearSelect } from './YearSelect';
import {
  ArrowRight,
  Biohazard,
  ClipboardCheck,
  FileDown,
  FileSpreadsheet,
  Package,
  Plus,
} from 'lucide-react';
import { formatB3KgId, formatTonId } from '../data/b3WasteLogbookSeed';
import {
  computeLimbahB3Summary,
  isLimbahB3ChecklistRecord,
} from '../data/limbahB3Config';
import type {
  B3WasteLogbookEntry,
  HseRecord,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import { summarizeB3WasteEntries } from '../utils/b3WasteExcelExport';
import {
  hasHseParaf,
  hseParafExportValues,
  type HseParafPayload,
} from '../utils/hseLogbookParaf';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import {
  B3WasteLogbookSection,
  type B3PickupPayload,
} from './B3WasteLogbookSection';
import {
  LimbahB3ChecklistSection,
  LimbahB3MonitoringSection,
  type LimbahB3ChecklistHandle,
  type LimbahB3MonitoringHandle,
} from './LimbahB3Sections';

type LimbahB3Tab = 'logbook' | 'monitoring' | 'checklist';

interface LimbahB3WorkspaceProps {
  user: SessionUser;
  theme: ThemeMode;
  customLogoUrl?: string | null;
  records: HseRecord[];
  b3WasteEntries: B3WasteLogbookEntry[];
  initialInspectRecordId?: string | null;
  onClearInitialInspect?: () => void;
  onCreateB3Waste: (payload: Partial<B3WasteLogbookEntry>) => Promise<void>;
  onUpdateB3Waste: (id: string, payload: Partial<B3WasteLogbookEntry>) => Promise<void>;
  /** Paraf HSE pada entri logbook B3; payload null berarti paraf dihapus. */
  onParafB3Waste?: (id: string, payload: HseParafPayload | null) => Promise<void>;
  onDeleteB3Waste: (id: string) => Promise<void>;
  onImportB3Waste: (entries: Partial<B3WasteLogbookEntry>[]) => Promise<number>;
  onPickupB3Waste: (payload: B3PickupPayload) => Promise<void>;
  onOpenB3TpsScanMode?: () => void;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (
    recordId: string,
    status: RecordStatus,
    note: string
  ) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export function LimbahB3Workspace({
  user,
  theme,
  customLogoUrl,
  records: allRecords,
  b3WasteEntries: allB3WasteEntries,
  initialInspectRecordId,
  onClearInitialInspect,
  onCreateB3Waste,
  onUpdateB3Waste,
  onParafB3Waste,
  onDeleteB3Waste,
  onImportB3Waste,
  onPickupB3Waste,
  onOpenB3TpsScanMode,
  onCreateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: LimbahB3WorkspaceProps) {
  // Filter tahun bersama (rentang: tahun data tertua/2026 s.d. tahun berjalan + 10).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'ling_limbah_b3'),
    [allRecords]
  );
  const availableYears = useMemo(
    () => buildYearOptions([...moduleAllRecords.map((r) => recordYear(r)), ...allB3WasteEntries.map((e) => extractYear(e.tanggalMasuk))]),
    [moduleAllRecords, allB3WasteEntries]
  );
  const records = useMemo(
    () => filterRecordsByYear(allRecords, yearFilter),
    [allRecords, yearFilter]
  );
  const yearScopedModuleRecords = useMemo(
    () => filterRecordsByYear(moduleAllRecords, yearFilter),
    [moduleAllRecords, yearFilter]
  );
  const b3WasteEntries = useMemo(
    () => filterByYear(allB3WasteEntries, yearFilter, (e) => extractYear(e.tanggalMasuk)),
    [allB3WasteEntries, yearFilter]
  );
  const handleExportAllData = async (format: ExportFormat) => {
    const b3VerificationSheet = buildDataVerificationSheet('b3-logbook', (id) => {
      const found = b3WasteEntries.find((e) => e.id === id);
      return found ? `${found.jenisLimbah} · ${found.tanggalMasuk}` : id;
    });
    await downloadExportWorkbook({
      flows: [B3_FLOW],
      title: 'Export Semua Data — Pengelolaan Limbah B3',
      slug: 'limbah-b3',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: [
        objectsToSheet('Logbook Limbah B3', b3WasteEntries.map((e) => ({
          ...e,
          statusTps: e.tanggalKeluar ? 'Sudah Keluar (Diangkut)' : 'Masih di TPS',
          ...hseParafExportValues(e),
          ...verificationExportFields('b3-logbook', e.id),
        })) as unknown as Record<string, unknown>[]),
        ...(b3VerificationSheet ? [b3VerificationSheet] : []),
        buildCountRecapSheet('Rekap Logbook B3', b3WasteEntries, [
          { label: 'Per Jenis Limbah', keyFn: (e) => e.jenisLimbah },
          { label: 'Per Status TPS', keyFn: (e) => (e.tanggalKeluar ? 'Sudah Keluar (Diangkut)' : 'Masih di TPS') },
          { label: 'Per Sumber Limbah', keyFn: (e) => e.sumberLimbah },
          { label: 'Per Periode', keyFn: (e) => e.periodLabel },
          { label: 'Per Tujuan Penyerahan', keyFn: (e) => e.tujuanPenyerahan ?? '(belum diangkut)' },
          { label: 'Per Status Paraf HSE', keyFn: (e) => (hasHseParaf(e) ? 'Terparaf HSE' : 'Belum diparaf HSE') },
          { label: 'Per Penandatangan HSE', keyFn: (e) => e.hseParafName?.trim() || '(belum diparaf)' },
        ], [
          ['Total masuk (kg)', Math.round(b3WasteEntries.reduce((s, e) => s + (e.jumlahKg ?? 0), 0) * 100) / 100],
          ['Total masuk (ton)', Math.round(b3WasteEntries.reduce((s, e) => s + (e.jumlahTon ?? 0), 0) * 1000) / 1000],
          ['Sisa di TPS (kg)', Math.round(b3WasteEntries.reduce((s, e) => s + (e.sisaTpsKg ?? 0), 0) * 100) / 100],
          ['Baris terparaf HSE', b3WasteEntries.filter((e) => hasHseParaf(e)).length],
          ['Baris belum diparaf HSE', b3WasteEntries.filter((e) => !hasHseParaf(e)).length],
        ]),
        ...buildRecordSheets(yearScopedModuleRecords, { dataSheetName: 'Data Monitoring & Checklist' }),
      ],
    }, format);
  };

  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState<LimbahB3Tab>('logbook');
  const [pendingChecklistArea, setPendingChecklistArea] = useState<
    string | null
  >(null);

  const monitoringRef = useRef<LimbahB3MonitoringHandle>(null);
  const checklistRef = useRef<LimbahB3ChecklistHandle>(null);

  const b3Records = useMemo(
    () => records.filter((r) => r.moduleId === 'ling_limbah_b3'),
    [records]
  );

  const summary = useMemo(
    () => computeLimbahB3Summary(b3Records),
    [b3Records]
  );

  const logbookSummary = useMemo(
    () => summarizeB3WasteEntries(b3WasteEntries),
    [b3WasteEntries]
  );

  // Handoff from Pemantauan -> Checklist pre-filled with chosen unit/TPS area
  useEffect(() => {
    if (activeTab === 'checklist' && pendingChecklistArea) {
      const area = pendingChecklistArea;
      setPendingChecklistArea(null);
      const timer = setTimeout(() => {
        checklistRef.current?.openCreateModal(area);
      }, 40);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [activeTab, pendingChecklistArea]);

  // Deep-link from Dashboard / Notifications / Search
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const found = b3Records.find((r) => r.id === initialInspectRecordId);
    if (!found) {
      onClearInitialInspect?.();
      return;
    }
    if (isLimbahB3ChecklistRecord(found)) {
      setActiveTab('checklist');
      setTimeout(() => checklistRef.current?.openRecordById(found.id), 50);
    } else {
      setActiveTab('monitoring');
      setTimeout(() => monitoringRef.current?.openRecordById(found.id), 50);
    }
    onClearInitialInspect?.();
  }, [initialInspectRecordId, b3Records, onClearInitialInspect]);

  const handleStartChecklistForArea = (area: string) => {
    setPendingChecklistArea(area);
    setActiveTab('checklist');
  };

  const handleHeaderExport = () => {
    if (activeTab === 'monitoring') {
      monitoringRef.current?.openExportReport();
    } else {
      checklistRef.current?.openExportReport();
    }
  };

  const handleHeaderPrimaryAction = () => {
    if (activeTab === 'monitoring') {
      monitoringRef.current?.openCreateModal();
    } else {
      checklistRef.current?.openCreateModal();
    }
  };

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className={`rounded-2xl border p-5 ${cardSurface}`}>
        <div className="page-header page-header-start">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-orange-600 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Biohazard className="w-6 h-6" />
            </div>
            <div className="min-w-[8.5rem]">
              <div className="break-normal text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Lingkungan · MHKN
              </div>
              <h1 className="text-lg sm:text-2xl leading-snug font-extrabold tracking-tight mt-0.5 page-header-title">
                Limbah B3
              </h1>
            </div>
          </div>

          <div className="page-header-actions">
            {activeTab === 'logbook' ? null : (
              <>
                <YearSelect id="limbah-b3-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
                <ExportAllButton onExport={handleExportAllData} />
                <button
                  type="button"
                  onClick={handleHeaderExport}
                  className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                    isDark
                      ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <FileDown className="w-4 h-4" />
                  Export Laporan
                </button>
                <button
                  type="button"
                  onClick={handleHeaderPrimaryAction}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer transition-colors shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  {activeTab === 'monitoring'
                    ? 'Catat Timbulan / Pengangkutan'
                    : 'Isi Checklist Limbah B3'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Connected Alur Data Strip (Zero Numeric Prefixes) */}
        <div
          className={`mt-4 pt-4 border-t flex flex-wrap items-center gap-2 text-xs ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <span className="font-bold text-slate-500 dark:text-slate-400 mr-1">
            Alur Data Limbah B3:
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('logbook')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeTab === 'logbook'
                ? 'bg-amber-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Logbook Neraca B3
          </button>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => setActiveTab('monitoring')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeTab === 'monitoring'
                ? 'bg-orange-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Pemantauan
          </button>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => setActiveTab('checklist')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeTab === 'checklist'
                ? 'bg-gradient-to-r from-orange-600 to-amber-500 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Checklist Limbah B3
          </button>
        </div>
      </div>

      {/* 3 Connected Sub-Section Cards (Downward-Wrapping, Zero Horizontal Scroll) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('logbook')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeTab === 'logbook'
              ? isDark
                ? 'bg-amber-500/15 border-amber-500 ring-1 ring-amber-500/40'
                : 'bg-amber-50/70 border-amber-500 ring-1 ring-amber-500/25'
              : isDark
                ? 'bg-slate-900 border-slate-800 hover:border-slate-700'
                : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                activeTab === 'logbook'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Input Harian · QR TPS · Export Excel Resmi
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                activeTab === 'logbook'
                  ? 'bg-amber-600 text-white'
                  : isDark
                    ? 'bg-slate-800 text-slate-300'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {formatTonId(logbookSummary.totalMasukTon, true)} Ton
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <FileSpreadsheet
              className={`w-4 h-4 shrink-0 ${
                activeTab === 'logbook'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-400'
              }`}
            />
            <span className="text-sm font-bold">Logbook Neraca B3</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pencatatan harian tanpa kertas ({logbookSummary.rowCount} baris ·{' '}
            {formatB3KgId(logbookSummary.totalSisaTpsKg, true)} Kg di TPS), QR Scan TPS B3, dan
            export Excel resmi per bulan/3 bln/6 bln/tahun.
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('monitoring')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeTab === 'monitoring'
              ? isDark
                ? 'bg-[#0054A6]/20 border-[#0054A6] ring-1 ring-[#0054A6]/50'
                : 'bg-[#0054A6]/[0.06] border-[#0054A6] ring-1 ring-[#0054A6]/20'
              : isDark
                ? 'bg-slate-900 border-slate-800 hover:border-slate-700'
                : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                activeTab === 'monitoring'
                  ? 'text-[#0054A6] dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Timbulan, TPS B3, Masa Simpan &amp; Pengangkutan
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                activeTab === 'monitoring'
                  ? 'bg-[#0054A6] text-white'
                  : isDark
                    ? 'bg-slate-800 text-slate-300'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {summary.totalGenerationKg.toLocaleString('id-ID')} Kg
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Package
              className={`w-4 h-4 shrink-0 ${
                activeTab === 'monitoring'
                  ? 'text-[#0054A6] dark:text-sky-400'
                  : 'text-slate-400'
              }`}
            />
            <span className="text-sm font-bold">Pemantauan</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pencatatan timbulan limbah B3 harian/berkala tiap unit, penyimpanan di TPS Limbah B3, status masa simpan maksimal, dan rekap pengangkutan pihak ketiga berizin.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('checklist')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeTab === 'checklist'
              ? isDark
                ? 'bg-[#00A651]/15 border-[#00A651] ring-1 ring-[#00A651]/40'
                : 'bg-[#00A651]/[0.06] border-[#00A651] ring-1 ring-[#00A651]/25'
              : isDark
                ? 'bg-slate-900 border-slate-800 hover:border-slate-700'
                : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                activeTab === 'checklist'
                  ? 'text-[#00A651]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Inspeksi Pengelolaan Limbah B3 &amp; Ruang TPS
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                activeTab === 'checklist'
                  ? 'bg-[#00A651] text-white'
                  : isDark
                    ? 'bg-slate-800 text-slate-300'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {summary.checklistCount} Checklist
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <ClipboardCheck
              className={`w-4 h-4 shrink-0 ${
                activeTab === 'checklist' ? 'text-[#00A651]' : 'text-slate-400'
              }`}
            />
            <span className="text-sm font-bold">Checklist</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Checklist Pengelolaan Limbah B3 meliputi pemilahan, pelabelan simbol B3, kondisi ruang TPS, dan kelengkapan manifes.
          </p>
        </button>
      </div>

      {/* Active Sub-Section Content */}
      {activeTab === 'logbook' ? (
        <B3WasteLogbookSection
          user={user}
          theme={theme}
          entries={b3WasteEntries}
          customLogoUrl={customLogoUrl}
          onCreateEntry={onCreateB3Waste}
          onUpdateEntry={onUpdateB3Waste}
          onParafEntry={onParafB3Waste}
          onDeleteEntry={onDeleteB3Waste}
          onImportEntries={onImportB3Waste}
          onRecordPickup={onPickupB3Waste}
          onOpenB3TpsScanMode={onOpenB3TpsScanMode}
        />
      ) : activeTab === 'monitoring' ? (
        <LimbahB3MonitoringSection
          ref={monitoringRef}
          user={user}
          theme={theme}
          records={b3Records}
          onStartChecklistForArea={handleStartChecklistForArea}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : (
        <LimbahB3ChecklistSection
          ref={checklistRef}
          user={user}
          theme={theme}
          records={b3Records}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}
    </div>
  );
}
