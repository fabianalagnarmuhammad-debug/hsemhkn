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
import { Biohazard, Plus, Printer, ShieldAlert, Stethoscope } from 'lucide-react';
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

interface OccupationalHealthWorkspaceProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  initialInspectRecordId?: string | null;
  onClearInitialInspect?: () => void;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type HealthPillar = 'infection_exposure' | 'staff_mcu' | 'violence_areas';

export function OccupationalHealthWorkspace({
  user,
  theme,
  records: allRecords,
  initialInspectRecordId,
  onClearInitialInspect,
  onCreateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: OccupationalHealthWorkspaceProps) {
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
          ['MCU Staf', isStaffMcuRecord],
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
      } else if (isStaffMcuRecord(target)) {
        setActivePillar('staff_mcu');
      } else if (isViolenceRiskAreaRecord(target)) {
        setActivePillar('violence_areas');
      }
      onClearInitialInspect?.();
    }
  }, [initialInspectRecordId, records, onClearInitialInspect]);

  const primaryActionLabel = useMemo(() => {
    switch (activePillar) {
      case 'infection_exposure':
        return 'Input Paparan / Mapping';
      case 'staff_mcu':
        return 'Input Pemeriksaan MCU';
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
    violenceRef.current?.openCreateModal();
  };

  return (
    <div className="space-y-5 pb-20 md:pb-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
            K3
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-0.5 text-balance">
            Kesehatan Kerja
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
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
        </div>
      </div>

      {/* 3-Pillar Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3.5">
        {[
          {
            id: 'infection_exposure' as const,
            num: '1',
            label: 'Identifikasi Staf Terpapar Infeksi',
            count: pillarCounts.infection_exposure,
            Icon: Biohazard,
          },
          {
            id: 'staff_mcu' as const,
            num: '2',
            label: 'Monitoring Pemeriksaan Kesehatan Staf',
            count: pillarCounts.staff_mcu,
            Icon: Stethoscope,
          },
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
                  ? 'bg-[#0054A6] text-white border-[#0054A6] shadow-xs'
                  : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-[#0054A6]/60 hover:text-[#0054A6] dark:hover:text-sky-300'
              }`}
            >
              <span
                className={`font-mono text-[10px] font-bold w-5 h-5 rounded inline-flex items-center justify-center shrink-0 ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0054A6] dark:text-sky-300'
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
      </div>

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
      ) : activePillar === 'staff_mcu' ? (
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
