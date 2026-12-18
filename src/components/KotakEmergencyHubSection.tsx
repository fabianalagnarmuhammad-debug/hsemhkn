import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { DataVerificationControl } from './DataVerificationControl';
import {
  AlertTriangle,
  CheckCircle2,
  HardHat,
  Pencil,
  ScanLine,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  APD_CONDITIONS,
  APD_POSITIONS_ORDER,
  APD_UNITS,
  formatApdJumlah,
  formatApdKeterangan,
  summarizeApdInventory,
} from '../data/apdInventorySeed';
import type {
  ApdCondition,
  ApdInventoryItem,
  ApdUnitType,
  KotakK3Unit,
  SessionUser,
} from '../types/hse';
import {
  buildApdInventoryReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import type { KotakK3InspectionSavePayload } from './KotakK3InspectionCardModal';
import { KotakK3Section, type KotakK3SectionHandle } from './KotakK3Section';

export interface KotakEmergencyHubHandle {
  exportCurrent: () => void;
  openCreateModal: () => void;
  getPrimaryActionLabel: () => string;
}

interface KotakEmergencyHubSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  kotakK3Units: KotakK3Unit[];
  apdInventory: ApdInventoryItem[];
  initialInspectUnitId?: string | null;
  onClearInitialInspect?: () => void;
  scanPriorityMode?: boolean;
  onExitScanPriority?: () => void;
  onSubTabChange?: (subTab: 'boxes' | 'warehouse') => void;
  onCreateKotakK3: (payload: Partial<KotakK3Unit>) => Promise<void>;
  onUpdateKotakK3: (id: string, payload: Partial<KotakK3Unit>) => Promise<void>;
  onSaveKotakK3Inspection?: (id: string, payload: KotakK3InspectionSavePayload) => Promise<void>;
  onDeleteKotakK3: (id: string) => Promise<void>;
  onCreateApdItem: (payload: Partial<ApdInventoryItem>) => Promise<void>;
  onUpdateApdItem: (id: string, payload: Partial<ApdInventoryItem>) => Promise<void>;
  onDeleteApdItem: (id: string) => Promise<void>;
  onOpenScanner?: () => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

interface ApdItemForm {
  posisi: string;
  jenis: string;
  jumlah: string;
  satuan: ApdUnitType;
  kondisi: ApdCondition;
  keterangan: string;
}

const inputClass =
  'w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';

export const KotakEmergencyHubSection = forwardRef<
  KotakEmergencyHubHandle,
  KotakEmergencyHubSectionProps
>(function KotakEmergencyHubSection(
  {
    user,
    theme,
    kotakK3Units,
    apdInventory,
    initialInspectUnitId,
    onClearInitialInspect,
    scanPriorityMode = false,
    onExitScanPriority,
    onSubTabChange,
    onCreateKotakK3,
    onUpdateKotakK3,
    onSaveKotakK3Inspection,
    onDeleteKotakK3,
    onCreateApdItem,
    onUpdateApdItem,
    onDeleteApdItem,
    onOpenScanner,
    onOpenPrintReport,
  },
  ref
) {
  const [subTab, setSubTab] = useState<'boxes' | 'warehouse'>('boxes');
  const kotakK3Ref = useRef<KotakK3SectionHandle | null>(null);

  const [invSearch, setInvSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState<string>('ALL');

  const [invModalOpen, setInvModalOpen] = useState(false);
  const [editingApd, setEditingApd] = useState<ApdInventoryItem | null>(null);
  const [invForm, setInvForm] = useState<ApdItemForm>({
    posisi: 'Ruang Admin FMSGA',
    jenis: '',
    jumlah: '1',
    satuan: 'PCS',
    kondisi: 'LAYAK PAKAI',
    keterangan: 'LAYAK PAKAI',
  });
  const [savingInv, setSavingInv] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [confirmDeleteInvId, setConfirmDeleteInvId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isAdmin = user.role === 'ADMIN';

  const switchSubTab = (next: 'boxes' | 'warehouse') => {
    setSubTab(next);
    onSubTabChange?.(next);
  };

  useEffect(() => {
    if (initialInspectUnitId) {
      setSubTab('boxes');
      onSubTabChange?.('boxes');
    }
  }, [initialInspectUnitId, onSubTabChange]);

  const summary = useMemo(
    () => summarizeApdInventory(apdInventory, []),
    [apdInventory]
  );

  const allPositions = useMemo(() => {
    const set = new Set<string>(APD_POSITIONS_ORDER);
    for (const item of apdInventory) set.add(item.posisi);
    return Array.from(set);
  }, [apdInventory]);

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return [...apdInventory]
      .sort((a, b) => a.no - b.no)
      .filter((item) => {
        if (positionFilter !== 'ALL' && item.posisi !== positionFilter) return false;
        if (q) {
          const hay = `${item.displayNo} ${item.posisi} ${item.jenis} ${item.keterangan} ${item.satuan}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [apdInventory, invSearch, positionFilter]);

  const openCreateInventoryModal = () => {
    setEditingApd(null);
    setInvForm({
      posisi: positionFilter !== 'ALL' ? positionFilter : 'Ruang Admin FMSGA',
      jenis: '',
      jumlah: '1',
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    });
    setInvError(null);
    setInvModalOpen(true);
  };

  const openEditInventoryModal = (item: ApdInventoryItem) => {
    setEditingApd(item);
    setInvForm({
      posisi: item.posisi,
      jenis: item.jenis,
      jumlah: String(item.jumlah),
      satuan: item.satuan,
      kondisi: item.kondisi,
      keterangan: formatApdKeterangan(item) || item.kondisi,
    });
    setInvError(null);
    setInvModalOpen(true);
  };

  const handleSaveInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invForm.posisi.trim() || !invForm.jenis.trim()) {
      setInvError('Posisi penyimpanan dan jenis item wajib diisi.');
      return;
    }
    setSavingInv(true);
    setInvError(null);
    try {
      const jumlahValue = Math.max(0, Number(invForm.jumlah) || 0);
      const payload: Partial<ApdInventoryItem> = {
        posisi: invForm.posisi.trim(),
        jenis: invForm.jenis.trim(),
        jumlah: jumlahValue,
        satuan: invForm.satuan,
        // Pertahankan teks jumlah khusus (mis. '5 PCK ISI 60 PASANG') selama
        // angka & satuan tidak berubah; bila berubah, teks mengikuti angka baru.
        jumlahText:
          editingApd &&
          editingApd.jumlah === jumlahValue &&
          editingApd.satuan === invForm.satuan
            ? formatApdJumlah(editingApd)
            : `${jumlahValue} ${invForm.satuan}`,
        kondisi: invForm.kondisi,
        keterangan: invForm.keterangan.trim() || invForm.kondisi,
      };
      if (editingApd) {
        await onUpdateApdItem(editingApd.id, payload);
        setFeedback({ type: 'ok', text: `Data inventaris "${payload.jenis}" berhasil diperbarui.` });
      } else {
        await onCreateApdItem(payload);
        setFeedback({
          type: 'ok',
          text: `Item "${payload.jenis}" berhasil ditambahkan ke Inventaris Kotak Emergency.`,
        });
      }
      setInvModalOpen(false);
    } catch (err) {
      setInvError(
        err instanceof Error ? err.message : 'Gagal menyimpan data Inventaris Kotak Emergency.'
      );
    } finally {
      setSavingInv(false);
    }
  };

  const handleExportInventory = () => {
    onOpenPrintReport(buildApdInventoryReport(filteredInventory, [], user.name));
  };

  useImperativeHandle(
    ref,
    () => ({
      exportCurrent: () => {
        if (subTab === 'boxes') {
          kotakK3Ref.current?.exportCurrent();
        } else {
          handleExportInventory();
        }
      },
      openCreateModal: () => {
        if (subTab === 'boxes') {
          kotakK3Ref.current?.openCreateModal();
        } else {
          openCreateInventoryModal();
        }
      },
      getPrimaryActionLabel: () =>
        subTab === 'boxes' ? 'Tambah Kotak Emergency' : 'Tambah Stok Cadangan',
    }),
    [subTab, filteredInventory, user.name, positionFilter]
  );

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

      {!scanPriorityMode && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => switchSubTab('boxes')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'boxes'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ScanLine className="w-3.5 h-3.5" />
              <span>Kotak Emergency &amp; Barcode ({kotakK3Units.length} Unit)</span>
            </button>
            <button
              type="button"
              onClick={() => switchSubTab('warehouse')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'warehouse'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <HardHat className="w-3.5 h-3.5" />
              <span>Stok Cadangan Gudang ({apdInventory.length} Item)</span>
            </button>
          </div>
        </div>
      )}

      {subTab === 'boxes' ? (
        <KotakK3Section
          ref={kotakK3Ref}
          user={user}
          theme={theme}
          kotakK3Units={kotakK3Units}
          initialInspectUnitId={initialInspectUnitId}
          onClearInitialInspect={onClearInitialInspect}
          scanPriorityMode={scanPriorityMode}
          onExitScanPriority={onExitScanPriority}
          onCreateKotakK3={onCreateKotakK3}
          onUpdateKotakK3={onUpdateKotakK3}
          onSaveKotakK3Inspection={onSaveKotakK3Inspection}
          onDeleteKotakK3={onDeleteKotakK3}
          onOpenScanner={onOpenScanner}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Jenis Item
              </p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {summary.itemTypes} Jenis
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Tersebar di {summary.positionCount} lokasi penyimpanan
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
                + {summary.totalPck} PCK (Sarung Tangan Bintik)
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
                  ? 'Seluruh item siap pakai'
                  : `${summary.issueItems} item perlu perhatian`}
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                placeholder="Cari jenis item, posisi penyimpanan, atau keterangan..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={positionFilter}
                onChange={(e) => setPositionFilter(e.target.value)}
                aria-label="Filter posisi penyimpanan Inventaris Kotak Emergency"
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
              >
                <option value="ALL">Semua Posisi ({apdInventory.length})</option>
                {allPositions.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                INVENTARIS KOTAK EMERGENCY — MAYAPADA HOSPITAL KUNINGAN
              </h3>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Menampilkan {filteredInventory.length} item
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px] text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-4 w-14 text-center">NO</th>
                    <th className="py-3 px-3">POSISI</th>
                    <th className="py-3 px-3">JENIS ITEM</th>
                    <th className="py-3 px-3 text-center">JUMLAH</th>
                    <th className="py-3 px-3">KETERANGAN</th>
                    <th className="py-3 px-4 text-right">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredInventory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                        Tidak ada data Inventaris Kotak Emergency sesuai pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredInventory.map((item) => {
                      const isLayak = item.kondisi === 'LAYAK PAKAI';

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-4 text-center font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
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
                              <span>{formatApdKeterangan(item) || item.kondisi}</span>
                            </span>
                            <div className="mt-1">
                              <DataVerificationControl dataKind="apd-inventory" dataId={item.id} user={user} compact />
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditInventoryModal(item)}
                                aria-label={`Edit ${item.jenis}`}
                                className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>

                              {isAdmin &&
                                (confirmDeleteInvId === item.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        try {
                                          await onDeleteApdItem(item.id);
                                          setConfirmDeleteInvId(null);
                                          setFeedback({
                                            type: 'ok',
                                            text: `Item "${item.jenis}" dihapus dari Inventaris Kotak Emergency.`,
                                          });
                                        } catch (err) {
                                          setFeedback({
                                            type: 'err',
                                            text:
                                              err instanceof Error
                                                ? err.message
                                                : 'Gagal menghapus item Inventaris Kotak Emergency.',
                                          });
                                        }
                                      }}
                                      className="h-8 px-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      Hapus
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteInvId(null)}
                                      className="h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteInvId(item.id)}
                                    aria-label={`Hapus ${item.jenis}`}
                                    className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ))}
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
        </div>
      )}

      {invModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={
            editingApd ? 'Edit Inventaris Kotak Emergency' : 'Tambah Inventaris Kotak Emergency'
          }
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl my-auto overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Inventaris Kotak Emergency · Mayapada Hospital Kuningan
                </p>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {editingApd
                    ? `Edit Item: ${editingApd.jenis}`
                    : 'Tambah Item Inventaris Kotak Emergency'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInvModalOpen(false)}
                aria-label="Tutup modal"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveInventory} className="p-5 space-y-4">
              {invError && (
                <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5">
                  {invError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Posisi Penyimpanan *
                </label>
                <input
                  type="text"
                  list="apd-positions-list"
                  required
                  value={invForm.posisi}
                  onChange={(e) => setInvForm((p) => ({ ...p, posisi: e.target.value }))}
                  placeholder="Contoh: Ruang Admin FMSGA"
                  className={inputClass}
                />
                <datalist id="apd-positions-list">
                  {allPositions.map((pos) => (
                    <option key={pos} value={pos} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Jenis Item *
                </label>
                <input
                  type="text"
                  required
                  value={invForm.jenis}
                  onChange={(e) => setInvForm((p) => ({ ...p, jenis: e.target.value }))}
                  placeholder="Contoh: HELM SAFETY MERAH / Full Body Harness"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jumlah *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    required
                    value={invForm.jumlah}
                    onChange={(e) => setInvForm((p) => ({ ...p, jumlah: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Satuan
                  </label>
                  <select
                    value={invForm.satuan}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, satuan: e.target.value as ApdUnitType }))
                    }
                    className={inputClass}
                  >
                    {APD_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kondisi
                  </label>
                  <select
                    value={invForm.kondisi}
                    onChange={(e) =>
                      setInvForm((p) => ({
                        ...p,
                        kondisi: e.target.value as ApdCondition,
                        keterangan: p.keterangan === p.kondisi ? e.target.value : p.keterangan,
                      }))
                    }
                    className={inputClass}
                  >
                    {APD_CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={invForm.keterangan}
                  onChange={(e) => setInvForm((p) => ({ ...p, keterangan: e.target.value }))}
                  placeholder="Contoh: LAYAK PAKAI atau ISI 60 PASANG"
                  className={inputClass}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setInvModalOpen(false)}
                  className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingInv}
                  className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingInv ? 'Menyimpan...' : editingApd ? 'Simpan Perubahan' : 'Tambahkan Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
});
