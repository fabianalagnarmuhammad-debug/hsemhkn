import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Package,
  Pencil,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { APAR_MEDIA_TYPES } from '../data/aparSeed';
import { APAR_SPARE_CONDITIONS } from '../data/aparSpareSeed';
import type {
  AparMediaType,
  AparSpareCondition,
  AparSpareEntry,
  SessionUser,
} from '../types/hse';
import {
  buildAparSpareInventoryReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

interface AparSpareSectionProps {
  user: SessionUser;
  entries: AparSpareEntry[];
  onCreateEntry: (payload: Partial<AparSpareEntry>) => Promise<void>;
  onUpdateEntry: (id: string, payload: Partial<AparSpareEntry>) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

interface SpareFormState {
  posisi: string;
  jenis: AparMediaType;
  kapasitasKg: string;
  expDate: string;
  jumlah: string;
  keterangan: AparSpareCondition;
}

function createEmptySpareForm(): SpareFormState {
  return {
    posisi: 'GWT BASEMEN',
    jenis: 'POWDER',
    kapasitasKg: '3',
    expDate: '27-Feb-28',
    jumlah: '1',
    keterangan: 'ISI',
  };
}

const SPARE_EXP_MONTHS: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  mei: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  agu: '08',
  sep: '09',
  oct: '10',
  okt: '10',
  nov: '11',
  dec: '12',
  des: '12',
};

/**
 * Nilai tanggal untuk saringan Tahun+Bulan APAR cadangan: tanggal
 * kedaluwarsa (expDate). Format stok memakai "27-Feb-28" (tahun 2 digit),
 * dinormalkan menjadi ISO agar terbaca util saringan bersama.
 */
function spareExpDateValue(expDate: string): string {
  const match = expDate.trim().match(/^(\d{1,2})-([A-Za-z]{3,})-(\d{2,4})$/);
  if (match) {
    const month = SPARE_EXP_MONTHS[match[2].slice(0, 3).toLowerCase()];
    if (month) {
      const yearNum = Number(match[3]);
      const year = match[3].length === 2 ? 2000 + yearNum : yearNum;
      return `${year}-${month}-${match[1].padStart(2, '0')}`;
    }
  }
  return expDate;
}

function getMediaBadgeClass(jenis: AparMediaType): string {
  if (jenis === 'CO2') {
    return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80';
  }
  if (jenis === 'WATER SPRAY') {
    return 'bg-[#EFF6FC] text-[#003B73] border-[#B8D4EE] dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80';
  }
  return 'bg-sky-50 text-[#0054A6] border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80';
}

export function AparSpareSection({
  user,
  entries,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
  onOpenPrintReport,
}: AparSpareSectionProps) {
  const [conditionFilter, setConditionFilter] = useState<'ALL' | AparSpareCondition>('ALL');
  const [mediaFilter, setMediaFilter] = useState<'ALL' | AparMediaType>('ALL');
  const [modalMode, setModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingEntry, setEditingEntry] = useState<AparSpareEntry | null>(null);
  const [formState, setFormState] = useState<SpareFormState>(createEmptySpareForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteEntryName, setDeleteEntryName] = useState('');
  const [deleting, setDeleting] = useState(false);

  const canManage = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const stats = useMemo(() => {
    const totalUnits = entries.reduce((sum, e) => sum + e.jumlah, 0);
    const isiUnits = entries
      .filter((e) => e.keterangan === 'ISI')
      .reduce((sum, e) => sum + e.jumlah, 0);
    const rusakUnits = entries
      .filter((e) => e.keterangan === 'RUSAK')
      .reduce((sum, e) => sum + e.jumlah, 0);
    const powderUnits = entries
      .filter((e) => e.jenis === 'POWDER')
      .reduce((sum, e) => sum + e.jumlah, 0);
    const co2Units = entries
      .filter((e) => e.jenis === 'CO2')
      .reduce((sum, e) => sum + e.jumlah, 0);
    const waterUnits = entries
      .filter((e) => e.jenis === 'WATER SPRAY')
      .reduce((sum, e) => sum + e.jumlah, 0);
    return { totalUnits, isiUnits, rusakUnits, powderUnits, co2Units, waterUnits };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    return [...entries]
      .sort((a, b) => a.no - b.no)
      .filter((e) => {
        if (conditionFilter !== 'ALL' && e.keterangan !== conditionFilter) return false;
        if (mediaFilter !== 'ALL' && e.jenis !== mediaFilter) return false;
        return true;
      });
  }, [entries, conditionFilter, mediaFilter]);

  // Saringan Tahun+Bulan tampilan berdasarkan tanggal kedaluwarsa (expDate);
  // ekspor tetap memakai filteredEntries (saringan keterangan/media saja).
  const ym = useYearMonthFilter(filteredEntries, (e) => spareExpDateValue(e.expDate));
  const visibleEntries = ym.filtered;

  const filteredTotal = useMemo(
    () => visibleEntries.reduce((sum, e) => sum + e.jumlah, 0),
    [visibleEntries]
  );

  const openCreateModal = () => {
    setEditingEntry(null);
    setFormState(createEmptySpareForm());
    setFormError(null);
    setModalMode('create');
  };

  const openEditModal = (entry: AparSpareEntry) => {
    setEditingEntry(entry);
    setFormState({
      posisi: entry.posisi,
      jenis: entry.jenis,
      kapasitasKg: String(entry.kapasitasKg),
      expDate: entry.expDate,
      jumlah: String(entry.jumlah),
      keterangan: entry.keterangan,
    });
    setFormError(null);
    setModalMode('edit');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const posisi = formState.posisi.trim().toUpperCase();
    const kap = Number(formState.kapasitasKg.replace(',', '.'));
    const jumlah = Math.round(Number(formState.jumlah));
    if (!posisi) {
      setFormError('Lokasi / Posisi penyimpanan wajib diisi.');
      return;
    }
    if (!Number.isFinite(kap) || kap <= 0) {
      setFormError('Kapasitas (kg) harus berupa angka lebih dari 0.');
      return;
    }
    if (!Number.isFinite(jumlah) || jumlah < 1) {
      setFormError('Jumlah unit minimal 1.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload: Partial<AparSpareEntry> = {
        posisi,
        jenis: formState.jenis,
        kapasitasKg: kap,
        expDate: formState.expDate.trim() || '27-Feb-28',
        jumlah,
        keterangan: formState.keterangan,
      };
      if (modalMode === 'edit' && editingEntry) {
        await onUpdateEntry(editingEntry.id, payload);
      } else {
        await onCreateEntry(payload);
      }
      setModalMode('closed');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data APAR cadangan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeleting(true);
    try {
      await onDeleteEntry(id);
      setConfirmDeleteId(null);
    } catch {
      setConfirmDeleteId(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Summary Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white flex items-center gap-2">
          <Package className="w-4 h-4 text-[#0054A6] dark:text-sky-400 shrink-0" />
          <span>Data Inventaris APAR Cadangan (Gracia) — Mayapada Hospital Kuningan</span>
        </h3>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              onOpenPrintReport(buildAparSpareInventoryReport(filteredEntries, user.name))
            }
            className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0054A6] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
            <span>Pratinjau &amp; Export</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#004489] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Stok Cadangan</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Column KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total APAR Cadangan</p>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">
            {stats.totalUnits}
            <span className="font-sans text-xs font-normal text-slate-500 ml-1.5">tabung</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Lokasi: GWT BASEMEN</p>
        </div>

        <div className="bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/70 rounded-xl p-3.5">
          <p className="text-xs text-emerald-800 dark:text-emerald-300 font-medium">Kondisi ISI (Siap Pakai)</p>
          <p className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums mt-1">
            {stats.isiUnits}
            <span className="font-sans text-xs font-normal text-emerald-700/80 dark:text-emerald-300/80 ml-1.5">
              tabung
            </span>
          </p>
          <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
            {stats.totalUnits > 0 ? Math.round((stats.isiUnits / stats.totalUnits) * 100) : 0}% siap distribusi
          </p>
        </div>

        <div className="bg-red-50/60 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/70 rounded-xl p-3.5">
          <p className="text-xs text-red-800 dark:text-red-300 font-medium">Kondisi RUSAK</p>
          <p className="font-mono text-2xl font-bold text-red-700 dark:text-red-400 tabular-nums mt-1">
            {stats.rusakUnits}
            <span className="font-sans text-xs font-normal text-red-700/80 dark:text-red-300/80 ml-1.5">
              tabung
            </span>
          </p>
          <p className="text-[11px] text-red-700/80 dark:text-red-300/80 mt-0.5">
            Perlu perbaikan / afkir
          </p>
        </div>

        <div className="bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Komposisi Media</p>
          <div className="mt-1 flex items-baseline gap-3 font-mono tabular-nums">
            <span className="text-xl font-bold text-[#0054A6] dark:text-sky-400">
              {stats.powderUnits}
              <span className="font-sans text-[11px] font-medium text-slate-500 ml-1">Powder</span>
            </span>
            <span className="text-xl font-bold text-[#00A651] dark:text-emerald-400">
              {stats.co2Units}
              <span className="font-sans text-[11px] font-medium text-slate-500 ml-1">CO2</span>
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {stats.waterUnits > 0 ? `+${stats.waterUnits} Water Spray · ` : ''}Exp utama: 27-Feb-28
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">Keterangan:</span>
          {(['ALL', 'ISI', 'RUSAK'] as const).map((cond) => (
            <button
              key={cond}
              type="button"
              onClick={() => setConditionFilter(cond)}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                conditionFilter === cond
                  ? 'bg-[#0054A6] text-white border-[#0054A6]'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
              }`}
            >
              {cond === 'ALL'
                ? `Semua (${stats.totalUnits})`
                : cond === 'ISI'
                  ? `ISI (${stats.isiUnits})`
                  : `RUSAK (${stats.rusakUnits})`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">Media:</span>
          {(['ALL', 'POWDER', 'CO2', 'WATER SPRAY'] as const).map((media) => (
            <button
              key={media}
              type="button"
              onClick={() => setMediaFilter(media)}
              className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                mediaFilter === media
                  ? 'bg-slate-900 dark:bg-sky-500 text-white border-slate-900 dark:border-sky-500'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
              }`}
            >
              {media === 'ALL' ? 'Semua Media' : media}
            </button>
          ))}
        </div>

        <YearMonthFilter
          idPrefix="apar-spare"
          year={ym.year}
          month={ym.month}
          onYearChange={ym.setYear}
          onMonthChange={ym.setMonth}
          years={ym.years}
          yearCounts={ym.yearCounts}
          totalCount={ym.totalCount}
          shownCount={ym.shownCount}
          countNoun="baris"
        />
      </div>

      {/* Official Table */}
      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <th className="py-2.5 px-3 w-12 text-center">NO</th>
              <th className="py-2.5 px-3">POSISI</th>
              <th className="py-2.5 px-3">JENIS</th>
              <th className="py-2.5 px-3 text-right">KAP (KG)</th>
              <th className="py-2.5 px-3 text-center">EXP</th>
              <th className="py-2.5 px-3 text-right">JUMLAH</th>
              <th className="py-2.5 px-3 text-center">KETERANGAN</th>
              {canManage && <th className="py-2.5 px-3 text-right w-28">AKSI</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {visibleEntries.length === 0 ? (
              <tr>
                <td
                  colSpan={canManage ? 8 : 7}
                  className="py-8 text-center text-slate-500 dark:text-slate-400"
                >
                  Tidak ada data APAR cadangan yang sesuai filter.
                </td>
              </tr>
            ) : (
              visibleEntries.map((entry, idx) => (
                <tr
                  key={entry.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-2.5 px-3 text-center font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                    {entry.posisi}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${getMediaBadgeClass(entry.jenis)}`}
                    >
                      {entry.jenis}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    {String(entry.kapasitasKg).replace('.', ',')} KG
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    {entry.expDate}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                    {entry.jumlah}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {entry.keterangan === 'ISI' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>ISI</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-red-50 text-red-800 border border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800">
                        <AlertTriangle className="w-3 h-3" />
                        <span>RUSAK</span>
                      </span>
                    )}
                  </td>
                  {canManage && (
                    <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(entry)}
                            aria-label={`Edit stok ${entry.jenis} ${entry.kapasitasKg} kg`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-[#0054A6] hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(entry.id);
                              setDeleteEntryName(`Stok APAR cadangan ${entry.jenis} ${entry.kapasitasKg} kg`);
                            }}
                            aria-label={`Hapus stok ${entry.jenis} ${entry.kapasitasKg} kg`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-900 dark:text-white">
              <td colSpan={5} className="py-2.5 px-3 text-right">
                TOTAL APAR CADANGAN
              </td>
              <td className="py-2.5 px-3 text-right font-mono text-sm text-[#0054A6] dark:text-sky-400 tabular-nums">
                {filteredTotal}
              </td>
              <td colSpan={canManage ? 2 : 1} className="py-2.5 px-3 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {visibleEntries.length} baris inventaris
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalMode !== 'closed' && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md my-auto max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                {modalMode === 'edit' ? 'Edit Data APAR Cadangan' : 'Tambah Stok APAR Cadangan'}
              </h4>
              <button
                type="button"
                onClick={() => setModalMode('closed')}
                aria-label="Tutup modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              {formError && (
                <p className="text-xs font-medium text-red-800 dark:text-red-200 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Posisi / Lokasi Penyimpanan *
                </label>
                <input
                  type="text"
                  required
                  value={formState.posisi}
                  onChange={(e) => setFormState((s) => ({ ...s, posisi: e.target.value }))}
                  placeholder="Contoh: GWT BASEMEN"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jenis Media *
                  </label>
                  <select
                    value={formState.jenis}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, jenis: e.target.value as AparMediaType }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    {APAR_MEDIA_TYPES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kapasitas (KG) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.kapasitasKg}
                    onChange={(e) => setFormState((s) => ({ ...s, kapasitasKg: e.target.value }))}
                    placeholder="Contoh: 3, 3.5, 6"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    EXP *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.expDate}
                    onChange={(e) => setFormState((s) => ({ ...s, expDate: e.target.value }))}
                    placeholder="27-Feb-28"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jumlah *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formState.jumlah}
                    onChange={(e) => setFormState((s) => ({ ...s, jumlah: e.target.value }))}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Keterangan *
                  </label>
                  <select
                    value={formState.keterangan}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        keterangan: e.target.value as AparSpareCondition,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    {APAR_SPARE_CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalMode('closed')}
                  className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#004489] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : modalMode === 'edit' ? 'Simpan Perubahan' : 'Tambahkan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDeleteModal
        open={confirmDeleteId !== null}
        itemName={deleteEntryName || 'Stok APAR cadangan'}
        deleting={deleting}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) void handleDelete(confirmDeleteId);
        }}
      />

    </div>
  );
}
