import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCountRecapSheet,
  buildRecordSheets,
  downloadExportWorkbook,
  type ExportFormat,
  objectsToSheet,
  TENANT_EXPORT_SIGNATORIES,
  type ExportSheetData,
} from '../utils/exportAllData';
import { catalogFlow } from '../utils/exportFlows';
import { buildFacilityRoundSheets } from '../utils/facilityRoundSheets';
import {
  buildYearOptions,
  filterByYear,
  filterRecordsByYear,
  recordYear,
  yearFilterLabel,
} from '../utils/yearOptions';
import {
  buildMonthlyCorrectionSheet,
  monthlyCorrectionMarkerForMonthKey,
  readMonthlyCorrectionsMap,
} from '../utils/monthlyCorrections';
import { ExportAllButton } from './ExportAllButton';
import { YearSelect } from './YearSelect';
import {
  BriefcaseMedical,
  ClipboardCheck,
  FileText,
  HardHat,
  Plus,
  Printer,
  ScanLine,
  Store,
} from 'lucide-react';
import { ModuleHeaderCard } from './ModuleHeaderCard';
import {
  isInspeksiTenantRecord,
  isKotakP3kRecord,
  isRiskAreaRecord,
  isRondeFasilitasRecord,
  isWorkPermitRecord,
} from '../data/workSafetyConfig';
import type {
  ApdInventoryItem,
  HseRecord,
  KotakP3kUnit,
  ModuleId,
  RecordStatus,
  SessionUser,
  TenantProfile,
} from '../types/hse';
import type { PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import {
  FacilityRoundSection,
  type FacilityRoundSectionHandle,
} from './FacilityRoundSection';
import {
  FacilityRoundMhgSection,
  type FacilityRoundMhgHandle,
} from './FacilityRoundMhgSection';
import {
  KotakP3kSection,
  type KotakP3kInspectionSavePayload,
} from './KotakP3kSection';
import {
  ApdInventorySection,
  type ApdInventorySectionHandle,
} from './ApdInventorySection';
import { formatApdJumlah, formatApdKeterangan } from '../data/apdInventorySeed';
import {
  TenantAuditSection,
  type TenantAuditSectionHandle,
} from './TenantAuditSection';
import { PeminjamanApdSection, type PeminjamanApdHandle } from './PeminjamanApdSection';
import { isPeminjamanRecord, buildPeminjamanReport } from '../utils/peminjamanApd';
import {
  WorkPermitJsaSection,
  type WorkPermitJsaHandle,
} from './WorkPermitJsaSection';

export type WorkSafetyPillar =
  | 'work_permit'
  | 'ronde_fasilitas'
  | 'inspeksi_tenant'
  | 'kotak_p3k'
  | 'data_inventaris_apd'
  | 'peminjaman_apd';

interface WorkSafetyWorkspaceProps {
  user: SessionUser;
  theme: ThemeMode;
  customLogoUrl?: string | null;
  tenants: TenantProfile[];
  kotakP3kUnits: KotakP3kUnit[];
  apdInventory: ApdInventoryItem[];
  records: HseRecord[];
  initialInspectRecordId?: string | null;
  onClearInitialInspect?: () => void;
  initialPillar?: WorkSafetyPillar | null;
  initialInspectP3kId?: string | null;
  onClearInitialSafetyTarget?: () => void;
  onOpenBarcodeScanner?: () => void;
  onCreateTenant: (payload: Partial<TenantProfile>) => Promise<void>;
  onUpdateTenant: (id: string, payload: Partial<TenantProfile>) => Promise<void>;
  onDeleteTenant: (id: string) => Promise<void>;
  onCreateKotakP3k: (payload: Partial<KotakP3kUnit>) => Promise<void>;
  onUpdateKotakP3k: (id: string, payload: Partial<KotakP3kUnit>) => Promise<void>;
  onSaveKotakP3kInspection: (id: string, payload: KotakP3kInspectionSavePayload) => Promise<void>;
  onDeleteKotakP3k: (id: string) => Promise<void>;
  onCreateApdItem: (payload: Partial<ApdInventoryItem>) => Promise<void>;
  onUpdateApdItem: (id: string, payload: Partial<ApdInventoryItem>) => Promise<void>;
  onDeleteApdItem: (id: string) => Promise<void>;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onAddRecord?: (moduleId: ModuleId, defaultSubCategory?: string) => void;
  /**
   * Deep-link record Daftar Area Berisiko diteruskan ke Perpustakaan
   * Dokumen (bagian tersebut tidak lagi tampil di Keselamatan Kerja).
   */
  onRedirectRiskAreaRecord?: (recordId: string) => void;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export function WorkSafetyWorkspace({
  user,
  theme,
  tenants,
  kotakP3kUnits: allKotakP3kUnits,
  apdInventory,
  records: allRecords,
  initialInspectRecordId,
  onClearInitialInspect,
  initialPillar,
  initialInspectP3kId,
  onClearInitialSafetyTarget,
  onOpenBarcodeScanner,
  onCreateTenant,
  onUpdateTenant,
  onDeleteTenant,
  onCreateKotakP3k,
  onUpdateKotakP3k,
  onSaveKotakP3kInspection,
  onDeleteKotakP3k,
  onCreateApdItem,
  onUpdateApdItem,
  onDeleteApdItem,
  onCreateRecord,
  onDeleteRecord,
  onUpdateRecord,
  onRedirectRiskAreaRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: WorkSafetyWorkspaceProps) {
  // Filter tahun bersama (rentang: tahun data tertua/2026 s.d. tahun berjalan + 10).
  const [yearFilter, setYearFilter] = useState<string>('SEMUA');
  const moduleAllRecords = useMemo(
    () => allRecords.filter((r) => r.moduleId === 'k3_keselamatan_kerja'),
    [allRecords]
  );
  const availableYears = useMemo(
    () => buildYearOptions([...moduleAllRecords.map((r) => recordYear(r)), ...allKotakP3kUnits.map((u) => u.year)]),
    [moduleAllRecords, allKotakP3kUnits]
  );
  const records = useMemo(
    () => filterRecordsByYear(allRecords, yearFilter),
    [allRecords, yearFilter]
  );
  const yearScopedModuleRecords = useMemo(
    () => filterRecordsByYear(moduleAllRecords, yearFilter),
    [moduleAllRecords, yearFilter]
  );
  const kotakP3kUnits = useMemo(
    () => filterByYear(allKotakP3kUnits, yearFilter, (u) => u.year),
    [allKotakP3kUnits, yearFilter]
  );
  const buildApdInventorySheet = (): ExportSheetData => ({
    name: 'Data Inventaris APD',
    headers: ['No', 'Posisi', 'Jenis', 'Jumlah', 'Keterangan'],
    rows: [...apdInventory]
      .sort((a, b) => a.no - b.no)
      .map((item) => [
        item.displayNo,
        item.posisi,
        item.jenis,
        formatApdJumlah(item),
        formatApdKeterangan(item),
      ]),
    columnWidths: [8, 34, 38, 24, 30],
    note: 'Data inventaris Alat Pelindung Diri (APD) Keselamatan Kerja. Jumlah ditampilkan apa adanya sesuai data (mis. 5 PCK ISI 60 PASANG).',
  });
  const handleExportAllData = async (format: ExportFormat) => {
    const correctionsMap = readMonthlyCorrectionsMap();
    await downloadExportWorkbook({
      flows: catalogFlow('k3_keselamatan_kerja'),
      title: 'Export Semua Data — Keselamatan Kerja',
      slug: 'keselamatan-kerja',
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets: [
        ...buildRecordSheets(yearScopedModuleRecords),
        ...buildFacilityRoundSheets(yearScopedModuleRecords.filter(isRondeFasilitasRecord)),
        objectsToSheet('Tenant', tenants as unknown as Record<string, unknown>[]),
        objectsToSheet(
          'Kotak P3K',
          kotakP3kUnits.map((u) => ({
            ...u,
            inspections: Object.entries(u.inspections ?? {})
              .map(([bulan, insp]) => `${bulan}: ${insp?.tanggalDiperiksa ?? ''} oleh ${insp?.pemeriksaName ?? ''}`)
              .join(' | '),
          })) as unknown as Record<string, unknown>[]
        ),
        {
          name: 'Inspeksi Kotak P3K',
          headers: ['Nomor Kotak', 'Lokasi', 'Unit/Ruangan', 'Tahun', 'Bulan', 'Tanggal Diperiksa', 'Pemeriksa', 'Kotak Tertutup', 'Hasil Item', 'Catatan', 'Koreksi Admin'],
          rows: kotakP3kUnits.flatMap((u) =>
            Object.entries(u.inspections ?? {}).map(([bulan, insp]) => [
              u.nomor, u.lokasi, u.unitRuangan, u.year, bulan,
              insp?.tanggalDiperiksa ?? '', insp?.pemeriksaName ?? '', insp?.kotakTertutup ?? '',
              Object.entries(insp?.itemChecks ?? {}).map(([k, v]) => `${k}: ${v || '-'}`).join('; '),
              insp?.catatan ?? '',
              monthlyCorrectionMarkerForMonthKey(correctionsMap, 'kotak-p3k', u.year, bulan),
            ])
          ),
        },
        buildApdInventorySheet(),
        ...(['APD', 'TOA'] as const).map((k) => {
          const rep = buildPeminjamanReport(yearScopedModuleRecords, k, user.name);
          return { name: `Data Pemakaian ${k}`, headers: rep.headers, rows: rep.rows };
        }),
        buildMonthlyCorrectionSheet(['kotak-p3k'], yearFilter),
        buildCountRecapSheet('Rekap Tenant & P3K', tenants, [
          { label: 'Tenant per Status', keyFn: (t) => t.status },
          { label: 'Tenant per Kategori', keyFn: (t) => t.category },
        ], [['Total kotak P3K', kotakP3kUnits.length], ['Total item APD', apdInventory.length]]),
      ],
    }, format);
  };
  const handleExportSubbagian = async (format: ExportFormat) => {
    if (activePillar === 'data_inventaris_apd') {
      await downloadExportWorkbook({
        flows: catalogFlow('k3_keselamatan_kerja'),
        title: 'Export Subbagian — Data Inventaris APD',
        slug: 'keselamatan-kerja-data_inventaris_apd',
        yearLabel: yearFilterLabel(yearFilter),
        preparedBy: user.name,
        sheets: [buildApdInventorySheet()],
      }, format);
      return;
    }
    if (activePillar === 'peminjaman_apd') {
      await downloadExportWorkbook({
        flows: catalogFlow('k3_keselamatan_kerja'),
        title: 'Export Subbagian — Peminjaman APD & TOA',
        slug: 'keselamatan-kerja-peminjaman_apd',
        yearLabel: yearFilterLabel(yearFilter),
        preparedBy: user.name,
        sheets: (['APD', 'TOA'] as const).map((k) => {
          const rep = buildPeminjamanReport(yearScopedModuleRecords, k, user.name);
          return { name: `Data Pemakaian ${k}`, headers: rep.headers, rows: rep.rows };
        }),
      }, format);
      return;
    }
    const pillarMap = {
      work_permit: ['Izin Kerja (Work Permit)', isWorkPermitRecord],
      ronde_fasilitas: ['Ronde Fasilitas', isRondeFasilitasRecord],
      inspeksi_tenant: ['Inspeksi Tenant', isInspeksiTenantRecord],
      kotak_p3k: ['Kotak P3K', isKotakP3kRecord],
    } as const;
    const [label, pred] = pillarMap[activePillar];
    const sheets: ExportSheetData[] = buildRecordSheets(yearScopedModuleRecords.filter(pred));
    if (activePillar === 'ronde_fasilitas') {
      sheets.push(...buildFacilityRoundSheets(yearScopedModuleRecords.filter(pred)));
    }
    if (activePillar === 'inspeksi_tenant') {
      sheets.push(objectsToSheet('Tenant', tenants as unknown as Record<string, unknown>[]));
    }
    if (activePillar === 'kotak_p3k') {
      sheets.push(
        objectsToSheet('Kotak P3K', kotakP3kUnits.map((u) => ({ ...u, inspections: undefined })) as unknown as Record<string, unknown>[])
      );
      sheets.push(buildMonthlyCorrectionSheet(['kotak-p3k'], yearFilter));
    }
    await downloadExportWorkbook({
      flows: catalogFlow('k3_keselamatan_kerja'),
      title: `Export Subbagian — ${label}`,
      slug: `keselamatan-kerja-${activePillar}`,
      yearLabel: yearFilterLabel(yearFilter),
      preparedBy: user.name,
      sheets,
      // Ronde Fasilitas: tanpa halaman Pengesahan — tanda tangan
      // berada di dalam formulir contoh (ceklis & notulen).
      hidePengesahan: activePillar === 'ronde_fasilitas',
      // Inspeksi Tenant: penandatangan dokumennya Unit Head HSE dan
      // Kadept FMSGA (bukan empat penandatangan resmi umum).
      signatories:
        activePillar === 'inspeksi_tenant' ? TENANT_EXPORT_SIGNATORIES : undefined,
    }, format);
  };

  const [activePillar, setActivePillar] = useState<WorkSafetyPillar>('work_permit');
  // Ruang lingkup akun (2026-12-28, diperbarui 2026-12-29): tamu
  // hanya bagian yang diajukan (masuk lewat Ajukan Izin Kerja tidak
  // menampilkan Peminjaman APD, dan sebaliknya); Security checklist
  // (Ronde, Inspeksi Tenant, Kotak P3K) + Izin Kerja (lihat
  // pengajuan, input, menyetujui bertanda tangan tahap Security).
  const allowedPillars: WorkSafetyPillar[] =
    user.accessRole === 'tamu'
      ? user.guestTarget === 'peminjaman'
        ? ['peminjaman_apd']
        : user.guestTarget === 'izin_kerja'
          ? ['work_permit']
          : ['kotak_p3k']
      : user.accessRole === 'security'
        ? ['work_permit', 'ronde_fasilitas', 'inspeksi_tenant', 'kotak_p3k']
        : [
            'work_permit',
            'ronde_fasilitas',
            'inspeksi_tenant',
            'kotak_p3k',
            'data_inventaris_apd',
            'peminjaman_apd',
          ];
  useEffect(() => {
    if (!allowedPillars.includes(activePillar)) {
      setActivePillar(allowedPillars[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.accessRole, user.guestTarget, activePillar]);
  const [p3kScanPriority, setP3kScanPriority] = useState(false);
  const workPermitRef = useRef<WorkPermitJsaHandle | null>(null);
  const facilityRoundRef = useRef<FacilityRoundSectionHandle | null>(null);
  const facilityRoundMhgRef = useRef<FacilityRoundMhgHandle | null>(null);
  const [rondeTab, setRondeTab] = useState<'mhkn' | 'mhg'>('mhkn');
  const tenantAuditRef = useRef<TenantAuditSectionHandle | null>(null);
  const apdInventoryRef = useRef<ApdInventorySectionHandle | null>(null);
  const peminjamanRef = useRef<PeminjamanApdHandle | null>(null);

  const pillarCounts = useMemo(
    () => ({
      work_permit: records.filter(isWorkPermitRecord).length,
      ronde_fasilitas: records.filter((r) => isRondeFasilitasRecord(r) || r.rondeMhgData).length,
      inspeksi_tenant: records.filter(isInspeksiTenantRecord).length,
      kotak_p3k: kotakP3kUnits.length,
      data_inventaris_apd: apdInventory.length,
      peminjaman_apd: records.filter(isPeminjamanRecord).length,
    }),
    [records, kotakP3kUnits.length, apdInventory.length]
  );

  // Route incoming barcode scan / dashboard deep-link to Kotak P3K or target pillar
  useEffect(() => {
    if (initialInspectP3kId) {
      setActivePillar('kotak_p3k');
      setP3kScanPriority(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (initialPillar) {
      setActivePillar(initialPillar);
    }
  }, [initialPillar, initialInspectP3kId]);

  // Route incoming record deep-link from Global Search / Notifications to matching pillar
  useEffect(() => {
    if (!initialInspectRecordId) return;
    const target = records.find((r) => r.id === initialInspectRecordId);
    if (target) {
      if (isWorkPermitRecord(target)) setActivePillar('work_permit');
      else if (isRondeFasilitasRecord(target) || target.rondeMhgData) { setActivePillar('ronde_fasilitas'); if (target.rondeMhgData) setRondeTab('mhg'); }
      else if (isInspeksiTenantRecord(target)) setActivePillar('inspeksi_tenant');
      else if (isRiskAreaRecord(target)) {
        // Daftar Area Berisiko kini tampil di Perpustakaan Dokumen.
        onRedirectRiskAreaRecord?.(target.id);
      } else if (isKotakP3kRecord(target)) setActivePillar('kotak_p3k');
      onClearInitialInspect?.();
    }
  }, [initialInspectRecordId, records, onClearInitialInspect, onRedirectRiskAreaRecord]);

  const handleExportCurrent = () => {
    if (activePillar === 'work_permit') {
      workPermitRef.current?.openExportReport();
      return;
    }
    if (activePillar === 'ronde_fasilitas') {
      if (rondeTab === 'mhg') facilityRoundMhgRef.current?.openExportReport();
      else facilityRoundRef.current?.openExportReport();
      return;
    }
    if (activePillar === 'inspeksi_tenant') {
      tenantAuditRef.current?.openExportReport();
      return;
    }
    if (activePillar === 'data_inventaris_apd') {
      apdInventoryRef.current?.openExportReport();
    }
    if (activePillar === 'peminjaman_apd') {
      peminjamanRef.current?.openExportReport();
    }
  };

  const primaryActionLabel = useMemo(() => {
    switch (activePillar) {
      case 'work_permit':
        return 'Input JSA & Izin Kerja';
      case 'ronde_fasilitas':
        return rondeTab === 'mhg' ? 'Input Ronde Fasilitas MHG' : 'Input Ronde Fasilitas MHKN';
      case 'inspeksi_tenant':
        return 'Input Inspeksi Tenant';
      case 'data_inventaris_apd':
        return 'Tambah Data APD';
      case 'peminjaman_apd':
        return 'Ajukan Peminjaman';
      default:
        return 'Input Data';
    }
  }, [activePillar, rondeTab]);

  const handlePrimaryAction = () => {
    if (activePillar === 'work_permit') {
      workPermitRef.current?.openCreateModal();
      return;
    }
    if (activePillar === 'ronde_fasilitas') {
      if (rondeTab === 'mhg') facilityRoundMhgRef.current?.openCreateModal();
      else facilityRoundRef.current?.openCreateModal();
      return;
    }
    if (activePillar === 'inspeksi_tenant') {
      tenantAuditRef.current?.openCreateModal();
      return;
    }
    if (activePillar === 'data_inventaris_apd') {
      apdInventoryRef.current?.openCreateModal();
    }
    if (activePillar === 'peminjaman_apd') {
      peminjamanRef.current?.openCreateModal();
    }
  };

  const hasSelfManagedToolbar = activePillar === 'kotak_p3k';
  const isP3kPriorityActive = p3kScanPriority && activePillar === 'kotak_p3k';

  return (
    <div className="space-y-5 pb-20 md:pb-8">
      {isP3kPriorityActive ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Tampilan Scan Barcode · Ceklis Kotak P3K &amp; Data Inventaris
          </span>
          <button
            type="button"
            onClick={() => setP3kScanPriority(false)}
            className="min-h-[36px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
          >
            Tampilkan Menu Lengkap Keselamatan Kerja
          </button>
        </div>
      ) : (
        <>
            <ModuleHeaderCard
        icon={HardHat}
        tone="amber"
        groupLabel="HSE · MHKN"
        title="Keselamatan Kerja"
        actions={
          <>
            {hasSelfManagedToolbar ? (
              onOpenBarcodeScanner && (
                <button
                  type="button"
                  onClick={onOpenBarcodeScanner}
                  className="min-h-[40px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ScanLine className="w-4 h-4" />
                  <span>Scan Barcode QR</span>
                </button>
              )
            ) : (
              <>
                <YearSelect id="keselamatan-kerja-year-filter" value={yearFilter} onChange={setYearFilter} years={availableYears} />
                <ExportAllButton onExport={handleExportAllData} />
                <ExportAllButton onExport={handleExportSubbagian} label="Export Subbagian Ini" title="Unduh data subbagian yang sedang dibuka sebagai Excel, PDF, atau Word" />
                <button
                  type="button"
                  onClick={handleExportCurrent}
                  className="min-h-[40px] px-3.5 rounded-lg border border-[#0054A6]/30 dark:border-sky-500/40 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100/80 dark:hover:bg-sky-900/50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Pratinjau &amp; Export</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{primaryActionLabel}</span>
                </button>
              </>
            )}

          </>
        }
      >
        {[
          {
            id: 'work_permit' as const,
            num: '1',
            label: 'Izin Kerja (Work Permit)',
            count: pillarCounts.work_permit,
            Icon: FileText,
          },
          {
            id: 'ronde_fasilitas' as const,
            num: '2',
            label: 'Ronde Fasilitas',
            count: pillarCounts.ronde_fasilitas,
            Icon: ClipboardCheck,
          },
          {
            id: 'inspeksi_tenant' as const,
            num: '3',
            label: 'Inspeksi Tenant / Penyewa Lahan',
            count: pillarCounts.inspeksi_tenant,
            Icon: Store,
          },
          {
            id: 'kotak_p3k' as const,
            num: '4',
            label: 'Kotak P3K',
            count: pillarCounts.kotak_p3k,
            Icon: BriefcaseMedical,
          },
          {
            id: 'data_inventaris_apd' as const,
            num: '5',
            label: 'Data Inventaris APD',
            count: pillarCounts.data_inventaris_apd,
            Icon: HardHat,
          },
          {
            id: 'peminjaman_apd' as const,
            num: '6',
            label: 'Peminjaman APD',
            count: pillarCounts.peminjaman_apd,
            Icon: ClipboardCheck,
          },
        ]
          .filter((pillar) => allowedPillars.includes(pillar.id))
          .map(({ id, num, label, count, Icon }) => {
          const active = activePillar === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActivePillar(id)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                  : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-amber-500/60 hover:text-amber-600 dark:hover:text-amber-300'
              }`}
            >
              <span
                className={`font-mono text-[10px] font-bold w-5 h-5 rounded inline-flex items-center justify-center shrink-0 ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-50 dark:bg-slate-800 text-amber-600 dark:text-amber-300'
                }`}
              >
                {num}
              </span>
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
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

      </ModuleHeaderCard>
        </>
      )}

      {activePillar === 'work_permit' ? (
        <WorkPermitJsaSection
          ref={workPermitRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : activePillar === 'ronde_fasilitas' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800 max-w-xl">
            {(
              [
                ['mhkn', 'Ronde Fasilitas MHKN'],
                ['mhg', 'Ronde Fasilitas MHG'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRondeTab(id)}
                className={`min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                  rondeTab === id
                    ? 'bg-[#0054A6] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0054A6] dark:hover:text-sky-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {rondeTab === 'mhg' ? (
            <FacilityRoundMhgSection
              ref={facilityRoundMhgRef}
              user={user}
              records={records}
              onCreateRecord={onCreateRecord}
              onUpdateRecord={onUpdateRecord}
              onDeleteRecord={onDeleteRecord}
              onOpenPrintReport={onOpenPrintReport}
            />
          ) : (
        <FacilityRoundSection
          ref={facilityRoundRef}
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
          onUpdateRecord={onUpdateRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
          )}
        </div>
      ) : activePillar === 'inspeksi_tenant' ? (
        <TenantAuditSection
          ref={tenantAuditRef}
          user={user}
          theme={theme}
          tenants={tenants}
          records={records}
          onCreateTenant={onCreateTenant}
          onUpdateTenant={onUpdateTenant}
          onDeleteTenant={onDeleteTenant}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onVerifyRecord={onVerifyRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : activePillar === 'kotak_p3k' ? (
        <KotakP3kSection
          user={user}
          units={kotakP3kUnits}
          initialInspectUnitId={initialInspectP3kId}
          onClearInitialInspect={onClearInitialSafetyTarget}
          scanPriorityMode={isP3kPriorityActive}
          onExitScanPriority={() => setP3kScanPriority(false)}
          onCreateUnit={onCreateKotakP3k}
          onUpdateUnit={onUpdateKotakP3k}
          onSaveInspection={onSaveKotakP3kInspection}
          onDeleteUnit={onDeleteKotakP3k}
          onOpenScanner={onOpenBarcodeScanner}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : activePillar === 'peminjaman_apd' ? (
        <PeminjamanApdSection
          ref={peminjamanRef}
          user={user}
          records={records}
          apdInventoryItems={apdInventory}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onOpenPrintReport={onOpenPrintReport}
        />
      ) : (
        <ApdInventorySection
          ref={apdInventoryRef}
          user={user}
          items={apdInventory}
          records={records}
          onCreateItem={onCreateApdItem}
          onUpdateItem={onUpdateApdItem}
          onDeleteItem={onDeleteApdItem}
          onOpenPrintReport={onOpenPrintReport}
        />
      )}
    </div>
  );
}
