import { DataVerificationControl } from './DataVerificationControl';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import {
  CHECKLIST_MONTH_NAMES_ID,
  getDynamicChecklistYears,
  parseMonthYearId,
  replaceIsoDateYear,
} from '../utils/checklistPeriod';
import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardSignature,
  Download,
  Eye,
  FileDown,
  ListChecks,
  MapPin,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Store,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  TENANT_AUDIT_SECTIONS,
  TENANT_AUDIT_TEMPLATE_ITEMS,
  TENANT_AUDIT_WEEKS,
  TENANT_CATEGORIES,
  buildChecklistItemsFromTenantAudit,
  computeTenantAuditCompliance,
  createDefaultTenantAuditData,
  resolveTenantAuditData,
  tenantAuditNextWeek,
  tenantAuditWeekProgress,
} from '../data/tenantAuditConfig';
import {
  INSPEKSI_TENANT_SUBCATEGORY,
  SAFETY_LOCATIONS,
  isInspeksiTenantRecord,
} from '../data/workSafetyConfig';
import type {
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
  TenantAuditFormData,
  TenantAuditMark,
  TenantAuditSectionId,
  TenantAuditWeekKey,
  TenantProfile,
} from '../types/hse';
import {
  buildTenantAuditDetailReport,
  buildTenantAuditRekapReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export interface TenantAuditSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface TenantAuditSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  tenants: TenantProfile[];
  records: HseRecord[];
  onCreateTenant: (payload: Partial<TenantProfile>) => Promise<void>;
  onUpdateTenant: (id: string, payload: Partial<TenantProfile>) => Promise<void>;
  onDeleteTenant: (id: string) => Promise<void>;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type FormTab = 'checklist' | 'signoff';
type DetailTab = 'checklist' | 'signoff';

// ===== Draf otomatis audit tenant (localStorage) =====
// Audit tenant berlangsung lama di lapangan; draf disimpan setiap
// perubahan agar jawaban W1-W4, temuan, foto dokumentasi, rencana
// tindak lanjut, paraf supervisi, dan catatan dapat dilanjutkan persis
// seperti terakhir bila pengguna keluar dari web app di tengah pengisian.
// Warna aksen kartu mengikuti warna merek tiap tenant (referensi logo/identitas
// visual merek; BBX Mart hijau sesuai keterangan pengguna). Tenant lain memakai
// warna kategorinya.
interface TenantBrandColor { from: string; to: string; soft: string }
const TENANT_BRAND_COLORS: Record<string, TenantBrandColor> = {
  // Imperial Cakery: apron denim biru + pita merah seragamnya
  'imperial cakery': { from: '#1D4E89', to: '#C0392B', soft: 'rgba(29,78,137,0.16)' },
  // Tahta Coffee: cokelat kopi + emas (tahta)
  'tahta coffee': { from: '#5C3A21', to: '#B8860B', soft: 'rgba(146,100,44,0.18)' },
  // MM Juice: oranye buah + hijau segar jus
  'mm juice': { from: '#EA580C', to: '#65A30D', soft: 'rgba(234,88,12,0.15)' },
  // BBX Mart: hijau minimarket
  'bbx mart': { from: '#16A34A', to: '#15803D', soft: 'rgba(22,163,74,0.16)' },
  // Re.juve: fuchsia/ungu logo cold-pressed juice-nya
  're.juve': { from: '#C026D3', to: '#7E22CE', soft: 'rgba(192,38,211,0.15)' },
  // Aerofood ACS: hijau dominan logo + biru Garuda Group
  'aerofood acs': { from: '#009444', to: '#005EB8', soft: 'rgba(0,148,68,0.15)' },
};
const TENANT_CATEGORY_COLORS: Record<string, TenantBrandColor> = {
  'F&B / Bakery': { from: '#B45309', to: '#D97706', soft: 'rgba(180,83,9,0.15)' },
  'Coffee Shop': { from: '#5C3A21', to: '#92642C', soft: 'rgba(92,58,33,0.18)' },
  'F&B / Juice & Food': { from: '#EA580C', to: '#65A30D', soft: 'rgba(234,88,12,0.15)' },
  'Minimarket & Retail': { from: '#16A34A', to: '#0F766E', soft: 'rgba(22,163,74,0.16)' },
  'Katering & Gizi': { from: '#0F766E', to: '#005EB8', soft: 'rgba(15,118,110,0.16)' },
};
function tenantBrandColor(tenant: TenantProfile): TenantBrandColor {
  return (
    TENANT_BRAND_COLORS[tenant.name.trim().toLowerCase()] ||
    TENANT_CATEGORY_COLORS[tenant.category] || { from: '#0054A6', to: '#00A651', soft: 'rgba(0,84,166,0.14)' }
  );
}

const TENANT_AUDIT_DRAFT_KEY = 'mhkn_hse_tenant_audit_draft_v1';
// Draf edit hasil inspeksi tersimpan memakai kunci per hasil agar tidak
// tertukar dengan draf audit baru maupun draf edit hasil lain.
const tenantAuditEditDraftKey = (recordId: string) =>
  `mhkn_hse_tenant_audit_edit_draft_v1:${recordId}`;

interface TenantAuditDraftData {
  formData: TenantAuditFormData;
  attachment?: ReportAttachment;
  formTab: FormTab;
  sectionFilter: 'ALL' | TenantAuditSectionId;
  customTenantMode: boolean;
  editingRecordId?: string | null;
  visibleWeeks?: TenantAuditWeekKey[];
}

// Pilihan minggu yang ditampilkan pada tabel input audit tenant.
// Kolom WEEK 1-4 bentuknya sama; pengguna dapat menampilkan satu
// minggu, beberapa minggu, atau semuanya agar tabel tidak terlalu
// panjang ke kanan. Pilihan ini hanya tampilan: data minggu yang
// disembunyikan tetap tersimpan dan ikut terekspor.
const TENANT_VISIBLE_WEEKS_KEY = 'mhkn_hse_tenant_visible_weeks_v1';
const ALL_TENANT_WEEK_KEYS: TenantAuditWeekKey[] = ['w1', 'w2', 'w3', 'w4'];

function normalizeVisibleWeeks(value: unknown): TenantAuditWeekKey[] {
  if (!Array.isArray(value)) return [...ALL_TENANT_WEEK_KEYS];
  const picked = ALL_TENANT_WEEK_KEYS.filter((k) => value.includes(k));
  return picked.length > 0 ? picked : [...ALL_TENANT_WEEK_KEYS];
}

function readVisibleWeeksPref(): TenantAuditWeekKey[] {
  try {
    const raw = window.localStorage.getItem(TENANT_VISIBLE_WEEKS_KEY);
    return normalizeVisibleWeeks(raw ? JSON.parse(raw) : null);
  } catch {
    return [...ALL_TENANT_WEEK_KEYS];
  }
}

function storeVisibleWeeksPref(weeks: TenantAuditWeekKey[]) {
  try {
    window.localStorage.setItem(TENANT_VISIBLE_WEEKS_KEY, JSON.stringify(weeks));
  } catch {
    // Abaikan: pilihan tampil tetap berlaku selama sesi ini.
  }
}

function slimTenantAuditDraft(data: TenantAuditDraftData): TenantAuditDraftData {
  return {
    ...data,
    attachment: undefined,
    formData: {
      ...data.formData,
      items: data.formData.items.map((item) => ({
        ...item,
        dokumentasiTemuan: undefined,
      })),
    },
  };
}

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const MAX_FINDING_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_FINDING_PHOTO_DIM = 1200;

function readFindingPhotoAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl.startsWith('data:image/')) {
        reject(new Error('Format dokumentasi harus berupa file gambar (JPG, PNG, WEBP).'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        try {
          const ratio = Math.min(1, MAX_FINDING_PHOTO_DIM / Math.max(img.width, img.height));
          if (ratio >= 1 && rawDataUrl.length <= 900_000) {
            resolve(rawDataUrl);
            return;
          }
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * ratio));
          canvas.height = Math.max(1, Math.round(img.height * ratio));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function formatDateId(isoDate?: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateShortSlash(isoDate?: string): string {
  if (!isoDate) return '-';
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  return `${m[3]}/${m[2]}`;
}

export const TenantAuditSection = forwardRef<
  TenantAuditSectionHandle,
  TenantAuditSectionProps
>(function TenantAuditSection(
  {
    user,
    theme,
    tenants,
    records,
    onCreateTenant,
    onUpdateTenant,
    onDeleteTenant,
    onCreateRecord,
    onUpdateRecord,
    onDeleteRecord,
    onVerifyRecord,
    onOpenPrintReport,
  },
  ref
) {
  const isDark = theme === 'dark';
  const isAdmin = user.role === 'ADMIN';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const scopedRecords = useMemo(
    () =>
      records
        .filter(isInspeksiTenantRecord)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );

  const [statusFilter, setStatusFilter] = useState<'ALL' | RecordStatus>('ALL');
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [selectedTenantFilter, setSelectedTenantFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Tenant Directory Add/Edit Modal state
  const [tenantModalOpen, setTenantModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<TenantProfile | null>(null);
  const [tenantForm, setTenantForm] = useState({
    name: '',
    location: 'Area Tenant Lobi Lantai 1',
    picName: '',
    category: TENANT_CATEGORIES[0],
    status: 'Aktif' as 'Aktif' | 'Nonaktif',
  });
  const [savingTenant, setSavingTenant] = useState(false);
  const [tenantFormError, setTenantFormError] = useState('');
  const [confirmDeleteTenantId, setConfirmDeleteTenantId] = useState<string | null>(null);
  // Hapus hasil inspeksi tenant tersimpan (pop-up peringatan bersama).
  const [deleteRecordTarget, setDeleteRecordTarget] = useState<HseRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState(false);
  const [deleteTenantName, setDeleteTenantName] = useState('');
  const [deletingTenant, setDeletingTenant] = useState(false);
  const [tenantFeedback, setTenantFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Create/Edit Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editingRecordCode, setEditingRecordCode] = useState('');
  const [formTab, setFormTab] = useState<FormTab>('checklist');
  const [sectionFilter, setSectionFilter] = useState<'ALL' | TenantAuditSectionId>('ALL');
  const [visibleWeeks, setVisibleWeeks] = useState<TenantAuditWeekKey[]>(() =>
    readVisibleWeeksPref()
  );
  const visibleWeekDefs = TENANT_AUDIT_WEEKS.filter((wk) => visibleWeeks.includes(wk.key));
  // Tampilan kartu audit tenant khusus HP (layar sempit): satu item satu
  // kartu untuk minggu terpilih. Desktop tetap tabel W1-W4 seperti semula;
  // data dan logika simpan sama persis, hanya cara menampilkan.
  const [mobileWeek, setMobileWeek] = useState<TenantAuditWeekKey>('w1');
  const [collapsedMobileSections, setCollapsedMobileSections] = useState<string[]>([]);
  const toggleMobileSection = (sectionId: string) =>
    setCollapsedMobileSections((prev) =>
      prev.includes(sectionId) ? prev.filter((id) => id !== sectionId) : [...prev, sectionId]
    );

  const applyVisibleWeeks = (next: TenantAuditWeekKey[]) => {
    const normalized = normalizeVisibleWeeks(next);
    setVisibleWeeks(normalized);
    storeVisibleWeeksPref(normalized);
  };

  const toggleVisibleWeek = (week: TenantAuditWeekKey) => {
    if (visibleWeeks.includes(week)) {
      // Minimal satu minggu harus tetap tampil.
      if (visibleWeeks.length <= 1) return;
      applyVisibleWeeks(visibleWeeks.filter((k) => k !== week));
    } else {
      applyVisibleWeeks([...visibleWeeks, week]);
    }
  };

  const renderWeekVisibilitySelector = () => (
    <div
      className={`rounded-lg border px-2.5 py-2 flex flex-wrap items-center gap-1.5 ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#F4F9FD] border-[#DCE7F3]'
      }`}
    >
      <span className="text-[11px] font-bold text-[#0054A6] dark:text-sky-300 mr-0.5">
        Tampilkan minggu:
      </span>
      {TENANT_AUDIT_WEEKS.map((wk) => {
        const active = visibleWeeks.includes(wk.key);
        return (
          <button
            key={wk.key}
            type="button"
            aria-pressed={active}
            onClick={() => toggleVisibleWeek(wk.key)}
            className={`h-8 px-2.5 rounded-md text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer ${
              active
                ? 'bg-[#0054A6] text-white border-[#0054A6]'
                : isDark
                  ? 'border-slate-700 text-slate-400 hover:bg-slate-800'
                  : 'border-[#CBDCEB] text-slate-500 hover:bg-white'
            }`}
          >
            {active && <Check className="w-3.5 h-3.5" />}
            {wk.label}
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => applyVisibleWeeks([...ALL_TENANT_WEEK_KEYS])}
        className={`h-8 px-2.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
          visibleWeeks.length === ALL_TENANT_WEEK_KEYS.length
            ? 'bg-[#008742] text-white border-[#008742]'
            : isDark
              ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
              : 'border-[#CBDCEB] text-slate-700 hover:bg-white'
        }`}
      >
        Semua Minggu
      </button>
      <span className={`text-[10px] leading-snug ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
        Minggu yang disembunyikan datanya tetap tersimpan dan ikut ter-export.
      </span>
    </div>
  );
  const [formData, setFormData] = useState<TenantAuditFormData>(() =>
    createDefaultTenantAuditData()
  );
  const [customTenantMode, setCustomTenantMode] = useState(false);
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  // Draf otomatis audit tenant berjalan
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<TenantAuditDraftData> | null>(
    () => readFormDraft<TenantAuditDraftData>(TENANT_AUDIT_DRAFT_KEY)
  );
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const findingPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const activePhotoItemIdRef = useRef<string | null>(null);
  const sectionScrollRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const slideSectionTable = (scrollKey: string, delta: number) => {
    const el = sectionScrollRefs.current[scrollKey];
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  // Lightbox preview for finding documentation photos
  const [previewPhoto, setPreviewPhoto] = useState<{
    src: string;
    title: string;
    fileName?: string;
  } | null>(null);

  // Detail Modal state
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('checklist');
  const [detailSectionFilter, setDetailSectionFilter] = useState<
    'ALL' | 'TS_ONLY' | 'ADDED_ONLY' | TenantAuditSectionId
  >('ALL');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);

  const tenantAuditStatsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        count: number;
        latestRecord: HseRecord | null;
        latestPct: number | null;
        latestTs: number;
        currentMonthRecord: HseRecord | null;
      }
    >();
    for (const t of tenants) {
      const key = t.name.trim().toLowerCase();
      const matching = scopedRecords.filter((rec) => {
        const ta = resolveTenantAuditData(rec);
        return (
          ta.namaTenant.trim().toLowerCase() === key ||
          rec.title.toLowerCase().includes(key)
        );
      });
      const latest = matching[0] ?? null;
      // Satu dokumen per tenant per bulan: dokumen bulan berjalan adalah
      // yang dilanjutkan minggu berikutnya, bukan dokumen baru.
      const now = new Date();
      const periodeLabel = now
        .toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
        .toLowerCase();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const currentMonthRecord =
        matching.find((rec) => {
          const ta = resolveTenantAuditData(rec);
          return (
            ta.periodeAudit.trim().toLowerCase() === periodeLabel ||
            (rec.date ?? '').startsWith(monthKey)
          );
        }) ?? null;
      if (latest) {
        const comp = computeTenantAuditCompliance(resolveTenantAuditData(latest).items);
        map.set(t.id, {
          count: matching.length,
          latestRecord: latest,
          latestPct: comp.pct,
          latestTs: comp.itemsWithTs,
          currentMonthRecord,
        });
      } else {
        map.set(t.id, {
          count: 0,
          latestRecord: null,
          latestPct: null,
          latestTs: 0,
          currentMonthRecord: null,
        });
      }
    }
    return map;
  }, [tenants, scopedRecords]);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const rec of scopedRecords) {
      const year = (rec.date ?? '').slice(0, 4);
      if (/^\d{4}$/.test(year)) years.add(year);
    }
    years.add(String(new Date().getFullYear()));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [scopedRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tenantKey = selectedTenantFilter.trim().toLowerCase();
    return scopedRecords.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      if (yearFilter !== 'ALL' && !(rec.date ?? '').startsWith(yearFilter)) return false;
      if (monthFilter !== 'ALL' && (rec.date ?? '').slice(5, 7) !== monthFilter) return false;
      const ta = resolveTenantAuditData(rec);
      if (selectedTenantFilter !== 'ALL') {
        const matchesTenant =
          ta.namaTenant.trim().toLowerCase() === tenantKey ||
          rec.title.toLowerCase().includes(tenantKey);
        if (!matchesTenant) return false;
      }
      if (!q) return true;
      return [
        rec.code,
        rec.title,
        rec.location,
        rec.pic,
        ta.namaTenant,
        ta.namaPicTenant,
        ta.periodeAudit,
        ta.lokasiTenant,
        rec.notes ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [scopedRecords, statusFilter, selectedTenantFilter, searchQuery, yearFilter, monthFilter]);

  const kpis = useMemo(() => {
    const total = scopedRecords.length;
    const compliantTenants = scopedRecords.filter(
      (r) => r.status === 'Sesuai' || r.status === 'Selesai'
    ).length;
    let pctSum = 0;
    let totalTsItems = 0;
    for (const rec of scopedRecords) {
      const ta = resolveTenantAuditData(rec);
      const comp = computeTenantAuditCompliance(ta.items);
      pctSum += comp.pct;
      totalTsItems += comp.itemsWithTs;
    }
    const avgPct = total > 0 ? Math.round(pctSum / total) : 100;
    const activeTenants = tenants.filter((t) => t.status === 'Aktif').length;
    return { total, compliantTenants, avgPct, totalTsItems, activeTenants };
  }, [scopedRecords, tenants]);

  const formCompliance = useMemo(
    () => computeTenantAuditCompliance(formData.items),
    [formData.items]
  );

  // ===== Draf otomatis audit tenant =====
  const draftFingerprint = useMemo(
    () => JSON.stringify({ formData, attachment }),
    [formData, attachment]
  );
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<TenantAuditDraftData>({
    key: editingRecordId ? tenantAuditEditDraftKey(editingRecordId) : TENANT_AUDIT_DRAFT_KEY,
    // Selama banner draf tampil, autosave ditahan agar draf lama tidak
    // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
    enabled: formOpen && !draftBannerVisible,
    fingerprint: draftFingerprint,
    initialFingerprint,
    buildDraft: () => ({
      formData,
      attachment,
      formTab,
      sectionFilter,
      customTenantMode,
      editingRecordId,
      visibleWeeks,
    }),
    slim: slimTenantAuditDraft,
    onSaved: (savedAt, photosDropped) =>
      setSavedDraft({
        savedAt,
        photosDropped,
        data: { formData, attachment, formTab, sectionFilter, customTenantMode, editingRecordId, visibleWeeks },
      }),
  });

  const resumeDraft = () => {
    if (!savedDraft) return;
    const draft = savedDraft.data;
    setFormData(draft.formData);
    setAttachment(draft.attachment);
    setFormTab(draft.formTab);
    setSectionFilter(draft.sectionFilter);
    focusNextWeek(draft.formData);
    setCustomTenantMode(draft.customTenantMode);
    setInitialFingerprint(
      JSON.stringify({ formData: draft.formData, attachment: draft.attachment })
    );
    resetDraftTouched();
    setDraftSavedAt(savedDraft.savedAt);
    setDraftBannerVisible(false);
    setFormError('');
  };

  const discardDraft = () => {
    clearFormDraft(
      editingRecordId ? tenantAuditEditDraftKey(editingRecordId) : TENANT_AUDIT_DRAFT_KEY
    );
    setSavedDraft(null);
    setDraftBannerVisible(false);
    setDraftDiscardOpen(false);
  };

  const handleDeleteTenantProfile = async () => {
    if (!confirmDeleteTenantId) return;
    setDeletingTenant(true);
    try {
      await onDeleteTenant(confirmDeleteTenantId);
      setConfirmDeleteTenantId(null);
      setSelectedTenantFilter((cur) => (cur === confirmDeleteTenantId ? 'ALL' : cur));
      setTenantFeedback({
        type: 'ok',
        text: `Tenant "${deleteTenantName}" dihapus dari daftar.`,
      });
    } catch (err) {
      setTenantFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus tenant.',
      });
    } finally {
      setDeletingTenant(false);
    }
  };

  const handleDeleteResultRecord = async () => {
    if (!deleteRecordTarget || !onDeleteRecord) return;
    setDeletingRecord(true);
    try {
      await onDeleteRecord(deleteRecordTarget.id);
      // Draf edit hasil yang dihapus ikut dibersihkan agar tidak muncul lagi.
      clearFormDraft(tenantAuditEditDraftKey(deleteRecordTarget.id));
      if (inspectRecord?.id === deleteRecordTarget.id) setInspectRecord(null);
      setDeleteRecordTarget(null);
    } catch {
      // Pesan kegagalan ditampilkan lewat toast global; pop-up tetap terbuka.
    } finally {
      setDeletingRecord(false);
    }
  };

  const openCreateTenantModal = () => {
    setEditingTenant(null);
    setTenantForm({
      name: '',
      location: 'Area Tenant Lobi Lantai 1',
      picName: '',
      category: TENANT_CATEGORIES[0],
      status: 'Aktif',
    });
    setTenantFormError('');
    setTenantModalOpen(true);
  };

  const openEditTenantModal = (tenant: TenantProfile) => {
    setEditingTenant(tenant);
    setTenantForm({
      name: tenant.name,
      location: tenant.location,
      picName: tenant.picName,
      category: tenant.category || TENANT_CATEGORIES[0],
      status: tenant.status,
    });
    setTenantFormError('');
    setTenantModalOpen(true);
  };

  const handleSaveTenant = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantForm.name.trim() || !tenantForm.location.trim()) {
      setTenantFormError('Nama tenant dan lokasi tenant wajib diisi.');
      return;
    }
    setSavingTenant(true);
    setTenantFormError('');
    try {
      const payload: Partial<TenantProfile> = {
        name: tenantForm.name.trim(),
        location: tenantForm.location.trim(),
        picName: tenantForm.picName.trim(),
        category: tenantForm.category.trim() || TENANT_CATEGORIES[0],
        status: tenantForm.status,
      };
      if (editingTenant) {
        await onUpdateTenant(editingTenant.id, payload);
        setTenantFeedback({
          type: 'ok',
          text: `Data tenant "${payload.name}" berhasil diperbarui.`,
        });
      } else {
        await onCreateTenant(payload);
        setTenantFeedback({
          type: 'ok',
          text: `Tenant baru "${payload.name}" berhasil ditambahkan ke daftar tenant rumah sakit.`,
        });
      }
      setTenantModalOpen(false);
    } catch (err) {
      setTenantFormError(err instanceof Error ? err.message : 'Gagal menyimpan data tenant.');
    } finally {
      setSavingTenant(false);
    }
  };

  // Fokus minggu formulir: minggu pertama yang belum selesai, supaya
  // pengisian minggu berikutnya tidak salah minggu. Pemilih minggu HP
  // dan tabel desktop diselaraskan ke minggu yang sama.
  const focusNextWeek = (data: TenantAuditFormData) => {
    const next = tenantAuditNextWeek(data) ?? 'w4';
    setMobileWeek(next);
    applyVisibleWeeks([next]);
  };

  const openCreateModal = (presetTenant?: TenantProfile) => {
    // Sudah ada dokumen tenant ini untuk bulan berjalan: lanjutkan
    // dokumen yang sama ke minggu yang belum terisi.
    if (presetTenant) {
      const existing = tenantAuditStatsMap.get(presetTenant.id)?.currentMonthRecord;
      if (existing) {
        openEditModal(existing);
        return;
      }
    }
    const now = new Date();
    const periodeLabel = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    const defaultTarget = presetTenant ?? tenants.find((t) => t.status === 'Aktif') ?? tenants[0];
    const base = createDefaultTenantAuditData(
      defaultTarget?.name ?? '',
      defaultTarget?.location ?? 'Area Tenant Lobi Lantai 1',
      periodeLabel,
      defaultTarget?.picName ?? ''
    );
    base.pelaksanaK3l = user.name;
    setEditingRecordId(null);
    setEditingRecordCode('');
    setFormData(base);
    setMobileWeek('w1');
    applyVisibleWeeks(['w1']);
    setCustomTenantMode(!defaultTarget);
    setFormTab('checklist');
    setSectionFilter('ALL');
    setAttachment(undefined);
    setFormError('');
    resetDraftTouched();
    setInitialFingerprint(JSON.stringify({ formData: base, attachment: undefined }));
    const existingDraft = readFormDraft<TenantAuditDraftData>(TENANT_AUDIT_DRAFT_KEY);
    setSavedDraft(existingDraft);
    setDraftBannerVisible(Boolean(existingDraft));
    setFormOpen(true);
  };

  // Buka kembali formulir Audit Tenant terisi data hasil inspeksi tersimpan
  // untuk diedit; simpan memperbarui hasil yang sama.
  const openEditModal = (rec: HseRecord) => {
    const loaded = resolveTenantAuditData(rec);
    const formCopy: TenantAuditFormData = JSON.parse(JSON.stringify(loaded));
    const loadedAttachment = rec.attachment;
    setEditingRecordId(rec.id);
    setEditingRecordCode(rec.code);
    setFormData(formCopy);
    focusNextWeek(formCopy);
    setAttachment(loadedAttachment);
    setCustomTenantMode(
      !tenants.some(
        (t) => t.name.trim().toLowerCase() === formCopy.namaTenant.trim().toLowerCase()
      )
    );
    setFormTab('checklist');
    setSectionFilter('ALL');
    setFormError('');
    resetDraftTouched();
    setInitialFingerprint(
      JSON.stringify({ formData: formCopy, attachment: loadedAttachment })
    );
    const existingDraft = readFormDraft<TenantAuditDraftData>(tenantAuditEditDraftKey(rec.id));
    setSavedDraft(existingDraft);
    setDraftBannerVisible(Boolean(existingDraft));
    setInspectRecord(null);
    setFormOpen(true);
  };

  const openExportReport = () => {
    onOpenPrintReport(buildTenantAuditRekapReport(filteredRecords, user.name));
  };

  useImperativeHandle(ref, () => ({
    openCreateModal: () => openCreateModal(),
    openExportReport,
  }));

  const toggleWeekMark = (
    itemId: string,
    week: TenantAuditWeekKey,
    target: 'S' | 'TS' | 'NA'
  ) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const nextMark: TenantAuditMark = item[week] === target ? '' : target;
        return { ...item, [week]: nextMark };
      }),
    }));
  };

  const fillWeekAllCompliant = (week: TenantAuditWeekKey) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item) => ({ ...item, [week]: 'S' })),
    }));
  };

  const clearWeekMarks = (week: TenantAuditWeekKey) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item) => ({ ...item, [week]: '' })),
    }));
  };

  const updateItemField = (
    itemId: string,
    field: 'temuan' | 'rencanaTindakLanjut',
    value: string
  ) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === itemId ? { ...item, [field]: value } : item)),
    }));
  };

  const triggerFindingPhotoPicker = (itemId: string) => {
    activePhotoItemIdRef.current = itemId;
    if (findingPhotoInputRef.current) {
      findingPhotoInputRef.current.value = '';
      findingPhotoInputRef.current.click();
    }
  };

  const handleFindingPhotoSelected = async (file?: File) => {
    const itemId = activePhotoItemIdRef.current;
    if (!file || !itemId) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Dokumentasi temuan harus berupa file gambar (JPG, PNG, atau WEBP).');
      return;
    }
    if (file.size > MAX_FINDING_PHOTO_BYTES) {
      setFormError('Ukuran foto dokumentasi temuan maksimal 5 MB.');
      return;
    }
    try {
      const dataUrl = await readFindingPhotoAsDataUrl(file);
      setFormData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                dokumentasiTemuan: dataUrl,
                dokumentasiTemuanName: file.name,
              }
            : item
        ),
      }));
      setFormError('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal memproses foto dokumentasi temuan.'
      );
    }
  };

  const removeFindingPhoto = (itemId: string) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              dokumentasiTemuan: undefined,
              dokumentasiTemuanName: undefined,
            }
          : item
      ),
    }));
  };

  const handleAttachmentUpload = (file?: File) => {
    if (!file) return;
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setFormError('Ukuran file lampiran maksimal 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          dataUrl: reader.result,
          uploadedAt: new Date().toISOString(),
        });
        setFormError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const tenantName = formData.namaTenant.trim();
    const tenantLoc = formData.lokasiTenant.trim();
    if (!tenantName || !tenantLoc) {
      setFormError('Nama Tenant dan Lokasi Tenant wajib diisi.');
      setFormTab('checklist');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const comp = computeTenantAuditCompliance(formData.items);
      const hasTs = comp.totalTsMarks > 0;
      // Catat tanggal selesai tiap minggu yang seluruh itemnya terisi
      // pada penyimpanan ini; minggu yang dibuka lagi (tidak penuh)
      // penanda selesainya dicabut.
      const todayIso = new Date().toISOString().slice(0, 10);
      const weekCompletedAt: Partial<Record<TenantAuditWeekKey, string>> = {};
      for (const wk of TENANT_AUDIT_WEEKS) {
        if (comp.weekStats[wk.key].filled >= comp.totalItems && comp.totalItems > 0) {
          weekCompletedAt[wk.key] = formData.weekCompletedAt?.[wk.key] || todayIso;
        }
      }
      const savedFormData: TenantAuditFormData = { ...formData, weekCompletedAt };
      const allWeeksComplete = TENANT_AUDIT_WEEKS.every((wk) => weekCompletedAt[wk.key]);
      const primaryDate =
        formData.weekDates.w4 ||
        formData.weekDates.w3 ||
        formData.weekDates.w2 ||
        formData.weekDates.w1 ||
        new Date().toISOString().slice(0, 10);

      const checklistProjection = buildChecklistItemsFromTenantAudit(formData);
      const rcaParts = [
        `Tenant: ${tenantName}`,
        formData.namaPicTenant.trim() ? `PIC Tenant: ${formData.namaPicTenant.trim()}` : null,
        `Periode: ${formData.periodeAudit.trim() || primaryDate.slice(0, 7)}`,
        `${comp.activeWeeks} Minggu Supervisi · ${comp.pct}% Sesuai`,
      ].filter(Boolean);

      const recordPayload: Record<string, unknown> = {
        moduleId: 'k3_keselamatan_kerja',
        subCategory: INSPEKSI_TENANT_SUBCATEGORY,
        title: `Audit Keselamatan & Kepatuhan Tenant — ${tenantName}`,
        reportTitle: `Ceklist Audit Keselamatan & Kepatuhan Tenant ${tenantName} (${formData.periodeAudit})`,
        location: tenantLoc,
        date: primaryDate,
        pic: formData.pelaksanaK3l.trim() || user.name,
        riskLevel: comp.itemsWithTs >= 5 ? 'Tinggi' : hasTs ? 'Sedang' : 'Rendah',
        // W4 tuntas: dokumen masuk antrean verifikasi (status menunggu
        // verifikasi Unit Head HSE) seperti alur verifikasi yang ada.
        status: allWeeksComplete
          ? 'Menunggu Verifikasi'
          : hasTs
            ? 'Perlu Tindak Lanjut'
            : 'Sesuai',
        documentRef: formData.periodeAudit.trim() || 'Audit Tenant Bulanan',
        rcaSummary: rcaParts.join(' · '),
        checklist: checklistProjection,
        tenantAuditData: savedFormData,
        notes:
          formData.catatanTambahan.trim() ||
          (hasTs
            ? `Ditemukan ${comp.itemsWithTs} item Tidak Sesuai (TS) pada ${tenantName}. Wajib tindak lanjut perbaikan maksimal 2 minggu setelah temuan.`
            : `Seluruh ${comp.totalItems} indikator audit keselamatan & kepatuhan ${tenantName} memenuhi standar (100% Sesuai).`),
        attachment,
      };

      // Satu dokumen per tenant per bulan: bila dokumen tenant+periode
      // ini sudah ada, simpan memperbaruinya, bukan membuat dobel.
      const existingSameMonth = editingRecordId
        ? null
        : scopedRecords.find((rec) => {
            const ta = resolveTenantAuditData(rec);
            return (
              ta.namaTenant.trim().toLowerCase() === tenantName.toLowerCase() &&
              ta.periodeAudit.trim().toLowerCase() ===
                formData.periodeAudit.trim().toLowerCase()
            );
          });
      if (editingRecordId) {
        // Simpan memperbarui hasil inspeksi yang sama; identitas (id/kode)
        // tetap, ringkasan kepatuhan dan status dihitung ulang dari isian.
        await onUpdateRecord(editingRecordId, recordPayload);
        clearFormDraft(tenantAuditEditDraftKey(editingRecordId));
      } else if (existingSameMonth) {
        await onUpdateRecord(existingSameMonth.id, recordPayload);
        clearFormDraft(TENANT_AUDIT_DRAFT_KEY);
      } else {
        await onCreateRecord(recordPayload);
        clearFormDraft(TENANT_AUDIT_DRAFT_KEY);
      }
      setSavedDraft(null);
      setDraftBannerVisible(false);
      setEditingRecordId(null);
      setEditingRecordCode('');
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan ceklist audit tenant.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (status: RecordStatus) => {
    if (!inspectRecord) return;
    setVerifying(true);
    try {
      await onVerifyRecord(inspectRecord.id, status, verifyNote.trim());
      setInspectRecord((prev) =>
        prev
          ? {
              ...prev,
              status,
              verifiedBy: user.name,
              verifiedAt: new Date().toISOString(),
              verificationNote: verifyNote.trim() || undefined,
            }
          : null
      );
    } finally {
      setVerifying(false);
    }
  };

  const cardSurface = isDark
    ? 'bg-[#0F1E34] border-slate-800 text-slate-100'
    : 'bg-white border-[#DCE7F3] text-slate-900';
  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputSurface = isDark
    ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
    : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';

  const visibleSectionsInForm = useMemo(
    () =>
      sectionFilter === 'ALL'
        ? TENANT_AUDIT_SECTIONS
        : TENANT_AUDIT_SECTIONS.filter((s) => s.id === sectionFilter),
    [sectionFilter]
  );

  const inspectAuditData = useMemo(
    () => (inspectRecord ? resolveTenantAuditData(inspectRecord) : null),
    [inspectRecord]
  );
  const inspectCompliance = useMemo(
    () => (inspectAuditData ? computeTenantAuditCompliance(inspectAuditData.items) : null),
    [inspectAuditData]
  );

  return (
    <div className="space-y-4">
      {/* Intro Banner */}
      <div
        className={`rounded-xl border px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
          isDark
            ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
            : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
          <Store className="w-4 h-4 shrink-0" />
          <span>Inspeksi Tenant / Penyewa Lahan — Ceklist Audit Keselamatan &amp; Kepatuhan Tenant</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openExportReport}
            className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              isDark
                ? 'border-sky-700 bg-slate-900 text-sky-200 hover:bg-slate-800'
                : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-sky-50'
            }`}
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export Rekap</span>
          </button>
          <button
            type="button"
            onClick={openCreateTenantModal}
            className="min-h-[38px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Tenant</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Input Inspeksi Tenant</span>
          </button>
        </div>
      </div>

      {tenantFeedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            tenantFeedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span className="font-medium">{tenantFeedback.text}</span>
          <button
            type="button"
            onClick={() => setTenantFeedback(null)}
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Tutup notifikasi tenant"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>Tenant Terdaftar MHKN</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
              {tenants.length}
            </span>
            <span className={`text-xs ${subtleText}`}>
              {kpis.activeTenants} aktif · {kpis.total} laporan audit
            </span>
          </div>
        </div>

        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>Rata-rata Kepatuhan Audit (93 Item)</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
              {kpis.avgPct}%
            </span>
            <span className={`text-xs ${subtleText}`}>
              8 kategori · supervisi Week 1–4
            </span>
          </div>
        </div>

        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>Item Tidak Sesuai (TS)</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`font-mono text-2xl font-bold tabular-nums ${
                kpis.totalTsItems > 0
                  ? 'text-amber-600 dark:text-amber-300'
                  : 'text-[#0054A6] dark:text-sky-300'
              }`}
            >
              {kpis.totalTsItems}
            </span>
            <span className={`text-xs ${subtleText}`}>
              Wajib perbaikan maks. 2 minggu
            </span>
          </div>
        </div>
      </div>

      {/* Master Daftar Tenant Directory */}
      <div className={`rounded-xl border overflow-hidden ${cardSurface}`}>
        <div
          className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
            isDark ? 'border-slate-800 bg-slate-900/50' : 'border-[#DCE7F3] bg-[#F8FBFE]'
          }`}
        >
          <h3 className="font-display font-bold text-sm">
            Daftar Tenant / Penyewa Lahan ({tenants.length} Tenant)
          </h3>
          <div className="flex items-center gap-2">
            {selectedTenantFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedTenantFilter('ALL')}
                className="h-8 px-2.5 rounded-lg border border-[#CBDCEB] dark:border-slate-700 text-[11px] font-semibold text-[#0054A6] dark:text-sky-300 hover:bg-[#EFF6FC] dark:hover:bg-slate-800 cursor-pointer"
              >
                Tampilkan Semua Tenant
              </button>
            )}
            <button
              type="button"
              onClick={openCreateTenantModal}
              className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Tenant</span>
            </button>
          </div>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {tenants.map((tenant, idx) => {
            const st = tenantAuditStatsMap.get(tenant.id);
            const brand = tenantBrandColor(tenant);
            const isSelected = selectedTenantFilter.toLowerCase() === tenant.name.trim().toLowerCase();
            return (
              <div
                key={tenant.id}
                style={{
                  backgroundImage: `linear-gradient(160deg, ${brand.soft}, transparent 58%)`,
                  borderColor: isSelected ? brand.from : undefined,
                }}
                className={`relative overflow-hidden rounded-xl border p-3.5 pt-5 flex flex-col justify-between gap-3 transition-colors ${
                  isSelected
                    ? isDark
                      ? 'border-sky-500 bg-sky-950/30'
                      : 'border-[#0054A6] bg-[#EFF6FC]/60'
                    : isDark
                      ? 'border-slate-800 bg-slate-900/40 hover:border-slate-700'
                      : 'border-[#DCE7F3] bg-white hover:border-[#B8D4EE]'
                }`}
              >
                <div
                  aria-hidden="true"
                  className="absolute top-0 left-0 right-0 h-1.5"
                  style={{ backgroundImage: `linear-gradient(90deg, ${brand.from}, ${brand.to})` }}
                />
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="font-mono text-[10px] font-bold text-white rounded px-1 py-px shrink-0"
                          style={{ backgroundImage: `linear-gradient(135deg, ${brand.from}, ${brand.to})` }}
                        >
                          {idx + 1}
                        </span>
                        <h4 className="font-display font-bold text-sm truncate">{tenant.name}</h4>
                      </div>
                      <p className={`text-[11px] ${subtleText}`}>
                        {tenant.category}
                        {tenant.status === 'Nonaktif' ? ' · Nonaktif' : ''}
                      </p>
                      <div className="mt-1">
                        <DataVerificationControl dataKind="tenant" dataId={tenant.id} user={user} compact />
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditTenantModal(tenant)}
                        aria-label={`Edit tenant ${tenant.name}`}
                        title="Edit tenant"
                        className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#0054A6] dark:text-slate-400 dark:hover:text-sky-300 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteTenantId(tenant.id);
                              setDeleteTenantName(tenant.name);
                            }}
                            aria-label={`Hapus tenant ${tenant.name}`}
                            title="Hapus tenant"
                            className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                      )}
                    </div>
                  </div>

                  <div className={`text-[11px] flex items-center gap-1 ${subtleText}`}>
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{tenant.location}</span>
                  </div>
                  {(() => {
                    const doc = st?.currentMonthRecord ?? st?.latestRecord;
                    const progress = doc
                      ? tenantAuditWeekProgress(resolveTenantAuditData(doc))
                      : null;
                    return (
                      <div
                        className="text-[11px] font-mono tabular-nums flex items-center gap-2"
                        aria-label="Kemajuan minggu inspeksi tenant bulan ini"
                      >
                        {TENANT_AUDIT_WEEKS.map((wk) => {
                          const done = progress?.[wk.key].complete;
                          return (
                            <span
                              key={wk.key}
                              className={
                                done
                                  ? 'text-[#00A651] dark:text-emerald-400 font-bold'
                                  : subtleText
                              }
                            >
                              {wk.shortLabel} {done ? '✓' : '—'}
                            </span>
                          );
                        })}
                        {st?.currentMonthRecord && (
                          <span className={`font-sans text-[10px] ${subtleText}`}>
                            bulan ini
                          </span>
                        )}
                      </div>
                    );
                  })()}
                  <div className="text-[11px] flex items-center justify-between gap-2">
                    <span className={`truncate ${subtleText}`}>PIC: {tenant.picName || '-'}</span>
                    {st && st.latestRecord ? (
                      <span
                        className={`font-mono text-[11px] font-semibold shrink-0 tabular-nums ${
                          st.latestTs === 0
                            ? 'text-[#00A651] dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {st.latestPct}% ({st.latestTs} TS)
                      </span>
                    ) : (
                      <span className={`text-[10px] shrink-0 ${subtleText}`}>Belum diaudit</span>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTenantFilter((prev) =>
                          prev.toLowerCase() === tenant.name.trim().toLowerCase() ? 'ALL' : tenant.name
                        )
                      }
                      className={`h-7 px-2.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                        isSelected
                          ? 'bg-[#0054A6] text-white border-[#0054A6]'
                          : isDark
                            ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            : 'border-[#CBDCEB] text-slate-700 hover:bg-[#EFF6FC]'
                      }`}
                    >
                      Riwayat ({st?.count ?? 0})
                    </button>
                    {st?.latestRecord && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPrintReport(buildTenantAuditDetailReport(st.latestRecord!, user.name))
                        }
                        title={`Export ceklist audit terbaru ${tenant.name}`}
                        className={`h-7 px-2 rounded-md text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer ${
                          isDark
                            ? 'border-emerald-700/70 text-emerald-300 hover:bg-emerald-950/50'
                            : 'border-[#B8D4EE] text-[#0054A6] hover:bg-[#EFF6FC]'
                        }`}
                      >
                        <FileDown className="w-3 h-3" />
                        <span>Export</span>
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateModal(tenant)}
                    style={{ backgroundImage: `linear-gradient(135deg, ${brand.from}, ${brand.to})` }}
                    className="h-7 px-2.5 rounded-md text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:brightness-110"
                  >
                    <ClipboardCheck className="w-3 h-3" />
                    <span>
                      {(() => {
                        const doc = st?.currentMonthRecord;
                        if (!doc) return 'Audit Tenant';
                        const next = tenantAuditNextWeek(resolveTenantAuditData(doc));
                        return next
                          ? `Lanjut ${next.toUpperCase()}`
                          : 'Lihat W1–W4';
                      })()}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter Bar */}
      <div className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center gap-3 ${cardSurface}`}>
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kode, nama tenant, PIC tenant, lokasi, atau periode audit..."
            className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
          />
        </div>

        <select
          value={selectedTenantFilter}
          onChange={(e) => setSelectedTenantFilter(e.target.value)}
          aria-label="Filter nama tenant"
          className={`h-9 px-3 rounded-lg border text-xs outline-none shrink-0 ${inputSurface}`}
        >
          <option value="ALL">Semua Tenant ({tenants.length})</option>
          {tenants.map((t) => (
            <option key={t.id} value={t.name}>
              {t.name}
            </option>
          ))}
        </select>

        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          aria-label="Filter tahun inspeksi tenant"
          className={`h-9 px-3 rounded-lg border text-xs outline-none shrink-0 ${inputSurface}`}
        >
          <option value="ALL">Semua Tahun</option>
          {availableYears.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>

        <select
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          aria-label="Filter bulan inspeksi tenant"
          className={`h-9 px-3 rounded-lg border text-xs outline-none shrink-0 ${inputSurface}`}
        >
          <option value="ALL">Semua Bulan</option>
          {CHECKLIST_MONTH_NAMES_ID.map((monthName, index) => (
            <option key={monthName} value={String(index + 1).padStart(2, '0')}>
              {monthName}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RecordStatus)}
          aria-label="Filter status audit tenant"
          className={`h-9 px-3 rounded-lg border text-xs outline-none shrink-0 ${inputSurface}`}
        >
          <option value="ALL">Semua Status</option>
          <option value="Sesuai">Sesuai</option>
          <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
          <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
          <option value="Selesai">Selesai</option>
        </select>
      </div>

      {/* Main Table */}
      <div className={`rounded-xl border overflow-hidden ${cardSurface}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px] text-xs">
            <thead>
              <tr
                className={`border-b text-[11px] font-semibold uppercase tracking-wide ${
                  isDark
                    ? 'bg-slate-900/70 border-slate-800 text-slate-300'
                    : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'
                }`}
              >
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-3">Periode</th>
                <th className="py-3 px-3">Nama Tenant &amp; Lokasi</th>
                <th className="py-3 px-3">PIC Tenant</th>
                <th className="py-3 px-3">Supervisi Week 1–4</th>
                <th className="py-3 px-3">Kepatuhan</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center">
                    <p className={`text-sm font-medium ${subtleText}`}>
                      Belum ada data Audit Tenant.
                    </p>
                    <button
                      type="button"
                      onClick={() => openCreateModal()}
                      className="mt-3 min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Input Inspeksi Tenant</span>
                    </button>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const ta = resolveTenantAuditData(rec);
                  const comp = computeTenantAuditCompliance(ta.items);
                  return (
                    <tr
                      key={rec.id}
                      className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#F7FBFF]'}
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                        {rec.code}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-medium">
                        <div>{ta.periodeAudit || formatDateId(rec.date)}</div>
                        <div className={`text-[10px] font-mono ${subtleText}`}>
                          {comp.activeWeeks}/4 Minggu terisi
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold">{ta.namaTenant || rec.title}</div>
                        <div className={`text-[11px] mt-0.5 flex items-center gap-1 ${subtleText}`}>
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{ta.lokasiTenant || rec.location}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div>{ta.namaPicTenant || '-'}</div>
                        <div className={`text-[10px] ${subtleText}`}>HSE: {ta.pelaksanaK3l || rec.pic}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] tabular-nums whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {TENANT_AUDIT_WEEKS.map((wk) => {
                            const ws = comp.weekStats[wk.key];
                            return (
                              <span
                                key={wk.key}
                                className={
                                  ws.filled === 0
                                    ? 'text-slate-400'
                                    : ws.tsCount > 0
                                      ? 'text-amber-600 dark:text-amber-300 font-semibold'
                                      : 'text-[#00A651] dark:text-emerald-400 font-semibold'
                                }
                              >
                                {wk.shortLabel}:
                                {ws.filled === 0 ? '-' : ws.tsCount > 0 ? `${ws.tsCount}TS` : 'OK'}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                        <div
                          className={`font-semibold ${
                            comp.totalTsMarks === 0
                              ? 'text-[#00A651] dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-300'
                          }`}
                        >
                          {comp.pct}% ({comp.totalSMarks}/{comp.totalApplicableMarks})
                        </div>
                        <div className={`text-[10px] font-sans ${subtleText}`}>
                          {comp.itemsWithTs} item TS
                          {comp.totalNaMarks > 0 ? ` · ${comp.totalNaMarks} N/A` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-semibold">
                        <span
                          className={
                            rec.status === 'Sesuai' || rec.status === 'Selesai'
                              ? 'text-[#00A651] dark:text-emerald-400'
                              : rec.status === 'Perlu Tindak Lanjut'
                                ? 'text-amber-600 dark:text-amber-300'
                                : 'text-[#0054A6] dark:text-sky-300'
                          }
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectRecord(rec);
                              setDetailTab('checklist');
                              setDetailSectionFilter('ALL');
                              setVerifyNote(rec.verificationNote ?? '');
                            }}
                            className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Lihat Formulir</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(rec)}
                            aria-label={`Edit hasil inspeksi tenant ${ta.namaTenant || rec.code}`}
                            className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              isDark
                                ? 'border-amber-700/70 text-amber-300 hover:bg-amber-950/50'
                                : 'border-amber-200 text-amber-700 hover:bg-amber-50'
                            }`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPrintReport(buildTenantAuditDetailReport(rec, user.name))
                            }
                            aria-label={`Export ceklist audit tenant ${ta.namaTenant || rec.code}`}
                            className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              isDark
                                ? 'border-emerald-700/70 text-emerald-300 hover:bg-emerald-950/50'
                                : 'border-emerald-200 text-[#008742] hover:bg-emerald-50'
                            }`}
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>Export Ceklist</span>
                          </button>
                          {onDeleteRecord && (
                            <button
                              type="button"
                              onClick={() => setDeleteRecordTarget(rec)}
                              aria-label={`Hapus hasil inspeksi tenant ${ta.namaTenant || rec.code}`}
                              className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                isDark
                                  ? 'border-red-700/70 text-red-300 hover:bg-red-950/50'
                                  : 'border-red-200 text-red-700 hover:bg-red-50'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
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

      {/* ===================================================================== */}
      {/* CREATE MODAL — CEKLIST AUDIT KESELAMATAN & KEPATUHAN TENANT (93 ITEM) */}
      {/* ===================================================================== */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Input Ceklist Audit Keselamatan & Kepatuhan Tenant"
        >
          <div
            className={`rounded-2xl border w-full max-w-[96vw] xl:max-w-[1440px] shadow-2xl my-auto overflow-hidden flex flex-col max-h-[94vh] ${cardSurface}`}
          >
            {/* Header */}
            <div
              className={`px-5 py-3.5 border-b flex items-center justify-between gap-3 shrink-0 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Ceklist Audit Keselamatan &amp; Kepatuhan Tenant · Mayapada Hospital Kuningan
                </p>
                <h3 className="font-display font-bold text-base sm:text-lg">
                  {editingRecordId
                    ? `Edit Audit Tenant ${editingRecordCode} (8 Kategori · 93 Indikator · Week 1–4)`
                    : 'Input Audit Tenant (8 Kategori · 93 Indikator · Week 1–4)'}
                </h3>
              </div>
              <div className="flex items-center gap-3">
                <div className="hidden sm:block text-right font-mono text-xs tabular-nums">
                  <span className="font-bold text-[#00A651] dark:text-emerald-400">
                    {formCompliance.pct}% Sesuai
                  </span>
                  <span className={`ml-2 text-[11px] font-sans ${subtleText}`}>
                    · {formCompliance.itemsWithTs} TS
                    {formCompliance.totalNaMarks > 0 ? ` · ${formCompliance.totalNaMarks} N/A` : ''} ·{' '}
                    {formCompliance.activeWeeks}/4 minggu
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Tutup modal"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 2-Tab Navigation */}
            <div
              className={`px-5 py-2.5 border-b flex flex-wrap items-center gap-2 shrink-0 ${
                isDark ? 'border-slate-800 bg-[#0E1B2E]' : 'border-[#E6EFF8] bg-white'
              }`}
            >
              {[
                { id: 'checklist' as const, label: '1. Tabel Ceklist Audit (93 Item · W1–W4)', Icon: ListChecks },
                { id: 'signoff' as const, label: '2. Paraf Supervisi, Catatan & Pengesahan', Icon: ClipboardSignature },
              ].map(({ id, label, Icon }) => {
                const active = formTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFormTab(id)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#0054A6] text-white border-[#0054A6]'
                        : isDark
                          ? 'bg-slate-900 text-slate-300 border-slate-700 hover:border-sky-500/50'
                          : 'bg-[#F8FBFE] text-slate-700 border-[#DCE7F3] hover:border-[#0054A6]/50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="p-5 space-y-4 overflow-y-auto flex-1">
                {draftBannerVisible && savedDraft && (
                  <DraftResumeBanner
                    title={
                      editingRecordId
                        ? 'Draf Edit Audit Tenant Belum Selesai'
                        : 'Draf Audit Tenant Belum Selesai'
                    }
                    savedAt={savedDraft.savedAt}
                    photosDropped={savedDraft.photosDropped}
                    detail={
                      savedDraft.data.formData.namaTenant.trim()
                        ? `Tenant: ${savedDraft.data.formData.namaTenant.trim()}${savedDraft.data.formData.periodeAudit.trim() ? ` · Periode ${savedDraft.data.formData.periodeAudit.trim()}` : ''}.`
                        : undefined
                    }
                    onResume={resumeDraft}
                    onDiscard={() => setDraftDiscardOpen(true)}
                  />
                )}
                <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />
                {formError && (
                  <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {formTab === 'checklist' && (
                  <div className="space-y-4">
                    {/* Identitas Tenant & Tanggal Supervisi Week 1–4 */}
                    <div
                      className={`rounded-xl border p-4 space-y-3 ${
                        isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                      }`}
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">Nama Tenant *</label>
                          {!customTenantMode && tenants.length > 0 ? (
                            <select
                              required
                              value={formData.namaTenant}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === '__CUSTOM__') {
                                  setCustomTenantMode(true);
                                  setFormData((prev) => ({ ...prev, namaTenant: '' }));
                                  return;
                                }
                                const matched = tenants.find((t) => t.name === val);
                                setFormData((prev) => ({
                                  ...prev,
                                  namaTenant: val,
                                  lokasiTenant: matched?.location || prev.lokasiTenant,
                                  namaPicTenant: matched?.picName || prev.namaPicTenant,
                                }));
                              }}
                              className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                            >
                              {tenants.map((t) => (
                                <option key={t.id} value={t.name}>
                                  {t.name}
                                </option>
                              ))}
                              <option value="__CUSTOM__">+ Ketik Nama Tenant Lainnya...</option>
                            </select>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                required
                                value={formData.namaTenant}
                                onChange={(e) =>
                                  setFormData((prev) => ({ ...prev, namaTenant: e.target.value }))
                                }
                                placeholder="Nama tenant"
                                className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                              />
                              {tenants.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const first = tenants[0];
                                    setCustomTenantMode(false);
                                    if (first) {
                                      setFormData((prev) => ({
                                        ...prev,
                                        namaTenant: first.name,
                                        lokasiTenant: first.location,
                                        namaPicTenant: first.picName,
                                      }));
                                    }
                                  }}
                                  className="h-9 px-2.5 rounded-lg border border-[#CBDCEB] dark:border-slate-700 text-[11px] font-semibold text-[#0054A6] dark:text-sky-300 shrink-0 cursor-pointer"
                                >
                                  Pilih
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            Periode Audit Mingguan (Bulan &amp; Tahun) *
                          </label>
                          {(() => {
                            const parsed = parseMonthYearId(formData.periodeAudit);
                            const yrOptions = getDynamicChecklistYears([parsed.year]);
                            return (
                              <div className="grid grid-cols-2 gap-1.5">
                                <select
                                  aria-label="Bulan Periode Audit"
                                  value={parsed.monthName}
                                  onChange={(e) =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      periodeAudit: `${e.target.value} ${parsed.year}`,
                                    }))
                                  }
                                  className={`w-full h-9 px-2 rounded-lg border text-xs font-semibold outline-none cursor-pointer ${inputSurface}`}
                                >
                                  {CHECKLIST_MONTH_NAMES_ID.map((m) => (
                                    <option key={m} value={m}>
                                      {m}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  aria-label="Tahun Periode Audit"
                                  value={parsed.year}
                                  onChange={(e) => {
                                    const yr = Number(e.target.value);
                                    setFormData((prev) => ({
                                      ...prev,
                                      periodeAudit: `${parsed.monthName} ${yr}`,
                                      weekDates: {
                                        w1: prev.weekDates.w1
                                          ? replaceIsoDateYear(prev.weekDates.w1, yr)
                                          : '',
                                        w2: prev.weekDates.w2
                                          ? replaceIsoDateYear(prev.weekDates.w2, yr)
                                          : '',
                                        w3: prev.weekDates.w3
                                          ? replaceIsoDateYear(prev.weekDates.w3, yr)
                                          : '',
                                        w4: prev.weekDates.w4
                                          ? replaceIsoDateYear(prev.weekDates.w4, yr)
                                          : '',
                                      },
                                    }));
                                  }}
                                  className={`w-full h-9 px-2 rounded-lg border text-xs font-mono font-semibold outline-none cursor-pointer ${inputSurface}`}
                                >
                                  {yrOptions.map((yr) => (
                                    <option key={yr} value={yr}>
                                      {yr}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          })()}
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">Nama PIC Tenant</label>
                          <input
                            type="text"
                            value={formData.namaPicTenant}
                            onChange={(e) =>
                              setFormData((prev) => ({ ...prev, namaPicTenant: e.target.value }))
                            }
                            placeholder="Nama penanggung jawab tenant"
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">Lokasi Tenant *</label>
                          <input
                            type="text"
                            list="ta-locations"
                            required
                            value={formData.lokasiTenant}
                            onChange={(e) =>
                              setFormData((prev) => ({ ...prev, lokasiTenant: e.target.value }))
                            }
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                          <datalist id="ta-locations">
                            {SAFETY_LOCATIONS.map((loc) => (
                              <option key={loc} value={loc} />
                            ))}
                          </datalist>
                        </div>
                      </div>

                      {/* Tanggal Supervisi Week 1–4 + Quick Fill */}
                      <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        {TENANT_AUDIT_WEEKS.map((wk) => (
                          <div
                            key={wk.key}
                            className={`rounded-lg border p-2.5 space-y-1.5 ${
                              isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-[#DCE7F3]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold text-[#0054A6] dark:text-sky-300">
                                {wk.label}
                                {tenantAuditWeekProgress(formData)[wk.key].complete && (
                                  <span className="ml-1 text-[#00A651] dark:text-emerald-400">
                                    ✓ Selesai
                                    {formData.weekCompletedAt?.[wk.key]
                                      ? ` · ${formatDateId(formData.weekCompletedAt[wk.key])}`
                                      : formData.weekDates[wk.key]
                                        ? ` · ${formatDateId(formData.weekDates[wk.key])}`
                                        : ''}
                                  </span>
                                )}
                              </span>
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => fillWeekAllCompliant(wk.key)}
                                  className="text-[10px] font-semibold text-[#00A651] hover:underline cursor-pointer"
                                >
                                  Semua S
                                </button>
                                <span className="text-slate-300 dark:text-slate-700">|</span>
                                <button
                                  type="button"
                                  onClick={() => clearWeekMarks(wk.key)}
                                  className="text-[10px] text-slate-400 hover:text-rose-500 cursor-pointer"
                                >
                                  Kosongkan
                                </button>
                              </div>
                            </div>
                            <input
                              type="date"
                              aria-label={`Tanggal supervisi ${wk.label}`}
                              value={formData.weekDates[wk.key]}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  weekDates: { ...prev.weekDates, [wk.key]: e.target.value },
                                }))
                              }
                              className={`w-full h-7 px-2 rounded border text-[11px] font-mono outline-none ${inputSurface}`}
                            />
                          </div>
                        ))}
                      </div>

                      <p className={`text-[11px] leading-relaxed ${subtleText}`}>
                        <strong>KETERANGAN:</strong> S = Sesuai · TS = Tidak Sesuai (wajib disertai bukti tindak lanjut
                        perbaikan, maks. 2 minggu setelah temuan) · <strong>N/A</strong> = Tidak Tersedia / Not
                        Available (tidak mengurangi skor kepatuhan). Baris berlatar kuning lembut = item tambahan hasil
                        penyempurnaan. Geser tabel ke kiri/kanan atau gunakan tombol geser pada header kategori agar
                        seluruh kolom tetap terbaca utuh.
                      </p>
                    </div>

                    {/* Pilihan minggu tabel desktop; di HP pemilih minggunya
                        satu saja pada kartu audit di bawah. */}
                    <div className="hidden md:block">{renderWeekVisibilitySelector()}</div>

                    {/* Section Jump Filter */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSectionFilter('ALL')}
                        className={`h-7 px-2.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                          sectionFilter === 'ALL'
                            ? 'bg-[#0054A6] text-white border-[#0054A6]'
                            : isDark
                              ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                              : 'border-[#CBDCEB] text-slate-700 hover:bg-[#EFF6FC]'
                        }`}
                      >
                        Semua (93)
                      </button>
                      {TENANT_AUDIT_SECTIONS.map((sec) => {
                        const st = formCompliance.sectionStats[sec.id];
                        const active = sectionFilter === sec.id;
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => setSectionFilter(sec.id)}
                            className={`h-7 px-2.5 rounded-md text-[11px] font-semibold border cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#0054A6] text-white border-[#0054A6]'
                                : isDark
                                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                                  : 'border-[#CBDCEB] text-slate-700 hover:bg-[#EFF6FC]'
                            }`}
                          >
                            {sec.shortTitle} ({st.totalItems})
                          </button>
                        );
                      })}
                    </div>


                    {/* Kartu per item khusus HP: definisi terbaca penuh, tombol
                        S/TS/N/A besar untuk minggu terpilih, tanpa geser tabel. */}
                    <div className="md:hidden space-y-3" data-tenant-audit-mobile-cards>
                      <div
                        className={`rounded-lg border px-2.5 py-2 flex flex-wrap items-center gap-1.5 ${
                          isDark ? 'bg-slate-900 border-slate-800' : 'bg-[#F4F9FD] border-[#DCE7F3]'
                        }`}
                      >
                        <span className="text-[11px] font-bold text-[#0054A6] dark:text-sky-300 mr-0.5">
                          Minggu:
                        </span>
                        {TENANT_AUDIT_WEEKS.map((wk) => {
                          const active = mobileWeek === wk.key;
                          return (
                            <button
                              key={wk.key}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setMobileWeek(wk.key);
                                applyVisibleWeeks([wk.key]);
                              }}
                              className={`h-9 px-3.5 rounded-md text-xs font-bold border cursor-pointer ${
                                active
                                  ? 'bg-[#0054A6] text-white border-[#0054A6]'
                                  : isDark
                                    ? 'border-slate-700 text-slate-400'
                                    : 'border-[#CBDCEB] text-slate-500 bg-white'
                              }`}
                            >
                              {wk.shortLabel}
                              {tenantAuditWeekProgress(formData)[wk.key].complete
                                ? ' ✓'
                                : ''}
                            </button>
                          );
                        })}
                        <span className={`text-[10px] font-mono ${subtleText}`}>
                          {formatDateShortSlash(formData.weekDates[mobileWeek])}
                        </span>
                      </div>

                      {visibleSectionsInForm.map((sec) => {
                        const secItems = TENANT_AUDIT_TEMPLATE_ITEMS.filter(
                          (t) => t.section === sec.id
                        );
                        const entryMap = new Map(formData.items.map((e) => [e.id, e]));
                        const st = formCompliance.sectionStats[sec.id];
                        const collapsed = collapsedMobileSections.includes(sec.id);
                        return (
                          <div
                            key={sec.id}
                            className={`rounded-xl border overflow-hidden ${
                              isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => toggleMobileSection(sec.id)}
                              aria-expanded={!collapsed}
                              className="w-full px-4 py-2.5 bg-[#008742] text-white flex items-center justify-between gap-2 cursor-pointer text-left"
                            >
                              <span className="min-w-0">
                                <span className="block text-xs font-bold tracking-wide break-words">
                                  {sec.title}
                                </span>
                                <span className="block font-mono text-[11px] tabular-nums opacity-90">
                                  ({st.totalItems} item · {st.itemsWithTs} TS
                                  {st.naMarks > 0 ? ` · ${st.naMarks} N/A` : ''})
                                </span>
                              </span>
                              <ChevronDown
                                className={`w-4 h-4 shrink-0 transition-transform ${collapsed ? '-rotate-90' : ''}`}
                              />
                            </button>
                            {!collapsed && (
                              <div className="p-2.5 space-y-2.5">
                                {secItems.map((tpl) => {
                                  const entry = entryMap.get(tpl.id) ?? {
                                    id: tpl.id,
                                    section: tpl.section,
                                    w1: '',
                                    w2: '',
                                    w3: '',
                                    w4: '',
                                    temuan: '',
                                    rencanaTindakLanjut: '',
                                  };
                                  const val = entry[mobileWeek];
                                  const hasTs =
                                    entry.w1 === 'TS' ||
                                    entry.w2 === 'TS' ||
                                    entry.w3 === 'TS' ||
                                    entry.w4 === 'TS';
                                  return (
                                    <div
                                      key={tpl.id}
                                      className={`rounded-xl border p-3 space-y-2.5 ${
                                        hasTs
                                          ? isDark
                                            ? 'bg-[#251524] border-rose-900/60'
                                            : 'bg-[#FFF5F5] border-rose-200'
                                          : tpl.isAddedItem
                                            ? isDark
                                              ? 'bg-[#262014] border-amber-900/60'
                                              : 'bg-[#FFFBEB] border-amber-200'
                                            : isDark
                                              ? 'bg-[#0F1E34] border-slate-800'
                                              : 'bg-white border-[#DCE7F3]'
                                      }`}
                                    >
                                      <div className="flex items-start gap-2">
                                        <span className="font-mono text-[11px] text-slate-500 pt-0.5 shrink-0">
                                          {tpl.no}
                                        </span>
                                        <div className="min-w-0">
                                          <p className="text-[13px] font-semibold leading-snug break-words">
                                            {tpl.item}
                                          </p>
                                          {tpl.isAddedItem && (
                                            <p className="text-[10px] font-medium text-amber-700 dark:text-amber-300 mt-0.5">
                                              Item tambahan penyempurnaan
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                      <p className={`text-xs leading-relaxed break-words ${subtleText}`}>
                                        {tpl.criterion}
                                      </p>
                                      <div className="grid grid-cols-3 gap-2">
                                        {(
                                          [
                                            { mark: 'S' as const, label: 'S', title: 'Sesuai', activeCls: 'bg-[#00A651] text-white border-[#00A651]' },
                                            { mark: 'TS' as const, label: 'TS', title: 'Tidak Sesuai', activeCls: 'bg-amber-600 text-white border-amber-600' },
                                            { mark: 'NA' as const, label: 'N/A', title: 'Tidak Tersedia / Not Available', activeCls: 'bg-slate-600 text-white border-slate-600 dark:bg-slate-500 dark:border-slate-500' },
                                          ]
                                        ).map((opt) => (
                                          <button
                                            key={opt.mark}
                                            type="button"
                                            onClick={() => toggleWeekMark(tpl.id, mobileWeek, opt.mark)}
                                            title={opt.title}
                                            aria-pressed={val === opt.mark}
                                            className={`h-11 rounded-lg text-sm font-bold border transition-colors cursor-pointer ${
                                              val === opt.mark
                                                ? opt.activeCls
                                                : isDark
                                                  ? 'border-slate-700 text-slate-400'
                                                  : 'border-slate-300 text-slate-500 bg-white'
                                            }`}
                                          >
                                            {opt.label}
                                          </button>
                                        ))}
                                      </div>
                                      <input
                                        type="text"
                                        value={entry.temuan}
                                        onChange={(e) => updateItemField(tpl.id, 'temuan', e.target.value)}
                                        placeholder={hasTs ? 'Temuan: jelaskan temuan TS...' : 'Temuan'}
                                        aria-label={`Temuan ${tpl.item}`}
                                        className={`w-full h-10 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                                      />
                                      <input
                                        type="text"
                                        value={entry.rencanaTindakLanjut}
                                        onChange={(e) =>
                                          updateItemField(tpl.id, 'rencanaTindakLanjut', e.target.value)
                                        }
                                        placeholder={
                                          hasTs
                                            ? 'Rencana tindak lanjut & batas waktu (maks. 2 mgg)...'
                                            : 'Rencana tindak lanjut & batas waktu'
                                        }
                                        aria-label={`Rencana tindak lanjut ${tpl.item}`}
                                        className={`w-full h-10 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                                      />
                                      {entry.dokumentasiTemuan ? (
                                        <div className="flex items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPreviewPhoto({
                                                src: entry.dokumentasiTemuan!,
                                                title: `${tpl.no}. ${tpl.item}`,
                                                fileName: entry.dokumentasiTemuanName,
                                              })
                                            }
                                            className="relative w-14 h-10 rounded overflow-hidden border border-[#CBDCEB] dark:border-slate-700 shrink-0 cursor-pointer"
                                          >
                                            <img
                                              src={entry.dokumentasiTemuan}
                                              alt={`Dokumentasi ${tpl.item}`}
                                              className="w-full h-full object-cover"
                                            />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => triggerFindingPhotoPicker(tpl.id)}
                                            className={`h-9 px-3 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                              isDark
                                                ? 'border-slate-700 text-slate-300'
                                                : 'border-[#CBDCEB] text-[#0054A6] bg-white'
                                            }`}
                                          >
                                            <Camera className="w-3.5 h-3.5" /> Ganti Foto
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => removeFindingPhoto(tpl.id)}
                                            aria-label={`Hapus foto dokumentasi ${tpl.item}`}
                                            className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 inline-flex items-center justify-center cursor-pointer"
                                          >
                                            <X className="w-4 h-4" />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => triggerFindingPhotoPicker(tpl.id)}
                                          className={`h-9 px-3 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                            hasTs
                                              ? isDark
                                                ? 'border-amber-600/70 bg-amber-950/40 text-amber-200'
                                                : 'border-amber-400 bg-amber-50 text-amber-800'
                                              : isDark
                                                ? 'border-slate-700 bg-slate-900 text-slate-300'
                                                : 'border-[#CBDCEB] bg-white text-[#0054A6]'
                                          }`}
                                        >
                                          <Camera className="w-3.5 h-3.5" /> Upload Foto Dokumentasi
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* 8-Section Weekly Audit Table (desktop) */}
                    <div className="hidden md:contents">
                    {visibleSectionsInForm.map((sec) => {
                      const secItems = TENANT_AUDIT_TEMPLATE_ITEMS.filter((t) => t.section === sec.id);
                      const entryMap = new Map(formData.items.map((e) => [e.id, e]));
                      const st = formCompliance.sectionStats[sec.id];

                      const scrollKey = `create-${sec.id}`;

                      return (
                        <div
                          key={sec.id}
                          className={`rounded-xl border overflow-hidden ${
                            isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
                          }`}
                        >
                          <div className="px-4 py-2 bg-[#008742] text-white flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xs font-bold tracking-wide">{sec.title}</span>
                              <span className="font-mono text-[11px] tabular-nums opacity-90 whitespace-nowrap">
                                ({st.totalItems} item · {st.itemsWithTs} TS
                                {st.naMarks > 0 ? ` · ${st.naMarks} N/A` : ''})
                              </span>
                            </div>
                            <div className="inline-flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => slideSectionTable(scrollKey, -420)}
                                aria-label={`Geser tabel ${sec.shortTitle} ke kiri`}
                                className="h-8 px-2.5 rounded bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                                <span>Geser Kiri</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => slideSectionTable(scrollKey, 420)}
                                aria-label={`Geser tabel ${sec.shortTitle} ke kanan`}
                                className="h-8 px-2.5 rounded bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                <span>Geser Kanan</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div
                            ref={(el) => {
                              sectionScrollRefs.current[scrollKey] = el;
                            }}
                            className="overflow-x-auto pb-1 overscroll-x-contain"
                          >
                            <table
                              className="w-full text-left border-separate border-spacing-0 table-fixed text-xs [&_td]:border-b [&_td]:border-slate-200/70 dark:[&_td]:border-slate-800"
                              style={{ minWidth: 996 + visibleWeekDefs.length * 124 }}
                            >
                              <colgroup>
                                <col style={{ width: 56 }} />
                                <col style={{ width: 150 }} />
                                <col style={{ width: 240 }} />
                                {visibleWeekDefs.map((wk) => (
                                  <col key={wk.key} style={{ width: 124 }} />
                                ))}
                                <col style={{ width: 190 }} />
                                <col style={{ width: 150 }} />
                                <col style={{ width: 210 }} />
                              </colgroup>
                              <thead>
                                <tr
                                  className={`border-b text-[10px] font-semibold uppercase ${
                                    isDark
                                      ? 'bg-[#0B1728] border-slate-800 text-slate-300'
                                      : 'bg-[#003B73] border-[#003B73] text-white'
                                  }`}
                                >
                                  <th
                                    className={`py-2 px-1 text-center sticky left-0 z-30 whitespace-nowrap leading-tight align-middle ${
                                      isDark ? 'bg-[#0B1728]' : 'bg-[#003B73]'
                                    }`}
                                  >
                                    No
                                  </th>
                                  <th
                                    className={`py-2 px-2.5 sticky left-[56px] z-30 whitespace-normal break-words leading-tight align-middle border-r border-white/25 dark:border-slate-700 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.35)] ${
                                      isDark ? 'bg-[#0B1728]' : 'bg-[#003B73]'
                                    }`}
                                  >
                                    Item
                                  </th>
                                  <th className="py-2 px-2.5 whitespace-normal break-words leading-tight align-middle">Definisi / Kriteria Sesuai (S)</th>
                                  {visibleWeekDefs.map((wk) => (
                                    <th key={wk.key} className="py-2 px-1.5 text-center whitespace-normal break-words leading-tight align-middle">
                                      <div>{wk.label}</div>
                                      <div className="text-[9px] font-mono font-normal opacity-80">
                                        {formatDateShortSlash(formData.weekDates[wk.key])} · S/TS/N/A
                                      </div>
                                    </th>
                                  ))}
                                  <th className="py-2 px-2.5 whitespace-normal break-words leading-tight align-middle">Temuan</th>
                                  <th className="py-2 px-2.5 text-center whitespace-normal break-words leading-tight align-middle">Dokumentasi Temuan</th>
                                  <th className="py-2 px-2.5 whitespace-normal break-words leading-tight align-middle">Rencana Tindak Lanjut &amp; Batas Waktu</th>
                                </tr>
                              </thead>
                              <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-200/80'}>
                                {secItems.map((tpl) => {
                                  const entry = entryMap.get(tpl.id) ?? {
                                    id: tpl.id,
                                    section: tpl.section,
                                    w1: '',
                                    w2: '',
                                    w3: '',
                                    w4: '',
                                    temuan: '',
                                    rencanaTindakLanjut: '',
                                  };
                                  const hasTs =
                                    entry.w1 === 'TS' ||
                                    entry.w2 === 'TS' ||
                                    entry.w3 === 'TS' ||
                                    entry.w4 === 'TS';

                                  const rowSolidBg = hasTs
                                    ? isDark
                                      ? 'bg-[#251524]'
                                      : 'bg-[#FFF5F5]'
                                    : tpl.isAddedItem
                                      ? isDark
                                        ? 'bg-[#262014]'
                                        : 'bg-[#FFFBEB]'
                                      : isDark
                                        ? 'bg-[#0F1E34]'
                                        : 'bg-white';

                                  return (
                                    <tr key={tpl.id} className={rowSolidBg}>
                                      <td
                                        className={`py-2 px-1 text-center font-mono text-[11px] text-slate-500 sticky left-0 z-20 align-top whitespace-nowrap ${rowSolidBg}`}
                                      >
                                        {tpl.no}
                                      </td>
                                      <td
                                        className={`py-2 px-2.5 text-[12px] font-semibold leading-snug break-words sticky left-[56px] z-20 align-top border-r border-[#DCE7F3] dark:border-slate-700 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.18)] ${rowSolidBg}`}
                                      >
                                        <div>{tpl.item}</div>
                                        {tpl.isAddedItem && (
                                          <div className="text-[10px] font-medium text-amber-700 dark:text-amber-300 mt-0.5">
                                            Item tambahan penyempurnaan
                                          </div>
                                        )}
                                      </td>
                                      <td className={`py-2 px-2.5 text-[12px] leading-relaxed break-words whitespace-normal align-top ${subtleText}`}>
                                        {tpl.criterion}
                                      </td>
                                      {visibleWeekDefs.map((wk) => {
                                        const val = entry[wk.key];
                                        return (
                                          <td key={wk.key} className="py-2 px-1 text-center whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() => toggleWeekMark(tpl.id, wk.key, 'S')}
                                                title="Sesuai"
                                                className={`h-9 min-w-9 px-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                                                  val === 'S'
                                                    ? 'bg-[#00A651] text-white border-[#00A651]'
                                                    : isDark
                                                      ? 'border-slate-700 text-slate-400 hover:border-emerald-500/60'
                                                      : 'border-slate-300 text-slate-500 hover:border-[#00A651]'
                                                }`}
                                              >
                                                S
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => toggleWeekMark(tpl.id, wk.key, 'TS')}
                                                title="Tidak Sesuai"
                                                className={`h-9 min-w-9 px-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                                                  val === 'TS'
                                                    ? 'bg-amber-600 text-white border-amber-600'
                                                    : isDark
                                                      ? 'border-slate-700 text-slate-400 hover:border-amber-500/60'
                                                      : 'border-slate-300 text-slate-500 hover:border-amber-500'
                                                }`}
                                              >
                                                TS
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => toggleWeekMark(tpl.id, wk.key, 'NA')}
                                                title="Tidak Tersedia / Not Available"
                                                className={`h-9 px-2 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                                                  val === 'NA'
                                                    ? 'bg-slate-600 text-white border-slate-600 dark:bg-slate-500 dark:border-slate-500'
                                                    : isDark
                                                      ? 'border-slate-700 text-slate-400 hover:border-slate-400'
                                                      : 'border-slate-300 text-slate-500 hover:border-slate-500'
                                                }`}
                                              >
                                                N/A
                                              </button>
                                            </div>
                                          </td>
                                        );
                                      })}
                                      <td className="py-2 px-2">
                                        <input
                                          type="text"
                                          value={entry.temuan}
                                          onChange={(e) =>
                                            updateItemField(tpl.id, 'temuan', e.target.value)
                                          }
                                          placeholder={hasTs ? 'Jelaskan temuan TS...' : '-'}
                                          className={`w-full h-9 px-2 rounded border text-xs outline-none ${inputSurface}`}
                                        />
                                      </td>
                                      <td className="py-2 px-2 text-center">
                                        {entry.dokumentasiTemuan ? (
                                          <div className="inline-flex items-center gap-1.5 justify-center">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setPreviewPhoto({
                                                  src: entry.dokumentasiTemuan!,
                                                  title: `${tpl.no}. ${tpl.item}`,
                                                  fileName: entry.dokumentasiTemuanName,
                                                })
                                              }
                                              title={entry.dokumentasiTemuanName || 'Lihat dokumentasi temuan'}
                                              className="relative group w-11 h-8 rounded overflow-hidden border border-[#CBDCEB] dark:border-slate-700 shrink-0 cursor-pointer"
                                            >
                                              <img
                                                src={entry.dokumentasiTemuan}
                                                alt={`Dokumentasi ${tpl.item}`}
                                                className="w-full h-full object-cover"
                                              />
                                              <span className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                                <ZoomIn className="w-3.5 h-3.5" />
                                              </span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => triggerFindingPhotoPicker(tpl.id)}
                                              aria-label={`Ganti foto dokumentasi ${tpl.item}`}
                                              title="Ganti foto"
                                              className={`h-7 w-7 rounded border inline-flex items-center justify-center cursor-pointer ${
                                                isDark
                                                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                                                  : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'
                                              }`}
                                            >
                                              <Camera className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => removeFindingPhoto(tpl.id)}
                                              aria-label={`Hapus foto dokumentasi ${tpl.item}`}
                                              title="Hapus foto"
                                              className="h-7 w-7 rounded border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-300 inline-flex items-center justify-center cursor-pointer"
                                            >
                                              <X className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => triggerFindingPhotoPicker(tpl.id)}
                                            className={`h-7 px-2.5 rounded border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                                              hasTs
                                                ? isDark
                                                  ? 'border-amber-600/70 bg-amber-950/40 text-amber-200 hover:bg-amber-900/50'
                                                  : 'border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                                : isDark
                                                  ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                                                  : 'border-[#CBDCEB] bg-white text-[#0054A6] hover:bg-[#EFF6FC]'
                                            }`}
                                          >
                                            <Camera className="w-3 h-3 shrink-0" />
                                            <span>Upload Foto</span>
                                          </button>
                                        )}
                                      </td>
                                      <td className="py-2 px-2">
                                        <input
                                          type="text"
                                          value={entry.rencanaTindakLanjut}
                                          onChange={(e) =>
                                            updateItemField(
                                              tpl.id,
                                              'rencanaTindakLanjut',
                                              e.target.value
                                            )
                                          }
                                          placeholder={hasTs ? 'RTL & target maks. 2 mgg...' : '-'}
                                          className={`w-full h-9 px-2 rounded border text-xs outline-none ${inputSurface}`}
                                        />
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })}
                    </div>
                  </div>
                )}

                {formTab === 'signoff' && (
                  <div className="space-y-5">
                    {/* Paraf Supervisi Matrix (Page 11) */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#0054A6] dark:text-sky-300">
                        Paraf Penanggung Jawab Tenant &amp; Paraf Supervisi (Week 1–4)
                      </h4>
                      {renderWeekVisibilitySelector()}
                      <div className="overflow-x-auto rounded-xl border border-[#DCE7F3] dark:border-slate-800">
                        <table
                          className="w-full text-left border-separate border-spacing-0 table-fixed text-xs [&_td]:border-b [&_td]:border-slate-200/70 dark:[&_td]:border-slate-800"
                          style={{ minWidth: 200 + visibleWeekDefs.length * 150 }}
                        >
                          <colgroup>
                            <col style={{ width: 200 }} />
                            {visibleWeekDefs.map((wk) => (
                              <col key={wk.key} />
                            ))}
                          </colgroup>
                          <thead>
                            <tr
                              className={`border-b text-[10px] font-semibold uppercase ${
                                isDark
                                  ? 'bg-slate-900/70 border-slate-800 text-slate-400'
                                  : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'
                              }`}
                            >
                              <th className={`py-2.5 px-3 sticky left-0 z-30 whitespace-normal break-words leading-tight ${isDark ? 'bg-slate-900' : 'bg-[#F4F9FD]'}`}>Pihak Supervisi</th>
                              {visibleWeekDefs.map((wk) => (
                                <th key={wk.key} className="py-2.5 px-2 text-center">
                                  {wk.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {(
                              [
                                { field: 'parafPjTenant' as const, label: 'Paraf Penanggung Jawab Tenant' },
                                { field: 'parafFms' as const, label: 'Paraf Supervisi — FMS' },
                                { field: 'parafGa' as const, label: 'Paraf Supervisi — GA' },
                                { field: 'parafK3l' as const, label: 'Paraf Supervisi — HSE' },
                              ] as const
                            ).map((row) => (
                              <tr key={row.field}>
                                <td className={`py-2 px-3 font-semibold break-words sticky left-0 z-20 border-r border-[#DCE7F3] dark:border-slate-700 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)] ${isDark ? 'bg-[#0F1E34]' : 'bg-white'}`}>{row.label}</td>
                                {visibleWeekDefs.map((wk) => (
                                  <td key={wk.key} className="py-2 px-2">
                                    <input
                                      type="text"
                                      value={formData[row.field][wk.key]}
                                      onChange={(e) =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          [row.field]: {
                                            ...prev[row.field],
                                            [wk.key]: e.target.value,
                                          },
                                        }))
                                      }
                                      placeholder="Inisial / Nama"
                                      className={`w-full h-9 px-2 rounded border text-xs text-center outline-none ${inputSurface}`}
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Catatan Tambahan / Temuan Lainnya */}
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wide text-[#008742] dark:text-emerald-400 mb-1.5">
                        Catatan Tambahan / Temuan Lainnya
                      </label>
                      <textarea
                        rows={3}
                        value={formData.catatanTambahan}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, catatanTambahan: e.target.value }))
                        }
                        placeholder="Catatan tambahan audit tenant atau ringkasan progres perbaikan..."
                        className={`w-full p-3 rounded-xl border text-xs outline-none ${inputSurface}`}
                      />
                    </div>

                    {/* Pelaksana & Menyetujui */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">1. Pelaksana FMS</label>
                        <input
                          type="text"
                          value={formData.pelaksanaFms}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, pelaksanaFms: e.target.value }))
                          }
                          className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">2. Pelaksana GA</label>
                        <input
                          type="text"
                          value={formData.pelaksanaGa}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, pelaksanaGa: e.target.value }))
                          }
                          className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">3. Pelaksana HSE</label>
                        <input
                          type="text"
                          value={formData.pelaksanaK3l}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, pelaksanaK3l: e.target.value }))
                          }
                          className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">
                          Menyetujui (Kadept FMSGA)
                        </label>
                        <input
                          type="text"
                          value={formData.menyetujuiKadept}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, menyetujuiKadept: e.target.value }))
                          }
                          className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                    </div>

                    {/* Optional Evidence Attachment */}
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Lampiran Bukti Tindak Lanjut / Scan Ceklist PDF (Opsional, maks. 5 MB)
                      </label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                        onChange={(e) => handleAttachmentUpload(e.target.files?.[0])}
                        className="hidden"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            isDark
                              ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                              : 'border-[#CBDCEB] bg-white text-[#0054A6] hover:bg-[#EFF6FC]'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{attachment ? 'Ganti Lampiran' : 'Unggah Dokumen / Foto'}</span>
                        </button>
                        {attachment && (
                          <span className="text-xs font-medium text-[#00A651] dark:text-emerald-400 inline-flex items-center gap-1.5">
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>{attachment.fileName}</span>
                            <button
                              type="button"
                              onClick={() => setAttachment(undefined)}
                              className="text-slate-400 hover:text-rose-500 cursor-pointer"
                              aria-label="Hapus lampiran"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Footer */}
              <div
                className={`px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                  isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
                }`}
              >
                <span className={`text-[11px] ${subtleText}`}>
                  Kepatuhan:{' '}
                  <strong className="font-mono text-[#00A651] dark:text-emerald-400">
                    {formCompliance.pct}% ({formCompliance.totalSMarks}/{formCompliance.totalApplicableMarks})
                  </strong>{' '}
                  · {formCompliance.itemsWithTs} item Tidak Sesuai (TS)
                  {formCompliance.totalNaMarks > 0 ? ` · ${formCompliance.totalNaMarks} N/A` : ''}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {submitting
                      ? 'Menyimpan...'
                      : editingRecordId
                        ? 'Simpan Perubahan'
                        : 'Simpan Ceklist Audit Tenant'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* DETAIL / OFFICIAL AUDIT FORM VIEWER MODAL                             */}
      {/* ===================================================================== */}
      {inspectRecord && inspectAuditData && inspectCompliance && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Audit Tenant ${inspectRecord.code}`}
        >
          <div
            className={`rounded-2xl border w-full max-w-[96vw] xl:max-w-[1440px] shadow-2xl my-auto overflow-hidden flex flex-col max-h-[94vh] ${cardSurface}`}
          >
            {/* Header */}
            <div
              className={`px-5 py-3.5 border-b flex items-center justify-between gap-3 shrink-0 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  {inspectRecord.code} · Periode {inspectAuditData.periodeAudit} ·{' '}
                  {inspectAuditData.lokasiTenant}
                </p>
                <h3 className="font-display font-bold text-base sm:text-lg mt-0.5">
                  Ceklist Audit Keselamatan &amp; Kepatuhan — {inspectAuditData.namaTenant}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(inspectRecord)}
                  className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Hasil</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenPrintReport(buildTenantAuditDetailReport(inspectRecord, user.name))
                  }
                  className="h-8 px-3 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Export Ceklist Tenant</span>
                </button>
                {onDeleteRecord && (
                  <button
                    type="button"
                    onClick={() => setDeleteRecordTarget(inspectRecord)}
                    className="h-8 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Hasil</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  aria-label="Tutup detail"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Detail Tab Switcher */}
            <div
              className={`px-5 py-2.5 border-b flex flex-wrap items-center gap-2 shrink-0 ${
                isDark ? 'border-slate-800 bg-[#0E1B2E]' : 'border-[#E6EFF8] bg-white'
              }`}
            >
              {[
                { id: 'checklist' as const, label: '1. Tabel Ceklist Audit (93 Item · W1–W4)', Icon: ListChecks },
                { id: 'signoff' as const, label: '2. Paraf Supervisi, Catatan & Pengesahan', Icon: ClipboardSignature },
              ].map(({ id, label, Icon }) => {
                const active = detailTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDetailTab(id)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#0054A6] text-white border-[#0054A6]'
                        : isDark
                          ? 'bg-slate-900 text-slate-300 border-slate-700 hover:border-sky-500/50'
                          : 'bg-[#F8FBFE] text-slate-700 border-[#DCE7F3] hover:border-[#0054A6]/50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {detailTab === 'checklist' && (
                <div className="space-y-4">
                  {/* Tenant Identity & Week Summary */}
                  <div
                    className={`rounded-xl border p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 ${
                      isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                    }`}
                  >
                    <div>
                      <p className={subtleText}>Nama Tenant</p>
                      <p className="font-semibold mt-0.5">{inspectAuditData.namaTenant}</p>
                    </div>
                    <div>
                      <p className={subtleText}>Periode Audit</p>
                      <p className="font-semibold mt-0.5">{inspectAuditData.periodeAudit}</p>
                    </div>
                    <div>
                      <p className={subtleText}>Nama PIC Tenant</p>
                      <p className="font-semibold mt-0.5">{inspectAuditData.namaPicTenant || '-'}</p>
                    </div>
                    <div>
                      <p className={subtleText}>Lokasi Tenant</p>
                      <p className="font-semibold mt-0.5">{inspectAuditData.lokasiTenant}</p>
                    </div>
                  </div>

                  {/* Weekly Score Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {TENANT_AUDIT_WEEKS.map((wk) => {
                      const ws = inspectCompliance.weekStats[wk.key];
                      const dt = inspectAuditData.weekDates[wk.key];
                      return (
                        <div
                          key={wk.key}
                          className={`rounded-lg border p-3 ${
                            isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#DCE7F3] bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#0054A6] dark:text-sky-300">
                              {wk.label}
                            </span>
                            <span className={`font-mono text-[10px] ${subtleText}`}>
                              {dt ? formatDateId(dt) : 'Belum supervisi'}
                            </span>
                          </div>
                          <p className="font-mono text-base font-bold mt-1 tabular-nums">
                            {ws.filled === 0 ? (
                              <span className={subtleText}>-</span>
                            ) : (
                              <span
                                className={
                                  ws.tsCount === 0
                                    ? 'text-[#00A651] dark:text-emerald-400'
                                    : 'text-amber-600 dark:text-amber-300'
                                }
                              >
                                {ws.sCount}/{ws.sCount + ws.tsCount} ({ws.pct}%)
                              </span>
                            )}
                          </p>
                          <p className={`text-[10px] ${subtleText}`}>
                            {ws.filled === 0
                              ? 'Menunggu jadwal'
                              : `${ws.tsCount} TS${ws.naCount > 0 ? ` · ${ws.naCount} N/A` : ''}`}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Filter Chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'ALL' as const, label: 'Semua (93)' },
                      {
                        id: 'TS_ONLY' as const,
                        label: `Temuan TS Saja (${inspectCompliance.itemsWithTs})`,
                      },
                      { id: 'ADDED_ONLY' as const, label: 'Item Tambahan Revisi (9)' },
                      ...TENANT_AUDIT_SECTIONS.map((s) => ({ id: s.id, label: s.shortTitle })),
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDetailSectionFilter(tab.id)}
                        className={`h-7 px-2.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                          detailSectionFilter === tab.id
                            ? 'bg-[#0054A6] text-white border-[#0054A6]'
                            : isDark
                              ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                              : 'border-[#CBDCEB] text-slate-700 hover:bg-[#EFF6FC]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Sections Table */}
                  {TENANT_AUDIT_SECTIONS.filter(
                    (s) =>
                      detailSectionFilter === 'ALL' ||
                      detailSectionFilter === 'TS_ONLY' ||
                      detailSectionFilter === 'ADDED_ONLY' ||
                      detailSectionFilter === s.id
                  ).map((sec) => {
                    const entryMap = new Map(inspectAuditData.items.map((e) => [e.id, e]));
                    const secItems = TENANT_AUDIT_TEMPLATE_ITEMS.filter((t) => {
                      if (t.section !== sec.id) return false;
                      if (detailSectionFilter === 'ADDED_ONLY') return Boolean(t.isAddedItem);
                      if (detailSectionFilter === 'TS_ONLY') {
                        const e = entryMap.get(t.id);
                        return Boolean(
                          e && (e.w1 === 'TS' || e.w2 === 'TS' || e.w3 === 'TS' || e.w4 === 'TS')
                        );
                      }
                      return true;
                    });
                    if (secItems.length === 0) return null;

                    const detailScrollKey = `detail-${sec.id}`;
                    return (
                      <div
                        key={sec.id}
                        className={`rounded-xl border overflow-hidden ${
                          isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
                        }`}
                      >
                        <div className="px-4 py-2 bg-[#008742] text-white flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-xs">{sec.title}</span>
                          <div className="inline-flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => slideSectionTable(detailScrollKey, -400)}
                              aria-label={`Geser tabel detail ${sec.shortTitle} ke kiri`}
                              className="h-8 px-2.5 rounded bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                              <span>Geser Kiri</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => slideSectionTable(detailScrollKey, 400)}
                              aria-label={`Geser tabel detail ${sec.shortTitle} ke kanan`}
                              className="h-8 px-2.5 rounded bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <span>Geser Kanan</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div
                          ref={(el) => {
                            sectionScrollRefs.current[detailScrollKey] = el;
                          }}
                          className="overflow-x-auto pb-1 overscroll-x-contain"
                        >
                          <table className="w-full text-left border-separate border-spacing-0 table-fixed min-w-[1252px] text-xs [&_td]:border-b [&_td]:border-slate-200/70 dark:[&_td]:border-slate-800">
                            <colgroup>
                              <col style={{ width: 56 }} />
                              <col style={{ width: 150 }} />
                              <col style={{ width: 240 }} />
                              {TENANT_AUDIT_WEEKS.map((wk) => (
                                <col key={wk.key} style={{ width: 64 }} />
                              ))}
                              <col style={{ width: 190 }} />
                              <col style={{ width: 150 }} />
                              <col style={{ width: 210 }} />
                            </colgroup>
                            <thead>
                              <tr
                                className={`border-b text-[10px] font-semibold uppercase ${
                                  isDark
                                    ? 'bg-[#0B1728] border-slate-800 text-slate-300'
                                    : 'bg-[#003B73] border-[#003B73] text-white'
                                }`}
                              >
                                <th
                                  className={`py-2 px-1 text-center sticky left-0 z-30 whitespace-nowrap leading-tight align-middle ${
                                    isDark ? 'bg-[#0B1728]' : 'bg-[#003B73]'
                                  }`}
                                >
                                  No
                                </th>
                                <th
                                  className={`py-2 px-2.5 sticky left-[56px] z-30 whitespace-normal break-words leading-tight align-middle border-r border-white/25 dark:border-slate-700 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.35)] ${
                                    isDark ? 'bg-[#0B1728]' : 'bg-[#003B73]'
                                  }`}
                                >
                                  Item
                                </th>
                                <th className="py-2 px-2.5 whitespace-normal break-words leading-tight align-middle">Definisi / Kriteria Sesuai (S)</th>
                                {TENANT_AUDIT_WEEKS.map((wk) => (
                                  <th key={wk.key} className="py-2 px-2 text-center whitespace-normal break-words leading-tight align-middle">
                                    <div>{wk.shortLabel}</div>
                                    <div className="text-[9px] font-mono font-normal opacity-80">
                                      {formatDateShortSlash(inspectAuditData.weekDates[wk.key])}
                                    </div>
                                  </th>
                                ))}
                                <th className="py-2 px-2.5 whitespace-normal break-words leading-tight align-middle">Temuan</th>
                                <th className="py-2 px-2.5 text-center whitespace-normal break-words leading-tight align-middle">Dokumentasi Temuan</th>
                                <th className="py-2 px-2.5 whitespace-normal break-words leading-tight align-middle">Rencana Tindak Lanjut &amp; Batas Waktu</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {secItems.map((tpl) => {
                                const entry = entryMap.get(tpl.id);
                                const hasTs = Boolean(
                                  entry &&
                                    (entry.w1 === 'TS' ||
                                      entry.w2 === 'TS' ||
                                      entry.w3 === 'TS' ||
                                      entry.w4 === 'TS')
                                );
                                const detailRowBg = hasTs
                                  ? isDark
                                    ? 'bg-[#251524]'
                                    : 'bg-[#FFF5F5]'
                                  : tpl.isAddedItem
                                    ? isDark
                                      ? 'bg-[#262014]'
                                      : 'bg-[#FFFBEB]'
                                    : isDark
                                      ? 'bg-[#0F1E34]'
                                      : 'bg-white';
                                return (
                                  <tr key={tpl.id} className={detailRowBg}>
                                    <td
                                      className={`py-2 px-1 text-center font-mono text-slate-500 sticky left-0 z-20 align-top whitespace-nowrap ${detailRowBg}`}
                                    >
                                      {tpl.no}
                                    </td>
                                    <td
                                      className={`py-2 px-2.5 text-[12px] font-semibold leading-snug break-words sticky left-[56px] z-20 align-top border-r border-[#DCE7F3] dark:border-slate-700 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.18)] ${detailRowBg}`}
                                    >
                                      {tpl.item}
                                    </td>
                                    <td className={`py-2 px-2.5 text-[12px] leading-relaxed break-words whitespace-normal align-top ${subtleText}`}>
                                      {tpl.criterion}
                                    </td>
                                    {TENANT_AUDIT_WEEKS.map((wk) => {
                                      const val = entry ? entry[wk.key] : '';
                                      return (
                                        <td
                                          key={wk.key}
                                          className="py-2 px-2 text-center font-mono font-bold whitespace-nowrap"
                                        >
                                          {val === 'S' ? (
                                            <span className="text-[#00A651] dark:text-emerald-400 inline-flex items-center gap-0.5">
                                              <Check className="w-3.5 h-3.5" />
                                              S
                                            </span>
                                          ) : val === 'TS' ? (
                                            <span className="text-amber-600 dark:text-amber-300">TS</span>
                                          ) : val === 'NA' ? (
                                            <span className="text-slate-500 dark:text-slate-400">N/A</span>
                                          ) : (
                                            <span className="text-slate-400">-</span>
                                          )}
                                        </td>
                                      );
                                    })}
                                    <td className="py-2 px-2.5 text-[11px]">
                                      {entry?.temuan || '-'}
                                    </td>
                                    <td className="py-2 px-2.5 text-center">
                                      {entry?.dokumentasiTemuan ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPreviewPhoto({
                                              src: entry.dokumentasiTemuan!,
                                              title: `${tpl.no}. ${tpl.item}`,
                                              fileName: entry.dokumentasiTemuanName,
                                            })
                                          }
                                          className="inline-flex flex-col items-center gap-1 group cursor-pointer"
                                          title="Klik untuk memperbesar foto dokumentasi temuan"
                                        >
                                          <div className="relative w-16 h-11 rounded overflow-hidden border border-[#CBDCEB] dark:border-slate-700">
                                            <img
                                              src={entry.dokumentasiTemuan}
                                              alt={`Dokumentasi ${tpl.item}`}
                                              className="w-full h-full object-cover"
                                            />
                                            <span className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                              <ZoomIn className="w-4 h-4" />
                                            </span>
                                          </div>
                                          {entry.dokumentasiTemuanName && (
                                            <span className="text-[10px] text-[#0054A6] dark:text-sky-300 max-w-[110px] truncate">
                                              {entry.dokumentasiTemuanName}
                                            </span>
                                          )}
                                        </button>
                                      ) : (
                                        <span className={subtleText}>-</span>
                                      )}
                                    </td>
                                    <td className="py-2 px-2.5 text-[11px]">
                                      {entry?.rencanaTindakLanjut || '-'}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {detailTab === 'signoff' && (
                <div className="space-y-5">
                  {inspectRecord.attachment && (
                    <div
                      className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                        isDark ? 'border-slate-800 bg-slate-900/60' : 'border-[#DCE7F3] bg-[#F8FBFE]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Paperclip className="w-4 h-4 text-[#0054A6] shrink-0" />
                        <div>
                          <p className="font-semibold truncate">{inspectRecord.attachment.fileName}</p>
                          <p className={`text-[11px] ${subtleText}`}>
                            Lampiran dokumen Ceklist Audit Tenant Revisi / bukti tindak lanjut
                          </p>
                        </div>
                      </div>
                      <a
                        href={inspectRecord.attachment.dataUrl}
                        download={inspectRecord.attachment.fileName}
                        className="min-h-[34px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh Dokumen</span>
                      </a>
                    </div>
                  )}

                  {/* Paraf Supervisi Table */}
                  <div className="overflow-x-auto rounded-xl border border-[#DCE7F3] dark:border-slate-800">
                    <table className="w-full text-left border-separate border-spacing-0 table-fixed min-w-[540px] text-xs [&_td]:border-b [&_td]:border-slate-200/70 dark:[&_td]:border-slate-800">
                      <colgroup>
                        <col style={{ width: 200 }} />
                        {TENANT_AUDIT_WEEKS.map((wk) => (
                          <col key={wk.key} />
                        ))}
                      </colgroup>
                      <thead>
                        <tr
                          className={`border-b text-[10px] font-semibold uppercase ${
                            isDark
                              ? 'bg-slate-900/70 border-slate-800 text-slate-400'
                              : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'
                          }`}
                        >
                          <th className={`py-2.5 px-3 sticky left-0 z-30 whitespace-normal break-words leading-tight ${isDark ? 'bg-slate-900' : 'bg-[#F4F9FD]'}`}>Paraf Supervisi</th>
                          {TENANT_AUDIT_WEEKS.map((wk) => (
                            <th key={wk.key} className="py-2.5 px-3 text-center">
                              {wk.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {(
                          [
                            { field: 'parafPjTenant' as const, label: 'Paraf Penanggung Jawab Tenant' },
                            { field: 'parafFms' as const, label: 'Paraf Supervisi — FMS' },
                            { field: 'parafGa' as const, label: 'Paraf Supervisi — GA' },
                            { field: 'parafK3l' as const, label: 'Paraf Supervisi — HSE' },
                          ] as const
                        ).map((row) => (
                          <tr key={row.field}>
                            <td className={`py-2.5 px-3 font-semibold break-words sticky left-0 z-20 border-r border-[#DCE7F3] dark:border-slate-700 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)] ${isDark ? 'bg-[#0F1E34]' : 'bg-white'}`}>{row.label}</td>
                            {TENANT_AUDIT_WEEKS.map((wk) => (
                              <td key={wk.key} className="py-2.5 px-3 text-center">
                                {inspectAuditData[row.field][wk.key] || '-'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Catatan Tambahan */}
                  <div className="rounded-xl border border-[#DCE7F3] dark:border-slate-800 overflow-hidden">
                    <div className="px-4 py-2 bg-[#008742] text-white font-bold text-xs">
                      CATATAN TAMBAHAN / TEMUAN LAINNYA
                    </div>
                    <p className="p-4 leading-relaxed whitespace-pre-line">
                      {inspectAuditData.catatanTambahan || 'Tidak ada catatan tambahan.'}
                    </p>
                  </div>

                  {/* Pengesahan: penandatangan dokumen hasil inspeksi
                      tenant adalah Unit Head HSE dan Kadept FMSGA.
                      Pelaksana supervisi FMS/GA/HSE adalah paraf isian
                      formulir (lihat tabel Paraf Supervisi di atas). */}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <p className={`text-[11px] ${subtleText}`}>
                      Pelaksana Supervisi — FMS: <strong>{inspectAuditData.pelaksanaFms || '-'}</strong> · GA:{' '}
                      <strong>{inspectAuditData.pelaksanaGa || '-'}</strong> · HSE:{' '}
                      <strong>{inspectAuditData.pelaksanaK3l || '-'}</strong>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <p className={`font-semibold ${subtleText}`}>Unit Head HSE,</p>
                        <p className="pt-4 font-bold">Dedi Handoko</p>
                        <p className={subtleText}>Health Safety Environment</p>
                      </div>
                      <div className="sm:text-right space-y-1">
                        <p className={`font-semibold ${subtleText}`}>Kadept FMSGA,</p>
                        <p className="pt-4 font-bold">{inspectAuditData.menyetujuiKadept || 'Suwari'}</p>
                        <p className={subtleText}>FMSGA</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Verification Bar */}
              {canVerify && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Catatan verifikasi tindak lanjut tenant..."
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => handleVerify('Perlu Tindak Lanjut')}
                      className="min-h-[36px] px-3.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      Tandai Perlu Tindak Lanjut
                    </button>
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => handleVerify('Sesuai')}
                      className="min-h-[36px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Verifikasi Sesuai / Selesai</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Shared hidden file input for per-row Dokumentasi Temuan photo upload */}
      <input
        ref={findingPhotoInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleFindingPhotoSelected(e.target.files?.[0])}
        className="hidden"
      />

      {/* Full-size Photo Lightbox Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau Dokumentasi Temuan ${previewPhoto.title}`}
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className={`rounded-2xl border max-w-3xl w-full overflow-hidden shadow-2xl ${cardSurface}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`px-4 py-3 border-b flex items-center justify-between gap-3 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-400">
                  Dokumentasi Temuan Audit Tenant
                </p>
                <h4 className="font-display font-bold text-sm truncate">{previewPhoto.title}</h4>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewPhoto.src}
                  download={previewPhoto.fileName || 'dokumentasi-temuan-tenant.jpg'}
                  className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(null)}
                  aria-label="Tutup pratinjau foto"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-slate-950/90 flex items-center justify-center max-h-[75vh]">
              <img
                src={previewPhoto.src}
                alt={previewPhoto.title}
                className="max-h-[68vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={confirmDeleteTenantId !== null}
        itemName={deleteTenantName ? `Tenant ${deleteTenantName}` : 'Tenant'}
        itemDetail="Profil tenant hilang dari daftar; hasil inspeksi tersimpan tidak ikut terhapus"
        deleting={deletingTenant}
        onCancel={() => setConfirmDeleteTenantId(null)}
        onConfirm={handleDeleteTenantProfile}
      />

      <ConfirmDeleteModal
        open={deleteRecordTarget !== null}
        itemName={
          deleteRecordTarget
            ? `Hasil inspeksi tenant ${resolveTenantAuditData(deleteRecordTarget).namaTenant || deleteRecordTarget.title}`
            : ''
        }
        itemDetail={
          deleteRecordTarget
            ? `${deleteRecordTarget.code} · ${resolveTenantAuditData(deleteRecordTarget).periodeAudit || formatDateId(deleteRecordTarget.date)}`
            : undefined
        }
        deleting={deletingRecord}
        onCancel={() => setDeleteRecordTarget(null)}
        onConfirm={handleDeleteResultRecord}
      />

      <ConfirmDeleteModal
        open={draftDiscardOpen}
        itemName="Draf audit tenant yang belum selesai"
        itemDetail={
          savedDraft?.data.formData.namaTenant.trim()
            ? `Tenant: ${savedDraft.data.formData.namaTenant.trim()}`
            : undefined
        }
        onCancel={() => setDraftDiscardOpen(false)}
        onConfirm={discardDraft}
      />

      {/* ADD / EDIT TENANT MODAL */}
      {tenantModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingTenant ? 'Edit Data Tenant' : 'Tambah Tenant Baru'}
        >
          <div className={`rounded-2xl border w-full max-w-lg shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
            <div
              className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Daftar Tenant · Mayapada Hospital Kuningan
                </p>
                <h3 className="font-display font-bold text-base sm:text-lg">
                  {editingTenant ? `Edit Tenant: ${editingTenant.name}` : 'Tambah Tenant Baru'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTenantModalOpen(false)}
                aria-label="Tutup modal tenant"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTenant} className="p-5 space-y-4">
              {tenantFormError && (
                <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{tenantFormError}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold mb-1">Nama Tenant *</label>
                <input
                  type="text"
                  required
                  value={tenantForm.name}
                  onChange={(e) => setTenantForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Contoh: Starbucks / Indomaret / Kantin Karyawan"
                  className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Kategori Usaha</label>
                  <select
                    value={tenantForm.category}
                    onChange={(e) =>
                      setTenantForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  >
                    {TENANT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Status Operasional</label>
                  <select
                    value={tenantForm.status}
                    onChange={(e) =>
                      setTenantForm((prev) => ({
                        ...prev,
                        status: e.target.value as 'Aktif' | 'Nonaktif',
                      }))
                    }
                    className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1">Lokasi Tenant *</label>
                <input
                  type="text"
                  list="tenant-dir-locations"
                  required
                  value={tenantForm.location}
                  onChange={(e) =>
                    setTenantForm((prev) => ({ ...prev, location: e.target.value }))
                  }
                  placeholder="Contoh: Area Tenant Lobi Lantai 1"
                  className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                />
                <datalist id="tenant-dir-locations">
                  <option value="Area Tenant Lobi Lantai 1" />
                  <option value="Area Tenant Lantai Ground" />
                  <option value="Area Dapur & Gizi Lower Ground" />
                  {SAFETY_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1">Nama PIC Tenant</label>
                <input
                  type="text"
                  value={tenantForm.picName}
                  onChange={(e) =>
                    setTenantForm((prev) => ({ ...prev, picName: e.target.value }))
                  }
                  placeholder="Nama penanggung jawab tenant"
                  className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setTenantModalOpen(false)}
                  className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingTenant}
                  className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingTenant
                    ? 'Menyimpan...'
                    : editingTenant
                      ? 'Simpan Perubahan'
                      : 'Tambahkan Tenant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
});
