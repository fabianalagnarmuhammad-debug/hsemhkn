import { useState, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Save, Users } from 'lucide-react';
import type { CoverageYearRow } from '../utils/employeeCoverage';

interface EmployeeCoveragePanelProps {
  title: string;
  /** Kontrol tambahan di sebelah judul, mis. dropdown jenis pelatihan. */
  headerExtra?: ReactNode;
  sudahLabel: string;
  belumLabel: string;
  rows: CoverageYearRow[];
  totalKaryawan: number;
  /** Hanya peran yang boleh mengubah pengaturan jumlah karyawan. */
  canEditTotal: boolean;
  onSaveTotal: (total: number) => Promise<void>;
  isDark: boolean;
  /** 'donut': lingkaran ringkas satu tahun terpilih, persen di tengah. */
  variant?: 'bar' | 'donut';
}

/**
 * Diagram per tahun sudah vs belum + pengaturan jumlah
 * keseluruhan karyawan. Pengaturan yang sama dipakai Monitoring
 * MCU dan Pelatihan Penanggulangan Kebakaran.
 */
export function EmployeeCoveragePanel({
  title,
  headerExtra,
  sudahLabel,
  belumLabel,
  rows,
  totalKaryawan,
  canEditTotal,
  onSaveTotal,
  isDark,
  variant = 'bar',
}: EmployeeCoveragePanelProps) {
  const [totalInput, setTotalInput] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const shownTotal = totalInput ?? (totalKaryawan > 0 ? String(totalKaryawan) : '');

  const handleSave = async () => {
    const total = Math.round(Number(shownTotal) || 0);
    if (total <= 0) {
      setError('Jumlah keseluruhan karyawan wajib lebih dari 0.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSaveTotal(total);
      setTotalInput(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jumlah karyawan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      className={`rounded-2xl border p-4 space-y-3 ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80 shadow-xs'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold">{title}</h3>
          {headerExtra}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Jumlah keseluruhan karyawan
            <input
              type="number"
              min={1}
              inputMode="numeric"
              aria-label="Jumlah keseluruhan karyawan"
              value={shownTotal}
              disabled={!canEditTotal}
              onChange={(e) => setTotalInput(e.target.value)}
              placeholder="Belum diatur"
              className="mt-1 block w-36 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 text-sm disabled:opacity-60"
            />
          </label>
          {canEditTotal && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="min-h-[40px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan…' : 'Simpan Jumlah Karyawan'}
            </button>
          )}
        </div>
      </div>
      {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
      {totalKaryawan <= 0 && (
        <p className="text-xs text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          Jumlah keseluruhan karyawan belum diatur, jadi kolom belum belum dapat dihitung
          dari total sebenarnya.
        </p>
      )}
      {variant === 'donut' ? (
        (() => {
          const row = rows[0] ?? { tahun: '', sudah: 0, belum: 0, total: 0, persenSudah: 0 };
          const persen =
            row.total > 0 ? Math.round((row.sudah / row.total) * 1000) / 10 : 0;
          const pieData =
            row.sudah + row.belum > 0
              ? [
                  { name: sudahLabel, value: row.sudah, fill: '#00A651' },
                  { name: belumLabel, value: row.belum, fill: '#F59E0B' },
                ].filter((d) => d.value > 0)
              : [{ name: belumLabel, value: 1, fill: '#CBD5E1' }];
          return (
            <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
              <div className="relative h-[180px] w-[180px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip />
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={82}
                      paddingAngle={pieData.length > 1 ? 2 : 0}
                      strokeWidth={0}
                      isAnimationActive={false}
                    >
                      {pieData.map((d) => (
                        <Cell key={d.name} fill={d.fill} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-extrabold tabular-nums">
                    {persen.toLocaleString('id-ID')}%
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Capaian {row.tahun}
                  </span>
                </div>
              </div>
              <dl className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-[#00A651]" />
                  <dt className="text-slate-600 dark:text-slate-300">{sudahLabel}</dt>
                  <dd className="ml-auto pl-6 font-bold tabular-nums">{row.sudah}</dd>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-[#F59E0B]" />
                  <dt className="text-slate-600 dark:text-slate-300">{belumLabel}</dt>
                  <dd className="ml-auto pl-6 font-bold tabular-nums">{row.belum}</dd>
                </div>
                <div className="flex items-center gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                  <span className="h-3 w-3 rounded-sm bg-slate-300 dark:bg-slate-600" />
                  <dt className="text-slate-600 dark:text-slate-300">Total Karyawan</dt>
                  <dd className="ml-auto pl-6 font-bold tabular-nums">{row.total}</dd>
                </div>
              </dl>
            </div>
          );
        })()
      ) : (
        <>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="tahun" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="sudah" name={sudahLabel} stackId="cakupan" fill="#00A651" maxBarSize={44} isAnimationActive={false} />
              <Bar dataKey="belum" name={belumLabel} stackId="cakupan" fill="#F59E0B" maxBarSize={44} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 dark:text-slate-400">
                <th className="py-1 pr-3">Tahun</th>
                <th className="py-1 pr-3">{sudahLabel}</th>
                <th className="py-1 pr-3">{belumLabel}</th>
                <th className="py-1 pr-3">Total Karyawan</th>
                <th className="py-1">Capaian</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.tahun} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-1.5 pr-3 font-bold">{row.tahun}</td>
                  <td className="py-1.5 pr-3 tabular-nums">{row.sudah}</td>
                  <td className="py-1.5 pr-3 tabular-nums">{row.belum}</td>
                  <td className="py-1.5 pr-3 tabular-nums">{row.total}</td>
                  <td className="py-1.5 tabular-nums">{row.persenSudah}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </section>
  );
}
