/**
 * Dropdown tahun bersama untuk halaman periodik hsemhkn.
 * Rentang tahun berasal dari buildYearOptions (src/utils/yearOptions.ts):
 * tahun data tertua (atau 2026) s.d. tahun berjalan + 10.
 */
interface YearSelectProps {
  id: string;
  /** 'SEMUA' untuk semua tahun, atau tahun sebagai string/angka. */
  value: string;
  onChange: (value: string) => void;
  years: number[];
  includeAll?: boolean;
  allLabel?: string;
  label?: string;
  /** Jumlah data per tahun untuk keterangan pada opsi (opsional). */
  counts?: Record<number, number>;
  countSuffix?: string;
  totalCount?: number;
  className?: string;
  selectClassName?: string;
}

export function YearSelect({
  id,
  value,
  onChange,
  years,
  includeAll = true,
  allLabel = 'Semua Tahun',
  label = 'Tahun:',
  counts,
  countSuffix = 'data',
  totalCount,
  className,
  selectClassName,
}: YearSelectProps) {
  return (
    <div className={`flex items-center gap-2 shrink-0 ${className ?? ''}`}>
      <label
        htmlFor={id}
        className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Pilih tahun data"
        className={
          selectClassName ??
          'h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer'
        }
      >
        {includeAll && (
          <option value="SEMUA">
            {allLabel}
            {totalCount !== undefined ? ` (${totalCount} ${countSuffix})` : ''}
          </option>
        )}
        {years.map((yr) => (
          <option key={yr} value={String(yr)}>
            Tahun {yr}
            {counts ? ` (${counts[yr] ?? 0} ${countSuffix})` : ''}
          </option>
        ))}
      </select>
    </div>
  );
}
