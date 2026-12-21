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
  ClipboardCheck,
  ClipboardList,
  FileDown,
  HardHat,
  Plus,
  ShieldCheck,
  Siren,
  Wrench,
} from 'lucide-react';
import {
  isConstructionDisasterDrillRecord,
  isContractorAuditRecord,
  isPcraChecklistEvaluationRecord,
  isPcraFollowUpRecord,
  isPcraRiskAssessmentRecord,
} from '../data/constructionRenovationConfig';
import type { HseRecord, RecordStatus, SessionUser } from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import {
  ConstructionDrillSection,
  type ConstructionDrillHandle,
} from './ConstructionDrillSection';
import {
  ContractorAuditSection,
  type ContractorAuditHandle,
} from './ContractorAuditSection';
import {
  PcraAssessmentSection,
  type PcraAssessmentHandle,
} from './PcraAssessmentSection';
import {
  PcraEvaluationSection,
  type PcraEvaluationHandle,
} from './PcraEvaluationSection';
import {
  PcraFollowUpSection,
  type PcraFollowUpHandle,
} from './PcraFollowUpSection';

interface ConstructionRenovationWorkspaceProps {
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

type ConstructionPillar =
  | 'pcra_assessment'
  | 'pcra_evaluation'
  | 'pcra_followup'
  | 'contractor_audit'
  | 'construction_drill';

export function ConstructionRenovationWorkspace({
  user,
  theme,
  records: allRecords,
  initialInspectRecordId,
  onClearInitialInspect,
  onCreateRecord,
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
          ['PCRA — Penilaian Risiko', isPcraRiskAssessmentRecord],
          ['PCRA — Evaluasi Checklist', isPcraChecklistEvaluationRecord],
          ['PCRA — Tindak Lanjut', isPcraFollowUpRecord],
          ['Audit Kontraktor', isContractorAuditRecord],
          ['Simulasi Konstruksi', isConstructionDisasterDrillRecord],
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
      pcra_assessment: ['PCRA — Penilaian Risiko', isPcraRiskAssessmentRecord],
      pcra_evaluation: ['PCRA — Evaluasi Checklist', isPcraChecklistEvaluationRecord],
      pcra_followup: ['PCRA — Tindak Lanjut', isPcraFollowUpRecord],
      contractor_audit: ['Audit Kontraktor', isContractorAuditRecord],
      construction_drill: ['Simulasi Konstruksi', isConstructionDisasterDrillRecord],
    } as const;
    const [label, pred] = pillarMap[activePillar];
    await downloadExportWorkbook({
      flows: catalogFlow('k3_konstruksi_renovasi'),
      title: `Export Subbagian — ${label}`,
      slug: `konstruksi-renovasi-${activePillar}`,
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: buildRecordSheets(yearScopedModuleRecords.filter(pred)),
    }, format);
  };

  const isDark = theme === 'dark';
  const [activePillar, setActivePillar] = useState<ConstructionPillar>('pcra_assessment');

  const assessRef = useRef<PcraAssessmentHandle | null>(null);
  const evalRef = useRef<PcraEvaluationHandle | null>(null);
  const followUpRef = useRef<PcraFollowUpHandle | null>(null);
  const auditRef = useRef<ContractorAuditHandle | null>(null);
  const drillRef = useRef<ConstructionDrillHandle | null>(null);

  const counts = useMemo(
    () => ({
      pcra_assessment: records.filter(isPcraRiskAssessmentRecord).length,
      pcra_evaluation: records.filter(isPcraChecklistEvaluationRecord).length,
      pcra_followup: records.filter(isPcraFollowUpRecord).length,
      contractor_audit: records.filter(isContractorAuditRecord).length,
      construction_drill: records.filter(isConstructionDisasterDrillRecord).length,
    }),
    [records]
  );

  // Route incoming record deep-link from Global Search / Notifications
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const target = records.find((r) => r.id === initialInspectRecordId);
    if (target) {
      if (isPcraChecklistEvaluationRecord(target)) setActivePillar('pcra_evaluation');
      else if (isPcraFollowUpRecord(target)) setActivePillar('pcra_followup');
      else if (isContractorAuditRecord(target)) setActivePillar('contractor_audit');
      else if (isConstructionDisasterDrillRecord(target)) setActivePillar('construction_drill');
      else setActivePillar('pcra_assessment');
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
      id: 'pcra_assessment',
      num: '1',
      label: 'Asesmen Risiko PCRA',
      icon: HardHat,
      count: counts.pcra_assessment,
    },
    {
      id: 'pcra_evaluation',
      num: '2',
      label: 'Penilaian Asesmen PCRA',
      icon: ClipboardList,
      count: counts.pcra_evaluation,
    },
    {
      id: 'pcra_followup',
      num: '3',
      label: 'Tindak Lanjut PCRA',
      icon: Wrench,
      count: counts.pcra_followup,
    },
    {
      id: 'contractor_audit',
      num: '4',
      label: 'Audit Kepatuhan Kontraktor',
      icon: ClipboardCheck,
      count: counts.contractor_audit,
    },
    {
      id: 'construction_drill',
      num: '5',
      label: 'Pelaksanaan Simulasi Wabah dan Kedaruratan Bencana (Disaster Drill)',
      icon: Siren,
      count: counts.construction_drill,
    },
  ];

  const handleQuickCreate = () => {
    if (activePillar === 'pcra_assessment') assessRef.current?.openCreateModal();
    else if (activePillar === 'pcra_evaluation') evalRef.current?.openCreateModal();
    else if (activePillar === 'pcra_followup') followUpRef.current?.openCreateModal();
    else if (activePillar === 'contractor_audit') auditRef.current?.openCreateModal();
    else if (activePillar === 'construction_drill') drillRef.current?.openCreateModal();
  };

  const handleQuickExport = () => {
    if (activePillar === 'pcra_assessment') assessRef.current?.openExportReport();
    else if (activePillar === 'pcra_evaluation') evalRef.current?.openExportReport();
    else if (activePillar === 'pcra_followup') followUpRef.current?.openExportReport();
    else if (activePillar === 'contractor_audit') auditRef.current?.openExportReport();
    else if (activePillar === 'construction_drill') drillRef.current?.openExportReport();
  };

  const showQuickCreate = activePillar !== 'construction_drill' || user.role === 'ADMIN';

  return (
    <div className="space-y-4">
      {/* Module Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#0054A6] dark:text-sky-400">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00A651]" />
            <span>K3 · MHKN</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Konstruksi dan Renovasi (PCRA / ICRA)
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 min-w-0">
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
                {activePillar === 'pcra_assessment'
                  ? 'Asesmen PCRA Baru'
                  : activePillar === 'pcra_evaluation'
                    ? 'Checklist Penilaian'
                    : activePillar === 'pcra_followup'
                      ? 'Catat Tindak Lanjut'
                      : activePillar === 'contractor_audit'
                        ? 'Audit Kontraktor'
                        : 'Unggah Laporan Simulasi'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* 5 Pillars of Construction & Renovation (wraps downward cleanly like Proteksi Kebakaran, no horizontal scroll) */}
      <div className="space-y-2.5 border-b border-slate-200 dark:border-slate-800 pb-3.5">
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

      {/* Active Pillar Content */}
      {activePillar === 'pcra_assessment' && (
        <PcraAssessmentSection
          ref={assessRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}

      {activePillar === 'pcra_evaluation' && (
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

      {activePillar === 'contractor_audit' && (
        <ContractorAuditSection
          ref={auditRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}

      {activePillar === 'construction_drill' && (
        <ConstructionDrillSection
          ref={drillRef}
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
