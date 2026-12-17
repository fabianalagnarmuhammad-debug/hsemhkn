import { useEffect, useState } from 'react';
import { ArrowRight, Recycle, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatKgId } from '../data/domesticWasteSeed';
import type { DomesticWasteEntry, WorkspaceView } from '../types/hse';
import {
  computeDomesticWasteMonthComparison,
  computeDomesticWasteMonthlyTrend,
  type DomesticWasteMonthlyPoint,
} from '../utils/hseAnalytics';
import type { ThemeMode } from '../utils/theme';
import { FloatingGlassBreakdownTooltip, GlassChartTooltip } from './GlassChartTooltip';

interface DomesticWasteDashboardSectionProps {
  theme: ThemeMode;
  domesticWaste: DomesticWasteEntry[];
  onNavigate: (view: WorkspaceView) => void;
}

function formatSignedId(num: number): string {
  const absFormatted = formatKgId(Math.abs(num), false);
  if (num > 0) return `+${absFormatted}`;
  if (num < 0) return `-${absFormatted}`;
  return '0';
}

function formatPctId(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  return String(rounded).replace('.', ',');
}

export function DomesticWasteDashboardSection({
  theme,
  domesticWaste,
  onNavigate,
}: DomesticWasteDashboardSectionProps) {
  const [chartMode, setChartMode] = useState<'composition' | 'total'>('composition');
  const [pinnedPoint, setPinnedPoint] = useState<DomesticWasteMonthlyPoint | null>(null);

  useEffect(() => {
    if (!pinnedPoint) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('[data-dashboard-tooltip-zone="true"]')) return;
      setPinnedPoint(null);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinnedPoint(null);
    };
    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [pinnedPoint]);

  const isDark = theme === 'dark';
  const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
  const chartTickColor = isDark ? '#94A3B8' : '#475569';
  const totalLineStroke = isDark ? '#F8FAFC' : '#0F172A';

  const monthlyTrend = computeDomesticWasteMonthlyTrend(domesticWaste);
  const comparison = computeDomesticWasteMonthComparison(domesticWaste);

  const cur = comparison.currentMonth;
  const prev = comparison.previousMonth;
  const maxCompareKg = Math.max(cur?.totalKg ?? 0, prev?.totalKg ?? 0, 1);
  const curBarPct = cur ? Math.min(100, Math.round((cur.totalKg / maxCompareKg) * 100)) : 0;
  const prevBarPct = prev ? Math.min(100, Math.round((prev.totalKg / maxCompareKg) * 100)) : 0;

  const statusTone =
    comparison.efficiencyStatus === 'menurun'
      ? {
          badgeClass:
            'bg-[#00A651]/12 text-[#007A3D] dark:bg-emerald-500/15 dark:text-emerald-300 border border-[#00A651]/25',
          textClass: 'text-[#00A651] dark:text-emerald-400',
          label: 'Volume Menurun · Lebih Efisien',
          Icon: TrendingDown,
        }
      : comparison.efficiencyStatus === 'meningkat'
        ? {
            badgeClass:
              'bg-[#EFF6FC] text-[#003B73] dark:bg-sky-500/15 dark:text-sky-300 border border-[#B8D4EE] dark:border-sky-700/60',
            textClass: 'text-[#0054A6] dark:text-sky-400',
            label: 'Volume Meningkat · Perlu Evaluasi',
            Icon: TrendingUp,
          }
        : {
            badgeClass:
              'bg-[#0054A6]/10 text-[#0054A6] dark:bg-sky-500/15 dark:text-sky-300 border border-[#0054A6]/25',
            textClass: 'text-[#0054A6] dark:text-sky-400',
            label: comparison.efficiencyStatus === 'stabil' ? 'Volume Stabil' : 'Periode Awal Tercatat',
            Icon: Minus,
          };

  const StatusIcon = statusTone.Icon;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Summary Comparison Card: Bulan Ini vs Bulan Lalu */}
      <div className="lg:col-span-4 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#00A651] dark:text-emerald-400">
                Efisiensi Limbah TPS MHKN
              </p>
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white mt-0.5">
                Sampah Domestik: Bulan Ini vs Lalu
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ kind: 'module', moduleId: 'ling_sampah_domestik' })}
              className="text-xs font-medium text-[#0054A6] dark:text-sky-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Buku Catatan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Primary Current Month Figure & MoM Delta */}
          <div className="mt-4 flex items-baseline justify-between gap-3 flex-wrap">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Total Bulan Ini ({cur ? cur.periodLabel : 'Belum ada data'})
              </p>
              <p className="font-mono text-3xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                {formatKgId(cur?.totalKg ?? 0, false)}{' '}
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">kg</span>
              </p>
            </div>

            {comparison.deltaPct !== null && (
              <div
                className={`px-2.5 py-1 rounded-md text-xs font-semibold font-mono tabular-nums inline-flex items-center gap-1 ${statusTone.badgeClass}`}
              >
                <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {comparison.deltaPct > 0 ? '+' : ''}
                  {formatPctId(comparison.deltaPct)}%
                </span>
              </div>
            )}
          </div>

          <p className={`text-xs font-medium mt-2 ${statusTone.textClass}`}>
            {prev
              ? `${statusTone.label} (${formatSignedId(comparison.deltaKg)} kg dibanding ${prev.shortLabel})`
              : 'Menunggu periode pembanding bulan sebelumnya'}
          </p>

          {/* Direct Bar Comparison: Bulan Ini vs Bulan Lalu */}
          <div className="mt-5 space-y-3.5">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Bulan Ini · {cur?.shortLabel ?? '—'}
                </span>
                <span className="font-mono font-semibold text-[#0054A6] dark:text-sky-400 tabular-nums">
                  {formatKgId(cur?.totalKg ?? 0, false)} kg
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-md overflow-hidden">
                <div
                  className="h-full bg-[#00A651] dark:bg-emerald-500 rounded-md transition-all"
                  style={{ width: `${curBarPct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {cur?.entryCount ?? 0} catatan · Daur ulang {formatKgId(cur?.daurUlangKg ?? 0, false)} kg (
                {formatPctId(cur?.recyclingRatePct ?? 0)}%)
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  Bulan Lalu · {prev?.shortLabel ?? '—'}
                </span>
                <span className="font-mono font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                  {formatKgId(prev?.totalKg ?? 0, false)} kg
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-md overflow-hidden">
                <div
                  className="h-full bg-[#0054A6]/75 dark:bg-sky-500/75 rounded-md transition-all"
                  style={{ width: `${prevBarPct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {prev
                  ? `${prev.entryCount} catatan · Daur ulang ${formatKgId(prev.daurUlangKg, false)} kg (${formatPctId(prev.recyclingRatePct)}%)`
                  : 'Belum ada catatan bulan sebelumnya'}
              </p>
            </div>
          </div>
        </div>

        {/* Footer Efficiency Metadata */}
        <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <Recycle className="w-4 h-4 text-[#00A651] dark:text-emerald-400 shrink-0" />
            <span>Rata-rata Bulanan</span>
          </span>
          <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
            {formatKgId(comparison.averageMonthlyKg, false)} kg/bln
          </span>
        </div>
      </div>

      {/* Recharts Monthly Domestic Waste Volume Trend Visualization */}
      <div className="lg:col-span-8 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="min-w-0 flex-1">
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Tren Volume Sampah Domestik Bulanan MHKN (Kg)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Akumulasi Log Book Harian TPS per bulan — Daur Ulang (D–G), Residu (H), Mudah Terurai (I) &amp; Total
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Mode grafik sampah domestik"
            className="inline-flex flex-wrap max-w-full items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={chartMode === 'composition'}
              onClick={() => setChartMode('composition')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                chartMode === 'composition'
                  ? 'bg-white dark:bg-[#0054A6] text-[#0054A6] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Komposisi
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chartMode === 'total'}
              onClick={() => setChartMode('total')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                chartMode === 'total'
                  ? 'bg-white dark:bg-[#0054A6] text-[#0054A6] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Garis Tren
            </button>
          </div>
        </div>

        <div data-dashboard-tooltip-zone="true" className="relative h-[250px] w-full flex-1">
          {pinnedPoint && (
            <FloatingGlassBreakdownTooltip
              title={`${pinnedPoint.periodLabel} (${pinnedPoint.entryCount} entri)`}
              subtitle={`Rasio Daur Ulang ${formatPctId(pinnedPoint.recyclingRatePct)}%`}
              placement="top-right"
              rows={[
                {
                  label: 'Daur Ulang (D–G)',
                  value: `${formatKgId(pinnedPoint.daurUlangKg, false)} kg`,
                  pct: `${formatPctId(pinnedPoint.recyclingRatePct)}%`,
                  accentColor: '#00A651',
                },
                {
                  label: 'Residu (H)',
                  value: `${formatKgId(pinnedPoint.residuKg, false)} kg`,
                  accentColor: '#0054A6',
                },
                {
                  label: 'Mudah Terurai (I)',
                  value: `${formatKgId(pinnedPoint.mudahTeruraiKg, false)} kg`,
                  accentColor: '#0284C7',
                },
                {
                  label: 'Total Masuk TPS',
                  value: `${formatKgId(pinnedPoint.totalKg, false)} kg`,
                  accentColor: '#0F172A',
                },
              ]}
              footerNote="Ketuk luar untuk menutup"
              onClose={() => setPinnedPoint(null)}
            />
          )}
          {monthlyTrend.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada data Sampah Domestik.
            </div>
          ) : chartMode === 'composition' ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={monthlyTrend}
                margin={{ top: 10, right: 16, left: -8, bottom: 2 }}
                onClick={(state) => {
                  const lbl = state?.activeLabel;
                  if (!lbl) return;
                  const pt = monthlyTrend.find((m) => m.shortLabel === String(lbl));
                  if (!pt) return;
                  setPinnedPoint((prev) => (prev?.shortLabel === pt.shortLabel ? null : pt));
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 12, fill: chartTickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: chartTickColor }}
                  axisLine={false}
                  tickLine={false}
                  unit=" kg"
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const point = payload[0]?.payload as DomesticWasteMonthlyPoint | undefined;
                    if (!point) return null;
                    return (
                      <div className="mhkn-glass-tooltip rounded-xl px-3.5 py-2.5 text-xs space-y-1.5">
                        <p className="font-display font-bold text-slate-900 dark:text-white">
                          {point.periodLabel} ({point.entryCount} entri)
                        </p>
                        <div className="space-y-1 font-mono tabular-nums">
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#00A651] dark:text-emerald-400">Daur Ulang (D–G)</span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {formatKgId(point.daurUlangKg, false)} kg
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#0054A6] dark:text-sky-400">Residu (H)</span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {formatKgId(point.residuKg, false)} kg
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#0054A6] dark:text-sky-400">Mudah Terurai (I)</span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {formatKgId(point.mudahTeruraiKg, false)} kg
                            </span>
                          </div>
                          <div className="pt-1 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
                            <span className="font-sans font-semibold text-slate-700 dark:text-slate-200">
                              Total Masuk TPS
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {formatKgId(point.totalKg, false)} kg
                            </span>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Rasio Daur Ulang: {formatPctId(point.recyclingRatePct)}%
                        </p>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="daurUlangKg"
                  name="Daur Ulang (Kg)"
                  stackId="waste"
                  fill="#00A651"
                  maxBarSize={44}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="residuKg"
                  name="Residu (Kg)"
                  stackId="waste"
                  fill="#0054A6"
                  maxBarSize={44}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="mudahTeruraiKg"
                  name="Mudah Terurai (Kg)"
                  stackId="waste"
                  fill="#0284C7"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={44}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="totalKg"
                  name="Total Bulanan (Kg)"
                  stroke={totalLineStroke}
                  strokeWidth={2}
                  dot={{ r: 4, fill: totalLineStroke }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthlyTrend}
                margin={{ top: 10, right: 16, left: -8, bottom: 2 }}
                onClick={(state) => {
                  const lbl = state?.activeLabel;
                  if (!lbl) return;
                  const pt = monthlyTrend.find((m) => m.shortLabel === String(lbl));
                  if (!pt) return;
                  setPinnedPoint((prev) => (prev?.shortLabel === pt.shortLabel ? null : pt));
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 12, fill: chartTickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: chartTickColor }}
                  axisLine={false}
                  tickLine={false}
                  unit=" kg"
                />
                <Tooltip content={<GlassChartTooltip unit="kg" />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  type="monotone"
                  dataKey="totalKg"
                  name="Total Sampah Masuk (Kg)"
                  stroke="#0054A6"
                  fill="#0054A6"
                  fillOpacity={0.16}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0054A6' }}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="daurUlangKg"
                  name="Sampah Daur Ulang (Kg)"
                  stroke="#00A651"
                  fill="#00A651"
                  fillOpacity={0.2}
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: '#00A651' }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
