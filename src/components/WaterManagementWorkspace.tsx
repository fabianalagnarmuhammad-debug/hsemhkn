import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Droplets,
  buildRecordSheets,
  downloadExportWorkbook,
  type ExportFormat,
} from '../utils/exportAllData';
import { WATER_FLOW } from '../utils/exportFlows';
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
  BarChart3,
  ClipboardList,
  Droplets,
  FileDown,
  FlaskConical,
  Plus,
  Waves,
} from 'lucide-react';
import {
  computeWaterOperationalSummary,
  isCleanWaterRoRecord,
  isWaterLabMeasurementRecord,
  isWastewaterDebitRecord,
} from '../data/waterManagementConfig';
import type { HseRecord, RecordStatus, SessionUser } from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import {
  WaterLabMeasurementSection,
  WaterMonitoringSection,
  type WaterLabMeasurementHandle,
  type WaterLabPrefill,
  type WaterMonitoringHandle,
} from './WaterManagementMonitoringLabSections';
import {
  CleanWaterRoSection,
  WastewaterDebitSection,
  type WaterSectionHandle,
} from './WaterManagementSourceSections';

type WaterStage = 'source' | 'monitoring' | 'measurement';
type WaterSourceSubTab = 'wastewater' | 'clean_ro';

interface WaterManagementWorkspaceProps {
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

export function WaterManagementWorkspace({
  user,
  theme,
  records: allRecords,
  initialInspectRecordId,
  onClearInitialInspect,
  onCreateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: WaterManagementWorkspaceProps) {
  // Filter tahun bersama (rentang: tahun data tertua/2026 s.d. tahun berjalan + 10).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'ling_air_limbah'),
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
      flows: [WATER_FLOW],
      title: 'Export Semua Data — Pengelolaan Air & Air Limbah',
      slug: 'air-limbah',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: buildRecordSheets(yearScopedModuleRecords),
    }, format);
  };

  const isDark = theme === 'dark';
  const [activeStage, setActiveStage] = useState<WaterStage>('source');
  const [sourceSubTab, setSourceSubTab] =
    useState<WaterSourceSubTab>('wastewater');
  const [pendingLabPrefill, setPendingLabPrefill] =
    useState<WaterLabPrefill | null>(null);

  const wastewaterRef = useRef<WaterSectionHandle>(null);
  const cleanRoRef = useRef<WaterSectionHandle>(null);
  const monitoringRef = useRef<WaterMonitoringHandle>(null);
  const labRef = useRef<WaterLabMeasurementHandle>(null);

  const waterRecords = useMemo(
    () => records.filter((r) => r.moduleId === 'ling_air_limbah'),
    [records]
  );

  const summary = useMemo(
    () => computeWaterOperationalSummary(waterRecords),
    [waterRecords]
  );

  const labCount = useMemo(
    () => waterRecords.filter(isWaterLabMeasurementRecord).length,
    [waterRecords]
  );

  const totalOperationalCount =
    summary.wastewaterCount + summary.cleanWaterRoCount;

  // When switching from Pemantauan -> Pengukuran with a pre-filled sampling point/category
  useEffect(() => {
    if (activeStage === 'measurement' && pendingLabPrefill) {
      const prefill = pendingLabPrefill;
      setPendingLabPrefill(null);
      const timer = setTimeout(() => {
        labRef.current?.openCreateModal(prefill);
      }, 40);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [activeStage, pendingLabPrefill]);

  // Support deep-link inspection from Dashboard / Global Search / Notifications
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const target = waterRecords.find((r) => r.id === initialInspectRecordId);
    if (!target) {
      onClearInitialInspect?.();
      return;
    }
    if (isWaterLabMeasurementRecord(target)) {
      setActiveStage('measurement');
      setTimeout(() => labRef.current?.openRecordById(target.id), 50);
    } else if (isCleanWaterRoRecord(target)) {
      setActiveStage('source');
      setSourceSubTab('clean_ro');
      setTimeout(() => cleanRoRef.current?.openRecordById(target.id), 50);
    } else if (isWastewaterDebitRecord(target)) {
      setActiveStage('source');
      setSourceSubTab('wastewater');
      setTimeout(() => wastewaterRef.current?.openRecordById(target.id), 50);
    }
    onClearInitialInspect?.();
  }, [initialInspectRecordId, waterRecords, onClearInitialInspect]);

  const handleStartLabFromMonitoring = (prefill: WaterLabPrefill) => {
    setPendingLabPrefill(prefill);
    setActiveStage('measurement');
  };

  const handleInspectSourceFromMonitoring = (
    recordId: string,
    sourceKind: 'wastewater_debit' | 'clean_water_ro'
  ) => {
    setActiveStage('source');
    if (sourceKind === 'clean_water_ro') {
      setSourceSubTab('clean_ro');
      setTimeout(() => cleanRoRef.current?.openRecordById(recordId), 50);
    } else {
      setSourceSubTab('wastewater');
      setTimeout(() => wastewaterRef.current?.openRecordById(recordId), 50);
    }
  };

  const handleHeaderExport = () => {
    if (activeStage === 'source') {
      if (sourceSubTab === 'wastewater') {
        wastewaterRef.current?.openExportReport();
      } else {
        cleanRoRef.current?.openExportReport();
      }
    } else if (activeStage === 'monitoring') {
      monitoringRef.current?.openExportReport();
    } else {
      labRef.current?.openExportReport();
    }
  };

  const handleHeaderPrimaryAction = () => {
    if (activeStage === 'source') {
      if (sourceSubTab === 'clean_ro') {
        cleanRoRef.current?.openCreateModal();
      } else {
        wastewaterRef.current?.openCreateModal();
      }
    } else if (activeStage === 'measurement') {
      labRef.current?.openCreateModal();
    } else {
      setActiveStage('measurement');
      requestAnimationFrame(() => labRef.current?.openCreateModal());
    }
  };

  const primaryActionLabel =
    activeStage === 'source'
      ? sourceSubTab === 'clean_ro'
        ? 'Input Air Bersih & RO'
        : 'Input Debit Air Limbah'
      : 'Input Hasil Uji Lab';

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';

  const stages: Array<{
    id: WaterStage;
    stepBadge: string;
    label: string;
    description: string;
    count: string;
    icon: typeof ClipboardList;
  }> = [
    {
      id: 'source',
      stepBadge: 'Input Harian / Berkala',
      label: 'Sumber Data Pencatatan',
      description: `Rekap Debit Air Limbah (${summary.wastewaterCount}) & Air Bersih/RO (${summary.cleanWaterRoCount})`,
      count: `${totalOperationalCount}`,
      icon: ClipboardList,
    },
    {
      id: 'monitoring',
      stepBadge: 'Rekapitulasi Terhubung',
      label: 'Pemantauan',
      description: `Tren debit (rerata ${summary.avgOutletM3} m³/hari), kestabilan sistem & kepatuhan harian`,
      count: `${totalOperationalCount}`,
      icon: BarChart3,
    },
    {
      id: 'measurement',
      stepBadge: 'Evaluasi Baku Mutu',
      label: 'Pengukuran',
      description:
        'Catat & unggah hasil uji lab (pH, suhu, BOD, COD, TSS, amonia, air bersih/RO)',
      count: `${labCount}`,
      icon: FlaskConical,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className={`rounded-2xl border p-5 ${cardSurface}`}>
        <div className="page-header page-header-start">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-600 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Droplets className="w-6 h-6" />
            </div>
            <div>
              <div className="whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                Lingkungan · MHKN
              </div>
              <h1 className="text-lg sm:text-2xl leading-snug font-extrabold tracking-tight mt-0.5 page-header-title">
                Air Limbah (IPAL), Air Bersih &amp; RO
              </h1>
            </div>
          </div>

          <div className="page-header-actions">
            <YearSelect id="air-limbah-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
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
              {primaryActionLabel}
            </button>
          </div>
        </div>

        {/* Connected 3-Stage Data Flow Strip */}
        <div
          className={`mt-4 pt-4 border-t flex flex-wrap items-center gap-2 text-xs ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <span className="font-bold text-slate-500 dark:text-slate-400 mr-1">
            Alur Data Modul Air Limbah:
          </span>
          <button
            type="button"
            onClick={() => {
              setActiveStage('source');
              setSourceSubTab('wastewater');
            }}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeStage === 'source' && sourceSubTab === 'wastewater'
                ? 'bg-cyan-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Rekap Debit Air Limbah
          </button>
          <span className="text-slate-400 font-bold">+</span>
          <button
            type="button"
            onClick={() => {
              setActiveStage('source');
              setSourceSubTab('clean_ro');
            }}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeStage === 'source' && sourceSubTab === 'clean_ro'
                ? 'bg-cyan-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Air Bersih &amp; RO
          </button>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => setActiveStage('monitoring')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeStage === 'monitoring'
                ? 'bg-cyan-600 text-white'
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
            onClick={() => setActiveStage('measurement')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeStage === 'measurement'
                ? 'bg-gradient-to-r from-cyan-600 to-sky-500 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Pengukuran (Uji Lab &amp; Baku Mutu)
          </button>
        </div>
      </div>

      {/* 3 Primary Stage Cards matching exact specification (Zero Horizontal Scroll) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {stages.map((stage) => {
          const Icon = stage.icon;
          const isActive = activeStage === stage.id;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setActiveStage(stage.id)}
              className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                isActive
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
                    isActive
                      ? 'text-[#0054A6] dark:text-sky-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {stage.stepBadge}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                    isActive
                      ? 'bg-[#0054A6] text-white'
                      : isDark
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {stage.count}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? 'text-[#0054A6] dark:text-sky-400'
                      : 'text-slate-400'
                  }`}
                />
                <span className="text-sm font-bold leading-snug">
                  {stage.label}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {stage.description}
              </div>
            </button>
          );
        })}
      </div>

      {/* Stage 1: Sumber Data Pencatatan (2 Sub-Sections) */}
      {activeStage === 'source' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSourceSubTab('wastewater')}
              className={`text-left rounded-xl border px-4 py-3.5 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                sourceSubTab === 'wastewater'
                  ? isDark
                    ? 'bg-[#0054A6]/25 border-[#0054A6] text-white'
                    : 'bg-[#0054A6] border-[#0054A6] text-white shadow-xs'
                  : isDark
                    ? 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700'
                    : 'bg-white border-slate-200/80 text-slate-800 hover:border-slate-300 shadow-xs'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    sourceSubTab === 'wastewater'
                      ? 'bg-white/15 text-white'
                      : isDark
                        ? 'bg-slate-800 text-sky-400'
                        : 'bg-sky-50 text-[#0054A6]'
                  }`}
                >
                  <Waves className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    Rekap Debit Air Limbah
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      sourceSubTab === 'wastewater'
                        ? 'text-sky-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Volume/debit inlet &amp; outlet IPAL harian/berkala · Rerata{' '}
                    {summary.avgOutletM3} m³/hari
                  </div>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums shrink-0 ${
                  sourceSubTab === 'wastewater'
                    ? 'bg-white/20 text-white'
                    : isDark
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-slate-100 text-slate-700'
                }`}
              >
                {summary.wastewaterCount} Log
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSourceSubTab('clean_ro')}
              className={`text-left rounded-xl border px-4 py-3.5 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                sourceSubTab === 'clean_ro'
                  ? isDark
                    ? 'bg-[#00A651]/25 border-[#00A651] text-white'
                    : 'bg-[#00A651] border-[#00A651] text-white shadow-xs'
                  : isDark
                    ? 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700'
                    : 'bg-white border-slate-200/80 text-slate-800 hover:border-slate-300 shadow-xs'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    sourceSubTab === 'clean_ro'
                      ? 'bg-white/15 text-white'
                      : isDark
                        ? 'bg-slate-800 text-emerald-400'
                        : 'bg-emerald-50 text-[#00A651]'
                  }`}
                >
                  <Droplets className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    Air Bersih &amp; RO (Reverse Osmosis)
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      sourceSubTab === 'clean_ro'
                        ? 'text-emerald-50'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Pemakaian PDAM/GWT &amp; instalasi RO · Permeate{' '}
                    {summary.totalRoPermeateM3} m³ (Recovery{' '}
                    {summary.avgRoRecoveryPct}%)
                  </div>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums shrink-0 ${
                  sourceSubTab === 'clean_ro'
                    ? 'bg-white/20 text-white'
                    : isDark
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-slate-100 text-slate-700'
                }`}
              >
                {summary.cleanWaterRoCount} Log
              </span>
            </button>
          </div>

          {sourceSubTab === 'wastewater' ? (
            <WastewaterDebitSection
              ref={wastewaterRef}
              user={user}
              theme={theme}
              records={waterRecords}
              onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
              onVerifyRecord={onVerifyRecord}
              onOpenPrintReport={onOpenPrintReport}
            />
          ) : (
            <CleanWaterRoSection
              ref={cleanRoRef}
              user={user}
              theme={theme}
              records={waterRecords}
              onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
              onVerifyRecord={onVerifyRecord}
              onOpenPrintReport={onOpenPrintReport}
            />
          )}
        </div>
      )}

      {/* Stage 2: Pemantauan */}
      {activeStage === 'monitoring' && (
        <WaterMonitoringSection
          ref={monitoringRef}
          user={user}
          theme={theme}
          records={waterRecords}
          onDeleteRecord={onDeleteRecord}
          onInspectSourceRecord={handleInspectSourceFromMonitoring}
          onStartLabMeasurement={handleStartLabFromMonitoring}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}

      {/* Stage 3: Pengukuran */}
      {activeStage === 'measurement' && (
        <WaterLabMeasurementSection
          ref={labRef}
          user={user}
          theme={theme}
          records={waterRecords}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}
    </div>
  );
}
