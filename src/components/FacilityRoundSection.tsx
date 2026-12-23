import {
  Fragment,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Eye,
  FileDown,
  FileText,
  ListChecks,
  Loader2,
  MapPin,
  Pencil,
  PenTool,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { SignatureModalShell } from './SignatureModalShell';
import {
  FACILITY_TOUR_SECTIONS,
  FACILITY_TOUR_TEMPLATE_ITEMS,
  FACILITY_TOUR_TEMPLATE_MAP,
  buildChecklistItemsFromFacilityTour,
  computeFacilityTourCompliance,
  createDefaultFacilityTourData,
  isFacilityTourAnswerCompliant,
  resolveFacilityTourData,
} from '../data/facilityTourConfig';
import {
  RONDE_FINDING_STATUS_OPTIONS,
  RONDE_FLOOR_OPTIONS,
  buildAutoNotulenRows,
  buildAutoNotulenText,
  buildMfkTopicRow,
  checklistItemLabel,
  deriveFindingsFromLegacy,
  matchFindingToChecklistItem,
  notulenUsesMfkTopics,
  suggestTindakLanjut,
  syncFacilityTourFromFindings,
} from '../data/facilityRoundAuto';
import { MFK_MINUTES_DEFAULT_TOPICS } from '../data/facilityTourConfig';
import { RONDE_FASILITAS_SUBCATEGORY, isRondeFasilitasRecord } from '../data/workSafetyConfig';
import type {
  FacilityTourAttendee,
  FacilityTourFinding,
  FacilityTourFormData,
  FacilityTourPhoto,
  HseRecord,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  buildFacilityTourDetailReport,
  buildFacilityTourRekapReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { FlowStageCards } from './FlowStageCards';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface FacilityRoundSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface FacilityRoundSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type Step = 1 | 2 | 3;
type DetailTab = 'temuan' | 'ceklis' | 'notulen' | 'dokumentasi';

const MAX_PHOTOS = 50;
const MAX_FINDINGS = 50;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

// ===== Draf otomatis ronde berjalan (localStorage) =====
// Ronde berlangsung 2–3 jam; draf disimpan setiap perubahan agar dapat
// dilanjutkan persis seperti terakhir bila tab tertutup atau HP terkunci.
const RONDE_DRAFT_KEY = 'mhkn_hse_ronde_fasilitas_draft_v1';
// Draf edit ronde tersimpan memakai kunci terpisah per record agar tidak
// tertukar dengan draf ronde baru dan dapat dilanjutkan bila tab tertutup
// di tengah edit.
const RONDE_EDIT_DRAFT_PREFIX = 'mhkn_hse_ronde_fasilitas_edit_draft_v1:';

function rondeEditDraftKey(recordId: string): string {
  return `${RONDE_EDIT_DRAFT_PREFIX}${recordId}`;
}

interface RondeDraft {
  savedAt: string;
  step: Step;
  formData: FacilityTourFormData;
  photos: FacilityTourPhoto[];
  customFloor: string;
  useCustomFloor: boolean;
  /** Terisi bila draf ini adalah draf edit ronde tersimpan. */
  editingRecordId?: string;
  editingRecordCode?: string;
  /** True bila draf terpaksa disimpan tanpa foto (penyimpanan penuh). */
  photosDropped?: boolean;
}

function readRondeDraftFrom(key: string): RondeDraft | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RondeDraft;
    if (!parsed || typeof parsed !== 'object' || !parsed.formData?.gambaranUmum) return null;
    return parsed;
  } catch {
    return null;
  }
}

function readRondeDraft(): RondeDraft | null {
  return readRondeDraftFrom(RONDE_DRAFT_KEY);
}

function writeRondeDraftTo(
  key: string,
  draft: RondeDraft
): { ok: true; savedAt: string; photosDropped: boolean } | { ok: false } {
  try {
    window.localStorage.setItem(key, JSON.stringify(draft));
    return { ok: true, savedAt: draft.savedAt, photosDropped: false };
  } catch {
    // Penyimpanan penuh (foto besar): simpan draf tanpa foto agar teks
    // temuan, lantai, dan peserta tetap aman.
    try {
      const slim: RondeDraft = {
        ...draft,
        photos: [],
        formData: { ...draft.formData, documentationPhotos: [] },
        photosDropped: true,
      };
      window.localStorage.setItem(key, JSON.stringify(slim));
      return { ok: true, savedAt: draft.savedAt, photosDropped: true };
    } catch {
      return { ok: false };
    }
  }
}

function writeRondeDraft(
  draft: RondeDraft
): { ok: true; savedAt: string; photosDropped: boolean } | { ok: false } {
  return writeRondeDraftTo(RONDE_DRAFT_KEY, draft);
}

function clearRondeDraftKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Abaikan: draf lama akan tertimpa simpan berikutnya.
  }
}

function clearRondeDraft(): void {
  clearRondeDraftKey(RONDE_DRAFT_KEY);
}

/** Seluruh draf edit ronde tersimpan yang masih ada di browser ini. */
function listRondeEditDrafts(): RondeDraft[] {
  try {
    const drafts: RondeDraft[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(RONDE_EDIT_DRAFT_PREFIX)) continue;
      const draft = readRondeDraftFrom(key);
      if (draft?.editingRecordId) drafts.push(draft);
    }
    return drafts.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch {
    return [];
  }
}

function formatDraftTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '-';
  const date = parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
  const time = parsed
    .toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' })
    .replace(':', '.');
  return `${date} pukul ${time} WIB`;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatDateId(isoDate?: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

async function compressPhotoToDataUrl(file: File, maxDim = 1024, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Gagal membaca file "${file.name}".`));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error(`File "${file.name}" kosong.`));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(rawUrl);
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(rawUrl);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Pad tanda tangan digital Pembuat Ceklis: gambar dengan jari/mouse,
 * hasil tersimpan sebagai data URL PNG bersama ronde.
 */
function PembuatCeklisSignatureCanvas({
  value,
  onChange,
  isDark,
}: {
  value?: string;
  onChange: (dataUrl: string) => void;
  isDark: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = Math.max(Math.round(rect.width * ratio), 300);
    canvas.height = Math.max(Math.round(120 * ratio), 120);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111827';
    if (value) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, rect.width, 120);
      img.src = value;
    }
    // Hanya siapkan kanvas sekali saat tampil; nilai awal digambar di atas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setupCanvas();
  }, [setupCanvas]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const commit = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onChange(canvas.toDataURL('image/png'));
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    onChange('');
  };

  return (
    <div>
      <canvas
        ref={canvasRef}
        className={`w-full h-[120px] rounded-lg border touch-none cursor-crosshair ${
          isDark ? 'bg-white border-slate-700' : 'bg-white border-slate-300'
        }`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawingRef.current = true;
          lastRef.current = pos(e);
        }}
        onPointerMove={(e) => {
          if (!drawingRef.current) return;
          const ctx = canvasRef.current?.getContext('2d');
          if (!ctx || !lastRef.current) return;
          const p = pos(e);
          ctx.beginPath();
          ctx.moveTo(lastRef.current.x, lastRef.current.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          lastRef.current = p;
        }}
        onPointerUp={() => {
          drawingRef.current = false;
          lastRef.current = null;
          commit();
        }}
        onPointerCancel={() => {
          drawingRef.current = false;
          lastRef.current = null;
        }}
        aria-label="Pad tanda tangan digital Pembuat Ceklis"
      />
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <button
          type="button"
          onClick={clear}
          className="min-h-[32px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
        >
          Hapus Tanda Tangan
        </button>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {value ? 'Tanda tangan tersimpan — tampil pada dokumen export.' : 'Gambar tanda tangan di kotak putih di atas.'}
        </span>
      </div>
    </div>
  );
}


/**
 * Bidang tanda tangan Pembuat Ceklis: tombol "Tanda Tangani" membuka
 * pop-up pad di tengah layar; hasil coretan tampil sebagai pratinjau.
 */
function PembuatCeklisSignaturePad({
  value,
  onChange,
  isDark,
}: {
  value?: string;
  onChange: (dataUrl: string) => void;
  isDark: boolean;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState('');

  const openModal = () => {
    setDraft(value ?? '');
    setModalOpen(true);
  };

  const handleDone = () => {
    onChange(draft);
    setModalOpen(false);
  };

  return (
    <div>
      <div
        className={`rounded-lg border px-3 py-2.5 flex flex-col items-center justify-center gap-2 min-h-[84px] ${
          isDark ? 'bg-white border-slate-700' : 'bg-white border-slate-300'
        }`}
      >
        {value ? (
          <img
            src={value}
            alt="Tanda tangan Pembuat Ceklis tersimpan"
            className="max-h-14 w-auto max-w-full object-contain"
          />
        ) : (
          <span className="text-[11px] text-slate-400">Belum ditandatangani</span>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={openModal}
            className="min-h-[36px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>{value ? 'Ubah Tanda Tangan' : 'Tanda Tangani'}</span>
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-[11px] font-semibold text-slate-600 cursor-pointer"
            >
              Hapus Tanda Tangan
            </button>
          )}
        </div>
      </div>
      <span className="block mt-2 text-[11px] text-slate-500 dark:text-slate-400">
        {value
          ? 'Tanda tangan tersimpan — tampil pada dokumen export.'
          : 'Ketuk Tanda Tangani lalu gambar tanda tangan pada pop-up di tengah layar.'}
      </span>

      <SignatureModalShell
        open={modalOpen}
        ariaLabel="Tanda tangan digital Pembuat Ceklis"
        onClose={() => setModalOpen(false)}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <PenTool className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            Tanda Tangan Pembuat Ceklis
          </h3>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Tutup panel tanda tangan"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3.5">
          <PembuatCeklisSignatureCanvas value={draft} onChange={setDraft} isDark={isDark} />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleDone}
              className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Selesai</span>
            </button>
          </div>
        </div>
      </SignatureModalShell>
    </div>
  );
}

export const FacilityRoundSection = forwardRef<FacilityRoundSectionHandle, FacilityRoundSectionProps>(
  function FacilityRoundSection({ user, theme, records, onCreateRecord, onDeleteRecord, onUpdateRecord, onVerifyRecord, onOpenPrintReport }, ref) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const scopedRecords = useMemo(
      () =>
        records
          .filter(isRondeFasilitasRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const [searchQuery, setSearchQuery] = useState('');
    const [floorFilter, setFloorFilter] = useState('ALL');
    const [statusFilter, setStatusFilter] = useState<'ALL' | RecordStatus>('ALL');

    const floorOptions = useMemo(() => {
      const floors = new Set<string>();
      for (const rec of scopedRecords) {
        const data = resolveFacilityTourData(rec);
        floors.add(data.gambaranUmum.namaSatkerRuangan || rec.location);
      }
      return Array.from(floors).sort((a, b) => a.localeCompare(b));
    }, [scopedRecords]);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return scopedRecords.filter((rec) => {
        const data = resolveFacilityTourData(rec);
        if (floorFilter !== 'ALL' && (data.gambaranUmum.namaSatkerRuangan || rec.location) !== floorFilter) return false;
        if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
        if (!q) return true;
        const findings = deriveFindingsFromLegacy(data);
        const haystack = [
          rec.code,
          data.gambaranUmum.namaSatkerRuangan,
          data.gambaranUmum.pelaksanaInspeksi,
          rec.location,
          rec.pic,
          ...findings.map((f) => `${f.caption} ${f.location}`),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
    }, [scopedRecords, searchQuery, floorFilter, statusFilter]);

    // Saringan Tahun+Bulan riwayat ronde: dirangkai sesudah pencarian/lantai/
    // status dan hanya menyaring tampilan riwayat (KPI dan ekspor rekap tetap
    // memakai filteredRecords). Tanggal ronde = tanggal inspeksi pada data
    // ronde, lalu tanggal record, lalu createdAt.
    const ym = useYearMonthFilter(
      filteredRecords,
      (rec) =>
        resolveFacilityTourData(rec).gambaranUmum.tanggalInspeksi || rec.date || rec.createdAt
    );

    const groupedByFloor = useMemo(() => {
      const groups = new Map<string, HseRecord[]>();
      for (const rec of ym.filtered) {
        const data = resolveFacilityTourData(rec);
        const floor = data.gambaranUmum.namaSatkerRuangan || rec.location || 'Area Lainnya';
        const list = groups.get(floor) ?? [];
        list.push(rec);
        groups.set(floor, list);
      }
      return Array.from(groups.entries()).sort((a, b) => (b[1][0]?.date ?? '').localeCompare(a[1][0]?.date ?? ''));
    }, [ym.filtered]);

    const kpis = useMemo(() => {
      let totalFindings = 0;
      let pctSum = 0;
      for (const rec of scopedRecords) {
        const data = resolveFacilityTourData(rec);
        totalFindings += deriveFindingsFromLegacy(data).length;
        pctSum += computeFacilityTourCompliance(data.items).pct;
      }
      return {
        total: scopedRecords.length,
        totalFindings,
        avgPct: scopedRecords.length > 0 ? Math.round(pctSum / scopedRecords.length) : 100,
        floors: floorOptions.length,
      };
    }, [scopedRecords, floorOptions.length]);

    // ===== Draf otomatis ronde berjalan =====
    // Ronde berlangsung 2–3 jam dengan temuan bertahap: setiap perubahan
    // langsung disimpan ke localStorage agar draf dapat dilanjutkan
    // persis seperti terakhir bila tab tertutup / halaman dimuat ulang.
    const [savedDraft, setSavedDraft] = useState<RondeDraft | null>(() => readRondeDraft());
    const [savedEditDrafts, setSavedEditDrafts] = useState<RondeDraft[]>(() => listRondeEditDrafts());
    const [editDraftDeleteTarget, setEditDraftDeleteTarget] = useState<RondeDraft | null>(null);
    const [draftDeleteMode, setDraftDeleteMode] = useState<'discard' | 'create' | null>(null);
    // Mode edit ronde tersimpan: null = membuat ronde baru.
    const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
    const [editingRecordCode, setEditingRecordCode] = useState('');
    const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
    const [draftSaveWarning, setDraftSaveWarning] = useState('');
    const draftTouchedRef = useRef(false);
    const markDraftTouched = () => {
      draftTouchedRef.current = true;
    };

    // ===== Form ronde baru (3 langkah) =====
    const [formOpen, setFormOpen] = useState(false);
    const [step, setStep] = useState<Step>(1);
    const [formData, setFormData] = useState<FacilityTourFormData>(() =>
      createDefaultFacilityTourData('Lantai 1', new Date().toISOString().slice(0, 10), user.name)
    );
    const [photos, setPhotos] = useState<FacilityTourPhoto[]>([]);
    const [customFloor, setCustomFloor] = useState('');
    const [useCustomFloor, setUseCustomFloor] = useState(false);
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [exportingPdf, setExportingPdf] = useState(false);
    const [showAllChecklist, setShowAllChecklist] = useState(false);
    const [expandedFindingId, setExpandedFindingId] = useState<string | null>(null);
    const [attendanceOpen, setAttendanceOpen] = useState(false);
    const [detailExpandedFindingId, setDetailExpandedFindingId] = useState<string | null>(null);
    const [mfkTopicToAdd, setMfkTopicToAdd] = useState('');
    const [notulenMessage, setNotulenMessage] = useState('');
    const photoInputRef = useRef<HTMLInputElement | null>(null);

    const findings = formData.findings ?? [];

    // Perkiraan ukuran foto tersimpan di perangkat (data URL base64),
    // agar pengguna tahu pemakaian penyimpanan saat foto mendekati 50.
    const photosSizeMb = useMemo(() => {
      const bytes = photos.reduce((sum, p) => sum + Math.floor((p.dataUrl?.length ?? 0) * 0.75), 0);
      return bytes / (1024 * 1024);
    }, [photos]);

    const missingCaptionCount = useMemo(
      () => findings.filter((f) => !f.caption.trim()).length,
      [findings]
    );

    // Ringkasan temuan per butir ceklis terkait untuk penanda ringkas di HP.
    const findingItemSummary = useMemo(() => {
      const counts = new Map<string, number>();
      let general = 0;
      for (const f of findings) {
        if (f.checklistItemId) counts.set(f.checklistItemId, (counts.get(f.checklistItemId) ?? 0) + 1);
        else general += 1;
      }
      const items = Array.from(counts.entries())
        .map(([itemId, count]) => ({ itemId, label: checklistItemLabel(itemId), count }))
        .sort((a, b) => b.count - a.count);
      return { items, general };
    }, [findings]);

    const persistDraft = useCallback(() => {
      if (!draftTouchedRef.current) return;
      const draft: RondeDraft = {
        savedAt: new Date().toISOString(),
        step,
        formData,
        photos,
        customFloor,
        useCustomFloor,
        ...(editingRecordId ? { editingRecordId, editingRecordCode } : {}),
      };
      // Draf edit tersimpan terpisah per ronde agar tidak tertukar
      // dengan draf ronde baru.
      const result = editingRecordId
        ? writeRondeDraftTo(rondeEditDraftKey(editingRecordId), draft)
        : writeRondeDraft(draft);
      if (result.ok) {
        setDraftSavedAt(result.savedAt);
        if (editingRecordId) {
          setSavedEditDrafts(listRondeEditDrafts());
        } else {
          setSavedDraft({ ...draft, savedAt: result.savedAt, photosDropped: result.photosDropped });
        }
        setDraftSaveWarning(
          result.photosDropped
            ? 'Penyimpanan browser hampir penuh: draf tersimpan tanpa foto. Unduh/simpan ronde ini segera agar foto tidak hilang.'
            : ''
        );
      } else {
        setDraftSaveWarning(
          'Draf tidak dapat disimpan otomatis (penyimpanan browser penuh). Jangan tutup halaman ini sebelum ronde disimpan.'
        );
      }
    }, [formData, photos, step, customFloor, useCustomFloor, editingRecordId, editingRecordCode]);

    const persistDraftRef = useRef(persistDraft);
    persistDraftRef.current = persistDraft;

    // Simpan draf setiap perubahan (jeda singkat agar tidak menulis per ketikan).
    useEffect(() => {
      if (!formOpen) return;
      const timer = window.setTimeout(() => persistDraftRef.current(), 500);
      return () => window.clearTimeout(timer);
    }, [formOpen, formData, photos, step, customFloor, useCustomFloor]);

    // Simpan segera saat tab disembunyikan (HP terkunci) atau halaman ditutup.
    useEffect(() => {
      const flush = () => persistDraftRef.current();
      const onVisibility = () => {
        if (document.visibilityState === 'hidden') flush();
      };
      window.addEventListener('beforeunload', flush);
      document.addEventListener('visibilitychange', onVisibility);
      return () => {
        window.removeEventListener('beforeunload', flush);
        document.removeEventListener('visibilitychange', onVisibility);
      };
    }, []);

    const loadDraftIntoForm = (draft: RondeDraft) => {
      setFormData(draft.formData);
      setPhotos(draft.photos?.length ? draft.photos : draft.formData.documentationPhotos ?? []);
      // Draf lama bisa berlantai di luar daftar pilihan sekarang
      // (mis. Lantai Basement): tampilkan sebagai isian tulis sendiri
      // agar nilainya tetap terbaca dan tidak hilang.
      const draftFloor = draft.formData.gambaranUmum.namaSatkerRuangan || '';
      const floorOutsideOptions = Boolean(draftFloor) && !RONDE_FLOOR_OPTIONS.includes(draftFloor);
      setCustomFloor(draft.customFloor || (floorOutsideOptions ? draftFloor : ''));
      setUseCustomFloor(Boolean(draft.useCustomFloor) || floorOutsideOptions);
      setStep(draft.step);
      setDraftSavedAt(draft.savedAt);
      setDraftSaveWarning(
        draft.photosDropped
          ? 'Draf ini tersimpan tanpa foto karena penyimpanan browser penuh saat itu. Foto temuan perlu ditambahkan kembali.'
          : ''
      );
      draftTouchedRef.current = true;
      setFormError('');
      setShowAllChecklist(false);
      setFormOpen(true);
    };

    const resumeDraft = () => {
      const draft = savedDraft ?? readRondeDraft();
      if (!draft) return;
      setEditingRecordId(null);
      setEditingRecordCode('');
      loadDraftIntoForm(draft);
    };

    // Buka kembali formulir 3 langkah terisi data ronde tersimpan.
    // Bila ada draf edit ronde ini, draf itulah yang dilanjutkan.
    const openEdit = (rec: HseRecord) => {
      const editDraft = readRondeDraftFrom(rondeEditDraftKey(rec.id));
      setEditingRecordId(rec.id);
      setEditingRecordCode(rec.code);
      setInspectRecord(null);
      if (editDraft) {
        loadDraftIntoForm(editDraft);
        return;
      }
      const data = resolveFacilityTourData(rec);
      const loadedFindings = deriveFindingsFromLegacy(data);
      setFormData({ ...data, findings: loadedFindings });
      setPhotos(data.documentationPhotos ?? []);
      const floor = data.gambaranUmum.namaSatkerRuangan || '';
      const floorOutsideOptions = Boolean(floor) && !RONDE_FLOOR_OPTIONS.includes(floor);
      setCustomFloor(floorOutsideOptions ? floor : '');
      setUseCustomFloor(floorOutsideOptions);
      setStep(1);
      setDraftSavedAt(null);
      setDraftSaveWarning('');
      draftTouchedRef.current = false;
      setFormError('');
      setShowAllChecklist(false);
      setExpandedFindingId(null);
      setNotulenMessage('');
      setFormOpen(true);
    };

    const resumeEditDraft = (draft: RondeDraft) => {
      if (!draft.editingRecordId) return;
      setEditingRecordId(draft.editingRecordId);
      setEditingRecordCode(draft.editingRecordCode ?? '');
      loadDraftIntoForm(draft);
    };

    const discardEditDraft = (recordId: string) => {
      clearRondeDraftKey(rondeEditDraftKey(recordId));
      setSavedEditDrafts(listRondeEditDrafts());
    };

    const discardDraft = () => {
      clearRondeDraft();
      setSavedDraft(null);
      setDraftSavedAt(null);
      setDraftSaveWarning('');
      draftTouchedRef.current = false;
    };

    const formCompliance = useMemo(() => computeFacilityTourCompliance(formData.items), [formData.items]);

    const openCreateModal = () => {
      if (savedDraft) {
        // Draf lama terhapus bila ronde baru dimulai: minta konfirmasi
        // lewat pop-up peringatan yang sama seperti penghapusan lain.
        setDraftDeleteMode('create');
        return;
      }
      startNewRound();
    };

    const startNewRound = () => {
      setEditingRecordId(null);
      setEditingRecordCode('');
      draftTouchedRef.current = false;
      setDraftSavedAt(null);
      setDraftSaveWarning('');
      const today = new Date().toISOString().slice(0, 10);
      const base = createDefaultFacilityTourData('Lantai 1', today, user.name);
      setFormData(syncFacilityTourFromFindings(base, [], [], { regenerateNotulen: true }));
      setPhotos([]);
      setCustomFloor('');
      setUseCustomFloor(false);
      setStep(1);
      setFormError('');
      setShowAllChecklist(false);
      setExpandedFindingId(null);
      setNotulenMessage('');
      setFormOpen(true);
    };

    const openExportReport = () => {
      onOpenPrintReport(buildFacilityTourRekapReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({ openCreateModal, openExportReport }));

    const applyFindings = (nextFindings: FacilityTourFinding[], nextPhotos: FacilityTourPhoto[]) => {
      markDraftTouched();
      setPhotos(nextPhotos);
      setFormData((prev) => syncFacilityTourFromFindings(prev, nextFindings, nextPhotos));
    };

    const updateGeneral = (patch: Partial<FacilityTourFormData['gambaranUmum']>) => {
      markDraftTouched();
      setFormData((prev) => {
        const next: FacilityTourFormData = {
          ...prev,
          gambaranUmum: { ...prev.gambaranUmum, ...patch },
          daftarHadir: prev.daftarHadir
            ? {
                ...prev.daftarHadir,
                ...(patch.tanggalInspeksi ? { tanggal: patch.tanggalInspeksi } : {}),
                ...(patch.namaSatkerRuangan ? { tempat: patch.namaSatkerRuangan } : {}),
              }
            : prev.daftarHadir,
          notulen: prev.notulen
            ? {
                ...prev.notulen,
                ...(patch.tanggalInspeksi ? { hariTanggal: patch.tanggalInspeksi } : {}),
                ...(patch.namaSatkerRuangan
                  ? {
                      tempat: patch.namaSatkerRuangan,
                      agenda: `Inspeksi Keselamatan di Ruangan/Instalasi ${patch.namaSatkerRuangan} (Pengawasan Program MFK)`,
                    }
                  : {}),
                ...(patch.pelaksanaInspeksi ? { notulen: patch.pelaksanaInspeksi } : {}),
              }
            : prev.notulen,
        };
        return syncFacilityTourFromFindings(next, next.findings ?? [], photos);
      });
    };

    // Perubahan peserta ikut menyegarkan isi notulen otomatis (kalimat
    // peserta/absensi basah) selama notulen belum diedit manual.
    const withAttendees = (
      prev: FacilityTourFormData,
      attendees: FacilityTourAttendee[]
    ): FacilityTourFormData => {
      if (!prev.daftarHadir) return prev;
      const next: FacilityTourFormData = { ...prev, daftarHadir: { ...prev.daftarHadir, attendees } };
      return syncFacilityTourFromFindings(next, next.findings ?? [], photos);
    };

    const updateAttendee = (id: string, patch: Partial<FacilityTourAttendee>) => {
      markDraftTouched();
      setFormData((prev) =>
        prev.daftarHadir
          ? withAttendees(
              prev,
              prev.daftarHadir.attendees.map((a) => (a.id === id ? { ...a, ...patch } : a))
            )
          : prev
      );
    };

    const addAttendee = () => {
      markDraftTouched();
      setFormData((prev) =>
        prev.daftarHadir
          ? withAttendees(prev, [
              ...prev.daftarHadir.attendees,
              { id: uid('att'), nik: '', namaLengkap: '', posisiJabatan: '', divisiDepartemen: 'FMSGA', jamHadir: '14.00' },
            ])
          : prev
      );
    };

    const removeAttendee = (id: string) => {
      markDraftTouched();
      setFormData((prev) =>
        prev.daftarHadir
          ? withAttendees(
              prev,
              prev.daftarHadir.attendees.filter((a) => a.id !== id)
            )
          : prev
      );
    };

    // Editor daftar hadir dipakai di langkah 1, 2, dan 3: peserta dapat
    // diketik kapan saja selama ronde, tidak wajib untuk memulai ronde,
    // dan halaman PDF selalu siap cetak untuk tanda tangan basah.
    const namedAttendeeCount =
      formData.daftarHadir?.attendees.filter((a) => a.namaLengkap.trim()).length ?? 0;

    const renderAttendanceEditor = () => (
      <>
        <p className={`text-[11px] mb-2 ${subtleText}`}>
          Nama peserta dapat diketik sejak awal atau selama ronde berlangsung, atau dibiarkan kosong —
          PDF gabungan selalu menyediakan halaman daftar hadir siap cetak (25 baris) untuk diisi dan
          ditandatangani basah. Nama yang diketik akan tercetak; kolom tanda tangan selalu kosong
          untuk absensi basah. Daftar hadir tidak wajib diisi untuk memulai ronde.
        </p>
        {(formData.daftarHadir?.attendees ?? []).length === 0 ? (
          <p className={`text-xs rounded-lg border p-3 ${isDark ? 'border-slate-800' : 'border-[#EDF3F9]'}`}>
            Belum ada nama peserta diketik. Ketuk “Tambah Peserta” untuk mengetik nama sekarang, atau
            biarkan kosong — halaman daftar hadir pada PDF akan tercetak kosong (25 baris) untuk diisi
            dan ditandatangani basah.
          </p>
        ) : (
          <div className="space-y-3">
            {(formData.daftarHadir?.attendees ?? []).map((att, idx) => (
              <div key={att.id} className={`rounded-lg border p-3.5 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#EDF3F9] bg-[#F7FBFF]'}`}>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <p className="text-xs font-bold">Peserta {idx + 1}</p>
                  <button type="button" onClick={() => removeAttendee(att.id)} aria-label={`Hapus peserta ${idx + 1}`} className="min-h-[32px] min-w-[32px] rounded-lg border border-red-200 text-red-600 inline-flex items-center justify-center cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Nama Lengkap</label>
                    <input type="text" value={att.namaLengkap} onChange={(e) => updateAttendee(att.id, { namaLengkap: e.target.value })} className={`w-full h-10 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`} />
                  </div>
                  <div>
                    <label className={labelCls}>NIK</label>
                    <input type="text" value={att.nik} onChange={(e) => updateAttendee(att.id, { nik: e.target.value })} className={`w-full h-10 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`} />
                  </div>
                  <div>
                    <label className={labelCls}>Posisi / Jabatan</label>
                    <input type="text" value={att.posisiJabatan} onChange={(e) => updateAttendee(att.id, { posisiJabatan: e.target.value })} className={`w-full h-10 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`} />
                  </div>
                  <div>
                    <label className={labelCls}>Divisi</label>
                    <input type="text" value={att.divisiDepartemen} onChange={(e) => updateAttendee(att.id, { divisiDepartemen: e.target.value })} className={`w-full h-10 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`} />
                  </div>
                  <div>
                    <label className={labelCls}>Jam Hadir</label>
                    <input type="text" value={att.jamHadir} onChange={(e) => updateAttendee(att.id, { jamHadir: e.target.value })} className={`w-full h-10 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </>
    );

    const renderAttendancePanel = (stepLabel: string) => (
      <div className={`rounded-lg border p-3.5 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#EDF3F9] bg-[#F7FBFF]'}`}>
        <button
          type="button"
          onClick={() => setAttendanceOpen((v) => !v)}
          aria-expanded={attendanceOpen}
          className="w-full flex flex-wrap items-center justify-between gap-2 cursor-pointer text-left"
        >
          <span className="text-sm font-bold inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#0054A6] dark:text-sky-300" />
            Daftar Hadir (Opsional) — Dapat Diisi Sekarang atau di Akhir
          </span>
          <span className={`text-[11px] font-semibold inline-flex items-center gap-1 ${subtleText}`}>
            {namedAttendeeCount > 0 ? `${namedAttendeeCount} peserta terketik` : 'Belum ada nama'}
            <ChevronDown className={`w-4 h-4 transition-transform ${attendanceOpen ? 'rotate-180' : ''}`} />
          </span>
        </button>
        <p className={`text-[11px] mt-1.5 ${subtleText}`}>
          {stepLabel} Ronde tetap dapat dimulai dan dilanjutkan tanpa mengisi daftar hadir. Nama yang
          diketik di sini langsung tersimpan sebagai draf dan tercetak pada PDF; tanda tangan tetap
          dilakukan basah pada halaman daftar hadir.
        </p>
        {attendanceOpen && (
          <div className="mt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <p className="text-xs font-bold">Daftar Hadir ({formData.daftarHadir?.docCode})</p>
              <button type="button" onClick={addAttendee} className="min-h-[34px] px-3 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Tambah Peserta
              </button>
            </div>
            {renderAttendanceEditor()}
          </div>
        )}
      </div>
    );

    const updateFinding = (id: string, patch: Partial<FacilityTourFinding>) => {
      const next = findings.map((f) => {
        if (f.id !== id) return f;
        const merged = { ...f, ...patch };
        if (patch.caption !== undefined || patch.location !== undefined) {
          merged.checklistItemId = matchFindingToChecklistItem(merged.caption, merged.location);
        }
        return merged;
      });
      applyFindings(next, photos);
    };

    const setFindingChecklistItem = (id: string, itemId: string) => {
      const next = findings.map((f) => (f.id === id ? { ...f, checklistItemId: itemId || undefined } : f));
      applyFindings(next, photos);
    };

    const removeFinding = (id: string) => {
      const target = findings.find((f) => f.id === id);
      const nextFindings = findings.filter((f) => f.id !== id);
      const nextPhotos = target?.photoId ? photos.filter((p) => p.id !== target.photoId) : photos;
      applyFindings(nextFindings, nextPhotos);
      if (expandedFindingId === id) setExpandedFindingId(null);
    };

    const addFindingWithoutPhoto = () => {
      if (findings.length >= MAX_FINDINGS) {
        setFormError(`Maksimal ${MAX_FINDINGS} temuan per ronde.`);
        return;
      }
      const finding: FacilityTourFinding = {
        id: uid('temuan'),
        caption: '',
        location: '',
        checklistItemId: undefined,
        tindakLanjut: '',
        pic: '',
        status: 'On Progress Perbaikan',
      };
      applyFindings([...findings, finding], photos);
      setExpandedFindingId(finding.id);
    };

    const handlePhotoUpload = async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      setFormError('');
      const remaining = Math.max(0, Math.min(MAX_PHOTOS - photos.length, MAX_FINDINGS - findings.length));
      if (remaining === 0) {
        setFormError(
          photos.length >= MAX_PHOTOS
            ? `Maksimal ${MAX_PHOTOS} foto temuan per ronde.`
            : `Maksimal ${MAX_FINDINGS} temuan per ronde.`
        );
        return;
      }
      const selected = Array.from(files).slice(0, remaining);
      const newPhotos: FacilityTourPhoto[] = [];
      const newFindings: FacilityTourFinding[] = [];
      for (const file of selected) {
        if (!file.type.startsWith('image/')) continue;
        if (file.size > MAX_PHOTO_BYTES) {
          setFormError(`Foto "${file.name}" melebihi 8 MB dan dilewati.`);
          continue;
        }
        try {
          const dataUrl = await compressPhotoToDataUrl(file);
          const photoId = uid('foto');
          newPhotos.push({ id: photoId, caption: '', dataUrl, fileName: file.name });
          newFindings.push({
            id: uid('temuan'),
            caption: '',
            location: '',
            checklistItemId: undefined,
            photoId,
            photoFileName: file.name,
            tindakLanjut: '',
            pic: '',
            status: 'On Progress Perbaikan',
          });
        } catch (err) {
          setFormError(err instanceof Error ? err.message : 'Gagal membaca foto.');
        }
      }
      if (newFindings.length > 0) {
        applyFindings([...findings, ...newFindings], [...photos, ...newPhotos]);
        setExpandedFindingId(newFindings[0].id);
      }
      if (photoInputRef.current) photoInputRef.current.value = '';
    };

    const updateNotulenRow = (rowNo: number, patch: Partial<{ keteranganActionPlan: string; pic: string; ket: string }>) => {
      markDraftTouched();
      setFormData((prev) =>
        prev.notulen
          ? {
              ...prev,
              notulenEditedManually: true,
              notulen: {
                ...prev.notulen,
                rows: prev.notulen.rows.map((r) => (r.no === rowNo ? { ...r, ...patch } : r)),
              },
            }
          : prev
      );
    };

    const updateNotulenText = (text: string) => {
      markDraftTouched();
      setFormData((prev) =>
        prev.notulen
          ? { ...prev, notulenEditedManually: true, notulen: { ...prev.notulen, isiNotulen: text } }
          : prev
      );
    };

    const defaultNotulenPic = () =>
      formData.notulen?.rows[0]?.pic || '1. Selamet Efendi\n2. Dedi Handoko\n3. Uli Puspita Sari';

    /** Opsi topik MFK 1–5: tambahkan satu topik (teks otomatis dari temuan). */
    const addMfkTopic = (no: number) => {
      markDraftTouched();
      const row = buildMfkTopicRow(no, findings, formData, defaultNotulenPic());
      if (!row) return;
      setFormData((prev) =>
        prev.notulen
          ? {
              ...prev,
              notulen: {
                ...prev.notulen,
                useMfkTopics: true,
                rows: [...prev.notulen.rows.filter((r) => r.no !== no), row].sort((a, b) => a.no - b.no),
              },
            }
          : prev
      );
    };

    /** Opsi topik MFK 1–5: tambahkan kelima topik sekaligus. */
    const addAllMfkTopics = () => {
      markDraftTouched();
      const rows = buildAutoNotulenRows(findings, formData, defaultNotulenPic());
      setFormData((prev) =>
        prev.notulen ? { ...prev, notulen: { ...prev.notulen, useMfkTopics: true, rows } } : prev
      );
    };

    const removeMfkTopic = (no: number) => {
      markDraftTouched();
      setFormData((prev) => {
        if (!prev.notulen) return prev;
        const rows = prev.notulen.rows.filter((r) => r.no !== no);
        return { ...prev, notulen: { ...prev.notulen, rows, useMfkTopics: rows.length > 0 } };
      });
    };

    /** Sembunyikan topik MFK dari notulen (isi topik tersimpan, tidak diekspor). */
    const hideMfkTopics = () => {
      markDraftTouched();
      setFormData((prev) =>
        prev.notulen ? { ...prev, notulen: { ...prev.notulen, useMfkTopics: false } } : prev
      );
    };

    const regenerateNotulen = () => {
      setFormData((prev) => syncFacilityTourFromFindings(prev, prev.findings ?? [], photos, { regenerateNotulen: true }));
      setNotulenMessage('Notulen disusun ulang dari temuan terbaru.');
    };

    const validateStep = (target: Step): boolean => {
      if (target >= 2) {
        if (!formData.gambaranUmum.namaSatkerRuangan.trim()) {
          setFormError('Pilih lantai / area ronde terlebih dahulu.');
          setStep(1);
          return false;
        }
        if (!formData.gambaranUmum.tanggalInspeksi) {
          setFormError('Tanggal ronde wajib diisi.');
          setStep(1);
          return false;
        }
        // Daftar hadir dapat diisi sejak awal ronde; tanda tangan dilakukan secara basah (hard copy),
        // jadi peserta tidak wajib diisi untuk memulai ronde.
      }
      if (target >= 3) {
        const firstMissing = findings.find((f) => !f.caption.trim());
        if (firstMissing) {
          const missingCaption = findings.filter((f) => !f.caption.trim()).length;
          setFormError(`Setiap temuan wajib memiliki caption (${missingCaption} temuan belum memiliki caption).`);
          setExpandedFindingId(firstMissing.id);
          setStep(2);
          return false;
        }
      }
      setFormError('');
      return true;
    };

    const goToStep = (target: Step) => {
      if (target > step && !validateStep(target)) return;
      setStep(target);
    };

    const buildSavePayload = (data: FacilityTourFormData) => {
      const comp = computeFacilityTourCompliance(data.items);
      const roundFindings = data.findings ?? [];
      const hasFindings = comp.nonCompliant > 0 || roundFindings.length > 0;
      const attendeeCount = data.daftarHadir?.attendees.filter((a) => a.namaLengkap.trim()).length ?? 0;
      const areaName = data.gambaranUmum.namaSatkerRuangan.trim();
      return {
        moduleId: 'k3_keselamatan_kerja',
        subCategory: RONDE_FASILITAS_SUBCATEGORY,
        title: `Ronde Fasilitas — ${areaName}`,
        reportTitle: `Dokumen Ronde Fasilitas ${areaName}`,
        location: areaName,
        date: data.gambaranUmum.tanggalInspeksi || new Date().toISOString().slice(0, 10),
        pic: data.gambaranUmum.pelaksanaInspeksi.trim() || user.name,
        riskLevel: comp.nonCompliant >= 3 || roundFindings.length >= 10 ? 'Tinggi' : hasFindings ? 'Sedang' : 'Rendah',
        status: hasFindings ? 'Perlu Tindak Lanjut' : 'Sesuai',
        documentRef: data.docCode,
        rcaSummary: [
          `${comp.compliant}/${comp.applicable} Sesuai (${comp.pct}%)`,
          roundFindings.length > 0 ? `${roundFindings.length} Temuan` : 'Tanpa Temuan',
          attendeeCount > 0 ? `${attendeeCount} Peserta Hadir` : null,
        ]
          .filter(Boolean)
          .join(' · '),
        checklist: buildChecklistItemsFromFacilityTour(data),
        facilityTourData: data,
        notes: hasFindings
          ? `Ronde fasilitas ${areaName}: ${roundFindings.length} temuan terdokumentasi, ${comp.nonCompliant} butir ceklis perlu tindak lanjut.`
          : `Ronde fasilitas ${areaName}: seluruh ${comp.applicable} indikator berlaku terpenuhi 100%.`,
      };
    };

    const handleSubmit = async (e: FormEvent, exportAfterSave = false) => {
      e.preventDefault();
      if (!validateStep(3)) return;
      setSubmitting(true);
      setFormError('');
      try {
        const findingsToSave = findings.map((f) => ({
          ...f,
          tindakLanjut: f.tindakLanjut?.trim() ? f.tindakLanjut : suggestTindakLanjut(f),
        }));
        const dataToSave = syncFacilityTourFromFindings(formData, findingsToSave, photos);
        const payload = buildSavePayload(dataToSave);
        if (editingRecordId) {
          // Perbarui ronde yang sama: kode ronde tetap, ceklis/notulen/
          // status/kepatuhan dihitung ulang dari data hasil edit.
          await onUpdateRecord(editingRecordId, {
            title: payload.title,
            reportTitle: payload.reportTitle,
            location: payload.location,
            date: payload.date,
            pic: payload.pic,
            riskLevel: payload.riskLevel,
            status: payload.status,
            documentRef: payload.documentRef,
            rcaSummary: payload.rcaSummary,
            checklist: payload.checklist,
            facilityTourData: payload.facilityTourData,
            notes: payload.notes,
          });
        } else {
          await onCreateRecord(payload);
        }
        if (exportAfterSave) {
          const { downloadFacilityRoundPdf } = await import('../utils/facilityRoundPdf');
          await downloadFacilityRoundPdf(dataToSave, {
            code: editingRecordId ? editingRecordCode : undefined,
            preparedBy: user.name,
            status: payload.status,
          });
        }
        if (editingRecordId) {
          discardEditDraft(editingRecordId);
          setEditingRecordId(null);
          setEditingRecordCode('');
        } else {
          discardDraft();
        }
        setFormOpen(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan ronde fasilitas.');
      } finally {
        setSubmitting(false);
      }
    };

    const exportPdfForData = async (data: FacilityTourFormData, code?: string, status?: string) => {
      setExportingPdf(true);
      try {
        const { downloadFacilityRoundPdf } = await import('../utils/facilityRoundPdf');
        await downloadFacilityRoundPdf(data, { code, preparedBy: user.name, status });
      } finally {
        setExportingPdf(false);
      }
    };

    // ===== Detail ronde =====
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [detailTab, setDetailTab] = useState<DetailTab>('temuan');
    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [detailNotulenDraft, setDetailNotulenDraft] = useState<FacilityTourFormData | null>(null);

    // ===== Hapus data (ronde tersimpan, temuan, draf) =====
    // Semua penghapusan memakai pop-up peringatan ConfirmDeleteModal yang
    // sama dengan bagian lain: nama data + tombol Batal/Hapus.
    const [deleteRoundTarget, setDeleteRoundTarget] = useState<HseRecord | null>(null);
    const [deletingRound, setDeletingRound] = useState(false);
    const [roundDeleteError, setRoundDeleteError] = useState('');
    const [deleteFindingTarget, setDeleteFindingTarget] = useState<FacilityTourFinding | null>(null);
    const [deleteDetailFindingTarget, setDeleteDetailFindingTarget] = useState<FacilityTourFinding | null>(null);
    const [deletingDetailFinding, setDeletingDetailFinding] = useState(false);
    const [detailFindingDeleteError, setDetailFindingDeleteError] = useState('');

    const roundDeleteName = (rec: HseRecord): string => {
      const data = resolveFacilityTourData(rec);
      return `${rec.code} — ${data.gambaranUmum.namaSatkerRuangan || rec.location}`;
    };

    const roundDeleteDetail = (rec: HseRecord): string => {
      const data = resolveFacilityTourData(rec);
      const findingCount = deriveFindingsFromLegacy(data).length;
      const photoCount = (data.documentationPhotos ?? []).filter((p) => p.dataUrl).length;
      return `${formatDateId(data.gambaranUmum.tanggalInspeksi || rec.date)} · ${findingCount} temuan · ${photoCount} foto ikut terhapus`;
    };

    const handleConfirmDeleteRound = async () => {
      if (!deleteRoundTarget) return;
      setDeletingRound(true);
      setRoundDeleteError('');
      try {
        // Foto dan temuan ronde tersimpan di dalam record-nya, jadi
        // menghapus record sekaligus membersihkan foto/temuan terkait.
        await onDeleteRecord(deleteRoundTarget.id);
        discardEditDraft(deleteRoundTarget.id);
        if (inspectRecord?.id === deleteRoundTarget.id) setInspectRecord(null);
        setDeleteRoundTarget(null);
      } catch (err) {
        setRoundDeleteError(err instanceof Error ? err.message : 'Gagal menghapus ronde fasilitas.');
      } finally {
        setDeletingRound(false);
      }
    };

    const handleConfirmDeleteFinding = () => {
      if (!deleteFindingTarget) return;
      removeFinding(deleteFindingTarget.id);
      setDeleteFindingTarget(null);
    };

    const handleConfirmDeleteDetailFinding = async () => {
      if (!inspectRecord || !inspectData || !deleteDetailFindingTarget) return;
      setDeletingDetailFinding(true);
      setDetailFindingDeleteError('');
      try {
        const target = deleteDetailFindingTarget;
        const nextFindings = inspectFindings.filter((f) => f.id !== target.id);
        const nextPhotos = (inspectData.documentationPhotos ?? []).filter(
          (p) => !target.photoId || p.id !== target.photoId
        );
        const nextData = syncFacilityTourFromFindings(inspectData, nextFindings, nextPhotos);
        const payload = buildSavePayload(nextData);
        await onUpdateRecord(inspectRecord.id, {
          title: payload.title,
          reportTitle: payload.reportTitle,
          location: payload.location,
          date: payload.date,
          pic: payload.pic,
          riskLevel: payload.riskLevel,
          status: payload.status,
          documentRef: payload.documentRef,
          rcaSummary: payload.rcaSummary,
          checklist: payload.checklist,
          facilityTourData: payload.facilityTourData,
          notes: payload.notes,
        });
        setInspectRecord((prev) =>
          prev
            ? {
                ...prev,
                title: payload.title,
                location: payload.location,
                date: payload.date,
                pic: payload.pic,
                status: payload.status as RecordStatus,
                facilityTourData: nextData,
              }
            : prev
        );
        setDetailNotulenDraft(null);
        if (detailExpandedFindingId === target.id) setDetailExpandedFindingId(null);
        setDeleteDetailFindingTarget(null);
      } catch (err) {
        setDetailFindingDeleteError(err instanceof Error ? err.message : 'Gagal menghapus temuan.');
      } finally {
        setDeletingDetailFinding(false);
      }
    };

    const inspectData = useMemo(
      () => (inspectRecord ? resolveFacilityTourData(inspectRecord) : null),
      [inspectRecord]
    );
    const inspectFindings = useMemo(
      () => (inspectData ? deriveFindingsFromLegacy(inspectData) : []),
      [inspectData]
    );
    const inspectCompliance = useMemo(
      () => (inspectData ? computeFacilityTourCompliance(inspectData.items) : null),
      [inspectData]
    );

    const openInspect = (rec: HseRecord) => {
      setInspectRecord(rec);
      setDetailTab('temuan');
      setVerifyNote('');
      setDetailNotulenDraft(null);
    };

    const handleVerify = async (status: RecordStatus) => {
      if (!inspectRecord) return;
      setVerifying(true);
      try {
        await onVerifyRecord(inspectRecord.id, status, verifyNote.trim());
        setInspectRecord((prev) =>
          prev ? { ...prev, status, verifiedBy: user.name, verifiedAt: new Date().toISOString(), verificationNote: verifyNote.trim() || undefined } : null
        );
      } finally {
        setVerifying(false);
      }
    };

    const cardSurface = isDark ? 'bg-[#0F1E34] border-slate-800 text-slate-100' : 'bg-white border-[#DCE7F3] text-slate-900';
    const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
    const inputSurface = isDark
      ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
      : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';
    const labelCls = `block text-[11px] font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`;

    const checklistPreviewRows = useMemo(() => {
      const entryMap = new Map(formData.items.map((e) => [e.id, e]));
      return FACILITY_TOUR_TEMPLATE_ITEMS.map((tpl) => {
        const entry = entryMap.get(tpl.id);
        const ans = entry?.answer ?? tpl.safeAnswer;
        return { tpl, entry, ans, compliant: isFacilityTourAnswerCompliant(tpl, ans) };
      }).filter((row) => showAllChecklist || !row.compliant || row.ans === 'NA');
    }, [formData.items, showAllChecklist]);

    // Kolom menempel (No + Kondisi/Uraian) untuk tabel ceklis yang digeser
    // horizontal di HP: latar harus solid dan z-index di atas kolom yang
    // bergeser agar judul kolom tidak saling menimpa.
    const checklistHeadBg = isDark ? 'bg-slate-900' : 'bg-[#F4F9FD]';
    const stickyNoHeadCls = `sticky left-0 z-20 w-16 min-w-16 ${checklistHeadBg}`;
    const stickyKondisiHeadCls = `sticky left-16 z-20 w-[220px] min-w-[220px] shadow-[10px_0_10px_-10px_rgba(0,0,0,0.35)] ${checklistHeadBg}`;
    const stickyNoCellCls = (compliant: boolean) =>
      `sticky left-0 z-10 w-16 min-w-16 ${compliant ? (isDark ? 'bg-[#0F1E34]' : 'bg-white') : isDark ? 'bg-amber-950' : 'bg-amber-50'}`;
    const stickyKondisiCellCls = (compliant: boolean) =>
      `sticky left-16 z-10 w-[220px] min-w-[220px] shadow-[10px_0_10px_-10px_rgba(0,0,0,0.35)] ${compliant ? (isDark ? 'bg-[#0F1E34]' : 'bg-white') : isDark ? 'bg-amber-950' : 'bg-amber-50'}`;

    const renderChecklistTable = (
      data: FacilityTourFormData,
      opts: { onlyFindings?: boolean } = {}
    ) => {
      const entryMap = new Map(data.items.map((e) => [e.id, e]));
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[816px] text-xs">
            <colgroup>
              <col className="w-16" />
              <col className="w-[220px]" />
              <col className="w-12" />
              <col className="w-14" />
              <col className="w-12" />
              <col className="w-[170px]" />
              <col className="w-[210px]" />
            </colgroup>
            <thead>
              <tr className={isDark ? 'bg-slate-900 text-slate-300' : 'bg-[#F4F9FD] text-[#003B73]'}>
                <th className={`py-2 px-3 leading-tight ${stickyNoHeadCls}`}>No</th>
                <th className={`py-2 px-3 leading-tight break-words ${stickyKondisiHeadCls}`}>Kondisi / Uraian</th>
                <th className="py-2 px-2 text-center leading-tight">Ya</th>
                <th className="py-2 px-2 text-center leading-tight">Tidak</th>
                <th className="py-2 px-2 text-center leading-tight">NA</th>
                <th className="py-2 px-3 leading-tight break-words">Lokasi / Area</th>
                <th className="py-2 px-3 leading-tight break-words">Keterangan</th>
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
              {FACILITY_TOUR_SECTIONS.map((sec) => {
                const rows = FACILITY_TOUR_TEMPLATE_ITEMS.filter((t) => t.section === sec.id)
                  .map((tpl) => {
                    const entry = entryMap.get(tpl.id);
                    const ans = entry?.answer ?? tpl.safeAnswer;
                    return { tpl, entry, ans, compliant: isFacilityTourAnswerCompliant(tpl, ans) };
                  })
                  .filter((row) => !opts.onlyFindings || !row.compliant);
                if (rows.length === 0) return null;
                return (
                  <Fragment key={sec.id}>
                    <tr className={isDark ? 'bg-slate-900/50' : 'bg-[#EFF6FC]'}>
                      <td colSpan={7} className="py-2 px-3 font-semibold text-[#0054A6] dark:text-sky-300">
                        {sec.title}
                      </td>
                    </tr>
                    {rows.map(({ tpl, entry, ans, compliant }) => (
                      <tr key={tpl.id} className={!compliant ? (isDark ? 'bg-amber-950/30' : 'bg-amber-50') : ''}>
                        <td className={`py-2 px-3 whitespace-nowrap ${stickyNoCellCls(compliant)}`}>{`${tpl.groupNo}${tpl.subCode ? ` ${tpl.subCode}` : ''}`}</td>
                        <td className={`py-2 px-3 break-words ${stickyKondisiCellCls(compliant)}`}>{tpl.subCode ? `${tpl.groupTitle} — ${tpl.conditionLabel}` : tpl.conditionLabel}</td>
                        <td className="py-2 px-2 text-center">{ans === 'Ya' ? '✓' : ''}</td>
                        <td className="py-2 px-2 text-center">{ans === 'Tidak' ? '✓' : ''}</td>
                        <td className="py-2 px-2 text-center">{ans === 'NA' ? '✓' : ''}</td>
                        <td className="py-2 px-3">{entry?.lokasiArea || data.gambaranUmum.namaSatkerRuangan}</td>
                        <td className="py-2 px-3">{entry?.keterangan || (ans === 'NA' ? 'Tidak diterapkan' : compliant ? 'Sesuai' : 'Temuan ketidaksesuaian')}</td>
                      </tr>
                    ))}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    };

    return (
      <div className="space-y-4">
        {/* Kepala bagian */}
        <div
          className={`rounded-xl border px-5 py-4 ${
            isDark ? 'bg-[#0F2440] border-sky-800/70 text-slate-100' : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-bold">
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                <span>Ronde Fasilitas Mingguan per Lantai</span>
              </div>
              <p className={`text-xs mt-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                Staf cukup memotret temuan dan menulis caption-nya. Ceklis inspeksi dan notulen tersusun otomatis,
                lalu di-export menjadi satu PDF gabungan berisi ceklis, notulen, daftar hadir, dan dokumentasi.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openExportReport}
                className={`min-h-[40px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isDark ? 'border-sky-700 bg-slate-900 text-sky-200 hover:bg-slate-800' : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-sky-50'
                }`}
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export Rekap</span>
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[40px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Mulai Ronde Baru</span>
              </button>
            </div>
          </div>
        </div>

        {/* Alur ronde — style dan warna mengikuti alur pelaporan insiden */}
        <FlowStageCards
          title="Alur Ronde Fasilitas"
          subtitle="Staf cukup foto + caption temuan, ceklis dan notulen tersusun otomatis, lalu tanda tangan Unit Head"
          ariaLabel="Alur Ronde Fasilitas"
          steps={[
            {
              label: 'Mulai Ronde',
              desc: 'Pilih lantai/area dan peserta ronde mingguan',
              icon: MapPin,
            },
            {
              label: 'Foto + Caption Temuan',
              desc: 'Staf memotret temuan dan menulis caption-nya',
              icon: Camera,
            },
            {
              label: 'Ceklis & Notulen Otomatis',
              desc: 'Ceklis inspeksi dan notulen tersusun otomatis dari temuan',
              icon: ListChecks,
            },
            {
              label: 'Tanda Tangan Unit Head',
              desc: 'Dokumen ronde ditandatangani Unit Head lalu di-export',
              icon: UserCheck,
            },
          ]}
        />

        {/* Draf ronde belum selesai */}
        {savedDraft && !formOpen && (
          <div
            className={`rounded-xl border px-5 py-4 ${isDark ? 'bg-amber-950/40 border-amber-800/70 text-amber-100' : 'bg-amber-50 border-amber-300 text-amber-900'}`}
            role="status"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold">Draf Ronde Belum Selesai</p>
                <p className="text-xs mt-1">
                  {savedDraft.formData.gambaranUmum.namaSatkerRuangan || 'Lantai belum dipilih'} ·{' '}
                  {formatDateId(savedDraft.formData.gambaranUmum.tanggalInspeksi)} ·{' '}
                  {(savedDraft.formData.findings ?? []).length} temuan · tersimpan otomatis{' '}
                  {formatDraftTime(savedDraft.savedAt)}
                  {savedDraft.photosDropped ? ' (tanpa foto — penyimpanan browser penuh saat itu)' : ''}
                </p>
                <p className="text-[11px] mt-0.5 opacity-80">
                  Draf tersimpan di browser ini. Lanjutkan untuk meneruskan ronde persis seperti terakhir.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={resumeDraft}
                  className="min-h-[40px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  Lanjutkan Draf
                </button>
                <button
                  type="button"
                  onClick={() => setDraftDeleteMode('discard')}
                  className={`min-h-[40px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${isDark ? 'border-amber-700 bg-slate-900 text-amber-100' : 'border-amber-300 bg-white text-amber-800'}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Draf
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Draf edit ronde tersimpan belum selesai */}
        {!formOpen &&
          savedEditDrafts
            .filter((d) => d.editingRecordId && scopedRecords.some((r) => r.id === d.editingRecordId))
            .map((d) => (
              <div
                key={d.editingRecordId}
                className={`rounded-xl border px-5 py-4 ${isDark ? 'bg-sky-950/40 border-sky-800/70 text-sky-100' : 'bg-sky-50 border-sky-300 text-sky-900'}`}
                role="status"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold">Draf Edit Ronde Belum Selesai</p>
                    <p className="text-xs mt-1">
                      {d.editingRecordCode} · {d.formData.gambaranUmum.namaSatkerRuangan || 'Lantai belum dipilih'} ·{' '}
                      {formatDateId(d.formData.gambaranUmum.tanggalInspeksi)} · {(d.formData.findings ?? []).length} temuan ·
                      tersimpan otomatis {formatDraftTime(d.savedAt)}
                      {d.photosDropped ? ' (tanpa foto — penyimpanan browser penuh saat itu)' : ''}
                    </p>
                    <p className="text-[11px] mt-0.5 opacity-80">
                      Perubahan edit belum tersimpan ke ronde. Lanjutkan edit untuk meneruskannya, atau hapus draf edit
                      untuk membatalkan perubahan.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => resumeEditDraft(d)}
                      className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Lanjutkan Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditDraftDeleteTarget(d)}
                      className={`min-h-[40px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${isDark ? 'border-sky-700 bg-slate-900 text-sky-100' : 'border-sky-300 bg-white text-sky-800'}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus Draf Edit
                    </button>
                  </div>
                </div>
              </div>
            ))}

        {/* Ringkasan */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            { label: 'Total Ronde', value: String(kpis.total), hint: `${kpis.floors} lantai/area tercatat` },
            { label: 'Total Temuan', value: String(kpis.totalFindings), hint: 'dari dokumentasi staf' },
            { label: 'Rata-rata Kepatuhan Ceklis', value: `${kpis.avgPct}%`, hint: '55 butir resmi A–D' },
            { label: 'Jadwal', value: '1× / minggu', hint: 'satu lantai per ronde' },
          ].map((kpi) => (
            <div key={kpi.label} className={`rounded-xl border p-4 ${cardSurface}`}>
              <p className={`text-xs font-medium ${subtleText}`}>{kpi.label}</p>
              <p className="font-mono text-2xl font-bold tabular-nums mt-1">{kpi.value}</p>
              <p className={`text-[11px] mt-0.5 ${subtleText}`}>{kpi.hint}</p>
            </div>
          ))}
        </div>

        {/* Filter */}
        <div className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-3 ${cardSurface}`}>
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode, lantai, pelaksana, atau caption temuan..."
              className={`w-full h-10 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
            />
          </div>
          <select
            value={floorFilter}
            onChange={(e) => setFloorFilter(e.target.value)}
            aria-label="Filter lantai ronde"
            className={`h-10 px-3 rounded-lg border text-xs outline-none shrink-0 ${inputSurface}`}
          >
            <option value="ALL">Semua Lantai / Area</option>
            {floorOptions.map((floor) => (
              <option key={floor} value={floor}>
                {floor}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RecordStatus)}
            aria-label="Filter status ronde"
            className={`h-10 px-3 rounded-lg border text-xs outline-none shrink-0 ${inputSurface}`}
          >
            <option value="ALL">Semua Status</option>
            <option value="Sesuai">Sesuai</option>
            <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
            <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
            <option value="Selesai">Selesai</option>
          </select>
          <YearMonthFilter
            idPrefix="ronde-fasilitas"
            year={ym.year}
            month={ym.month}
            onYearChange={ym.setYear}
            onMonthChange={ym.setMonth}
            years={ym.years}
            yearCounts={ym.yearCounts}
            totalCount={ym.totalCount}
            shownCount={ym.shownCount}
            countNoun="ronde"
          />
        </div>

        {roundDeleteError && (
          <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-800 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300" role="alert">
            {roundDeleteError}
          </div>
        )}

        {/* Riwayat per lantai */}
        {groupedByFloor.length === 0 ? (
          <div className={`rounded-xl border p-8 text-center ${cardSurface}`}>
            <p className={`text-sm font-medium ${subtleText}`}>Belum ada ronde fasilitas yang cocok.</p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-3 min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Mulai Ronde Baru</span>
            </button>
          </div>
        ) : (
          groupedByFloor.map(([floor, floorRecords]) => (
            <section key={floor} className={`rounded-xl border overflow-hidden ${cardSurface}`}>
              <div className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b ${isDark ? 'border-slate-800 bg-slate-900/50' : 'border-[#EDF3F9] bg-[#F7FBFF]'}`}>
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0" />
                  <h3 className="text-sm font-bold truncate">{floor}</h3>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full ${isDark ? 'bg-slate-800 text-slate-300' : 'bg-[#EFF6FC] text-[#0054A6]'}`}>
                    {floorRecords.length} ronde
                  </span>
                </div>
                <p className={`text-[11px] ${subtleText}`}>Ronde terakhir: {formatDateId(floorRecords[0]?.date)}</p>
              </div>
              <div className="divide-y divide-[#EDF3F9] dark:divide-slate-800">
                {floorRecords.map((rec) => {
                  const data = resolveFacilityTourData(rec);
                  const comp = computeFacilityTourCompliance(data.items);
                  const recFindings = deriveFindingsFromLegacy(data);
                  const hadirCount = data.daftarHadir?.attendees.filter((a) => a.namaLengkap.trim()).length ?? 0;
                  return (
                    <article key={rec.id} className="px-4 py-3.5 flex flex-col xl:flex-row xl:items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#0054A6] dark:text-sky-300">{rec.code}</span>
                          <span className="text-xs font-semibold">{formatDateId(data.gambaranUmum.tanggalInspeksi || rec.date)}</span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              rec.status === 'Sesuai' || rec.status === 'Selesai'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                            }`}
                          >
                            {rec.status}
                          </span>
                        </div>
                        <p className={`text-xs mt-1 ${subtleText}`}>
                          Pelaksana: {data.gambaranUmum.pelaksanaInspeksi || rec.pic} · {recFindings.length} temuan · Kepatuhan {comp.compliant}/{comp.applicable} ({comp.pct}%) · {hadirCount > 0 ? `${hadirCount} peserta hadir` : 'absensi basah'}
                        </p>
                        {recFindings.length > 0 && (
                          <p className={`text-[11px] mt-1 line-clamp-2 ${subtleText}`}>
                            Temuan: {recFindings.slice(0, 3).map((f) => f.caption).join('; ')}
                            {recFindings.length > 3 ? `; +${recFindings.length - 3} lainnya` : ''}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openInspect(rec)}
                          className="min-h-[38px] px-3 rounded-lg border border-[#0054A6]/30 dark:border-sky-500/40 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat Dokumen</span>
                        </button>
                        <button
                          type="button"
                          disabled={exportingPdf}
                          onClick={() => exportPdfForData(data, rec.code, rec.status)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          {exportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />}
                          <span>PDF Gabungan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPrintReport(buildFacilityTourDetailReport(rec, user.name))}
                          className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Pratinjau &amp; Export</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(rec)}
                          className="min-h-[38px] px-3 rounded-lg border border-[#00A651]/40 dark:border-emerald-500/40 text-[#008C44] dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit Ronde</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteRoundTarget(rec)}
                          className="min-h-[38px] px-3 rounded-lg border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus Ronde</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))
        )}

        {/* ===== Modal ronde baru ===== */}
        {formOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={editingRecordId ? `Edit ronde fasilitas ${editingRecordCode}` : 'Ronde fasilitas baru'}>
            <form
              onSubmit={(e) => handleSubmit(e, false)}
              className={`w-full max-w-5xl max-h-[96dvh] sm:max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border shadow-2xl ${cardSurface}`}
            >
              <div className={`sticky top-0 z-10 px-5 py-4 border-b flex items-start justify-between gap-3 ${isDark ? 'bg-[#0F1E34] border-slate-800' : 'bg-white border-[#EDF3F9]'}`}>
                <div className="min-w-0">
                  <h3 className="text-base font-bold">
                    {editingRecordId ? `Edit Ronde ${editingRecordCode}` : 'Ronde Fasilitas Baru'}
                  </h3>
                  <p className={`text-xs mt-0.5 ${subtleText}`}>
                    {editingRecordId
                      ? 'Ubah data ronde tersimpan — kode ronde tetap sama, ceklis dan notulen dihitung ulang saat disimpan.'
                      : 'Foto temuan + caption saja — ceklis dan notulen tersusun otomatis.'}
                  </p>
                  <p className={`text-[11px] mt-1 ${draftSaveWarning ? 'text-amber-600 dark:text-amber-400 font-semibold' : subtleText}`} role="status">
                    {draftSaveWarning
                      ? draftSaveWarning
                      : draftSavedAt
                        ? `Draf tersimpan otomatis · ${formatDraftTime(draftSavedAt)}`
                        : 'Draf tersimpan otomatis di browser ini saat kamu mengisi.'}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {([
                      { id: 1 as Step, label: '1. Mulai Ronde' },
                      { id: 2 as Step, label: `2. Temuan (${findings.length})` },
                      { id: 3 as Step, label: '3. Dokumen Otomatis' },
                    ]).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => goToStep(item.id)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer text-white shadow-sm ${
                          step === item.id
                            ? item.id === 1
                              ? 'bg-gradient-to-br from-[#0054A6] to-[#0EA5E9] ring-2 ring-[#0284C7]/40'
                              : item.id === 2
                                ? 'bg-gradient-to-br from-amber-500 to-orange-500 ring-2 ring-amber-500/40'
                                : 'bg-gradient-to-br from-emerald-500 to-teal-600 ring-2 ring-emerald-500/40'
                            : item.id === 1
                              ? 'bg-gradient-to-br from-[#0054A6]/55 to-[#0EA5E9]/55'
                              : item.id === 2
                                ? 'bg-gradient-to-br from-amber-500/55 to-orange-500/55'
                                : 'bg-gradient-to-br from-emerald-500/55 to-teal-600/55'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
                <button type="button" onClick={() => setFormOpen(false)} aria-label="Tutup" className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-300 dark:border-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-5 py-4 space-y-5">
                {formError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-800 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
                    {formError}
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className={labelCls} htmlFor="ronde-floor">Lantai / Area Ronde *</label>
                        <select
                          id="ronde-floor"
                          value={useCustomFloor ? '__custom' : formData.gambaranUmum.namaSatkerRuangan}
                          onChange={(e) => {
                            if (e.target.value === '__custom') {
                              setUseCustomFloor(true);
                              updateGeneral({ namaSatkerRuangan: customFloor });
                            } else {
                              setUseCustomFloor(false);
                              updateGeneral({ namaSatkerRuangan: e.target.value });
                            }
                          }}
                          className={`w-full h-10 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        >
                          {RONDE_FLOOR_OPTIONS.map((floor) => (
                            <option key={floor} value={floor}>
                              {floor}
                            </option>
                          ))}
                          <option value="__custom">Area lain (tulis sendiri)...</option>
                        </select>
                        {useCustomFloor && (
                          <input
                            type="text"
                            value={customFloor}
                            onChange={(e) => {
                              setCustomFloor(e.target.value);
                              updateGeneral({ namaSatkerRuangan: e.target.value });
                            }}
                            placeholder="Contoh: Lantai 3 — Poliklinik Rawat Jalan"
                            className={`w-full h-10 px-3 rounded-lg border text-xs outline-none mt-2 ${inputSurface}`}
                          />
                        )}
                      </div>
                      <div>
                        <label className={labelCls} htmlFor="ronde-date">Tanggal Ronde *</label>
                        <input
                          id="ronde-date"
                          type="date"
                          value={formData.gambaranUmum.tanggalInspeksi}
                          onChange={(e) => updateGeneral({ tanggalInspeksi: e.target.value })}
                          className={`w-full h-10 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                      <div>
                        <label className={labelCls} htmlFor="ronde-pelaksana">Pelaksana Inspeksi (HSE)</label>
                        <input
                          id="ronde-pelaksana"
                          type="text"
                          value={formData.gambaranUmum.pelaksanaInspeksi}
                          onChange={(e) => updateGeneral({ pelaksanaInspeksi: e.target.value })}
                          className={`w-full h-10 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={labelCls} htmlFor="ronde-jenis">Jenis Pelayanan (untuk kop ceklis)</label>
                        <input
                          id="ronde-jenis"
                          type="text"
                          value={formData.gambaranUmum.jenisPelayanan}
                          onChange={(e) => updateGeneral({ jenisPelayanan: e.target.value })}
                          className={`w-full h-10 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                    </div>

                    {renderAttendancePanel('Isi daftar hadir sejak awal ronde bila peserta sudah berkumpul.')}
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-3">
                    <div className={`rounded-xl border border-dashed p-3.5 ${isDark ? 'border-slate-700 bg-slate-900/40' : 'border-[#B8D4EE] bg-[#F7FBFF]'}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold inline-flex items-center gap-1.5">
                          <Camera className="w-4 h-4 text-[#0054A6] dark:text-sky-300" />
                          Dokumentasikan Temuan
                        </p>
                        <p className={`text-[11px] font-semibold ${subtleText}`}>
                          {findings.length}/{MAX_FINDINGS} temuan · {photos.length}/{MAX_PHOTOS} foto
                          {photos.length > 0 ? ` · ±${photosSizeMb.toFixed(1).replace('.', ',')} MB di perangkat` : ''}
                        </p>
                      </div>
                      <p className={`text-[11px] mt-1 ${subtleText}`}>
                        Ambil foto temuan seperti yang biasa dikirim ke grup WhatsApp, lalu ketuk kartunya untuk
                        menulis caption (mis. “Dinding retak”). Ceklis dan notulen tersusun otomatis dari caption.
                        Foto diperkecil otomatis (maks 1024px); tombol tambah temuan juga selalu tersedia di bilah bawah.
                      </p>
                      <div className="flex flex-wrap gap-2 mt-2.5">
                        <button
                          type="button"
                          onClick={() => photoInputRef.current?.click()}
                          className="min-h-[42px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Camera className="w-4 h-4" /> Ambil / Unggah Foto Temuan
                        </button>
                        <button
                          type="button"
                          onClick={addFindingWithoutPhoto}
                          className="min-h-[42px] px-4 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" /> Temuan Tanpa Foto
                        </button>
                      </div>
                      <input ref={photoInputRef} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => handlePhotoUpload(e.target.files)} />
                      {photos.length >= 40 && (
                        <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 mt-2">
                          Foto sudah {photos.length} dari maksimal {MAX_PHOTOS}. Bila penyimpanan browser penuh, draf
                          tetap tersimpan tanpa foto dengan peringatan — simpan ronde ini segera setelah selesai.
                        </p>
                      )}
                    </div>

                    {renderAttendancePanel('Peserta yang baru datang dapat ditambahkan kapan saja selama ronde berlangsung.')}

                    {findings.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5" aria-label="Ringkasan temuan per butir ceklis">
                        <span className={`text-[11px] font-bold ${subtleText}`}>
                          {findings.length} temuan · {findingItemSummary.items.length} butir ceklis terkait:
                        </span>
                        {findingItemSummary.items.slice(0, 6).map((item) => (
                          <span key={item.itemId} className={`text-[10px] font-semibold px-2 py-1 rounded-full ${isDark ? 'bg-amber-950/50 text-amber-200 border border-amber-800' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                            {item.label} ×{item.count}
                          </span>
                        ))}
                        {findingItemSummary.items.length > 6 && (
                          <span className={`text-[10px] font-semibold px-2 py-1 rounded-full ${isDark ? 'bg-slate-800 text-slate-200' : 'bg-[#EFF6FC] text-[#0054A6]'}`}>
                            +{findingItemSummary.items.length - 6} butir lain
                          </span>
                        )}
                        {findingItemSummary.general > 0 && (
                          <span className={`text-[10px] font-semibold px-2 py-1 rounded-full ${isDark ? 'bg-slate-800 text-slate-200' : 'bg-[#EFF6FC] text-[#0054A6]'}`}>
                            Temuan umum ×{findingItemSummary.general}
                          </span>
                        )}
                        {missingCaptionCount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const first = findings.find((f) => !f.caption.trim());
                              if (first) setExpandedFindingId(first.id);
                            }}
                            className="text-[10px] font-bold px-2 py-1 rounded-full bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 cursor-pointer"
                          >
                            {missingCaptionCount} belum ada caption — ketuk untuk mengisi
                          </button>
                        )}
                      </div>
                    )}

                    {findings.length === 0 ? (
                      <div className={`rounded-lg border p-4 text-xs ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#EDF3F9] bg-white'}`}>
                        <p className="font-semibold">Belum ada temuan.</p>
                        <p className={`mt-1 ${subtleText}`}>
                          Bila ronde tidak menemukan ketidaksesuaian, lanjutkan ke langkah 3 — ceklis akan tercatat sesuai
                          dan notulen menyatakan kondisi baik.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {findings.map((finding, idx) => {
                          const photo = finding.photoId ? photos.find((p) => p.id === finding.photoId) : undefined;
                          const matchedTpl = finding.checklistItemId ? FACILITY_TOUR_TEMPLATE_MAP[finding.checklistItemId] : undefined;
                          const expanded = expandedFindingId === finding.id;
                          const captionMissing = !finding.caption.trim();
                          return (
                            <article key={finding.id} className={`rounded-xl border overflow-hidden ${captionMissing ? 'border-red-300 dark:border-red-800' : isDark ? 'border-slate-800' : 'border-[#DCE7F3]'} ${isDark ? 'bg-slate-900/40' : 'bg-white'}`}>
                              <button
                                type="button"
                                onClick={() => setExpandedFindingId(expanded ? null : finding.id)}
                                aria-expanded={expanded}
                                className="w-full flex items-center gap-3 p-2.5 text-left cursor-pointer min-h-[64px]"
                              >
                                {photo ? (
                                  <img src={photo.dataUrl} alt={finding.caption || `Foto temuan ${idx + 1}`} className="w-14 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0" />
                                ) : (
                                  <span className={`w-14 h-14 rounded-lg border border-dashed flex items-center justify-center text-[10px] shrink-0 ${subtleText} ${isDark ? 'border-slate-700' : 'border-[#B8D4EE]'}`}>
                                    Tanpa foto
                                  </span>
                                )}
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-center gap-1.5">
                                    <span className={`text-[11px] font-bold ${subtleText}`}>Temuan {idx + 1}</span>
                                    {captionMissing && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300">
                                        Caption belum diisi
                                      </span>
                                    )}
                                  </span>
                                  <span className="block text-xs font-semibold leading-snug line-clamp-2">
                                    {finding.caption.trim() || 'Ketuk untuk menulis caption temuan'}
                                  </span>
                                  <span className={`block text-[11px] truncate ${subtleText}`}>
                                    {[finding.location || null, matchedTpl ? checklistItemLabel(finding.checklistItemId) : 'Temuan umum', finding.status || 'On Progress Perbaikan']
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </span>
                                </span>
                                <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''} ${subtleText}`} />
                              </button>
                              {expanded && (
                              <div className="px-3.5 pb-3.5 pt-1">
                              <div className="flex flex-col sm:flex-row gap-3.5">
                                <div className="shrink-0">
                                  {photo ? (
                                    <img src={photo.dataUrl} alt={finding.caption || `Foto temuan ${idx + 1}`} className="w-full sm:w-40 h-32 object-cover rounded-lg border border-slate-200 dark:border-slate-700" />
                                  ) : (
                                    <div className={`w-full sm:w-40 h-32 rounded-lg border border-dashed flex items-center justify-center text-[11px] ${subtleText} ${isDark ? 'border-slate-700' : 'border-[#B8D4EE]'}`}>
                                      Tanpa foto
                                    </div>
                                  )}
                                  <p className={`text-[11px] font-bold mt-1.5 ${subtleText}`}>Temuan {idx + 1}</p>
                                </div>
                                <div className="min-w-0 flex-1 space-y-2.5">
                                  <div>
                                    <label className={labelCls}>Caption Temuan *</label>
                                    <textarea
                                      value={finding.caption}
                                      onChange={(e) => updateFinding(finding.id, { caption: e.target.value })}
                                      rows={2}
                                      placeholder="Contoh: Dinding retak di dekat pintu lift bed"
                                      className={`w-full px-3 py-2 rounded-lg border text-xs outline-none resize-y ${inputSurface}`}
                                    />
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div>
                                      <label className={labelCls}>Lokasi Spesifik</label>
                                      <input
                                        type="text"
                                        value={finding.location}
                                        onChange={(e) => updateFinding(finding.id, { location: e.target.value })}
                                        placeholder="Contoh: Koridor depan Ruang RM"
                                        className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                                      />
                                    </div>
                                    <div>
                                      <label className={labelCls}>Butir Ceklis Terkait (otomatis)</label>
                                      <select
                                        value={finding.checklistItemId ?? ''}
                                        onChange={(e) => setFindingChecklistItem(finding.id, e.target.value)}
                                        className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                                      >
                                        <option value="">Temuan umum (di luar ceklis)</option>
                                        {FACILITY_TOUR_TEMPLATE_ITEMS.map((tpl) => (
                                          <option key={tpl.id} value={tpl.id}>
                                            {checklistItemLabel(tpl.id)}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>
                                  {matchedTpl && (
                                    <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                      Butir ceklis “{matchedTpl.groupTitle} — {matchedTpl.conditionLabel}” akan ditandai perlu tindak lanjut.
                                    </p>
                                  )}
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <div className="sm:col-span-1">
                                      <label className={labelCls}>Tindak Lanjut</label>
                                      <input
                                        type="text"
                                        value={finding.tindakLanjut ?? ''}
                                        onChange={(e) => updateFinding(finding.id, { tindakLanjut: e.target.value })}
                                        placeholder={finding.caption.trim() ? suggestTindakLanjut(finding) : 'Rencana perbaikan'}
                                        className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                                      />
                                    </div>
                                    <div>
                                      <label className={labelCls}>PIC</label>
                                      <input
                                        type="text"
                                        value={finding.pic ?? ''}
                                        onChange={(e) => updateFinding(finding.id, { pic: e.target.value })}
                                        placeholder="Penanggung jawab"
                                        className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                                      />
                                    </div>
                                    <div>
                                      <label className={labelCls}>Status</label>
                                      <select
                                        value={finding.status ?? 'On Progress Perbaikan'}
                                        onChange={(e) => updateFinding(finding.id, { status: e.target.value })}
                                        className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                                      >
                                        {RONDE_FINDING_STATUS_OPTIONS.map((status) => (
                                          <option key={status} value={status}>
                                            {status}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setDeleteFindingTarget(finding)}
                                      className="min-h-[34px] px-3 rounded-lg border border-red-200 text-red-600 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" /> Hapus Temuan
                                    </button>
                                  </div>
                                </div>
                              </div>
                              </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        { label: 'Temuan', value: String(findings.length) },
                        { label: 'Kepatuhan Ceklis', value: `${formCompliance.pct}%` },
                        { label: 'Butir Perlu Tindak Lanjut', value: String(formCompliance.nonCompliant) },
                        {
                          label: 'Peserta Hadir',
                          value: (() => {
                            const count = formData.daftarHadir?.attendees.filter((a) => a.namaLengkap.trim()).length ?? 0;
                            return count > 0 ? String(count) : 'Absensi basah';
                          })(),
                        },
                      ].map((item) => (
                        <div key={item.label} className={`rounded-lg border p-3 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#EDF3F9] bg-[#F7FBFF]'}`}>
                          <p className={`text-[11px] ${subtleText}`}>{item.label}</p>
                          <p className="font-mono text-lg font-bold tabular-nums">{item.value}</p>
                        </div>
                      ))}
                    </div>

                    <section>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <h4 className="text-sm font-bold inline-flex items-center gap-1.5">
                          <ListChecks className="w-4 h-4 text-[#0054A6] dark:text-sky-300" />
                          Ceklis Inspeksi Otomatis ({formData.docCode})
                        </h4>
                        <button
                          type="button"
                          onClick={() => setShowAllChecklist((v) => !v)}
                          className="min-h-[32px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
                        >
                          {showAllChecklist ? 'Tampilkan Butir Temuan Saja' : 'Tampilkan Semua 55 Butir'}
                        </button>
                      </div>
                      <p className={`text-[11px] mb-2 ${subtleText}`}>
                        Butir terkait temuan berwarna kuning dan ditandai perlu tindak lanjut. Butir tanpa temuan dianggap sesuai/baik.
                      </p>
                      {checklistPreviewRows.length === 0 ? (
                        <p className={`text-xs rounded-lg border p-3 ${isDark ? 'border-slate-800' : 'border-[#EDF3F9]'}`}>
                          <CheckCircle2 className="w-4 h-4 inline mr-1.5 text-emerald-500" />
                          Seluruh butir ceklis sesuai — tidak ada temuan.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse min-w-[816px] text-xs">
                            <colgroup>
                              <col className="w-16" />
                              <col className="w-[220px]" />
                              <col className="w-12" />
                              <col className="w-14" />
                              <col className="w-12" />
                              <col className="w-[170px]" />
                              <col className="w-[210px]" />
                            </colgroup>
                            <thead>
                              <tr className={isDark ? 'bg-slate-900 text-slate-300' : 'bg-[#F4F9FD] text-[#003B73]'}>
                                <th className={`py-2 px-3 leading-tight ${stickyNoHeadCls}`}>No</th>
                                <th className={`py-2 px-3 leading-tight break-words ${stickyKondisiHeadCls}`}>Kondisi / Uraian</th>
                                <th className="py-2 px-2 text-center leading-tight">Ya</th>
                                <th className="py-2 px-2 text-center leading-tight">Tidak</th>
                                <th className="py-2 px-2 text-center leading-tight">NA</th>
                                <th className="py-2 px-3 leading-tight break-words">Lokasi / Area</th>
                                <th className="py-2 px-3 leading-tight break-words">Keterangan</th>
                              </tr>
                            </thead>
                            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
                              {checklistPreviewRows.map(({ tpl, entry, ans, compliant }) => (
                                <tr key={tpl.id} className={!compliant ? (isDark ? 'bg-amber-950/30' : 'bg-amber-50') : ''}>
                                  <td className={`py-2 px-3 whitespace-nowrap ${stickyNoCellCls(compliant)}`}>{`${tpl.section}.${tpl.groupNo}${tpl.subCode ? ` ${tpl.subCode}` : ''}`}</td>
                                  <td className={`py-2 px-3 break-words ${stickyKondisiCellCls(compliant)}`}>{tpl.subCode ? `${tpl.groupTitle} — ${tpl.conditionLabel}` : tpl.conditionLabel}</td>
                                  <td className="py-2 px-2 text-center">{ans === 'Ya' ? '✓' : ''}</td>
                                  <td className="py-2 px-2 text-center">{ans === 'Tidak' ? '✓' : ''}</td>
                                  <td className="py-2 px-2 text-center">{ans === 'NA' ? '✓' : ''}</td>
                                  <td className="py-2 px-3">{entry?.lokasiArea && entry.lokasiArea !== formData.gambaranUmum.namaSatkerRuangan ? entry.lokasiArea : ''}</td>
                                  <td className="py-2 px-3">{entry?.keterangan || ''}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>

                    <section>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <h4 className="text-sm font-bold inline-flex items-center gap-1.5">
                          <FileText className="w-4 h-4 text-[#0054A6] dark:text-sky-300" />
                          Notulen Otomatis ({formData.notulen?.docCode})
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={regenerateNotulen} className="min-h-[32px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold cursor-pointer">
                            Susun Ulang dari Temuan
                          </button>
                        </div>
                      </div>
                      <p className={`text-[11px] mb-2 ${subtleText}`}>
                        Notulen tercetak sebagai tabel 5 topik pengawasan program MFK (a–e) seperti formulir contoh.
                        Isi tiap topik tersusun otomatis dari temuan dan dapat diedit sebelum disimpan/di-export.
                        {formData.notulenEditedManually ? ' Notulen ini sudah diedit manual dan tidak ditimpa otomatis.' : ''}
                      </p>
                      {notulenMessage && <p className={`text-[11px] mb-2 ${subtleText}`}>{notulenMessage}</p>}
                      {!notulenUsesMfkTopics(formData.notulen) && (
                        <>
                          <label className={labelCls}>Isi Notulen</label>
                          <textarea
                            value={formData.notulen?.isiNotulen ?? buildAutoNotulenText(findings, formData)}
                            onChange={(e) => updateNotulenText(e.target.value)}
                            rows={8}
                            className={`w-full px-3 py-2 rounded-lg border text-xs outline-none resize-y ${inputSurface}`}
                          />
                        </>
                      )}
                      <div className="mt-3">
                        {notulenUsesMfkTopics(formData.notulen) ? (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                              <p className="text-xs font-bold">Topik Pengawasan Program MFK</p>
                              <button
                                type="button"
                                onClick={hideMfkTopics}
                                className="min-h-[32px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
                              >
                                Sembunyikan Topik MFK
                              </button>
                            </div>
                            <div className="space-y-3">
                              {(formData.notulen?.rows ?? []).map((row) => (
                          <div key={row.id} className={`rounded-lg border p-3 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#EDF3F9] bg-[#F7FBFF]'}`}>
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-bold">
                                {row.no}. {row.topikIssue}
                              </p>
                              <button
                                type="button"
                                onClick={() => removeMfkTopic(row.no)}
                                className="shrink-0 min-h-[28px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
                              >
                                Hapus Topik
                              </button>
                            </div>
                            <label className={labelCls}>Keterangan / Action Plan</label>
                            <textarea
                              value={row.keteranganActionPlan}
                              onChange={(e) => updateNotulenRow(row.no, { keteranganActionPlan: e.target.value })}
                              rows={4}
                              className={`w-full px-3 py-2 rounded-lg border text-xs outline-none resize-y ${inputSurface}`}
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2">
                              <div>
                                <label className={labelCls}>PIC</label>
                                <textarea
                                  value={row.pic}
                                  onChange={(e) => updateNotulenRow(row.no, { pic: e.target.value })}
                                  rows={2}
                                  className={`w-full px-3 py-2 rounded-lg border text-xs outline-none resize-y ${inputSurface}`}
                                />
                              </div>
                              <div>
                                <label className={labelCls}>Keterangan Status</label>
                                <input
                                  type="text"
                                  value={row.ket}
                                  onChange={(e) => updateNotulenRow(row.no, { ket: e.target.value })}
                                  className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                            </div>
                            {MFK_MINUTES_DEFAULT_TOPICS.some(
                              (t) => !(formData.notulen?.rows ?? []).some((r) => r.no === t.no)
                            ) && (
                              <div className="flex flex-wrap items-center gap-2 mt-3">
                                <select
                                  value={mfkTopicToAdd}
                                  onChange={(e) => setMfkTopicToAdd(e.target.value)}
                                  className={`h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                                  aria-label="Pilih topik MFK yang mau ditambahkan"
                                >
                                  <option value="">Pilih topik MFK…</option>
                                  {MFK_MINUTES_DEFAULT_TOPICS.filter(
                                    (t) => !(formData.notulen?.rows ?? []).some((r) => r.no === t.no)
                                  ).map((t) => (
                                    <option key={t.no} value={t.no}>
                                      {t.no}. {t.topikIssue}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  disabled={!mfkTopicToAdd}
                                  onClick={() => {
                                    addMfkTopic(Number(mfkTopicToAdd));
                                    setMfkTopicToAdd('');
                                  }}
                                  className="min-h-[36px] px-3 rounded-lg border border-[#0054A6]/40 text-[#0054A6] dark:text-sky-300 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  Tambah Topik
                                </button>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className={`rounded-lg border p-3 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#EDF3F9] bg-[#F7FBFF]'}`}>
                            <p className={`text-[11px] mb-2 ${subtleText}`}>
                              Topik pengawasan program MFK 1–5 bersifat opsional dan tidak ditampilkan secara bawaan. Tambahkan bila HSE memerlukannya; topik yang ditambahkan ikut tampil pada PDF gabungan.
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                value={mfkTopicToAdd}
                                onChange={(e) => setMfkTopicToAdd(e.target.value)}
                                className={`h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                                aria-label="Pilih topik MFK yang mau ditambahkan"
                              >
                                <option value="">Pilih topik MFK…</option>
                                {MFK_MINUTES_DEFAULT_TOPICS.map((t) => (
                                  <option key={t.no} value={t.no}>
                                    {t.no}. {t.topikIssue}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!mfkTopicToAdd}
                                onClick={() => {
                                  addMfkTopic(Number(mfkTopicToAdd));
                                  setMfkTopicToAdd('');
                                }}
                                className="min-h-[36px] px-3 rounded-lg border border-[#0054A6]/40 text-[#0054A6] dark:text-sky-300 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                Tambah Topik MFK
                              </button>
                              <button
                                type="button"
                                onClick={addAllMfkTopics}
                                className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
                              >
                                Tambah Semua Topik 1–5
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </section>

                    <section>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <h4 className="text-sm font-bold inline-flex items-center gap-1.5">
                          <Users className="w-4 h-4 text-[#0054A6] dark:text-sky-300" />
                          Daftar Hadir ({formData.daftarHadir?.docCode}) — Opsional
                        </h4>
                        <button type="button" onClick={addAttendee} className="min-h-[34px] px-3 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                          <Plus className="w-3.5 h-3.5" /> Tambah Peserta
                        </button>
                      </div>
                      {renderAttendanceEditor()}
                    </section>

                    <section>
                      <h4 className="text-sm font-bold mb-2">Kolase Dokumentasi</h4>
                      {photos.length === 0 ? (
                        <p className={`text-xs ${subtleText}`}>Tidak ada foto pada ronde ini.</p>
                      ) : (
                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                          {findings
                            .filter((f) => f.photoId)
                            .map((f) => {
                              const photo = photos.find((p) => p.id === f.photoId);
                              if (!photo) return null;
                              return (
                                <figure key={f.id} className={`rounded-lg border overflow-hidden ${isDark ? 'border-slate-800' : 'border-[#EDF3F9]'}`}>
                                  <img src={photo.dataUrl} alt={f.caption} className="w-full h-28 object-cover" />
                                  <figcaption className="p-2 text-[11px]">
                                    <span className="font-semibold">{f.caption || 'Tanpa caption'}</span>
                                    {f.location ? <span className={subtleText}> — {f.location}</span> : null}
                                  </figcaption>
                                </figure>
                              );
                            })}
                        </div>
                      )}
                    </section>

                    <section>
                      <h4 className="text-sm font-bold mb-1">Penandatangan Notulen — Pembuat Ceklis</h4>
                      <p className={`text-[11px] mb-2 ${subtleText}`}>
                        Nama Pembuat Ceklis diisi sebelum ronde disimpan/dikirim. Tanda tangan digitalnya tampil pada
                        dokumen export; penandatangan lain: Unit Head FMS (Selamet Efendi), Unit Head GA (Uly Puspita Sari), dan Unit Head HSE (Dedi Handoko). Bila belum ditandatangani, slotnya tampil
                        sebagai garis kosong untuk tanda tangan basah.
                      </p>
                      <label className={labelCls}>Nama Pembuat Ceklis</label>
                      <input
                        type="text"
                        value={formData.pembuatCeklis ?? ''}
                        onChange={(e) => {
                          markDraftTouched();
                          setFormData((prev) => ({ ...prev, pembuatCeklis: e.target.value }));
                        }}
                        placeholder="Nama pembuat ceklis"
                        className={`w-full px-3 py-2 rounded-lg border text-xs outline-none mb-3 ${inputSurface}`}
                      />
                      <PembuatCeklisSignaturePad
                        value={formData.pembuatCeklisSignature}
                        onChange={(dataUrl) => {
                          markDraftTouched();
                          setFormData((prev) => ({ ...prev, pembuatCeklisSignature: dataUrl }));
                        }}
                        isDark={isDark}
                      />
                    </section>
                  </div>
                )}
              </div>

              <div className={`sticky bottom-0 px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-2 ${isDark ? 'bg-[#0F1E34] border-slate-800' : 'bg-white border-[#EDF3F9]'}`}>
                <button
                  type="button"
                  onClick={() => (step > 1 ? setStep((step - 1) as Step) : setFormOpen(false))}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {step > 1 ? 'Kembali' : 'Batal'}
                </button>
                <div className="flex flex-wrap gap-2">
                  {step === 2 && (
                    <>
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="min-h-[40px] px-3.5 rounded-lg border border-[#0054A6]/40 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-4 h-4" /> Foto Temuan
                      </button>
                      <button
                        type="button"
                        onClick={addFindingWithoutPhoto}
                        className="min-h-[40px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" /> Temuan
                      </button>
                    </>
                  )}
                  {step < 3 ? (
                    <button
                      type="button"
                      onClick={() => goToStep((step + 1) as Step)}
                      className="min-h-[40px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
                    >
                      {step === 1 ? 'Lanjut: Dokumentasikan Temuan' : 'Lanjut: Lihat Dokumen Otomatis'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="min-h-[40px] px-4 rounded-lg border border-[#0054A6]/40 text-[#0054A6] dark:text-sky-300 text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {submitting ? 'Menyimpan...' : editingRecordId ? 'Simpan Perubahan' : 'Simpan Ronde'}
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={(e) => handleSubmit(e as unknown as FormEvent, true)}
                        className="min-h-[40px] px-5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <FileDown className="w-4 h-4" />
                        {editingRecordId ? 'Simpan Perubahan & Export PDF' : 'Simpan & Export PDF Gabungan'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </form>
          </div>
        )}

        {/* ===== Modal detail ===== */}
        {inspectRecord && inspectData && inspectCompliance && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={`Dokumen ronde fasilitas ${inspectRecord.code}`}>
            <div className={`w-full max-w-5xl max-h-[96dvh] sm:max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border shadow-2xl ${cardSurface}`}>
              <div className={`sticky top-0 z-10 px-5 py-4 border-b flex items-start justify-between gap-3 ${isDark ? 'bg-[#0F1E34] border-slate-800' : 'bg-white border-[#EDF3F9]'}`}>
                <div className="min-w-0">
                  <h3 className="text-base font-bold truncate">
                    {inspectRecord.code} — {inspectData.gambaranUmum.namaSatkerRuangan}
                  </h3>
                  <p className={`text-xs mt-0.5 ${subtleText}`}>
                    {formatDateId(inspectData.gambaranUmum.tanggalInspeksi || inspectRecord.date)} · {inspectFindings.length} temuan · Kepatuhan {inspectCompliance.compliant}/{inspectCompliance.applicable} ({inspectCompliance.pct}%) · Status {inspectRecord.status}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {([
                      { id: 'temuan' as DetailTab, label: 'Temuan' },
                      { id: 'ceklis' as DetailTab, label: 'Ceklis' },
                      { id: 'notulen' as DetailTab, label: 'Notulen & Daftar Hadir' },
                      { id: 'dokumentasi' as DetailTab, label: 'Dokumentasi' },
                    ]).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDetailTab(tab.id)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                          detailTab === tab.id ? 'bg-[#0054A6] text-white' : isDark ? 'bg-slate-800 text-slate-200' : 'bg-[#EFF6FC] text-[#0054A6] border border-[#B8D4EE]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
                <button type="button" onClick={() => setInspectRecord(null)} aria-label="Tutup" className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-300 dark:border-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-5 py-4 space-y-5">
                {detailTab === 'temuan' && (
                  <div className="space-y-3">
                    {detailFindingDeleteError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-800 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300" role="alert">
                        {detailFindingDeleteError}
                      </div>
                    )}
                    {inspectFindings.length === 0 ? (
                      <p className={`text-xs ${subtleText}`}>Ronde ini tidak mencatat temuan — seluruh butir ceklis sesuai.</p>
                    ) : (
                      inspectFindings.map((f, i) => {
                        const photo = f.photoId ? inspectData.documentationPhotos?.find((p) => p.id === f.photoId) : undefined;
                        const expanded = detailExpandedFindingId === f.id;
                        return (
                          <article key={f.id} className={`rounded-xl border overflow-hidden ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#DCE7F3] bg-white'}`}>
                            <button
                              type="button"
                              onClick={() => setDetailExpandedFindingId(expanded ? null : f.id)}
                              aria-expanded={expanded}
                              className="w-full flex items-center gap-3 p-2.5 text-left cursor-pointer min-h-[64px]"
                            >
                              {photo ? (
                                <img src={photo.dataUrl} alt={f.caption} className="w-14 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0" />
                              ) : (
                                <span className={`w-14 h-14 rounded-lg border border-dashed flex items-center justify-center text-[10px] shrink-0 ${subtleText} ${isDark ? 'border-slate-700' : 'border-[#B8D4EE]'}`}>
                                  Tanpa foto
                                </span>
                              )}
                              <span className="min-w-0 flex-1">
                                <span className="block text-xs font-bold leading-snug line-clamp-2">
                                  {i + 1}. {f.caption}
                                </span>
                                <span className={`block text-[11px] truncate ${subtleText}`}>
                                  {f.location || inspectData.gambaranUmum.namaSatkerRuangan} · {checklistItemLabel(f.checklistItemId)} · {f.status || 'On Progress Perbaikan'}
                                </span>
                              </span>
                              <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''} ${subtleText}`} />
                            </button>
                            {expanded && (
                              <div className="px-3.5 pb-3.5 pt-1 flex flex-col sm:flex-row gap-3.5">
                                {photo && <img src={photo.dataUrl} alt={f.caption} className="w-full sm:w-44 h-32 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0" />}
                                <div className="min-w-0">
                                  <p className={`text-xs ${subtleText}`}>
                                    Lokasi: {f.location || inspectData.gambaranUmum.namaSatkerRuangan} · {checklistItemLabel(f.checklistItemId)}
                                  </p>
                                  {f.tindakLanjut && <p className="text-xs mt-1">Tindak lanjut: {f.tindakLanjut}</p>}
                                  <p className={`text-[11px] mt-1 ${subtleText}`}>
                                    PIC: {f.pic || '-'} · Status: {f.status || 'On Progress Perbaikan'}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteDetailFindingTarget(f)}
                                    className="mt-2.5 min-h-[34px] px-3 rounded-lg border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Hapus Temuan
                                  </button>
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      })
                    )}
                  </div>
                )}

                {detailTab === 'ceklis' && renderChecklistTable(inspectData)}

                {detailTab === 'notulen' && (
                  <div className="space-y-5">
                    <section>
                      <h4 className="text-sm font-bold mb-2">Notulen ({inspectData.notulen?.docCode})</h4>
                      <p className={`text-[11px] mb-2 ${subtleText}`}>
                        Teks notulen dapat disesuaikan di sini sebelum mengunduh PDF gabungan. Penyesuaian pada pratinjau ini
                        hanya berlaku untuk berkas PDF yang diunduh; data tersimpan tidak berubah.
                      </p>
                      <label className={labelCls}>Isi Notulen</label>
                      <textarea
                        value={
                          (detailNotulenDraft ?? inspectData).notulen?.isiNotulen ??
                          buildAutoNotulenText(inspectFindings, inspectData)
                        }
                        onChange={(e) => {
                          const base = detailNotulenDraft ?? inspectData;
                          setDetailNotulenDraft({
                            ...base,
                            notulen: base.notulen ? { ...base.notulen, isiNotulen: e.target.value } : base.notulen,
                          });
                        }}
                        rows={8}
                        className={`w-full px-3 py-2 rounded-lg border text-xs outline-none resize-y ${inputSurface}`}
                      />
                      {notulenUsesMfkTopics((detailNotulenDraft ?? inspectData).notulen) && (
                        <p className="text-xs font-bold mt-4 mb-2">Topik Pengawasan Program MFK</p>
                      )}
                      <div className="space-y-3">
                        {(notulenUsesMfkTopics((detailNotulenDraft ?? inspectData).notulen)
                          ? (detailNotulenDraft ?? inspectData).notulen?.rows ?? []
                          : []
                        ).map((row) => (
                          <div key={row.id} className={`rounded-lg border p-3 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#EDF3F9] bg-[#F7FBFF]'}`}>
                            <p className="text-xs font-bold">
                              {row.no}. {row.topikIssue}
                            </p>
                            <textarea
                              value={row.keteranganActionPlan}
                              onChange={(e) => {
                                const base = detailNotulenDraft ?? inspectData;
                                setDetailNotulenDraft({
                                  ...base,
                                  notulen: base.notulen
                                    ? { ...base.notulen, rows: base.notulen.rows.map((r) => (r.no === row.no ? { ...r, keteranganActionPlan: e.target.value } : r)) }
                                    : base.notulen,
                                });
                              }}
                              rows={4}
                              className={`w-full px-3 py-2 rounded-lg border text-xs outline-none resize-y mt-2 ${inputSurface}`}
                            />
                            <p className={`text-[11px] mt-1.5 ${subtleText}`}>
                              PIC: {row.pic.replace(/\n/g, ', ')} · Ket: {row.ket}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                    <section>
                      <h4 className="text-sm font-bold mb-2">Daftar Hadir ({inspectData.daftarHadir?.docCode})</h4>
                      {(inspectData.daftarHadir?.attendees ?? []).filter((a) => a.namaLengkap.trim()).length === 0 ? (
                        <p className={`text-xs rounded-lg border p-3 ${isDark ? 'border-slate-800' : 'border-[#EDF3F9]'}`}>
                          Absensi dilakukan secara basah (hard copy). Halaman daftar hadir pada
                          PDF gabungan tercetak kosong (25 baris) untuk diisi dan ditandatangani basah.
                        </p>
                      ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[620px] text-xs">
                          <thead>
                            <tr className={isDark ? 'bg-slate-900/70 text-slate-300' : 'bg-[#F4F9FD] text-[#003B73]'}>
                              <th className="py-2 px-3">No</th>
                              <th className="py-2 px-3">Nama Lengkap</th>
                              <th className="py-2 px-3">Posisi / Jabatan</th>
                              <th className="py-2 px-3">Divisi</th>
                              <th className="py-2 px-3">Jam Hadir</th>
                            </tr>
                          </thead>
                          <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
                            {(inspectData.daftarHadir?.attendees ?? [])
                              .filter((a) => a.namaLengkap.trim())
                              .map((a, i) => (
                                <tr key={a.id}>
                                  <td className="py-2 px-3">{i + 1}</td>
                                  <td className="py-2 px-3 font-semibold">{a.namaLengkap}</td>
                                  <td className="py-2 px-3">{a.posisiJabatan || '-'}</td>
                                  <td className="py-2 px-3">{a.divisiDepartemen || '-'}</td>
                                  <td className="py-2 px-3">{a.jamHadir || '-'}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                      )}
                    </section>
                  </div>
                )}

                {detailTab === 'dokumentasi' && (
                  <div>
                    {(inspectData.documentationPhotos ?? []).length === 0 ? (
                      <p className={`text-xs ${subtleText}`}>Tidak ada foto dokumentasi pada ronde ini.</p>
                    ) : (
                      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                        {(inspectData.documentationPhotos ?? []).map((photo, i) => (
                          <figure key={photo.id} className={`rounded-lg border overflow-hidden ${isDark ? 'border-slate-800' : 'border-[#EDF3F9]'}`}>
                            <img src={photo.dataUrl} alt={photo.caption || `Dokumentasi ${i + 1}`} className="w-full h-36 object-cover" />
                            <figcaption className="p-2.5 text-[11px]">
                              <span className="font-semibold">{photo.caption || 'Dokumentasi ronde fasilitas'}</span>
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {canVerify && (
                  <section className={`rounded-xl border p-4 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#DCE7F3] bg-[#F7FBFF]'}`}>
                    <h4 className="text-sm font-bold">Verifikasi Ronde</h4>
                    {inspectRecord.verifiedBy && (
                      <p className={`text-[11px] mt-1 ${subtleText}`}>
                        Terakhir diverifikasi oleh {inspectRecord.verifiedBy}
                        {inspectRecord.verificationNote ? ` — ${inspectRecord.verificationNote}` : ''}
                      </p>
                    )}
                    <textarea
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      rows={2}
                      placeholder="Catatan verifikasi (opsional)"
                      className={`w-full px-3 py-2 rounded-lg border text-xs outline-none resize-y mt-2 ${inputSurface}`}
                    />
                    <div className="flex flex-wrap gap-2 mt-3">
                      <button type="button" disabled={verifying} onClick={() => handleVerify('Perlu Tindak Lanjut')} className="min-h-[38px] px-4 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-60">
                        Tandai Perlu Tindak Lanjut
                      </button>
                      <button type="button" disabled={verifying} onClick={() => handleVerify('Sesuai')} className="min-h-[38px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold cursor-pointer disabled:opacity-60">
                        Tandai Sesuai
                      </button>
                    </div>
                  </section>
                )}
              </div>

              <div className={`sticky bottom-0 px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-2 ${isDark ? 'bg-[#0F1E34] border-slate-800' : 'bg-white border-[#EDF3F9]'}`}>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setInspectRecord(null)} className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                    Tutup
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(inspectRecord)}
                    className="min-h-[40px] px-4 rounded-lg border border-[#00A651]/40 dark:border-emerald-500/40 text-[#008C44] dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" /> Edit Ronde
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteRoundTarget(inspectRecord)}
                    className="min-h-[40px] px-4 rounded-lg border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" /> Hapus Ronde
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenPrintReport(buildFacilityTourDetailReport(inspectRecord, user.name))}
                    className="min-h-[40px] px-4 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" /> Pratinjau &amp; Export
                  </button>
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={() => exportPdfForData(detailNotulenDraft ?? inspectData, inspectRecord.code, inspectRecord.status)}
                    className="min-h-[40px] px-5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {exportingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                    Export PDF Gabungan
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===== Pop-up peringatan hapus data ===== */}
        <ConfirmDeleteModal
          open={deleteRoundTarget !== null}
          itemName={deleteRoundTarget ? roundDeleteName(deleteRoundTarget) : ''}
          itemDetail={deleteRoundTarget ? roundDeleteDetail(deleteRoundTarget) : undefined}
          deleting={deletingRound}
          onCancel={() => setDeleteRoundTarget(null)}
          onConfirm={handleConfirmDeleteRound}
        />
        <ConfirmDeleteModal
          open={deleteFindingTarget !== null}
          itemName={deleteFindingTarget ? deleteFindingTarget.caption.trim() || 'Temuan tanpa caption' : ''}
          itemDetail={
            deleteFindingTarget
              ? `${deleteFindingTarget.location || formData.gambaranUmum.namaSatkerRuangan}${deleteFindingTarget.photoId ? ' · foto temuan ikut terhapus' : ''}`
              : undefined
          }
          onCancel={() => setDeleteFindingTarget(null)}
          onConfirm={handleConfirmDeleteFinding}
        />
        <ConfirmDeleteModal
          open={deleteDetailFindingTarget !== null}
          itemName={deleteDetailFindingTarget ? deleteDetailFindingTarget.caption.trim() || 'Temuan tanpa caption' : ''}
          itemDetail={
            deleteDetailFindingTarget
              ? `${deleteDetailFindingTarget.location || inspectData?.gambaranUmum.namaSatkerRuangan || ''}${deleteDetailFindingTarget.photoId ? ' · foto temuan ikut terhapus' : ''} · ceklis dan notulen ronde disesuaikan ulang`
              : undefined
          }
          deleting={deletingDetailFinding}
          onCancel={() => setDeleteDetailFindingTarget(null)}
          onConfirm={handleConfirmDeleteDetailFinding}
        />
        <ConfirmDeleteModal
          open={editDraftDeleteTarget !== null}
          itemName={
            editDraftDeleteTarget
              ? `Draf edit ronde ${editDraftDeleteTarget.editingRecordCode ?? ''}`
              : 'Draf edit ronde'
          }
          itemDetail={
            editDraftDeleteTarget
              ? `${editDraftDeleteTarget.formData.gambaranUmum.namaSatkerRuangan} · ${formatDateId(editDraftDeleteTarget.formData.gambaranUmum.tanggalInspeksi)} · ${(editDraftDeleteTarget.formData.findings ?? []).length} temuan · perubahan edit yang belum tersimpan akan hilang, data ronde tersimpan tidak berubah`
              : undefined
          }
          onCancel={() => setEditDraftDeleteTarget(null)}
          onConfirm={() => {
            if (editDraftDeleteTarget?.editingRecordId) discardEditDraft(editDraftDeleteTarget.editingRecordId);
            setEditDraftDeleteTarget(null);
          }}
        />
        <ConfirmDeleteModal
          open={draftDeleteMode !== null}
          itemName={
            savedDraft
              ? `Draf ronde ${savedDraft.formData.gambaranUmum.namaSatkerRuangan || 'belum dipilih lantainya'}`
              : 'Draf ronde'
          }
          itemDetail={
            savedDraft
              ? `${formatDateId(savedDraft.formData.gambaranUmum.tanggalInspeksi)} · ${(savedDraft.formData.findings ?? []).length} temuan · tersimpan otomatis ${formatDraftTime(savedDraft.savedAt)}`
              : undefined
          }
          onCancel={() => setDraftDeleteMode(null)}
          onConfirm={() => {
            const mode = draftDeleteMode;
            setDraftDeleteMode(null);
            discardDraft();
            if (mode === 'create') startNewRound();
          }}
        />
      </div>
    );
  }
);
