import { useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch } from '../utils/toastBus';
import { p2k3SearchAliases } from '../utils/unitLabels';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import {
  ArrowUpDown,
  Biohazard,
  BookOpen,
  Bug,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Download,
  Droplets,
  ExternalLink,
  Eye,
  File,
  FileBarChart2,
  FileCheck2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Filter,
  Flame,
  FlaskConical,
  GraduationCap,
  HardHat,
  HeartPulse,
  Landmark,
  LayoutGrid,
  Leaf,
  List,
  Loader2,
  Package,
  Paperclip,
  Printer,
  Recycle,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Trash2,
  Upload,
  UploadCloud,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { FLOWCHART_BRANCHES, MODULE_CATALOG, MODULE_MAP } from '../data/flowchartCatalog';
import type {
  ArchiveDocument,
  ArchiveFolder,
  ArchiveFolderColor,
  FireDrillReport,
  FlowchartBranchId,
  HseRecord,
  IncidentReport,
  ModuleId,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import type { ThemeMode } from '../utils/theme';
import {
  displayRiskAreaSubCategory,
  isRiskAreaRecord,
} from '../data/workSafetyConfig';
import { RiskAreaMappingSection } from './RiskAreaMappingSection';
import {
  downloadCsvReport,
  downloadWordReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import {
  buildPortalDataDocuments,
  type PortalDatasetSnapshot,
  type PortalDocumentGroup,
} from '../utils/portalArchiveCatalog';

export interface StoredDocumentItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  sourceKind:
    | 'archive'
    | 'portal_data'
    | 'record'
    | 'record_photo'
    | 'incident'
    | 'fire_drill'
    | 'fire_drill_photo';
  portalGroup?: PortalDocumentGroup;
  dataCountLabel?: string;
  branch: FlowchartBranchId | 'ARSIP';
  moduleId?: ModuleId;
  moduleLabel: string;
  subCategory: string;
  parentId: string;
  parentCode: string;
  parentTitle: string;
  location: string;
  pic: string;
  folderId: string | null;
  dataUrl?: string;
  serverDownloadPath?: string;
  archiveDoc?: ArchiveDocument;
  reportBuilder?: () => PrintableReportData;
}

export interface CreateArchiveFolderPayload {
  name: string;
  description?: string;
  color: ArchiveFolderColor;
  parentId?: string | null;
}

export interface UpdateArchiveFolderPayload {
  name?: string;
  description?: string;
  color?: ArchiveFolderColor;
  parentId?: string | null;
}

export interface UploadArchiveDocumentPayload {
  folderId: string | null;
  title: string;
  description?: string;
  category?: string;
  file: {
    fileName: string;
    mimeType: string;
    base64Data: string;
  };
}

interface DocumentsArchiveWorkspaceProps {
  token: string;
  user: SessionUser;
  customLogoUrl?: string | null;
  records: HseRecord[];
  incidents: IncidentReport[];
  fireDrillReports: FireDrillReport[];
  portalData?: PortalDatasetSnapshot;
  archiveFolders?: ArchiveFolder[];
  archiveDocuments: ArchiveDocument[];
  archiveFolderAssignments?: Record<string, string | null>;
  onCreateFolder?: (payload: CreateArchiveFolderPayload) => Promise<ArchiveFolder>;
  onUpdateFolder?: (id: string, payload: UpdateArchiveFolderPayload) => Promise<ArchiveFolder>;
  onDeleteFolder?: (id: string) => Promise<void>;
  onUploadDocument: (payload: UploadArchiveDocumentPayload) => Promise<ArchiveDocument>;
  onUpdateDocument?: (
    id: string,
    payload: { folderId?: string | null; title?: string; description?: string; category?: string }
  ) => Promise<ArchiveDocument>;
  onDeleteDocument: (id: string) => Promise<void>;
  onAssignDocumentFolder?: (docKey: string, folderId: string | null) => Promise<void>;
  onOpenRecord: (moduleId: ModuleId, recordId: string) => void;
  onOpenIncident: (incidentId: string) => void;
  onOpenModule: (moduleId: ModuleId) => void;
  onOpenPrintReport?: (report: PrintableReportData) => void;
  /** Tema tampilan untuk bagian Daftar Area Berisiko di perpustakaan. */
  theme?: ThemeMode;
  /** Buat record Daftar Area Berisiko dari Perpustakaan Dokumen. */
  onCreateRecord?: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  /** Verifikasi record Daftar Area Berisiko dari Perpustakaan Dokumen. */
  onVerifyRecord?: (
    recordId: string,
    status: RecordStatus,
    verificationNote: string
  ) => Promise<void>;
  /** Record Daftar Area Berisiko yang langsung dibuka detailnya. */
  initialInspectRiskAreaId?: string | null;
  onClearInitialInspectRiskArea?: () => void;
}

type BranchFilterTab = 'ALL' | FlowchartBranchId | 'ARSIP';
type SortOption = 'default' | 'name_asc' | 'newest' | 'code_asc';
type ViewLayout = 'cards' | 'list';

const MODULE_ICONS: Record<ModuleId, typeof ClipboardCheck> = {
  sustainability_report: FileBarChart2,
  pelatihan: GraduationCap,
  k3_keselamatan_kerja: HardHat,
  k3_kesehatan_kerja: HeartPulse,
  k3_proteksi_kebakaran: Flame,
  k3_kedaruratan_bencana: Siren,
  k3_konstruksi_renovasi: Wrench,
  k3_pelaporan_insiden: ShieldAlert,
  k3_laporan_p2k3: FileCheck2,
  ling_sla: Scale,
  ling_inventaris: FlaskConical,
  ling_pest_control: Bug,
  ling_air_limbah: Droplets,
  ling_pengukuran_kerja: Wind,
  ling_kdm: ClipboardCheck,
  ling_limbah_b3: Biohazard,
  ling_sampah_domestik: Recycle,
  ling_laporan_lingkungan: Leaf,
};

const ARCHIVE_CATEGORIES = [
  'Kebijakan & SOP',
  'Izin & Sertifikat',
  'Laporan HSE',
  'Hasil Uji & Kalibrasi',
  'Audit & Inspeksi',
  'Pelatihan & Sosialisasi',
  'Dokumen Umum',
] as const;

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIdx + 1);
  return Math.max(0, Math.round((base64.length * 3) / 4));
}

function inferMimeFromDataUrl(dataUrl: string, fileName: string): string {
  const match = dataUrl.match(/^data:([^;]+);/);
  if (match && match[1]) return match[1];
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'application/octet-stream';
}

export function collectAllStoredDocuments(
  records: HseRecord[],
  incidents: IncidentReport[],
  fireDrillReports: FireDrillReport[],
  archiveDocuments: ArchiveDocument[] = [],
  archiveFolderAssignments: Record<string, string | null> = {},
  portalData?: PortalDatasetSnapshot,
  preparedBy = 'Unit Head HSE'
): StoredDocumentItem[] {
  const items: StoredDocumentItem[] = [];

  if (portalData) {
    const generated = buildPortalDataDocuments(portalData, preparedBy, archiveFolderAssignments);
    for (const g of generated) {
      items.push(g);
    }
  }

  for (const adoc of archiveDocuments) {
    items.push({
      id: `arch-${adoc.id}`,
      fileName: adoc.fileName,
      mimeType: adoc.mimeType || 'application/octet-stream',
      sizeBytes: adoc.sizeBytes || 0,
      uploadedAt: adoc.uploadedAt || adoc.updatedAt,
      sourceKind: 'archive',
      branch: 'ARSIP',
      moduleLabel: 'Unggahan Eksternal',
      subCategory: adoc.category || 'Dokumen Umum',
      parentId: adoc.id,
      parentCode: 'UNGGAHAN',
      parentTitle: adoc.title || adoc.fileName,
      location: adoc.description || 'Dokumen Eksternal HSE',
      pic: adoc.uploadedBy || '-',
      folderId: null,
      serverDownloadPath: `/api/archive/documents/${encodeURIComponent(adoc.id)}/file`,
      archiveDoc: adoc,
    });
  }

  for (const rec of records) {
    const mod = MODULE_MAP[rec.moduleId];
    const branch: FlowchartBranchId = mod?.branch ?? 'TATA_KELOLA';
    const moduleLabel = mod?.shortTitle ?? rec.moduleId;

    if (rec.attachment && (rec.attachment.fileName || rec.attachment.dataUrl)) {
      const id = `rec-att-${rec.id}`;
      items.push({
        id,
        fileName: rec.attachment.fileName || `${rec.code}-lampiran`,
        mimeType:
          rec.attachment.mimeType ||
          (rec.attachment.dataUrl
            ? inferMimeFromDataUrl(rec.attachment.dataUrl, rec.attachment.fileName || '')
            : 'application/octet-stream'),
        sizeBytes:
          rec.attachment.sizeBytes ||
          (rec.attachment.dataUrl ? estimateDataUrlBytes(rec.attachment.dataUrl) : 0),
        uploadedAt: rec.attachment.uploadedAt || rec.createdAt || rec.date,
        sourceKind: 'record',
        branch,
        moduleId: rec.moduleId,
        moduleLabel,
        subCategory: displayRiskAreaSubCategory(rec) || moduleLabel,
        parentId: rec.id,
        parentCode: rec.code,
        parentTitle: rec.title,
        location: rec.location || '-',
        pic: rec.pic || '-',
        folderId: null,
        dataUrl: rec.attachment.dataUrl,
      });
    }

    const ftPhotos = rec.facilityTourData?.documentationPhotos;
    if (Array.isArray(ftPhotos) && ftPhotos.length > 0) {
      ftPhotos.forEach((photo, idx) => {
        if (!photo?.dataUrl) return;
        const fname = photo.fileName || `foto-facility-tour-${idx + 1}.jpg`;
        const id = `rec-ftphoto-${rec.id}-${photo.id || idx}`;
        items.push({
          id,
          fileName: fname,
          mimeType: inferMimeFromDataUrl(photo.dataUrl, fname),
          sizeBytes: estimateDataUrlBytes(photo.dataUrl),
          uploadedAt: rec.facilityTourData?.documentationDate || rec.createdAt || rec.date,
          sourceKind: 'record_photo',
          branch,
          moduleId: rec.moduleId,
          moduleLabel,
          subCategory: photo.caption
            ? `${rec.subCategory || 'Facility Tour'} · ${photo.caption}`
            : rec.subCategory || 'Foto Facility Tour',
          parentId: rec.id,
          parentCode: rec.code,
          parentTitle: rec.title,
          location: rec.location || '-',
          pic: rec.pic || '-',
          folderId: null,
          dataUrl: photo.dataUrl,
        });
      });
    }

    const taItems = rec.tenantAuditData?.items;
    if (Array.isArray(taItems) && taItems.length > 0) {
      taItems.forEach((entry, idx) => {
        if (!entry?.dokumentasiTemuan) return;
        const fname = entry.dokumentasiTemuanName || `temuan-tenant-${idx + 1}.jpg`;
        const id = `rec-taphoto-${rec.id}-${entry.id || idx}`;
        items.push({
          id,
          fileName: fname,
          mimeType: inferMimeFromDataUrl(entry.dokumentasiTemuan, fname),
          sizeBytes: estimateDataUrlBytes(entry.dokumentasiTemuan),
          uploadedAt: rec.createdAt || rec.date,
          sourceKind: 'record_photo',
          branch,
          moduleId: rec.moduleId,
          moduleLabel,
          subCategory: entry.temuan
            ? `Audit Tenant · ${entry.temuan.slice(0, 60)}`
            : 'Dokumentasi Audit Tenant',
          parentId: rec.id,
          parentCode: rec.code,
          parentTitle: rec.title,
          location: rec.location || '-',
          pic: rec.pic || '-',
          folderId: null,
          dataUrl: entry.dokumentasiTemuan,
        });
      });
    }
  }

  for (const inc of incidents) {
    if (inc.attachment && (inc.attachment.fileName || inc.attachment.dataUrl)) {
      const id = `inc-att-${inc.id}`;
      items.push({
        id,
        fileName: inc.attachment.fileName || `${inc.code}-lampiran`,
        mimeType:
          inc.attachment.mimeType ||
          (inc.attachment.dataUrl
            ? inferMimeFromDataUrl(inc.attachment.dataUrl, inc.attachment.fileName || '')
            : 'application/octet-stream'),
        sizeBytes:
          inc.attachment.sizeBytes ||
          (inc.attachment.dataUrl ? estimateDataUrlBytes(inc.attachment.dataUrl) : 0),
        uploadedAt: inc.attachment.uploadedAt || inc.createdAt || inc.occurredAt,
        sourceKind: 'incident',
        branch: 'K3',
        moduleId: 'k3_pelaporan_insiden',
        moduleLabel: MODULE_MAP.k3_pelaporan_insiden?.shortTitle ?? 'Pelaporan Insiden',
        subCategory: inc.category || 'Lampiran Insiden',
        parentId: inc.id,
        parentCode: inc.code,
        parentTitle: inc.title,
        location: inc.location || '-',
        pic: inc.reporterName || '-',
        folderId: null,
        dataUrl: inc.attachment.dataUrl,
      });
    }

    if (inc.bloodCheck) {
      const labEntries: Array<{ key: string; label: string; att?: typeof inc.attachment }> = [
        { key: 'init', label: 'Hasil Lab Awal', att: inc.bloodCheck.initialLabAttachment },
        ...(inc.bloodCheck.rounds ?? []).map((r) => ({
          key: `r${r.round}`,
          label: `Hasil Lab ${r.label}`,
          att: r.labAttachment,
        })),
      ];
      for (const entry of labEntries) {
        if (!entry.att || (!entry.att.fileName && !entry.att.dataUrl)) continue;
        const id = `inc-lab-${inc.id}-${entry.key}`;
        items.push({
          id,
          fileName: entry.att.fileName || `${inc.code}-${entry.key}-lab`,
          mimeType:
            entry.att.mimeType ||
            (entry.att.dataUrl
              ? inferMimeFromDataUrl(entry.att.dataUrl, entry.att.fileName || '')
              : 'application/octet-stream'),
          sizeBytes:
            entry.att.sizeBytes ||
            (entry.att.dataUrl ? estimateDataUrlBytes(entry.att.dataUrl) : 0),
          uploadedAt: entry.att.uploadedAt || inc.createdAt || inc.occurredAt,
          sourceKind: 'incident',
          branch: 'K3',
          moduleId: 'k3_pelaporan_insiden',
          moduleLabel: MODULE_MAP.k3_pelaporan_insiden?.shortTitle ?? 'Pelaporan Insiden',
          subCategory: entry.label,
          parentId: inc.id,
          parentCode: inc.code,
          parentTitle: `${inc.title} — ${entry.label}`,
          location: inc.location || '-',
          pic: inc.affectedPerson || inc.reporterName || '-',
          folderId: null,
          dataUrl: entry.att.dataUrl,
        });
      }
    }

    if (inc.investigationReport?.evidenceAttachments?.length) {
      inc.investigationReport.evidenceAttachments.forEach((ev, idx) => {
        if (!ev.fileName && !ev.dataUrl) return;
        const id = `inc-inv-ev-${inc.id}-${ev.id || idx}`;
        items.push({
          id,
          fileName: ev.fileName || `${inc.code}-bukti-investigasi-${idx + 1}`,
          mimeType:
            ev.mimeType ||
            (ev.dataUrl
              ? inferMimeFromDataUrl(ev.dataUrl, ev.fileName || '')
              : 'application/octet-stream'),
          sizeBytes: ev.sizeBytes || (ev.dataUrl ? estimateDataUrlBytes(ev.dataUrl) : 0),
          uploadedAt: ev.uploadedAt || inc.investigationReport?.createdAt || inc.createdAt,
          sourceKind: 'incident',
          branch: 'K3',
          moduleId: 'k3_pelaporan_insiden',
          moduleLabel: MODULE_MAP.k3_pelaporan_insiden?.shortTitle ?? 'Pelaporan Insiden',
          subCategory: 'Bukti Investigasi PDCA',
          parentId: inc.id,
          parentCode: inc.investigationReport?.reportNumber || inc.code,
          parentTitle: ev.caption || `${inc.title} (Bukti Investigasi)`,
          location: inc.location || '-',
          pic: inc.investigationReport?.createdBy || inc.reporterName || '-',
          folderId: null,
          dataUrl: ev.dataUrl,
        });
      });
    }
  }

  for (const fd of fireDrillReports) {
    if (fd.document && fd.document.fileName) {
      const id = `fd-doc-${fd.id}`;
      items.push({
        id,
        fileName: fd.document.fileName,
        mimeType: fd.document.mimeType || 'application/pdf',
        sizeBytes: fd.document.sizeBytes || 0,
        uploadedAt: fd.document.uploadedAt || fd.updatedAt || fd.createdAt || fd.tanggal,
        sourceKind: 'fire_drill',
        branch: 'K3',
        moduleId: 'k3_proteksi_kebakaran',
        moduleLabel: MODULE_MAP.k3_proteksi_kebakaran?.shortTitle ?? 'Proteksi Kebakaran',
        subCategory: fd.skenario || 'Laporan Fire Drill',
        parentId: fd.id,
        parentCode: fd.code,
        parentTitle: fd.judulKegiatan,
        location: fd.lokasi || '-',
        pic: fd.koordinator || fd.createdBy || '-',
        folderId: null,
        serverDownloadPath: `/api/fire-drill/${encodeURIComponent(fd.id)}/document`,
      });
    }

    if (fd.photoDataUrl) {
      const photoName = fd.photoName || `${fd.code}-dokumentasi.jpg`;
      const id = `fd-photo-${fd.id}`;
      items.push({
        id,
        fileName: photoName,
        mimeType: inferMimeFromDataUrl(fd.photoDataUrl, photoName),
        sizeBytes: estimateDataUrlBytes(fd.photoDataUrl),
        uploadedAt: fd.updatedAt || fd.createdAt || fd.tanggal,
        sourceKind: 'fire_drill_photo',
        branch: 'K3',
        moduleId: 'k3_proteksi_kebakaran',
        moduleLabel: MODULE_MAP.k3_proteksi_kebakaran?.shortTitle ?? 'Proteksi Kebakaran',
        subCategory: `${fd.skenario || 'Fire Drill'} · Foto`,
        parentId: fd.id,
        parentCode: fd.code,
        parentTitle: fd.judulKegiatan,
        location: fd.lokasi || '-',
        pic: fd.koordinator || fd.createdBy || '-',
        folderId: null,
        dataUrl: fd.photoDataUrl,
      });
    }
  }

  return items;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateId(raw: string): string {
  if (!raw) return '-';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function getFileCategory(
  mimeType: string,
  fileName: string
): 'pdf' | 'image' | 'spreadsheet' | 'portal' | 'other' {
  const mime = (mimeType || '').toLowerCase();
  const lower = (fileName || '').toLowerCase();
  if (mime === 'application/vnd.mhkn-portal-document') return 'portal';
  if (mime === 'application/pdf' || lower.endsWith('.pdf')) return 'pdf';
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/.test(lower)) return 'image';
  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime.includes('csv') ||
    /\.(xlsx?|csv)$/.test(lower)
  ) {
    return 'spreadsheet';
  }
  return 'other';
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file dari perangkat.'));
    reader.readAsDataURL(file);
  });
}

function renderBranchEmblem(
  branchId: FlowchartBranchId | 'ARSIP',
  size: 'sm' | 'md' = 'md',
  onColoredBg = false
) {
  const dim = size === 'sm' ? 'w-4 h-4' : 'w-6 h-6';
  const colorFilter = onColoredBg ? 'brightness-0 invert' : '';
  if (branchId === 'TATA_KELOLA') {
    return (
      <img
        src="/assets/logo-tata-kelola.svg?v=3"
        alt="Logo Tata Kelola HSE"
        referrerPolicy="no-referrer"
        className={`${dim} object-contain shrink-0 bg-transparent ${colorFilter || 'dark:brightness-125'}`}
      />
    );
  }
  if (branchId === 'K3') {
    return (
      <img
        src="/assets/logo-k3-transparent.png"
        alt="Logo K3"
        referrerPolicy="no-referrer"
        className={`${dim} object-contain shrink-0 bg-transparent ${colorFilter || 'dark:brightness-125'}`}
      />
    );
  }
  if (branchId === 'LINGKUNGAN') {
    return (
      <img
        src="/assets/logo-kesling.png?v=2"
        alt="Logo Lingkungan"
        referrerPolicy="no-referrer"
        className={`${dim} object-contain shrink-0 bg-transparent ${colorFilter}`}
      />
    );
  }
  return (
    <Paperclip
      className={`${dim} shrink-0 ${onColoredBg ? 'text-white' : 'text-slate-600 dark:text-slate-300'}`}
    />
  );
}

function sortDocs(docs: StoredDocumentItem[], sortBy: SortOption): StoredDocumentItem[] {
  if (sortBy === 'default') return docs;
  return [...docs].sort((a, b) => {
    if (sortBy === 'name_asc') {
      return (a.parentTitle || a.fileName).localeCompare(b.parentTitle || b.fileName, 'id');
    }
    if (sortBy === 'code_asc') {
      return (a.parentCode || '').localeCompare(b.parentCode || '', 'id');
    }
    return (Date.parse(b.uploadedAt || '') || 0) - (Date.parse(a.uploadedAt || '') || 0);
  });
}

export function DocumentsArchiveWorkspace({
  token,
  user,
  customLogoUrl,
  records,
  incidents,
  fireDrillReports,
  portalData,
  archiveDocuments,
  onUploadDocument,
  onDeleteDocument,
  onOpenRecord,
  onOpenIncident,
  onOpenModule,
  onOpenPrintReport,
  theme,
  onCreateRecord,
  onDeleteRecord,
  onVerifyRecord,
  initialInspectRiskAreaId,
  onClearInitialInspectRiskArea,
}: DocumentsArchiveWorkspaceProps) {
  const [activeBranch, setActiveBranch] = useState<BranchFilterTab>('ALL');
  const [selectedModuleId, setSelectedModuleId] = useState<ModuleId | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [viewLayout, setViewLayout] = useState<ViewLayout>('cards');
  const [expandedIndividualModules, setExpandedIndividualModules] = useState<Record<string, boolean>>({});
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});
  const [individualSubFilter, setIndividualSubFilter] = useState<Record<string, string>>({});
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Tab perpustakaan: dokumen arsip atau Daftar Area Berisiko (bagian ini
  // hanya tampil di Perpustakaan Dokumen; data record-nya tetap sama).
  const [libraryTab, setLibraryTab] = useState<'documents' | 'risk_area'>('documents');
  const riskAreaCount = useMemo(
    () => records.filter(isRiskAreaRecord).length,
    [records]
  );
  const canManageRiskArea = Boolean(onCreateRecord && onVerifyRecord);

  useEffect(() => {
    if (initialInspectRiskAreaId) setLibraryTab('risk_area');
  }, [initialInspectRiskAreaId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if ((e.key === '/' && !isTyping) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Preview & export state
  const [previewDoc, setPreviewDoc] = useState<StoredDocumentItem | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [exportingWordId, setExportingWordId] = useState<string | null>(null);

  // Upload document modal (flat library — category only, no folders)
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState<string>('Kebijakan & SOP');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Delete confirmation modal (for own uploaded docs)
  const [deleteDocTarget, setDeleteDocTarget] = useState<StoredDocumentItem | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const allDocuments = useMemo(
    () =>
      collectAllStoredDocuments(
        records,
        incidents,
        fireDrillReports,
        archiveDocuments,
        {},
        portalData,
        user.name
      ),
    [records, incidents, fireDrillReports, archiveDocuments, portalData, user.name]
  );

  const normalizedQuery = search.trim().toLowerCase();

  // Saringan Tahun + Bulan berdasarkan tanggal dokumen (uploadedAt)
  const ym = useYearMonthFilter(allDocuments, (d) => d.uploadedAt);

  // Compute counts per Sidebar branch and per Sidebar sub-section (module)
  const { branchCounts, moduleCounts } = useMemo(() => {
    const bCounts: Record<BranchFilterTab, number> = {
      ALL: allDocuments.length,
      TATA_KELOLA: 0,
      K3: 0,
      LINGKUNGAN: 0,
      ARSIP: 0,
    };
    const mCounts: Partial<Record<ModuleId, number>> = {};

    for (const doc of allDocuments) {
      if (doc.branch === 'ARSIP' || !doc.moduleId) {
        bCounts.ARSIP += 1;
      } else {
        const mod = MODULE_MAP[doc.moduleId];
        const bId = mod?.branch ?? (doc.branch as FlowchartBranchId);
        bCounts[bId] += 1;
        mCounts[doc.moduleId] = (mCounts[doc.moduleId] ?? 0) + 1;
      }
    }

    return { branchCounts: bCounts, moduleCounts: mCounts };
  }, [allDocuments]);

  // Filter documents by year/month, search query, active branch, and selected sub-section
  const matchingDocuments = useMemo(() => {
    const tokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];
    return ym.filtered.filter((doc) => {
      if (activeBranch !== 'ALL') {
        if (activeBranch === 'ARSIP') {
          if (doc.branch !== 'ARSIP' && doc.moduleId) return false;
        } else {
          const docBranch = doc.moduleId ? MODULE_MAP[doc.moduleId]?.branch : doc.branch;
          if (docBranch !== activeBranch) return false;
        }
      }

      if (selectedModuleId !== 'ALL' && doc.moduleId !== selectedModuleId) {
        return false;
      }

      if (tokens.length === 0) return true;
      const modTitle = doc.moduleId ? MODULE_MAP[doc.moduleId]?.title ?? '' : '';
      const haystack = [
        doc.parentTitle,
        doc.fileName,
        doc.parentCode,
        doc.moduleLabel,
        modTitle,
        doc.subCategory,
        doc.dataCountLabel || '',
        doc.location,
        doc.pic,
      ]
        .join(' ')
        .toLowerCase();
      // Alias P2K3 (Komite K3): data lama bertuliskan 'P2K3' saja
      // tetap ditemukan dengan kata kunci label baru, dan sebaliknya.
      const haystackWithAliases = haystack + p2k3SearchAliases(haystack);

      return tokens.every((tok) => haystackWithAliases.includes(tok));
    });
  }, [ym.filtered, activeBranch, selectedModuleId, normalizedQuery]);

  // Build exact Sidebar hierarchy: Branch -> Ordered Sub-Sections (Modules) -> Primary vs Individual docs
  const sidebarGroups = useMemo(() => {
    const docsByModule = new Map<ModuleId, StoredDocumentItem[]>();
    const externalDocs: StoredDocumentItem[] = [];

    for (const doc of matchingDocuments) {
      if (!doc.moduleId || doc.branch === 'ARSIP') {
        externalDocs.push(doc);
      } else {
        const arr = docsByModule.get(doc.moduleId) ?? [];
        arr.push(doc);
        docsByModule.set(doc.moduleId, arr);
      }
    }

    const branchBlocks = FLOWCHART_BRANCHES.filter(
      (b) => activeBranch === 'ALL' || activeBranch === b.id
    )
      .map((branch) => {
        const modules = MODULE_CATALOG.filter((m) => m.branch === branch.id)
          .sort((a, b) => a.order - b.order)
          .filter((m) => selectedModuleId === 'ALL' || m.id === selectedModuleId)
          .map((mod) => {
            const rawDocs = docsByModule.get(mod.id) ?? [];
            const primaryDocs = sortDocs(
              rawDocs.filter(
                (d) => !(d.sourceKind === 'portal_data' && d.portalGroup === 'DOKUMEN_INDIVIDU')
              ),
              sortBy
            );
            const individualDocs = sortDocs(
              rawDocs.filter(
                (d) => d.sourceKind === 'portal_data' && d.portalGroup === 'DOKUMEN_INDIVIDU'
              ),
              sortBy
            );
            return {
              mod,
              primaryDocs,
              individualDocs,
              totalCount: rawDocs.length,
            };
          })
          .filter((entry) => entry.totalCount > 0);

        const totalDocs = modules.reduce((acc, m) => acc + m.totalCount, 0);
        return {
          branch,
          modules,
          totalDocs,
        };
      })
      .filter((b) => b.modules.length > 0);

    const sortedExternal =
      (activeBranch === 'ALL' || activeBranch === 'ARSIP') && selectedModuleId === 'ALL'
        ? sortDocs(externalDocs, sortBy)
        : [];

    return {
      branchBlocks,
      externalDocs: sortedExternal,
    };
  }, [matchingDocuments, activeBranch, selectedModuleId, sortBy]);

  // Options for the Sub-Section (Sidebar Module) dropdown
  const subSectionOptions = useMemo(() => {
    if (activeBranch === 'ARSIP') return [];
    const branches =
      activeBranch === 'ALL'
        ? FLOWCHART_BRANCHES
        : FLOWCHART_BRANCHES.filter((b) => b.id === activeBranch);

    return branches.map((b) => ({
      branch: b,
      modules: MODULE_CATALOG.filter((m) => m.branch === b.id)
        .sort((a, bMod) => a.order - bMod.order)
        .map((m) => ({
          mod: m,
          count: moduleCounts[m.id] ?? 0,
        }))
        .filter((entry) => entry.count > 0),
    }));
  }, [activeBranch, moduleCounts]);

  const handleSelectBranch = (branch: BranchFilterTab) => {
    setActiveBranch(branch);
    setSelectedModuleId('ALL');
  };

  const toggleModuleCollapse = (moduleId: string) => {
    setCollapsedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  const toggleIndividualDrawer = (moduleId: string) => {
    setExpandedIndividualModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  // Load authenticated blob when previewing a server-hosted document
  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;

    if (!previewDoc) {
      setPreviewBlobUrl(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }

    if (previewDoc.dataUrl) {
      setPreviewBlobUrl(previewDoc.dataUrl);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }

    if (previewDoc.serverDownloadPath) {
      setPreviewLoading(true);
      setPreviewError(null);
      setPreviewBlobUrl(null);
      apiFetch(previewDoc.serverDownloadPath, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(async (res) => {
          if (!res.ok) throw new Error('Dokumen tidak tersedia di server.');
          const blob = await res.blob();
          if (cancelled) return;
          createdUrl = URL.createObjectURL(blob);
          setPreviewBlobUrl(createdUrl);
        })
        .catch((err) => {
          if (!cancelled) {
            setPreviewError(err instanceof Error ? err.message : 'Gagal memuat pratinjau dokumen.');
          }
        })
        .finally(() => {
          if (!cancelled) setPreviewLoading(false);
        });
    } else {
      setPreviewBlobUrl(null);
      setPreviewError('Pratinjau tidak tersedia untuk dokumen ini.');
    }

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [previewDoc, token]);

  const canDeleteArchiveDoc = (doc: StoredDocumentItem) =>
    doc.sourceKind === 'archive' &&
    Boolean(doc.archiveDoc) &&
    (user.role === 'ADMIN' ||
      doc.archiveDoc?.uploadedById === user.id ||
      doc.archiveDoc?.uploadedBy === user.name);

  const handleOpenPreviewOrPdf = (doc: StoredDocumentItem) => {
    if (doc.sourceKind === 'portal_data' && doc.reportBuilder && onOpenPrintReport) {
      onOpenPrintReport(doc.reportBuilder());
      return;
    }
    setPreviewDoc(doc);
  };

  const handleExportWord = async (doc: StoredDocumentItem) => {
    if (!doc.reportBuilder) return;
    setExportingWordId(doc.id);
    try {
      await downloadWordReport(doc.reportBuilder(), customLogoUrl);
    } finally {
      setExportingWordId(null);
    }
  };

  const handleExportExcelOrDownload = async (doc: StoredDocumentItem) => {
    if (doc.sourceKind === 'portal_data' && doc.reportBuilder) {
      downloadCsvReport(doc.reportBuilder());
      return;
    }

    if (doc.dataUrl) {
      const link = document.createElement('a');
      link.href = doc.dataUrl;
      link.download = doc.fileName || 'dokumen-hse';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    if (doc.serverDownloadPath) {
      setDownloadingId(doc.id);
      try {
        const res = await apiFetch(`${doc.serverDownloadPath}?download=1`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Gagal mengunduh dokumen.');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = doc.fileName || 'dokumen-hse';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      } catch {
        setPreviewDoc(doc);
      } finally {
        setDownloadingId(null);
      }
    }
  };

  const handleJumpToSource = (doc: StoredDocumentItem) => {
    if (doc.sourceKind === 'portal_data' && doc.moduleId) {
      if (doc.portalGroup === 'DOKUMEN_INDIVIDU' && doc.moduleId === 'k3_pelaporan_insiden') {
        onOpenIncident(doc.parentId);
        return;
      }
      onOpenModule(doc.moduleId);
      return;
    }
    if (doc.sourceKind === 'incident') {
      onOpenIncident(doc.parentId);
      return;
    }
    if (doc.sourceKind === 'fire_drill' || doc.sourceKind === 'fire_drill_photo') {
      onOpenModule('k3_proteksi_kebakaran');
      return;
    }
    if (doc.moduleId) {
      onOpenRecord(doc.moduleId, doc.parentId);
    }
  };

  const openUploadModal = () => {
    setUploadFiles([]);
    setUploadTitle('');
    setUploadCategory('Kebijakan & SOP');
    setUploadDesc('');
    setUploadError(null);
    setUploadProgressText(null);
    setUploadModalOpen(true);
  };

  const acceptSelectedFiles = (list: FileList | File[]) => {
    const incoming = Array.from(list);
    if (incoming.length === 0) return;
    const oversized = incoming.find((f) => f.size > MAX_UPLOAD_BYTES);
    if (oversized) {
      setUploadError(`Ukuran file "${oversized.name}" melebihi batas maksimal 10 MB.`);
      return;
    }
    setUploadError(null);
    setUploadFiles(incoming);
    if (incoming.length === 1 && !uploadTitle.trim()) {
      setUploadTitle(incoming[0].name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadFiles.length === 0) {
      setUploadError('Pilih minimal satu file dokumen untuk diunggah.');
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      for (let i = 0; i < uploadFiles.length; i += 1) {
        const file = uploadFiles[i];
        setUploadProgressText(
          uploadFiles.length > 1
            ? `Mengunggah ${i + 1} dari ${uploadFiles.length}: ${file.name}...`
            : `Mengunggah ${file.name}...`
        );
        const base64Data = await readFileAsBase64(file);
        const titleForFile =
          uploadFiles.length === 1 && uploadTitle.trim()
            ? uploadTitle.trim()
            : file.name.replace(/\.[^.]+$/, '') || file.name;
        await onUploadDocument({
          folderId: null,
          title: titleForFile,
          description: uploadDesc.trim() || undefined,
          category: uploadCategory,
          file: {
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            base64Data,
          },
        });
      }
      setUploadModalOpen(false);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah dokumen.');
    } finally {
      setUploading(false);
      setUploadProgressText(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteDocTarget?.archiveDoc) return;
    setDeletingBusy(true);
    setDeleteError(null);
    try {
      await onDeleteDocument(deleteDocTarget.archiveDoc.id);
      setDeleteDocTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus dokumen.');
    } finally {
      setDeletingBusy(false);
    }
  };

  const renderDocIcon = (doc: StoredDocumentItem) => {
    if (doc.sourceKind === 'portal_data') {
      if (doc.portalGroup === 'INVENTARIS') {
        return (
          <div className="w-9.5 h-9.5 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/60 text-[#0054A6] dark:text-sky-400 flex items-center justify-center shrink-0">
            <Package className="w-4.5 h-4.5" />
          </div>
        );
      }
      if (doc.portalGroup === 'K3_INSIDEN') {
        return (
          <div className="w-9.5 h-9.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4.5 h-4.5" />
          </div>
        );
      }
      if (doc.portalGroup === 'LINGKUNGAN') {
        return (
          <div className="w-9.5 h-9.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#008742] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Leaf className="w-4.5 h-4.5" />
          </div>
        );
      }
      if (doc.portalGroup === 'TATA_KELOLA') {
        return (
          <div className="w-9.5 h-9.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Landmark className="w-4.5 h-4.5" />
          </div>
        );
      }
      return (
        <div className="w-9.5 h-9.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
          <ClipboardList className="w-4.5 h-4.5" />
        </div>
      );
    }

    const cat = getFileCategory(doc.mimeType, doc.fileName);
    if (cat === 'pdf') {
      return (
        <div className="w-9.5 h-9.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
          <FileText className="w-4.5 h-4.5" />
        </div>
      );
    }
    if (cat === 'image') {
      return (
        <div className="w-9.5 h-9.5 rounded-xl bg-[#EFF6FC] dark:bg-sky-950/60 text-[#0054A6] dark:text-sky-400 flex items-center justify-center shrink-0">
          <FileImage className="w-4.5 h-4.5" />
        </div>
      );
    }
    if (cat === 'spreadsheet') {
      return (
        <div className="w-9.5 h-9.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#008742] dark:text-emerald-400 flex items-center justify-center shrink-0">
          <FileSpreadsheet className="w-4.5 h-4.5" />
        </div>
      );
    }
    return (
      <div className="w-9.5 h-9.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
        <File className="w-4.5 h-4.5" />
      </div>
    );
  };

  const renderDocumentActions = (doc: StoredDocumentItem) => {
    const isPortal = doc.sourceKind === 'portal_data' && Boolean(doc.reportBuilder);
    const isExportingWord = exportingWordId === doc.id;
    const isDownloading = downloadingId === doc.id;

    if (isPortal) {
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleOpenPreviewOrPdf(doc)}
            title="Pratinjau & Cetak PDF resmi (termasuk tanda tangan digital)"
            className="h-8 px-2.5 rounded-lg bg-[#0054A6] hover:bg-[#003F7F] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>

          <button
            type="button"
            disabled={isExportingWord}
            onClick={() => handleExportWord(doc)}
            title="Export langsung ke Microsoft Word (.docx)"
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#EFF6FC] dark:hover:bg-sky-950/50 hover:border-[#0054A6]/40 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {isExportingWord ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0054A6]" />
            ) : (
              <FileText className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
            )}
            <span>Word</span>
          </button>

          <button
            type="button"
            onClick={() => handleExportExcelOrDownload(doc)}
            title="Export langsung ke Excel (.csv)"
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:border-[#00A651]/40 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#008742] dark:text-emerald-400" />
            <span>Excel</span>
          </button>

          {doc.moduleId && (
            <button
              type="button"
              onClick={() => handleJumpToSource(doc)}
              title={`Buka modul ${doc.moduleLabel}`}
              className="h-8 w-8 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-slate-400 hover:text-[#0054A6] dark:hover:text-sky-400 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => handleOpenPreviewOrPdf(doc)}
          className="h-8 px-2.5 rounded-lg bg-[#0054A6] hover:bg-[#003F7F] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Lihat</span>
        </button>

        <button
          type="button"
          disabled={isDownloading}
          onClick={() => handleExportExcelOrDownload(doc)}
          className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {isDownloading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          <span>Unduh</span>
        </button>

        {doc.moduleId && (
          <button
            type="button"
            onClick={() => handleJumpToSource(doc)}
            title={`Buka modul ${doc.moduleLabel}`}
            className="h-8 w-8 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-slate-400 hover:text-[#0054A6] dark:hover:text-sky-400 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        )}

        {canDeleteArchiveDoc(doc) && (
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteDocTarget(doc);
            }}
            title="Hapus unggahan ini"
            className="h-8 w-8 rounded-lg border border-transparent hover:border-rose-200 dark:hover:border-rose-900 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  };

  const renderDocumentCollection = (docs: StoredDocumentItem[]) => {
    if (viewLayout === 'list') {
      return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className="py-3 px-1 sm:px-2 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 rounded-lg transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                {renderDocIcon(doc)}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="font-mono text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 shrink-0">
                      {doc.parentCode}
                    </span>
                    <h5 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                      {doc.parentTitle}
                    </h5>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>{doc.subCategory}</span>
                    {doc.dataCountLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                          {doc.dataCountLabel}
                        </span>
                      </>
                    )}
                    {doc.location && doc.location !== '-' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[260px]">{doc.location}</span>
                      </>
                    )}
                    {doc.sourceKind !== 'portal_data' && doc.sizeBytes > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatBytes(doc.sizeBytes)}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDateId(doc.uploadedAt)}</span>
                  </div>
                </div>
              </div>

              <div className="shrink-0 pl-12 md:pl-0">{renderDocumentActions(doc)}</div>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {docs.map((doc) => (
          <article
            key={doc.id}
            className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/45 dark:bg-slate-900/45 p-3.5 flex flex-col justify-between gap-3 hover:border-[#0054A6]/45 dark:hover:border-sky-500/40 hover:bg-white dark:hover:bg-slate-900/80 transition-colors"
          >
            <div className="space-y-2">
              <div className="flex items-start gap-2.5">
                {renderDocIcon(doc)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-[#0054A6] dark:text-sky-400 truncate">
                      {doc.parentCode}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {doc.dataCountLabel ||
                        (doc.sizeBytes > 0 ? formatBytes(doc.sizeBytes) : formatDateId(doc.uploadedAt))}
                    </span>
                  </div>
                  <h5 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2">
                    {doc.parentTitle}
                  </h5>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="truncate">{doc.subCategory}</span>
                {doc.location && doc.location !== '-' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{doc.location}</span>
                  </>
                )}
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-2">
              {renderDocumentActions(doc)}
            </div>
          </article>
        ))}
      </div>
    );
  };

  const hasFilters =
    Boolean(search.trim()) ||
    activeBranch !== 'ALL' ||
    selectedModuleId !== 'ALL' ||
    ym.year !== 'SEMUA' ||
    ym.month !== 'SEMUA';

  const branchTabs: Array<{
    id: BranchFilterTab;
    label: string;
    count: number;
  }> = [
    { id: 'ALL', label: 'Semua Bagian', count: branchCounts.ALL },
    ...FLOWCHART_BRANCHES.map((b) => ({
      id: b.id as BranchFilterTab,
      label: b.sidebarLabel,
      count: branchCounts[b.id],
    })),
    { id: 'ARSIP', label: 'Unggahan Eksternal', count: branchCounts.ARSIP },
  ];

  const totalVisibleSections =
    sidebarGroups.branchBlocks.reduce((acc, b) => acc + b.modules.length, 0) +
    (sidebarGroups.externalDocs.length > 0 ? 1 : 0);

  return (
    <div className="space-y-5">
      {/* Executive Library Header & Global Search */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] overflow-hidden">
        <div className="p-5 sm:p-6 bg-gradient-to-r from-[#EFF6FC]/90 via-white to-emerald-50/50 dark:from-[#0E1E36] dark:via-[#111C2E] dark:to-[#0C2420] border-b border-slate-100 dark:border-slate-800">
          <div className="page-header">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>Pusat Dokumen Resmi MHKN</span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {branchCounts.ALL} dokumen dalam 18 sub-bagian HSE
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl leading-snug font-bold text-slate-900 dark:text-white mt-1 page-header-title">
                Perpustakaan Dokumen HSE
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openUploadModal}
                className="min-h-[42px] px-4 rounded-xl neu-btn-primary text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span>Unggah Dokumen</span>
              </button>
            </div>
          </div>

          {/* Unified Library Search Bar + Quick Topic Filters */}
          <div className="mt-5 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#0054A6] dark:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Cari dokumen di Perpustakaan Dokumen HSE"
                placeholder="Cari cepat dokumen, judul, kode, modul, atau lokasi (tekan / atau Ctrl+K)..."
                className="w-full h-11 pl-10 pr-14 sm:pr-36 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0054A6]/30 focus:border-[#0054A6] shadow-xs"
              />
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-2">
                {search ? (
                  <>
                    <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-[#0054A6] dark:text-sky-300 font-mono text-[11px] font-semibold tabular-nums">
                      {matchingDocuments.length} hasil
                    </span>
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  </>
                ) : (
                  <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    /
                  </kbd>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500 dark:text-slate-400 font-medium mr-0.5">
                Pencarian cepat:
              </span>
              {(
                [
                  ['APAR', 'APAR'],
                  ['Hydrant', 'Hydrant'],
                  ['Kotak K3', 'Kotak K3'],
                  ['Insiden', 'Insiden'],
                  ['Limbah B3', 'Limbah B3'],
                  ['Ergonomi', 'Ergonomi'],
                  // Label baru, kata kunci lama agar data tersimpan
                  // yang hanya memuat 'P2K3' tetap ditemukan.
                  ['P2K3 (Komite K3)', 'P2K3'],
                  ['SOP', 'SOP'],
                ] as Array<[string, string]>
              ).map(
                ([label, keyword]) => {
                  const isActiveKeyword = search.trim().toLowerCase() === keyword.toLowerCase();
                  return (
                    <button
                      key={keyword}
                      type="button"
                      onClick={() => {
                        if (isActiveKeyword) {
                          setSearch('');
                        } else {
                          setActiveBranch('ALL');
                          setSelectedModuleId('ALL');
                          setSearch(keyword);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                        isActiveKeyword
                          ? 'bg-[#0054A6] border-[#0054A6] text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0054A6]/50 hover:text-[#0054A6] dark:hover:text-sky-300'
                      }`}
                    >
                      {label}
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>

        {/* Sidebar Branch Tabs */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-100 dark:border-slate-800 overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-max">
            {branchTabs.map((tab) => {
              const active = activeBranch === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectBranch(tab.id)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0054A6] text-white shadow-xs'
                      : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[#0054A6]/40 hover:text-[#0054A6] dark:hover:text-sky-300'
                  }`}
                >
                  {tab.id === 'ALL' ? (
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    renderBranchEmblem(tab.id, 'sm', active)
                  )}
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-white/85' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Utility Toolbar: Sidebar Sub-Section Filter, Sort & View Toggle */}
        <div className="px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Filter className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                {matchingDocuments.length}
              </span>
              <span>
                {normalizedQuery
                  ? `hasil untuk "${search.trim()}"`
                  : `dokumen · ${totalVisibleSections} sub-bagian`}
              </span>
            </div>

            {subSectionOptions.length > 0 && (
              <select
                value={selectedModuleId}
                onChange={(e) => setSelectedModuleId(e.target.value as ModuleId | 'ALL')}
                aria-label="Filter sub-bagian Sidebar"
                className="h-8.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 cursor-pointer max-w-[270px]"
              >
                <option value="ALL">Semua Sub-Bagian Sidebar</option>
                {subSectionOptions.map((group) => (
                  <optgroup key={group.branch.id} label={group.branch.sidebarLabel}>
                    {group.modules.map(({ mod, count }) => (
                      <option key={mod.id} value={mod.id}>
                        {mod.shortTitle} ({count})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}

            <YearMonthFilter
              idPrefix="arsip-dokumen"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={allDocuments.length}
              shownCount={matchingDocuments.length}
              countNoun="dokumen"
            />

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setActiveBranch('ALL');
                  setSelectedModuleId('ALL');
                  ym.setYear('SEMUA');
                  ym.setMonth('SEMUA');
                }}
                className="h-8.5 px-2.5 rounded-lg text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:bg-[#EFF6FC] dark:hover:bg-sky-950/50 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Urutkan dokumen"
                className="h-8.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="default">Urutan Sub-Bagian</option>
                <option value="name_asc">Judul (A – Z)</option>
                <option value="code_asc">Kode Dokumen</option>
                <option value="newest">Terbaru Diperbarui</option>
              </select>
            </div>

            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setViewLayout('cards')}
                aria-label="Tampilan kartu"
                className={`h-7.5 w-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                  viewLayout === 'cards'
                    ? 'bg-white dark:bg-slate-800 text-[#0054A6] dark:text-sky-300 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewLayout('list')}
                aria-label="Tampilan daftar"
                className={`h-7.5 w-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                  viewLayout === 'list'
                    ? 'bg-white dark:bg-slate-800 text-[#0054A6] dark:text-sky-300 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Library Tabs: Dokumen Perpustakaan & Daftar Area Berisiko */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setLibraryTab('documents')}
          className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors cursor-pointer ${
            libraryTab === 'documents'
              ? 'bg-[#0054A6] text-white border-[#0054A6] shadow-xs'
              : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-[#0054A6]/60'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span>Dokumen Perpustakaan</span>
          <span
            className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
              libraryTab === 'documents'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {branchCounts.ALL}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setLibraryTab('risk_area')}
          className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors cursor-pointer ${
            libraryTab === 'risk_area'
              ? 'bg-[#0054A6] text-white border-[#0054A6] shadow-xs'
              : 'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-[#0054A6]/60'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>Daftar Area Berisiko</span>
          <span
            className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
              libraryTab === 'risk_area'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {riskAreaCount}
          </span>
        </button>
      </div>

      {/* Main Content Grouped Strictly by Sidebar Branches & Sub-Sections */}
      {libraryTab === 'risk_area' ? (
        canManageRiskArea && onCreateRecord && onVerifyRecord ? (
          <RiskAreaMappingSection
            user={user}
            theme={theme ?? 'light'}
            records={records}
            initialInspectRecordId={initialInspectRiskAreaId}
            onClearInitialInspect={onClearInitialInspectRiskArea}
            onCreateRecord={onCreateRecord}
          onDeleteRecord={onDeleteRecord}
            onVerifyRecord={onVerifyRecord}
            onOpenPrintReport={onOpenPrintReport ?? (() => undefined)}
          />
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-10 text-center">
            <ShieldAlert className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Daftar Area Berisiko
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Bagian ini tersedia setelah sesi pengguna termuat. Data area berisiko yang
              tersimpan tetap dapat dibaca melalui dokumen rekap pada tab Dokumen
              Perpustakaan.
            </p>
          </div>
        )
      ) : matchingDocuments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-10 text-center">
          <BookOpen className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            Dokumen tidak ditemukan
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            Coba ubah kata kunci pencarian atau pilih sub-bagian lain. Anda juga dapat mengunggah dokumen eksternal baru ke perpustakaan.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setActiveBranch('ALL');
                  setSelectedModuleId('ALL');
                  ym.setYear('SEMUA');
                  ym.setMonth('SEMUA');
                }}
                className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Tampilkan Semua Bagian
              </button>
            )}
            <button
              type="button"
              onClick={openUploadModal}
              className="h-9 px-3.5 rounded-lg neu-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Unggah Dokumen</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {sidebarGroups.branchBlocks.map(({ branch, modules, totalDocs }) => {
            const isEnv = branch.id === 'LINGKUNGAN';
            return (
              <section key={branch.id} className="space-y-4">
                {/* Sidebar Branch Section Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-3 min-w-0">
                    {renderBranchEmblem(branch.id, 'md')}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                          {branch.sidebarLabel}
                        </h3>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {modules.length} sub-bagian · {totalDocs} dokumen
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sub-Section Blocks (1-to-1 with Sidebar items) */}
                <div className="space-y-4">
                  {modules.map(({ mod, primaryDocs, individualDocs, totalCount }) => {
                    const ModIcon = MODULE_ICONS[mod.id] || ClipboardCheck;
                    const isCollapsed = !normalizedQuery && Boolean(collapsedModules[mod.id]);
                    const hasIndividual = individualDocs.length > 0;
                    const individualOpen =
                      Boolean(normalizedQuery) ||
                      primaryDocs.length === 0 ||
                      Boolean(expandedIndividualModules[mod.id]);

                    // Optional sub-type filter inside large individual drawers (e.g. APAR vs Hydrant)
                    const individualSubTypes = getIndividualSubTypes(individualDocs);
                    const activeIndSub = individualSubFilter[mod.id] || 'ALL';
                    const visibleIndividualDocs =
                      activeIndSub === 'ALL'
                        ? individualDocs
                        : individualDocs.filter((d) => d.subCategory === activeIndSub);

                    return (
                      <div
                        key={mod.id}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] overflow-hidden"
                      >
                        {/* Sub-Section Header */}
                        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 bg-slate-50/55 dark:bg-slate-900/35">
                          <button
                            type="button"
                            onClick={() => toggleModuleCollapse(mod.id)}
                            aria-expanded={!isCollapsed}
                            className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                          >
                            <span
                              className={`w-8.5 h-8.5 rounded-xl flex items-center justify-center shrink-0 ${
                                isEnv
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-[#008742] dark:text-emerald-400'
                                  : 'bg-[#EFF6FC] dark:bg-sky-950/60 text-[#0054A6] dark:text-sky-400'
                              }`}
                            >
                              <ModIcon className="w-4 h-4" />
                            </span>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                <h4 className="font-display text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white group-hover:text-[#0054A6] dark:group-hover:text-sky-300 transition-colors">
                                  {mod.shortTitle}
                                </h4>
                                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                  {totalCount} dokumen
                                </span>
                                {primaryDocs.length > 0 && hasIndividual && (
                                  <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                                    · {primaryDocs.length} utama · {individualDocs.length} kartu/form individu
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                                {mod.description}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onOpenModule(mod.id)}
                              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0054A6]/40 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0054A6] dark:hover:text-sky-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <span>Buka Modul</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleModuleCollapse(mod.id)}
                              aria-label={isCollapsed ? `Buka ${mod.shortTitle}` : `Tutup ${mod.shortTitle}`}
                              className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              {isCollapsed ? (
                                <ChevronRight className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Sub-Section Document Body */}
                        {!isCollapsed && (
                          <div className="p-4 sm:p-5 space-y-4">
                            {primaryDocs.length > 0 && renderDocumentCollection(primaryDocs)}

                            {hasIndividual && (
                              <div
                                className={
                                  primaryDocs.length > 0
                                    ? 'pt-3.5 border-t border-slate-100 dark:border-slate-800/80 space-y-3'
                                    : 'space-y-3'
                                }
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => toggleIndividualDrawer(mod.id)}
                                    aria-expanded={individualOpen}
                                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:text-[#003F7F] dark:hover:text-sky-300 cursor-pointer"
                                  >
                                    {individualOpen ? (
                                      <ChevronDown className="w-4 h-4 shrink-0" />
                                    ) : (
                                      <ChevronRight className="w-4 h-4 shrink-0" />
                                    )}
                                    <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {individualOpen ? 'Sembunyikan' : 'Tampilkan'} Kartu Ceklis &amp; Dokumen Individu ({individualDocs.length})
                                    </span>
                                  </button>

                                  {individualOpen && individualSubTypes.length > 1 && (
                                    <select
                                      value={activeIndSub}
                                      onChange={(e) =>
                                        setIndividualSubFilter((prev) => ({
                                          ...prev,
                                          [mod.id]: e.target.value,
                                        }))
                                      }
                                      aria-label={`Filter jenis kartu pada ${mod.shortTitle}`}
                                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
                                    >
                                      <option value="ALL">
                                        Semua Jenis ({individualDocs.length})
                                      </option>
                                      {individualSubTypes.map((st) => (
                                        <option key={st.label} value={st.label}>
                                          {st.label} ({st.count})
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                </div>

                                {individualOpen && renderDocumentCollection(visibleIndividualDocs)}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* External Uploaded Documents Section */}
          {sidebarGroups.externalDocs.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-3 min-w-0">
                  {renderBranchEmblem('ARSIP', 'md')}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                        Unggahan Eksternal
                      </h3>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {sidebarGroups.externalDocs.length} dokumen
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      SOP, sertifikat, izin operasional, dan lampiran HSE yang diunggah langsung ke perpustakaan
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-4 sm:p-5">
                {renderDocumentCollection(sidebarGroups.externalDocs)}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Upload External Document Modal (Category-based, No Folders) */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Unggah Dokumen ke Perpustakaan
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tambahkan SOP, sertifikat, perizinan, atau lampiran HSE (maks. 10 MB per file).
                </p>
              </div>
              <button
                type="button"
                onClick={() => !uploading && setUploadModalOpen(false)}
                aria-label="Tutup dialog unggah"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="p-5 space-y-4 overflow-y-auto">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  if (e.dataTransfer.files?.length) {
                    acceptSelectedFiles(e.dataTransfer.files);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors ${
                  isDraggingFile
                    ? 'border-[#0054A6] bg-[#EFF6FC]/70 dark:bg-sky-950/40'
                    : 'border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/60 bg-slate-50/50 dark:bg-slate-900/40'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) acceptSelectedFiles(e.target.files);
                  }}
                />
                <UploadCloud className="w-8 h-8 mx-auto text-[#0054A6] dark:text-sky-400 mb-2" />
                {uploadFiles.length > 0 ? (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {uploadFiles.length} file dipilih
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {uploadFiles.map((f) => f.name).join(', ')}
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Klik untuk memilih file atau seret &amp; lepas ke sini
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Mendukung PDF, Word, Excel, gambar JPG/PNG (maks. 10 MB)
                    </p>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Judul Dokumen
                  </label>
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="Contoh: SOP Penanganan B3 2026"
                    className="w-full h-9.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kategori
                  </label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="w-full h-9.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                  >
                    {ARCHIVE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Keterangan Singkat (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={uploadDesc}
                  onChange={(e) => setUploadDesc(e.target.value)}
                  placeholder="Unit terkait, nomor surat, atau catatan revisi..."
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                />
              </div>

              {uploadError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{uploadError}</p>
              )}
              {uploadProgressText && (
                <p className="text-xs font-medium text-[#0054A6] dark:text-sky-400 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{uploadProgressText}</span>
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setUploadModalOpen(false)}
                  className="h-9.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={uploading || uploadFiles.length === 0}
                  className="h-9.5 px-4 rounded-lg neu-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {uploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Simpan ke Perpustakaan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal for Uploaded / Attached Files */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {previewDoc.parentTitle}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {previewDoc.fileName} · {previewDoc.moduleLabel} · {formatDateId(previewDoc.uploadedAt)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleExportExcelOrDownload(previewDoc)}
                  className="h-8.5 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003F7F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  aria-label="Tutup pratinjau"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-50 dark:bg-slate-950 p-4 flex items-center justify-center min-h-[360px]">
              {previewLoading ? (
                <div className="flex flex-col items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-[#0054A6]" />
                  <span>Memuat pratinjau dokumen...</span>
                </div>
              ) : previewError ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">{previewError}</p>
              ) : previewBlobUrl && getFileCategory(previewDoc.mimeType, previewDoc.fileName) === 'image' ? (
                <img
                  src={previewBlobUrl}
                  alt={previewDoc.parentTitle}
                  className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-sm"
                />
              ) : previewBlobUrl && getFileCategory(previewDoc.mimeType, previewDoc.fileName) === 'pdf' ? (
                <iframe
                  src={previewBlobUrl}
                  title={previewDoc.parentTitle}
                  className="w-full h-[70vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
                />
              ) : (
                <div className="text-center space-y-2">
                  <File className="w-10 h-10 mx-auto text-slate-400" />
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Format file ini tidak dapat dipratinjau langsung di browser.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleExportExcelOrDownload(previewDoc)}
                    className="h-9 px-4 rounded-lg bg-[#0054A6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh File ({formatBytes(previewDoc.sizeBytes)})</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteDocTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-5 space-y-4 shadow-2xl">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Hapus Dokumen Unggahan?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Dokumen{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {deleteDocTarget.parentTitle}
                </span>{' '}
                akan dihapus permanen dari Perpustakaan Dokumen.
              </p>
            </div>
            {deleteError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{deleteError}</p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeleteDocTarget(null)}
                className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={handleConfirmDelete}
                className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {deletingBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getIndividualSubTypes(docs: StoredDocumentItem[]): Array<{ label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const d of docs) {
    counts.set(d.subCategory, (counts.get(d.subCategory) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'id'));
}
