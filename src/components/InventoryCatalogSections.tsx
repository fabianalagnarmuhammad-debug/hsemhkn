import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  Barcode,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileDown,
  FlaskConical,
  HeartPulse,
  Info,
  PackageCheck,
  Paperclip,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { clearFormDraft } from '../utils/formDraft';
import {
  B3_HAZARD_CLASSES,
  B3_OFFICIAL_KESLING_EXT,
  B3_OFFICIAL_UPDATE_NOTE,
  B3_STOCK_UNITS,
  GHS_PICTOGRAM_META,
  INVENTORY_B3_SUBCATEGORY,
  INVENTORY_SPILLKIT_SUBCATEGORY,
  INVENTORY_UNITS_LOCATIONS,
  OFFICIAL_B3_UNIT_LIST,
  SPILL_KIT_CARD_DOC_CODE,
  SPILL_KIT_STANDARD_CONTENTS,
  SPILL_KIT_TYPES,
  buildInventoryMonitoringRows,
  canonicalizeB3MaterialName,
  createSpillKitBoxContents,
  isB3InventoryRecord,
  isSpillKitInventoryRecord,
} from '../data/inventoryConfig';
import type {
  GhsPictogramKey,
  HseRecord,
  RecordStatus,
  ReportAttachment,
  RiskLevel,
  SessionUser,
  SpillKitBoxContentItem,
} from '../types/hse';
import {
  buildB3InventoryReport,
  buildSpillKitBoxContentsReport,
  buildSpillKitInventoryReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import { getSpillKitBarcodeValue } from '../utils/spillKitBarcode';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface InventorySectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface CatalogSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onStartChecklistForItem: (inventoryRecord: HseRecord) => void;
  onOpenPrintReport: (report: PrintableReportData) => void;
  onOpenBarcodeLabel?: (record: HseRecord) => void;
  onOpenBarcodeScanner?: () => void;
  onOpenBatchBarcodeExport?: () => void;
}

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

const SELECTABLE_GHS_KEYS: GhsPictogramKey[] = [
  'exclamation',
  'flame',
  'corrosion',
  'environment',
  'health',
  'skull',
  'gas_cylinder',
  'oxidizer',
  'none',
];

function GhsDiamondIcon({
  pictogram,
  size = 28,
}: {
  pictogram: GhsPictogramKey;
  size?: number;
}) {
  const meta = GHS_PICTOGRAM_META[pictogram] ?? GHS_PICTOGRAM_META.none;
  if (pictogram === 'none') {
    return (
      <span
        title={`${meta.label}`}
        className="inline-flex items-center justify-center px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70"
      >
        Non-Bahaya
      </span>
    );
  }

  return (
    <span
      title={`${meta.code} — ${meta.label}`}
      className="inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        aria-label={meta.label}
        className="drop-shadow-xs"
      >
        <polygon
          points="32,4 60,32 32,60 4,32"
          fill="#FFFFFF"
          stroke="#DC2626"
          strokeWidth="5"
          strokeLinejoin="miter"
        />
        {pictogram === 'exclamation' && (
          <g fill="#0F172A">
            <rect x="29.5" y="18" width="5" height="19" rx="2.5" />
            <circle cx="32" cy="43.5" r="3" />
          </g>
        )}
        {pictogram === 'flame' && (
          <g fill="#0F172A">
            <path d="M33 17c-1 6-6 9-6 15 0 3 2 5 4 6-1-3 1-6 3-8 1 4 4 6 3 10 3-2 5-6 4-11-1-5-5-8-8-12z" />
            <rect x="20" y="42" width="24" height="2.8" rx="1" />
          </g>
        )}
        {pictogram === 'corrosion' && (
          <g fill="#0F172A">
            <path d="M21 21l8 5-2 3-8-5z" />
            <path d="M43 21l-8 5 2 3 8-5z" />
            <circle cx="25" cy="33" r="1.8" />
            <circle cx="39" cy="33" r="1.8" />
            <rect x="17" y="39" width="12" height="4" rx="1" />
            <path d="M35 39h11c1.5 0 2 1 2 2v2H34v-2c0-1 .5-2 1-2z" />
          </g>
        )}
        {pictogram === 'environment' && (
          <g fill="#0F172A">
            <path d="M27 20l2 14h-3l1-14zm0 5l-5-4-1 1.5 6 4.5zm1 2l5-4 1 1.5-6 4.5z" />
            <path d="M18 39c6-2 14-2 28 0v4H18z" />
            <ellipse cx="38" cy="35" rx="5.5" ry="2.6" />
            <polygon points="43,35 47,32.5 47,37.5" />
          </g>
        )}
        {pictogram === 'health' && (
          <g fill="#0F172A">
            <circle cx="32" cy="21" r="4" />
            <path d="M22 44c0-7 4-12 10-12s10 5 10 12H22z" />
            <polygon
              points="32,27 33.8,31.2 38.2,30 35,33.5 38.5,37 33.8,36.2 32,40.5 30.2,36.2 25.5,37 29,33.5 25.8,30 30.2,31.2"
              fill="#FFFFFF"
            />
          </g>
        )}
        {pictogram === 'skull' && (
          <g fill="#0F172A">
            <circle cx="32" cy="27" r="7.5" />
            <rect x="28.5" y="33" width="7" height="4" rx="1" />
            <circle cx="29.3" cy="26.5" r="1.7" fill="#FFFFFF" />
            <circle cx="34.7" cy="26.5" r="1.7" fill="#FFFFFF" />
            <line x1="21" y1="36" x2="43" y2="45" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="43" y1="36" x2="21" y2="45" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        )}
        {pictogram === 'gas_cylinder' && (
          <g fill="#0F172A" transform="rotate(-38 32 32)">
            <rect x="19" y="27.5" width="23" height="9" rx="4.5" />
            <rect x="42" y="30" width="4" height="4" rx="1" />
          </g>
        )}
        {pictogram === 'oxidizer' && (
          <g fill="none" stroke="#0F172A" strokeWidth="2.5">
            <circle cx="32" cy="36" r="6" />
            <path
              d="M32 17c-1 4-4 6-4 9a4 4 0 0 0 8 0c0-3-2-5-4-9z"
              fill="#0F172A"
              stroke="none"
            />
            <line x1="21" y1="45" x2="43" y2="45" strokeLinecap="round" />
          </g>
        )}
      </svg>
    </span>
  );
}

/**
 * Nilai tanggal untuk saringan Tahun+Bulan inventaris: masa berlaku /
 * kedaluwarsa barang (expiryDate, mis. "Des 2028"), jatuh kembali ke
 * dueDate lalu tanggal record bila masa berlaku kosong.
 */
function inventoryExpiryDateValue(rec: HseRecord): string {
  const expiry = rec.inventoryData?.expiryDate?.trim();
  if (expiry && expiry !== '-') return expiry;
  return rec.dueDate ?? rec.date;
}

function isExpiryNeedsReview(expiry?: string): boolean {
  if (!expiry) return false;
  const normalized = expiry.trim().toLowerCase();
  if (!normalized || normalized === '-') return false;
  return normalized.includes('feb 2026') || normalized.includes('2025') || normalized.includes('jan 2026');
}

// ============================================================================
// 1. INVENTARIS B3 (BAHAN BERBAHAYA & BERACUN — FORMAT RESMI MHKN 2026)
// ============================================================================
export const B3InventorySection = forwardRef<InventorySectionHandle, CatalogSectionProps>(
  function B3InventorySection(
    {
      user,
      theme,
      records,
      onCreateRecord,
      onDeleteRecord,
      onVerifyRecord,
      onStartChecklistForItem,
      onOpenPrintReport,
    },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const unitOrderIndex = useMemo(() => {
      const map = new Map<string, number>();
      OFFICIAL_B3_UNIT_LIST.forEach((u, idx) => map.set(u, idx));
      return map;
    }, []);

    const b3Records = useMemo(
      () =>
        records
          .filter(isB3InventoryRecord)
          .sort((a, b) => {
            const idxA = unitOrderIndex.get(a.location) ?? 999;
            const idxB = unitOrderIndex.get(b.location) ?? 999;
            if (idxA !== idxB) return idxA - idxB;
            return a.id.localeCompare(b.id, undefined, { numeric: true });
          }),
      [records, unitOrderIndex]
    );

    const monitoringMap = useMemo(() => {
      const rows = buildInventoryMonitoringRows(records);
      return new Map(rows.map((r) => [r.inventoryRecord.id, r]));
    }, [records]);

    const unitOptions = useMemo(() => {
      const countMap = new Map<string, number>();
      for (const rec of b3Records) {
        countMap.set(rec.location, (countMap.get(rec.location) ?? 0) + 1);
      }
      const ordered: Array<{ unit: string; count: number }> = [];
      const seen = new Set<string>();
      for (const u of OFFICIAL_B3_UNIT_LIST) {
        if (countMap.has(u)) {
          ordered.push({ unit: u, count: countMap.get(u)! });
          seen.add(u);
        }
      }
      for (const [unit, count] of countMap.entries()) {
        if (!seen.has(unit)) {
          ordered.push({ unit, count });
        }
      }
      return ordered;
    }, [b3Records]);

    const [searchQuery, setSearchQuery] = useState('');
    const [unitFilter, setUnitFilter] = useState<string>('ALL');
    const [hazardFilter, setHazardFilter] = useState<string>('ALL');
    const [pageSize, setPageSize] = useState<number>(50);
    const [currentPage, setCurrentPage] = useState<number>(1);

    // Create B3 modal
    const [formOpen, setFormOpen] = useState(false);
    const [assetCode, setAssetCode] = useState('');
    const [b3Category, setB3Category] = useState('KIMIA (CHEMICAL)');
    const [itemName, setItemName] = useState('');
    const [activeIngredient, setActiveIngredient] = useState('');
    const [usage, setUsage] = useState('');
    const [ghsPictograms, setGhsPictograms] = useState<GhsPictogramKey[]>(['exclamation']);
    const [hazardProperties, setHazardProperties] = useState('Iritasi');
    const [hazardClass, setHazardClass] = useState<string>(B3_HAZARD_CLASSES[0]);
    const [physicalForm, setPhysicalForm] = useState<'Cair' | 'Padat' | 'Gas'>('Cair');
    const [stockQty, setStockQty] = useState('1');
    const [stockUnit, setStockUnit] = useState<string>('Deligen');
    const [location, setLocation] = useState<string>(INVENTORY_UNITS_LOCATIONS[0]);
    const [customLocation, setCustomLocation] = useState('');
    const [storageContainer, setStorageContainer] = useState('Lemari B3 Berventilasi + Secondary Containment');
    const [labelStatus, setLabelStatus] = useState<'Lengkap' | 'Perlu Penggantian' | 'Tidak Ada'>('Lengkap');
    const [msdsStatus, setMsdsStatus] = useState<'Tersedia & Mutakhir' | 'Perlu Pembaruan' | 'Belum Ada'>('Tersedia & Mutakhir');
    const [expiryDate, setExpiryDate] = useState('Des 2028');
    const [ppeRequirements, setPpeRequirements] = useState(
      'Masker, sarung tangan karet/nitril, kacamata pelindung (goggles), apron bila diperlukan'
    );
    const [firstAidMeasures, setFirstAidMeasures] = useState(
      'Terhirup: pindahkan ke udara segar. Mata/Kulit: bilas air mengalir minimal 15 menit. Tertelan: jangan memaksa muntah, segera cari pertolongan medis.'
    );
    const [pic, setPic] = useState(user.name);
    const [notes, setNotes] = useState('');
    const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Inspect modal
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);

    // Hapus data tersimpan (pop-up konfirmasi)
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const handleConfirmDelete = async () => {
      if (!deleteTarget || !onDeleteRecord) return;
      setDeleting(true);
      setDeleteError(null);
      try {
        await onDeleteRecord(deleteTarget.id);
        clearFormDraft(
          `mhkn_hse_record_draft_v1:${deleteTarget.moduleId}:verifikasi:${deleteTarget.id}`
        );
        if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
        setDeleteTarget(null);
      } catch (err) {
        setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
        setDeleteTarget(null);
      } finally {
        setDeleting(false);
      }
    };

    const summary = useMemo(() => {
      const reviewCount = b3Records.filter(
        (r) =>
          isExpiryNeedsReview(r.inventoryData?.expiryDate) ||
          r.inventoryData?.msdsStatus !== 'Tersedia & Mutakhir' ||
          r.inventoryData?.labelStatus !== 'Lengkap'
      ).length;
      const activeCount = b3Records.length - reviewCount;
      const inspected = b3Records.filter(
        (r) => Boolean(monitoringMap.get(r.id)?.latestChecklist)
      ).length;
      return {
        total: b3Records.length,
        unitCount: unitOptions.length,
        activeCount,
        reviewCount,
        inspected,
      };
    }, [b3Records, monitoringMap, unitOptions.length]);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return b3Records.filter((rec) => {
        if (unitFilter !== 'ALL' && rec.location !== unitFilter) {
          return false;
        }
        if (hazardFilter !== 'ALL' && rec.inventoryData?.hazardClass !== hazardFilter) {
          return false;
        }
        if (!q) return true;
        const d = rec.inventoryData;
        return [
          rec.code,
          d?.assetCode ?? '',
          d?.itemName ?? rec.title,
          d?.activeIngredient ?? '',
          d?.usage ?? '',
          d?.hazardProperties ?? '',
          d?.hazardClass ?? '',
          rec.location,
          d?.expiryDate ?? '',
          d?.ppeRequirements ?? '',
          d?.firstAidMeasures ?? '',
          rec.pic,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [b3Records, hazardFilter, searchQuery, unitFilter]);

    // Saringan Tahun+Bulan tampilan berdasarkan masa berlaku bahan;
    // ekspor tetap memakai filteredRecords (pencarian/unit/klasifikasi).
    const ym = useYearMonthFilter(filteredRecords, inventoryExpiryDateValue);
    const visibleRecords = ym.filtered;

    const totalPages = pageSize <= 0 ? 1 : Math.max(1, Math.ceil(visibleRecords.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedRecords = useMemo(() => {
      if (pageSize <= 0) return visibleRecords;
      const start = (safePage - 1) * pageSize;
      return visibleRecords.slice(start, start + pageSize);
    }, [visibleRecords, pageSize, safePage]);

    const resetForm = () => {
      const nextNum = String(b3Records.length + 1).padStart(3, '0');
      setAssetCode(`MHKN-B3-NEW-${nextNum}`);
      setB3Category('KIMIA (CHEMICAL)');
      setItemName('');
      setActiveIngredient('');
      setUsage('');
      setGhsPictograms(['exclamation']);
      setHazardProperties('Iritasi');
      setHazardClass(B3_HAZARD_CLASSES[0]);
      setPhysicalForm('Cair');
      setStockQty('1');
      setStockUnit('Deligen');
      setLocation(unitFilter !== 'ALL' ? unitFilter : INVENTORY_UNITS_LOCATIONS[0]);
      setCustomLocation('');
      setStorageContainer('Lemari B3 Berventilasi + Secondary Containment');
      setLabelStatus('Lengkap');
      setMsdsStatus('Tersedia & Mutakhir');
      setExpiryDate('Des 2028');
      setPpeRequirements(
        'Masker, sarung tangan karet/nitril, kacamata pelindung (goggles), apron bila diperlukan'
      );
      setFirstAidMeasures(
        'Terhirup: pindahkan ke udara segar. Mata/Kulit: bilas air mengalir minimal 15 menit. Tertelan: jangan memaksa muntah, segera cari pertolongan medis.'
      );
      setPic(user.name);
      setNotes('');
      setAttachment(undefined);
      setFormError('');
    };

    const toggleGhs = (key: GhsPictogramKey) => {
      setGhsPictograms((prev) => {
        if (key === 'none') {
          return ['none'];
        }
        const withoutNone = prev.filter((k) => k !== 'none');
        if (withoutNone.includes(key)) {
          const next = withoutNone.filter((k) => k !== key);
          return next.length > 0 ? next : ['none'];
        }
        return [...withoutNone, key];
      });
    };

    const openCreate = () => {
      resetForm();
      setFormOpen(true);
    };

    const handleExport = () => {
      onOpenPrintReport(
        buildB3InventoryReport(
          filteredRecords,
          user.name,
          unitFilter === 'ALL' ? undefined : unitFilter
        )
      );
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: openCreate,
      openExportReport: handleExport,
    }));

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFormError('Ukuran dokumen MSDS maksimal 4 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachment({
            fileName: file.name,
            mimeType: file.type || 'application/pdf',
            sizeBytes: file.size,
            uploadedAt: new Date().toISOString(),
            dataUrl: reader.result,
          });
          setFormError('');
        }
      };
      reader.readAsDataURL(file);
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      const resolvedLocation =
        location === '__CUSTOM__' ? customLocation.trim() : location.trim();
      if (!itemName.trim() || !assetCode.trim() || !resolvedLocation) {
        setFormError('Kode B3, nama bahan B3, dan unit/lokasi wajib diisi.');
        return;
      }
      const hasGap =
        labelStatus !== 'Lengkap' ||
        msdsStatus !== 'Tersedia & Mutakhir' ||
        isExpiryNeedsReview(expiryDate);
      const riskLevel: RiskLevel =
        ghsPictograms.includes('skull') ||
        ghsPictograms.includes('health') ||
        ghsPictograms.includes('flame') ||
        ghsPictograms.includes('corrosion')
          ? 'Tinggi'
          : ghsPictograms.includes('none')
            ? 'Rendah'
            : 'Sedang';
      setSubmitting(true);
      setFormError('');
      const canonicalItemName = canonicalizeB3MaterialName(itemName.trim());
      try {
        await onCreateRecord({
          moduleId: 'ling_inventaris',
          subCategory: INVENTORY_B3_SUBCATEGORY,
          title: `${canonicalItemName} — ${resolvedLocation}`,
          reportTitle: `Daftar B3 MHKN 2026 — ${canonicalItemName} (${resolvedLocation})`,
          location: resolvedLocation,
          date: new Date().toISOString().slice(0, 10),
          dueDate: expiryDate.trim() || undefined,
          status: hasGap ? 'Perlu Tindak Lanjut' : 'Sesuai',
          riskLevel,
          pic: pic.trim() || user.name,
          documentRef: assetCode.trim().toUpperCase(),
          numericValue: Number(stockQty) || 0,
          numericUnit: stockUnit.trim() || 'Deligen',
          notes:
            notes.trim() ||
            `Kategori ${b3Category}. Kegunaan: ${usage.trim() || '-'}. Masa berlaku: ${expiryDate.trim() || '-'}.`,
          attachment,
          inventoryData: {
            kind: 'inventory_b3',
            category: 'B3',
            b3Category: b3Category.trim() || 'KIMIA (CHEMICAL)',
            assetCode: assetCode.trim().toUpperCase(),
            itemName: canonicalItemName,
            unitLocation: resolvedLocation,
            activeIngredient: activeIngredient.trim() || undefined,
            usage: usage.trim() || undefined,
            ghsPictograms,
            hazardProperties: hazardProperties.trim() || undefined,
            hazardClass,
            physicalForm,
            stockQty: Number(stockQty) || 0,
            stockUnit: stockUnit.trim() || 'Deligen',
            storageContainer: storageContainer.trim(),
            labelStatus,
            msdsStatus,
            expiryDate: expiryDate.trim() || '-',
            ppeRequirements: ppeRequirements.trim() || undefined,
            firstAidMeasures: firstAidMeasures.trim() || undefined,
          },
        });
        setFormOpen(false);
        resetForm();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan inventaris B3.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleVerify = async (status: RecordStatus) => {
      if (!inspectRecord) return;
      setVerifying(true);
      try {
        await onVerifyRecord(
          inspectRecord.id,
          status,
          verifyNote.trim() || `Verifikasi Inventaris B3 oleh ${user.name}`
        );
        setInspectRecord(null);
        setVerifyNote('');
      } finally {
        setVerifying(false);
      }
    };

    const surface = isDark
      ? 'bg-slate-900 border-slate-800 text-slate-100'
      : 'bg-white border-slate-200 text-slate-900';
    const subtleSurface = isDark
      ? 'bg-slate-800/60 border-slate-700/80'
      : 'bg-slate-50 border-slate-200/80';
    const inputClass =
      'w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';

    return (
      <div className="space-y-4">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total Item B3 {unitFilter !== 'ALL' ? '(Filter Unit)' : 'MHKN 2026'}
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
              {filteredRecords.length}
              {filteredRecords.length !== summary.total && (
                <span className="text-xs font-normal text-slate-400 ml-1">/ {summary.total}</span>
              )}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Bahan kimia & B3 terdaftar</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Unit & Area Terdata
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {summary.unitCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Janitor, Klinis, MTC, Farmasi & Tenant</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Masa Berlaku & MSDS Aktif
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00A651] dark:text-emerald-400">
              {summary.activeCount}/{summary.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {summary.reviewCount > 0
                ? `${summary.reviewCount} item perlu evaluasi (Feb 2026)`
                : 'Semua masa berlaku aktif'}
            </p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Terhubung Checklist
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {summary.inspected}/{summary.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Sudah diperiksa berkala</p>
          </div>
        </div>

        {/* Table Card */}
        <div className={`rounded-xl border p-3.5 ${surface}`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Cari bahan, kandungan aktif, kegunaan, APD, P3K..."
                  className={`${inputClass} pl-8`}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
                <select
                  value={unitFilter}
                  onChange={(e) => {
                    setUnitFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs max-w-[240px]"
                >
                  <option value="ALL">Semua Unit ({unitOptions.length} Unit)</option>
                  {unitOptions.map((opt) => (
                    <option key={opt.unit} value={opt.unit}>
                      {opt.unit} ({opt.count})
                    </option>
                  ))}
                </select>
              </div>
              <select
                value={hazardFilter}
                onChange={(e) => {
                  setHazardFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs max-w-[220px]"
              >
                <option value="ALL">Semua Klasifikasi Bahaya</option>
                {B3_HAZARD_CLASSES.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
              <YearMonthFilter
                idPrefix="b3-inventory"
                year={ym.year}
                month={ym.month}
                onYearChange={(value) => {
                  ym.setYear(value);
                  setCurrentPage(1);
                }}
                onMonthChange={(value) => {
                  ym.setMonth(value);
                  setCurrentPage(1);
                }}
                years={ym.years}
                yearCounts={ym.yearCounts}
                totalCount={ym.totalCount}
                shownCount={ym.shownCount}
                countNoun="bahan"
              />
              {(unitFilter !== 'ALL' ||
                hazardFilter !== 'ALL' ||
                searchQuery.trim() !== '' ||
                ym.year !== 'SEMUA' ||
                ym.month !== 'SEMUA') && (
                <button
                  type="button"
                  onClick={() => {
                    setUnitFilter('ALL');
                    setHazardFilter('ALL');
                    setSearchQuery('');
                    ym.setYear('SEMUA');
                    ym.setMonth('SEMUA');
                    setCurrentPage(1);
                  }}
                  className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5" />
                {unitFilter !== 'ALL' ? `Export Unit (${filteredRecords.length})` : 'Export B3'}
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Bahan B3
              </button>
            </div>
          </div>

          <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[1160px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-2.5 w-10 text-center">No</th>
                  <th className="py-2.5 px-3 w-48">Nama Bahan</th>
                  <th className="py-2.5 px-3 w-56">Kandungan Aktif & Kegunaan</th>
                  <th className="py-2.5 px-3 w-36">Label GHS</th>
                  <th className="py-2.5 px-3 w-40">Sifat Bahaya</th>
                  <th className="py-2.5 px-3 w-36">Unit</th>
                  <th className="py-2.5 px-3 w-24 text-center">Jumlah</th>
                  <th className="py-2.5 px-3 w-28">Masa Berlaku</th>
                  <th className="py-2.5 px-3 w-48">APD & Tindakan P3K</th>
                  <th className="py-2.5 px-3 text-right w-40">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {paginatedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-slate-500">
                      Belum ada data inventaris B3.
                    </td>
                  </tr>
                ) : (
                  paginatedRecords.map((rec, idx) => {
                    const d = rec.inventoryData;
                    const mon = monitoringMap.get(rec.id);
                    const rowNum = pageSize <= 0 ? idx + 1 : (safePage - 1) * pageSize + idx + 1;
                    const ghsList: GhsPictogramKey[] =
                      d?.ghsPictograms && d.ghsPictograms.length > 0
                        ? d.ghsPictograms
                        : ['exclamation'];
                    const expiryNeedsReview = isExpiryNeedsReview(d?.expiryDate);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-2.5 align-top text-center font-mono text-[11px] text-slate-500">
                          {rowNum}
                        </td>
                        <td className="py-3 px-3 align-top">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {canonicalizeB3MaterialName(d?.itemName || rec.title)}
                          </div>
                          <div className="font-mono text-[10px] text-[#0054A6] dark:text-sky-400 mt-0.5">
                            {d?.assetCode || rec.code}
                          </div>
                          {mon?.latestChecklist && (
                            <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#00A651] dark:text-emerald-400">
                              <CheckCircle2 className="w-3 h-3" />
                              Checklist {mon.compliancePct}% ({mon.latestChecklist.date})
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 align-top">
                          <div className="text-[11px] font-medium text-slate-800 dark:text-slate-200 line-clamp-2">
                            {d?.activeIngredient || '-'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {d?.usage || d?.storageContainer || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          <div className="flex flex-wrap items-center gap-1">
                            {ghsList.map((g, gIdx) => (
                              <GhsDiamondIcon key={`${rec.id}-${g}-${gIdx}`} pictogram={g} size={26} />
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                          {d?.hazardProperties || d?.hazardClass || '-'}
                        </td>
                        <td className="py-3 px-3 align-top">
                          <div className="font-medium text-slate-900 dark:text-slate-100 leading-snug">
                            {rec.location}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top text-center whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {d?.stockQty ?? rec.numericValue ?? '-'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {d?.stockUnit || rec.numericUnit || ''}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold ${
                              expiryNeedsReview
                                ? 'text-amber-700 dark:text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded'
                                : 'text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {expiryNeedsReview && <AlertTriangle className="w-3 h-3" />}
                            {d?.expiryDate || '-'}
                          </span>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {expiryNeedsReview ? 'Perlu evaluasi' : 'Aktif'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top text-[11px]">
                          <div className="text-slate-700 dark:text-slate-300 line-clamp-2">
                            <span className="font-semibold text-[#0054A6] dark:text-sky-400">APD:</span>{' '}
                            {d?.ppeRequirements || '-'}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">P3K:</span>{' '}
                            {d?.firstAidMeasures || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setInspectRecord(rec);
                                setVerifyNote(rec.verificationNote || '');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Detail
                            </button>
                            <button
                              type="button"
                              onClick={() => onStartChecklistForItem(rec)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-[11px] font-semibold"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5" />
                              Checklist
                            </button>
                            {onDeleteRecord && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(rec);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-[11px] font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Hapus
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

          {/* Pagination & Display Density Controls */}
          {visibleRecords.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <div>
                Menampilkan{' '}
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {pageSize <= 0 ? 1 : (safePage - 1) * pageSize + 1}–
                  {pageSize <= 0
                    ? visibleRecords.length
                    : Math.min(safePage * pageSize, visibleRecords.length)}
                </strong>{' '}
                dari{' '}
                <strong className="text-slate-800 dark:text-slate-200 font-mono">
                  {visibleRecords.length}
                </strong>{' '}
                bahan B3
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200"
                >
                  <option value={25}>25 / halaman</option>
                  <option value={50}>50 / halaman</option>
                  <option value={100}>100 / halaman</option>
                  <option value={0}>Semua ({visibleRecords.length})</option>
                </select>
                {pageSize > 0 && totalPages > 1 && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      Sebelumnya
                    </button>
                    <span className="px-2 font-mono text-[11px]">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      Berikutnya
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Create B3 Modal */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div
              className={`w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
                <div className="flex items-center gap-2">
                  <FlaskConical className="w-4 h-4" />
                  <h3 className="text-sm font-bold">
                    Tambah Data Inventaris B3 — Format Resmi MHKN 2026
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/15"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
                {formError && (
                  <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Kode Inventaris B3 *</label>
                    <input
                      type="text"
                      required
                      value={assetCode}
                      onChange={(e) => setAssetCode(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Nama Bahan B3 *</label>
                    <input
                      type="text"
                      required
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="Contoh: Aseptic Gel, Klorin, Ethanol 96%"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Kategori B3</label>
                    <input
                      type="text"
                      value={b3Category}
                      onChange={(e) => setB3Category(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Kandungan Aktif</label>
                    <textarea
                      rows={2}
                      value={activeIngredient}
                      onChange={(e) => setActiveIngredient(e.target.value)}
                      placeholder="Contoh: Ethyl Alcohol 70%, Chlorhexidine Gluconate 0.5%"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Kegunaan</label>
                    <textarea
                      rows={2}
                      value={usage}
                      onChange={(e) => setUsage(e.target.value)}
                      placeholder="Contoh: Pembersih lantai, disinfektan alat medis, handrub..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                </div>

                {/* Interactive GHS Pictogram Selector */}
                <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                  <label className="block text-[11px] font-semibold mb-2">
                    Klasifikasi Bahaya / Label Piktogram GHS (Pilih satu atau lebih)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {SELECTABLE_GHS_KEYS.map((key) => {
                      const active = ghsPictograms.includes(key);
                      const meta = GHS_PICTOGRAM_META[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleGhs(key)}
                          className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-[#0054A6] bg-[#0054A6]/10 text-[#0054A6] dark:text-sky-300 font-semibold'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <GhsDiamondIcon pictogram={key} size={22} />
                          <span>{meta.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Sifat Bahaya</label>
                    <input
                      type="text"
                      value={hazardProperties}
                      onChange={(e) => setHazardProperties(e.target.value)}
                      placeholder="Contoh: Mudah terbakar, iritasi, korosif, berbahaya bagi lingkungan"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Klasifikasi Bahaya Utama</label>
                    <select
                      value={hazardClass}
                      onChange={(e) => setHazardClass(e.target.value)}
                      className={inputClass}
                    >
                      {B3_HAZARD_CLASSES.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Unit / Area *</label>
                    <select
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className={inputClass}
                    >
                      {INVENTORY_UNITS_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                      <option value="__CUSTOM__">+ Tambah Nama Unit Baru...</option>
                    </select>
                    {location === '__CUSTOM__' && (
                      <input
                        type="text"
                        required
                        value={customLocation}
                        onChange={(e) => setCustomLocation(e.target.value)}
                        placeholder="Nama unit / area baru"
                        className={`${inputClass} mt-2`}
                      />
                    )}
                  </div>
                  <div className="grid grid-cols-2 min-[420px]:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Jumlah Maks.</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={stockQty}
                        onChange={(e) => setStockQty(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Satuan</label>
                      <select
                        value={stockUnit}
                        onChange={(e) => setStockUnit(e.target.value)}
                        className={inputClass}
                      >
                        {B3_STOCK_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2 min-[420px]:col-span-1">
                      <label className="block text-[11px] font-semibold mb-1">Masa Berlaku</label>
                      <input
                        type="text"
                        value={expiryDate}
                        onChange={(e) => setExpiryDate(e.target.value)}
                        placeholder="Des 2028"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Alat Pelindung Diri (APD) Wajib
                    </label>
                    <textarea
                      rows={3}
                      value={ppeRequirements}
                      onChange={(e) => setPpeRequirements(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Tindakan P3K (Pertolongan Pertama)
                    </label>
                    <textarea
                      rows={3}
                      value={firstAidMeasures}
                      onChange={(e) => setFirstAidMeasures(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Wujud</label>
                    <select
                      value={physicalForm}
                      onChange={(e) => setPhysicalForm(e.target.value as 'Cair' | 'Padat' | 'Gas')}
                      className={inputClass}
                    >
                      <option value="Cair">Cair</option>
                      <option value="Padat">Padat</option>
                      <option value="Gas">Gas</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Status Label GHS</label>
                    <select
                      value={labelStatus}
                      onChange={(e) =>
                        setLabelStatus(e.target.value as 'Lengkap' | 'Perlu Penggantian' | 'Tidak Ada')
                      }
                      className={inputClass}
                    >
                      <option value="Lengkap">Lengkap</option>
                      <option value="Perlu Penggantian">Perlu Penggantian</option>
                      <option value="Tidak Ada">Tidak Ada</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Status MSDS / SDS</label>
                    <select
                      value={msdsStatus}
                      onChange={(e) =>
                        setMsdsStatus(
                          e.target.value as 'Tersedia & Mutakhir' | 'Perlu Pembaruan' | 'Belum Ada'
                        )
                      }
                      className={inputClass}
                    >
                      <option value="Tersedia & Mutakhir">Tersedia & Mutakhir</option>
                      <option value="Perlu Pembaruan">Perlu Pembaruan</option>
                      <option value="Belum Ada">Belum Ada</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">PIC Unit</label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Lemari / Wadah Penyimpanan</label>
                    <input
                      type="text"
                      value={storageContainer}
                      onChange={(e) => setStorageContainer(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Unggah Lembar MSDS / SDS (Opsional, maks. 4 MB)
                    </label>
                    <label
                      className={`flex items-center justify-between gap-2 h-9 px-3 rounded-lg border border-dashed cursor-pointer ${subtleSurface}`}
                    >
                      <div className="flex items-center gap-2 text-xs truncate">
                        <Upload className="w-3.5 h-3.5 text-[#0054A6] shrink-0" />
                        <span className="truncate">
                          {attachment ? attachment.fileName : 'Pilih dokumen MSDS (PDF/Gambar)'}
                        </span>
                      </div>
                      <input
                        type="file"
                        accept=".pdf,image/*,.doc,.docx"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">Catatan Tambahan</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Catatan penyimpanan atau pelaporan ke Lingkungan ext. 6308..."
                    className={inputClass}
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan Bahan B3'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Detail B3 Modal — Full Official MHKN 2026 Chemical Safety Sheet */}
        {inspectRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div
              className={`w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
                <div>
                  <div className="text-[11px] font-mono text-sky-100">
                    {inspectRecord.inventoryData?.assetCode || inspectRecord.code} · KATEGORI B3:{' '}
                    {inspectRecord.inventoryData?.b3Category || 'KIMIA (CHEMICAL)'}
                  </div>
                  <h3 className="text-sm font-bold mt-0.5">
                    {inspectRecord.inventoryData?.itemName || inspectRecord.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  className="p-1.5 rounded-lg hover:bg-white/15"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                {/* Summary Metadata Grid */}
                <div className={`grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Unit / Area</div>
                    <div className="font-semibold mt-0.5">{inspectRecord.location}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Jumlah Maksimal</div>
                    <div className="font-semibold mt-0.5 font-mono">
                      {inspectRecord.inventoryData?.stockQty ?? inspectRecord.numericValue ?? '-'}{' '}
                      {inspectRecord.inventoryData?.stockUnit || inspectRecord.numericUnit || ''}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Masa Berlaku</div>
                    <div
                      className={`font-semibold mt-0.5 font-mono ${
                        isExpiryNeedsReview(inspectRecord.inventoryData?.expiryDate)
                          ? 'text-amber-600 dark:text-amber-400'
                          : ''
                      }`}
                    >
                      {inspectRecord.inventoryData?.expiryDate || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Label & MSDS</div>
                    <div className="font-semibold mt-0.5">
                      {inspectRecord.inventoryData?.labelStatus || 'Lengkap'} ·{' '}
                      {inspectRecord.inventoryData?.msdsStatus || 'Tersedia'}
                    </div>
                  </div>
                </div>

                {/* GHS Labels & Sifat Bahaya */}
                <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div className="text-[10px] uppercase font-semibold text-slate-500 mb-2">
                    Klasifikasi Bahaya / Label GHS & Sifat Bahaya
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {(inspectRecord.inventoryData?.ghsPictograms?.length
                      ? inspectRecord.inventoryData.ghsPictograms
                      : (['exclamation'] as GhsPictogramKey[])
                    ).map((g, idx) => (
                      <div
                        key={`${g}-${idx}`}
                        className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      >
                        <GhsDiamondIcon pictogram={g} size={28} />
                        <div>
                          <div className="text-[10px] font-mono font-bold text-red-600 dark:text-red-400">
                            {GHS_PICTOGRAM_META[g]?.code}
                          </div>
                          <div className="text-[11px] font-medium">
                            {GHS_PICTOGRAM_META[g]?.shortLabel}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2.5 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      Sifat Bahaya:{' '}
                    </span>
                    <span className="font-medium">
                      {inspectRecord.inventoryData?.hazardProperties ||
                        inspectRecord.inventoryData?.hazardClass ||
                        '-'}
                    </span>
                  </div>
                </div>

                {/* Kandungan Aktif & Kegunaan */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                    <div className="text-[10px] uppercase font-semibold text-slate-500">
                      Kandungan Aktif
                    </div>
                    <div className="mt-1 font-medium leading-relaxed">
                      {inspectRecord.inventoryData?.activeIngredient || '-'}
                    </div>
                  </div>
                  <div className={`rounded-xl border p-3.5 ${subtleSurface}`}>
                    <div className="text-[10px] uppercase font-semibold text-slate-500">
                      Kegunaan
                    </div>
                    <div className="mt-1 font-medium leading-relaxed">
                      {inspectRecord.inventoryData?.usage || '-'}
                    </div>
                  </div>
                </div>

                {/* Alat Pelindung Diri (APD) */}
                <div className="rounded-xl border border-[#0054A6]/25 bg-[#0054A6]/[0.04] dark:bg-[#0054A6]/15 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase font-bold text-[#0054A6] dark:text-sky-300">
                    <ShieldCheck className="w-4 h-4" />
                    Alat Pelindung Diri (APD)
                  </div>
                  <div className="mt-1.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                    {inspectRecord.inventoryData?.ppeRequirements || '-'}
                  </div>
                </div>

                {/* Tindakan P3K */}
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.05] dark:bg-emerald-950/25 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase font-bold text-emerald-700 dark:text-emerald-300">
                    <HeartPulse className="w-4 h-4" />
                    Tindakan P3K (Pertolongan Pertama)
                  </div>
                  <div className="mt-1.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
                    {inspectRecord.inventoryData?.firstAidMeasures || '-'}
                  </div>
                </div>

                {inspectRecord.attachment?.dataUrl && (
                  <div className={`rounded-xl border p-3 flex items-center justify-between ${subtleSurface}`}>
                    <div className="flex items-center gap-2">
                      <Paperclip className="w-4 h-4 text-[#0054A6]" />
                      <span className="font-semibold">{inspectRecord.attachment.fileName}</span>
                    </div>
                    <a
                      href={inspectRecord.attachment.dataUrl}
                      download={inspectRecord.attachment.fileName}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#0054A6] text-white text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh MSDS
                    </a>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectRecord;
                      setInspectRecord(null);
                      onStartChecklistForItem(target);
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    Lakukan Checklist Pemeriksaan B3
                  </button>
                  <span className="text-[11px] text-slate-500">
                    *{B3_OFFICIAL_UPDATE_NOTE} · Lingkungan ext. 6308
                  </span>
                </div>

                {canVerify && (
                  <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                    <div className="font-semibold">Verifikasi Data Inventaris B3</div>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi..."
                      className={inputClass}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Sesuai')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verifikasi Sesuai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                      >
                        Perlu Tindak Lanjut
                      </button>
                    </div>
                  </div>
                )}

                {onDeleteRecord && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(inspectRecord);
                      }}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus Data Ini
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {deleteError && (
          <p className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
            {deleteError}
          </p>
        )}

        <ConfirmDeleteModal
          open={Boolean(deleteTarget)}
          itemName={
            deleteTarget
              ? deleteTarget.inventoryData?.itemName || deleteTarget.title
              : ''
          }
          itemDetail={deleteTarget ? deleteTarget.code : undefined}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    );
  }
);

// ============================================================================
// 2. INVENTARIS SPILL KIT (SISTEM BARCODE & 18 ITEM ISI KOTAK)
// ============================================================================
export const SpillKitInventorySection = forwardRef<InventorySectionHandle, CatalogSectionProps>(
  function SpillKitInventorySection(
    {
      user,
      theme,
      records,
      onCreateRecord,
      onDeleteRecord,
      onVerifyRecord,
      onStartChecklistForItem,
      onOpenPrintReport,
      onOpenBarcodeLabel,
      onOpenBarcodeScanner,
      onOpenBatchBarcodeExport,
    },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const spillKitRecords = useMemo(
      () =>
        records
          .filter(isSpillKitInventoryRecord)
          .sort((a, b) => a.code.localeCompare(b.code)),
      [records]
    );

    const monitoringMap = useMemo(() => {
      const rows = buildInventoryMonitoringRows(records);
      return new Map(rows.map((r) => [r.inventoryRecord.id, r]));
    }, [records]);

    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<string>('ALL');
    const [ownershipFilter, setOwnershipFilter] = useState<'ALL' | 'MHKN' | 'VENDOR'>('ALL');

    // Create Spill Kit modal
    const [formOpen, setFormOpen] = useState(false);
    const [assetCode, setAssetCode] = useState('');
    const [itemName, setItemName] = useState('');
    const [spillKitType, setSpillKitType] = useState<string>(SPILL_KIT_TYPES[0]);
    const [ownership, setOwnership] = useState<'MHKN' | 'VENDOR'>('MHKN');
    const [setCount, setSetCount] = useState('1');
    const [location, setLocation] = useState(INVENTORY_UNITS_LOCATIONS[0]);
    const [sealStatus, setSealStatus] = useState<
      'Tersegel Utuh' | 'Segel Terbuka / Terpakai' | 'Rusak'
    >('Tersegel Utuh');
    const [completenessStatus, setCompletenessStatus] = useState<'Lengkap' | 'Kurang Komponen'>(
      'Lengkap'
    );
    const [sopStatus, setSopStatus] = useState<'Terpasang' | 'Tidak Ada'>('Terpasang');
    const [expiryDate, setExpiryDate] = useState('');
    const [pic, setPic] = useState(user.name);
    const [notes, setNotes] = useState('');
    const [boxContents, setBoxContents] = useState<SpillKitBoxContentItem[]>(() =>
      createSpillKitBoxContents()
    );
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Inspect modal
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);

    // Hapus data tersimpan (pop-up konfirmasi)
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const handleConfirmDelete = async () => {
      if (!deleteTarget || !onDeleteRecord) return;
      setDeleting(true);
      setDeleteError(null);
      try {
        await onDeleteRecord(deleteTarget.id);
        clearFormDraft(
          `mhkn_hse_record_draft_v1:${deleteTarget.moduleId}:verifikasi:${deleteTarget.id}`
        );
        if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
        setDeleteTarget(null);
      } catch (err) {
        setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
        setDeleteTarget(null);
      } finally {
        setDeleting(false);
      }
    };

    const summary = useMemo(() => {
      const totalSets = spillKitRecords.reduce(
        (acc, r) => acc + (r.inventoryData?.setCount ?? r.numericValue ?? 1),
        0
      );
      const readyCount = spillKitRecords.filter(
        (r) =>
          r.inventoryData?.sealStatus === 'Tersegel Utuh' &&
          r.inventoryData?.completenessStatus === 'Lengkap'
      ).length;
      const mhknCount = spillKitRecords.filter(
        (r) => (r.inventoryData?.ownership || 'MHKN') === 'MHKN'
      ).length;
      const vendorCount = spillKitRecords.filter(
        (r) => r.inventoryData?.ownership === 'VENDOR'
      ).length;
      const needsAction = spillKitRecords.length - readyCount;
      return { total: spillKitRecords.length, totalSets, readyCount, needsAction, mhknCount, vendorCount };
    }, [spillKitRecords]);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return spillKitRecords.filter((rec) => {
        if (typeFilter !== 'ALL' && rec.inventoryData?.spillKitType !== typeFilter) return false;
        const recOwnership = rec.inventoryData?.ownership || 'MHKN';
        if (ownershipFilter !== 'ALL' && recOwnership !== ownershipFilter) return false;
        if (!q) return true;
        return [
          rec.code,
          getSpillKitBarcodeValue(rec),
          rec.inventoryData?.assetCode ?? '',
          rec.inventoryData?.itemName ?? rec.title,
          rec.inventoryData?.spillKitType ?? '',
          recOwnership,
          rec.inventoryData?.floorGroup ?? '',
          rec.location,
          rec.pic,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [ownershipFilter, searchQuery, spillKitRecords, typeFilter]);

    // Saringan Tahun+Bulan tampilan berdasarkan kadaluarsa Spill Kit;
    // ekspor tetap memakai filteredRecords (pencarian/jenis/kepemilikan).
    const ym = useYearMonthFilter(filteredRecords, inventoryExpiryDateValue);
    const visibleRecords = ym.filtered;

    const resetForm = () => {
      const nextNum = String(spillKitRecords.length + 1).padStart(2, '0');
      setAssetCode(`MHKN-SPK-UNIT-${nextNum}`);
      setItemName('');
      setSpillKitType(SPILL_KIT_TYPES[0]);
      setOwnership('MHKN');
      setSetCount('1');
      setLocation(INVENTORY_UNITS_LOCATIONS[0]);
      setSealStatus('Tersegel Utuh');
      setCompletenessStatus('Lengkap');
      setSopStatus('Terpasang');
      setExpiryDate('');
      setPic(user.name);
      setNotes('');
      setBoxContents(createSpillKitBoxContents());
      setFormError('');
    };

    const openCreate = () => {
      resetForm();
      setFormOpen(true);
    };

    const handleExport = () => {
      onOpenPrintReport(buildSpillKitInventoryReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal: openCreate,
      openExportReport: handleExport,
    }));

    const handleToggleBoxContent = (itemId: string) => {
      setBoxContents((prev) => {
        const next = prev.map((it) =>
          it.id === itemId
            ? {
                ...it,
                available: !it.available,
                actualQty: !it.available ? it.standardQty : '0 (Kurang)',
              }
            : it
        );
        const allComplete = next.every((it) => it.available);
        setCompletenessStatus(allComplete ? 'Lengkap' : 'Kurang Komponen');
        return next;
      });
    };

    const handleUpdateBoxQty = (itemId: string, actualQty: string) => {
      setBoxContents((prev) =>
        prev.map((it) => (it.id === itemId ? { ...it, actualQty } : it))
      );
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!assetCode.trim() || !itemName.trim()) {
        setFormError('Kode Spill Kit dan nama/titik Spill Kit wajib diisi.');
        return;
      }
      const missingCount = boxContents.filter((c) => !c.available).length;
      const resolvedCompleteness: 'Lengkap' | 'Kurang Komponen' =
        missingCount > 0 ? 'Kurang Komponen' : completenessStatus;
      const hasGap =
        sealStatus !== 'Tersegel Utuh' ||
        resolvedCompleteness !== 'Lengkap' ||
        sopStatus !== 'Terpasang';
      const countNum = Math.max(1, Number(setCount) || 1);
      setSubmitting(true);
      setFormError('');
      try {
        await onCreateRecord({
          moduleId: 'ling_inventaris',
          subCategory: INVENTORY_SPILLKIT_SUBCATEGORY,
          title: `${itemName.trim()} (${assetCode.trim().toUpperCase()})`,
          reportTitle: `Data Inventaris Spill Kit — ${itemName.trim()}`,
          location,
          date: new Date().toISOString().slice(0, 10),
          dueDate: expiryDate || undefined,
          status: hasGap ? 'Perlu Tindak Lanjut' : 'Sesuai',
          riskLevel: hasGap ? 'Tinggi' : 'Rendah',
          pic: pic.trim() || user.name,
          documentRef: assetCode.trim().toUpperCase(),
          numericValue: countNum,
          numericUnit: 'Set',
          notes: notes.trim() || undefined,
          inventoryData: {
            kind: 'inventory_spill_kit',
            category: 'SPILL_KIT',
            assetCode: assetCode.trim().toUpperCase(),
            itemName: itemName.trim(),
            unitLocation: location,
            spillKitType,
            ownership,
            setCount: countNum,
            sealStatus,
            completenessStatus: resolvedCompleteness,
            sopStatus,
            expiryDate: expiryDate || undefined,
            boxContents,
          },
        });
        setFormOpen(false);
        resetForm();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan inventaris Spill Kit.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleVerify = async (status: RecordStatus) => {
      if (!inspectRecord) return;
      setVerifying(true);
      try {
        await onVerifyRecord(
          inspectRecord.id,
          status,
          verifyNote.trim() || `Verifikasi Inventaris Spill Kit oleh ${user.name}`
        );
        setInspectRecord(null);
        setVerifyNote('');
      } finally {
        setVerifying(false);
      }
    };

    const surface = isDark
      ? 'bg-slate-900 border-slate-800 text-slate-100'
      : 'bg-white border-slate-200 text-slate-900';
    const subtleSurface = isDark
      ? 'bg-slate-800/60 border-slate-700/80'
      : 'bg-slate-50 border-slate-200/80';
    const inputClass =
      'w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';

    const inspectContents = useMemo(() => {
      if (!inspectRecord) return [];
      const saved = inspectRecord.inventoryData?.boxContents;
      return saved && saved.length > 0 ? saved : createSpillKitBoxContents();
    }, [inspectRecord]);

    return (
      <div className="space-y-4">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Titik Spill Kit Terdaftar
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0054A6] dark:text-sky-400">
              {summary.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {summary.mhknCount} MHKN · {summary.vendorCount} Vendor
            </p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Standar Isi per Kotak
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {SPILL_KIT_STANDARD_CONTENTS.length} Item
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Total {summary.totalSets} set aktif ({SPILL_KIT_CARD_DOC_CODE})
            </p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Siap Pakai (Segel &amp; Lengkap)
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00A651] dark:text-emerald-400">
              {summary.readyCount}/{summary.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Tersegel utuh &amp; 18 item lengkap</p>
          </div>
          <div className={`rounded-xl border p-4 ${surface}`}>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Perlu Refill / Segel Ulang
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {summary.needsAction}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Segera hubungi Lingkungan</p>
          </div>
        </div>

        {/* Table Card */}
        <div className={`rounded-xl border p-3.5 ${surface}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode Barcode Spill Kit, jenis, lokasi, PIC..."
                  className={`${inputClass} pl-8`}
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="ALL">Semua Jenis Spill Kit</option>
                {SPILL_KIT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                value={ownershipFilter}
                onChange={(e) => setOwnershipFilter(e.target.value as 'ALL' | 'MHKN' | 'VENDOR')}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="ALL">Semua Kepemilikan ({summary.total})</option>
                <option value="MHKN">MHKN ({summary.mhknCount})</option>
                <option value="VENDOR">VENDOR ({summary.vendorCount})</option>
              </select>
              <YearMonthFilter
                idPrefix="spillkit-inventory"
                year={ym.year}
                month={ym.month}
                onYearChange={ym.setYear}
                onMonthChange={ym.setMonth}
                years={ym.years}
                yearCounts={ym.yearCounts}
                totalCount={ym.totalCount}
                shownCount={ym.shownCount}
                countNoun="data"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenBatchBarcodeExport && (
                <button
                  type="button"
                  disabled={spillKitRecords.length === 0}
                  onClick={onOpenBatchBarcodeExport}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#0054A6]/40 bg-[#EFF6FC] dark:bg-sky-950/50 text-[#0054A6] dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  Export Semua Barcode ({spillKitRecords.length})
                </button>
              )}
              {onOpenBarcodeScanner && (
                <button
                  type="button"
                  onClick={onOpenBarcodeScanner}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Barcode className="w-3.5 h-3.5" />
                  Scan Barcode
                </button>
              )}
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Export Spill Kit
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Spill Kit
              </button>
            </div>
          </div>

          <div className="mt-3.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[980px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3">Kode Barcode &amp; Titik Spill Kit</th>
                  <th className="py-2.5 px-3">Jenis &amp; Jumlah Set</th>
                  <th className="py-2.5 px-3">Lokasi &amp; Kadaluarsa</th>
                  <th className="py-2.5 px-3">Isi Kotak (18 Item) &amp; Segel</th>
                  <th className="py-2.5 px-3">Kartu Ceklis Terakhir</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {visibleRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Belum ada data Spill Kit.
                    </td>
                  </tr>
                ) : (
                  visibleRecords.map((rec) => {
                    const d = rec.inventoryData;
                    const mon = monitoringMap.get(rec.id);
                    const barcodeVal = getSpillKitBarcodeValue(rec);
                    const contents =
                      d?.boxContents && d.boxContents.length > 0
                        ? d.boxContents
                        : createSpillKitBoxContents();
                    const availCount = contents.filter((c) => c.available).length;
                    const isReady =
                      d?.sealStatus === 'Tersegel Utuh' &&
                      d?.completenessStatus === 'Lengkap' &&
                      availCount === contents.length;
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3 align-top max-w-xs">
                          <div className="flex flex-wrap items-center gap-1.5 font-mono font-semibold text-[#0054A6] dark:text-sky-400">
                            <Barcode className="w-3.5 h-3.5 shrink-0 text-[#00A651]" />
                            <span>{barcodeVal}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide ${
                                (d?.ownership || 'MHKN') === 'VENDOR'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-sky-100 text-[#0054A6] dark:bg-sky-950/60 dark:text-sky-300'
                              }`}
                            >
                              {d?.ownership || 'MHKN'}
                            </span>
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                            {d?.itemName || rec.title}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">PIC: {rec.pic}</div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="font-medium">{d?.spillKitType || '-'}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                            {d?.setCount ?? rec.numericValue ?? 1} Set
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top max-w-xs">
                          <div className="font-medium">{rec.location}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                            Exp: {d?.expiryDate || rec.dueDate || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap text-[11px]">
                          <div
                            className={`font-semibold ${
                              isReady
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {availCount}/{contents.length} Item · {d?.sealStatus || 'Tersegel Utuh'}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            SOP Tumpahan: {d?.sopStatus || 'Terpasang'}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          {mon?.latestChecklist ? (
                            <div>
                              <span
                                className={`font-mono font-bold text-xs tabular-nums ${
                                  (mon.compliancePct ?? 0) >= 90
                                    ? 'text-[#00A651]'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {mon.compliancePct}%
                              </span>
                              <span className="text-[11px] text-slate-500 ml-1.5">
                                ({mon.latestChecklist.date})
                              </span>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {mon.monitoringStatus}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">Belum diperiksa</span>
                          )}
                        </td>
                        <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {onOpenBarcodeLabel && (
                              <button
                                type="button"
                                onClick={() => onOpenBarcodeLabel(rec)}
                                title="Cetak / Unduh Barcode QR"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#0054A6]/35 dark:border-sky-800 text-[#0054A6] dark:text-sky-300 hover:bg-[#0054A6]/10 text-[11px] font-semibold cursor-pointer"
                              >
                                <Barcode className="w-3.5 h-3.5" />
                                Barcode
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onStartChecklistForItem(rec)}
                              title={`Buka Kartu Pemeriksaan ${SPILL_KIT_CARD_DOC_CODE}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5" />
                              Kartu Ceklis
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setInspectRecord(rec);
                                setVerifyNote(rec.verificationNote || '');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Isi (18)
                            </button>
                            {onDeleteRecord && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(rec);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-[11px] font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Hapus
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

        {/* Create Spill Kit Modal (with 18-Item Box Contents Editor) */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div
              className={`w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#0054A6] text-white">
                <div className="flex items-center gap-2">
                  <PackageCheck className="w-4 h-4" />
                  <h3 className="text-sm font-bold">
                    Tambah Data Inventaris Spill Kit &amp; Daftar Isi 18 Item
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
                {formError && (
                  <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Kode Barcode Spill Kit *
                    </label>
                    <input
                      type="text"
                      required
                      value={assetCode}
                      onChange={(e) => setAssetCode(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Nama / Titik Penempatan *
                    </label>
                    <input
                      type="text"
                      required
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="Contoh: Spill Kit Infeksius Ruang Triase IGD"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Jenis Spill Kit</label>
                    <select
                      value={spillKitType}
                      onChange={(e) => setSpillKitType(e.target.value)}
                      className={inputClass}
                    >
                      {SPILL_KIT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Jumlah Set</label>
                    <input
                      type="number"
                      min="1"
                      value={setCount}
                      onChange={(e) => setSetCount(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Unit / Lokasi</label>
                    <select
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className={inputClass}
                    >
                      {INVENTORY_UNITS_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Kepemilikan Aset</label>
                    <select
                      value={ownership}
                      onChange={(e) => setOwnership(e.target.value as 'MHKN' | 'VENDOR')}
                      className={inputClass}
                    >
                      <option value="MHKN">MHKN</option>
                      <option value="VENDOR">VENDOR</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Kondisi Segel</label>
                    <select
                      value={sealStatus}
                      onChange={(e) =>
                        setSealStatus(
                          e.target.value as 'Tersegel Utuh' | 'Segel Terbuka / Terpakai' | 'Rusak'
                        )
                      }
                      className={inputClass}
                    >
                      <option value="Tersegel Utuh">Tersegel Utuh</option>
                      <option value="Segel Terbuka / Terpakai">Segel Terbuka / Terpakai</option>
                      <option value="Rusak">Rusak</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Kelengkapan Isi</label>
                    <select
                      value={completenessStatus}
                      onChange={(e) =>
                        setCompletenessStatus(e.target.value as 'Lengkap' | 'Kurang Komponen')
                      }
                      className={inputClass}
                    >
                      <option value="Lengkap">Lengkap</option>
                      <option value="Kurang Komponen">Kurang Komponen</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Panduan / SOP Tumpahan
                    </label>
                    <select
                      value={sopStatus}
                      onChange={(e) => setSopStatus(e.target.value as 'Terpasang' | 'Tidak Ada')}
                      className={inputClass}
                    >
                      <option value="Terpasang">Terpasang</option>
                      <option value="Tidak Ada">Tidak Ada</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Kadaluarsa Komponen Terdekat
                    </label>
                    <input
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">PIC Unit</label>
                    <input
                      type="text"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* 18-Item Standard Box Contents Editor */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-[#0054A6] dark:text-sky-400">
                        PERALATAN ISI SPILL KIT B3 DAN INFEKSIUS (18 ITEM STANDAR)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Centang item yang tersedia di dalam kotak ({boxContents.filter((c) => c.available).length}/{boxContents.length} tersedia)
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 max-h-64 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-[10px] uppercase text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="py-2 px-2.5 w-10 text-center">No</th>
                          <th className="py-2 px-2.5">Isi Spill Kit</th>
                          <th className="py-2 px-2.5 w-24">Standar</th>
                          <th className="py-2 px-2.5 w-28">Aktual</th>
                          <th className="py-2 px-2.5 w-20 text-center">Ada</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {boxContents.map((item) => (
                          <tr key={item.id}>
                            <td className="py-1.5 px-2.5 text-center font-mono text-slate-500">
                              {item.no}
                            </td>
                            <td className="py-1.5 px-2.5 font-medium">{item.name}</td>
                            <td className="py-1.5 px-2.5 font-mono text-[11px] text-slate-500">
                              {item.standardQty}
                            </td>
                            <td className="py-1 px-2">
                              <input
                                type="text"
                                value={item.actualQty ?? item.standardQty}
                                onChange={(e) => handleUpdateBoxQty(item.id, e.target.value)}
                                className="w-full h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono"
                              />
                            </td>
                            <td className="py-1.5 px-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={item.available}
                                onChange={() => handleToggleBoxContent(item.id)}
                                className="w-4 h-4 accent-[#00A651] cursor-pointer"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">Catatan</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan Inventaris Spill Kit'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Detail Spill Kit Modal (with Official 18-Item Box Inventory Table) */}
        {inspectRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
            <div
              className={`w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${surface}`}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono font-bold text-[#0054A6] dark:text-sky-400">
                    <span>{getSpillKitBarcodeValue(inspectRecord)} · Spill Kit B3 &amp; Infeksius</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        (inspectRecord.inventoryData?.ownership || 'MHKN') === 'VENDOR'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-sky-100 text-[#0054A6] dark:bg-sky-950/60 dark:text-sky-300'
                      }`}
                    >
                      {inspectRecord.inventoryData?.ownership || 'MHKN'}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold mt-0.5">
                    {inspectRecord.inventoryData?.itemName || inspectRecord.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                <div className={`grid grid-cols-2 gap-3 rounded-xl border p-3.5 ${subtleSurface}`}>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Jenis &amp; Jumlah</div>
                    <div className="font-semibold mt-0.5">
                      {inspectRecord.inventoryData?.spillKitType || '-'} (
                      {inspectRecord.inventoryData?.setCount ?? inspectRecord.numericValue ?? 1}{' '}
                      Set)
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">
                      Lokasi &amp; Kadaluarsa
                    </div>
                    <div className="font-semibold mt-0.5">{inspectRecord.location}</div>
                    <div className="text-slate-500 font-mono">
                      Exp: {inspectRecord.inventoryData?.expiryDate || inspectRecord.dueDate || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">
                      Segel &amp; Kelengkapan
                    </div>
                    <div className="font-semibold mt-0.5">
                      {inspectRecord.inventoryData?.sealStatus || '-'} ·{' '}
                      {inspectRecord.inventoryData?.completenessStatus || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">SOP &amp; PIC</div>
                    <div className="font-semibold mt-0.5">
                      SOP: {inspectRecord.inventoryData?.sopStatus || '-'} · PIC:{' '}
                      {inspectRecord.pic}
                    </div>
                  </div>
                </div>

                {/* Official 18-Item Box Contents Table */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-bold text-slate-900 dark:text-white">
                      PERALATAN ISI SPILL KIT B3 DAN INFEKSIUS (
                      {inspectContents.filter((c) => c.available).length}/{inspectContents.length}{' '}
                      Item Tersedia)
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPrintReport(buildSpillKitBoxContentsReport(inspectRecord, user.name))
                      }
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#0054A6]/35 text-[#0054A6] dark:text-sky-300 hover:bg-[#0054A6]/10 text-[11px] font-semibold cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      Export Daftar Isi (18 Item)
                    </button>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                          <th className="py-2 px-2.5 w-10 text-center border-r border-slate-200 dark:border-slate-700">
                            NO
                          </th>
                          <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-700">
                            ISI SPILL KIT
                          </th>
                          <th className="py-2 px-3 w-28 border-r border-slate-200 dark:border-slate-700">
                            JUMLAH STANDAR
                          </th>
                          <th className="py-2 px-3 w-28 border-r border-slate-200 dark:border-slate-700">
                            JUMLAH AKTUAL
                          </th>
                          <th className="py-2 px-3 w-24 text-center">STATUS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {inspectContents.map((item) => (
                          <tr key={item.id}>
                            <td className="py-1.5 px-2.5 text-center font-mono border-r border-slate-200 dark:border-slate-700">
                              {item.no}
                            </td>
                            <td className="py-1.5 px-3 font-medium border-r border-slate-200 dark:border-slate-700">
                              {item.name}
                            </td>
                            <td className="py-1.5 px-3 font-mono border-r border-slate-200 dark:border-slate-700">
                              {item.standardQty}
                            </td>
                            <td className="py-1.5 px-3 font-mono border-r border-slate-200 dark:border-slate-700">
                              {item.actualQty || item.standardQty}
                            </td>
                            <td className="py-1.5 px-3 text-center">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded font-semibold text-[10px] ${
                                  item.available
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {item.available ? 'Lengkap' : 'Kurang'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {inspectRecord.notes && (
                  <div className={`rounded-xl border p-3 ${subtleSurface}`}>
                    {inspectRecord.notes}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectRecord;
                      setInspectRecord(null);
                      onStartChecklistForItem(target);
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    Buka Kartu Pemeriksaan ({SPILL_KIT_CARD_DOC_CODE})
                  </button>
                  {onOpenBarcodeLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = inspectRecord;
                        setInspectRecord(null);
                        onOpenBarcodeLabel(target);
                      }}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Barcode className="w-4 h-4" />
                      Lihat &amp; Cetak Barcode QR
                    </button>
                  )}
                </div>

                {canVerify && (
                  <div className={`rounded-xl border p-3.5 space-y-2.5 ${subtleSurface}`}>
                    <div className="font-semibold">Verifikasi Data Spill Kit</div>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi..."
                      className={inputClass}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Sesuai')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verifikasi Sesuai
                      </button>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Perlu Tindak Lanjut')}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Perlu Refill / Tindak Lanjut
                      </button>
                    </div>
                  </div>
                )}

                {onDeleteRecord && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(inspectRecord);
                      }}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus Data Ini
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {deleteError && (
          <p className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
            {deleteError}
          </p>
        )}

        <ConfirmDeleteModal
          open={Boolean(deleteTarget)}
          itemName={
            deleteTarget
              ? deleteTarget.inventoryData?.itemName || deleteTarget.title
              : ''
          }
          itemDetail={deleteTarget ? deleteTarget.code : undefined}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    );
  }
);
