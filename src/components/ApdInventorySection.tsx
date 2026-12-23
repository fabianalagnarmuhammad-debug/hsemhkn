import { forwardRef, useImperativeHandle, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  APD_CONDITIONS,
  APD_POSITIONS_ORDER,
  formatApdJumlah,
  formatApdKeterangan,
  parseApdJumlahText,
  summarizeApdInventory,
} from '../data/apdInventorySeed';
import type { ApdCondition, ApdInventoryItem, HseRecord, SessionUser } from '../types/hse';
import { activeApdLoansByJenis } from '../utils/peminjamanApd';
import {
  buildApdInventoryReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface ApdInventorySectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface ApdInventorySectionProps {
  user: SessionUser;
  items: ApdInventoryItem[];
  /** Record peminjaman untuk status "Sedang Dipinjam" per item. */
  records?: HseRecord[];
  onCreateItem: (payload: Partial<ApdInventoryItem>) => Promise<void>;
  onUpdateItem: (id: string, payload: Partial<ApdInventoryItem>) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

interface ApdForm {
  posisi: string;
  jenis: string;
  /** Jumlah sebagai teks apa adanya, mis. '1 PCS' atau '5 PCK ISI 60 PASANG'. */
  jumlahText: string;
  kondisi: ApdCondition;
  keterangan: string;
}

const inputClass =
  'w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';

/**
 * Nilai tanggal untuk saringan Tahun+Bulan APD. Item APD tidak memiliki
 * field tanggal/kedaluwarsa eksplisit, jadi saringan memakai cap waktu
 * record (createdAt/updatedAt/date) bila tersedia pada data; item tanpa
 * cap waktu hanya tampil pada pilihan Semua Tahun/Bulan.
 */
function apdItemDateValue(item: ApdInventoryItem): string | undefined {
  const rec = item as unknown as Record<string, unknown>;
  const value = rec.createdAt ?? rec.updatedAt ?? rec.date;
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

/**
 * Subbagian "Data Inventaris APD" pada Keselamatan Kerja (setelah Kotak P3K).
 * Tabel Posisi, Jenis, Jumlah, Keterangan. Data memakai store APD yang sama
 * dengan Inventaris Kotak Emergency (Proteksi Kebakaran) melalui
 * /api/apd-inventory, sehingga perubahan di satu tempat tampil di keduanya
 * dan ikut cadangan lokal.
 */
export const ApdInventorySection = forwardRef<
  ApdInventorySectionHandle,
  ApdInventorySectionProps
>(function ApdInventorySection(
  { user, items, records = [], onCreateItem, onUpdateItem, onDeleteItem, onOpenPrintReport },
  ref
) {
  const isAdmin = user.role === 'ADMIN';
  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ApdInventoryItem | null>(null);
  const [form, setForm] = useState<ApdForm>({
    posisi: 'Ruang Admin FMSGA',
    jenis: '',
    jumlahText: '1 PCS',
    kondisi: 'LAYAK PAKAI',
    keterangan: 'LAYAK PAKAI',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ApdInventoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => a.no - b.no),
    [items]
  );
  const summary = useMemo(() => summarizeApdInventory(items, []), [items]);
  const activeLoans = useMemo(() => activeApdLoansByJenis(records), [records]);
  const allPositions = useMemo(() => {
    const set = new Set<string>(APD_POSITIONS_ORDER);
    for (const item of items) set.add(item.posisi);
    return Array.from(set);
  }, [items]);
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedItems.filter((item) => {
      if (positionFilter !== 'ALL' && item.posisi !== positionFilter) return false;
      if (q) {
        const hay =
          `${item.displayNo} ${item.posisi} ${item.jenis} ${formatApdJumlah(item)} ${formatApdKeterangan(item)} ${(activeLoans.get(item.jenis.trim().toLowerCase()) ?? []).map((l) => `sedang dipinjam ${l.peminjam} ${l.code}`).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedItems, search, positionFilter, activeLoans]);

  // Saringan Tahun+Bulan tampilan; ekspor tetap memakai seluruh sortedItems.
  const ym = useYearMonthFilter(filteredItems, apdItemDateValue);
  const visibleItems = ym.filtered;

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      posisi: positionFilter !== 'ALL' ? positionFilter : 'Ruang Admin FMSGA',
      jenis: '',
      jumlahText: '1 PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: ApdInventoryItem) => {
    setEditingItem(item);
    setForm({
      posisi: item.posisi,
      jenis: item.jenis,
      jumlahText: formatApdJumlah(item),
      kondisi: item.kondisi,
      keterangan: formatApdKeterangan(item),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openExportReport = () => {
    onOpenPrintReport(
      buildApdInventoryReport(sortedItems, [], user.name, {
        title: 'DATA INVENTARIS APD — MAYAPADA HOSPITAL KUNINGAN',
        filenameBase: `data-inventaris-apd-mhkn-${new Date().toISOString().slice(0, 10)}`,
        statusPeminjamanByJenis: new Map(
          sortedItems.map((item) => {
            const loans = activeLoans.get(item.jenis.trim().toLowerCase()) ?? [];
            return [
              item.jenis.trim().toLowerCase(),
              loans.length > 0
                ? loans
                    .map(
                      (l) =>
                        `Sedang Dipinjam — ${l.peminjam} (${l.stage === 'diambil' ? 'sudah diambil' : 'disetujui, siap diambil'})`
                    )
                    .join('; ')
                : 'Tersedia',
            ] as const;
          })
        ),
      })
    );
  };

  useImperativeHandle(ref, () => ({ openCreateModal, openExportReport }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.posisi.trim() || !form.jenis.trim()) {
      setFormError('Posisi dan jenis APD wajib diisi.');
      return;
    }
    const parsedJumlah = parseApdJumlahText(form.jumlahText);
    if (!parsedJumlah) {
      setFormError(
        'Jumlah wajib diawali angka, mis. "1 PCS" atau "5 PCK ISI 60 PASANG".'
      );
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload: Partial<ApdInventoryItem> = {
        posisi: form.posisi.trim(),
        jenis: form.jenis.trim(),
        jumlah: parsedJumlah.jumlah,
        satuan: parsedJumlah.satuan,
        jumlahText: parsedJumlah.jumlahText,
        kondisi: form.kondisi,
        keterangan: form.keterangan.trim(),
      };
      if (editingItem) {
        await onUpdateItem(editingItem.id, payload);
        setFeedback({
          type: 'ok',
          text: `Data APD "${payload.jenis}" berhasil diperbarui.`,
        });
      } else {
        await onCreateItem(payload);
        setFeedback({
          type: 'ok',
          text: `Data APD "${payload.jenis}" berhasil ditambahkan.`,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan data inventaris APD.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteItem(deleteTarget.id);
      setFeedback({
        type: 'ok',
        text: `Data APD "${deleteTarget.jenis}" berhasil dihapus.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error ? err.message : 'Gagal menghapus data inventaris APD.',
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span className="font-medium">{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Jenis APD
          </p>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {summary.itemTypes} Jenis
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Tersebar di {summary.positionCount} posisi penyimpanan
          </p>
        </div>
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Stok Fisik
          </p>
          <p className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-400 mt-1 tabular-nums">
            {summary.totalPcs} PCS
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            + {summary.totalPck} PCK
          </p>
        </div>
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Kondisi Layak Pakai
          </p>
          <p className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 mt-1 tabular-nums">
            {summary.layakItems}/{summary.itemTypes}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {summary.issueItems === 0
              ? 'Seluruh APD siap pakai'
              : `${summary.issueItems} item perlu perhatian`}
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari jenis APD, posisi, jumlah, atau keterangan..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={positionFilter}
            onChange={(e) => setPositionFilter(e.target.value)}
            aria-label="Filter posisi Data Inventaris APD"
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
          >
            <option value="ALL">Semua Posisi ({items.length})</option>
            {allPositions.map((pos) => (
              <option key={pos} value={pos}>
                {pos}
              </option>
            ))}
          </select>
          <YearMonthFilter
            idPrefix="apd-inventory"
            year={ym.year}
            month={ym.month}
            onYearChange={ym.setYear}
            onMonthChange={ym.setMonth}
            years={ym.years}
            yearCounts={ym.yearCounts}
            totalCount={ym.totalCount}
            shownCount={ym.shownCount}
            countNoun="item"
          />
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[36px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Data APD</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
            DATA INVENTARIS APD — MAYAPADA HOSPITAL KUNINGAN
          </h3>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            Menampilkan {ym.shownCount} dari {ym.totalCount} item
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[880px] text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4 w-14 text-center sticky left-0 z-10 bg-slate-50 dark:bg-slate-900">NO</th>
                <th className="py-3 px-3">POSISI</th>
                <th className="py-3 px-3">JENIS</th>
                <th className="py-3 px-3 text-center">JUMLAH</th>
                <th className="py-3 px-3">Status Peminjaman</th>
                <th className="py-3 px-3">KETERANGAN</th>
                <th className="py-3 px-4 text-right sticky right-0 z-10 bg-slate-50 dark:bg-slate-900 shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.15)]">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-slate-500 dark:text-slate-400"
                  >
                    Tidak ada data inventaris APD sesuai pencarian.
                  </td>
                </tr>
              ) : (
                visibleItems.map((item) => {
                  const isLayak = item.kondisi === 'LAYAK PAKAI';
                  const keterangan = formatApdKeterangan(item);
                  const loans = activeLoans.get(item.jenis.trim().toLowerCase()) ?? [];
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 text-center font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums sticky left-0 z-10 bg-white dark:bg-[#111C2E]">
                        {item.displayNo}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-300">
                        {item.posisi}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                        {item.jenis}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                        {formatApdJumlah(item)}
                      </td>
                      <td className="py-3 px-3">
                        {loans.length > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                            {loans
                              .map(
                                (l) =>
                                  `Sedang Dipinjam — ${l.peminjam} (${l.stage === 'diambil' ? 'sudah diambil' : 'disetujui, siap diambil'})`
                              )
                              .join('; ')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                            Tersedia
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {keterangan ? (
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              isLayak
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {isLayak ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{keterangan}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-[#111C2E] shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.15)]">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Edit ${item.jenis}`}
                            className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Hapus ${item.jenis}`}
                              className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingItem ? 'Edit Data Inventaris APD' : 'Tambah Data Inventaris APD'}
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl my-auto overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Data Inventaris APD · Keselamatan Kerja
                </p>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {editingItem ? `Edit APD: ${editingItem.jenis}` : 'Tambah Data Inventaris APD'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              {formError && (
                <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5">
                  {formError}
                </div>
              )}
              <div>
                <label
                  htmlFor="apd-posisi"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Posisi
                </label>
                <input
                  id="apd-posisi"
                  type="text"
                  list="apd-posisi-options"
                  value={form.posisi}
                  onChange={(e) => setForm((p) => ({ ...p, posisi: e.target.value }))}
                  placeholder="Mis. Ruang Admin FMSGA"
                  className={inputClass}
                />
                <datalist id="apd-posisi-options">
                  {allPositions.map((pos) => (
                    <option key={pos} value={pos} />
                  ))}
                </datalist>
              </div>
              <div>
                <label
                  htmlFor="apd-jenis"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Jenis
                </label>
                <input
                  id="apd-jenis"
                  type="text"
                  value={form.jenis}
                  onChange={(e) => setForm((p) => ({ ...p, jenis: e.target.value }))}
                  placeholder="Mis. HELM SAFETY MERAH"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="apd-jumlah"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Jumlah
                  </label>
                  <input
                    id="apd-jumlah"
                    type="text"
                    value={form.jumlahText}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, jumlahText: e.target.value }))
                    }
                    placeholder="Mis. 1 PCS atau 5 PCK ISI 60 PASANG"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="apd-kondisi"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Kondisi
                  </label>
                  <select
                    id="apd-kondisi"
                    value={form.kondisi}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, kondisi: e.target.value as ApdCondition }))
                    }
                    className={inputClass}
                  >
                    {APD_CONDITIONS.map((kondisi) => (
                      <option key={kondisi} value={kondisi}>
                        {kondisi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label
                  htmlFor="apd-keterangan"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Keterangan
                </label>
                <input
                  id="apd-keterangan"
                  type="text"
                  value={form.keterangan}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, keterangan: e.target.value }))
                  }
                  placeholder="Kosongkan bila tidak ada keterangan"
                  className={inputClass}
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Tambah Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        itemName={deleteTarget?.jenis ?? ''}
        itemDetail={
          deleteTarget
            ? `${deleteTarget.posisi} · ${formatApdJumlah(deleteTarget)}`
            : undefined
        }
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
});
