import {
  Fragment,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  BarChart3,
  BriefcaseMedical,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  MinusCircle,
  Package,
  Pencil,
  Plus,
  Printer,
  QrCode,
  ScanLine,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  X,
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
import { K3LogoMark } from './A6HangingBarcodeCardModal';
import { BarcodePrintPortal } from './BarcodePrintPortal';
import { OFFICIAL_MAYAPADA_DARK_LOGO_URL, OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';
import {
  KOTAK_K3_BOX_TYPES,
  KOTAK_K3_FLOORS_ORDER,
  KOTAK_K3_ITEM_CONDITIONS,
  STANDARD_KOTAK_K3_ITEMS,
  summarizeKotakK3Equipment,
} from '../data/kotakK3Seed';
import type {
  KotakK3BoxType,
  KotakK3EquipmentItem,
  KotakK3FloorGroup,
  KotakK3ItemCondition,
  KotakK3Unit,
  SessionUser,
} from '../types/hse';
import {
  buildKotakK3InspectionCardReport,
  buildKotakK3InventoryReport,
  buildKotakK3RekapReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import {
  KOTAK_K3_CHECKLIST_DOC_CODE,
  computeKotakK3InspectionSummary,
  getKotakK3BarcodeValue,
  getKotakK3LatestMonth,
} from '../utils/kotakK3Barcode';
import type { ThemeMode } from '../utils/theme';
import { KotakK3BarcodeLabelModal } from './KotakK3BarcodeLabelModal';
import {
  KotakK3InspectionCardModal,
  type KotakK3InspectionSavePayload,
} from './KotakK3InspectionCardModal';

export interface KotakK3SectionHandle {
  openCreateModal: () => void;
  exportCurrent: () => void;
}

interface KotakK3SectionProps {
  user: SessionUser;
  theme: ThemeMode;
  kotakK3Units: KotakK3Unit[];
  initialInspectUnitId?: string | null;
  onClearInitialInspect?: () => void;
  onCreateKotakK3: (payload: Partial<KotakK3Unit>) => Promise<void>;
  onUpdateKotakK3: (id: string, payload: Partial<KotakK3Unit>) => Promise<void>;
  onSaveKotakK3Inspection?: (unitId: string, payload: KotakK3InspectionSavePayload) => Promise<void>;
  onDeleteKotakK3: (id: string) => Promise<void>;
  onOpenScanner?: () => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type KotakK3Tab = 'inventory' | 'rekap';
type KotakK3ConditionFilter = 'ALL' | 'COMPLETE' | 'ATTENTION';

interface DraftEquipmentItem {
  id: string;
  jenisAlat: string;
  keterangan: KotakK3ItemCondition;
  jumlah: string;
}

interface KotakK3FormState {
  nomor: string;
  lantai: KotakK3FloorGroup;
  posisi: string;
  jenisBox: KotakK3BoxType;
  pic: string;
  keterangan: string;
  items: DraftEquipmentItem[];
}

const STANDARD_PRESET_ITEMS: { jenisAlat: string; keterangan: KotakK3ItemCondition; jumlah: string }[] =
  STANDARD_KOTAK_K3_ITEMS.map(([jenisAlat, keterangan, jumlah]) => ({
    jenisAlat,
    keterangan,
    jumlah: String(jumlah),
  }));

const SHORT_FLOOR_LABELS: Record<KotakK3FloorGroup, string> = {
  BASEMENT: 'Basement',
  'LANTAI 1': 'Lt 1',
  'LANTAI 2': 'Lt 2',
  'LANTAI 3': 'Lt 3',
  'LANTAI 5': 'Lt 5',
  'LANTAI 6': 'Lt 6',
  'LANTAI 7': 'Lt 7',
  'LANTAI 8': 'Lt 8',
  'LANTAI 9': 'Lt 9',
  'LANTAI 10': 'Lt 10',
  'BINAKARSA LT 6': 'BK Lt 6',
  'BINAKARSA LT 15': 'BK Lt 15',
};

function makeDraftId(): string {
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function createEmptyKotakK3Form(defaultFloor: KotakK3FloorGroup): KotakK3FormState {
  return {
    nomor: '',
    lantai: defaultFloor,
    posisi: '',
    jenisBox: 'BOX K3',
    pic: 'Dedi Handoko',
    keterangan: '',
    items: STANDARD_PRESET_ITEMS.map((item) => ({
      id: makeDraftId(),
      ...item,
    })),
  };
}

function hasAttentionIssue(unit: KotakK3Unit): boolean {
  return unit.items.some((it) => it.keterangan !== 'BAIK' || it.jumlah === 0);
}

function getConditionBadge(condition: KotakK3ItemCondition, jumlah: number) {
  if (condition === 'KOSONG' || jumlah === 0) {
    return {
      label: 'KOSONG',
      cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
      Icon: MinusCircle,
    };
  }
  if (condition === 'RUSAK') {
    return {
      label: 'RUSAK',
      cls: 'bg-[#EFF6FC] text-[#003B73] border-[#B8D4EE] dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
      Icon: AlertTriangle,
    };
  }
  return {
    label: 'BAIK',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    Icon: CheckCircle2,
  };
}

export const KotakK3Section = forwardRef<KotakK3SectionHandle, KotakK3SectionProps>(
  function KotakK3Section(
    {
      user,
      theme,
      kotakK3Units,
      initialInspectUnitId,
      onClearInitialInspect,
      onCreateKotakK3,
      onUpdateKotakK3,
      onSaveKotakK3Inspection,
      onDeleteKotakK3,
      onOpenScanner,
      onOpenPrintReport,
    },
    ref
  ) {
    const [activeTab, setActiveTab] = useState<KotakK3Tab>('inventory');
    const [selectedFloor, setSelectedFloor] = useState<'ALL' | KotakK3FloorGroup>('ALL');
    const [selectedBoxType, setSelectedBoxType] = useState<'ALL' | KotakK3BoxType>('ALL');
    const [conditionFilter, setConditionFilter] = useState<KotakK3ConditionFilter>('ALL');
    const [searchQuery, setSearchQuery] = useState('');

    // Modal state
    const [modalMode, setModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
    const [editingUnit, setEditingUnit] = useState<KotakK3Unit | null>(null);
    const [qrUnitId, setQrUnitId] = useState<string | null>(null);
    const [inspectUnitId, setInspectUnitId] = useState<string | null>(null);
    const [expandedUnitId, setExpandedUnitId] = useState<string | null>(null);
    const [batchQrOpen, setBatchQrOpen] = useState(false);
    const [batchQrMap, setBatchQrMap] = useState<Record<string, string>>({});
    const [loadingBatchQr, setLoadingBatchQr] = useState(false);
    const [formState, setFormState] = useState<KotakK3FormState>(() => createEmptyKotakK3Form('BASEMENT'));
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    const qrUnit = qrUnitId ? kotakK3Units.find((u) => u.id === qrUnitId) ?? null : null;
    const inspectUnit = inspectUnitId ? kotakK3Units.find((u) => u.id === inspectUnitId) ?? null : null;
    const inspectionSummary = useMemo(
      () => computeKotakK3InspectionSummary(kotakK3Units),
      [kotakK3Units]
    );

    useEffect(() => {
      if (initialInspectUnitId && kotakK3Units.some((u) => u.id === initialInspectUnitId)) {
        setInspectUnitId(initialInspectUnitId);
        onClearInitialInspect?.();
      }
    }, [initialInspectUnitId, kotakK3Units, onClearInitialInspect]);

    const isDark = theme === 'dark';
    const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
    const chartTickColor = isDark ? '#94A3B8' : '#475569';
    const chartTooltipStyle = {
      borderRadius: 8,
      borderColor: isDark ? '#334155' : '#CBD5E1',
      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
      color: isDark ? '#F8FAFC' : '#0F172A',
      fontSize: 12,
    };

    const sortedUnits = useMemo(() => {
      const floorIndex = (fl: KotakK3FloorGroup) => {
        const idx = KOTAK_K3_FLOORS_ORDER.indexOf(fl);
        return idx === -1 ? 999 : idx;
      };
      return [...kotakK3Units].sort((a, b) => {
        if (a.no !== b.no) return a.no - b.no;
        const fa = floorIndex(a.lantai);
        const fb = floorIndex(b.lantai);
        if (fa !== fb) return fa - fb;
        return a.nomor.localeCompare(b.nomor);
      });
    }, [kotakK3Units]);

    const activeFloors = useMemo(() => {
      const present = new Set(sortedUnits.map((u) => u.lantai));
      const ordered = KOTAK_K3_FLOORS_ORDER.filter((fl) => present.has(fl));
      const extra = Array.from(present).filter((fl) => !ordered.includes(fl));
      return [...ordered, ...extra];
    }, [sortedUnits]);

    const equipmentSummary = useMemo(() => summarizeKotakK3Equipment(sortedUnits), [sortedUnits]);

    const stats = useMemo(() => {
      const totalBoxes = sortedUnits.length;
      const centralBoxes = sortedUnits.filter((u) => u.jenisBox === 'BOX K3 CENTRAL').length;
      const standardBoxes = totalBoxes - centralBoxes;
      const totalEquipmentQty = sortedUnits.reduce(
        (sum, u) => sum + u.items.reduce((acc, it) => acc + it.jumlah, 0),
        0
      );
      const totalItemLines = sortedUnits.reduce((sum, u) => sum + u.items.length, 0);
      const attentionItems = sortedUnits.reduce(
        (sum, u) => sum + u.items.filter((it) => it.keterangan !== 'BAIK' || it.jumlah === 0).length,
        0
      );
      const attentionBoxes = sortedUnits.filter(hasAttentionIssue).length;
      return {
        totalBoxes,
        centralBoxes,
        standardBoxes,
        floorCount: activeFloors.length,
        totalEquipmentQty,
        totalItemLines,
        attentionItems,
        attentionBoxes,
        distinctEquipmentTypes: equipmentSummary.length,
      };
    }, [sortedUnits, activeFloors.length, equipmentSummary.length]);

    const filteredUnits = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return sortedUnits.filter((u) => {
        if (selectedFloor !== 'ALL' && u.lantai !== selectedFloor) return false;
        if (selectedBoxType !== 'ALL' && u.jenisBox !== selectedBoxType) return false;
        if (conditionFilter === 'ATTENTION' && !hasAttentionIssue(u)) return false;
        if (conditionFilter === 'COMPLETE' && hasAttentionIssue(u)) return false;
        if (q) {
          const itemsHay = u.items.map((it) => `${it.jenisAlat} ${it.keterangan}`).join(' ');
          const hay = `${u.nomor} ${u.lantai} ${u.posisi} ${u.jenisBox} ${itemsHay} ${u.keterangan ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }, [sortedUnits, selectedFloor, selectedBoxType, conditionFilter, searchQuery]);

    useEffect(() => {
      if (!batchQrOpen) return;
      let cancelled = false;
      setLoadingBatchQr(true);
      Promise.all(
        filteredUnits.map(async (u) => {
          const url = await QRCode.toDataURL(getKotakK3BarcodeValue(u), {
            width: 220,
            margin: 1,
            color: { dark: '#0F172A', light: '#FFFFFF' },
            errorCorrectionLevel: 'M',
          });
          return [u.id, url] as const;
        })
      )
        .then((entries) => {
          if (!cancelled) {
            setBatchQrMap(Object.fromEntries(entries));
          }
        })
        .catch(() => {
          // ignore QR generation errors
        })
        .finally(() => {
          if (!cancelled) setLoadingBatchQr(false);
        });
      return () => {
        cancelled = true;
      };
    }, [batchQrOpen, filteredUnits]);

    const floorChartData = useMemo(() => {
      return activeFloors.map((floor) => {
        const floorUnits = sortedUnits.filter((u) => u.lantai === floor);
        const totalQty = floorUnits.reduce(
          (sum, u) => sum + u.items.reduce((acc, it) => acc + it.jumlah, 0),
          0
        );
        return {
          floor,
          shortLabel: SHORT_FLOOR_LABELS[floor] ?? floor,
          boxes: floorUnits.length,
          totalQty,
        };
      });
    }, [activeFloors, sortedUnits]);

    const openCreateModal = () => {
      const defaultFloor: KotakK3FloorGroup = selectedFloor === 'ALL' ? 'BASEMENT' : selectedFloor;
      setEditingUnit(null);
      setFormState(createEmptyKotakK3Form(defaultFloor));
      setFormError(null);
      setConfirmDelete(false);
      setModalMode('create');
    };

    const openEditModal = (unit: KotakK3Unit) => {
      setEditingUnit(unit);
      setFormState({
        nomor: unit.nomor,
        lantai: unit.lantai,
        posisi: unit.posisi,
        jenisBox: unit.jenisBox,
        pic: unit.pic || 'Dedi Handoko',
        keterangan: unit.keterangan ?? '',
        items: unit.items.map((it) => ({
          id: it.id,
          jenisAlat: it.jenisAlat,
          keterangan: it.keterangan,
          jumlah: String(it.jumlah),
        })),
      });
      setFormError(null);
      setConfirmDelete(false);
      setModalMode('edit');
    };

    const handleExportCurrent = () => {
      if (activeTab === 'rekap') {
        onOpenPrintReport(buildKotakK3RekapReport(sortedUnits, user.name));
        return;
      }
      onOpenPrintReport(
        buildKotakK3InventoryReport(filteredUnits, {
          floorLabel: selectedFloor === 'ALL' ? 'Semua Lantai' : selectedFloor,
          preparedBy: user.name,
        })
      );
    };

    useImperativeHandle(ref, () => ({
      openCreateModal,
      exportCurrent: handleExportCurrent,
    }));

    const handleAddItemRow = () => {
      setFormState((prev) => ({
        ...prev,
        items: [
          ...prev.items,
          { id: makeDraftId(), jenisAlat: '', keterangan: 'BAIK', jumlah: '1' },
        ],
      }));
    };

    const handleUpdateItemRow = (
      itemId: string,
      patch: Partial<DraftEquipmentItem>
    ) => {
      setFormState((prev) => ({
        ...prev,
        items: prev.items.map((row) => {
          if (row.id !== itemId) return row;
          const next = { ...row, ...patch };
          if (patch.keterangan === 'KOSONG') {
            next.jumlah = '0';
          } else if (patch.jumlah !== undefined) {
            const parsed = Number(patch.jumlah);
            if (Number.isFinite(parsed) && parsed === 0 && next.keterangan === 'BAIK') {
              next.keterangan = 'KOSONG';
            } else if (Number.isFinite(parsed) && parsed > 0 && next.keterangan === 'KOSONG') {
              next.keterangan = 'BAIK';
            }
          }
          return next;
        }),
      }));
    };

    const handleRemoveItemRow = (itemId: string) => {
      setFormState((prev) => ({
        ...prev,
        items: prev.items.filter((row) => row.id !== itemId),
      }));
    };

    const handleSaveForm = async (e: React.FormEvent) => {
      e.preventDefault();
      setFormError(null);
      const nomor = formState.nomor.trim().toUpperCase();
      const posisi = formState.posisi.trim().toUpperCase();
      if (!nomor || !posisi) {
        setFormError('Nomor Kotak K3 dan Posisi wajib diisi.');
        return;
      }

      const cleanedItems: KotakK3EquipmentItem[] = [];
      for (const row of formState.items) {
        const jenisAlat = row.jenisAlat.trim().toUpperCase();
        if (!jenisAlat) continue;
        const qty = Number(row.jumlah);
        if (!Number.isFinite(qty) || qty < 0) {
          setFormError(`Jumlah untuk "${jenisAlat}" harus berupa angka 0 atau lebih.`);
          return;
        }
        const roundedQty = Math.round(qty);
        cleanedItems.push({
          id: row.id,
          jenisAlat,
          keterangan: roundedQty === 0 ? 'KOSONG' : row.keterangan,
          jumlah: roundedQty,
        });
      }

      if (cleanedItems.length === 0) {
        setFormError('Minimal 1 jenis alat wajib diisi di dalam Kotak K3.');
        return;
      }

      const payload: Partial<KotakK3Unit> = {
        nomor,
        lantai: formState.lantai,
        posisi,
        jenisBox: formState.jenisBox,
        pic: formState.pic.trim() || 'Dedi Handoko',
        keterangan: formState.keterangan.trim(),
        items: cleanedItems,
      };

      setSaving(true);
      try {
        if (modalMode === 'create') {
          await onCreateKotakK3(payload);
          setFeedback({ type: 'ok', text: `Kotak K3 ${nomor} berhasil ditambahkan ke inventaris.` });
        } else if (editingUnit) {
          await onUpdateKotakK3(editingUnit.id, payload);
          setFeedback({ type: 'ok', text: `Data Kotak K3 ${nomor} berhasil diperbarui.` });
        }
        setModalMode('closed');
        setEditingUnit(null);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data Kotak K3.');
      } finally {
        setSaving(false);
      }
    };

    const handleDeleteUnit = async () => {
      if (!editingUnit) return;
      setSaving(true);
      setFormError(null);
      try {
        const deletedNomor = editingUnit.nomor;
        await onDeleteKotakK3(editingUnit.id);
        setModalMode('closed');
        setEditingUnit(null);
        setConfirmDelete(false);
        setFeedback({ type: 'ok', text: `Kotak K3 ${deletedNomor} berhasil dihapus dari inventaris.` });
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menghapus Kotak K3.');
      } finally {
        setSaving(false);
      }
    };

    return (
      <div className="space-y-5">
        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-[#EFF6FC] dark:bg-sky-950/40 border-[#B8D4EE] dark:border-sky-800 text-[#003B73] dark:text-sky-200'
            }`}
          >
            <span className="flex items-center gap-2">
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Tutup pesan"
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 4-Column Executive KPI Strip */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Kotak Emergency</p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {stats.totalBoxes}
              </p>
              <span className="text-xs font-medium text-[#0054A6] dark:text-sky-400">
                {stats.floorCount} Area / Lantai
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Inventaris Kotak Emergency MHKN ({KOTAK_K3_CHECKLIST_DOC_CODE})
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Unit Peralatan</p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0054A6] dark:text-sky-400 tabular-nums">
                {stats.totalEquipmentQty}
              </p>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {stats.distinctEquipmentTypes} jenis alat
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Helm Safety, Respirator, Kampak, Fire Blanket, APD
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Klasifikasi Kotak</p>
            <div className="mt-1.5 flex items-baseline gap-3 font-mono tabular-nums">
              <span className="text-xl sm:text-2xl font-bold text-[#0054A6] dark:text-sky-400">
                {stats.standardBoxes}
                <span className="font-sans text-[11px] font-medium text-slate-500 ml-1">Box K3</span>
              </span>
              <span className="text-xl sm:text-2xl font-bold text-[#00A651] dark:text-emerald-400">
                {stats.centralBoxes}
                <span className="font-sans text-[11px] font-medium text-slate-500 ml-1">Central</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Box Central di Posko Security Basement
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Kelengkapan &amp; Kondisi</p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p
                className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${
                  stats.attentionItems > 0
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-[#00A651] dark:text-emerald-400'
                }`}
              >
                {stats.attentionItems > 0 ? stats.attentionItems : stats.totalItemLines}
              </p>
              <span
                className={`text-xs font-semibold inline-flex items-center gap-1 ${
                  stats.attentionItems > 0
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-[#008742] dark:text-emerald-400'
                }`}
              >
                {stats.attentionItems > 0 ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Item Kosong / Rusak</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Semua Baik</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {stats.attentionBoxes > 0
                ? `${stats.attentionBoxes} kotak memerlukan pengisian ulang`
                : 'Seluruh item siap pakai'}
            </p>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'inventory'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Daftar Kotak Emergency ({sortedUnits.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rekap')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'rekap'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Rekapitulasi Total Peralatan</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
              Terinspeksi: <strong className="text-[#00A651] dark:text-emerald-400">{inspectionSummary.percentage}%</strong> ({inspectionSummary.inspectedCount}/{inspectionSummary.total})
            </span>
            <button
              type="button"
              onClick={() => setBatchQrOpen(true)}
              disabled={filteredUnits.length === 0}
              className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0054A6] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <QrCode className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
              <span>Cetak Semua QR ({filteredUnits.length})</span>
            </button>
            {onOpenScanner && (
              <button
                type="button"
                onClick={onOpenScanner}
                className="min-h-[36px] px-3 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>Scan Barcode QR</span>
              </button>
            )}
          </div>
        </div>

        {activeTab === 'inventory' ? (
          <div className="space-y-4">
            {/* Search & Filters */}
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-5 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nomor (KK3-B-01), posisi, lantai, atau jenis alat (Fire Blanket, Helm)..."
                    aria-label="Cari inventaris Kotak K3"
                    className="w-full h-10 pl-9 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Bersihkan pencarian"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="md:col-span-3">
                  <select
                    value={selectedFloor}
                    onChange={(e) => setSelectedFloor(e.target.value as 'ALL' | KotakK3FloorGroup)}
                    aria-label="Filter lantai Kotak K3"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    <option value="ALL">Semua Lantai ({sortedUnits.length})</option>
                    {activeFloors.map((fl) => {
                      const cnt = sortedUnits.filter((u) => u.lantai === fl).length;
                      return (
                        <option key={fl} value={fl}>
                          {fl} ({cnt})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <select
                    value={selectedBoxType}
                    onChange={(e) => setSelectedBoxType(e.target.value as 'ALL' | KotakK3BoxType)}
                    aria-label="Filter jenis kotak"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    <option value="ALL">Semua Jenis Box</option>
                    {KOTAK_K3_BOX_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <select
                    value={conditionFilter}
                    onChange={(e) => setConditionFilter(e.target.value as KotakK3ConditionFilter)}
                    aria-label="Filter kelengkapan kotak"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    <option value="ALL">Semua Kondisi</option>
                    <option value="COMPLETE">Lengkap &amp; Baik</option>
                    <option value="ATTENTION">Ada Item Kosong / Rusak</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Menampilkan{' '}
                  <strong className="font-mono text-slate-900 dark:text-white tabular-nums">
                    {filteredUnits.length}
                  </strong>{' '}
                  dari{' '}
                  <strong className="font-mono text-slate-900 dark:text-white tabular-nums">
                    {sortedUnits.length}
                  </strong>{' '}
                  Kotak Emergency
                </span>
                {(selectedFloor !== 'ALL' ||
                  selectedBoxType !== 'ALL' ||
                  conditionFilter !== 'ALL' ||
                  searchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFloor('ALL');
                      setSelectedBoxType('ALL');
                      setConditionFilter('ALL');
                      setSearchQuery('');
                    }}
                    className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}
              </div>
            </div>

            {/* Unified Single Inventory Table for All Kotak Emergency */}
            {filteredUnits.length === 0 ? (
              <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl py-12 px-4 text-center">
                <div className="max-w-sm mx-auto space-y-2">
                  <BriefcaseMedical className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Tidak ada Kotak Emergency ditemukan
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ubah kata kunci pencarian atau tambahkan unit Kotak Emergency baru.
                  </p>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="mt-2 min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Kotak Emergency</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      Data Inventaris Kotak Emergency — Mayapada Hospital Kuningan
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Klik baris atau tombol rincian untuk melihat daftar perlengkapan di dalam kotak
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {filteredUnits.length} unit · {filteredUnits.reduce((acc, u) => acc + u.items.reduce((s, it) => s + it.jumlah, 0), 0)} peralatan
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[880px] text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                        <th className="py-3 px-3 w-12 text-center">No</th>
                        <th className="py-3 px-3 w-40">Kode &amp; Barcode</th>
                        <th className="py-3 px-3">Lantai &amp; Posisi</th>
                        <th className="py-3 px-3 w-36">PIC</th>
                        <th className="py-3 px-3 w-40">Kelengkapan</th>
                        <th className="py-3 px-3 w-44">Ceklis Terakhir</th>
                        <th className="py-3 px-4 w-56 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredUnits.map((unit, rowIdx) => {
                        const totalQty = unit.items.reduce((acc, it) => acc + it.jumlah, 0);
                        const issueItems = unit.items.filter(
                          (it) => it.keterangan !== 'BAIK' || it.jumlah === 0
                        );
                        const issueFound = issueItems.length > 0;
                        const latest = getKotakK3LatestMonth(unit);
                        const isExpanded = expandedUnitId === unit.id;
                        const barcodeCode = getKotakK3BarcodeValue(unit);

                        return (
                          <Fragment key={unit.id}>
                            <tr
                              onClick={() =>
                                setExpandedUnitId((prev) => (prev === unit.id ? null : unit.id))
                              }
                              className={`transition-colors cursor-pointer ${
                                isExpanded
                                  ? 'bg-sky-50/60 dark:bg-sky-950/25'
                                  : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                              }`}
                            >
                              <td className="py-3 px-3 text-center font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  {isExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400 shrink-0" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  )}
                                  <span>{rowIdx + 1}</span>
                                </span>
                              </td>

                              <td className="py-3 px-3">
                                <p className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                                  {unit.nomor}
                                </p>
                                <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                  {barcodeCode}
                                </p>
                              </td>

                              <td className="py-3 px-3">
                                <p className="font-semibold text-slate-900 dark:text-white leading-snug">
                                  {unit.posisi}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  <span className="font-medium text-[#0054A6] dark:text-sky-400">
                                    {unit.lantai}
                                  </span>
                                  <span className="mx-1.5" aria-hidden="true">·</span>
                                  <span>{unit.jenisBox}</span>
                                </p>
                              </td>

                              <td className="py-3 px-3 text-slate-700 dark:text-slate-300 font-medium">
                                {unit.pic || 'Dedi Handoko'}
                              </td>

                              <td className="py-3 px-3">
                                <p className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                                  {unit.items.length} item · {totalQty} unit
                                </p>
                                <p
                                  className={`text-[11px] font-medium mt-0.5 ${
                                    issueFound
                                      ? 'text-amber-700 dark:text-amber-300'
                                      : 'text-emerald-700 dark:text-emerald-400'
                                  }`}
                                >
                                  {issueFound
                                    ? `${issueItems.length} item kosong/rusak`
                                    : 'Semua item baik'}
                                </p>
                              </td>

                              <td className="py-3 px-3">
                                {latest.month ? (
                                  <div>
                                    <p
                                      className={`font-semibold text-[11px] ${
                                        latest.hasIssue
                                          ? 'text-amber-700 dark:text-amber-300'
                                          : 'text-emerald-700 dark:text-emerald-400'
                                      }`}
                                    >
                                      {latest.month} {unit.year || new Date().getFullYear()} ·{' '}
                                      {latest.hasIssue ? 'Perlu Tindak Lanjut' : 'Baik'}
                                    </p>
                                    {unit.inspections?.[latest.month]?.tanggalInspeksi && (
                                      <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                        {unit.inspections[latest.month]?.tanggalInspeksi}
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                    Belum dicek
                                  </span>
                                )}
                              </td>

                              <td
                                className="py-3 px-4 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setInspectUnitId(unit.id)}
                                    className="h-8 px-2.5 rounded-lg bg-[#00A651]/12 hover:bg-[#00A651]/20 text-[#007A3D] dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                  >
                                    <ClipboardCheck className="w-3.5 h-3.5" />
                                    <span>Ceklis</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setQrUnitId(unit.id)}
                                    aria-label={`Label QR ${unit.nomor}`}
                                    className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0054A6] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                  >
                                    <QrCode className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                                    <span>QR</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(unit)}
                                    aria-label={`Edit ${unit.nomor}`}
                                    className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0054A6] text-slate-600 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr className="bg-slate-50/75 dark:bg-slate-900/50">
                                <td colSpan={7} className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800">
                                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                                    <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                                      Rincian Isi {unit.nomor} — {unit.lantai} ({unit.posisi})
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => setInspectUnitId(unit.id)}
                                      className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                                    >
                                      Buka Kartu Pemeriksaan 12 Bulan →
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 text-xs">
                                    {unit.items.map((item, idx) => {
                                      const badge = getConditionBadge(item.keterangan, item.jumlah);
                                      return (
                                        <div
                                          key={item.id}
                                          className="flex items-center justify-between gap-2 py-1 border-b border-slate-200/70 dark:border-slate-800/80 last:border-b-0"
                                        >
                                          <span className="text-slate-700 dark:text-slate-200 truncate">
                                            <span className="font-mono text-[10px] text-slate-400 mr-1.5 tabular-nums">
                                              {idx + 1}.
                                            </span>
                                            {item.jenisAlat}
                                          </span>
                                          <span className="shrink-0 font-mono text-[11px] tabular-nums flex items-center gap-2">
                                            <strong className="text-slate-900 dark:text-white">
                                              {item.jumlah} pcs
                                            </strong>
                                            <span
                                              className={`font-sans text-[10px] font-semibold ${
                                                badge.label === 'BAIK'
                                                  ? 'text-emerald-700 dark:text-emerald-400'
                                                  : badge.label === 'RUSAK'
                                                    ? 'text-red-700 dark:text-red-400'
                                                    : 'text-amber-700 dark:text-amber-300'
                                              }`}
                                            >
                                              {badge.label}
                                            </span>
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                  {unit.keterangan && (
                                    <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                                      Catatan: {unit.keterangan}
                                    </p>
                                  )}
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* REKAPITULASI TOTAL PERALATAN TAB */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 min-w-0 overflow-hidden bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
              <div className="mb-4">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Sebaran Unit Peralatan Per Lantai
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Total unit peralatan tanggap darurat yang tersedia pada setiap lantai MHKN
                </p>
              </div>
              <div className="h-[340px] w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={floorChartData}
                    margin={{ top: 10, right: 12, left: -10, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fill: chartTickColor, fontSize: 11 }}
                      axisLine={{ stroke: chartGridColor }}
                      tickLine={false}
                      interval={0}
                      angle={-30}
                      textAnchor="end"
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: chartTickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      formatter={(val: unknown) => [`${val} unit alat`, 'Total Peralatan']}
                      labelFormatter={(label: unknown) => {
                        const found = floorChartData.find((d) => d.shortLabel === label);
                        return found ? `${found.floor} (${found.boxes} Kotak K3)` : String(label);
                      }}
                    />
                    <Bar dataKey="totalQty" name="Total Peralatan" radius={[6, 6, 0, 0]} maxBarSize={36}>
                      {floorChartData.map((entry, idx) => (
                        <Cell
                          key={entry.floor}
                          fill={idx % 2 === 0 ? '#0054A6' : '#00A651'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    Rekapitulasi Total Peralatan Kotak K3
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Klik baris peralatan untuk memfilter Kotak K3 yang menyimpan alat tersebut
                  </p>
                </div>
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-sky-50 dark:bg-sky-950/60 text-[#0054A6] dark:text-sky-300 tabular-nums shrink-0">
                  {stats.totalEquipmentQty} Unit
                </span>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0F2C59] text-white text-[11px] font-semibold uppercase tracking-wide">
                      <th className="py-3 px-4 w-12 text-center">NO</th>
                      <th className="py-3 px-3">JENIS PERALATAN</th>
                      <th className="py-3 px-3 text-center">TERSEDIA DI</th>
                      <th className="py-3 px-3 text-center">STATUS</th>
                      <th className="py-3 px-4 text-right">JUMLAH TOTAL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {equipmentSummary.map((row, idx) => (
                      <tr
                        key={row.jenisAlat}
                        onClick={() => {
                          setSearchQuery(row.jenisAlat);
                          setSelectedFloor('ALL');
                          setSelectedBoxType('ALL');
                          setConditionFilter('ALL');
                          setActiveTab('inventory');
                        }}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                      >
                        <td className="py-2.5 px-4 text-center font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                          {row.jenisAlat}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                          {row.boxCount} box
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {row.issueCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
                              <AlertTriangle className="w-3 h-3" />
                              <span>{row.issueCount} kosong/rusak</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Baik</span>
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
                          {row.totalJumlah}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-sky-50/70 dark:bg-slate-900 font-bold border-t-2 border-[#0054A6]/30">
                      <td colSpan={2} className="py-3 px-4 text-slate-900 dark:text-white">
                        TOTAL KESELURUHAN PERALATAN
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-slate-700 dark:text-slate-200 tabular-nums">
                        {stats.totalBoxes} box
                      </td>
                      <td className="py-3 px-3 text-center text-slate-500 dark:text-slate-400">
                        {equipmentSummary.length} jenis
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-white tabular-nums">
                        {stats.totalEquipmentQty}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* CREATE / EDIT KOTAK K3 MODAL */}
        {modalMode !== 'closed' && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={modalMode === 'create' ? 'Tambah Kotak K3 Baru' : 'Edit Data Kotak K3'}
          >
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl my-auto overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    Inventaris Kotak K3 · Mayapada Hospital Kuningan (MHKN)
                  </p>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    {modalMode === 'create'
                      ? 'Tambah Kotak K3 Baru'
                      : `Edit Kotak K3 ${editingUnit?.nomor}`}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModalMode('closed');
                    setConfirmDelete(false);
                  }}
                  aria-label="Tutup modal"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveForm} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                {formError && (
                  <p className="text-xs font-medium text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 rounded-lg px-3.5 py-2.5">
                    {formError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Nomor Kotak K3 *
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.nomor}
                      onChange={(e) => setFormState((f) => ({ ...f, nomor: e.target.value }))}
                      placeholder="Contoh: KK3-L10-18"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Lantai / Area *
                    </label>
                    <select
                      value={formState.lantai}
                      onChange={(e) =>
                        setFormState((f) => ({ ...f, lantai: e.target.value as KotakK3FloorGroup }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    >
                      {KOTAK_K3_FLOORS_ORDER.map((fl) => (
                        <option key={fl} value={fl}>
                          {fl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Jenis Box *
                    </label>
                    <select
                      value={formState.jenisBox}
                      onChange={(e) =>
                        setFormState((f) => ({ ...f, jenisBox: e.target.value as KotakK3BoxType }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    >
                      {KOTAK_K3_BOX_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {bt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Posisi / Ruangan *
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.posisi}
                      onChange={(e) => setFormState((f) => ({ ...f, posisi: e.target.value }))}
                      placeholder="Contoh: KORIDOR BARAT / POSKO SECURITY / RUANG GENSET"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      PIC
                    </label>
                    <input
                      type="text"
                      value={formState.pic}
                      onChange={(e) => setFormState((f) => ({ ...f, pic: e.target.value }))}
                      placeholder="Dedi Handoko"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                </div>

                {/* Dynamic Equipment Items Editor */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3 bg-slate-50/60 dark:bg-slate-900/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                        <span>Daftar Peralatan di Dalam Kotak ({formState.items.length} baris)</span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Atur jenis alat, kondisi (BAIK / RUSAK / KOSONG), dan jumlah unit.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddItemRow}
                      className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Alat</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {formState.items.map((item, idx) => (
                      <div
                        key={item.id}
                        className="grid grid-cols-12 gap-2 items-center bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-lg p-2"
                      >
                        <div className="col-span-1 text-center font-mono text-[11px] text-slate-400 tabular-nums">
                          {idx + 1}
                        </div>
                        <div className="col-span-11 sm:col-span-5">
                          <input
                            type="text"
                            value={item.jenisAlat}
                            onChange={(e) =>
                              handleUpdateItemRow(item.id, { jenisAlat: e.target.value })
                            }
                            placeholder="Nama alat (mis. HELM SAFETY)"
                            className="w-full h-9 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                          />
                        </div>
                        <div className="col-span-6 sm:col-span-3">
                          <select
                            value={item.keterangan}
                            onChange={(e) =>
                              handleUpdateItemRow(item.id, {
                                keterangan: e.target.value as KotakK3ItemCondition,
                              })
                            }
                            aria-label="Kondisi alat"
                            className="w-full h-9 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                          >
                            {KOTAK_K3_ITEM_CONDITIONS.map((cond) => (
                              <option key={cond} value={cond}>
                                {cond}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-span-4 sm:col-span-2">
                          <input
                            type="number"
                            min={0}
                            max={999}
                            value={item.jumlah}
                            onChange={(e) =>
                              handleUpdateItemRow(item.id, { jumlah: e.target.value })
                            }
                            aria-label="Jumlah alat"
                            className="w-full h-9 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(item.id)}
                            disabled={formState.items.length <= 1}
                            aria-label="Hapus baris alat"
                            className="p-1.5 rounded-md text-slate-400 hover:text-[#0054A6] dark:hover:text-sky-300 hover:bg-[#EFF6FC] dark:hover:bg-sky-950/50 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Catatan Tambahan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={formState.keterangan}
                    onChange={(e) => setFormState((f) => ({ ...f, keterangan: e.target.value }))}
                    placeholder="Contoh: Segel kotak utuh, perlu pengisian ulang Fire Blanket"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>

                {/* Footer Buttons */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    {modalMode === 'edit' && user.role === 'ADMIN' && (
                      confirmDelete ? (
                        <div className="inline-flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#0054A6] dark:text-sky-300">
                            Hapus {editingUnit?.nomor}?
                          </span>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={handleDeleteUnit}
                            className="h-9 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(true)}
                          className="h-9 px-3 rounded-lg border border-[#B8D4EE] dark:border-sky-800 text-[#0054A6] dark:text-sky-300 hover:bg-[#EFF6FC] dark:hover:bg-sky-950/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus Kotak</span>
                        </button>
                      )
                    )}
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setModalMode('closed');
                        setConfirmDelete(false);
                      }}
                      className="h-10 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="h-10 px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <span>{saving ? 'Menyimpan...' : modalMode === 'create' ? 'Simpan Kotak K3' : 'Simpan Perubahan'}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* Square QR Code Label Modal */}
        <KotakK3BarcodeLabelModal
          unit={qrUnit}
          onClose={() => setQrUnitId(null)}
          onOpenInspectionCard={(u) => setInspectUnitId(u.id)}
        />

        {/* Emergency Box Inspection Card Modal (MHKN/K3/030/2025-00 + 9-Item Equipment List) */}
        <KotakK3InspectionCardModal
          unit={inspectUnit}
          user={user}
          onClose={() => setInspectUnitId(null)}
          onSaveInspection={async (unitId, payload) => {
            if (onSaveKotakK3Inspection) {
              await onSaveKotakK3Inspection(unitId, payload);
            }
          }}
          onOpenBarcodeLabel={(u) => {
            setInspectUnitId(null);
            setQrUnitId(u.id);
          }}
          onExportCard={(u) =>
            onOpenPrintReport(buildKotakK3InspectionCardReport(u, user.name))
          }
        />

        {/* Batch Printable QR Sticker Sheet Modal */}
        {batchQrOpen && (
          <>
            <div
              className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-label="Cetak Massal Label QR Kotak Emergency"
            >
              <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl max-h-[92vh] shadow-2xl overflow-hidden flex flex-col">
                <div className="no-print px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-900/70">
                  <div>
                    <p className="text-xs font-semibold text-[#B45309] dark:text-amber-400">
                      Barcode · Kotak Emergency ({KOTAK_K3_CHECKLIST_DOC_CODE})
                    </p>
                    <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                      Lembar Cetak Barcode QR ({filteredUnits.length} Kotak Emergency)
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      disabled={loadingBatchQr}
                      className="h-9 px-3.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Cetak Semua Kartu</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBatchQrOpen(false)}
                      aria-label="Tutup lembar cetak QR"
                      className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-4 sm:p-5 overflow-y-auto bg-slate-50/50 dark:bg-slate-950/30">
                  {loadingBatchQr ? (
                    <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                      Menyiapkan Barcode QR untuk {filteredUnits.length} Kotak Emergency...
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredUnits.map((unit) => {
                        const code = getKotakK3BarcodeValue(unit);
                        const dataUrl = batchQrMap[unit.id];
                        return (
                          <div
                            key={unit.id}
                            className="barcode-a4-print-card a6-mika-print-card bg-white text-slate-900 border-2 border-slate-300 rounded-xl overflow-hidden break-inside-avoid shadow-xs flex flex-col aspect-[210/297]"
                          >
                            <div className="barcode-a4-header bg-gradient-to-r from-[#B45309] via-[#D97706] to-[#00356B] text-white px-3.5 pt-2.5 pb-2.5 space-y-2">
                              <div className="barcode-a4-logo-row flex items-center justify-between gap-2 pb-1.5 border-b border-white/20">
                                <img
                                  src={OFFICIAL_MAYAPADA_DARK_LOGO_URL}
                                  alt="Logo Mayapada Hospital"
                                  className="barcode-a4-logo-mayapada h-6 w-auto max-w-[125px] object-contain"
                                />
                                <K3LogoMark white className="barcode-a4-logo-k3 w-7 h-7 shrink-0" />
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="barcode-a4-title text-[10.5px] font-bold tracking-wide uppercase leading-tight break-words">
                                  KOTAK EMERGENCY · MHKN
                                </span>
                                <span className="barcode-a4-badge font-mono text-[9px] font-semibold opacity-95 shrink-0">
                                  {KOTAK_K3_CHECKLIST_DOC_CODE}
                                </span>
                              </div>
                            </div>
                            <div className="barcode-a4-body p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                              <div className="barcode-a4-qr-section flex flex-col items-center justify-center flex-1">
                                <div className="barcode-a4-qr-frame border border-slate-200 rounded-xl p-2 bg-white">
                                  {dataUrl ? (
                                    <img
                                      src={dataUrl}
                                      alt={`QR ${unit.nomor}`}
                                      className="barcode-a4-qr-img w-44 h-44 object-contain"
                                    />
                                  ) : (
                                    <QrCode className="w-16 h-16 text-slate-300" />
                                  )}
                                </div>
                                <p className="barcode-a4-code-pill font-mono text-[10.5px] font-bold text-slate-800 bg-slate-100 border border-slate-200 rounded px-2 py-0.5 mt-1.5 break-all text-center">
                                  {code}
                                </p>
                              </div>
                              <div className="barcode-a4-info border-t border-slate-200 pt-2 space-y-0.5">
                                <p className="barcode-a4-unit-code font-mono text-base font-bold text-slate-900 leading-tight break-words">
                                  {unit.nomor}
                                </p>
                                <p className="barcode-a4-location text-[11px] font-bold text-[#00356B] leading-snug break-words">
                                  {unit.lantai} · {unit.posisi}
                                </p>
                                <p className="barcode-a4-meta-value text-[10px] text-slate-600 leading-snug break-words">
                                  PIC: <span className="font-semibold">{unit.pic || 'Dedi Handoko'}</span>
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <BarcodePrintPortal active={!loadingBatchQr}>
              {filteredUnits.map((unit) => {
                const code = getKotakK3BarcodeValue(unit);
                const dataUrl = batchQrMap[unit.id];
                return (
                  <div key={unit.id} className="barcode-print-page">
                    <div className="barcode-a4-print-card a6-mika-print-card bg-white text-slate-900 border-2 border-slate-300 rounded-xl overflow-hidden flex flex-col">
                      <div className="barcode-a4-header bg-gradient-to-r from-[#B45309] via-[#D97706] to-[#00356B] text-white px-3.5 pt-2.5 pb-2.5 space-y-2">
                        <div className="barcode-a4-logo-row flex items-center justify-between gap-2 pb-1.5 border-b border-white/20">
                          <img
                            src={OFFICIAL_MAYAPADA_DARK_LOGO_URL}
                            alt="Logo Mayapada Hospital"
                            className="barcode-a4-logo-mayapada h-6 w-auto max-w-[125px] object-contain"
                          />
                          <K3LogoMark white className="barcode-a4-logo-k3 w-7 h-7 shrink-0" />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="barcode-a4-title text-[10.5px] font-bold tracking-wide uppercase leading-tight break-words">
                            KOTAK EMERGENCY · MHKN
                          </span>
                          <span className="barcode-a4-badge font-mono text-[9px] font-semibold opacity-95 shrink-0">
                            {KOTAK_K3_CHECKLIST_DOC_CODE}
                          </span>
                        </div>
                      </div>
                      <div className="barcode-a4-body p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                        <div className="barcode-a4-qr-section flex flex-col items-center justify-center flex-1">
                          <div className="barcode-a4-qr-frame border border-slate-200 rounded-xl p-2 bg-white">
                            {dataUrl ? (
                              <img
                                src={dataUrl}
                                alt={`QR ${unit.nomor}`}
                                className="barcode-a4-qr-img w-44 h-44 object-contain"
                              />
                            ) : (
                              <QrCode className="w-16 h-16 text-slate-300" />
                            )}
                          </div>
                          <p className="barcode-a4-code-pill font-mono text-[10.5px] font-bold text-slate-800 bg-slate-100 border border-slate-200 rounded px-2 py-0.5 mt-1.5 break-all text-center">
                            {code}
                          </p>
                        </div>
                        <div className="barcode-a4-info border-t border-slate-200 pt-2 space-y-0.5">
                          <p className="barcode-a4-unit-code font-mono text-base font-bold text-slate-900 leading-tight break-words">
                            {unit.nomor}
                          </p>
                          <p className="barcode-a4-location text-[11px] font-bold text-[#00356B] leading-snug break-words">
                            {unit.lantai} · {unit.posisi}
                          </p>
                          <p className="barcode-a4-meta-value text-[10px] text-slate-600 leading-snug break-words">
                            PIC: <span className="font-semibold">{unit.pic || 'Dedi Handoko'}</span>
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </BarcodePrintPortal>
          </>
        )}
      </div>
    );
  }
);
