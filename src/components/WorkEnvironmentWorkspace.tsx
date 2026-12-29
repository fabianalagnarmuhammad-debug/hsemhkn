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
  Wind,
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  FileDown,
  Plus,
  UserCheck,
} from 'lucide-react';
import {
  computeWorkEnvErgonomicsSummary,
  computeWorkEnvSummary,
  isWorkEnvErgonomicsRecord,
  isWorkEnvPlanRecord,
  isWorkEnvRealizationRecord,
} from '../data/workEnvironmentConfig';
import type { HseRecord, RecordStatus, SessionUser } from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { WorkEnvErgonomicsSection } from './WorkEnvErgonomicsSection';
import {
  WorkEnvPlanSection,
  WorkEnvRealizationSection,
  type WorkEnvRealizationHandle,
  type WorkEnvSectionHandle,
} from './WorkEnvironmentSections';

type WorkEnvTab = 'plan' | 'realization' | 'ergonomics';

interface WorkEnvironmentWorkspaceProps {
  /** Tab awal, mis. 'ergonomics' dari Kesehatan Kerja no. 4. */
  initialTab?: WorkEnvTab | null;
  onClearInitialTab?: () => void;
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
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export function WorkEnvironmentWorkspace({
  initialTab,
  onClearInitialTab,
  user,
  theme,
  records: allRecords,
  initialInspectRecordId,
  onClearInitialInspect,
  onCreateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: WorkEnvironmentWorkspaceProps) {
  // Filter tahun bersama (rentang: tahun data tertua/2026 s.d. tahun berjalan + 10).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'ling_pengukuran_kerja'),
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
      flows: catalogFlow('ling_pengukuran_kerja'),
      title: 'Export Semua Data — Pengukuran Lingkungan Kerja',
      slug: 'pengukuran-lingkungan-kerja',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: buildRecordSheets(yearScopedModuleRecords),
    }, format);
  };

  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState<WorkEnvTab>(initialTab ?? 'plan');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      onClearInitialTab?.();
    }
  }, [initialTab, onClearInitialTab]);
  const [pendingPlanIdForRealization, setPendingPlanIdForRealization] =
    useState<string | null>(null);

  const planRef = useRef<WorkEnvSectionHandle>(null);
  const realizationRef = useRef<WorkEnvRealizationHandle>(null);
  const ergonomicsRef = useRef<WorkEnvSectionHandle>(null);

  const workEnvRecords = useMemo(
    () => records.filter((r) => r.moduleId === 'ling_pengukuran_kerja'),
    [records]
  );

  const summary = useMemo(
    () => computeWorkEnvSummary(workEnvRecords),
    [workEnvRecords]
  );

  const ergonomicsSummary = useMemo(
    () => computeWorkEnvErgonomicsSummary(workEnvRecords),
    [workEnvRecords]
  );

  // Handoff from Rencana Jadwal -> Realisasi Jadwal pre-filled with chosen Plan
  useEffect(() => {
    if (activeTab === 'realization' && pendingPlanIdForRealization) {
      const planId = pendingPlanIdForRealization;
      setPendingPlanIdForRealization(null);
      const timer = setTimeout(() => {
        realizationRef.current?.openCreateModal(planId);
      }, 40);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [activeTab, pendingPlanIdForRealization]);

  // Deep-link inspection from Dashboard / Global Search / Notifications
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const target = workEnvRecords.find((r) => r.id === initialInspectRecordId);
    if (!target) {
      onClearInitialInspect?.();
      return;
    }
    if (isWorkEnvErgonomicsRecord(target)) {
      setActiveTab('ergonomics');
      setTimeout(() => ergonomicsRef.current?.openRecordById(target.id), 50);
    } else if (isWorkEnvRealizationRecord(target)) {
      setActiveTab('realization');
      setTimeout(() => realizationRef.current?.openRecordById(target.id), 50);
    } else if (isWorkEnvPlanRecord(target)) {
      setActiveTab('plan');
      setTimeout(() => planRef.current?.openRecordById(target.id), 50);
    }
    onClearInitialInspect?.();
  }, [initialInspectRecordId, workEnvRecords, onClearInitialInspect]);

  const handleStartRealizationForPlan = (planId: string) => {
    setPendingPlanIdForRealization(planId);
    setActiveTab('realization');
  };

  const handleHeaderExport = () => {
    if (activeTab === 'plan') planRef.current?.openExportReport();
    else if (activeTab === 'realization') realizationRef.current?.openExportReport();
    else ergonomicsRef.current?.openExportReport();
  };

  const handleHeaderPrimaryAction = () => {
    if (activeTab === 'plan') planRef.current?.openCreateModal();
    else if (activeTab === 'realization') realizationRef.current?.openCreateModal();
    else ergonomicsRef.current?.openCreateModal();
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
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-600 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Wind className="w-6 h-6" />
            </div>
            <div className="min-w-[8.5rem]">
              <div className="break-normal text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                Lingkungan · MHKN
              </div>
              <h1 className="text-lg sm:text-2xl leading-snug font-extrabold tracking-tight mt-0.5 page-header-title">
                Pengukuran Lingkungan Kerja
              </h1>
            </div>
          </div>

          <div className="page-header-actions">
            <YearSelect id="pengukuran-lingkungan-kerja-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
            <ExportAllButton onExport={handleExportAllData} />
            <button
              type="button"
              onClick={handleHeaderExport}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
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
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer transition-colors shadow-xs whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {activeTab === 'plan'
                ? 'Input Rencana Jadwal'
                : activeTab === 'realization'
                  ? 'Catat & Unggah Realisasi'
                  : 'Input Penilaian Ergonomi'}
            </button>
          </div>
        </div>

        {/* Connected Flow Strip */}
        <div
          className={`mt-4 pt-4 border-t flex flex-wrap items-center gap-2 text-xs ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <span className="font-bold text-slate-500 dark:text-slate-400 mr-1">
            Sub-Modul Pengukuran:
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('plan')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeTab === 'plan'
                ? 'bg-sky-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Rencana Jadwal Pelaksanaan
          </button>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => setActiveTab('realization')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeTab === 'realization'
                ? 'bg-gradient-to-r from-sky-600 to-cyan-500 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Realisasi Jadwal Pelaksanaan
          </button>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => setActiveTab('ergonomics')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeTab === 'ergonomics'
                ? 'bg-teal-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Pengukuran Ergonomi Kerja
          </button>
        </div>
      </div>

      {/* 3 Integrated Sub-Section Cards (Rencana · Realisasi · Ergonomi) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('plan')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeTab === 'plan'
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
                activeTab === 'plan'
                  ? 'text-[#0054A6] dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Jadwal Pelaksanaan · Perencanaan
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                activeTab === 'plan'
                  ? 'bg-[#0054A6] text-white'
                  : isDark
                    ? 'bg-slate-800 text-slate-300'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {summary.totalPlans} Jadwal
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <CalendarDays
              className={`w-4 h-4 shrink-0 ${
                activeTab === 'plan'
                  ? 'text-[#0054A6] dark:text-sky-400'
                  : 'text-slate-400'
              }`}
            />
            <span className="text-sm font-bold leading-snug">
              Rencana Jadwal Pelaksanaan
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Kalender &amp; target pengukuran faktor Fisik, Kimia, Biologi, dan Ergonomi ({summary.totalPlannedPoints} titik target).
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('realization')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeTab === 'realization'
              ? isDark
                ? 'bg-[#00A651]/20 border-[#00A651] ring-1 ring-[#00A651]/50'
                : 'bg-[#00A651]/[0.06] border-[#00A651] ring-1 ring-[#00A651]/20'
              : isDark
                ? 'bg-slate-900 border-slate-800 hover:border-slate-700'
                : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                activeTab === 'realization'
                  ? 'text-[#00A651]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Jadwal Pelaksanaan · Evaluasi &amp; Arsip
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                activeTab === 'realization'
                  ? 'bg-[#00A651] text-white'
                  : isDark
                    ? 'bg-slate-800 text-slate-300'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {summary.overallAchievementPct}% Capaian
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <ClipboardCheck
              className={`w-4 h-4 shrink-0 ${
                activeTab === 'realization'
                  ? 'text-[#00A651]'
                  : 'text-slate-400'
              }`}
            />
            <span className="text-sm font-bold leading-snug">
              Realisasi Jadwal Pelaksanaan
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Tanggal aktual, unggah LHU, serta perbandingan kesesuaian rencana vs realisasi ({summary.totalRealizations} arsip).
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ergonomics')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeTab === 'ergonomics'
              ? isDark
                ? 'bg-teal-600/20 border-teal-500 ring-1 ring-teal-500/50'
                : 'bg-teal-50/90 border-teal-600 ring-1 ring-teal-600/20'
              : isDark
                ? 'bg-slate-900 border-slate-800 hover:border-slate-700'
                : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                activeTab === 'ergonomics'
                  ? 'text-teal-700 dark:text-teal-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Faktor Ergonomi · Postur &amp; MSDs
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                activeTab === 'ergonomics'
                  ? 'bg-teal-600 text-white'
                  : isDark
                    ? 'bg-slate-800 text-slate-300'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {ergonomicsSummary.totalAssessments} Evaluasi
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <UserCheck
              className={`w-4 h-4 shrink-0 ${
                activeTab === 'ergonomics'
                  ? 'text-teal-600 dark:text-teal-300'
                  : 'text-slate-400'
              }`}
            />
            <span className="text-sm font-bold leading-snug">
              Pengukuran Ergonomi Kerja
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Penilaian postur REBA, RULA, ROSA VDU, NIOSH Lifting, pemetaan keluhan MSDs &amp; rekomendasi ({ergonomicsSummary.totalEvaluatedWorkers} staf).
          </div>
        </button>
      </div>

      {/* Active Sub-Section */}
      {activeTab === 'plan' ? (
        <WorkEnvPlanSection
          ref={planRef}
          user={user}
          theme={theme}
          records={workEnvRecords}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onStartRealizationForPlan={handleStartRealizationForPlan}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : activeTab === 'realization' ? (
        <WorkEnvRealizationSection
          ref={realizationRef}
          user={user}
          theme={theme}
          records={workEnvRecords}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : (
        <WorkEnvErgonomicsSection
          ref={ergonomicsRef}
          user={user}
          theme={theme}
          records={workEnvRecords}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}
    </div>
  );
}
