import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildRecordSheets,
  downloadExportWorkbook,
  type ExportFormat,
} from '../utils/exportAllData';
import { catalogFlow } from '../utils/exportFlows';
import {
  buildYearOptions,
  filterRecordsByYear,
  recordYear,
  yearFilterLabel,
} from '../utils/yearOptions';
import { ExportAllButton } from './ExportAllButton';
import { YearSelect } from './YearSelect';
import {
  BellRing,
  FileBadge2,
  FileDown,
  FolderArchive,
  Globe,
  Plus,
} from 'lucide-react';
import {
  computeEnvReportPlatformSummary,
  isEnvReportSklRecord,
} from '../data/envReportConfig';
import type {
  EnvReportPlatform,
  HseRecord,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import {
  EnvReportPlatformSection,
  type EnvReportSectionHandle,
} from './EnvReportSections';

interface EnvReportWorkspaceProps {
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
    note: string
  ) => Promise<void>;
  onSendReminder: (recordId: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export function EnvReportWorkspace({
  user,
  theme,
  records: allRecords,
  initialInspectRecordId,
  onClearInitialInspect,
  onCreateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onSendReminder,
  onOpenPrintReport,
}: EnvReportWorkspaceProps) {
  // Filter tahun bersama (rentang: tahun data tertua/2026 s.d. tahun berjalan + 10).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'ling_laporan_lingkungan'),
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
      flows: catalogFlow('ling_laporan_lingkungan'),
      title: 'Export Semua Data — Laporan Lingkungan (SIMPEL & SKL)',
      slug: 'laporan-lingkungan',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: [
        ...buildRecordSheets(yearScopedModuleRecords),
        {
          ...buildRecordSheets(yearScopedModuleRecords.filter((r) => !isEnvReportSklRecord(r)), { perSubflowSheets: false })[0],
          name: 'SIMPEL',
        },
        {
          ...buildRecordSheets(yearScopedModuleRecords.filter(isEnvReportSklRecord), { perSubflowSheets: false })[0],
          name: 'SKL',
        },
      ],
    }, format);
  };

  const isDark = theme === 'dark';
  const [activePlatform, setActivePlatform] =
    useState<EnvReportPlatform>('SKL');

  const sectionRef = useRef<EnvReportSectionHandle>(null);

  const envRecords = useMemo(
    () => records.filter((r) => r.moduleId === 'ling_laporan_lingkungan'),
    [records]
  );

  const sklSummary = useMemo(
    () => computeEnvReportPlatformSummary(envRecords, 'SKL'),
    [envRecords]
  );
  const simpelSummary = useMemo(
    () => computeEnvReportPlatformSummary(envRecords, 'SIMPEL'),
    [envRecords]
  );

  // Deep-link from Dashboard / Notifications / Search
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const found = envRecords.find((r) => r.id === initialInspectRecordId);
    if (!found) {
      onClearInitialInspect?.();
      return;
    }
    const targetPlatform: EnvReportPlatform = isEnvReportSklRecord(found)
      ? 'SKL'
      : 'SIMPEL';
    setActivePlatform(targetPlatform);
    setTimeout(() => sectionRef.current?.openRecordById(found.id), 60);
    onClearInitialInspect?.();
  }, [initialInspectRecordId, envRecords, onClearInitialInspect]);

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';

  const sklAlerts = sklSummary.overdueCount + sklSummary.upcomingCount;
  const simpelAlerts = simpelSummary.overdueCount + simpelSummary.upcomingCount;

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className={`rounded-2xl border p-5 ${cardSurface}`}>
        <div className="page-header page-header-start">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0054A6] to-[#00A651] text-white flex items-center justify-center shrink-0 shadow-sm">
              <FolderArchive className="w-6 h-6" />
            </div>
            <div className="min-w-[8.5rem]">
              <div className="break-normal text-[11px] font-bold uppercase tracking-wider text-[#0054A6] dark:text-sky-400">
                Lingkungan · Bukti Dokumen · Mayapada Hospital Kuningan
              </div>
              <h1 className="text-lg sm:text-2xl leading-snug font-extrabold tracking-tight mt-0.5 page-header-title">
                Laporan Lingkungan
              </h1>
            </div>
          </div>

          <div className="page-header-actions">
            <YearSelect id="laporan-lingkungan-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
            <ExportAllButton onExport={handleExportAllData} />
            <button
              type="button"
              onClick={() => sectionRef.current?.openExportReport()}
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
              onClick={() => sectionRef.current?.openCreateModal()}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              {activePlatform === 'SKL'
                ? 'Input & Unggah Bukti SKL'
                : 'Input & Unggah TTE SIMPEL'}
            </button>
          </div>
        </div>

        {/* Clean Bukti Dokumen Platform Strip (Zero Numeric Prefixes) */}
        <div
          className={`mt-4 pt-4 border-t flex flex-wrap items-center gap-2 text-xs ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <span className="font-bold text-slate-500 dark:text-slate-400 mr-1">
            Bukti Dokumen Pelaporan:
          </span>
          <button
            type="button"
            onClick={() => setActivePlatform('SKL')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activePlatform === 'SKL'
                ? 'bg-[#0054A6] text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            SKL
          </button>
          <span className="text-slate-400">·</span>
          <button
            type="button"
            onClick={() => setActivePlatform('SIMPEL')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activePlatform === 'SIMPEL'
                ? 'bg-[#00A651] text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            SIMPEL (KLHK)
          </button>
        </div>
      </div>

      {/* Bukti Dokumen: 2 Downward-Wrapping Platform Switcher Cards (Zero Horizontal Scroll, Zero Numeric Prefixes) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setActivePlatform('SKL')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activePlatform === 'SKL'
              ? isDark
                ? 'bg-[#0054A6]/20 border-[#0054A6] ring-1 ring-[#0054A6]/50'
                : 'bg-[#0054A6]/[0.06] border-[#0054A6] ring-1 ring-[#0054A6]/20'
              : isDark
                ? 'bg-slate-900 border-slate-800 hover:border-slate-700'
                : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-xs'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                activePlatform === 'SKL'
                  ? 'text-[#0054A6] dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Bukti Dokumen · Sistem / Dokumen SKL
            </span>
            <div className="flex items-center gap-1.5">
              {sklAlerts > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  <BellRing className="w-3 h-3" />
                  {sklAlerts} Tenggat
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                  activePlatform === 'SKL'
                    ? 'bg-[#0054A6] text-white'
                    : isDark
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-slate-100 text-slate-700'
                }`}
              >
                {sklSummary.submittedCount}/{sklSummary.total} Submit
              </span>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <FileBadge2
              className={`w-4 h-4 shrink-0 ${
                activePlatform === 'SKL'
                  ? 'text-[#0054A6] dark:text-sky-400'
                  : 'text-slate-400'
              }`}
            />
            <span className="text-sm font-bold">SKL</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Input, unggah dokumen/tanda terima, notifikasi pengingat berkala, dan rekapitulasi pelaporan lingkungan pada sistem/dokumen SKL.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActivePlatform('SIMPEL')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activePlatform === 'SIMPEL'
              ? isDark
                ? 'bg-[#00A651]/15 border-[#00A651] ring-1 ring-[#00A651]/40'
                : 'bg-[#00A651]/[0.06] border-[#00A651] ring-1 ring-[#00A651]/25'
              : isDark
                ? 'bg-slate-900 border-slate-800 hover:border-slate-700'
                : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-xs'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                activePlatform === 'SIMPEL'
                  ? 'text-[#00A651]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Bukti Dokumen · TTE SIMPEL KLHK
            </span>
            <div className="flex items-center gap-1.5">
              {simpelAlerts > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  <BellRing className="w-3 h-3" />
                  {simpelAlerts} Tenggat
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                  activePlatform === 'SIMPEL'
                    ? 'bg-[#00A651] text-white'
                    : isDark
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-slate-100 text-slate-700'
                }`}
              >
                {simpelSummary.submittedCount}/{simpelSummary.total} TTE
              </span>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <Globe
              className={`w-4 h-4 shrink-0 ${
                activePlatform === 'SIMPEL'
                  ? 'text-[#00A651]'
                  : 'text-slate-400'
              }`}
            />
            <span className="text-sm font-bold">SIMPEL</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Input, unggah bukti Tanda Terima Elektronik (TTE), notifikasi pengingat berkala, dan rekapitulasi pelaporan RKL-RPL / UKL-UPL pada sistem SIMPEL KLHK.
          </p>
        </button>
      </div>

      {/* Active Platform Section (SKL or SIMPEL) */}
      <EnvReportPlatformSection
        key={activePlatform}
        ref={sectionRef}
        platform={activePlatform}
        user={user}
        theme={theme}
        records={envRecords}
        onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
        onVerifyRecord={onVerifyRecord}
        onSendReminder={onSendReminder}
        onOpenPrintReport={onOpenPrintReport}
      />
    </div>
  );
}
