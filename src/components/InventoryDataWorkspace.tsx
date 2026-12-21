import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlaskConical,
  buildCountRecapSheet,
  buildRecordSheets,
  downloadExportWorkbook,
  type ExportFormat,
  objectsToSheet,
} from '../utils/exportAllData';
import { INVENTORY_FLOW } from '../utils/exportFlows';
import {
  buildYearOptions,
  filterByYear,
  filterRecordsByYear,
  recordYear,
  yearFilterLabel,
} from '../utils/yearOptions';
import { ExportAllButton } from './ExportAllButton';
import { YearSelect } from './YearSelect';
import { MonthSelect } from './YearMonthFilter';
import { filterByYearMonth } from '../utils/yearMonthFilter';
import {
  Activity,
  ArrowRight,
  Barcode,
  ClipboardCheck,
  Droplets,
  FileDown,
  FlaskConical,
  MapPin,
  PackageCheck,
  Plus,
  QrCode,
  Table2,
} from 'lucide-react';
import {
  SPILL_KIT_CARD_DOC_CODE,
  buildInventoryMonitoringRows,
  createSpillKitBoxContents,
  isB3InventoryRecord,
  isInventoryChecklistRecord,
  isSpillKitInventoryRecord,
} from '../data/inventoryConfig';
import { getSpillKitBarcodeValue } from '../utils/spillKitBarcode';
import type { EyeWashUnit, HseRecord, RecordStatus, SessionUser } from '../types/hse';
import {
  buildInventoryMonitoringReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { B3MaterialLocationExplorer } from './B3MaterialLocationExplorer';
import {
  EyeWashSection,
  type EyeWashInspectionSavePayload,
} from './EyeWashSection';
import {
  B3InventorySection,
  SpillKitInventorySection,
  type InventorySectionHandle,
} from './InventoryCatalogSections';
import {
  InventoryChecklistSection,
  InventoryMonitoringSection,
  type InventoryChecklistHandle,
} from './InventoryChecklistMonitoringSections';
import { SpillKitBarcodeLabelModal } from './SpillKitBarcodeLabelModal';
import {
  BatchBarcodeExportModal,
  type BatchBarcodeCardItem,
} from './BatchBarcodeExportModal';
import { SpillKitInspectionCardModal } from './SpillKitInspectionCardModal';

interface InventoryDataWorkspaceProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  eyeWashUnits: EyeWashUnit[];
  initialInspectRecordId?: string | null;
  onClearInitialInspect?: () => void;
  initialCardSpillKitId?: string | null;
  onClearInitialCardSpillKit?: () => void;
  initialInspectEyeWashId?: string | null;
  onClearInitialEyeWash?: () => void;
  onOpenBarcodeScanner?: () => void;
  onCreateEyeWash: (payload: Partial<EyeWashUnit>) => Promise<void>;
  onUpdateEyeWash: (id: string, payload: Partial<EyeWashUnit>) => Promise<void>;
  onSaveEyeWashInspection: (id: string, payload: EyeWashInspectionSavePayload) => Promise<void>;
  onDeleteEyeWash: (id: string) => Promise<void>;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type InventoryPillar = 'b3' | 'spill_kit' | 'eye_wash' | 'checklist' | 'monitoring';

export function InventoryDataWorkspace({
  user,
  theme,
  records: allRecords,
  eyeWashUnits: allEyeWashUnits,
  initialInspectRecordId,
  onClearInitialInspect,
  initialCardSpillKitId,
  onClearInitialCardSpillKit,
  initialInspectEyeWashId,
  onClearInitialEyeWash,
  onOpenBarcodeScanner,
  onCreateEyeWash,
  onUpdateEyeWash,
  onSaveEyeWashInspection,
  onDeleteEyeWash,
  onCreateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: InventoryDataWorkspaceProps) {
  // Filter tahun bersama (rentang: tahun data tertua/2026 s.d. tahun berjalan + 10).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'ling_inventaris'),
    [allRecords]
  );
  const availableYears = useMemo(
    () => buildYearOptions([...moduleAllRecords.map((r) => recordYear(r)), ...allEyeWashUnits.map((u) => u.year)]),
    [moduleAllRecords, allEyeWashUnits]
  );
  const records = useMemo(
    () => filterRecordsByYear(allRecords, yearFilter),
    [allRecords, yearFilter]
  );
  const yearScopedModuleRecords = useMemo(
    () => filterRecordsByYear(moduleAllRecords, yearFilter),
    [moduleAllRecords, yearFilter]
  );
  const eyeWashUnits = useMemo(
    () => filterByYear(allEyeWashUnits, yearFilter, (u) => u.year),
    [allEyeWashUnits, yearFilter]
  );
  // Saringan bulan pendamping tahun: hanya mempersempit daftar record yang
  // terlihat di tiap subbagian. Hitungan pilar, ekspor, dan kartu Spill Kit
  // terakhir tetap memakai cakupan tahun (records). Daftar Eye Wash punya
  // saringan Tahun+Bulan sendiri di EyeWashSection.
  const [monthFilter, setMonthFilter] = useState<string>('SEMUA');
  const visibleRecords = useMemo(
    () => filterByYearMonth(records, 'SEMUA', monthFilter, (r) => r.date || r.createdAt),
    [records, monthFilter]
  );
  const handleExportAllData = async (format: ExportFormat) => {
    await downloadExportWorkbook({
      flows: [INVENTORY_FLOW],
      title: 'Export Semua Data — Inventaris Lingkungan (B3, Spill Kit, Eye Wash)',
      slug: 'inventaris-lingkungan',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: [
        ...buildRecordSheets(yearScopedModuleRecords),
        ...([
          ['Inventaris B3', isB3InventoryRecord],
          ['Spill Kit', isSpillKitInventoryRecord],
          ['Checklist Inventaris', isInventoryChecklistRecord],
        ] as const)
          .filter(([, pred]) => yearScopedModuleRecords.some(pred))
          .map(([label, pred]) => ({
            ...buildRecordSheets(yearScopedModuleRecords.filter(pred), { perSubflowSheets: false })[0],
            name: label,
          })),
        objectsToSheet(
          'Eye Wash',
          eyeWashUnits.map((u) => ({ ...u, inspections: undefined })) as unknown as Record<string, unknown>[]
        ),
        {
          name: 'Inspeksi Eye Wash',
          headers: ['Nomor', 'Jenis', 'Lantai', 'Unit/Area', 'Tahun', 'Bulan', 'Minggu', 'Tanggal', 'Pemeriksa', 'Hasil Item'],
          rows: eyeWashUnits.flatMap((u) =>
            Object.entries(u.inspections ?? {}).flatMap(([bulan, insp]) =>
              Object.entries(insp?.weeks ?? {}).map(([minggu, wk]) => [
                u.nomor, u.equipmentType, u.lantai, u.unitArea, u.year, bulan, minggu,
                wk?.tanggal ?? '', wk?.inspectorName ?? '',
                Object.entries(wk?.checks ?? {}).map(([k, v]) => `${k}: ${v || '-'}`).join('; '),
              ])
            )
          ),
        },
      ],
    }, format);
  };
  const handleExportSubbagian = async (format: ExportFormat) => {
    const recordPredicates = {
      b3: ['Inventaris B3', isB3InventoryRecord],
      spill_kit: ['Spill Kit', isSpillKitInventoryRecord],
      checklist: ['Checklist Inventaris', isInventoryChecklistRecord],
      monitoring: ['Monitoring Inventaris', isInventoryChecklistRecord],
    } as const;
    if (activePillar === 'eye_wash') {
      await downloadExportWorkbook({
      flows: [INVENTORY_FLOW],
        title: 'Export Subbagian — Eye Wash',
        slug: 'inventaris-eye-wash',
        yearLabel: yearFilterLabel(yearFilter),
        preparedBy: user.name,
        sheets: [
          objectsToSheet('Eye Wash', eyeWashUnits.map((u) => ({ ...u, inspections: undefined })) as unknown as Record<string, unknown>[]),
          buildCountRecapSheet('Rekapitulasi', eyeWashUnits, [
            { label: 'Per Jenis', keyFn: (u) => u.equipmentType },
            { label: 'Per Lantai', keyFn: (u) => u.lantai },
          ]),
        ],
      }, format);
      return;
    }
    const [label, pred] = recordPredicates[activePillar];
    await downloadExportWorkbook({
      flows: [INVENTORY_FLOW],
      title: `Export Subbagian — ${label}`,
      slug: `inventaris-${activePillar}`,
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: buildRecordSheets(yearScopedModuleRecords.filter(pred)),
    }, format);
  };

  const isDark = theme === 'dark';
  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';
  const [activePillar, setActivePillar] = useState<InventoryPillar>('b3');
  const [b3ViewMode, setB3ViewMode] = useState<'table' | 'explorer'>('table');
  const [eyeWashScanPriority, setEyeWashScanPriority] = useState(false);

  const b3Ref = useRef<InventorySectionHandle | null>(null);
  const spillKitRef = useRef<InventorySectionHandle | null>(null);
  const checklistRef = useRef<InventoryChecklistHandle | null>(null);

  // Pending B3 inventory item to prefill when jumping -> Checklist
  const [pendingChecklistItem, setPendingChecklistItem] = useState<HseRecord | null>(null);

  // Barcode sticker & Official FRM/MHG/FGA/014-00 Spill Kit Inspection Card modals
  const [barcodeLabelRecord, setBarcodeLabelRecord] = useState<HseRecord | null>(null);
  const [batchSpillKitQrOpen, setBatchSpillKitQrOpen] = useState(false);
  const [inspectionCardRecord, setInspectionCardRecord] = useState<HseRecord | null>(null);
  const [inspectionInlineMode, setInspectionInlineMode] = useState(false);

  const spillKitRecords = useMemo(
    () => records.filter(isSpillKitInventoryRecord),
    [records]
  );

  const counts = useMemo(() => {
    const b3 = records.filter(isB3InventoryRecord).length;
    const spillKit = records.filter(isSpillKitInventoryRecord).length;
    const checklist = records.filter(isInventoryChecklistRecord).length;
    const monitoring = buildInventoryMonitoringRows(records).length;
    return { b3, spillKit, checklist, monitoring };
  }, [records]);

  // Look up the latest saved FRM/MHG/FGA/014-00 card for the currently opened Spill Kit
  const latestSpillKitCard = useMemo(() => {
    if (!inspectionCardRecord) return undefined;
    const assetCode = (
      inspectionCardRecord.inventoryData?.assetCode || inspectionCardRecord.code
    ).toUpperCase();
    const matching = records
      .filter(
        (r) =>
          isInventoryChecklistRecord(r) &&
          r.inventoryData?.category === 'SPILL_KIT' &&
          Boolean(r.inventoryData?.spillKitCard) &&
          (r.inventoryData?.linkedInventoryId === inspectionCardRecord.id ||
            (r.inventoryData?.linkedAssetCode || r.documentRef || '').toUpperCase() === assetCode)
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    return matching[0]?.inventoryData?.spillKitCard;
  }, [inspectionCardRecord, records]);

  useEffect(() => {
    if (activePillar === 'checklist' && pendingChecklistItem) {
      checklistRef.current?.openCreateModal(pendingChecklistItem);
      setPendingChecklistItem(null);
    }
  }, [activePillar, pendingChecklistItem]);

  // Route incoming record deep-link from Global Search / Notifications
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const target = records.find((r) => r.id === initialInspectRecordId);
    if (target) {
      if (isInventoryChecklistRecord(target)) setActivePillar('checklist');
      else if (isSpillKitInventoryRecord(target)) setActivePillar('spill_kit');
      else setActivePillar('b3');
    }
    onClearInitialInspect?.();
  }, [initialInspectRecordId, onClearInitialInspect, records]);

  // Route incoming Spill Kit Barcode scan / ?spillkit= deep-link directly into the official card at the top
  useEffect(() => {
    if (!initialCardSpillKitId) return;
    const target = records.find(
      (r) => r.id === initialCardSpillKitId && isSpillKitInventoryRecord(r)
    );
    if (target) {
      setActivePillar('spill_kit');
      setInspectionCardRecord(target);
      setInspectionInlineMode(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    onClearInitialCardSpillKit?.();
  }, [initialCardSpillKitId, onClearInitialCardSpillKit, records]);

  // Route incoming Eye Wash / Body Washer QR scan or ?eyewash= deep-link straight to Eye Wash pillar
  useEffect(() => {
    if (!initialInspectEyeWashId) return;
    setInspectionInlineMode(false);
    setInspectionCardRecord(null);
    setActivePillar('eye_wash');
    setEyeWashScanPriority(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [initialInspectEyeWashId]);

  const handleStartChecklistForItem = (inventoryRecord: HseRecord) => {
    // Spill Kit checks always open the official FRM/MHG/FGA/014-00 Weekly Inspection Card
    if (isSpillKitInventoryRecord(inventoryRecord)) {
      setInspectionInlineMode(false);
      setInspectionCardRecord(inventoryRecord);
      return;
    }
    if (activePillar === 'checklist') {
      setTimeout(() => checklistRef.current?.openCreateModal(inventoryRecord), 40);
    } else {
      setPendingChecklistItem(inventoryRecord);
      setActivePillar('checklist');
    }
  };

  const handleQuickCreate = () => {
    if (activePillar === 'b3') b3Ref.current?.openCreateModal();
    else if (activePillar === 'spill_kit') spillKitRef.current?.openCreateModal();
    else if (activePillar === 'checklist') checklistRef.current?.openCreateModal();
    else {
      setActivePillar('checklist');
      setTimeout(() => checklistRef.current?.openCreateModal(), 50);
    }
  };

  const handleQuickExport = () => {
    if (activePillar === 'b3') b3Ref.current?.openExportReport();
    else if (activePillar === 'spill_kit') spillKitRef.current?.openExportReport();
    else if (activePillar === 'checklist') checklistRef.current?.openExportReport();
    else onOpenPrintReport(buildInventoryMonitoringReport(records, user.name));
  };

  const pillars: Array<{
    id: InventoryPillar;
    num: string;
    label: string;
    count: number;
    icon: typeof FlaskConical;
  }> = [
    {
      id: 'b3',
      num: '1',
      label: 'B3 (Bahan Berbahaya dan Beracun)',
      count: counts.b3,
      icon: FlaskConical,
    },
    {
      id: 'spill_kit',
      num: '2',
      label: 'Spill Kit (Barcode & Isi 18 Item)',
      count: counts.spillKit,
      icon: PackageCheck,
    },
    {
      id: 'eye_wash',
      num: '3',
      label: 'Eye Washer & Body Washer (Barcode & Ceklis)',
      count: eyeWashUnits.length,
      icon: Droplets,
    },
    {
      id: 'checklist',
      num: '4',
      label: 'Checklist Pemeriksaan Berkala',
      count: counts.checklist,
      icon: ClipboardCheck,
    },
    {
      id: 'monitoring',
      num: '5',
      label: 'Pemantauan Terpusat (Rekap & Tindak Lanjut)',
      count: counts.monitoring,
      icon: Activity,
    },
  ];

  const showSpillKitScanLayout = Boolean(inspectionInlineMode && inspectionCardRecord);
  const showEyeWashScanHeader = Boolean(eyeWashScanPriority && activePillar === 'eye_wash');

  return (
    <div className="space-y-4">
      {/* Scan-priority layout: Checklist Form on VERY TOP, Data Inventaris Spill Kit immediately below */}
      {showSpillKitScanLayout && inspectionCardRecord ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Tampilan Scan Barcode · Ceklis Spill Kit &amp; Data Inventaris
            </span>
            <button
              type="button"
              onClick={() => {
                setInspectionInlineMode(false);
                setInspectionCardRecord(null);
              }}
              className={`min-h-[36px] px-3.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                isDark
                  ? 'bg-[#111C2E] border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Tampilkan Menu Lengkap Inventaris
            </button>
          </div>

          <SpillKitInspectionCardModal
            spillKitRecord={inspectionCardRecord}
            existingLatestCard={latestSpillKitCard}
            user={user}
            inlineMode
            onClose={() => {
              setInspectionInlineMode(false);
              setInspectionCardRecord(null);
            }}
            onSaveCard={onCreateRecord}
            onOpenPrintReport={onOpenPrintReport}
            onOpenBarcodeLabel={(rec) => setBarcodeLabelRecord(rec)}
          />

          <div className="flex items-center gap-2 pt-2">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Data Inventaris Spill Kit ({visibleRecords.filter(isSpillKitInventoryRecord).length} Titik)
            </span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <SpillKitInventorySection
            ref={spillKitRef}
            user={user}
            theme={theme}
            records={visibleRecords}
            onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
            onVerifyRecord={onVerifyRecord}
            onStartChecklistForItem={handleStartChecklistForItem}
            onOpenPrintReport={onOpenPrintReport}
            onOpenBarcodeLabel={setBarcodeLabelRecord}
            onOpenBarcodeScanner={onOpenBarcodeScanner}
            onOpenBatchBarcodeExport={() => setBatchSpillKitQrOpen(true)}
          />
        </div>
      ) : (
        <>
      {showEyeWashScanHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Tampilan Scan Barcode · Ceklis Mingguan &amp; Data Inventaris Eye Washer / Body Washer
          </span>
          <button
            type="button"
            onClick={() => setEyeWashScanPriority(false)}
            className={`min-h-[36px] px-3.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              isDark
                ? 'bg-[#111C2E] border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Tampilkan Menu Lengkap Inventaris
          </button>
        </div>
      ) : (
        <>
      {/* Module Header — kartu yang sama dengan KDM & Air Limbah: ikon modul,
          label cabang, judul horizontal, kontrol di kanan, alur data di bawah */}
      <div className={`rounded-2xl border p-5 ${cardSurface}`}>
        <div className="page-header page-header-start">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-purple-600 to-violet-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <FlaskConical className="w-6 h-6" />
            </div>
            <div className="min-w-[8.5rem]">
              <div className="whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                Lingkungan · MHKN
              </div>
              <h1 className="whitespace-nowrap text-lg sm:text-2xl leading-snug font-extrabold tracking-tight mt-0.5 page-header-title">
                Data Inventaris
              </h1>
            </div>
          </div>

        <div className="page-header-actions">
          {activePillar === 'spill_kit' && (
            <button
              type="button"
              disabled={spillKitRecords.length === 0}
              onClick={() => setBatchSpillKitQrOpen(true)}
              className={`h-9 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                isDark
                  ? 'bg-[#111C2E] border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'bg-white border-[#DCE7F3] text-slate-700 hover:border-[#0054A6]/60 hover:text-[#0054A6]'
              }`}
            >
              <QrCode className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
              <span>Export Semua Barcode ({spillKitRecords.length})</span>
            </button>
          )}
          {onOpenBarcodeScanner && (
            <button
              type="button"
              onClick={onOpenBarcodeScanner}
              className="h-9 px-3.5 rounded-xl bg-[#00A651] hover:bg-[#008A43] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Barcode className="w-4 h-4" />
              <span>Scan Barcode QR</span>
            </button>
          )}
          {activePillar !== 'eye_wash' && (
            <>
              <YearSelect id="inventaris-lingkungan-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
              <MonthSelect id="inventaris-lingkungan-month-filter" value={monthFilter} onChange={setMonthFilter} />
              <span className="text-xs font-semibold opacity-80 whitespace-nowrap">
                Menampilkan {visibleRecords.length} dari {records.length} data
              </span>
              <ExportAllButton onExport={handleExportAllData} />
              <ExportAllButton onExport={handleExportSubbagian} label="Export Subbagian Ini" title="Unduh data subbagian yang sedang dibuka sebagai Excel, PDF, atau Word" />
              <button
                type="button"
                onClick={handleQuickExport}
                className={`h-9 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  isDark
                    ? 'bg-[#111C2E] border-slate-700 text-slate-200 hover:bg-slate-800'
                    : 'bg-white border-[#DCE7F3] text-slate-700 hover:border-[#0054A6]/60 hover:text-[#0054A6]'
                }`}
              >
                <FileDown className="w-4 h-4" />
                <span>Export Laporan</span>
              </button>
              <button
                type="button"
                onClick={handleQuickCreate}
                className="h-9 px-4 rounded-xl bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {activePillar === 'b3'
                    ? 'Tambah Inventaris B3'
                    : activePillar === 'spill_kit'
                      ? 'Tambah Spill Kit'
                      : 'Isi Checklist Pemeriksaan'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

        {/* Connected Alur Data Strip: Pendataan -> Checklist -> Pemantauan */}
        <div
          className={`mt-4 pt-4 border-t flex flex-wrap items-center gap-2 text-xs ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <span className="font-bold text-slate-500 dark:text-slate-400 mr-1">
            Alur Data Inventaris:
          </span>
          <button
            type="button"
            onClick={() => setActivePillar('b3')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activePillar === 'b3' || activePillar === 'spill_kit' || activePillar === 'eye_wash'
                ? 'bg-purple-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Pendataan B3, Spill Kit &amp; Eye Washer
          </button>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => setActivePillar('checklist')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activePillar === 'checklist'
                ? 'bg-gradient-to-r from-purple-600 to-violet-500 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Checklist Pemeriksaan
          </button>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => setActivePillar('monitoring')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
              activePillar === 'monitoring'
                ? 'bg-purple-600 text-white'
                : isDark
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Pemantauan Terpusat
          </button>
        </div>
      </div>

      {/* 5 Downward-Wrapping Pillar Buttons (same layout as Proteksi Kebakaran, zero horizontal scroll) */}
      <div className="space-y-2.5 border-b border-slate-200 dark:border-slate-800 pb-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {pillars.map(({ id, num, label, count, icon: Icon }) => {
            const active = activePillar === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActivePillar(id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors text-left cursor-pointer ${
                  active
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-purple-500/60 hover:text-purple-600 dark:hover:text-purple-300'
                }`}
              >
                <span
                  className={`font-mono text-[10px] font-bold w-5 h-5 rounded inline-flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-purple-50 dark:bg-slate-800 text-purple-600 dark:text-purple-300'
                  }`}
                >
                  {num}
                </span>
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
        </>
      )}

      {/* Active Tab Content */}
      {activePillar === 'b3' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setB3ViewMode('table')}
                className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  b3ViewMode === 'table'
                    ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Tabel Inventaris B3 (Standar)</span>
              </button>
              <button
                type="button"
                onClick={() => setB3ViewMode('explorer')}
                className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  b3ViewMode === 'explorer'
                    ? 'bg-white dark:bg-[#111C2E] text-[#00A651] dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Peta Bahan &amp; Sebaran Lokasi B3</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {b3ViewMode === 'table'
                ? 'Menampilkan tabel resmi Inventaris B3 MHKN tanpa perubahan format.'
                : 'Tampilan fleksibel: telusuri jenis bahan B3 & lokasi penyimpanannya di seluruh rumah sakit.'}
            </p>
          </div>

          {b3ViewMode === 'table' ? (
            <B3InventorySection
              ref={b3Ref}
              user={user}
              theme={theme}
              records={visibleRecords}
              onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
              onVerifyRecord={onVerifyRecord}
              onStartChecklistForItem={handleStartChecklistForItem}
              onOpenPrintReport={onOpenPrintReport}
            />
          ) : (
            <B3MaterialLocationExplorer
              theme={theme}
              records={visibleRecords}
              onStartChecklistForItem={handleStartChecklistForItem}
            />
          )}
        </div>
      )}

      {activePillar === 'spill_kit' && (
        <SpillKitInventorySection
          ref={spillKitRef}
          user={user}
          theme={theme}
          records={visibleRecords}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onStartChecklistForItem={handleStartChecklistForItem}
          onOpenPrintReport={onOpenPrintReport}
          onOpenBarcodeLabel={setBarcodeLabelRecord}
          onOpenBarcodeScanner={onOpenBarcodeScanner}
          onOpenBatchBarcodeExport={() => setBatchSpillKitQrOpen(true)}
        />
      )}

      {activePillar === 'eye_wash' && (
        <EyeWashSection
          user={user}
          units={eyeWashUnits}
          initialInspectUnitId={initialInspectEyeWashId}
          onClearInitialInspect={onClearInitialEyeWash}
          scanPriorityMode={eyeWashScanPriority}
          onExitScanPriority={() => setEyeWashScanPriority(false)}
          onCreateUnit={onCreateEyeWash}
          onUpdateUnit={onUpdateEyeWash}
          onSaveInspection={onSaveEyeWashInspection}
          onDeleteUnit={onDeleteEyeWash}
          onOpenScanner={onOpenBarcodeScanner}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}

      {activePillar === 'checklist' && (
        <InventoryChecklistSection
          ref={checklistRef}
          user={user}
          theme={theme}
          records={visibleRecords}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
          onOpenSpillKitCard={setInspectionCardRecord}
        />
      )}

      {activePillar === 'monitoring' && (
        <InventoryMonitoringSection
          user={user}
          theme={theme}
          records={visibleRecords}
          onStartChecklistForItem={handleStartChecklistForItem}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}
        </>
      )}

      {/* Spill Kit Barcode & QR Sticker Modal */}
      <SpillKitBarcodeLabelModal
        record={barcodeLabelRecord}
        onClose={() => setBarcodeLabelRecord(null)}
        onOpenInspectionCard={(rec) => {
          setBarcodeLabelRecord(null);
          setInspectionInlineMode(false);
          setInspectionCardRecord(rec);
        }}
      />

      {/* Batch 4-Per-Page Barcode PDF/Print Export for Spill Kit B3 */}
      <BatchBarcodeExportModal
        open={batchSpillKitQrOpen}
        themeKey="spill_kit"
        categoryLabel="Spill Kit B3"
        fileSlug="spill-kit-b3"
        items={spillKitRecords.map<BatchBarcodeCardItem>((rec) => {
          const inv = rec.inventoryData;
          const boxContents =
            inv?.boxContents && inv.boxContents.length > 0
              ? inv.boxContents
              : createSpillKitBoxContents();
          const availableCount = boxContents.filter((c) => c.available).length;
          const assetCode = inv?.assetCode || rec.code;
          return {
            id: rec.id,
            equipmentCategoryTitle: 'SPILL KIT B3',
            headerBadge: SPILL_KIT_CARD_DOC_CODE,
            unitCode: assetCode,
            unitPrimaryLocation: rec.location,
            unitSubLocation: inv?.itemName || rec.title,
            barcodeValue: getSpillKitBarcodeValue(rec),
            metadataItems: [
              { label: 'Unit / Area', value: rec.location },
              { label: 'Jenis Kit', value: inv?.spillKitType || 'Spill Kit B3 & Infeksius' },
              { label: 'Isi Standar', value: `${availableCount}/${boxContents.length} Komponen` },
              { label: 'Kode Dokumen', value: SPILL_KIT_CARD_DOC_CODE },
            ],
          };
        })}
        onClose={() => setBatchSpillKitQrOpen(false)}
      />

      {/* Official FRM/MHG/FGA/014-00 Weekly Spill Kit Inspection Card Modal (when not in scan-priority inline mode) */}
      {!showSpillKitScanLayout && (
        <SpillKitInspectionCardModal
          spillKitRecord={inspectionCardRecord}
          existingLatestCard={latestSpillKitCard}
          user={user}
          onClose={() => setInspectionCardRecord(null)}
          onSaveCard={onCreateRecord}
          onOpenPrintReport={onOpenPrintReport}
          onOpenBarcodeLabel={(rec) => {
            setInspectionCardRecord(null);
            setBarcodeLabelRecord(rec);
          }}
        />
      )}
    </div>
  );
}

