import { useMemo } from 'react';
import {
  ArrowUpRight,
  Biohazard,
  Boxes,
  Bug,
  CigaretteOff,
  Droplets,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  Flame,
  Gauge,
  GraduationCap,
  Handshake,
  HardHat,
  HeartPulse,
  Leaf,
  Recycle,
  ShieldAlert,
  Siren,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { computeRowDaurUlangTotal, computeRowMasukTotal, formatKgId, roundKg } from '../data/domesticWasteSeed';
import { computeEnvReportAlertCount } from '../data/envReportConfig';
import { FLOWCHART_BRANCHES, MODULE_CATALOG } from '../data/flowchartCatalog';
import type {
  AparUnit,
  DomesticWasteEntry,
  EyeWashUnit,
  FlowchartBranchId,
  HseRecord,
  HydrantUnit,
  IncidentReport,
  KotakK3Unit,
  KotakP3kUnit,
  ModuleId,
  WorkspaceView,
} from '../types/hse';
import { computeP2K3ReminderStatus, computeScheduleComparison } from '../utils/hseAnalytics';

interface DashboardModuleOverviewGridProps {
  records: HseRecord[];
  incidents: IncidentReport[];
  aparUnits: AparUnit[];
  hydrantUnits: HydrantUnit[];
  kotakK3Units: KotakK3Unit[];
  kotakP3kUnits: KotakP3kUnit[];
  eyeWashUnits: EyeWashUnit[];
  domesticWaste: DomesticWasteEntry[];
  branchFilter: 'all' | 'K3' | 'LINGKUNGAN';
  onNavigate: (view: WorkspaceView) => void;
  onOpenMasterPreview: () => void;
}

interface ModuleCardMetric {
  moduleId: ModuleId;
  title: string;
  keyValue: string;
  keyUnit?: string;
  keyLabel: string;
  subDetail: string;
  tone: 'neutral' | 'good' | 'warn' | 'alert';
  Icon: LucideIcon;
  iconColorClass: string;
}

const MODULE_ICON_CONFIG: Record<ModuleId, { Icon: LucideIcon; iconColorClass: string }> = {
  sustainability_report: { Icon: Leaf, iconColorClass: 'text-emerald-600 dark:text-emerald-400' },
  pelatihan: { Icon: GraduationCap, iconColorClass: 'text-[#0054A6] dark:text-sky-400' },
  k3_keselamatan_kerja: { Icon: HardHat, iconColorClass: 'text-amber-600 dark:text-amber-400' },
  k3_kesehatan_kerja: { Icon: HeartPulse, iconColorClass: 'text-rose-600 dark:text-rose-400' },
  k3_proteksi_kebakaran: { Icon: Flame, iconColorClass: 'text-red-600 dark:text-red-400' },
  k3_kedaruratan_bencana: { Icon: Siren, iconColorClass: 'text-orange-600 dark:text-orange-400' },
  k3_konstruksi_renovasi: { Icon: Wrench, iconColorClass: 'text-indigo-600 dark:text-indigo-400' },
  k3_pelaporan_insiden: { Icon: ShieldAlert, iconColorClass: 'text-red-600 dark:text-red-400' },
  k3_laporan_p2k3: { Icon: FileCheck2, iconColorClass: 'text-[#0054A6] dark:text-sky-400' },
  ling_sla: { Icon: Handshake, iconColorClass: 'text-cyan-600 dark:text-cyan-400' },
  ling_inventaris: { Icon: Boxes, iconColorClass: 'text-violet-600 dark:text-violet-400' },
  ling_pest_control: { Icon: Bug, iconColorClass: 'text-lime-600 dark:text-lime-400' },
  ling_air_limbah: { Icon: Droplets, iconColorClass: 'text-sky-600 dark:text-sky-400' },
  ling_pengukuran_kerja: { Icon: Gauge, iconColorClass: 'text-teal-600 dark:text-teal-400' },
  ling_kdm: { Icon: CigaretteOff, iconColorClass: 'text-rose-600 dark:text-rose-400' },
  ling_limbah_b3: { Icon: Biohazard, iconColorClass: 'text-amber-600 dark:text-amber-400' },
  ling_sampah_domestik: { Icon: Recycle, iconColorClass: 'text-[#00A651] dark:text-emerald-400' },
  ling_laporan_lingkungan: { Icon: FileSpreadsheet, iconColorClass: 'text-emerald-600 dark:text-emerald-400' },
};

function computeModuleCompliancePct(modRecords: HseRecord[]): number {
  if (modRecords.length === 0) return 100;
  const compliant = modRecords.filter((r) => r.status === 'Sesuai').length;
  return Math.round((compliant / modRecords.length) * 100);
}

export function DashboardModuleOverviewGrid({
  records,
  incidents,
  aparUnits,
  hydrantUnits,
  kotakK3Units,
  kotakP3kUnits,
  eyeWashUnits,
  domesticWaste,
  branchFilter,
  onNavigate,
  onOpenMasterPreview,
}: DashboardModuleOverviewGridProps) {
  const p2k3PendingCount = useMemo(
    () =>
      computeP2K3ReminderStatus(records).filter((p) => p.reminderState !== 'Sudah di-Submit')
        .length,
    [records]
  );

  const envAlertCount = useMemo(() => computeEnvReportAlertCount(records), [records]);

  const scheduleSummary = useMemo(() => {
    const items = computeScheduleComparison(records);
    const totalRencana = items.reduce((s, x) => s + x.rencana, 0);
    const totalRealisasi = items.reduce((s, x) => s + x.realisasi, 0);
    const pct = totalRencana > 0 ? Math.round((totalRealisasi / totalRencana) * 100) : 100;
    return { totalRencana, totalRealisasi, pct };
  }, [records]);

  const metricsByBranch = useMemo(() => {
    const buildMetric = (moduleId: ModuleId, title: string): ModuleCardMetric => {
      const modRecords = records.filter((r) => r.moduleId === moduleId);
      const compliancePct = computeModuleCompliancePct(modRecords);
      const { Icon, iconColorClass } = MODULE_ICON_CONFIG[moduleId];

      switch (moduleId) {
        case 'sustainability_report': {
          const energyRec = modRecords.find(
            (r) => typeof r.numericValue === 'number' && r.numericUnit?.toLowerCase().includes('mwh')
          );
          return {
            moduleId,
            title,
            keyValue: energyRec ? String(energyRec.numericValue) : `${compliancePct}%`,
            keyUnit: energyRec ? energyRec.numericUnit || 'MWh' : undefined,
            keyLabel: energyRec ? 'Konsumsi Energi' : 'Kepatuhan ESG',
            subDetail: `${modRecords.length} laporan ESG & energi`,
            tone: compliancePct >= 85 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'pelatihan': {
          const totalStaf = modRecords.reduce((sum, r) => sum + (Number(r.numericValue) || 0), 0);
          return {
            moduleId,
            title,
            keyValue: totalStaf > 0 ? String(totalStaf) : `${modRecords.length}`,
            keyUnit: totalStaf > 0 ? 'Staf' : 'Sesi',
            keyLabel: totalStaf > 0 ? 'Peserta Terlatih' : 'Sesi Pelatihan',
            subDetail: `${modRecords.length} program pelatihan HSE`,
            tone: 'good',
            Icon,
            iconColorClass,
          };
        }

        case 'k3_keselamatan_kerja': {
          return {
            moduleId,
            title,
            keyValue: `${compliancePct}%`,
            keyLabel: 'Kepatuhan K3',
            subDetail: `${kotakP3kUnits.length} Kotak P3K · ${modRecords.length} inspeksi`,
            tone: compliancePct >= 85 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'k3_kesehatan_kerja': {
          const mcuTotal = modRecords
            .filter((r) => r.subCategory?.toLowerCase().includes('mcu') || r.numericUnit === 'Staf')
            .reduce((sum, r) => sum + (Number(r.numericValue) || 0), 0);
          return {
            moduleId,
            title,
            keyValue: mcuTotal > 0 ? String(mcuTotal) : `${compliancePct}%`,
            keyUnit: mcuTotal > 0 ? 'Staf' : undefined,
            keyLabel: mcuTotal > 0 ? 'Cakupan MCU & Skrining' : 'Kepatuhan Kesehatan',
            subDetail: `${modRecords.length} pemantauan kesehatan kerja`,
            tone: compliancePct >= 85 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'k3_proteksi_kebakaran': {
          const totalFireUnits = aparUnits.length + hydrantUnits.length + kotakK3Units.length;
          return {
            moduleId,
            title,
            keyValue: String(totalFireUnits),
            keyUnit: 'Unit',
            keyLabel: 'Aset Proteksi Aktif',
            subDetail: `${aparUnits.length} APAR · ${hydrantUnits.length} Hydrant · ${kotakK3Units.length} Emergency`,
            tone: 'good',
            Icon,
            iconColorClass,
          };
        }

        case 'k3_kedaruratan_bencana': {
          return {
            moduleId,
            title,
            keyValue: `${compliancePct}%`,
            keyLabel: 'Kesiapan Darurat',
            subDetail: `${modRecords.length} kajian HVA & simulasi`,
            tone: compliancePct >= 85 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'k3_konstruksi_renovasi': {
          return {
            moduleId,
            title,
            keyValue: `${compliancePct}%`,
            keyLabel: 'Kepatuhan PCRA',
            subDetail: `${modRecords.length} asesmen & audit kontraktor`,
            tone: compliancePct >= 85 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'k3_pelaporan_insiden': {
          const openCount = incidents.filter(
            (i) => i.overallStatus !== 'Terverifikasi Lengkap'
          ).length;
          return {
            moduleId,
            title,
            keyValue: String(openCount),
            keyUnit: 'Aktif',
            keyLabel: openCount > 0 ? 'Insiden Berjalan' : 'Zero Insiden Aktif',
            subDetail: `${incidents.length} total laporan KAK/PAK/KTA`,
            tone: openCount > 0 ? 'alert' : 'good',
            Icon,
            iconColorClass,
          };
        }

        case 'k3_laporan_p2k3': {
          return {
            moduleId,
            title,
            keyValue: p2k3PendingCount > 0 ? `${p2k3PendingCount}` : `${compliancePct}%`,
            keyUnit: p2k3PendingCount > 0 ? 'Tenggat' : undefined,
            keyLabel: p2k3PendingCount > 0 ? 'Menunggu Submit' : 'Laporan Tepat Waktu',
            subDetail: `${modRecords.length} arsip laporan P2K3`,
            tone: p2k3PendingCount > 0 ? 'warn' : 'good',
            Icon,
            iconColorClass,
          };
        }

        case 'ling_sla': {
          const slaValues = modRecords
            .map((r) => Number(r.numericValue))
            .filter((v) => Number.isFinite(v) && v > 0);
          const avgSla =
            slaValues.length > 0
              ? Math.round((slaValues.reduce((a, b) => a + b, 0) / slaValues.length) * 10) / 10
              : compliancePct;
          return {
            moduleId,
            title,
            keyValue: `${avgSla}%`,
            keyLabel: 'Rata-rata Skor SLA',
            subDetail: `${modRecords.length} evaluasi vendor lingkungan`,
            tone: avgSla >= 85 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'ling_inventaris': {
          const totalItems = modRecords.length + eyeWashUnits.length;
          return {
            moduleId,
            title,
            keyValue: String(totalItems),
            keyUnit: 'Item',
            keyLabel: 'B3, Spill Kit & Eye Wash',
            subDetail: `${modRecords.length} B3/Spill Kit · ${eyeWashUnits.length} Eye Wash`,
            tone: compliancePct >= 85 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'ling_pest_control': {
          const totalCases = modRecords.reduce((sum, r) => sum + (Number(r.numericValue) || 0), 0);
          return {
            moduleId,
            title,
            keyValue: String(totalCases),
            keyUnit: 'Kasus',
            keyLabel: 'Komplain & Temuan',
            subDetail: `${compliancePct}% tertangani · ${modRecords.length} catatan`,
            tone: compliancePct >= 85 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'ling_air_limbah': {
          const latestDebitRec = [...modRecords]
            .filter(
              (r) =>
                typeof r.numericValue === 'number' &&
                (r.subCategory?.toLowerCase().includes('debit') ||
                  r.numericUnit?.toLowerCase().includes('m³'))
            )
            .sort((a, b) => b.date.localeCompare(a.date))[0];
          return {
            moduleId,
            title,
            keyValue: latestDebitRec ? String(latestDebitRec.numericValue) : `${compliancePct}%`,
            keyUnit: latestDebitRec ? 'm³/hr' : undefined,
            keyLabel: latestDebitRec ? 'Debit Outlet IPAL' : 'Baku Mutu Air',
            subDetail: `${compliancePct}% memenuhi baku mutu · ${modRecords.length} uji`,
            tone: compliancePct >= 85 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'ling_pengukuran_kerja': {
          return {
            moduleId,
            title,
            keyValue: `${scheduleSummary.pct}%`,
            keyLabel: 'Realisasi Jadwal',
            subDetail: `${scheduleSummary.totalRealisasi}/${scheduleSummary.totalRencana} titik pengukuran lab`,
            tone: scheduleSummary.pct >= 80 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'ling_kdm': {
          return {
            moduleId,
            title,
            keyValue: `${compliancePct}%`,
            keyLabel: 'Kepatuhan KDM',
            subDetail: `${modRecords.length} pemantauan bebas asap rokok`,
            tone: compliancePct >= 90 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'ling_limbah_b3': {
          const totalKg = roundKg(
            modRecords
              .filter((r) => r.numericUnit?.toLowerCase().includes('kg'))
              .reduce((sum, r) => sum + (Number(r.numericValue) || 0), 0)
          );
          return {
            moduleId,
            title,
            keyValue: totalKg > 0 ? formatKgId(totalKg, false) : `${compliancePct}%`,
            keyUnit: totalKg > 0 ? 'kg' : undefined,
            keyLabel: totalKg > 0 ? 'Timbulan Limbah B3' : 'Kepatuhan TPS B3',
            subDetail: `${compliancePct}% kepatuhan · ${modRecords.length} manifes`,
            tone: compliancePct >= 85 ? 'good' : 'warn',
            Icon,
            iconColorClass,
          };
        }

        case 'ling_sampah_domestik': {
          const totalMasuk = roundKg(
            domesticWaste.reduce((s, e) => s + computeRowMasukTotal(e), 0)
          );
          const totalDaur = roundKg(
            domesticWaste.reduce((s, e) => s + computeRowDaurUlangTotal(e), 0)
          );
          const recyclePct =
            totalMasuk > 0 ? Math.round((totalDaur / totalMasuk) * 1000) / 10 : 0;
          return {
            moduleId,
            title,
            keyValue: formatKgId(totalMasuk, false),
            keyUnit: 'kg',
            keyLabel: 'Total Masuk TPS',
            subDetail: `Daur ulang ${String(recyclePct).replace('.', ',')}% · ${domesticWaste.length} entri`,
            tone: 'good',
            Icon,
            iconColorClass,
          };
        }

        case 'ling_laporan_lingkungan': {
          return {
            moduleId,
            title,
            keyValue: envAlertCount > 0 ? String(envAlertCount) : `${compliancePct}%`,
            keyUnit: envAlertCount > 0 ? 'Tenggat' : undefined,
            keyLabel: envAlertCount > 0 ? 'Perlu Perhatian' : 'SKL & SIMPEL KLHK',
            subDetail: `${modRecords.length} dokumen pelaporan lingkungan`,
            tone: envAlertCount > 0 ? 'warn' : 'good',
            Icon,
            iconColorClass,
          };
        }
      }
    };

    const allowedBranches: FlowchartBranchId[] =
      branchFilter === 'K3'
        ? ['K3']
        : branchFilter === 'LINGKUNGAN'
          ? ['LINGKUNGAN']
          : ['TATA_KELOLA', 'K3', 'LINGKUNGAN'];

    return FLOWCHART_BRANCHES.filter((b) => allowedBranches.includes(b.id)).map((branch) => {
      const mods = MODULE_CATALOG.filter((m) => m.branch === branch.id).sort(
        (a, b) => a.order - b.order
      );
      return {
        branch,
        cards: mods.map((m) => buildMetric(m.id, m.shortTitle)),
      };
    });
  }, [
    records,
    incidents,
    aparUnits,
    hydrantUnits,
    kotakK3Units,
    kotakP3kUnits,
    eyeWashUnits,
    domesticWaste,
    p2k3PendingCount,
    envAlertCount,
    scheduleSummary,
    branchFilter,
  ]);

  const totalShownCount = metricsByBranch.reduce((sum, g) => sum + g.cards.length, 0);

  return (
    <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            Indikator Utama Semua Sub-Bagian HSE ({totalShownCount} Modul)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Ringkasan satu data terpenting dari setiap sub-bagian sidebar — klik kartu untuk
            membuka modul terkait.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenMasterPreview}
          className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Pratinjau &amp; Export Semua Modul</span>
        </button>
      </div>

      <div className="space-y-5">
        {metricsByBranch.map(({ branch, cards }) => (
          <div key={branch.id} className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <img
                  src={
                    branch.id === 'TATA_KELOLA'
                      ? '/assets/logo-tata-kelola.svg?v=3'
                      : branch.id === 'K3'
                        ? '/assets/logo-k3-transparent.png'
                        : '/assets/logo-kesling.png?v=2'
                  }
                  alt={`Logo ${branch.label}`}
                  referrerPolicy="no-referrer"
                  className={`w-4.5 h-4.5 object-contain shrink-0 ${
                    branch.id === 'K3' || branch.id === 'TATA_KELOLA' ? 'dark:brightness-125' : ''
                  }`}
                />
                <h4 className="font-display font-semibold text-xs text-slate-700 dark:text-slate-200 tracking-tight">
                  {branch.label}
                </h4>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  · {cards.length} sub-bagian
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {cards.map((card) => {
                const valueColorClass =
                  card.tone === 'alert'
                    ? 'text-red-600 dark:text-red-400'
                    : card.tone === 'warn'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-900 dark:text-white';
                return (
                  <button
                    key={card.moduleId}
                    type="button"
                    onClick={() => onNavigate({ kind: 'module', moduleId: card.moduleId })}
                    className="group w-full text-left rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/55 dark:bg-slate-900/45 hover:bg-white dark:hover:bg-slate-800/75 hover:border-[#0054A6]/50 dark:hover:border-sky-400/50 p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <card.Icon
                          className={`w-4 h-4 shrink-0 ${card.iconColorClass}`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate group-hover:text-[#0054A6] dark:group-hover:text-sky-300">
                          {card.title}
                        </span>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0054A6] dark:group-hover:text-sky-300 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <p className={`font-mono text-xl font-bold tabular-nums leading-none ${valueColorClass}`}>
                        {card.keyValue}
                        {card.keyUnit && (
                          <span className="text-[11px] font-sans font-medium text-slate-500 dark:text-slate-400 ml-1">
                            {card.keyUnit}
                          </span>
                        )}
                      </p>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        {card.keyLabel}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate border-t border-slate-200/70 dark:border-slate-800/80 pt-1.5">
                      {card.subDetail}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
