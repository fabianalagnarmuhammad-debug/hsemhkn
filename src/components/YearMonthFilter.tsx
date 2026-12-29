/**
 * Dropdown Tahun + Bulan bersama untuk daftar data HSE dan Lingkungan,
 * mengikuti pola dropdown Tahun/Bulan pada Hasil Inspeksi Tenant:
 * pilihan "Semua Tahun"/"Semua Bulan" tersedia dan jumlah data yang
 * tampil ditunjukkan. Saringan hanya menyaring tampilan daftar.
 */
import { useMemo, useRef, useState } from 'react';
import { YearSelect } from './YearSelect';
import { buildYearOptions, countByYear, extractYear } from '../utils/yearOptions';
import { MONTH_OPTIONS, filterByYearMonth } from '../utils/yearMonthFilter';

export interface YearMonthFilterState<T> {
  year: string;
  setYear: (value: string) => void;
  month: string;
  setMonth: (value: string) => void;
  years: number[];
  yearCounts: Record<number, number>;
  filtered: T[];
  totalCount: number;
  shownCount: number;
}

/**
 * Keadaan saringan tahun+bulan untuk satu daftar.
 * `getDate` mengambil nilai tanggal/periode dari satu data
 * (mis. (r) => r.date, (r) => r.tanggal, (u) => `${u.year}-01-01`).
 */
export function useYearMonthFilter<T>(
  items: T[],
  getDate: (item: T) => string | number | null | undefined
): YearMonthFilterState<T> {
  const [year, setYear] = useState<string>('SEMUA');
  const [month, setMonth] = useState<string>('SEMUA');
  const getDateRef = useRef(getDate);
  getDateRef.current = getDate;

  const years = useMemo(
    () => buildYearOptions(items.map((item) => extractYear(getDateRef.current(item)))),
    [items]
  );
  const yearCounts = useMemo(
    () => countByYear(items, (item) => extractYear(getDateRef.current(item))),
    [items]
  );
  const filtered = useMemo(
    () => filterByYearMonth(items, year, month, (item) => getDateRef.current(item)),
    [items, year, month]
  );

  return {
    year,
    setYear,
    month,
    setMonth,
    years,
    yearCounts,
    filtered,
    totalCount: items.length,
    shownCount: filtered.length,
  };
}

interface MonthSelectProps {
  id: string;
  /** 'SEMUA' untuk semua bulan, atau '01'..'12'. */
  value: string;
  onChange: (value: string) => void;
  label?: string;
  className?: string;
  selectClassName?: string;
}

export function MonthSelect({
  id,
  value,
  onChange,
  label = 'Bulan:',
  className,
  selectClassName,
}: MonthSelectProps) {
  return (
    <div className={`flex items-center gap-2 shrink-0 ${className ?? ''}`}>
      <label
        htmlFor={id}
        className="text-xs font-semibold opacity-90 whitespace-nowrap"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Pilih bulan data"
        className={
          selectClassName ??
          'h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer'
        }
      >
        <option value="SEMUA">Semua Bulan</option>
        {MONTH_OPTIONS.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface YearMonthFilterProps {
  idPrefix: string;
  year: string;
  month: string;
  onYearChange: (value: string) => void;
  onMonthChange: (value: string) => void;
  years: number[];
  yearCounts?: Record<number, number>;
  totalCount?: number;
  shownCount?: number;
  /** Kata benda untuk hitungan, mis. 'data', 'hasil', 'catatan'. */
  countNoun?: string;
  className?: string;
}

export function YearMonthFilter({
  idPrefix,
  year,
  month,
  onYearChange,
  onMonthChange,
  years,
  yearCounts,
  totalCount,
  shownCount,
  countNoun = 'data',
  className,
}: YearMonthFilterProps) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className ?? ''}`}>
      <YearSelect
        id={`${idPrefix}-year-filter`}
        value={year}
        onChange={onYearChange}
        years={years}
        counts={yearCounts}
        countSuffix={countNoun}
        totalCount={totalCount}
      />
      <MonthSelect
        id={`${idPrefix}-month-filter`}
        value={month}
        onChange={onMonthChange}
      />
      {shownCount !== undefined && totalCount !== undefined && (
        <span className="text-xs font-semibold opacity-80 whitespace-nowrap">
          Menampilkan {shownCount} dari {totalCount} {countNoun}
        </span>
      )}
    </div>
  );
}
