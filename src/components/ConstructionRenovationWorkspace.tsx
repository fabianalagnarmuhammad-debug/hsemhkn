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
  Activity,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
  ExternalLink,
  FileDown,
  HardHat,
  Plus,
  Wrench,
} from 'lucide-react';
import { ModuleHeaderCard } from './ModuleHeaderCard';
import {
  isContractorAuditRecord,
  isPcraChecklistEvaluationRecord,
  isPcraDailyChecklistRecord,
  isPcraFollowUpRecord,
  isPcraHasilMonitoringRecord,
  isPcraMonitoringRecord,
} from '../data/constructionRenovationConfig';
import { openRiskRegisterPcra } from '../utils/riskRegisterSso';
import type { HseRecord, RecordStatus, SessionUser } from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import {
  PcraEvaluationSection,
  type PcraEvaluationHandle,
} from './PcraEvaluationSection';
import {
  PcraFollowUpSection,
  type PcraFollowUpHandle,
} from './PcraFollowUpSection';
import {
  PcraDailyChecklistFrm021Section,
  PcraHasilMonitoringSection,
  PcraMonitoringFrm021Section,
  type PcraFrm021Handle,
} from './PcraFrm021Sections';

interface ConstructionRenovationWorkspaceProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  initialInspectRecordId?: string | null;
  onClearInitialInspect?: () => void;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type ConstructionPillar =
  | 'risk_register'
  | 'pcra_followup'
  | 'contractor_audit'
  | 'pcra_daily_checklist';

type ContractorAuditSubPillar =
  | 'pcra_evaluation'
  | 'pcra_monitoring'
  | 'pcra_hasil_monitoring';

export function ConstructionRenovationWorkspace({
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
}: ConstructionRenovationWorkspaceProps) {
  // Filter tahun bersama (rentang: tahun data tertua/2026 s.d. tahun berjalan + 10).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'k3_konstruksi_renovasi'),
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
      flows: catalogFlow('k3_konstruksi_renovasi'),
      title: 'Export Semua Data — Konstruksi & Renovasi (PCRA/ICRA)',
      slug: 'konstruksi-renovasi',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: [
        ...buildRecordSheets(yearScopedModuleRecords),
        ...([
          ['PCRA — Evaluasi Checklist', isPcraChecklistEvaluationRecord],
          ['PCRA — Tindak Lanjut', isPcraFollowUpRecord],
          ['Audit Kontraktor', isContractorAuditRecord],
          ['Checklist Harian PCRA', isPcraDailyChecklistRecord],
          ['Monitoring PCRA', isPcraMonitoringRecord],
          ['Hasil Monitoring PCRA', isPcraHasilMonitoringRecord],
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
      pcra_evaluation: ['PCRA — Evaluasi Checklist', isPcraChecklistEvaluationRecord],
      pcra_followup: ['PCRA — Tindak Lanjut', isPcraFollowUpRecord],
      pcra_daily_checklist: ['Checklist Harian PCRA', isPcraDailyChecklistRecord],
      pcra_monitoring: ['Monitoring PCRA', isPcraMonitoringRecord],
      pcra_hasil_monitoring: ['Hasil Monitoring PCRA', isPcraHasilMonitoringRecord],
    } as const;
    if (effectivePillar === 'risk_register') return;
    const [label, pred] = pillarMap[effectivePillar];
    await downloadExportWorkbook({
      flows: catalogFlow('k3_konstruksi_renovasi'),
      title: `Export Subbagian — ${label}`,
      slug: `konstruksi-renovasi-${effectivePillar}`,
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: buildRecordSheets(yearScopedModuleRecords.filter(pred)),
    }, format);
  };

  const isDark = theme === 'dark';
  const [activePillar, setActivePillar] = useState<ConstructionPillar>('risk_register');
  const [activeAuditSub, setActiveAuditSub] =
    useState<ContractorAuditSubPillar>('pcra_evaluation');
  const effectivePillar =
    activePillar === 'contractor_audit' ? activeAuditSub : activePillar;
  const [ssoOpening, setSsoOpening] = useState(false);

  // Pintasan Risk Register ada di dalam bagian ini (bukan di sidebar):
  // membuka tab PCRA Risk Register FMSGA dengan SSO yang sama seperti
  // sebelumnya.
  const handleOpenRiskRegister = async () => {
    if (ssoOpening) return;
    setSsoOpening(true);
    try {
      await openRiskRegisterPcra(user);
    } finally {
      setSsoOpening(false);
    }
  };

  const evalRef = useRef<PcraEvaluationHandle | null>(null);
  const followUpRef = useRef<PcraFollowUpHandle | null>(null);
  const dailyRef = useRef<PcraFrm021Handle | null>(null);
  const monitoringRef = useRef<PcraFrm021Handle | null>(null);
  const hasilMonitoringRef = useRef<PcraFrm021Handle | null>(null);

  const counts = useMemo(
    () => ({
      pcra_evaluation: records.filter(isPcraChecklistEvaluationRecord).length,
      pcra_followup: records.filter(isPcraFollowUpRecord).length,
      contractor_audit: records.filter(isContractorAuditRecord).length,
      pcra_daily_checklist: records.filter(isPcraDailyChecklistRecord).length,
      pcra_monitoring: records.filter(isPcraMonitoringRecord).length,
      pcra_hasil_monitoring: records.filter(isPcraHasilMonitoringRecord).length,
    }),
    [records]
  );

  // Route incoming record deep-link from Global Search / Notifications
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const target = records.find((r) => r.id === initialInspectRecordId);
    if (target) {
      if (isPcraChecklistEvaluationRecord(target)) {
        setActivePillar('contractor_audit');
        setActiveAuditSub('pcra_evaluation');
      } else if (isPcraFollowUpRecord(target)) setActivePillar('pcra_followup');
      else if (isContractorAuditRecord(target)) {
        setActivePillar('contractor_audit');
        setActiveAuditSub('pcra_evaluation');
      } else if (isPcraDailyChecklistRecord(target)) setActivePillar('pcra_daily_checklist');
      else if (isPcraHasilMonitoringRecord(target)) {
        setActivePillar('contractor_audit');
        setActiveAuditSub('pcra_hasil_monitoring');
      } else if (isPcraMonitoringRecord(target)) {
        setActivePillar('contractor_audit');
        setActiveAuditSub('pcra_monitoring');
      } else {
        setActivePillar('contractor_audit');
        setActiveAuditSub('pcra_evaluation');
      }
    }
    onClearInitialInspect?.();
  }, [initialInspectRecordId, onClearInitialInspect, records]);

  const pillars: Array<{
    id: ConstructionPillar;
    num: string;
    label: string;
    icon: typeof HardHat;
    count: number;
  }> = [
    {
      id: 'risk_register',
      num: '1',
      label: 'Risk Register FMSGA (PCRA)',
      icon: ExternalLink,
      count: 0,
    },
    {
      id: 'pcra_followup',
      num: '2',
      label: 'Tindak Lanjut PCRA',
      icon: Wrench,
      count: counts.pcra_followup,
    },
    {
      id: 'contractor_audit',
      num: '3',
      label: 'Audit Kepatuhan Kontraktor',
      icon: ClipboardCheck,
      count:
        counts.pcra_evaluation + counts.pcra_monitoring + counts.pcra_hasil_monitoring,
    },
    {
      id: 'pcra_daily_checklist',
      num: '4',
      label: 'Checklist Harian PCRA',
      icon: CalendarCheck,
      count: counts.pcra_daily_checklist,
    },
  ];

  const auditSubPillars: Array<{
    id: ContractorAuditSubPillar;
    num: string;
    label: string;
    icon: typeof HardHat;
    count: number;
  }> = [
    {
      id: 'pcra_evaluation',
      num: '3.1',
      label: 'Penilaian PCRA',
      icon: ClipboardList,
      count: counts.pcra_evaluation,
    },
    {
      id: 'pcra_monitoring',
      num: '3.2',
      label: 'Monitoring',
      icon: Activity,
      count: counts.pcra_monitoring,
    },
    {
      id: 'pcra_hasil_monitoring',
      num: '3.3',
      label: 'Hasil Monitoring',
      icon: ClipboardCheck,
      count: counts.pcra_hasil_monitoring,
    },
  ];

  const handleQuickCreate = () => {
    if (effectivePillar === 'pcra_evaluation') evalRef.current?.openCreateModal();
    else if (effectivePillar === 'pcra_followup') followUpRef.current?.openCreateModal();
    else if (effectivePillar === 'pcra_daily_checklist') dailyRef.current?.openCreateModal();
    else if (effectivePillar === 'pcra_monitoring') monitoringRef.current?.openCreateModal();
    else if (effectivePillar === 'pcra_hasil_monitoring') hasilMonitoringRef.current?.openCreateModal();
  };

  const handleQuickExport = () => {
    if (effectivePillar === 'pcra_evaluation') evalRef.current?.openExportReport();
    else if (effectivePillar === 'pcra_followup') followUpRef.current?.openExportReport();
    else if (effectivePillar === 'pcra_daily_checklist') dailyRef.current?.openExportReport();
    else if (effectivePillar === 'pcra_monitoring') monitoringRef.current?.openExportReport();
    else if (effectivePillar === 'pcra_hasil_monitoring') hasilMonitoringRef.current?.openExportReport();
  };

  const showQuickCreate = activePillar !== 'risk_register';

  return (
    <div className="space-y-4">
            <ModuleHeaderCard
        icon={Wrench}
        tone="sky"
        groupLabel="K3 · MHKN"
        title="Konstruksi dan Renovasi (PCRA / ICRA)"
        stripLayout="block"
        actions={
          <>
            <YearSelect id="konstruksi-renovasi-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
            <ExportAllButton onExport={handleExportAllData} />
            <ExportAllButton onExport={handleExportSubbagian} label="Export Subbagian Ini" title="Unduh data subbagian yang sedang dibuka sebagai Excel, PDF, atau Word" />
            <button
              type="button"
              onClick={handleQuickExport}
              className={`min-h-[40px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                isDark
                  ? 'bg-[#111C2E] border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'bg-white border-[#DCE7F3] text-slate-700 hover:border-[#0054A6]/60 hover:text-[#0054A6]'
              }`}
            >
              <FileDown className="w-4 h-4" />
              <span>Export Laporan</span>
            </button>
            {showQuickCreate && (
              <button
                type="button"
                onClick={handleQuickCreate}
                className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {effectivePillar === 'pcra_evaluation'
                      ? 'Checklist Penilaian'
                      : effectivePillar === 'pcra_followup'
                        ? 'Catat Tindak Lanjut'
                        : effectivePillar === 'pcra_daily_checklist'
                          ? 'Isi Checklist Harian'
                          : effectivePillar === 'pcra_hasil_monitoring'
                            ? 'Isi Hasil Monitoring'
                            : 'Catat Monitoring'}
                </span>
              </button>
            )}

          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          {pillars.map(({ id, num, label, count, icon: Icon }) => {
            const active = activePillar === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActivePillar(id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors text-left cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                    : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-sky-500/60 hover:text-sky-600 dark:hover:text-sky-300'
                }`}
              >
                <span
                  className={`font-mono text-[10px] font-bold w-5 h-5 rounded inline-flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-sky-50 dark:bg-slate-800 text-sky-600 dark:text-sky-300'
                  }`}
                >
                  {num}
                </span>
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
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

      </ModuleHeaderCard>


      {/* Nomor 3: Audit Kepatuhan Kontraktor dengan tiga sub-bagian */}
      {activePillar === 'contractor_audit' && (
        <div
          className={`rounded-xl border px-4 py-3 ${
            isDark ? 'bg-[#0F2440] border-sky-800/70' : 'bg-[#EFF6FC] border-[#B8D4EE]'
          }`}
        >
          <h2
            className={`font-display text-sm sm:text-base font-bold ${
              isDark ? 'text-slate-100' : 'text-[#003B73]'
            }`}
          >
            3. Audit Kepatuhan Kontraktor
          </h2>
          <div className="flex flex-wrap items-center gap-2 mt-2.5">
            {auditSubPillars.map(({ id, num, label, count, icon: Icon }) => {
              const active = activeAuditSub === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveAuditSub(id)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors text-left cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                      : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-sky-500/60 hover:text-sky-600 dark:hover:text-sky-300'
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] font-bold px-1.5 h-5 rounded inline-flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-sky-50 dark:bg-slate-800 text-sky-600 dark:text-sky-300'
                    }`}
                  >
                    {num}
                  </span>
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                  <span
                    className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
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
        </div>
      )}

      {/* Nomor 1: pintasan Risk Register FMSGA */}
      {activePillar === 'risk_register' && (
      <div
        className={`rounded-xl border px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between ${
          isDark
            ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
            : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
        }`}
      >
        <div>
          <h2 className="font-display text-sm sm:text-base font-bold">1. Risk Register FMSGA</h2>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-sky-200/80' : 'text-[#0054A6]/90'}`}>
            Buka PCRA di web Risk Register pada tab baru dengan masuk otomatis (SSO) seperti sebelumnya.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleOpenRiskRegister()}
          disabled={ssoOpening}
          aria-busy={ssoOpening || undefined}
          className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
        >
          <ExternalLink className={`w-4 h-4 ${ssoOpening ? 'animate-pulse' : ''}`} />
          <span>{ssoOpening ? 'Membuka Risk Register...' : 'Buka Risk Register (PCRA)'}</span>
        </button>
      </div>
      )}

      {/* Active Pillar Content */}
      {activePillar === 'contractor_audit' && activeAuditSub === 'pcra_evaluation' && (
        <PcraEvaluationSection
          ref={evalRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}

      {activePillar === 'pcra_followup' && (
        <PcraFollowUpSection
          ref={followUpRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}


      {activePillar === 'pcra_daily_checklist' && (
        <PcraDailyChecklistFrm021Section
          ref={dailyRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord ?? (async () => undefined)}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}

      {activePillar === 'contractor_audit' && activeAuditSub === 'pcra_monitoring' && (
        <PcraMonitoringFrm021Section
          ref={monitoringRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord ?? (async () => undefined)}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}

      {activePillar === 'contractor_audit' && activeAuditSub === 'pcra_hasil_monitoring' && (
        <PcraHasilMonitoringSection
          ref={hasilMonitoringRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord ?? (async () => undefined)}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}
    </div>
  );
}
