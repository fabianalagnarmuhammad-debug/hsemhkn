import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Biohazard,
  ClipboardCheck,
  FileDown,
  Package,
  Plus,
} from 'lucide-react';
import {
  computeLimbahB3Summary,
  isLimbahB3ChecklistRecord,
} from '../data/limbahB3Config';
import type { HseRecord, RecordStatus, SessionUser } from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import {
  LimbahB3ChecklistSection,
  LimbahB3MonitoringSection,
  type LimbahB3ChecklistHandle,
  type LimbahB3MonitoringHandle,
} from './LimbahB3Sections';

type LimbahB3Tab = 'monitoring' | 'checklist';

interface LimbahB3WorkspaceProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  initialInspectRecordId?: string | null;
  onClearInitialInspect?: () => void;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onVerifyRecord: (
    recordId: string,
    status: RecordStatus,
    note: string
  ) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export function LimbahB3Workspace({
  user,
  theme,
  records,
  initialInspectRecordId,
  onClearInitialInspect,
  onCreateRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: LimbahB3WorkspaceProps) {
  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState<LimbahB3Tab>('monitoring');
  const [pendingChecklistArea, setPendingChecklistArea] = useState<
    string | null
  >(null);

  const monitoringRef = useRef<LimbahB3MonitoringHandle>(null);
  const checklistRef = useRef<LimbahB3ChecklistHandle>(null);

  const b3Records = useMemo(
    () => records.filter((r) => r.moduleId === 'ling_limbah_b3'),
    [records]
  );

  const summary = useMemo(
    () => computeLimbahB3Summary(b3Records),
    [b3Records]
  );

  // Handoff from Pemantauan -> Checklist pre-filled with chosen unit/TPS area
  useEffect(() => {
    if (activeTab === 'checklist' && pendingChecklistArea) {
      const area = pendingChecklistArea;
      setPendingChecklistArea(null);
      const timer = setTimeout(() => {
        checklistRef.current?.openCreateModal(area);
      }, 40);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [activeTab, pendingChecklistArea]);

  // Deep-link from Dashboard / Notifications / Search
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const found = b3Records.find((r) => r.id === initialInspectRecordId);
    if (!found) {
      onClearInitialInspect?.();
      return;
    }
    if (isLimbahB3ChecklistRecord(found)) {
      setActiveTab('checklist');
      setTimeout(() => checklistRef.current?.openRecordById(found.id), 50);
    } else {
      setActiveTab('monitoring');
      setTimeout(() => monitoringRef.current?.openRecordById(found.id), 50);
    }
    onClearInitialInspect?.();
  }, [initialInspectRecordId, b3Records, onClearInitialInspect]);

  const handleStartChecklistForArea = (area: string) => {
    setPendingChecklistArea(area);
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
    if (activeTab === 'monitoring') {
      monitoringRef.current?.openCreateModal();
    } else {
      checklistRef.current?.openCreateModal();
    }
  };

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className={`rounded-2xl border p-5 ${cardSurface}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0054A6] to-[#00A651] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Biohazard className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#0054A6] dark:text-sky-400">
                Lingkungan · TPS Limbah B3 · Mayapada Hospital Kuningan
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5">
                Limbah B3
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              {activeTab === 'monitoring'
                ? 'Catat Timbulan / Pengangkutan'
                : 'Isi Checklist Limbah B3'}
            </button>
          </div>
        </div>

        {/* Connected Alur Data Strip (Zero Numeric Prefixes) */}
        <div
          className={`mt-4 pt-4 border-t flex flex-wrap items-center gap-2 text-xs ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <span className="font-bold text-slate-500 dark:text-slate-400 mr-1">
            Alur Data Limbah B3:
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('monitoring')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activeTab === 'monitoring'
                ? 'bg-[#0054A6] text-white'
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
                ? 'bg-[#00A651] text-white'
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
              Timbulan, TPS B3, Masa Simpan &amp; Pengangkutan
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
              {summary.totalGenerationKg.toLocaleString('id-ID')} Kg
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Package
              className={`w-4 h-4 shrink-0 ${
                activeTab === 'monitoring'
                  ? 'text-[#0054A6] dark:text-sky-400'
                  : 'text-slate-400'
              }`}
            />
            <span className="text-sm font-bold">Pemantauan</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pencatatan timbulan limbah B3 harian/berkala tiap unit, penyimpanan di TPS Limbah B3, status masa simpan maksimal, dan rekap pengangkutan pihak ketiga berizin.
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
              Inspeksi Pemilahan, Label B3, TPS &amp; Manifes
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
              {summary.checklistCount} Checklist · {summary.avgChecklistCompliancePct}%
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
            Formulir &amp; tabel Checklist Pengelolaan Limbah B3 untuk inspeksi pemilahan kantong kuning/safety box, pelabelan simbol B3, ruang TPS, serta kelengkapan manifes/logbook.
          </p>
        </button>
      </div>

      {/* Active Sub-Section Content */}
      {activeTab === 'monitoring' ? (
        <LimbahB3MonitoringSection
          ref={monitoringRef}
          user={user}
          theme={theme}
          records={b3Records}
          onStartChecklistForArea={handleStartChecklistForArea}
          onCreateRecord={onCreateRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : (
        <LimbahB3ChecklistSection
          ref={checklistRef}
          user={user}
          theme={theme}
          records={b3Records}
          onCreateRecord={onCreateRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}
    </div>
  );
}
