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
import { HeartPulse, Biohazard, Plus, Printer, ShieldAlert, Stethoscope, UserCheck, ArrowRight } from 'lucide-react';
import { ModuleHeaderCard } from './ModuleHeaderCard';
import {
  isInfectionRiskAreaRecord,
  isStaffInfectionExposureRecord,
  isStaffMcuRecord,
  isViolenceRiskAreaRecord,
} from '../data/occupationalHealthConfig';
import type { HseRecord, RecordStatus, SessionUser } from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import {
  StaffHealthMonitoringSection,
  type StaffHealthMonitoringHandle,
} from './StaffHealthMonitoringSection';
import {
  StaffInfectionExposureSection,
  type StaffInfectionExposureHandle,
} from './StaffInfectionExposureSection';
import {
  ViolenceRiskAreaSection,
  type ViolenceRiskAreaHandle,
} from './ViolenceRiskAreaSection';
import {
  MonitoringMcuSection,
  type MonitoringMcuHandle,
} from './MonitoringMcuSection';
import { canViewMonitoringMcu } from '../utils/authAccess';
import { isMonitoringMcuRecord } from '../utils/employeeCoverage';

interface OccupationalHealthWorkspaceProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  initialInspectRecordId?: string | null;
  onClearInitialInspect?: () => void;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord?: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  /** Pindah langsung ke Pengukuran Ergonomi Kerja (Lingkungan). */
  onNavigateErgonomi?: () => void;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type HealthPillar = 'infection_exposure' | 'staff_mcu' | 'violence_areas' | 'monitoring_mcu';

export function OccupationalHealthWorkspace({
  user,
  theme,
  records: allRecords,
  initialInspectRecordId,
  onClearInitialInspect,
  onCreateRecord,
  onUpdateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onOpenPrintReport,
  onNavigateErgonomi,
}: OccupationalHealthWorkspaceProps) {
  // Monitoring MCU (no. 5) dan MCU staf lama (no. 2) hanya HSE & HC.
  const canViewMcu = canViewMonitoringMcu(user.accessRole);
  // Filter tahun bersama (rentang: tahun data tertua/2026 s.d. tahun berjalan + 10).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'k3_kesehatan_kerja'),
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
      flows: catalogFlow('k3_kesehatan_kerja'),
      title: 'Export Semua Data — Kesehatan Kerja',
      slug: 'kesehatan-kerja',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: [
        ...buildRecordSheets(yearScopedModuleRecords),
        ...([
          ['Paparan Infeksi Staf', isStaffInfectionExposureRecord],
          ['Area Risiko Infeksi', isInfectionRiskAreaRecord],
          ...(canViewMcu ? [['MCU Staf', isStaffMcuRecord] as const] : []),
          ...(canViewMcu ? [['Monitoring MCU', isMonitoringMcuRecord] as const] : []),
          ['Area Risiko Kekerasan', isViolenceRiskAreaRecord],
        ] as const)
          .filter(([, pred]) => yearScopedModuleRecords.some(pred))
          .map(([label, pred]) => ({
            ...buildRecordSheets(yearScopedModuleRecords.filter(pred), { perSubflowSheets: false })[0],
            name: label,
          })),
      ],
    }, format);
  };
  const handleExportSubbagian = async (format: ExportFormat) => {
    const pillarMap = {
      infection_exposure: ['Paparan Infeksi Staf', isStaffInfectionExposureRecord],
      staff_mcu: ['MCU Staf', isStaffMcuRecord],
      violence_areas: ['Area Risiko Kekerasan', isViolenceRiskAreaRecord],
      monitoring_mcu: ['Monitoring MCU', isMonitoringMcuRecord],
    } as const;
    const [label, pred] = pillarMap[activePillar];
    await downloadExportWorkbook({
      flows: catalogFlow('k3_kesehatan_kerja'),
      title: `Export Subbagian — ${label}`,
      slug: `kesehatan-kerja-${activePillar}`,
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: buildRecordSheets(yearScopedModuleRecords.filter(pred)),
    }, format);
  };

  const [activePillar, setActivePillar] = useState<HealthPillar>('infection_exposure');
  const infectionRef = useRef<StaffInfectionExposureHandle | null>(null);
  const mcuRef = useRef<StaffHealthMonitoringHandle | null>(null);
  const monitoringMcuRef = useRef<MonitoringMcuHandle | null>(null);
  const violenceRef = useRef<ViolenceRiskAreaHandle | null>(null);

  const pillarCounts = useMemo(() => {
    const staffInf = records.filter(isStaffInfectionExposureRecord).length;
    const areaInf = records.filter(isInfectionRiskAreaRecord).length;
    const mcu = records.filter(isStaffMcuRecord).length;
    const vio = records.filter(isViolenceRiskAreaRecord).length;
    return {
      infection_exposure: staffInf + areaInf,
      staff_mcu: mcu,
      violence_areas: vio,
      monitoring_mcu: records.filter(isMonitoringMcuRecord).length,
    };
  }, [records]);

  // Route incoming record deep-link from Global Search / Notifications to matching pillar
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const target = records.find((r) => r.id === initialInspectRecordId);
    if (target) {
      if (isStaffInfectionExposureRecord(target)) {
        setActivePillar('infection_exposure');
        setTimeout(() => infectionRef.current?.focusSubTab('staff_exposure'), 0);
      } else if (isInfectionRiskAreaRecord(target)) {
        setActivePillar('infection_exposure');
        setTimeout(() => infectionRef.current?.focusSubTab('risk_mapping'), 0);
      } else if (isMonitoringMcuRecord(target)) {
        if (canViewMcu) setActivePillar('monitoring_mcu');
      } else if (isStaffMcuRecord(target)) {
        if (canViewMcu) setActivePillar('staff_mcu');
      } else if (isViolenceRiskAreaRecord(target)) {
        setActivePillar('violence_areas');
      }
      onClearInitialInspect?.();
    }
  }, [initialInspectRecordId, records, onClearInitialInspect, canViewMcu]);

  useEffect(() => {
    if (!canViewMcu && (activePillar === 'staff_mcu' || activePillar === 'monitoring_mcu')) {
      setActivePillar('infection_exposure');
    }
  }, [canViewMcu, activePillar]);

  const primaryActionLabel = useMemo(() => {
    switch (activePillar) {
      case 'infection_exposure':
        return 'Input Paparan / Mapping';
      case 'staff_mcu':
        return 'Input Pemeriksaan MCU';
      case 'monitoring_mcu':
        return 'Input Monitoring MCU';
      case 'violence_areas':
      default:
        return 'Tambah Area Kekerasan';
    }
  }, [activePillar]);

  const handleExportCurrent = () => {
    if (activePillar === 'infection_exposure') {
      infectionRef.current?.openExportReport();
      return;
    }
    if (activePillar === 'staff_mcu') {
      mcuRef.current?.openExportReport();
      return;
    }
    if (activePillar === 'monitoring_mcu') {
      monitoringMcuRef.current?.openExportReport();
      return;
    }
    violenceRef.current?.openExportReport();
  };

  const handlePrimaryAction = () => {
    if (activePillar === 'infection_exposure') {
      infectionRef.current?.openCreateModal();
      return;
    }
    if (activePillar === 'staff_mcu') {
      mcuRef.current?.openCreateModal();
      return;
    }
    if (activePillar === 'monitoring_mcu') {
      monitoringMcuRef.current?.openCreateModal();
      return;
    }
    violenceRef.current?.openCreateModal();
  };

  return (
    <div className="space-y-5 pb-20 md:pb-8">
            <ModuleHeaderCard
        icon={HeartPulse}
        tone="rose"
        groupLabel="HSE · MHKN"
        title="Kesehatan Kerja"
        actions={
          <>
            <YearSelect id="kesehatan-kerja-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
            <ExportAllButton onExport={handleExportAllData} />
            <ExportAllButton onExport={handleExportSubbagian} label="Export Subbagian Ini" title="Unduh data subbagian yang sedang dibuka sebagai Excel, PDF, atau Word" />
            <button
              type="button"
              onClick={handleExportCurrent}
              className="min-h-[40px] px-3.5 rounded-lg border border-[#0054A6]/30 dark:border-sky-500/40 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100/80 dark:hover:bg-sky-900/50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Pratinjau &amp; Export</span>
            </button>

            <button
              type="button"
              onClick={handlePrimaryAction}
              className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{primaryActionLabel}</span>
            </button>

          </>
        }
      >
        {[
          {
            id: 'infection_exposure' as const,
            num: '1',
            label: 'Identifikasi Staf Terpapar Infeksi',
            count: pillarCounts.infection_exposure,
            Icon: Biohazard,
          },
          ...(canViewMcu
            ? [
                {
                  id: 'staff_mcu' as const,
                  num: '2',
                  label: 'Monitoring Pemeriksaan Kesehatan Staf',
                  count: pillarCounts.staff_mcu,
                  Icon: Stethoscope,
                },
              ]
            : []),
          {
            id: 'violence_areas' as const,
            num: '3',
            label: 'Daftar Area Berpotensi Kekerasan',
            count: pillarCounts.violence_areas,
            Icon: ShieldAlert,
          },
                ].map(({ id, num, label, count, Icon }) => {
          const active = activePillar === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActivePillar(id)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-300'
              }`}
            >
              <span
                className={`font-mono text-[10px] font-bold w-5 h-5 rounded inline-flex items-center justify-center shrink-0 ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-rose-50 dark:bg-slate-800 text-rose-600 dark:text-rose-300'
                }`}
              >
                {num}
              </span>
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
          {/* 4. Pengukuran Ergonomi Kerja: ditekan langsung pindah
              ke pengukuran lingkungan kerja bagian Ergonomi. */}
          <button
            type="button"
            onClick={() => onNavigateErgonomi?.()}
            className="min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors whitespace-nowrap cursor-pointer bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-teal-500/60 hover:text-teal-700 dark:hover:text-teal-300"
          >
            <span className="font-mono text-[10px] font-bold w-5 h-5 rounded inline-flex items-center justify-center shrink-0 bg-teal-50 dark:bg-slate-800 text-teal-700 dark:text-teal-300">
              4
            </span>
            <UserCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Pengukuran Ergonomi Kerja</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
          {canViewMcu && (
            <button
              type="button"
              onClick={() => setActivePillar('monitoring_mcu')}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors whitespace-nowrap cursor-pointer ${
                activePillar === 'monitoring_mcu'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-300'
              }`}
            >
              <span
                className={`font-mono text-[10px] font-bold w-5 h-5 rounded inline-flex items-center justify-center shrink-0 ${
                  activePillar === 'monitoring_mcu'
                    ? 'bg-white/20 text-white'
                    : 'bg-rose-50 dark:bg-slate-800 text-rose-600 dark:text-rose-300'
                }`}
              >
                5
              </span>
              <Stethoscope className="w-3.5 h-3.5 shrink-0" />
              <span>Monitoring MCU</span>
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                  activePillar === 'monitoring_mcu'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {pillarCounts.monitoring_mcu}
              </span>
            </button>
          )}

      </ModuleHeaderCard>

      {/* Active Pillar Content */}
      {activePillar === 'infection_exposure' ? (
        <StaffInfectionExposureSection
          ref={infectionRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : activePillar === 'monitoring_mcu' && canViewMcu ? (
        <MonitoringMcuSection
          ref={monitoringMcuRef}
          user={user}
          theme={theme}
          records={allRecords}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
        />
      ) : activePillar === 'staff_mcu' && canViewMcu ? (
        <StaffHealthMonitoringSection
          ref={mcuRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : (
        <ViolenceRiskAreaSection
          ref={violenceRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}
    </div>
  );
}
