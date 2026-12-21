import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildRecordSheets,
  downloadExportWorkbook,
  type ExportFormat,
} from '../utils/exportAllData';
import { PEST_FLOW } from '../utils/exportFlows';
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
  Bug,
  ClipboardList,
  FileDown,
  GitBranch,
  Plus,
  SearchCheck,
} from 'lucide-react';
import {
  buildPestUnitBreakdown,
  getPestCaseCount,
  isPestComplaintRecord,
  isPestFindingRecord,
  isPestRcaRecord,
} from '../data/pestControlConfig';
import type { HseRecord, RecordStatus, SessionUser } from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import {
  PestComplaintSection,
  PestFindingSection,
  type PestRcaPrefill,
  type PestSectionHandle,
} from './PestControlSourceSections';
import {
  PestMonitoringChartsSection,
  PestRcaSection,
  type PestMonitoringChartsHandle,
  type PestRcaHandle,
} from './PestControlAnalyticsRcaSections';

type PestTab = 'complaint' | 'finding' | 'charts' | 'rca';

interface PestControlWorkspaceProps {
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

export function PestControlWorkspace({
  user,
  theme,
  records: allRecords,
  initialInspectRecordId,
  onClearInitialInspect,
  onCreateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: PestControlWorkspaceProps) {
  // Filter tahun bersama (rentang: tahun data tertua/2026 s.d. tahun berjalan + 10).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'ling_pest_control'),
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
      flows: [PEST_FLOW],
      title: 'Export Semua Data — Pest Control',
      slug: 'pest-control',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: buildRecordSheets(yearScopedModuleRecords),
    }, format);
  };

  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState<PestTab>('complaint');
  const [pendingRcaPrefill, setPendingRcaPrefill] =
    useState<PestRcaPrefill | null>(null);

  const complaintRef = useRef<PestSectionHandle>(null);
  const findingRef = useRef<PestSectionHandle>(null);
  const chartsRef = useRef<PestMonitoringChartsHandle>(null);
  const rcaRef = useRef<PestRcaHandle>(null);

  const pestRecords = useMemo(
    () => records.filter((r) => r.moduleId === 'ling_pest_control'),
    [records]
  );

  const counts = useMemo(() => {
    const complaints = pestRecords.filter(isPestComplaintRecord);
    const findings = pestRecords.filter(isPestFindingRecord);
    const rcas = pestRecords.filter(isPestRcaRecord);
    const totalComplaintCases = complaints.reduce(
      (sum, r) => sum + getPestCaseCount(r),
      0
    );
    const totalFindingCases = findings.reduce(
      (sum, r) => sum + getPestCaseCount(r),
      0
    );
    const hotspotCount = buildPestUnitBreakdown(pestRecords).filter(
      (u) => u.isHotspot
    ).length;

    return {
      complaintCount: complaints.length,
      complaintCases: totalComplaintCases,
      findingCount: findings.length,
      findingCases: totalFindingCases,
      totalCases: totalComplaintCases + totalFindingCases,
      hotspotCount,
      rcaCount: rcas.length,
    };
  }, [pestRecords]);

  // Deep-link support when opening a specific Pest Control record from Dashboard / Notifications
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const target = pestRecords.find((r) => r.id === initialInspectRecordId);
    if (!target) {
      onClearInitialInspect?.();
      return;
    }
    if (isPestRcaRecord(target)) {
      setActiveTab('rca');
      setTimeout(() => rcaRef.current?.openRecordById(target.id), 50);
    } else if (isPestFindingRecord(target)) {
      setActiveTab('finding');
    } else {
      setActiveTab('complaint');
    }
    onClearInitialInspect?.();
  }, [initialInspectRecordId, pestRecords, onClearInitialInspect]);

  // Open pre-filled RCA modal once RCA tab is mounted
  useEffect(() => {
    if (activeTab === 'rca' && pendingRcaPrefill) {
      const prefill = pendingRcaPrefill;
      setPendingRcaPrefill(null);
      requestAnimationFrame(() => {
        rcaRef.current?.openCreateModal(prefill);
      });
    }
  }, [activeTab, pendingRcaPrefill]);

  const handleStartRcaForPrefill = (prefill: PestRcaPrefill) => {
    if (activeTab === 'rca') {
      rcaRef.current?.openCreateModal(prefill);
    } else {
      setPendingRcaPrefill(prefill);
      setActiveTab('rca');
    }
  };

  const handleHeaderExport = () => {
    if (activeTab === 'complaint') complaintRef.current?.openExportReport();
    else if (activeTab === 'finding') findingRef.current?.openExportReport();
    else if (activeTab === 'charts') chartsRef.current?.openExportReport();
    else rcaRef.current?.openExportReport();
  };

  const handleHeaderPrimaryAction = () => {
    if (activeTab === 'complaint') complaintRef.current?.openCreateModal();
    else if (activeTab === 'finding') findingRef.current?.openCreateModal();
    else if (activeTab === 'charts') {
      setActiveTab('rca');
      requestAnimationFrame(() => rcaRef.current?.openCreateModal());
    } else {
      rcaRef.current?.openCreateModal();
    }
  };

  const primaryActionLabel =
    activeTab === 'complaint'
      ? 'Input Komplain Harian'
      : activeTab === 'finding'
        ? 'Input Temuan Petugas'
        : 'Buat Analisis RCA';

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';

  const tabs: Array<{
    id: PestTab;
    stage: string;
    label: string;
    sub: string;
    badge: string;
    icon: typeof ClipboardList;
  }> = [
    {
      id: 'complaint',
      stage: '1A · Sumber Data',
      label: 'Rekap Komplain Unit Harian',
      sub: `${counts.complaintCases} kasus tercatat`,
      badge: `${counts.complaintCount}`,
      icon: ClipboardList,
    },
    {
      id: 'finding',
      stage: '1B · Sumber Data',
      label: 'Temuan Petugas',
      sub: `${counts.findingCases} titik inspeksi HSE/Vendor`,
      badge: `${counts.findingCount}`,
      icon: SearchCheck,
    },
    {
      id: 'charts',
      stage: '2 · Visualisasi Otomatis',
      label: 'Grafik Pemantauan',
      sub: `${counts.hotspotCount} area hotspot terdeteksi`,
      badge: `${counts.totalCases}`,
      icon: BarChart3,
    },
    {
      id: 'rca',
      stage: '3 · Tindak Lanjut',
      label: 'Analisis RCA',
      sub: 'Akar masalah & rencana CAPA',
      badge: `${counts.rcaCount}`,
      icon: GitBranch,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Module Header */}
      <div className={`rounded-2xl border p-5 ${cardSurface}`}>
        <div className="page-header page-header-start">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-lime-600 to-green-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Bug className="w-6 h-6" />
            </div>
            <div>
              <div className="whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-lime-700 dark:text-lime-400">
                Lingkungan · MHKN
              </div>
              <h1 className="text-lg sm:text-2xl leading-snug font-extrabold tracking-tight mt-0.5 page-header-title">
                Pest Control &amp; Pengendalian Vektor
              </h1>
            </div>
          </div>

          <div className="page-header-actions">
            <YearSelect id="pest-control-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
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

        {/* Connected 3-Stage Data Flow Indicator */}
        <div
          className={`mt-4 pt-4 border-t flex flex-wrap items-center gap-2 text-xs ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <span className="font-bold text-slate-500 dark:text-slate-400 mr-1">
            Alur Data Terintegrasi:
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('complaint')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeTab === 'complaint' || activeTab === 'finding'
                ? 'bg-lime-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            1. Sumber Data (Komplain Unit &amp; Temuan Petugas)
          </button>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => setActiveTab('charts')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeTab === 'charts'
                ? 'bg-lime-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            2. Grafik Pemantauan Tren
          </button>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => setActiveTab('rca')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeTab === 'rca'
                ? 'bg-gradient-to-r from-lime-600 to-green-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            3. Analisis RCA &amp; Tindakan Perbaikan
          </button>
        </div>
      </div>

      {/* 4 Downward-Wrapping Pillar Navigation Cards (No Horizontal Scroll) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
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
                  {tab.stage}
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
                  {tab.badge}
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
                <span className="text-sm font-bold leading-snug">{tab.label}</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {tab.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Sub-Section Content */}
      {activeTab === 'complaint' && (
        <PestComplaintSection
          ref={complaintRef}
          user={user}
          theme={theme}
          records={pestRecords}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onStartRcaForPrefill={handleStartRcaForPrefill}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}

      {activeTab === 'finding' && (
        <PestFindingSection
          ref={findingRef}
          user={user}
          theme={theme}
          records={pestRecords}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onStartRcaForPrefill={handleStartRcaForPrefill}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}

      {activeTab === 'charts' && (
        <PestMonitoringChartsSection
          ref={chartsRef}
          user={user}
          theme={theme}
          records={pestRecords}
          onStartRcaForPrefill={handleStartRcaForPrefill}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}

      {activeTab === 'rca' && (
        <PestRcaSection
          ref={rcaRef}
          user={user}
          theme={theme}
          records={pestRecords}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}
    </div>
  );
}
