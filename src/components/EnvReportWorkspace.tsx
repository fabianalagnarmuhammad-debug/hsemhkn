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

  const sklAlerts = sklSummary.overdueCount + sklSummary.upcomingCount;
  const simpelAlerts = simpelSummary.overdueCount + simpelSummary.upcomingCount;

  return (
    <div className="space-y-5">
      {/* Header Card — mengikuti banner gradasi biru-hijau Alur Pelaporan Insiden */}
      <div className="overflow-hidden rounded-2xl border border-sky-200/90 bg-white shadow-[0_12px_32px_-16px_rgba(0,84,166,0.22)] dark:border-slate-800 dark:bg-[#111C2E]">
        <div className="bg-gradient-to-r from-[#003B73] via-[#005EB8] to-[#008E62] px-5 py-4 text-white">
          <div className="page-header page-header-start">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white shadow-sm backdrop-blur-xs">
                <FolderArchive className="h-6 w-6" />
              </div>
              <div className="min-w-[8.5rem]">
                <div className="break-normal text-[11px] font-bold uppercase tracking-wider text-sky-100/90">
                  Lingkungan · Bukti Dokumen · Mayapada Hospital Kuningan
                </div>
                <h1 className="page-header-title mt-0.5 text-lg font-extrabold leading-snug tracking-tight text-white sm:text-2xl">
                  Laporan Lingkungan
                </h1>
              </div>
            </div>

            <div className="page-header-actions">
              <YearSelect
                id="laporan-lingkungan-year-filter"
                value={yearFilter}
                onChange={setYearFilter}
                years={availableYears}
                className="text-white"
                selectClassName="h-9 cursor-pointer rounded-xl border border-white/25 bg-white/15 px-3 text-xs font-semibold text-white shadow-xs backdrop-blur-xs focus:outline-none [&>option]:text-slate-900"
              />
              <ExportAllButton
                onExport={handleExportAllData}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/25 bg-white/15 px-3.5 text-xs font-semibold text-white shadow-xs backdrop-blur-xs transition-colors hover:bg-white/25 disabled:cursor-wait disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => sectionRef.current?.openExportReport()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3.5 text-xs font-semibold text-white shadow-xs backdrop-blur-xs transition-colors hover:bg-white/25"
              >
                <FileDown className="h-4 w-4" />
                Export Laporan
              </button>
              <button
                type="button"
                onClick={() => sectionRef.current?.openCreateModal()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 text-xs font-semibold text-white shadow-sm transition-all hover:from-amber-400 hover:to-orange-400"
              >
                <Plus className="h-4 w-4" />
                {activePlatform === 'SKL'
                  ? 'Input & Unggah Bukti SKL'
                  : 'Input & Unggah TTE SIMPEL'}
              </button>
            </div>
          </div>
        </div>

        {/* Clean Bukti Dokumen Platform Strip (Zero Numeric Prefixes) */}
        <div className="flex flex-wrap items-center gap-2 bg-gradient-to-r from-sky-50/95 via-white to-emerald-50/90 px-5 py-3.5 text-xs dark:from-[#0C2038] dark:via-[#0B2532] dark:to-[#0A2622]">
          <span className="mr-1 font-bold text-[#003B73] dark:text-sky-200">
            Bukti Dokumen Pelaporan:
          </span>
          <button
            type="button"
            aria-pressed={activePlatform === 'SKL'}
            onClick={() => setActivePlatform('SKL')}
            className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold transition-all ${
              activePlatform === 'SKL'
                ? 'bg-gradient-to-r from-[#0054A6] to-[#0EA5E9] text-white shadow-sm'
                : 'border border-sky-200 bg-white/80 text-[#0054A6] hover:border-[#0284C7] hover:bg-sky-50 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-900/60'
            }`}
          >
            SKL
          </button>
          <span className="text-teal-500 dark:text-teal-400">·</span>
          <button
            type="button"
            aria-pressed={activePlatform === 'SIMPEL'}
            onClick={() => setActivePlatform('SIMPEL')}
            className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold transition-all ${
              activePlatform === 'SIMPEL'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm'
                : 'border border-emerald-200 bg-white/80 text-emerald-700 hover:border-emerald-500 hover:bg-emerald-50 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60'
            }`}
          >
            SIMPEL (KLHK)
          </button>
        </div>
      </div>

      {/* Bukti Dokumen: 2 Downward-Wrapping Platform Switcher Cards (Zero Horizontal Scroll, Zero Numeric Prefixes) */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <button
          type="button"
          aria-pressed={activePlatform === 'SKL'}
          onClick={() => setActivePlatform('SKL')}
          className={`group cursor-pointer overflow-hidden rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 ${
            activePlatform === 'SKL'
              ? 'border-[#0284C7] bg-gradient-to-b from-sky-100/90 via-sky-50/75 to-white shadow-md ring-2 ring-[#0284C7]/30 dark:from-sky-900/60 dark:via-sky-950/55 dark:to-[#111C2E]'
              : 'border-sky-200/90 bg-gradient-to-b from-sky-50/95 via-white to-sky-50/40 hover:border-[#0284C7] hover:shadow-md dark:border-sky-800/70 dark:from-sky-950/55 dark:via-[#122238] dark:to-[#111C2E]'
          }`}
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0054A6] via-[#0284C7] to-[#38BDF8]" />
          <div className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-300">
                Bukti Dokumen · Sistem / Dokumen SKL
              </span>
              <div className="flex items-center gap-1.5">
                {sklAlerts > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-300/80 bg-gradient-to-r from-amber-100 to-orange-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 shadow-xs dark:border-amber-700/70 dark:from-amber-900/70 dark:to-orange-900/60 dark:text-amber-200">
                    <BellRing className="h-3 w-3" />
                    {sklAlerts} Tenggat
                  </span>
                )}
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ${
                    activePlatform === 'SKL'
                      ? 'bg-gradient-to-r from-[#0054A6] to-[#0EA5E9] text-white shadow-sm'
                      : 'border border-sky-200 bg-sky-50 text-[#0054A6] dark:border-sky-800/70 dark:bg-sky-950/60 dark:text-sky-300'
                  }`}
                >
                  {sklSummary.submittedCount}/{sklSummary.total} Submit
                </span>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0054A6] to-[#0EA5E9] text-white shadow-sm">
                <FileBadge2 className="h-4.5 w-4.5" />
              </span>
              <span className="font-display text-sm font-bold text-[#003B73] dark:text-white">SKL</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Input, unggah dokumen/tanda terima, notifikasi pengingat berkala, dan rekapitulasi pelaporan lingkungan pada sistem/dokumen SKL.
            </p>
          </div>
        </button>

        <button
          type="button"
          aria-pressed={activePlatform === 'SIMPEL'}
          onClick={() => setActivePlatform('SIMPEL')}
          className={`group cursor-pointer overflow-hidden rounded-2xl border text-left transition-all duration-200 hover:-translate-y-0.5 ${
            activePlatform === 'SIMPEL'
              ? 'border-emerald-500 bg-gradient-to-b from-emerald-100/85 via-teal-50/70 to-white shadow-md ring-2 ring-emerald-500/30 dark:from-emerald-900/50 dark:via-emerald-950/45 dark:to-[#111C2E]'
              : 'border-emerald-200/90 bg-gradient-to-b from-emerald-50/90 via-white to-teal-50/45 hover:border-emerald-500 hover:shadow-md dark:border-emerald-800/70 dark:from-emerald-950/45 dark:via-[#0F2422] dark:to-[#111C2E]'
          }`}
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-[#00A651] via-emerald-500 to-teal-400" />
          <div className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Bukti Dokumen · TTE SIMPEL KLHK
              </span>
              <div className="flex items-center gap-1.5">
                {simpelAlerts > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-300/80 bg-gradient-to-r from-amber-100 to-orange-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 shadow-xs dark:border-amber-700/70 dark:from-amber-900/70 dark:to-orange-900/60 dark:text-amber-200">
                    <BellRing className="h-3 w-3" />
                    {simpelAlerts} Tenggat
                  </span>
                )}
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ${
                    activePlatform === 'SIMPEL'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm'
                      : 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}
                >
                  {simpelSummary.submittedCount}/{simpelSummary.total} TTE
                </span>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
                <Globe className="h-4.5 w-4.5" />
              </span>
              <span className="font-display text-sm font-bold text-emerald-950 dark:text-white">SIMPEL</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Input, unggah bukti Tanda Terima Elektronik (TTE), notifikasi pengingat berkala, dan rekapitulasi pelaporan RKL-RPL / UKL-UPL pada sistem SIMPEL KLHK.
            </p>
          </div>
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
