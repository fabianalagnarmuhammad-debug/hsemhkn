/**
 * Lightweight Shimmer Skeleton Loading components matching the exact geometry
 * of KPI cards, chart widgets, and operational data table rows during initial load
 * or data refresh, then cross-fading smoothly into real content.
 */

export function DashboardShimmerSkeleton() {
  return (
    <div
      className="space-y-5 pb-16"
      role="status"
      aria-live="polite"
      aria-label="Memuat data Portal HSE..."
    >
      {/* Hero / Page Header Banner Skeleton */}
      <div className="bg-white/90 dark:bg-[#111C2E]/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2.5 flex-1 max-w-xl">
            <div className="mhkn-skeleton h-3.5 w-36 rounded-md" />
            <div className="mhkn-skeleton h-7 w-72 max-w-full rounded-lg" />
            <div className="mhkn-skeleton h-3.5 w-96 max-w-full rounded-md" />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="mhkn-skeleton h-10 w-32 rounded-xl" />
            <div className="mhkn-skeleton h-10 w-36 rounded-xl" />
          </div>
        </div>
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2">
          {[88, 76, 94, 84].map((w, idx) => (
            <div key={idx} className="mhkn-skeleton h-8 rounded-lg" style={{ width: `${w}px` }} />
          ))}
        </div>
      </div>

      {/* 4-Column KPI Cards Shimmer Matching Exact Card Dimensions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-white/90 dark:bg-[#111C2E]/90 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="mhkn-skeleton h-3.5 w-28 rounded" />
              <div className="mhkn-skeleton h-8 w-8 rounded-lg" />
            </div>
            <div className="mhkn-skeleton h-8 w-24 rounded-md" />
            <div className="mhkn-skeleton h-2 w-full rounded-full" />
            <div className="mhkn-skeleton h-3 w-40 rounded" />
          </div>
        ))}
      </div>

      {/* Two-Column Chart Widget Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white/90 dark:bg-[#111C2E]/90 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5">
              <div className="mhkn-skeleton h-4.5 w-52 rounded" />
              <div className="mhkn-skeleton h-3 w-64 max-w-full rounded" />
            </div>
            <div className="mhkn-skeleton h-4 w-16 rounded" />
          </div>
          <div className="h-[220px] flex items-end justify-between gap-3 pt-6 px-2">
            {[68, 86, 54, 92, 74, 82].map((pct, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                <div className="mhkn-skeleton w-full max-w-[44px] rounded-t-lg" style={{ height: `${pct}%` }} />
                <div className="mhkn-skeleton h-2.5 w-10 rounded" />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white/90 dark:bg-[#111C2E]/90 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="mhkn-skeleton h-4.5 w-44 rounded" />
            <div className="mhkn-skeleton h-3 w-52 rounded" />
          </div>
          <div className="flex items-center gap-5 py-2">
            <div className="mhkn-skeleton w-32 h-32 rounded-full shrink-0" />
            <div className="flex-1 space-y-2.5">
              <div className="mhkn-skeleton h-3.5 w-full rounded" />
              <div className="mhkn-skeleton h-3.5 w-5/6 rounded" />
              <div className="mhkn-skeleton h-3.5 w-4/6 rounded" />
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="mhkn-skeleton h-9 w-full rounded-lg" />
            <div className="mhkn-skeleton h-9 w-full rounded-lg" />
          </div>
        </div>
      </div>

      {/* Data Table Rows Shimmer Skeleton */}
      <TableShimmerSkeleton rows={5} />
    </div>
  );
}

export function TableShimmerSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="bg-white/90 dark:bg-[#111C2E]/90 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-3">
      {/* Toolbar shimmer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="mhkn-skeleton h-9 w-full sm:w-72 rounded-lg" />
        <div className="flex items-center gap-2">
          <div className="mhkn-skeleton h-9 w-28 rounded-lg" />
          <div className="mhkn-skeleton h-9 w-24 rounded-lg" />
        </div>
      </div>
      {/* Header row */}
      <div className="grid grid-cols-12 gap-3 px-2 py-2 rounded-lg bg-slate-50/80 dark:bg-slate-900/60">
        <div className="col-span-2 mhkn-skeleton h-3 rounded" />
        <div className="col-span-4 mhkn-skeleton h-3 rounded" />
        <div className="col-span-2 mhkn-skeleton h-3 rounded" />
        <div className="col-span-2 mhkn-skeleton h-3 rounded" />
        <div className="col-span-2 mhkn-skeleton h-3 rounded" />
      </div>
      {/* Data rows */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-3 items-center px-2 py-3.5">
            <div className="col-span-2 space-y-1.5">
              <div className="mhkn-skeleton h-3.5 w-20 rounded" />
              <div className="mhkn-skeleton h-2.5 w-16 rounded" />
            </div>
            <div className="col-span-4 space-y-1.5">
              <div className="mhkn-skeleton h-3.5 w-5/6 rounded" />
              <div className="mhkn-skeleton h-2.5 w-2/3 rounded" />
            </div>
            <div className="col-span-2">
              <div className="mhkn-skeleton h-3.5 w-24 rounded" />
            </div>
            <div className="col-span-2">
              <div className="mhkn-skeleton h-6 w-24 rounded-full" />
            </div>
            <div className="col-span-2 flex justify-end">
              <div className="mhkn-skeleton h-7 w-16 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
