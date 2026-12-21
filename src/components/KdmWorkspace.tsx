import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardCheck,
  buildRecordSheets,
  downloadExportWorkbook,
  type ExportFormat,
} from '../utils/exportAllData';
import { KDM_FLOW } from '../utils/exportFlows';
import {
  buildYearOptions,
  filterRecordsByYear,
  recordYear,
  yearFilterLabel,
} from '../utils/yearOptions';
import { ExportAllButton } from './ExportAllButton';
import { YearSelect } from './YearSelect';
import {
  ArrowRight,
  ClipboardCheck,
  FileDown,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { computeKdmOverview } from '../data/kdmConfig';
import type { HseRecord, RecordStatus, SessionUser } from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import {
  KdmChecklistSection,
  KdmMonitoringSection,
  type KdmChecklistPrefill,
  type KdmChecklistSectionHandle,
  type KdmMonitoringSectionHandle,
} from './KdmSections';

type KdmTab = 'monitoring' | 'checklist';

interface KdmWorkspaceProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  initialInspectRecordId?: string | null;
  onClearInitialInspect?: () => void;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (
    recordId: string,
    status: RecordStatus,
    verificationNote: string
  ) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export function KdmWorkspace({
  user,
  theme,
  records: allRecords,
  initialInspectRecordId,
  onClearInitialInspect,
  onCreateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: KdmWorkspaceProps) {
  // Filter tahun bersama (rentang: tahun data tertua/2026 s.d. tahun berjalan + 10).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'ling_kdm'),
    [allRecords]
  );
  const availableYears = useMemo(
    () => buildYearOptions(moduleAllRecords.map((r) => recordYear(r))),
    [moduleAllRecords]
  );
  const records = useMemo(
    () => filterRecordsByYear(allRecords, yearFilter),
    [allRecords, yearFilter]
  );
  const yearScopedModuleRecords = useMemo(
    () => filterRecordsByYear(moduleAllRecords, yearFilter),
    [moduleAllRecords, yearFilter]
  );
  const handleExportAllData = async (format: ExportFormat) => {
    await downloadExportWorkbook({
      flows: [KDM_FLOW],
      title: 'Export Semua Data — Kawasan Dilarang Merokok (KDM)',
      slug: 'kawasan-dilarang-merokok',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: buildRecordSheets(yearScopedModuleRecords),
    }, format);
  };

  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState<KdmTab>('monitoring');
  const [pendingChecklistPrefill, setPendingChecklistPrefill] =
    useState<KdmChecklistPrefill | null>(null);
  const [pendingInspectId, setPendingInspectId] = useState<string | null>(null);

  const monitoringRef = useRef<KdmMonitoringSectionHandle>(null);
  const checklistRef = useRef<KdmChecklistSectionHandle>(null);

  const kdmRecords = useMemo(
    () => records.filter((r) => r.moduleId === 'ling_kdm'),
    [records]
  );

  const overview = useMemo(() => computeKdmOverview(kdmRecords), [kdmRecords]);

  // Handoff from Pemantauan -> Checklist pre-filled with chosen location & floor
  useEffect(() => {
    if (activeTab === 'checklist' && pendingChecklistPrefill) {
      const prefill = pendingChecklistPrefill;
      setPendingChecklistPrefill(null);
      const timer = setTimeout(() => {
        checklistRef.current?.openCreateModal(prefill);
      }, 40);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [activeTab, pendingChecklistPrefill]);

  // Handoff from Pemantauan -> Checklist Detail modal
  useEffect(() => {
    if (activeTab === 'checklist' && pendingInspectId) {
      const recId = pendingInspectId;
      setPendingInspectId(null);
      const timer = setTimeout(() => {
        checklistRef.current?.openRecordById(recId);
      }, 40);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [activeTab, pendingInspectId]);

  // Deep-link from Dashboard / Notifications / Search
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const found = kdmRecords.find((r) => r.id === initialInspectRecordId);
    if (found) {
      setActiveTab('checklist');
      setPendingInspectId(found.id);
    }
    onClearInitialInspect?.();
  }, [initialInspectRecordId, kdmRecords, onClearInitialInspect]);

  const handleStartChecklistForArea = (prefill: KdmChecklistPrefill) => {
    setPendingChecklistPrefill(prefill);
    setActiveTab('checklist');
  };

  const handleInspectFromMonitoring = (recordId: string) => {
    setPendingInspectId(recordId);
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
    if (activeTab === 'checklist') {
      checklistRef.current?.openCreateModal();
    } else {
      setActiveTab('checklist');
      setTimeout(() => checklistRef.current?.openCreateModal(), 40);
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
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-teal-600 to-teal-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <div className="min-w-[8.5rem]">
              <div className="break-normal text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Lingkungan · MHKN
              </div>
              <h1 className="text-lg sm:text-2xl leading-snug font-extrabold tracking-tight mt-0.5 page-header-title">
                Kawasan Dilarang Merokok
              </h1>
            </div>
          </div>

          <div className="page-header-actions">
            <YearSelect id="kawasan-dilarang-merokok-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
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
              Isi Checklist KDM
            </button>
          </div>
        </div>

        {/* Connected Alur Data Strip (Clean Labels Without Numeric Prefixes) */}
        <div
          className={`mt-4 pt-4 border-t flex flex-wrap items-center gap-2 text-xs ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <span className="font-bold text-slate-500 dark:text-slate-400 mr-1">
            Alur Data Kawasan Dilarang Merokok:
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('monitoring')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeTab === 'monitoring'
                ? 'bg-teal-600 text-white'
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
                ? 'bg-gradient-to-r from-teal-600 to-emerald-500 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Checklist
          </button>
        </div>
      </div>

      {/* 2 Connected Sub-Section Cards (Downward-Wrapping, Zero Horizontal Scroll) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
              Pengawasan Kepatuhan Area RS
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
              {overview.monitoredAreas}/{overview.totalCatalogAreas} Area
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <ShieldCheck
              className={`w-4 h-4 shrink-0 ${
                activeTab === 'monitoring'
                  ? 'text-[#0054A6] dark:text-sky-400'
                  : 'text-slate-400'
              }`}
            />
            <span className="text-sm font-bold">Pemantauan</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Rekapitulasi status kepatuhan area, keberadaan rambu/poster larangan merokok, serta catatan temuan pelanggaran atau puntung rokok.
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
              Inspeksi Rutin &amp; Tindak Lanjut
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
              {overview.totalInspections} Checklist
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
            Formulir &amp; tabel Checklist Kawasan Dilarang Merokok per lokasi/lantai, pencatatan status kepatuhan, serta dokumentasi tindak lanjut pemeriksaan.
          </p>
        </button>
      </div>

      {/* Active Sub-Section Content */}
      {activeTab === 'monitoring' ? (
        <KdmMonitoringSection
          ref={monitoringRef}
          user={user}
          theme={theme}
          records={kdmRecords}
          onDeleteRecord={onDeleteRecord}
          onStartChecklistForArea={handleStartChecklistForArea}
          onInspectRecord={handleInspectFromMonitoring}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : (
        <KdmChecklistSection
          ref={checklistRef}
          user={user}
          theme={theme}
          records={kdmRecords}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}
    </div>
  );
}
