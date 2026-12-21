import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CigaretteOff,
  ClipboardCheck,
  ExternalLink,
  Eye,
  FileDown,
  FileText,
  Image as ImageIcon,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Signpost,
  Trash2,
  Upload,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  KDM_CHECKLIST_TEMPLATE,
  KDM_FLOOR_ZONES,
  KDM_FOLLOW_UP_STATUSES,
  KDM_HOSPITAL_AREAS,
  KDM_PATROL_AREAS,
  KDM_SHIFTS,
  KDM_SIGNAGE_CONDITIONS,
  computeKdmAreaRecaps,
  computeKdmCompliance,
  computeKdmOverview,
  createDefaultKdmChecklist,
  inferKdmFloorZone,
  resolveKdmData,
  type KdmAreaComplianceState,
  type KdmAreaRecap,
  type KdmShift,
} from '../data/kdmConfig';
import type {
  ChecklistItem,
  HseRecord,
  KdmFollowUpStatus,
  KdmSignageCondition,
  RecordStatus,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import {
  buildKdmChecklistReport,
  buildKdmMonitoringReport,
  buildSingleKdmChecklistReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { matchesYearMonth } from '../utils/yearMonthFilter';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { clearFormDraft } from '../utils/formDraft';

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

function formatDateId(isoDate?: string | null): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getRecordStatusAccent(
  status: RecordStatus,
  isDark: boolean
): { dot: string; text: string; badge: string } {
  switch (status) {
    case 'Sesuai':
    case 'Selesai':
      return {
        dot: 'bg-[#00A651]',
        text: isDark ? 'text-emerald-300' : 'text-emerald-700',
        badge: isDark
          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
          : 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'Perlu Tindak Lanjut':
    case 'Terlambat':
      return {
        dot: 'bg-rose-500',
        text: isDark ? 'text-rose-300' : 'text-rose-700',
        badge: isDark
          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
          : 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'Menunggu Verifikasi':
      return {
        dot: 'bg-amber-500',
        text: isDark ? 'text-amber-300' : 'text-amber-700',
        badge: isDark
          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
          : 'bg-amber-50 text-amber-700 border-amber-200',
      };
    default:
      return {
        dot: 'bg-[#0054A6]',
        text: isDark ? 'text-sky-300' : 'text-[#0054A6]',
        badge: isDark
          ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
          : 'bg-sky-50 text-[#0054A6] border-sky-200',
      };
  }
}

function getSignageBadgeClass(
  status: KdmSignageCondition | 'Belum Diperiksa',
  isDark: boolean
): string {
  if (status === 'Terpasang & Baik') {
    return isDark
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (status === 'Perlu Perbaikan / Pudar') {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : 'bg-amber-50 text-amber-700 border-amber-200';
  }
  if (status === 'Tidak Ada / Hilang') {
    return isDark
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      : 'bg-rose-50 text-rose-700 border-rose-200';
  }
  return isDark
    ? 'bg-slate-800 text-slate-400 border-slate-700'
    : 'bg-slate-100 text-slate-600 border-slate-200';
}

function getFollowUpBadgeClass(
  status: KdmFollowUpStatus | 'Belum Diinspeksi',
  isDark: boolean
): string {
  switch (status) {
    case 'Tidak Diperlukan':
    case 'Selesai Ditindaklanjuti':
      return isDark
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Dalam Penanganan':
      return isDark
        ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
        : 'bg-sky-50 text-[#0054A6] border-sky-200';
    case 'Menunggu Tindak Lanjut':
      return isDark
        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
        : 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return isDark
        ? 'bg-slate-800 text-slate-400 border-slate-700'
        : 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export interface KdmChecklistPrefill {
  location: string;
  floorZone: string;
}

export interface KdmChecklistSectionHandle {
  openCreateModal: (prefill?: KdmChecklistPrefill) => void;
  openRecordById: (recordId: string) => void;
  openExportReport: () => void;
}

export interface KdmMonitoringSectionHandle {
  openExportReport: () => void;
}

interface KdmMonitoringSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onStartChecklistForArea: (prefill: KdmChecklistPrefill) => void;
  onInspectRecord: (recordId: string) => void;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const KdmMonitoringSection = forwardRef<
  KdmMonitoringSectionHandle,
  KdmMonitoringSectionProps
>(function KdmMonitoringSection(
  {
    user,
    theme,
    records,
    onStartChecklistForArea,
    onInspectRecord,
    onDeleteRecord,
    onOpenPrintReport,
  },
  ref
) {
  const isDark = theme === 'dark';

  // Hapus data tersimpan (pop-up konfirmasi) — hanya untuk kartu temuan
  // terbaru yang merujuk satu data spesifik; baris rekap area bersifat
  // agregat sehingga tidak diberi tombol hapus.
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteRecord) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteRecord(deleteTarget.id);
      clearFormDraft(
        `mhkn_hse_record_draft_v1:${deleteTarget.moduleId}:verifikasi:${deleteTarget.id}`
      );
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const [floorFilter, setFloorFilter] = useState<string>('ALL');
  const [complianceFilter, setComplianceFilter] = useState<
    'ALL' | KdmAreaComplianceState
  >('ALL');
  const [signageFilter, setSignageFilter] = useState<
    'ALL' | 'BAIK' | 'BERMASALAH'
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const overview = useMemo(() => computeKdmOverview(records), [records]);
  const areaRecaps = useMemo(() => computeKdmAreaRecaps(records), [records]);

  const ymAreas = useYearMonthFilter(areaRecaps, (area) => area.latestDate);

  const floorOptions = useMemo(() => {
    const set = new Set<string>(KDM_FLOOR_ZONES);
    areaRecaps.forEach((a) => {
      if (a.floorZone) set.add(a.floorZone);
    });
    return Array.from(set);
  }, [areaRecaps]);

  const filteredAreas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ymAreas.filtered.filter((area) => {
      if (floorFilter !== 'ALL' && area.floorZone !== floorFilter) return false;
      if (
        complianceFilter !== 'ALL' &&
        area.complianceState !== complianceFilter
      ) {
        return false;
      }
      if (signageFilter === 'BAIK' && area.signageStatus !== 'Terpasang & Baik') {
        return false;
      }
      if (
        signageFilter === 'BERMASALAH' &&
        area.signageStatus !== 'Perlu Perbaikan / Pudar' &&
        area.signageStatus !== 'Tidak Ada / Hilang'
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        area.location,
        area.floorZone,
        area.signageStatus,
        area.latestViolationNote,
        area.latestFollowUpAction,
        area.latestRecord?.pic ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [ymAreas.filtered, floorFilter, complianceFilter, signageFilter, searchQuery]);

  const chartData = useMemo(() => {
    return areaRecaps
      .filter((a) => a.inspectionCount > 0)
      .map((a) => ({
        name:
          a.location.length > 22
            ? `${a.location.slice(0, 21)}…`
            : a.location,
        fullName: a.location,
        floorZone: a.floorZone,
        kepatuhan: a.latestCompliancePct ?? 0,
        temuan: a.totalViolations + a.totalCigaretteButts,
      }));
  }, [areaRecaps]);

  const recentFindings = useMemo(() => {
    return records
      .filter((r) => r.moduleId === 'ling_kdm')
      .map((r) => ({ record: r, data: resolveKdmData(r) }))
      .filter(
        ({ record, data }) =>
          data.violationCount > 0 ||
          data.cigaretteButtCount > 0 ||
          data.signageStatus !== 'Terpasang & Baik' ||
          record.status === 'Perlu Tindak Lanjut'
      )
      .filter(({ record }) =>
        matchesYearMonth(record.date, ymAreas.year, ymAreas.month)
      )
      .sort(
        (a, b) =>
          b.record.date.localeCompare(a.record.date) ||
          b.record.createdAt.localeCompare(a.record.createdAt)
      )
      .slice(0, 5);
  }, [records, ymAreas.year, ymAreas.month]);

  useImperativeHandle(
    ref,
    () => ({
      openExportReport: () => {
        onOpenPrintReport(buildKdmMonitoringReport(records, user.name));
      },
    }),
    [onOpenPrintReport, records, user.name]
  );

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/80 text-slate-900 shadow-xs';
  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputSurface = isDark
    ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';

  return (
    <div className="space-y-5">
      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${subtleText}`}>
              Kepatuhan Area RS
            </span>
            <ShieldCheck className="h-4 w-4 text-[#00A651]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums">
              {overview.avgCompliancePct}%
            </span>
            <span className={`text-xs ${subtleText}`}>
              {overview.compliantAreas}/{overview.monitoredAreas} area patuh
            </span>
          </div>
          <div className={`mt-2 h-1.5 w-full overflow-hidden rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
            <div
              className="h-full rounded-full bg-[#00A651]"
              style={{ width: `${overview.avgCompliancePct}%` }}
            />
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${subtleText}`}>
              Rambu / Poster KDM
            </span>
            <Signpost className="h-4 w-4 text-[#0054A6] dark:text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums">
              {overview.signageGoodAreas}/{overview.monitoredAreas}
            </span>
            <span className={`text-xs ${subtleText}`}>area terpasang baik</span>
          </div>
          <p className={`mt-1.5 text-xs ${overview.signageIssueAreas > 0 ? 'text-amber-600 dark:text-amber-400 font-medium' : subtleText}`}>
            {overview.signageIssueAreas > 0
              ? `${overview.signageIssueAreas} area perlu perbaikan / penggantian rambu`
              : 'Seluruh rambu area terpantau dalam kondisi baik'}
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${subtleText}`}>
              Pelanggaran &amp; Puntung
            </span>
            <CigaretteOff
              className={`h-4 w-4 ${
                overview.totalViolations + overview.totalCigaretteButts > 0
                  ? 'text-rose-500'
                  : 'text-[#00A651]'
              }`}
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums">
              {overview.totalViolations + overview.totalCigaretteButts}
            </span>
            <span className={`text-xs ${subtleText}`}>total temuan tercatat</span>
          </div>
          <p className={`mt-1.5 text-xs ${subtleText}`}>
            {overview.totalViolations} pelanggaran · {overview.totalCigaretteButts} puntung rokok
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${subtleText}`}>
              Tindak Lanjut Aktif
            </span>
            <Wrench
              className={`h-4 w-4 ${
                overview.openFollowUpCount > 0
                  ? 'text-amber-500'
                  : 'text-[#00A651]'
              }`}
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums">
              {overview.openFollowUpCount}
            </span>
            <span className={`text-xs ${subtleText}`}>
              laporan perlu penanganan
            </span>
          </div>
          <p className={`mt-1.5 text-xs ${subtleText}`}>
            {overview.monitoredAreas}/{overview.totalCatalogAreas} area lingkungan RS telah dipantau
          </p>
        </div>
      </div>

      {/* Executive Monitoring Panel: Chart + Latest Findings/Signage Feed */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={`rounded-2xl border p-5 lg:col-span-7 min-w-0 overflow-hidden ${cardSurface}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold">
                Grafik Kepatuhan KDM per Area Terpantau
              </h2>
              <p className={`text-xs ${subtleText}`}>
                Persentase kepatuhan 6 indikator KDM berdasarkan hasil Checklist terakhir tiap lokasi.
              </p>
            </div>
            <span className={`text-xs font-semibold tabular-nums ${subtleText}`}>
              Target: 100% Bebas Asap Rokok
            </span>
          </div>

          {chartData.length === 0 ? (
            <div className={`flex h-56 items-center justify-center rounded-xl border border-dashed text-xs ${subtleText} ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              Belum ada data Checklist KDM.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: -16, bottom: 24 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={isDark ? '#1e293b' : '#e2e8f0'}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{
                      fill: isDark ? '#94a3b8' : '#64748b',
                      fontSize: 10,
                    }}
                    interval="preserveStartEnd"
                    angle={-35}
                    textAnchor="end"
                    height={64}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{
                      fill: isDark ? '#94a3b8' : '#64748b',
                      fontSize: 11,
                    }}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#0f172a' : '#ffffff',
                      borderColor: isDark ? '#334155' : '#cbd5e1',
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                    formatter={(value: unknown) => [`${value}%`, 'Kepatuhan KDM']}
                    labelFormatter={(_label, payload) => {
                      const item = payload?.[0]?.payload as
                        | { fullName?: string; floorZone?: string }
                        | undefined;
                      return item?.fullName
                        ? `${item.fullName} (${item.floorZone})`
                        : String(_label ?? '');
                    }}
                  />
                  <Bar dataKey="kepatuhan" radius={[6, 6, 0, 0]} maxBarSize={42}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={`${entry.fullName}-${idx}`}
                        fill={
                          entry.kepatuhan === 100
                            ? '#00A651'
                            : entry.kepatuhan >= 75
                              ? '#f59e0b'
                              : '#e11d48'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className={`rounded-2xl border p-5 lg:col-span-5 min-w-0 overflow-hidden ${cardSurface}`}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold">
                Catatan Temuan Pelanggaran, Puntung &amp; Rambu
              </h2>
              <p className={`text-xs ${subtleText}`}>
                Area dengan temuan aktif yang memerlukan penanganan atau inspeksi ulang.
              </p>
            </div>
            <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
          </div>

          {recentFindings.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-emerald-500/30 bg-emerald-500/5 px-4 text-center">
              <CheckCircle2 className="h-7 w-7 text-[#00A651]" />
              <p className="mt-2 text-sm font-semibold">
                Seluruh Area Bebas Pelanggaran KDM
              </p>
              <p className={`mt-1 text-xs ${subtleText}`}>
                Tidak ada temuan puntung rokok, pelanggaran perokok aktif, atau kerusakan rambu aktif.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentFindings.map(({ record, data }) => (
                <div
                  key={record.id}
                  className={`rounded-xl border p-3 ${
                    isDark
                      ? 'border-slate-800 bg-slate-950/60'
                      : 'border-slate-200/80 bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {record.location}
                      </div>
                      <div className={`text-[11px] ${subtleText}`}>
                        {data.floorZone} · {formatDateId(record.date)} · {record.pic}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${getFollowUpBadgeClass(
                        data.followUpStatus,
                        isDark
                      )}`}
                    >
                      {data.followUpStatus}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    {data.violationCount > 0 && (
                      <span className="rounded-md bg-rose-500/15 px-2 py-0.5 font-semibold text-rose-600 dark:text-rose-300">
                        {data.violationCount} Pelanggaran
                      </span>
                    )}
                    {data.cigaretteButtCount > 0 && (
                      <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                        {data.cigaretteButtCount} Puntung Rokok
                      </span>
                    )}
                    {data.signageStatus !== 'Terpasang & Baik' && (
                      <span className="rounded-md bg-[#0054A6]/15 px-2 py-0.5 font-semibold text-[#0054A6] dark:text-sky-300">
                        Rambu: {data.signageStatus}
                      </span>
                    )}
                  </div>

                  {data.violationNotes && (
                    <p className={`mt-1.5 line-clamp-2 text-xs ${subtleText}`}>
                      {data.violationNotes}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectRecord(record.id)}
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer ${
                        isDark
                          ? 'text-sky-400 hover:text-sky-300'
                          : 'text-[#0054A6] hover:underline'
                      }`}
                    >
                      <Eye className="h-3 w-3" />
                      Lihat Checklist &amp; Tindak Lanjut
                    </button>
                    <span className={subtleText}>·</span>
                    <button
                      type="button"
                      onClick={() =>
                        onStartChecklistForArea({
                          location: record.location,
                          floorZone: data.floorZone,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00A651] hover:underline cursor-pointer"
                    >
                      <ClipboardCheck className="h-3 w-3" />
                      Inspeksi Ulang Area
                    </button>
                    {onDeleteRecord && (
                      <>
                        <span className={subtleText}>·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(record);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          Hapus
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Rekapitulasi Status Kepatuhan Seluruh Area Lingkungan RS */}
      <div className={`rounded-2xl border ${cardSurface}`}>
        <div
          className={`space-y-3 border-b p-5 ${
            isDark ? 'border-slate-800' : 'border-slate-200/80'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">
              Rekapitulasi Pemantauan Kepatuhan Kawasan Dilarang Merokok per Area
            </h2>
            <button
              type="button"
              onClick={() =>
                onOpenPrintReport(buildKdmMonitoringReport(records, user.name))
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <FileDown className="h-3.5 w-3.5" />
              Export Rekap Pemantauan
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`flex flex-wrap items-center gap-1 rounded-xl p-1 ${
                isDark ? 'bg-slate-950' : 'bg-slate-100'
              }`}
            >
              {(
                ['ALL', 'Patuh', 'Perlu Tindak Lanjut', 'Belum Diinspeksi'] as const
              ).map((st) => {
                const active = complianceFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setComplianceFilter(st)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0054A6] text-white shadow-xs'
                        : isDark
                          ? 'text-slate-400 hover:text-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'ALL' ? 'Semua Status' : st}
                  </button>
                );
              })}
            </div>

            <YearMonthFilter
              idPrefix="kdm-monitoring-area"
              year={ymAreas.year}
              month={ymAreas.month}
              onYearChange={ymAreas.setYear}
              onMonthChange={ymAreas.setMonth}
              years={ymAreas.years}
              yearCounts={ymAreas.yearCounts}
              totalCount={ymAreas.totalCount}
              shownCount={filteredAreas.length}
              countNoun="area"
            />

            <select
              value={floorFilter}
              onChange={(e) => setFloorFilter(e.target.value)}
              className={`h-9 rounded-xl border px-3 text-xs font-medium outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Lantai / Zona</option>
              {floorOptions.map((fz) => (
                <option key={fz} value={fz}>
                  {fz}
                </option>
              ))}
            </select>

            <select
              value={signageFilter}
              onChange={(e) =>
                setSignageFilter(
                  e.target.value as 'ALL' | 'BAIK' | 'BERMASALAH'
                )
              }
              className={`h-9 rounded-xl border px-3 text-xs font-medium outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Kondisi Rambu</option>
              <option value="BAIK">Rambu Terpasang &amp; Baik</option>
              <option value="BERMASALAH">Rambu Perlu Perbaikan / Hilang</option>
            </select>

            <div className="relative flex-1 min-w-[200px]">
              <Search
                className={`pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${subtleText}`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari area, lantai, temuan, petugas..."
                className={`h-9 w-full rounded-xl border pl-8 pr-3 text-xs outline-none ${inputSurface}`}
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-sm">
            <thead>
              <tr
                className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                  isDark
                    ? 'border-slate-800 bg-slate-950/50 text-slate-400'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <th className="px-5 py-3">Area / Lokasi &amp; Lantai</th>
                <th className="px-4 py-3">Status Kepatuhan Area</th>
                <th className="px-4 py-3">Keberadaan Rambu / Poster</th>
                <th className="px-4 py-3">Temuan Pelanggaran &amp; Puntung</th>
                <th className="px-4 py-3">Inspeksi Terakhir &amp; Tindak Lanjut</th>
                <th className="px-5 py-3 text-right">Aksi Terhubung</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
              {filteredAreas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-xs text-slate-500">
                    Tidak ada area yang cocok dengan filter pemantauan saat ini.
                  </td>
                </tr>
              ) : (
                filteredAreas.map((area: KdmAreaRecap) => {
                  const pct = area.latestCompliancePct;
                  return (
                    <tr
                      key={area.location}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-5 py-3.5 align-top">
                        <div className="flex items-start gap-2 font-semibold text-sm">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0054A6] dark:text-sky-400" />
                          <span>{area.location}</span>
                        </div>
                        <div className={`mt-1 text-xs ${subtleText}`}>
                          Zona: {area.floorZone} · {area.inspectionCount}x inspeksi
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        {pct !== null ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span
                                className={`font-bold tabular-nums ${
                                  area.complianceState === 'Patuh'
                                    ? 'text-[#00A651]'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {pct}%
                              </span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  area.complianceState === 'Patuh'
                                    ? isDark
                                      ? 'text-emerald-300'
                                      : 'text-emerald-700'
                                    : isDark
                                      ? 'text-rose-300'
                                      : 'text-rose-700'
                                }`}
                              >
                                {area.complianceState}
                              </span>
                            </div>
                            <div
                              className={`h-1.5 w-32 overflow-hidden rounded-full ${
                                isDark ? 'bg-slate-800' : 'bg-slate-200'
                              }`}
                            >
                              <div
                                className={`h-full rounded-full ${
                                  pct === 100
                                    ? 'bg-[#00A651]'
                                    : pct >= 75
                                      ? 'bg-amber-500'
                                      : 'bg-rose-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              isDark
                                ? 'border-slate-700 bg-slate-800 text-slate-400'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            Belum Diinspeksi
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getSignageBadgeClass(
                            area.signageStatus,
                            isDark
                          )}`}
                        >
                          {area.signageStatus}
                        </span>
                        <div className={`mt-1 text-[11px] tabular-nums ${subtleText}`}>
                          {area.signageCount !== null
                            ? `${area.signageCount} terpasang (std. ${area.recommendedSignage})`
                            : `Standar minimal: ${area.recommendedSignage} rambu/poster`}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top max-w-[260px]">
                        {area.inspectionCount === 0 ? (
                          <span className={`text-xs ${subtleText}`}>
                            Menunggu inspeksi awal
                          </span>
                        ) : area.totalViolations === 0 &&
                          area.totalCigaretteButts === 0 ? (
                          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00A651]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Nihil pelanggaran &amp; puntung</span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                              <span className="text-rose-600 dark:text-rose-300">
                                {area.totalViolations} Pelanggaran
                              </span>
                              <span className={subtleText}>·</span>
                              <span className="text-amber-700 dark:text-amber-300">
                                {area.totalCigaretteButts} Puntung
                              </span>
                            </div>
                            {area.latestViolationNote && (
                              <p className={`line-clamp-2 text-xs ${subtleText}`}>
                                {area.latestViolationNote}
                              </p>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        {area.latestRecord ? (
                          <div className="space-y-1">
                            <div className="text-xs font-semibold tabular-nums">
                              {formatDateId(area.latestDate)}
                            </div>
                            <div className={`text-[11px] ${subtleText}`}>
                              Petugas: {area.latestRecord.pic}
                            </div>
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${getFollowUpBadgeClass(
                                area.followUpStatus,
                                isDark
                              )}`}
                            >
                              {area.followUpStatus}
                            </span>
                          </div>
                        ) : (
                          <span className={`text-xs ${subtleText}`}>-</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 align-top text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {area.latestRecord && (
                            <button
                              type="button"
                              onClick={() =>
                                onInspectRecord(area.latestRecord!.id)
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                                isDark
                                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Detail
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onStartChecklistForArea({
                                location: area.location,
                                floorZone: area.floorZone,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#00A651] hover:bg-[#008C44] px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer transition-colors"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" />
                            Isi Checklist
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {deleteError && (
        <p className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
          {deleteError}
        </p>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? deleteTarget.reportTitle || deleteTarget.title : ''}
        itemDetail={deleteTarget ? deleteTarget.code : undefined}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
});

const STATUS_FILTERS: Array<'ALL' | RecordStatus> = [
  'ALL',
  'Sesuai',
  'Perlu Tindak Lanjut',
  'Menunggu Verifikasi',
  'Selesai',
];

interface KdmChecklistSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (
    recordId: string,
    status: RecordStatus,
    verificationNote: string
  ) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const KdmChecklistSection = forwardRef<
  KdmChecklistSectionHandle,
  KdmChecklistSectionProps
>(function KdmChecklistSection(
  {
    user,
    theme,
    records,
    onCreateRecord,
    onDeleteRecord,
    onVerifyRecord,
    onOpenPrintReport,
  },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const kdmRecords = useMemo(
    () =>
      records
        .filter((r) => r.moduleId === 'ling_kdm')
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
        ),
    [records]
  );

  const ymChecklist = useYearMonthFilter(kdmRecords, (rec) => rec.date);

  const [statusFilter, setStatusFilter] = useState<'ALL' | RecordStatus>('ALL');
  const [floorFilter, setFloorFilter] = useState<string>('ALL');
  const [followUpFilter, setFollowUpFilter] = useState<
    'ALL' | KdmFollowUpStatus
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);

  // Hapus data tersimpan (pop-up konfirmasi)
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteRecord) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteRecord(deleteTarget.id);
      clearFormDraft(
        `mhkn_hse_record_draft_v1:${deleteTarget.moduleId}:verifikasi:${deleteTarget.id}`
      );
      if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  // Create checklist form state
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shift, setShift] = useState<KdmShift>(KDM_SHIFTS[0]);
  const [floorZone, setFloorZone] = useState<string>(KDM_HOSPITAL_AREAS[0].floorZone);
  const [location, setLocation] = useState(KDM_HOSPITAL_AREAS[0].location);
  const [pic, setPic] = useState(user.name);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
    createDefaultKdmChecklist()
  );
  const [signageStatus, setSignageStatus] =
    useState<KdmSignageCondition>('Terpasang & Baik');
  const [signageCount, setSignageCount] = useState<string>(
    String(KDM_HOSPITAL_AREAS[0].recommendedSignage)
  );
  const [violationCount, setViolationCount] = useState<string>('0');
  const [cigaretteButtCount, setCigaretteButtCount] = useState<string>('0');
  const [violationNotes, setViolationNotes] = useState('');
  const [followUpAction, setFollowUpAction] = useState('');
  const [followUpPic, setFollowUpPic] = useState('Tim HSE / Security / FMSGA');
  const [followUpTargetDate, setFollowUpTargetDate] = useState('');
  const [followUpStatus, setFollowUpStatus] =
    useState<KdmFollowUpStatus>('Tidak Diperlukan');
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState<ReportAttachment | null>(null);
  const [attachmentError, setAttachmentError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Verification panel state
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);

  const openCreateModal = (prefill?: KdmChecklistPrefill) => {
    const defaultArea = prefill
      ? KDM_HOSPITAL_AREAS.find(
          (a) => a.location.toLowerCase() === prefill.location.toLowerCase()
        )
      : KDM_HOSPITAL_AREAS[0];

    setDate(new Date().toISOString().slice(0, 10));
    setShift(KDM_SHIFTS[0]);
    setLocation(prefill?.location ?? KDM_HOSPITAL_AREAS[0].location);
    setFloorZone(
      prefill?.floorZone ??
        defaultArea?.floorZone ??
        inferKdmFloorZone(prefill?.location ?? KDM_HOSPITAL_AREAS[0].location)
    );
    setPic(user.name);
    setChecklist(createDefaultKdmChecklist());
    setSignageStatus('Terpasang & Baik');
    setSignageCount(String(defaultArea?.recommendedSignage ?? 4));
    setViolationCount('0');
    setCigaretteButtCount('0');
    setViolationNotes('');
    setFollowUpAction('');
    setFollowUpPic('Tim HSE / Security / FMSGA');
    setFollowUpTargetDate('');
    setFollowUpStatus('Tidak Diperlukan');
    setNotes('');
    setAttachment(null);
    setAttachmentError('');
    setFormError('');
    setFormOpen(true);
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ymChecklist.filtered.filter((rec) => {
      const kd = resolveKdmData(rec);
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      if (floorFilter !== 'ALL' && kd.floorZone !== floorFilter) return false;
      if (followUpFilter !== 'ALL' && kd.followUpStatus !== followUpFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        rec.code,
        rec.location,
        kd.floorZone,
        rec.pic,
        rec.documentRef ?? '',
        kd.signageStatus,
        kd.violationNotes ?? '',
        kd.followUpAction ?? '',
        rec.notes ?? '',
        ...(rec.checklist?.map((c) => `${c.label} ${c.note ?? ''}`) ?? []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [ymChecklist.filtered, statusFilter, floorFilter, followUpFilter, searchQuery]);

  useImperativeHandle(
    ref,
    () => ({
      openCreateModal,
      openRecordById: (recordId: string) => {
        const found = kdmRecords.find((r) => r.id === recordId);
        if (found) {
          setInspectRecord(found);
          setVerifyNote(found.verificationNote ?? '');
        }
      },
      openExportReport: () => {
        onOpenPrintReport(buildKdmChecklistReport(filteredRecords, user.name));
      },
    }),
    [kdmRecords, filteredRecords, onOpenPrintReport, user.name]
  );

  const formCompliance = useMemo(
    () => computeKdmCompliance(checklist),
    [checklist]
  );

  const handleLocationInput = (val: string) => {
    setLocation(val);
    const matched = KDM_HOSPITAL_AREAS.find(
      (a) => a.location.toLowerCase() === val.trim().toLowerCase()
    );
    if (matched) {
      setFloorZone(matched.floorZone);
      setSignageCount(String(matched.recommendedSignage));
    } else if (val.trim()) {
      setFloorZone(inferKdmFloorZone(val));
    }
  };

  const handleToggleItem = (id: string, checked: boolean) => {
    setChecklist((prev) => {
      const next = prev.map((item) =>
        item.id === id
          ? { ...item, checked, note: checked ? '' : item.note ?? '' }
          : item
      );
      // Sync signage condition & follow-up status automatically when toggling checklist
      if (id === 'kdm-5') {
        setSignageStatus(
          checked ? 'Terpasang & Baik' : 'Perlu Perbaikan / Pudar'
        );
      }
      if (id === 'kdm-3' && !checked && Number(cigaretteButtCount) === 0) {
        setCigaretteButtCount('1');
      }
      if (
        (id === 'kdm-1' || id === 'kdm-2' || id === 'kdm-4' || id === 'kdm-6') &&
        !checked &&
        Number(violationCount) === 0
      ) {
        setViolationCount('1');
      }
      const hasAnyFinding = next.some((i) => !i.checked);
      if (hasAnyFinding && followUpStatus === 'Tidak Diperlukan') {
        setFollowUpStatus('Menunggu Tindak Lanjut');
      } else if (!hasAnyFinding && followUpStatus === 'Menunggu Tindak Lanjut') {
        setFollowUpStatus('Tidak Diperlukan');
      }
      return next;
    });
  };

  const handleItemNoteChange = (id: string, note: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, note } : item))
    );
  };

  const handleMarkAllCompliant = () => {
    setChecklist((prev) =>
      prev.map((item) => ({ ...item, checked: true, note: '' }))
    );
    setSignageStatus('Terpasang & Baik');
    setViolationCount('0');
    setCigaretteButtCount('0');
    setFollowUpStatus('Tidak Diperlukan');
  };

  const handleAttachmentUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setAttachmentError('');
    if (!file) return;
    const allowed = [
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
    ];
    if (!allowed.includes(file.type)) {
      setAttachmentError('Format file harus PDF, JPG, PNG, atau WEBP.');
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setAttachmentError('Ukuran file maksimal 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          uploadedAt: new Date().toISOString(),
          dataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmitChecklist = async (e: FormEvent) => {
    e.preventDefault();
    const cleanLocation = location.trim();
    if (!cleanLocation) {
      setFormError('Area / lokasi inspeksi wajib diisi.');
      return;
    }

    const parsedViolations = Math.max(0, Math.round(Number(violationCount) || 0));
    const parsedButts = Math.max(0, Math.round(Number(cigaretteButtCount) || 0));
    const parsedSignageCount =
      signageCount.trim() !== ''
        ? Math.max(0, Math.round(Number(signageCount) || 0))
        : undefined;

    const hasFindings =
      formCompliance.findings.length > 0 ||
      parsedViolations > 0 ||
      parsedButts > 0 ||
      signageStatus !== 'Terpasang & Baik';

    const resolvedFollowUpStatus: KdmFollowUpStatus = !hasFindings
      ? followUpAction.trim()
        ? 'Selesai Ditindaklanjuti'
        : 'Tidak Diperlukan'
      : followUpStatus === 'Tidak Diperlukan'
        ? 'Menunggu Tindak Lanjut'
        : followUpStatus;

    const computedStatus: RecordStatus =
      hasFindings && resolvedFollowUpStatus !== 'Selesai Ditindaklanjuti'
        ? 'Perlu Tindak Lanjut'
        : resolvedFollowUpStatus === 'Selesai Ditindaklanjuti' && hasFindings
          ? 'Selesai'
          : 'Sesuai';

    const computedRisk = hasFindings
      ? formCompliance.findings.length >= 2 ||
        parsedViolations >= 2 ||
        parsedButts >= 5
        ? 'Tinggi'
        : 'Sedang'
      : 'Rendah';

    const autoViolationNotes =
      violationNotes.trim() ||
      formCompliance.findings
        .map((f) => f.note?.trim() || f.label)
        .filter(Boolean)
        .join('; ');

    setSubmitting(true);
    setFormError('');
    try {
      await onCreateRecord({
        moduleId: 'ling_kdm',
        subCategory: 'kdm_checklist',
        title: `Checklist KDM — ${cleanLocation}`,
        reportTitle: `Checklist Kawasan Dilarang Merokok (KDM) — ${cleanLocation}`,
        location: cleanLocation,
        date,
        status: computedStatus,
        riskLevel: computedRisk,
        pic: pic.trim() || user.name,
        numericValue: formCompliance.percent,
        numericTarget: 100,
        numericUnit: '%',
        documentRef: shift,
        checklist: checklist.map((item) => ({
          id: item.id,
          label: item.label,
          checked: item.checked,
          note: item.note?.trim() || undefined,
        })),
        kdmData: {
          floorZone: floorZone.trim() || inferKdmFloorZone(cleanLocation),
          signageStatus,
          ...(parsedSignageCount !== undefined
            ? { signageCount: parsedSignageCount }
            : {}),
          violationCount: parsedViolations,
          cigaretteButtCount: parsedButts,
          ...(autoViolationNotes ? { violationNotes: autoViolationNotes } : {}),
          ...(followUpAction.trim()
            ? { followUpAction: followUpAction.trim() }
            : {}),
          ...(followUpPic.trim() ? { followUpPic: followUpPic.trim() } : {}),
          ...(followUpTargetDate ? { followUpTargetDate } : {}),
          followUpStatus: resolvedFollowUpStatus,
        },
        ...(attachment ? { attachment } : {}),
        notes:
          notes.trim() ||
          (hasFindings
            ? `Ditemukan ${formCompliance.findings.length} indikator KDM belum sesuai (${parsedViolations} pelanggaran, ${parsedButts} puntung) pada area ${cleanLocation}.`
            : `Seluruh ${formCompliance.total} indikator Kawasan Dilarang Merokok terpenuhi 100%.`),
      });
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan Checklist KDM.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (status: RecordStatus) => {
    if (!inspectRecord) return;
    setVerifying(true);
    try {
      await onVerifyRecord(inspectRecord.id, status, verifyNote.trim());
      setInspectRecord((prev) =>
        prev
          ? {
              ...prev,
              status,
              verifiedBy: user.name,
              verifiedAt: new Date().toISOString(),
              verificationNote: verifyNote.trim() || undefined,
            }
          : null
      );
    } finally {
      setVerifying(false);
    }
  };

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/80 text-slate-900 shadow-xs';
  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputSurface = isDark
    ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';

  return (
    <div className="space-y-5">
      {/* Standar 6 Indikator Checklist KDM */}
      <div className={`rounded-2xl border px-5 py-4 ${cardSurface}`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="text-sm font-bold">
            Standar 6 Indikator Checklist Kawasan Dilarang Merokok
          </h2>
          <div className="grid grid-cols-1 gap-x-5 gap-y-1.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
            {KDM_CHECKLIST_TEMPLATE.map((item, idx) => (
              <div key={item.id} className="flex items-center gap-2">
                <span className="font-bold tabular-nums text-[#00A651]">
                  {idx + 1}.
                </span>
                <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                  {item.shortLabel}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filter & Inspection Archive Table */}
      <div className={`rounded-2xl border ${cardSurface}`}>
        <div
          className={`space-y-3 border-b p-5 ${
            isDark ? 'border-slate-800' : 'border-slate-200/80'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">
                Tabel Arsip Checklist Inspeksi KDM per Lokasi / Lantai
              </h2>
              <p className={`text-xs ${subtleText}`}>
                Menampilkan {filteredRecords.length} dari {kdmRecords.length} formulir Checklist Kawasan Dilarang Merokok.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenPrintReport(
                    buildKdmChecklistReport(filteredRecords, user.name)
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                  isDark
                    ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <FileDown className="h-3.5 w-3.5" />
                Export Rekap Checklist
              </button>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#00A651] hover:bg-[#008C44] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Isi Checklist Baru
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`flex flex-wrap items-center gap-1 rounded-xl p-1 ${
                isDark ? 'bg-slate-950' : 'bg-slate-100'
              }`}
            >
              {STATUS_FILTERS.map((status) => {
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0054A6] text-white shadow-xs'
                        : isDark
                          ? 'text-slate-400 hover:text-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {status === 'ALL' ? 'Semua Status' : status}
                  </button>
                );
              })}
            </div>

            <YearMonthFilter
              idPrefix="kdm-checklist-archive"
              year={ymChecklist.year}
              month={ymChecklist.month}
              onYearChange={ymChecklist.setYear}
              onMonthChange={ymChecklist.setMonth}
              years={ymChecklist.years}
              yearCounts={ymChecklist.yearCounts}
              totalCount={ymChecklist.totalCount}
              countNoun="formulir"
            />

            <select
              value={floorFilter}
              onChange={(e) => setFloorFilter(e.target.value)}
              className={`h-9 rounded-xl border px-3 text-xs font-medium outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Lantai / Zona</option>
              {KDM_FLOOR_ZONES.map((fz) => (
                <option key={fz} value={fz}>
                  {fz}
                </option>
              ))}
            </select>

            <select
              value={followUpFilter}
              onChange={(e) =>
                setFollowUpFilter(e.target.value as 'ALL' | KdmFollowUpStatus)
              }
              className={`h-9 rounded-xl border px-3 text-xs font-medium outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Status Tindak Lanjut</option>
              {KDM_FOLLOW_UP_STATUSES.map((fs) => (
                <option key={fs} value={fs}>
                  {fs}
                </option>
              ))}
            </select>

            <div className="relative flex-1 min-w-[200px]">
              <Search
                className={`pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${subtleText}`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode, area, petugas, temuan, tindak lanjut..."
                className={`h-9 w-full rounded-xl border pl-8 pr-3 text-xs outline-none ${inputSurface}`}
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead>
              <tr
                className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                  isDark
                    ? 'border-slate-800 bg-slate-950/50 text-slate-400'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <th className="px-5 py-3">Kode &amp; Tanggal</th>
                <th className="px-4 py-3">Lokasi / Lantai &amp; Petugas</th>
                <th className="px-4 py-3">Hasil Checklist &amp; Rambu</th>
                <th className="px-4 py-3">Dokumentasi Tindak Lanjut</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                      <CigaretteOff className={`h-8 w-8 ${subtleText}`} />
                      <p className="text-sm font-semibold">
                        Belum ada data Checklist KDM.
                      </p>
                      <p className={`text-xs ${subtleText}`}>
                        Klik &ldquo;Isi Checklist Baru&rdquo; untuk memulai inspeksi rutin Kawasan Dilarang Merokok.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const comp = computeKdmCompliance(rec.checklist);
                  const kd = resolveKdmData(rec);
                  const displayPercent =
                    comp.total > 0
                      ? comp.percent
                      : typeof rec.numericValue === 'number'
                        ? rec.numericValue
                        : 0;
                  const statusStyle = getRecordStatusAccent(rec.status, isDark);

                  return (
                    <tr
                      key={rec.id}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="font-bold tabular-nums text-xs">
                          {rec.code}
                        </div>
                        <div className={`mt-0.5 text-xs tabular-nums ${subtleText}`}>
                          {formatDateId(rec.date)}
                        </div>
                        {rec.documentRef && (
                          <div className={`mt-0.5 text-[11px] ${subtleText}`}>
                            {rec.documentRef}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <div className="flex items-start gap-1.5 font-semibold text-sm">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0054A6] dark:text-sky-400" />
                          <span>{rec.location}</span>
                        </div>
                        <div className={`mt-1 text-xs ${subtleText}`}>
                          {kd.floorZone} · Petugas:{' '}
                          <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                            {rec.pic}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <div className="flex items-center gap-2.5">
                          {rec.checklist && rec.checklist.length > 0 && (
                            <div
                              className="flex items-center gap-1"
                              title={`${comp.passed} dari ${comp.total} indikator sesuai`}
                            >
                              {rec.checklist.map((item, idx) => (
                                <span
                                  key={item.id || idx}
                                  className={`h-2.5 w-2.5 rounded-xs ${
                                    item.checked ? 'bg-[#00A651]' : 'bg-rose-500'
                                  }`}
                                  title={`${idx + 1}. ${item.label} — ${
                                    item.checked ? 'Sesuai' : 'Temuan'
                                  }`}
                                />
                              ))}
                            </div>
                          )}
                          <span className="text-xs font-bold tabular-nums">
                            {comp.total > 0 ? `${comp.passed}/${comp.total}` : '-'} · {displayPercent}%
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${getSignageBadgeClass(
                              kd.signageStatus,
                              isDark
                            )}`}
                          >
                            Rambu: {kd.signageStatus}
                          </span>
                          {(kd.violationCount > 0 || kd.cigaretteButtCount > 0) && (
                            <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                              {kd.violationCount} Plg · {kd.cigaretteButtCount} Puntung
                            </span>
                          )}
                          {rec.attachment && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#0054A6]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0054A6] dark:text-sky-300">
                              <ImageIcon className="h-2.5 w-2.5" />
                              Lampiran
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top max-w-[260px]">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${getFollowUpBadgeClass(
                            kd.followUpStatus,
                            isDark
                          )}`}
                        >
                          {kd.followUpStatus}
                        </span>
                        {kd.followUpAction ? (
                          <p className={`mt-1 line-clamp-2 text-xs ${subtleText}`}>
                            {kd.followUpAction}
                          </p>
                        ) : (
                          <p className={`mt-1 text-xs ${subtleText}`}>
                            {comp.findings.length > 0
                              ? 'Menunggu dokumentasi tindak lanjut'
                              : 'Tidak diperlukan tindakan korektif'}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${statusStyle.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
                          {rec.status}
                        </span>
                        {rec.verifiedBy && (
                          <div className={`mt-1 text-[11px] ${subtleText}`}>
                            Verif: {rec.verifiedBy}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectRecord(rec);
                              setVerifyNote(rec.verificationNote ?? '');
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                              isDark
                                ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrintReport(
                                buildSingleKdmChecklistReport(rec, user.name)
                              )
                            }
                            title="Export Lembar Checklist"
                            className={`inline-flex items-center justify-center rounded-lg border p-1.5 cursor-pointer transition-colors ${
                              isDark
                                ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <FileDown className="h-3.5 w-3.5" />
                          </button>
                          {onDeleteRecord && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(rec);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Formulir Checklist Kawasan Dilarang Merokok */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div
            className={`flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}
          >
            <div
              className={`flex items-center justify-between border-b px-6 py-4 ${
                isDark ? 'border-slate-800' : 'border-slate-200'
              }`}
            >
              <div>
                <h2 className="text-base font-bold">
                  Formulir Checklist Kawasan Dilarang Merokok (KDM)
                </h2>
                <p className={`text-xs ${subtleText}`}>
                  Inspeksi rutin per lokasi/lantai, pencatatan status rambu &amp; temuan pelanggaran/puntung, serta dokumentasi tindak lanjut.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className={`rounded-lg p-1.5 cursor-pointer transition-colors ${
                  isDark
                    ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                }`}
                aria-label="Tutup form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitChecklist}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                {formError && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
                    {formError}
                  </div>
                )}

                {/* Identitas Lokasi & Inspeksi */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Tanggal Inspeksi
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Shift Pemantauan
                    </label>
                    <select
                      value={shift}
                      onChange={(e) => setShift(e.target.value as KdmShift)}
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    >
                      {KDM_SHIFTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Petugas Inspeksi
                    </label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      required
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Lantai / Zona
                    </label>
                    <select
                      value={floorZone}
                      onChange={(e) => setFloorZone(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    >
                      {KDM_FLOOR_ZONES.map((fz) => (
                        <option key={fz} value={fz}>
                          {fz}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold">
                      Area / Lokasi Inspeksi
                    </label>
                    <input
                      type="text"
                      list="kdm-patrol-areas-list"
                      value={location}
                      onChange={(e) => handleLocationInput(e.target.value)}
                      placeholder="Pilih atau ketik lokasi area RS..."
                      required
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    />
                    <datalist id="kdm-patrol-areas-list">
                      {KDM_PATROL_AREAS.map((area) => (
                        <option key={area} value={area} />
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* Interactive 6-Indicator Checklist */}
                <div>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold">
                        Indikator Checklist KDM (6 Poin Pemeriksaan)
                      </h3>
                      <p className={`text-xs tabular-nums ${subtleText}`}>
                        Kepatuhan saat ini:{' '}
                        <strong
                          className={
                            formCompliance.percent === 100
                              ? 'text-[#00A651]'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {formCompliance.passed}/{formCompliance.total} Sesuai (
                          {formCompliance.percent}%)
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleMarkAllCompliant}
                      className="text-xs font-semibold text-[#00A651] hover:underline cursor-pointer"
                    >
                      Tandai semua Sesuai
                    </button>
                  </div>

                  <div
                    className={`mb-3 h-1.5 w-full overflow-hidden rounded-full ${
                      isDark ? 'bg-slate-800' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`h-full transition-all duration-200 ${
                        formCompliance.percent === 100
                          ? 'bg-[#00A651]'
                          : 'bg-amber-500'
                      }`}
                      style={{ width: `${formCompliance.percent}%` }}
                    />
                  </div>

                  <div
                    className={`divide-y rounded-xl border ${
                      isDark
                        ? 'divide-slate-800 border-slate-800'
                        : 'divide-slate-200 border-slate-200'
                    }`}
                  >
                    {checklist.map((item, idx) => {
                      const template = KDM_CHECKLIST_TEMPLATE[idx];
                      return (
                        <div key={item.id} className="px-4 py-3">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="flex items-start gap-2.5">
                              <span
                                className={`mt-0.5 text-xs font-bold tabular-nums ${subtleText}`}
                              >
                                {idx + 1}.
                              </span>
                              <div>
                                <div className="text-sm font-medium leading-snug">
                                  {item.label}
                                </div>
                                {template?.criterion && (
                                  <div className={`mt-0.5 text-xs ${subtleText}`}>
                                    Kriteria: {template.criterion}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div
                              className={`flex shrink-0 items-center gap-1 rounded-lg p-1 ${
                                isDark ? 'bg-slate-950' : 'bg-slate-100'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleItem(item.id, true)}
                                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                                  item.checked
                                    ? 'bg-[#00A651] text-white'
                                    : isDark
                                      ? 'text-slate-400 hover:text-slate-200'
                                      : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Check className="h-3.5 w-3.5" />
                                Sesuai
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleItem(item.id, false)}
                                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                                  !item.checked
                                    ? 'bg-rose-600 text-white'
                                    : isDark
                                      ? 'text-slate-400 hover:text-slate-200'
                                      : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <X className="h-3.5 w-3.5" />
                                Temuan
                              </button>
                            </div>
                          </div>

                          {!item.checked && (
                            <div className="mt-2.5 pl-6">
                              <input
                                type="text"
                                value={item.note ?? ''}
                                onChange={(e) =>
                                  handleItemNoteChange(item.id, e.target.value)
                                }
                                placeholder="Catat detail temuan pada indikator ini (lokasi persis, kondisi, tindakan cepat)..."
                                className={`w-full rounded-lg border px-3 py-1.5 text-xs outline-none ${inputSurface}`}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Kondisi Rambu/Poster & Catatan Pelanggaran / Puntung */}
                <div
                  className={`rounded-xl border p-4 space-y-3.5 ${
                    isDark
                      ? 'border-slate-800 bg-slate-950/50'
                      : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Signpost className="h-4 w-4 text-[#0054A6] dark:text-sky-400" />
                    <h3 className="text-xs font-bold uppercase tracking-wider">
                      Keberadaan Rambu / Poster &amp; Temuan Pelanggaran / Puntung
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="sm:col-span-2 lg:col-span-1">
                      <label className="mb-1 block text-xs font-semibold">
                        Kondisi Rambu / Poster KDM
                      </label>
                      <select
                        value={signageStatus}
                        onChange={(e) =>
                          setSignageStatus(e.target.value as KdmSignageCondition)
                        }
                        className={`w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none ${inputSurface}`}
                      >
                        {KDM_SIGNAGE_CONDITIONS.map((cond) => (
                          <option key={cond} value={cond}>
                            {cond}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Jumlah Rambu Terpasang
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        value={signageCount}
                        onChange={(e) => setSignageCount(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Jumlah Pelanggaran Aktif
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={violationCount}
                        onChange={(e) => setViolationCount(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Jumlah Puntung Rokok
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={cigaretteButtCount}
                        onChange={(e) => setCigaretteButtCount(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Catatan Temuan Pelanggaran atau Puntung Rokok (Opsional)
                    </label>
                    <input
                      type="text"
                      value={violationNotes}
                      onChange={(e) => setViolationNotes(e.target.value)}
                      placeholder="Contoh: Ditemukan 3 puntung rokok di pojok bordes tangga darurat Lt. 3 atau 1 pengunjung merokok di selasar parkir..."
                      className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                </div>

                {/* Dokumentasi Tindak Lanjut & Lampiran */}
                <div
                  className={`rounded-xl border p-4 space-y-3.5 ${
                    isDark
                      ? 'border-slate-800 bg-slate-950/50'
                      : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-[#00A651]" />
                    <h3 className="text-xs font-bold uppercase tracking-wider">
                      Dokumentasi Tindak Lanjut &amp; Bukti Pemeriksaan
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Status Tindak Lanjut
                      </label>
                      <select
                        value={followUpStatus}
                        onChange={(e) =>
                          setFollowUpStatus(e.target.value as KdmFollowUpStatus)
                        }
                        className={`w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none ${inputSurface}`}
                      >
                        {KDM_FOLLOW_UP_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        PIC Tindak Lanjut
                      </label>
                      <input
                        type="text"
                        value={followUpPic}
                        onChange={(e) => setFollowUpPic(e.target.value)}
                        placeholder="Mis. Security / Housekeeping / FMSGA"
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Target Penyelesaian
                      </label>
                      <input
                        type="date"
                        value={followUpTargetDate}
                        onChange={(e) => setFollowUpTargetDate(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Uraian Tindak Lanjut Hasil Pemeriksaan
                    </label>
                    <textarea
                      rows={2}
                      value={followUpAction}
                      onChange={(e) => setFollowUpAction(e.target.value)}
                      placeholder="Tuliskan tindakan perbaikan yang telah/akan dilakukan (mis. teguran persuasif, pembersihan puntung, penggantian stiker KDM)..."
                      className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Catatan Patroli Umum (Opsional)
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ringkasan tambahan hasil patroli KDM..."
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputSurface}`}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold">
                        Bukti Foto / Dokumen Inspeksi (JPG/PNG/PDF, maks. 5 MB)
                      </label>
                      {attachment ? (
                        <div
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                            isDark
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="h-4 w-4 shrink-0" />
                            <span className="truncate font-medium">
                              {attachment.fileName}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setAttachment(null)}
                            className="shrink-0 text-rose-500 hover:text-rose-600 cursor-pointer"
                            aria-label="Hapus lampiran"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <label
                          className={`flex h-[62px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed text-xs font-medium transition-colors ${
                            isDark
                              ? 'border-slate-700 hover:border-[#00A651] text-slate-300'
                              : 'border-slate-300 hover:border-[#0054A6] text-slate-600'
                          }`}
                        >
                          <Upload className="h-4 w-4" />
                          <span>Pilih Foto Kondisi / Rambu / Temuan</span>
                          <input
                            type="file"
                            accept=".pdf,image/jpeg,image/png,image/webp"
                            onChange={handleAttachmentUpload}
                            className="hidden"
                          />
                        </label>
                      )}
                      {attachmentError && (
                        <p className="mt-1 text-[11px] text-rose-500">
                          {attachmentError}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div
                className={`flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4 ${
                  isDark
                    ? 'border-slate-800 bg-slate-950/40'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className={`text-xs ${subtleText}`}>
                  Kepatuhan:{' '}
                  <strong
                    className={
                      formCompliance.percent === 100 &&
                      signageStatus === 'Terpasang & Baik' &&
                      Number(violationCount) === 0 &&
                      Number(cigaretteButtCount) === 0
                        ? 'text-[#00A651]'
                        : 'text-rose-600 dark:text-rose-400'
                    }
                  >
                    {formCompliance.percent}% ({formCompliance.passed}/
                    {formCompliance.total})
                  </strong>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                      isDark
                        ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                        : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#00A651] hover:bg-[#008C44] px-4 py-2 text-xs font-semibold text-white cursor-pointer transition-colors disabled:opacity-60"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan Checklist KDM'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Detail Checklist, Dokumentasi Tindak Lanjut & Verifikasi */}
      {inspectRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div
            className={`flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}
          >
            {(() => {
              const comp = computeKdmCompliance(inspectRecord.checklist);
              const kd = resolveKdmData(inspectRecord);
              const pct =
                comp.total > 0
                  ? comp.percent
                  : typeof inspectRecord.numericValue === 'number'
                    ? inspectRecord.numericValue
                    : 0;
              const isImageAttachment =
                inspectRecord.attachment?.mimeType?.startsWith('image/') &&
                Boolean(inspectRecord.attachment.dataUrl);

              return (
                <>
                  <div
                    className={`flex items-start justify-between border-b px-6 py-4 ${
                      isDark ? 'border-slate-800' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className={`flex flex-wrap items-center gap-2 text-xs ${subtleText}`}>
                        <span className="font-bold tabular-nums">
                          {inspectRecord.code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatDateId(inspectRecord.date)}
                        </span>
                        {inspectRecord.documentRef && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{inspectRecord.documentRef}</span>
                          </>
                        )}
                      </div>
                      <h2 className="mt-1 text-base font-bold">
                        {inspectRecord.location}
                      </h2>
                      <p className={`text-xs ${subtleText}`}>
                        Zona: {kd.floorZone} · Petugas: {inspectRecord.pic} · Status:{' '}
                        <strong>{inspectRecord.status}</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectRecord(null)}
                      className={`rounded-lg p-1.5 cursor-pointer transition-colors ${
                        isDark
                          ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                      aria-label="Tutup detail"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                    {/* Summary Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-sm font-bold tabular-nums">
                        Kepatuhan Checklist:{' '}
                        <span
                          className={
                            pct === 100
                              ? 'text-[#00A651]'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {comp.total > 0
                            ? `${comp.passed}/${comp.total} Indikator (${pct}%)`
                            : `${pct}%`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPrintReport(
                            buildSingleKdmChecklistReport(
                              inspectRecord,
                              user.name
                            )
                          )
                        }
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                          isDark
                            ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        Export Lembar Checklist
                      </button>
                    </div>

                    {/* Rambu, Pelanggaran & Tindak Lanjut Info Cards */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div
                        className={`rounded-xl border p-3 ${
                          isDark
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className={`text-[10px] font-bold uppercase ${subtleText}`}>
                          Rambu / Poster KDM
                        </div>
                        <div className="mt-1">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${getSignageBadgeClass(
                              kd.signageStatus,
                              isDark
                            )}`}
                          >
                            {kd.signageStatus}
                          </span>
                        </div>
                        {typeof kd.signageCount === 'number' && (
                          <div className={`mt-1 text-xs ${subtleText}`}>
                            Jumlah terpasang: {kd.signageCount} unit
                          </div>
                        )}
                      </div>

                      <div
                        className={`rounded-xl border p-3 ${
                          isDark
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className={`text-[10px] font-bold uppercase ${subtleText}`}>
                          Temuan Lapangan
                        </div>
                        <div className="mt-1 text-sm font-bold tabular-nums">
                          {kd.violationCount} Pelanggaran · {kd.cigaretteButtCount} Puntung
                        </div>
                        {kd.violationNotes && (
                          <p className={`mt-1 text-xs ${subtleText}`}>
                            {kd.violationNotes}
                          </p>
                        )}
                      </div>

                      <div
                        className={`rounded-xl border p-3 ${
                          isDark
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className={`text-[10px] font-bold uppercase ${subtleText}`}>
                          Status Tindak Lanjut
                        </div>
                        <div className="mt-1">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${getFollowUpBadgeClass(
                              kd.followUpStatus,
                              isDark
                            )}`}
                          >
                            {kd.followUpStatus}
                          </span>
                        </div>
                        {(kd.followUpPic || kd.followUpTargetDate) && (
                          <div className={`mt-1 text-[11px] ${subtleText}`}>
                            {kd.followUpPic ? `PIC: ${kd.followUpPic}` : ''}
                            {kd.followUpTargetDate
                              ? ` · Target: ${formatDateId(kd.followUpTargetDate)}`
                              : ''}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Checklist Breakdown */}
                    <div
                      className={`divide-y rounded-xl border ${
                        isDark
                          ? 'divide-slate-800 border-slate-800'
                          : 'divide-slate-200 border-slate-200'
                      }`}
                    >
                      {(inspectRecord.checklist ?? []).map((item, idx) => (
                        <div
                          key={item.id || idx}
                          className="flex items-start justify-between gap-4 px-4 py-3"
                        >
                          <div className="flex items-start gap-2.5">
                            <span className={`mt-0.5 text-xs font-bold tabular-nums ${subtleText}`}>
                              {idx + 1}.
                            </span>
                            <div>
                              <div className="text-sm font-medium">{item.label}</div>
                              {item.note && (
                                <div className="mt-1 text-xs text-rose-600 dark:text-rose-300">
                                  Catatan Temuan: {item.note}
                                </div>
                              )}
                            </div>
                          </div>
                          <div
                            className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${
                              item.checked
                                ? 'text-[#00A651]'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {item.checked ? (
                              <>
                                <CheckCircle2 className="h-4 w-4" />
                                Sesuai
                              </>
                            ) : (
                              <>
                                <XCircle className="h-4 w-4" />
                                Temuan
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {kd.followUpAction && (
                      <div
                        className={`rounded-xl border p-4 ${
                          isDark
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className={`text-[11px] font-bold uppercase tracking-wider ${subtleText}`}>
                          Dokumentasi Tindak Lanjut Hasil Pemeriksaan
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed">
                          {kd.followUpAction}
                        </p>
                      </div>
                    )}

                    {inspectRecord.notes && (
                      <div>
                        <div className={`text-[11px] font-bold uppercase tracking-wider ${subtleText}`}>
                          Catatan Patroli KDM
                        </div>
                        <p className="mt-1 text-sm leading-relaxed">
                          {inspectRecord.notes}
                        </p>
                      </div>
                    )}

                    {inspectRecord.attachment && (
                      <div
                        className={`rounded-xl border p-4 space-y-2.5 ${
                          isDark
                            ? 'border-slate-800 bg-slate-950/60'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold">
                            Bukti Foto / Dokumen Inspeksi
                          </div>
                          {inspectRecord.attachment.dataUrl && (
                            <a
                              href={inspectRecord.attachment.dataUrl}
                              download={inspectRecord.attachment.fileName}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Unduh {inspectRecord.attachment.fileName}
                            </a>
                          )}
                        </div>
                        {isImageAttachment && inspectRecord.attachment.dataUrl && (
                          <img
                            src={inspectRecord.attachment.dataUrl}
                            alt={inspectRecord.attachment.fileName}
                            className="max-h-64 rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
                          />
                        )}
                      </div>
                    )}

                    {inspectRecord.verifiedBy && (
                      <div
                        className={`border-t pt-4 text-xs ${
                          isDark
                            ? 'border-slate-800 text-slate-300'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        Terverifikasi oleh <strong>{inspectRecord.verifiedBy}</strong>
                        {inspectRecord.verificationNote
                          ? ` — "${inspectRecord.verificationNote}"`
                          : ''}
                      </div>
                    )}

                    {canVerify && (
                      <div
                        className={`space-y-3 border-t pt-4 ${
                          isDark ? 'border-slate-800' : 'border-slate-200'
                        }`}
                      >
                        <div className="text-xs font-bold uppercase tracking-wider">
                          Verifikasi &amp; Pembaruan Status Kepatuhan
                        </div>
                        <input
                          type="text"
                          value={verifyNote}
                          onChange={(e) => setVerifyNote(e.target.value)}
                          placeholder="Catatan verifikasi atau konfirmasi tindak lanjut..."
                          className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputSurface}`}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleVerify('Sesuai')}
                            className="rounded-xl bg-[#00A651] hover:bg-[#008C44] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                          >
                            Tandai Sesuai
                          </button>
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleVerify('Selesai')}
                            className="rounded-xl bg-[#0054A6] hover:bg-[#004488] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                          >
                            Tandai Selesai
                          </button>
                          <button
                            type="button"
                            disabled={verifying}
                            onClick={() => handleVerify('Perlu Tindak Lanjut')}
                            className="rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                          >
                            Perlu Tindak Lanjut
                          </button>
                        </div>
                      </div>
                    )}

                    {onDeleteRecord && (
                      <div
                        className={`border-t pt-4 ${
                          isDark ? 'border-slate-800' : 'border-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(inspectRecord);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus Data Ini
                        </button>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {deleteError && (
        <p className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
          {deleteError}
        </p>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? deleteTarget.reportTitle || deleteTarget.title : ''}
        itemDetail={deleteTarget ? deleteTarget.code : undefined}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
});
