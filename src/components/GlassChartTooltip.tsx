import { ArrowUpRight, X } from 'lucide-react';

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
  fill?: string;
  dataKey?: string;
  payload?: Record<string, unknown>;
}

interface GlassChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string | number;
  /** Optional total denominator to display share percentage next to exact counts */
  total?: number;
  /** Optional unit suffix (e.g. '%', 'kasus', 'm³', 'kg') */
  unit?: string;
  /** When true, value itself is already a percentage (0–100) */
  isPercentage?: boolean;
  /** Optional secondary percentage key inside entry.payload (e.g. 'pctLabel') */
  pctField?: string;
  /** Optional custom value label override */
  valueLabel?: string;
}

export interface BreakdownMetricRow {
  label: string;
  value: string;
  pct?: string;
  accentColor?: string;
}

export interface FloatingGlassBreakdownTooltipProps {
  title: string;
  subtitle?: string;
  rows: BreakdownMetricRow[];
  footerNote?: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose?: () => void;
  /** Placement relative to parent container */
  placement?: 'top' | 'bottom' | 'top-right';
  /** Allow interactive buttons inside (e.g. pinned on touch or chart tap) */
  interactive?: boolean;
}

function formatNum(val: number): string {
  return Number.isInteger(val)
    ? val.toLocaleString('id-ID')
    : val.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

export function GlassChartTooltip({
  active,
  payload,
  label,
  total,
  unit = '',
  isPercentage = false,
  pctField,
  valueLabel,
}: GlassChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const heading =
    label !== undefined && label !== null && String(label).trim() !== ''
      ? String(label)
      : payload[0]?.name || 'Detail Data';

  const computedTotal =
    typeof total === 'number' && total > 0
      ? total
      : payload.reduce((acc, item) => {
          const n = typeof item.value === 'number' ? item.value : Number(item.value);
          return Number.isFinite(n) && n > 0 ? acc + n : acc;
        }, 0);

  return (
    <div className="mhkn-glass-tooltip backdrop-blur-md min-w-[172px] max-w-[265px] px-3.5 py-2.5 rounded-xl pointer-events-none">
      <p className="text-[11px] font-bold text-slate-900 dark:text-white tracking-tight pb-1.5 mb-1.5 border-b border-[#0054A6]/15 dark:border-sky-400/20 truncate">
        {heading}
      </p>
      <div className="space-y-1.5">
        {payload.map((entry, idx) => {
          const rawNum = typeof entry.value === 'number' ? entry.value : Number(entry.value);
          const hasNumeric = Number.isFinite(rawNum);
          const color =
            entry.color && !entry.color.startsWith('url(')
              ? entry.color
              : entry.fill && !entry.fill.startsWith('url(')
                ? entry.fill
                : '#0054A6';

          let pctText: string | null = null;
          if (pctField && entry.payload && typeof entry.payload[pctField] === 'string') {
            pctText = String(entry.payload[pctField]);
          } else if (hasNumeric && !isPercentage && computedTotal > 0 && (total !== undefined || payload.length > 1)) {
            const share = (rawNum / computedTotal) * 100;
            pctText = `${share.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
          }

          const displayVal = hasNumeric
            ? isPercentage
              ? `${formatNum(rawNum)}%`
              : `${formatNum(rawNum)}${unit ? ` ${unit}` : ''}`
            : String(entry.value ?? '—');

          return (
            <div key={`${entry.name ?? idx}-${idx}`} className="flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-1.5 min-w-0 text-slate-600 dark:text-slate-300">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-white/70 dark:ring-slate-900/70"
                  style={{ backgroundColor: color }}
                />
                <span className="truncate">{valueLabel || entry.name || 'Nilai'}</span>
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                {displayVal}
                {pctText && (
                  <span className="ml-1 font-mono font-medium text-[11px] text-[#0054A6] dark:text-sky-300">
                    ({pctText})
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Floating glassmorphism breakdown tooltip designed for both desktop hover
 * and mobile touch/tap inspection on Dashboard KPI cards and Chart elements.
 */
export function FloatingGlassBreakdownTooltip({
  title,
  subtitle,
  rows,
  footerNote,
  actionLabel,
  onAction,
  onClose,
  placement = 'bottom',
  interactive = true,
}: FloatingGlassBreakdownTooltipProps) {
  const positionClass =
    placement === 'top'
      ? 'bottom-full mb-2 left-0 right-0 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[272px]'
      : placement === 'top-right'
        ? 'top-2 right-2 w-[min(272px,calc(100%-1rem))]'
        : 'top-full mt-2 left-0 right-0 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[272px]';

  return (
    <div
      role="tooltip"
      data-dashboard-tooltip-zone="true"
      onClick={(e) => e.stopPropagation()}
      className={`mhkn-glass-tooltip backdrop-blur-md absolute z-40 rounded-xl px-3.5 py-2.5 text-left ${positionClass} ${
        interactive ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <div className="flex items-start justify-between gap-2 pb-1.5 mb-1.5 border-b border-[#0054A6]/15 dark:border-sky-400/20">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-900 dark:text-white leading-snug truncate">
            {title}
          </p>
          {subtitle && (
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Tutup rincian tooltip"
            className="p-0.5 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        {rows.map((row, idx) => (
          <div key={`${row.label}-${idx}`} className="flex items-center justify-between gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 min-w-0 text-slate-600 dark:text-slate-300">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: row.accentColor || '#0054A6' }}
              />
              <span className="truncate">{row.label}</span>
            </span>
            <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
              {row.value}
              {row.pct && (
                <span className="ml-1 font-mono font-medium text-[10px] text-[#0054A6] dark:text-sky-300">
                  ({row.pct})
                </span>
              )}
            </span>
          </div>
        ))}
      </div>

      {(footerNote || (actionLabel && onAction)) && (
        <div className="mt-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2">
          {footerNote ? (
            <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {footerNote}
            </span>
          ) : (
            <span />
          )}
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAction();
              }}
              className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-300 hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{actionLabel}</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
