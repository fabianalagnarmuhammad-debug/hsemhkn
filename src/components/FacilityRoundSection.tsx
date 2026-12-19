import { getDynamicChecklistYears, replaceIsoDateYear } from '../utils/checklistPeriod';
import {
  Fragment,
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
  ClipboardCheck,
  Download,
  Eye,
  FileDown,
  FileText,
  ListChecks,
  Loader2,
  MapPin,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  FACILITY_TOUR_ATTENDANCE_DOC_CODE,
  FACILITY_TOUR_DOC_CODE,
  FACILITY_TOUR_MINUTES_DOC_CODE,
  FACILITY_TOUR_SECTIONS,
  FACILITY_TOUR_TEMPLATE_ITEMS,
  buildChecklistItemsFromFacilityTour,
  computeFacilityTourCompliance,
  createDefaultFacilityTourData,
  isFacilityTourAnswerCompliant,
  resolveFacilityTourData,
  type FacilityTourSectionId,
} from '../data/facilityTourConfig';
import {
  RONDE_FASILITAS_SUBCATEGORY,
  SAFETY_LOCATIONS,
  isRondeFasilitasRecord,
} from '../data/workSafetyConfig';
import type {
  FacilityTourAnswer,
  FacilityTourFormData,
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import {
  buildFacilityTourDetailReport,
  buildFacilityTourRekapReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export interface FacilityRoundSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface FacilityRoundSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type FormTab = 'photo' | 'checklist' | 'findings' | 'attendance' | 'minutes';
type DetailTab = 'checklist' | 'findings' | 'attendance' | 'minutes';

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

interface PhotoChecklistUpdate {
  itemId: string;
  section: 'A' | 'B' | 'C' | 'D';
  itemLabel: string;
  isCompliant: boolean;
  answer: 'Ya' | 'Tidak';
  lokasiArea: string;
  keterangan: string;
}

interface PhotoNotulenUpdate {
  rowNo: number;
  actionPlanText: string;
  pic: string;
  statusKet: string;
}

interface FacilityPhotoAnalysisResult {
  photoCaption: string;
  detectedArea: string;
  hasFinding: boolean;
  severity: 'Rendah' | 'Sedang' | 'Tinggi';
  findingSummary: string;
  recommendedAction: string;
  suggestedPic: string;
  checklistUpdates: PhotoChecklistUpdate[];
  notulenUpdates: PhotoNotulenUpdate[];
}

interface FieldPhotoEntry {
  id: string;
  fileName: string;
  dataUrl: string;
  specificLocation: string;
  officerNote: string;
  status: 'needs_caption' | 'manual' | 'analyzing' | 'done' | 'error';
  error?: string;
  analysis?: FacilityPhotoAnalysisResult;
  appliedFindingText?: string;
}

async function compressFieldPhotoToDataUrl(file: File, maxDim = 1280, quality = 0.82): Promise<string> {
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
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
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

function formatDateSlash(isoDate?: string): string {
  if (!isoDate) return '-';
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export const FacilityRoundSection = forwardRef<
  FacilityRoundSectionHandle,
  FacilityRoundSectionProps
>(function FacilityRoundSection(
  { user, theme, records, onCreateRecord, onVerifyRecord, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  const scopedRecords = useMemo(
    () =>
      records
        .filter(isRondeFasilitasRecord)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );

  const [statusFilter, setStatusFilter] = useState<'ALL' | RecordStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Create Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [formTab, setFormTab] = useState<FormTab>('photo');
  const [sectionFilter, setSectionFilter] = useState<'ALL' | FacilityTourSectionId>('ALL');
  const [formData, setFormData] = useState<FacilityTourFormData>(() =>
    createDefaultFacilityTourData('Lantai Basement', new Date().toISOString().slice(0, 10), user.name)
  );
  const [newFindingText, setNewFindingText] = useState('');
  const [bulkFindingsText, setBulkFindingsText] = useState('');
  const [bulkPasteOpen, setBulkPasteOpen] = useState(false);
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldPhotos, setFieldPhotos] = useState<FieldPhotoEntry[]>([]);
  const [autoAiOnPhoto, setAutoAiOnPhoto] = useState(true);
  const [photoLocationHint, setPhotoLocationHint] = useState('');
  const [photoNoteHint, setPhotoNoteHint] = useState('');
  // Unified & per-tab AI Assistant state for Ronde Fasilitas
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false);
  const [aiAssistantInput, setAiAssistantInput] = useState('');
  const [aiAssistantLoading, setAiAssistantLoading] = useState(false);
  const [aiAssistantBanner, setAiAssistantBanner] = useState<{
    tone: 'success' | 'error';
    text: string;
    checklistCount?: number;
    findingsCount?: number;
    notulenCount?: number;
  } | null>(null);
  const [aiUndoSnapshot, setAiUndoSnapshot] = useState<FacilityTourFormData | null>(null);

  const [aiChecklistOpen, setAiChecklistOpen] = useState(false);
  const [aiChecklistNotes, setAiChecklistNotes] = useState('');
  const [aiChecklistLoading, setAiChecklistLoading] = useState(false);
  const [aiRefineNotesLoading, setAiRefineNotesLoading] = useState(false);
  const [refiningChecklistItemId, setRefiningChecklistItemId] = useState<string | null>(null);
  const [aiChecklistBanner, setAiChecklistBanner] = useState<{
    tone: 'success' | 'error';
    text: string;
    items?: PhotoChecklistUpdate[];
  } | null>(null);

  const [aiFindingsLoading, setAiFindingsLoading] = useState(false);
  const [aiFindingsBanner, setAiFindingsBanner] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const [aiNotulenOpen, setAiNotulenOpen] = useState(false);
  const [aiNotulenInstruction, setAiNotulenInstruction] = useState('');
  const [aiNotulenLoading, setAiNotulenLoading] = useState(false);
  const [refiningNotulenRowNo, setRefiningNotulenRowNo] = useState<number | null>(null);
  const [aiNotulenBanner, setAiNotulenBanner] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const cameraCaptureInputRef = useRef<HTMLInputElement | null>(null);
  const multiPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // Detail Modal state
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('checklist');
  const [detailSectionFilter, setDetailSectionFilter] = useState<
    'ALL' | 'FINDINGS_ONLY' | FacilityTourSectionId
  >('ALL');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedRecords.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      if (!q) return true;
      const ft = resolveFacilityTourData(rec);
      return [
        rec.code,
        rec.title,
        rec.location,
        rec.pic,
        ft.gambaranUmum.namaSatkerRuangan,
        ft.gambaranUmum.jenisPelayanan,
        ft.gambaranUmum.pelaksanaInspeksi,
        rec.notes ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [scopedRecords, statusFilter, searchQuery]);

  const kpis = useMemo(() => {
    const total = scopedRecords.length;
    const compliantCount = scopedRecords.filter(
      (r) => r.status === 'Sesuai' || r.status === 'Selesai'
    ).length;
    let pctSum = 0;
    let totalFindings = 0;
    for (const rec of scopedRecords) {
      const ft = resolveFacilityTourData(rec);
      const comp = computeFacilityTourCompliance(ft.items);
      pctSum += comp.pct;
      totalFindings += comp.nonCompliant + ft.temuanLainnya.length;
    }
    const avgPct = total > 0 ? Math.round(pctSum / total) : 100;
    return { total, compliantCount, avgPct, totalFindings };
  }, [scopedRecords]);

  const formCompliance = useMemo(
    () => computeFacilityTourCompliance(formData.items),
    [formData.items]
  );

  const openCreateModal = () => {
    const today = new Date().toISOString().slice(0, 10);
    setFormData(createDefaultFacilityTourData('Lantai Basement', today, user.name));
    setFormTab('photo');
    setSectionFilter('ALL');
    setNewFindingText('');
    setBulkFindingsText('');
    setBulkPasteOpen(false);
    setAttachment(undefined);
    setFieldPhotos([]);
    setAutoAiOnPhoto(true);
    setPhotoLocationHint('');
    setPhotoNoteHint('');
    setAiAssistantOpen(false);
    setAiAssistantInput('');
    setAiAssistantBanner(null);
    setAiUndoSnapshot(null);
    setAiChecklistOpen(false);
    setAiChecklistNotes('');
    setAiChecklistBanner(null);
    setAiFindingsBanner(null);
    setAiNotulenOpen(false);
    setAiNotulenInstruction('');
    setAiNotulenBanner(null);
    setFormError('');
    setFormOpen(true);
  };

  const openExportReport = () => {
    onOpenPrintReport(buildFacilityTourRekapReport(filteredRecords, user.name));
  };

  useImperativeHandle(ref, () => ({
    openCreateModal,
    openExportReport,
  }));

  const updateGeneral = (patch: Partial<FacilityTourFormData['gambaranUmum']>) => {
    setFormData((prev) => {
      const nextGeneral = { ...prev.gambaranUmum, ...patch };
      const nextAttendance = prev.daftarHadir
        ? {
            ...prev.daftarHadir,
            ...(patch.tanggalInspeksi ? { tanggal: patch.tanggalInspeksi } : {}),
            ...(patch.namaSatkerRuangan ? { tempat: patch.namaSatkerRuangan } : {}),
          }
        : prev.daftarHadir;
      const nextMinutes = prev.notulen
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
        : prev.notulen;
      return {
        ...prev,
        gambaranUmum: nextGeneral,
        daftarHadir: nextAttendance,
        notulen: nextMinutes,
      };
    });
  };

  const updateCheckItem = (
    itemId: string,
    patch: Partial<{ answer: FacilityTourAnswer; lokasiArea: string; keterangan: string }>
  ) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    }));
  };

  const applyLocationToAllRows = () => {
    const loc = formData.gambaranUmum.namaSatkerRuangan.trim();
    if (!loc) return;
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item) => ({ ...item, lokasiArea: loc })),
    }));
  };

  const setAllCompliant = () => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        const tpl = FACILITY_TOUR_TEMPLATE_ITEMS.find((t) => t.id === item.id);
        return {
          ...item,
          answer: tpl ? tpl.safeAnswer : 'Ya',
          keterangan: '',
        };
      }),
    }));
  };

  const addSingleFinding = () => {
    const cleaned = newFindingText.trim();
    if (!cleaned) return;
    setFormData((prev) => ({
      ...prev,
      temuanLainnya: [...prev.temuanLainnya, cleaned],
    }));
    setNewFindingText('');
  };

  const addBulkFindings = () => {
    const lines = bulkFindingsText
      .split('\n')
      .map((l) => l.replace(/^\s*\d+[.)]\s*/, '').trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    setFormData((prev) => ({
      ...prev,
      temuanLainnya: [...prev.temuanLainnya, ...lines],
    }));
    setBulkFindingsText('');
    setBulkPasteOpen(false);
  };

  // Sync all analyzed field photos cleanly into Ceklis Inspeksi (55 items), Hasil Temuan, Dokumentasi, and Formulir Notulen MFK
  const syncAnalyzedPhotosIntoForm = (entries: FieldPhotoEntry[]) => {
    const analyzedEntries = entries.filter((e) => e.status === 'done' && e.analysis);

    setFormData((prev) => {
      const areaFallback = prev.gambaranUmum.namaSatkerRuangan || 'Ruangan/Instalasi';

      // 1. Aggregate checklist updates across all analyzed photos (non-compliant takes precedence if any photo finds a defect)
      const checklistAggregate = new Map<
        string,
        {
          isCompliant: boolean;
          answer: 'Ya' | 'Tidak';
          locations: string[];
          notes: string[];
        }
      >();

      for (const entry of analyzedEntries) {
        const analysis = entry.analysis!;
        for (const upd of analysis.checklistUpdates) {
          const existing = checklistAggregate.get(upd.itemId);
          if (!existing) {
            checklistAggregate.set(upd.itemId, {
              isCompliant: upd.isCompliant,
              answer: upd.answer,
              locations: upd.lokasiArea ? [upd.lokasiArea] : [],
              notes: upd.keterangan ? [upd.keterangan] : [],
            });
          } else {
            if (!upd.isCompliant && existing.isCompliant) {
              existing.isCompliant = false;
              existing.answer = upd.answer;
            }
            if (upd.lokasiArea && !existing.locations.includes(upd.lokasiArea)) {
              existing.locations.push(upd.lokasiArea);
            }
            if (upd.keterangan && !existing.notes.includes(upd.keterangan)) {
              existing.notes.push(upd.keterangan);
            }
          }
        }
      }

      const nextItems = prev.items.map((item) => {
        const agg = checklistAggregate.get(item.id);
        if (!agg) return item;
        return {
          ...item,
          answer: agg.answer,
          lokasiArea: agg.locations.join(', ') || item.lokasiArea || areaFallback,
          keterangan: agg.notes.join('; '),
        };
      });

      // 2. Keep any manual findings that weren't auto-generated, then append all analyzed photo findings cleanly
      const previousAutoFindings = new Set(
        entries.map((e) => e.appliedFindingText).filter((t): t is string => Boolean(t))
      );
      const manualFindings = prev.temuanLainnya.filter((f) => !previousAutoFindings.has(f));
      const nextAutoFindings: string[] = [];
      for (const entry of analyzedEntries) {
        const a = entry.analysis!;
        if (!a.hasFinding) continue;
        const formatted = a.detectedArea
          ? `[${a.detectedArea}] ${a.findingSummary}`
          : a.findingSummary;
        if (!manualFindings.includes(formatted) && !nextAutoFindings.includes(formatted)) {
          nextAutoFindings.push(formatted);
        }
      }
      const nextTemuan = [...manualFindings, ...nextAutoFindings];

      // 3. Synchronize Formulir Notulen MFK (rows 1..5) directly from photo analyses + live compliance summary
      const rowBucket = new Map<
        number,
        { texts: string[]; pics: string[]; statuses: string[] }
      >();
      for (const entry of analyzedEntries) {
        const a = entry.analysis!;
        for (const nu of a.notulenUpdates) {
          const bucket = rowBucket.get(nu.rowNo) ?? { texts: [], pics: [], statuses: [] };
          const textLine = nu.actionPlanText.trim();
          if (textLine && !bucket.texts.includes(textLine)) {
            bucket.texts.push(textLine);
          }
          if (nu.pic.trim() && !bucket.pics.includes(nu.pic.trim())) {
            bucket.pics.push(nu.pic.trim());
          }
          if (nu.statusKet.trim() && !bucket.statuses.includes(nu.statusKet.trim())) {
            bucket.statuses.push(nu.statusKet.trim());
          }
          rowBucket.set(nu.rowNo, bucket);
        }
      }

      const comp = computeFacilityTourCompliance(nextItems);
      const nextNotulen = prev.notulen
        ? {
            ...prev.notulen,
            rows: prev.notulen.rows.map((row) => {
              const bucket = rowBucket.get(row.no);
              if (!bucket || bucket.texts.length === 0) {
                if (row.no === 2 && analyzedEntries.length > 0) {
                  const nonCompList = comp.nonCompliantItems.map(
                    ({ template, entry }) =>
                      `${template.groupTitle} (${template.conditionLabel})${entry.keterangan ? `: ${entry.keterangan}` : ''}`
                  );
                  const summary =
                    nonCompList.length > 0
                      ? `Hasil pemantauan foto lapangan (${analyzedEntries.length} foto) di ${areaFallback} — kepatuhan ceklis A–D: ${comp.compliant}/${comp.applicable} (${comp.pct}%). Indikator perlu tindak lanjut:\n${nonCompList
                          .map((line, i) => `${i + 1}. ${line}`)
                          .join('\n')}`
                      : `Hasil pemantauan foto lapangan (${analyzedEntries.length} foto) di ${areaFallback} menunjukkan kondisi sesuai standar (${comp.compliant}/${comp.applicable} indikator ceklis A–D terpenuhi).`;
                  return {
                    ...row,
                    keteranganActionPlan: summary,
                    ket: nonCompList.length > 0 ? 'On Progress Perbaikan' : 'Sesuai Standar',
                  };
                }
                return row;
              }

              const formattedActionPlan = bucket.texts
                .map((txt, idx) => `${idx + 1}. ${txt}`)
                .join('\n');
              const priorityStatus =
                bucket.statuses.find((s) => /segera|kritis|tinggi/i.test(s)) ||
                bucket.statuses.find((s) => /progress|perbaikan|perlu/i.test(s)) ||
                bucket.statuses[0] ||
                row.ket;

              return {
                ...row,
                keteranganActionPlan: formattedActionPlan,
                pic: bucket.pics.length > 0 ? bucket.pics.map((p, i) => `${i + 1}. ${p}`).join('\n') : row.pic,
                ket: priorityStatus,
              };
            }),
          }
        : prev.notulen;

      // 4. Sync documentationPhotos array cleanly with all captured field photos (always preserve officer caption)
      const syncedPhotos = entries.slice(0, 12).map((e) => ({
        id: e.id,
        caption: e.officerNote.trim() || e.analysis?.photoCaption || '',
        dataUrl: e.dataUrl,
        fileName: e.fileName,
      }));

      return {
        ...prev,
        items: nextItems,
        temuanLainnya: nextTemuan,
        documentationPhotos: syncedPhotos,
        notulen: nextNotulen,
      };
    });
  };

  const analyzeSingleFieldPhoto = async (entry: FieldPhotoEntry, currentEntriesSnapshot: FieldPhotoEntry[]) => {
    const cleanedCaption = entry.officerNote.trim();
    if (!cleanedCaption) {
      setFieldPhotos((prev) =>
        prev.map((item) =>
          item.id === entry.id
            ? {
                ...item,
                status: 'needs_caption',
                error: 'Isi caption foto terlebih dahulu agar AI dapat membaca temuan.',
              }
            : item
        )
      );
      return;
    }

    try {
      const res = await window.fetch('/api/ai/analyze-facility-round-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: entry.dataUrl,
          areaName: formData.gambaranUmum.namaSatkerRuangan || 'Area Rumah Sakit',
          specificLocation: entry.specificLocation,
          photoCaption: cleanedCaption,
          officerNote: cleanedCaption,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        analysis?: FacilityPhotoAnalysisResult;
        error?: string;
      };

      if (!res.ok || !payload.analysis) {
        throw new Error(payload.error || `Gagal menganalisis foto (Kode ${res.status}).`);
      }

      const analysis = payload.analysis;
      const appliedFindingText = analysis.hasFinding
        ? analysis.detectedArea
          ? `[${analysis.detectedArea}] ${analysis.findingSummary}`
          : analysis.findingSummary
        : undefined;

      setFieldPhotos((prev) => {
        const baseList = prev.length > 0 ? prev : currentEntriesSnapshot;
        const nextList: FieldPhotoEntry[] = baseList.map((item) =>
          item.id === entry.id
            ? {
                ...item,
                status: 'done',
                error: undefined,
                analysis,
                appliedFindingText,
              }
            : item
        );
        syncAnalyzedPhotosIntoForm(nextList);
        return nextList;
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menganalisis foto lapangan. Silakan coba lagi.';
      setFieldPhotos((prev) =>
        prev.map((item) =>
          item.id === entry.id
            ? {
                ...item,
                status: 'error',
                error: msg,
              }
            : item
        )
      );
    }
  };

  const handleUpdatePhotoCaption = (photoId: string, caption: string) => {
    setFieldPhotos((prev) =>
      prev.map((item) => {
        if (item.id !== photoId) return item;
        const hasCap = caption.trim().length > 0;
        let nextStatus = item.status;
        if (!hasCap && item.status !== 'analyzing') {
          nextStatus = 'needs_caption';
        } else if (hasCap && item.status === 'needs_caption' && !autoAiOnPhoto) {
          nextStatus = 'manual';
        }
        return {
          ...item,
          officerNote: caption,
          status: nextStatus,
          error: hasCap ? undefined : item.error,
        };
      })
    );
    setFormData((prev) => ({
      ...prev,
      documentationPhotos: prev.documentationPhotos?.map((p) =>
        p.id === photoId ? { ...p, caption } : p
      ),
    }));
  };

  const handleFieldPhotoCaptureOrUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFormError('');

    const remainingSlots = Math.max(0, 12 - fieldPhotos.length);
    if (remainingSlots === 0) {
      setFormError('Maksimal 12 foto temuan per laporan Ronde Fasilitas.');
      return;
    }

    const selectedFiles = Array.from(files).slice(0, remainingSlots);
    const createdEntries: FieldPhotoEntry[] = [];
    const locHint = photoLocationHint.trim();
    const noteHint = photoNoteHint.trim();
    const hasInitialCaption = noteHint.length > 0;

    for (const file of selectedFiles) {
      if (!file.type.startsWith('image/')) {
        setFormError(`File "${file.name}" bukan gambar yang valid.`);
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setFormError(`Foto "${file.name}" melebihi batas 8 MB.`);
        continue;
      }
      try {
        const compressedUrl = await compressFieldPhotoToDataUrl(file);
        createdEntries.push({
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          fileName: file.name || `foto-ronde-${Date.now()}.jpg`,
          dataUrl: compressedUrl,
          specificLocation: locHint,
          officerNote: noteHint,
          status: !hasInitialCaption
            ? 'needs_caption'
            : autoAiOnPhoto
              ? 'analyzing'
              : 'manual',
        });
      } catch (err) {
        setFormError(err instanceof Error ? err.message : `Gagal memproses foto "${file.name}".`);
      }
    }

    if (createdEntries.length === 0) return;

    const mergedEntries = [...fieldPhotos, ...createdEntries];
    setFieldPhotos(mergedEntries);
    // Keep photo hints cleared after attaching so next photo can have a new spot/caption
    setPhotoLocationHint('');
    setPhotoNoteHint('');

    // Save photos into documentationPhotos immediately (keeping caption empty if not yet filled so required validation works)
    setFormData((prev) => ({
      ...prev,
      documentationPhotos: mergedEntries.slice(0, 12).map((e) => ({
        id: e.id,
        caption: e.officerNote.trim() || e.analysis?.photoCaption || '',
        dataUrl: e.dataUrl,
        fileName: e.fileName,
      })),
    }));

    if (hasInitialCaption && autoAiOnPhoto) {
      await Promise.all(
        createdEntries.map((entry) => analyzeSingleFieldPhoto(entry, mergedEntries))
      );
    }
  };

  const handleAnalyzeAllPendingPhotos = async () => {
    const missingCaption = fieldPhotos.filter((p) => !p.officerNote.trim());
    const targets = fieldPhotos.filter(
      (p) =>
        p.officerNote.trim().length > 0 &&
        (p.status === 'manual' || p.status === 'error' || p.status === 'needs_caption')
    );
    if (targets.length === 0) {
      if (missingCaption.length > 0) {
        setFormError(
          `Isi caption terlebih dahulu pada ${missingCaption.length} foto dokumentasi agar AI dapat membacanya dengan akurat.`
        );
      }
      return;
    }
    setFormError('');
    const targetIds = new Set(targets.map((t) => t.id));
    const updatedList: FieldPhotoEntry[] = fieldPhotos.map((p) =>
      targetIds.has(p.id) ? { ...p, status: 'analyzing', error: undefined } : p
    );
    setFieldPhotos(updatedList);
    await Promise.all(
      targets.map((t) =>
        analyzeSingleFieldPhoto({ ...t, status: 'analyzing', error: undefined }, updatedList)
      )
    );
  };

  const handleRetryPhotoAnalysis = async (photoId: string) => {
    const target = fieldPhotos.find((p) => p.id === photoId);
    if (!target) return;
    if (!target.officerNote.trim()) {
      setFieldPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? {
                ...p,
                status: 'needs_caption',
                error: 'Caption dokumentasi wajib diisi terlebih dahulu sebelum analisis AI.',
              }
            : p
        )
      );
      return;
    }
    setFormError('');
    const updatedList: FieldPhotoEntry[] = fieldPhotos.map((p) =>
      p.id === photoId ? { ...p, status: 'analyzing', error: undefined } : p
    );
    setFieldPhotos(updatedList);
    await analyzeSingleFieldPhoto({ ...target, status: 'analyzing', error: undefined }, updatedList);
  };

  const captureAiUndoSnapshot = () => {
    setAiUndoSnapshot(JSON.parse(JSON.stringify(formData)) as FacilityTourFormData);
  };

  const handleUndoAiChanges = () => {
    if (!aiUndoSnapshot) return;
    setFormData(aiUndoSnapshot);
    setAiUndoSnapshot(null);
    setAiAssistantBanner({
      tone: 'success',
      text: 'Perubahan terakhir dari Asisten AI telah dibatalkan.',
    });
    setAiChecklistBanner(null);
    setAiFindingsBanner(null);
    setAiNotulenBanner(null);
  };

  const buildChecklistItemsForAi = (singleItemId?: string) => {
    return formData.items
      .map((entry) => {
        const tpl = FACILITY_TOUR_TEMPLATE_ITEMS.find((t) => t.id === entry.id);
        if (!tpl) return null;
        const isCompliant = isFacilityTourAnswerCompliant(tpl, entry.answer);
        if (singleItemId) {
          if (entry.id !== singleItemId) return null;
        } else if (isCompliant && !entry.keterangan.trim()) {
          return null;
        }
        return {
          itemId: entry.id,
          answer: entry.answer,
          isCompliant,
          lokasiArea: entry.lokasiArea || formData.gambaranUmum.namaSatkerRuangan || 'Area Rumah Sakit',
          keterangan: entry.keterangan,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  };

  const buildImagesPayloadForAi = () => {
    const fieldMap = new Map(fieldPhotos.map((fp) => [fp.id, fp]));
    return (formData.documentationPhotos ?? []).slice(0, 12).map((p) => {
      const fp = fieldMap.get(p.id);
      return {
        dataUrl: p.dataUrl,
        caption: (fp?.officerNote || p.caption || '').trim(),
        location: fp?.specificLocation || '',
      };
    });
  };

  // Unified One-Click Asisten AI: fills & refines Ceklis Inspeksi, Hasil Temuan, and all 5 MFK Notulen rows together
  const handleRunAiFullAssist = async () => {
    setAiAssistantLoading(true);
    setAiAssistantBanner(null);
    try {
      const comp = computeFacilityTourCompliance(formData.items);
      const nonCompliantItems = comp.nonCompliantItems.map(({ template, entry }) => ({
        label: `${template.section}.${template.groupNo} ${template.groupTitle} — ${template.conditionLabel}`,
        lokasiArea: entry.lokasiArea,
        keterangan: entry.keterangan,
      }));
      const images = buildImagesPayloadForAi();
      const existingRows = (formData.notulen?.rows ?? []).map((r) => ({
        rowNo: r.no,
        topikIssue: r.topikIssue,
        keteranganActionPlan: r.keteranganActionPlan,
        pic: r.pic,
        ket: r.ket,
      }));

      const res = await window.fetch('/api/ai/assist-facility-round', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'full_assist',
          areaName: formData.gambaranUmum.namaSatkerRuangan || 'Area Rumah Sakit',
          inspectionDate: formData.gambaranUmum.tanggalInspeksi,
          inspectorName: formData.gambaranUmum.pelaksanaInspeksi || user.name,
          complianceSummary: `${comp.compliant}/${comp.applicable} sesuai (${comp.pct}%), ${comp.nonCompliant} temuan ceklis, ${comp.naCount} NA`,
          notesText: aiAssistantInput.trim() || aiChecklistNotes.trim(),
          checklistItems: buildChecklistItemsForAi(),
          nonCompliantItems,
          findings: formData.temuanLainnya,
          existingRows,
          images,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        summaryNote?: string;
        checklistUpdates?: PhotoChecklistUpdate[];
        refinedFindings?: string[];
        notulenRows?: Array<{
          rowNo: number;
          keteranganActionPlan: string;
          pic: string;
          ket: string;
        }>;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(payload.error || `Gagal menjalankan Asisten AI (Kode ${res.status}).`);
      }

      captureAiUndoSnapshot();

      const updates = Array.isArray(payload.checklistUpdates) ? payload.checklistUpdates : [];
      const updateMap = new Map(updates.map((u) => [u.itemId, u]));
      const refinedFindings = Array.isArray(payload.refinedFindings) ? payload.refinedFindings : [];
      const notulenRows = Array.isArray(payload.notulenRows) ? payload.notulenRows : [];
      const notulenMap = new Map(notulenRows.map((r) => [r.rowNo, r]));

      setFormData((prev) => {
        const areaFallback = prev.gambaranUmum.namaSatkerRuangan || 'Area Rumah Sakit';
        const nextItems = prev.items.map((item) => {
          const upd = updateMap.get(item.id);
          if (!upd) return item;
          return {
            ...item,
            answer: upd.answer,
            lokasiArea: upd.lokasiArea || item.lokasiArea || areaFallback,
            keterangan: upd.keterangan || item.keterangan,
          };
        });
        const nextTemuan = refinedFindings.length > 0 ? refinedFindings : prev.temuanLainnya;
        const nextNotulen = prev.notulen
          ? {
              ...prev.notulen,
              rows: prev.notulen.rows.map((row) => {
                const draft = notulenMap.get(row.no);
                if (!draft) return row;
                return {
                  ...row,
                  keteranganActionPlan: draft.keteranganActionPlan,
                  pic: draft.pic || row.pic,
                  ket: draft.ket || row.ket,
                };
              }),
            }
          : prev.notulen;
        return {
          ...prev,
          items: nextItems,
          temuanLainnya: nextTemuan,
          notulen: nextNotulen,
        };
      });

      setAiAssistantBanner({
        tone: 'success',
        text:
          payload.summaryNote ||
          'Asisten AI berhasil mengisi & menyempurnakan Ceklis Inspeksi, Hasil Temuan, dan Formulir Notulen MFK.',
        checklistCount: updates.length,
        findingsCount: refinedFindings.length,
        notulenCount: notulenRows.length,
      });
    } catch (err) {
      setAiAssistantBanner({
        tone: 'error',
        text:
          err instanceof Error && err.message
            ? err.message
            : 'Gagal menjalankan Asisten AI Ronde Fasilitas.',
      });
    } finally {
      setAiAssistantLoading(false);
    }
  };

  // Refine checklist finding notes (single item inline OR all non-compliant/annotated items at once)
  const handleRefineChecklistNotes = async (singleItemId?: string) => {
    const targetItems = buildChecklistItemsForAi(singleItemId);
    if (targetItems.length === 0) {
      setAiChecklistBanner({
        tone: 'error',
        text: 'Tandai minimal 1 indikator ceklis sebagai temuan atau isi keterangan singkat terlebih dahulu agar AI dapat menyempurnakannya.',
      });
      return;
    }

    if (singleItemId) {
      setRefiningChecklistItemId(singleItemId);
    } else {
      setAiRefineNotesLoading(true);
    }
    setAiChecklistBanner(null);

    try {
      const images = buildImagesPayloadForAi();
      const res = await window.fetch('/api/ai/assist-facility-round', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'refine_checklist_notes',
          areaName: formData.gambaranUmum.namaSatkerRuangan || 'Area Rumah Sakit',
          inspectionDate: formData.gambaranUmum.tanggalInspeksi,
          notesText: aiChecklistNotes.trim() || aiAssistantInput.trim(),
          checklistItems: targetItems,
          findings: formData.temuanLainnya,
          images,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        summaryNote?: string;
        refinedNotes?: Array<{
          itemId: string;
          itemLabel: string;
          lokasiArea: string;
          keterangan: string;
        }>;
        error?: string;
      };

      if (!res.ok || !Array.isArray(payload.refinedNotes)) {
        throw new Error(
          payload.error || `Gagal menyempurnakan catatan ceklis (Kode ${res.status}).`
        );
      }

      captureAiUndoSnapshot();
      const noteMap = new Map(payload.refinedNotes.map((n) => [n.itemId, n]));
      setFormData((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          const ref = noteMap.get(item.id);
          if (!ref) return item;
          return {
            ...item,
            lokasiArea: ref.lokasiArea || item.lokasiArea,
            keterangan: ref.keterangan,
          };
        }),
      }));

      setAiChecklistBanner({
        tone: 'success',
        text:
          payload.summaryNote ||
          `${payload.refinedNotes.length} catatan temuan ceklis berhasil disempurnakan oleh AI.`,
      });
      if (aiAssistantOpen && !singleItemId) {
        setAiAssistantBanner({
          tone: 'success',
          text:
            payload.summaryNote ||
            `${payload.refinedNotes.length} catatan temuan ceklis berhasil disempurnakan oleh AI.`,
        });
      }
    } catch (err) {
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menyempurnakan catatan temuan ceklis.';
      setAiChecklistBanner({ tone: 'error', text: errMsg });
      if (aiAssistantOpen && !singleItemId) {
        setAiAssistantBanner({ tone: 'error', text: errMsg });
      }
    } finally {
      setRefiningChecklistItemId(null);
      setAiRefineNotesLoading(false);
    }
  };

  // On-demand AI Assist for Tab 2: Ceklis Inspeksi (55 items) — fill & refine
  const handleRunAiChecklistAssist = async (overrideNotes?: string) => {
    setAiChecklistLoading(true);
    setAiChecklistBanner(null);
    try {
      const images = buildImagesPayloadForAi();
      const res = await window.fetch('/api/ai/assist-facility-round', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'checklist',
          areaName: formData.gambaranUmum.namaSatkerRuangan || 'Area Rumah Sakit',
          inspectionDate: formData.gambaranUmum.tanggalInspeksi,
          notesText: (overrideNotes ?? aiChecklistNotes).trim() || aiAssistantInput.trim(),
          checklistItems: buildChecklistItemsForAi(),
          findings: formData.temuanLainnya,
          images,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        summaryNote?: string;
        checklistUpdates?: PhotoChecklistUpdate[];
        suggestedFindings?: string[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(payload.checklistUpdates)) {
        throw new Error(payload.error || `Gagal menjalankan bantuan AI Ceklis (Kode ${res.status}).`);
      }

      captureAiUndoSnapshot();
      const updates = payload.checklistUpdates;
      const updateMap = new Map(updates.map((u) => [u.itemId, u]));
      const suggestedFindings = Array.isArray(payload.suggestedFindings) ? payload.suggestedFindings : [];

      setFormData((prev) => {
        const areaFallback = prev.gambaranUmum.namaSatkerRuangan || 'Area Rumah Sakit';
        const nextItems = prev.items.map((item) => {
          const upd = updateMap.get(item.id);
          if (!upd) return item;
          return {
            ...item,
            answer: upd.answer,
            lokasiArea: upd.lokasiArea || item.lokasiArea || areaFallback,
            keterangan: upd.keterangan || item.keterangan,
          };
        });
        const nextFindings = [...prev.temuanLainnya];
        for (const f of suggestedFindings) {
          if (f && !nextFindings.includes(f)) nextFindings.push(f);
        }
        return {
          ...prev,
          items: nextItems,
          temuanLainnya: nextFindings,
        };
      });

      const msg =
        payload.summaryNote ||
        `${updates.length} indikator Ceklis Inspeksi berhasil disesuaikan & disempurnakan oleh AI.`;
      setAiChecklistBanner({
        tone: 'success',
        text: msg,
        items: updates,
      });
      if (aiAssistantOpen) {
        setAiAssistantBanner({
          tone: 'success',
          text: msg,
          checklistCount: updates.length,
        });
      }
    } catch (err) {
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal membantu pengisian Ceklis Inspeksi dengan AI.';
      setAiChecklistBanner({ tone: 'error', text: errMsg });
      if (aiAssistantOpen) {
        setAiAssistantBanner({ tone: 'error', text: errMsg });
      }
    } finally {
      setAiChecklistLoading(false);
    }
  };

  // On-demand AI Assist for Tab 3: Hasil Temuan / Kondisi Lainnya — fill & refine
  const handleRunAiFindingsAssist = async () => {
    setAiFindingsLoading(true);
    setAiFindingsBanner(null);
    try {
      const comp = computeFacilityTourCompliance(formData.items);
      const nonCompliantItems = comp.nonCompliantItems.map(({ template, entry }) => ({
        label: `${template.section}.${template.groupNo} ${template.groupTitle} — ${template.conditionLabel}`,
        lokasiArea: entry.lokasiArea,
        keterangan: entry.keterangan,
      }));
      const images = buildImagesPayloadForAi();

      const res = await window.fetch('/api/ai/assist-facility-round', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'findings',
          areaName: formData.gambaranUmum.namaSatkerRuangan || 'Area Rumah Sakit',
          inspectionDate: formData.gambaranUmum.tanggalInspeksi,
          notesText: [newFindingText.trim(), aiAssistantInput.trim()].filter(Boolean).join('\n'),
          nonCompliantItems,
          findings: formData.temuanLainnya,
          images,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        summaryNote?: string;
        refinedFindings?: string[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(payload.refinedFindings)) {
        throw new Error(
          payload.error || `Gagal menyempurnakan Hasil Temuan dengan AI (Kode ${res.status}).`
        );
      }

      captureAiUndoSnapshot();
      setFormData((prev) => ({
        ...prev,
        temuanLainnya: payload.refinedFindings!,
      }));
      if (newFindingText.trim()) setNewFindingText('');
      setAiFindingsBanner({
        tone: 'success',
        text:
          payload.summaryNote ||
          `${payload.refinedFindings.length} poin Hasil Temuan berhasil disusun & disempurnakan oleh AI.`,
      });
    } catch (err) {
      setAiFindingsBanner({
        tone: 'error',
        text:
          err instanceof Error && err.message
            ? err.message
            : 'Gagal menyempurnakan daftar Hasil Temuan dengan AI.',
      });
    } finally {
      setAiFindingsLoading(false);
    }
  };

  // On-demand AI Assist for Tab 5: Formulir Notulen MFK (all 5 rows OR a single rowNo 1..5)
  const handleRunAiNotulenAssist = async (targetRowNo?: number) => {
    if (targetRowNo) {
      setRefiningNotulenRowNo(targetRowNo);
    } else {
      setAiNotulenLoading(true);
    }
    setAiNotulenBanner(null);
    try {
      const comp = computeFacilityTourCompliance(formData.items);
      const nonCompliantItems = comp.nonCompliantItems.map(({ template, entry }) => ({
        label: `${template.section}.${template.groupNo} ${template.groupTitle} — ${template.conditionLabel}`,
        lokasiArea: entry.lokasiArea,
        keterangan: entry.keterangan,
      }));
      const images = buildImagesPayloadForAi();
      const existingRows = (formData.notulen?.rows ?? []).map((r) => ({
        rowNo: r.no,
        topikIssue: r.topikIssue,
        keteranganActionPlan: r.keteranganActionPlan,
        pic: r.pic,
        ket: r.ket,
      }));
      const res = await window.fetch('/api/ai/assist-facility-round', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'notulen',
          areaName: formData.gambaranUmum.namaSatkerRuangan || 'Area Rumah Sakit',
          inspectionDate: formData.gambaranUmum.tanggalInspeksi,
          inspectorName: formData.gambaranUmum.pelaksanaInspeksi || user.name,
          complianceSummary: `${comp.compliant}/${comp.applicable} sesuai (${comp.pct}%), ${comp.nonCompliant} temuan ceklis, ${comp.naCount} NA`,
          nonCompliantItems,
          findings: formData.temuanLainnya,
          existingRows,
          targetRowNo: targetRowNo ?? undefined,
          images,
          customInstruction: aiNotulenInstruction.trim() || aiAssistantInput.trim(),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        rows?: Array<{
          rowNo: number;
          keteranganActionPlan: string;
          pic: string;
          ket: string;
        }>;
        analyzedImagesCount?: number;
        error?: string;
      };
      if (!res.ok || !Array.isArray(payload.rows)) {
        throw new Error(payload.error || `Gagal menyusun Notulen MFK dengan AI (Kode ${res.status}).`);
      }

      captureAiUndoSnapshot();
      const rowMap = new Map(payload.rows.map((r) => [r.rowNo, r]));
      setFormData((prev) => ({
        ...prev,
        notulen: prev.notulen
          ? {
              ...prev.notulen,
              rows: prev.notulen.rows.map((row) => {
                const draft = rowMap.get(row.no);
                if (!draft) return row;
                return {
                  ...row,
                  keteranganActionPlan: draft.keteranganActionPlan,
                  pic: draft.pic || row.pic,
                  ket: draft.ket || row.ket,
                };
              }),
            }
          : prev.notulen,
      }));

      const msg = targetRowNo
        ? `Butir ${targetRowNo} Formulir Notulen MFK berhasil diisi & disempurnakan oleh AI.`
        : `Berhasil mengisi & menyempurnakan ${payload.rows.length} butir Formulir Notulen MFK dengan AI${
            payload.analyzedImagesCount ? ` (termasuk analisis ${payload.analyzedImagesCount} foto lapangan)` : ''
          }.`;
      setAiNotulenBanner({
        tone: 'success',
        text: msg,
      });
      if (aiAssistantOpen && !targetRowNo) {
        setAiAssistantBanner({
          tone: 'success',
          text: msg,
          notulenCount: payload.rows.length,
        });
      }
    } catch (err) {
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menyusun Formulir Notulen MFK dengan AI.';
      setAiNotulenBanner({ tone: 'error', text: errMsg });
      if (aiAssistantOpen && !targetRowNo) {
        setAiAssistantBanner({ tone: 'error', text: errMsg });
      }
    } finally {
      setAiNotulenLoading(false);
      setRefiningNotulenRowNo(null);
    }
  };

  const handleRemoveFieldPhoto = (photoId: string) => {
    const removed = fieldPhotos.find((p) => p.id === photoId);
    const remaining = fieldPhotos.filter((p) => p.id !== photoId);
    setFieldPhotos(remaining);

    // Reset checklist items that were ONLY touched by the removed photo, then re-sync remaining photos cleanly
    const removedChecklistIds = new Set(
      removed?.analysis?.checklistUpdates.map((u) => u.itemId) ?? []
    );
    const stillTouchedIds = new Set(
      remaining.flatMap((p) => p.analysis?.checklistUpdates.map((u) => u.itemId) ?? [])
    );
    const removedFindingText = removed?.appliedFindingText;

    setFormData((prev) => {
      const resetItems = prev.items.map((item) => {
        if (removedChecklistIds.has(item.id) && !stillTouchedIds.has(item.id)) {
          const tpl = FACILITY_TOUR_TEMPLATE_ITEMS.find((t) => t.id === item.id);
          return {
            ...item,
            answer: tpl ? tpl.safeAnswer : 'Ya',
            keterangan: '',
          };
        }
        return item;
      });
      const filteredFindings = removedFindingText
        ? prev.temuanLainnya.filter((f) => f !== removedFindingText)
        : prev.temuanLainnya;
      return {
        ...prev,
        items: resetItems,
        temuanLainnya: filteredFindings,
        documentationPhotos: remaining.map((e) => ({
          id: e.id,
          caption: e.analysis?.photoCaption || e.officerNote || e.fileName.replace(/\.[^.]+$/, ''),
          dataUrl: e.dataUrl,
          fileName: e.fileName,
        })),
      };
    });

    if (remaining.some((r) => r.status === 'done' && r.analysis)) {
      window.setTimeout(() => syncAnalyzedPhotosIntoForm(remaining), 0);
    }
  };

  const handlePhotoUpload = (files: FileList | null) => {
    void handleFieldPhotoCaptureOrUpload(files);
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

  const autoFillMinutesFromFindings = () => {
    const comp = computeFacilityTourCompliance(formData.items);
    const area = formData.gambaranUmum.namaSatkerRuangan || 'Ruangan/Instalasi';
    const tgl = formatDateSlash(formData.gambaranUmum.tanggalInspeksi);
    const nonCompList = comp.nonCompliantItems.map(
      ({ template, entry }) =>
        `${template.groupTitle} (${template.conditionLabel})${entry.keterangan ? `: ${entry.keterangan}` : ''}`
    );
    const findingsText =
      formData.temuanLainnya.length > 0
        ? `Berdasarkan Formulir Inspeksi Keselamatan di ${area} tanggal ${tgl}, dicatat ${formData.temuanLainnya.length} temuan lapangan:\n${formData.temuanLainnya
            .map((f, i) => `${i + 1}. ${f}`)
            .join('\n')}`
        : `Hasil inspeksi keselamatan di ${area} tanggal ${tgl} tidak menemukan ketidaksesuaian fisik tambahan.`;

    const consistencyText =
      nonCompList.length > 0
        ? `Kepatuhan ceklis Bagian A–D: ${comp.compliant}/${comp.applicable} (${comp.pct}%), ${comp.naCount} NA. Catatan ketidaksesuaian ceklis:\n${nonCompList
            .map((item, i) => `${i + 1}. ${item}`)
            .join('\n')}`
        : `Seluruh ${comp.applicable} indikator ceklis Bagian A–D yang berlaku di ${area} terpenuhi 100% (${comp.naCount} indikator NA).`;

    setFormData((prev) => ({
      ...prev,
      notulen: prev.notulen
        ? {
            ...prev.notulen,
            rows: prev.notulen.rows.map((row) => {
              if (row.no === 1) return { ...row, keteranganActionPlan: findingsText };
              if (row.no === 2) return { ...row, keteranganActionPlan: consistencyText };
              return row;
            }),
          }
        : prev.notulen,
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const areaName = formData.gambaranUmum.namaSatkerRuangan.trim();
    if (!areaName) {
      setFormError('Nama Satker / Ruangan wajib diisi pada tab Ceklis Inspeksi.');
      setFormTab('checklist');
      return;
    }

    const missingFieldCaptionCount = fieldPhotos.filter((p) => !p.officerNote.trim()).length;
    const missingDocCaptionCount = (formData.documentationPhotos ?? []).filter(
      (p) => !p.caption.trim()
    ).length;
    const missingCaptionTotal = Math.max(missingFieldCaptionCount, missingDocCaptionCount);
    if (missingCaptionTotal > 0) {
      setFormError(
        `Setiap foto dokumentasi wajib disertai caption (${missingCaptionTotal} foto belum memiliki caption) agar temuan tetap terbaca oleh AI maupun saat audit.`
      );
      setFormTab('photo');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const comp = computeFacilityTourCompliance(formData.items);
      const hasFindings = comp.nonCompliant > 0 || formData.temuanLainnya.length > 0;
      const checklistProjection = buildChecklistItemsFromFacilityTour(formData);
      const attendeeCount = formData.daftarHadir?.attendees.filter((a) => a.namaLengkap.trim()).length ?? 0;

      const summaryParts = [
        formData.gambaranUmum.jenisPelayanan.trim() || 'Inspeksi Keselamatan Ruangan',
        `${comp.compliant}/${comp.applicable} Sesuai (${comp.pct}%)`,
        comp.nonCompliant > 0 ? `${comp.nonCompliant} Temuan Ceklis` : null,
        formData.temuanLainnya.length > 0 ? `${formData.temuanLainnya.length} Temuan Lapangan` : null,
        attendeeCount > 0 ? `${attendeeCount} Peserta Hadir` : null,
      ].filter(Boolean);

      await onCreateRecord({
        moduleId: 'k3_keselamatan_kerja',
        subCategory: RONDE_FASILITAS_SUBCATEGORY,
        title: `Inspeksi Keselamatan di Ruangan/Instalasi — ${areaName}`,
        reportTitle: `Formulir Inspeksi Keselamatan Ronde Fasilitas ${areaName}`,
        location: areaName,
        date: formData.gambaranUmum.tanggalInspeksi || new Date().toISOString().slice(0, 10),
        pic: formData.gambaranUmum.pelaksanaInspeksi.trim() || user.name,
        riskLevel:
          comp.nonCompliant >= 3 || formData.temuanLainnya.length >= 10
            ? 'Tinggi'
            : hasFindings
              ? 'Sedang'
              : 'Rendah',
        status: hasFindings ? 'Perlu Tindak Lanjut' : 'Sesuai',
        documentRef: formData.docCode || FACILITY_TOUR_DOC_CODE,
        rcaSummary: summaryParts.join(' · '),
        checklist: checklistProjection,
        facilityTourData: formData,
        notes: hasFindings
          ? `Ditemukan ${comp.nonCompliant} ketidaksesuaian pada tabel ceklis A–D dan ${formData.temuanLainnya.length} catatan temuan lapangan di ${areaName}.`
          : `Seluruh ${comp.applicable} indikator berlaku pada Formulir Inspeksi Keselamatan ${areaName} terpenuhi 100%.`,
        attachment,
      });

      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan formulir Ronde Fasilitas.');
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
        ? FACILITY_TOUR_SECTIONS
        : FACILITY_TOUR_SECTIONS.filter((s) => s.id === sectionFilter),
    [sectionFilter]
  );

  const inspectTourData = useMemo(
    () => (inspectRecord ? resolveFacilityTourData(inspectRecord) : null),
    [inspectRecord]
  );
  const inspectCompliance = useMemo(
    () => (inspectTourData ? computeFacilityTourCompliance(inspectTourData.items) : null),
    [inspectTourData]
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
          <ClipboardCheck className="w-4 h-4 shrink-0" />
          <span>Ronde Fasilitas — Formulir Inspeksi Keselamatan di Ruangan/Instalasi</span>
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
            onClick={openCreateModal}
            className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Input Ronde Fasilitas</span>
          </button>
        </div>
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>Total Laporan Ronde Fasilitas</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums">{kpis.total}</span>
            <span className={`text-xs ${subtleText}`}>
              {kpis.compliantCount} sesuai standar
            </span>
          </div>
        </div>

        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>Rata-rata Kepatuhan Ceklis (A–D)</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
              {kpis.avgPct}%
            </span>
            <span className={`text-xs ${subtleText}`}>
              55 indikator standar · Ya / Tidak / NA
            </span>
          </div>
        </div>

        <div className={`rounded-xl border p-4 ${cardSurface}`}>
          <p className={`text-xs font-medium ${subtleText}`}>Total Temuan Inspeksi &amp; Lapangan</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`font-mono text-2xl font-bold tabular-nums ${
                kpis.totalFindings > 0
                  ? 'text-amber-600 dark:text-amber-300'
                  : 'text-[#0054A6] dark:text-sky-300'
              }`}
            >
              {kpis.totalFindings}
            </span>
            <span className={`text-xs ${subtleText}`}>
              Tindak lanjut dipantau via Notulen MFK
            </span>
          </div>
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
            placeholder="Cari kode, nama satker/ruangan, pelaksana inspeksi, atau catatan temuan..."
            className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RecordStatus)}
          aria-label="Filter status ronde fasilitas"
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
                <th className="py-3 px-3">Tanggal</th>
                <th className="py-3 px-3">Satker / Ruangan &amp; Pelayanan</th>
                <th className="py-3 px-3">Ceklis A–D</th>
                <th className="py-3 px-3">Temuan &amp; Peserta</th>
                <th className="py-3 px-3">Pelaksana K3</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center">
                    <p className={`text-sm font-medium ${subtleText}`}>
                      Belum ada data Ronde Fasilitas.
                    </p>
                    <button
                      type="button"
                      onClick={openCreateModal}
                      className="mt-3 min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Input Ronde Fasilitas</span>
                    </button>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const ft = resolveFacilityTourData(rec);
                  const comp = computeFacilityTourCompliance(ft.items);
                  const hadirCount = ft.daftarHadir?.attendees.length ?? 0;
                  return (
                    <tr
                      key={rec.id}
                      className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#F7FBFF]'}
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                        <div>{rec.code}</div>
                        <div className={`text-[10px] font-normal ${subtleText}`}>
                          {ft.docCode || FACILITY_TOUR_DOC_CODE}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                        {formatDateId(ft.gambaranUmum.tanggalInspeksi || rec.date)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400 shrink-0" />
                          <span>{ft.gambaranUmum.namaSatkerRuangan || rec.location}</span>
                        </div>
                        {ft.gambaranUmum.jenisPelayanan && (
                          <div className={`text-[11px] mt-0.5 ${subtleText}`}>
                            {ft.gambaranUmum.jenisPelayanan}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                        <div
                          className={`font-semibold ${
                            comp.nonCompliant === 0
                              ? 'text-[#00A651] dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-300'
                          }`}
                        >
                          {comp.compliant}/{comp.applicable} ({comp.pct}%)
                        </div>
                        <div className={`text-[10px] font-sans ${subtleText}`}>
                          {comp.nonCompliant} temuan · {comp.naCount} NA
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                        <div className="font-medium">
                          {ft.temuanLainnya.length} Temuan Lainnya
                        </div>
                        <div className={`text-[11px] ${subtleText}`}>
                          {hadirCount} Hadir · {ft.notulen?.rows.filter((r) => r.keteranganActionPlan.trim()).length ?? 0} Poin Notulen
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div>{ft.gambaranUmum.pelaksanaInspeksi || rec.pic}</div>
                        {ft.gambaranUmum.perwakilanUnit && (
                          <div className={`text-[10px] ${subtleText}`}>
                            Unit: {ft.gambaranUmum.perwakilanUnit}
                          </div>
                        )}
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
                            onClick={() =>
                              onOpenPrintReport(buildFacilityTourDetailReport(rec, user.name))
                            }
                            aria-label={`Export formulir ${rec.code}`}
                            className={`h-8 w-8 rounded-md border inline-flex items-center justify-center cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-emerald-300 hover:bg-slate-800'
                                : 'border-[#CBDCEB] text-[#00A651] hover:bg-emerald-50'
                            }`}
                          >
                            <FileDown className="w-3.5 h-3.5" />
                          </button>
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
      {/* CREATE MODAL — FORMULIR INSPEKSI KESELAMATAN (MHKN/K3/032/2025-00)    */}
      {/* ===================================================================== */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Input Formulir Inspeksi Keselamatan Ronde Fasilitas"
        >
          <div
            className={`rounded-2xl border w-full max-w-5xl shadow-2xl my-auto overflow-hidden flex flex-col max-h-[92vh] ${cardSurface}`}
          >
            {/* Modal Header */}
            <div
              className={`px-5 py-3.5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Formulir Inspeksi Keselamatan di Ruangan/Instalasi · {FACILITY_TOUR_DOC_CODE}
                </p>
                <h3 className="font-display font-bold text-base sm:text-lg">
                  Input Ronde Fasilitas (Facility Tour)
                </h3>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAiAssistantOpen((v) => !v)}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    aiAssistantOpen
                      ? 'bg-[#00A651] text-white shadow-xs'
                      : 'bg-[#0054A6] hover:bg-[#003B73] text-white shadow-xs'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Asisten AI</span>
                </button>
                <div className="hidden md:block text-right font-mono text-xs tabular-nums">
                  <span className="font-bold text-[#00A651] dark:text-emerald-400">
                    {formCompliance.compliant}/{formCompliance.applicable} ({formCompliance.pct}%)
                  </span>
                  <span className={`ml-2 text-[11px] font-sans ${subtleText}`}>
                    · {formCompliance.nonCompliant} temuan · {formCompliance.naCount} NA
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

            {/* 5-Sheet Tab Navigation (Photo-First Otomatis + 4 Official Sheets) */}
            <div
              className={`px-5 py-2.5 border-b flex flex-wrap items-center gap-2 shrink-0 ${
                isDark ? 'border-slate-800 bg-[#0E1B2E]' : 'border-[#E6EFF8] bg-white'
              }`}
            >
              {[
                {
                  id: 'photo' as const,
                  label: `1. Foto Lapangan (${fieldPhotos.length})`,
                  Icon: Camera,
                },
                {
                  id: 'checklist' as const,
                  label: `2. Ceklis Inspeksi (${formCompliance.nonCompliant > 0 ? `${formCompliance.nonCompliant} temuan` : '55'})`,
                  Icon: ListChecks,
                },
                {
                  id: 'findings' as const,
                  label: `3. Hasil Temuan (${formData.temuanLainnya.length})`,
                  Icon: AlertTriangle,
                },
                {
                  id: 'attendance' as const,
                  label: `4. Dokumentasi & Daftar Hadir (${formData.daftarHadir?.attendees.length ?? 0})`,
                  Icon: Users,
                },
                {
                  id: 'minutes' as const,
                  label: `5. Formulir Notulen MFK (${formData.notulen?.rows.filter((r) => r.keteranganActionPlan.trim()).length ?? 0}/5)`,
                  Icon: FileText,
                },
              ].map(({ id, label, Icon }) => {
                const active = formTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFormTab(id)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? id === 'photo'
                          ? 'bg-[#00A651] text-white border-[#00A651]'
                          : 'bg-[#0054A6] text-white border-[#0054A6]'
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

            {/* Unified Asisten AI Ronde Fasilitas Panel (accessible from any tab) */}
            {aiAssistantOpen && (
              <div
                className={`px-5 py-3.5 border-b space-y-3 shrink-0 ${
                  isDark
                    ? 'bg-[#0A1D35] border-sky-800/70'
                    : 'bg-[#EFF6FC] border-[#B8D4EE]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#00356B] dark:text-sky-200 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#00A651]" />
                      <span>Asisten AI Ronde Fasilitas — Isi &amp; Sempurnakan Ceklis, Temuan &amp; Notulen MFK</span>
                    </p>
                    <p className={`text-[11px] mt-0.5 ${subtleText}`}>
                      Konteks aktif: <strong>{formData.documentationPhotos?.length ?? 0}</strong> foto ·{' '}
                      <strong>{formCompliance.nonCompliant}</strong> temuan ceklis ·{' '}
                      <strong>{formData.temuanLainnya.length}</strong> hasil temuan ·{' '}
                      <strong>{formData.notulen?.rows.filter((r) => r.keteranganActionPlan.trim()).length ?? 0}/5</strong> butir notulen terisi.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {aiUndoSnapshot && (
                      <button
                        type="button"
                        onClick={handleUndoAiChanges}
                        className="h-7 px-2.5 rounded-lg border border-amber-400/70 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Urungkan AI</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAiAssistantOpen(false)}
                      aria-label="Tutup panel Asisten AI"
                      className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={aiAssistantInput}
                  onChange={(e) => setAiAssistantInput(e.target.value)}
                  placeholder="Tuliskan catatan lapangan singkat atau arahan untuk AI (misal: plafon koridor bocor, APAR dekat lift terhalang troli, kabel panel terbuka — sempurnakan redaksi temuan dan susun action plan 7 hari)..."
                  className={`w-full p-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={aiAssistantLoading || aiChecklistLoading || aiRefineNotesLoading || aiNotulenLoading}
                    onClick={() => void handleRunAiFullAssist()}
                    className="h-8 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    {aiAssistantLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {aiAssistantLoading
                        ? 'Mengisi & Menyempurnakan Semua...'
                        : 'Isi & Sempurnakan Semua Otomatis'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={aiAssistantLoading || aiChecklistLoading}
                    onClick={() => void handleRunAiChecklistAssist(aiAssistantInput)}
                    className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {aiChecklistLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ListChecks className="w-3.5 h-3.5" />
                    )}
                    <span>Isi Ceklis Inspeksi</span>
                  </button>

                  <button
                    type="button"
                    disabled={aiAssistantLoading || aiRefineNotesLoading}
                    onClick={() => void handleRefineChecklistNotes()}
                    className="h-8 px-3 rounded-lg border border-[#0054A6]/40 bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-slate-800 disabled:opacity-60 text-[#0054A6] dark:text-sky-300 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {aiRefineNotesLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" />
                    )}
                    <span>Sempurnakan Catatan Temuan Ceklis</span>
                  </button>

                  <button
                    type="button"
                    disabled={aiAssistantLoading || aiNotulenLoading}
                    onClick={() => void handleRunAiNotulenAssist()}
                    className="h-8 px-3 rounded-lg border border-[#00A651]/45 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-slate-800 disabled:opacity-60 text-[#008C44] dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {aiNotulenLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileText className="w-3.5 h-3.5" />
                    )}
                    <span>Isi &amp; Sempurnakan Notulen MFK</span>
                  </button>
                </div>

                {aiAssistantBanner && (
                  <div
                    className={`rounded-lg border px-3 py-2 text-[11.5px] flex flex-wrap items-center justify-between gap-2 ${
                      aiAssistantBanner.tone === 'error'
                        ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                        : 'bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    }`}
                  >
                    <span className="font-semibold">{aiAssistantBanner.text}</span>
                    {aiAssistantBanner.tone === 'success' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setFormTab('checklist')}
                          className="px-2 py-0.5 rounded border border-[#0054A6]/35 text-[#0054A6] dark:text-sky-300 text-[10.5px] font-semibold cursor-pointer"
                        >
                          Lihat Ceklis
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormTab('findings')}
                          className="px-2 py-0.5 rounded border border-[#0054A6]/35 text-[#0054A6] dark:text-sky-300 text-[10.5px] font-semibold cursor-pointer"
                        >
                          Lihat Temuan
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormTab('minutes')}
                          className="px-2 py-0.5 rounded bg-[#0054A6] text-white text-[10.5px] font-semibold cursor-pointer"
                        >
                          Lihat Notulen MFK
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="p-5 space-y-5 overflow-y-auto flex-1">
                {formError && (
                  <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* TAB 0: FOTO TEMUAN LAPANGAN — AUTO-SYNC CEKLIS INSPEKSI & NOTULEN MFK */}
                {formTab === 'photo' && (
                  <div className="space-y-4">
                    {/* Identitas Singkat Ronde */}
                    <div
                      className={`rounded-xl border p-4 space-y-3 ${
                        isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wide text-[#0054A6] dark:text-sky-300">
                            Foto Temuan Langsung di Lapangan — Otomatis Sesuaikan Ceklis &amp; Notulen MFK
                          </h4>
                          <p className={`text-[11px] mt-0.5 ${subtleText}`}>
                            Tim cukup memotret atau mengunggah foto temuan ronde fasilitas. Sistem otomatis membaca kondisi pada foto lalu mengisi indikator Ceklis Inspeksi (55 item), daftar Hasil Temuan, dan Formulir Notulen MFK.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            Area / Lantai Ronde *
                          </label>
                          <input
                            type="text"
                            list="ft-locations-quick"
                            required
                            value={formData.gambaranUmum.namaSatkerRuangan}
                            onChange={(e) => updateGeneral({ namaSatkerRuangan: e.target.value })}
                            placeholder="Contoh: Lantai Basement / Lantai 3"
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                          <datalist id="ft-locations-quick">
                            <option value="Lantai Basement" />
                            {SAFETY_LOCATIONS.map((loc) => (
                              <option key={loc} value={loc} />
                            ))}
                          </datalist>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            Tahun &amp; Tanggal Ronde *
                          </label>
                          <div className="flex gap-1.5">
                            <select
                              aria-label="Tahun Ronde"
                              value={
                                Number((formData.gambaranUmum.tanggalInspeksi || '').slice(0, 4)) ||
                                new Date().getFullYear()
                              }
                              onChange={(e) =>
                                updateGeneral({
                                  tanggalInspeksi: replaceIsoDateYear(
                                    formData.gambaranUmum.tanggalInspeksi,
                                    Number(e.target.value)
                                  ),
                                })
                              }
                              className={`w-24 shrink-0 h-9 px-2 rounded-lg border text-xs font-mono font-semibold outline-none cursor-pointer ${inputSurface}`}
                            >
                              {getDynamicChecklistYears([
                                Number((formData.gambaranUmum.tanggalInspeksi || '').slice(0, 4)) || 2026,
                              ]).map((yr) => (
                                <option key={yr} value={yr}>
                                  {yr}
                                </option>
                              ))}
                            </select>
                            <input
                              type="date"
                              required
                              value={formData.gambaranUmum.tanggalInspeksi}
                              onChange={(e) => updateGeneral({ tanggalInspeksi: e.target.value })}
                              className={`flex-1 min-w-0 h-9 px-2.5 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            Pelaksana / Tim Ronde
                          </label>
                          <input
                            type="text"
                            value={formData.gambaranUmum.pelaksanaInspeksi}
                            onChange={(e) => updateGeneral({ pelaksanaInspeksi: e.target.value })}
                            placeholder="Nama petugas"
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Capture & Upload Box */}
                    <div
                      className={`rounded-xl border-2 border-dashed p-4 sm:p-5 space-y-3.5 ${
                        isDark
                          ? 'border-emerald-700/60 bg-emerald-950/15'
                          : 'border-[#00A651]/45 bg-emerald-50/45'
                      }`}
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            Titik / Ruangan Spesifik Foto (Opsional)
                          </label>
                          <input
                            type="text"
                            value={photoLocationHint}
                            onChange={(e) => setPhotoLocationHint(e.target.value)}
                            placeholder="Misal: Koridor depan ruang Rekam Medis"
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            Caption Dokumentasi Foto <span className="text-rose-600 dark:text-rose-400">*</span>{' '}
                            <span className={`font-normal ${subtleText}`}>(Wajib diisi — acuan AI bila foto kurang jelas)</span>
                          </label>
                          <input
                            type="text"
                            value={photoNoteHint}
                            onChange={(e) => setPhotoNoteHint(e.target.value)}
                            placeholder="Misal: Plafon koridor bocor menetes saat hujan di depan ruang RM"
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
                        <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={autoAiOnPhoto}
                            onChange={(e) => setAutoAiOnPhoto(e.target.checked)}
                            className="w-4 h-4 rounded accent-[#00A651] cursor-pointer"
                          />
                          <span>
                            Bantu isi Ceklis Inspeksi &amp; Notulen MFK otomatis dengan AI saat foto + caption diunggah
                          </span>
                        </label>
                        {fieldPhotos.some(
                          (p) =>
                            p.officerNote.trim().length > 0 &&
                            (p.status === 'manual' || p.status === 'error' || p.status === 'needs_caption')
                        ) && (
                          <button
                            type="button"
                            onClick={() => void handleAnalyzeAllPendingPhotos()}
                            className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Bantu Analisis Semua Foto dengan AI</span>
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <input
                          ref={cameraCaptureInputRef}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={(e) => {
                            void handleFieldPhotoCaptureOrUpload(e.target.files);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => cameraCaptureInputRef.current?.click()}
                          className="min-h-[42px] px-4 rounded-xl bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-xs"
                        >
                          <Camera className="w-4 h-4" />
                          <span>Ambil Foto Langsung (Kamera)</span>
                        </button>

                        <input
                          ref={multiPhotoInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          multiple
                          onChange={(e) => {
                            void handleFieldPhotoCaptureOrUpload(e.target.files);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => multiPhotoInputRef.current?.click()}
                          className="min-h-[42px] px-4 rounded-xl bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-xs"
                        >
                          <Upload className="w-4 h-4" />
                          <span>Pilih / Unggah Foto Temuan (Bisa Banyak)</span>
                        </button>

                        <span className={`text-[11px] ${subtleText}`}>
                          Maks. 12 foto · {autoAiOnPhoto ? 'Mode Bantuan AI Aktif' : 'Mode Manual (AI bisa dijalankan kapan saja)'}
                        </span>
                      </div>
                    </div>

                    {/* Live Auto-Sync Summary Strip */}
                    {fieldPhotos.some((p) => p.status === 'done') && (
                      <div
                        className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
                          isDark
                            ? 'bg-sky-950/35 border-sky-800/70 text-sky-100'
                            : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#00356B]'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
                          <span>
                            {fieldPhotos.filter((p) => p.status === 'done').length} foto tersinkron ·{' '}
                            <strong>{formCompliance.nonCompliant}</strong> indikator ceklis ditandai temuan ·{' '}
                            <strong>
                              {formData.notulen?.rows.filter((r) => r.keteranganActionPlan.trim()).length ?? 0}/5
                            </strong>{' '}
                            butir Notulen MFK terisi otomatis
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setFormTab('checklist')}
                            className="h-7 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-[#0054A6]/35 text-[#0054A6] dark:text-sky-300 text-[11px] font-semibold cursor-pointer"
                          >
                            Tinjau Ceklis Inspeksi
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormTab('minutes')}
                            className="h-7 px-2.5 rounded-lg bg-[#0054A6] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Tinjau Notulen MFK
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Uploaded Field Photos + Per-Photo Auto-Sync Breakdown */}
                    {fieldPhotos.length === 0 ? (
                      <div
                        className={`rounded-xl border p-8 text-center space-y-2 ${
                          isDark ? 'border-slate-800 bg-slate-900/30' : 'border-[#DCE7F3] bg-slate-50/70'
                        }`}
                      >
                        <Camera className="w-8 h-8 mx-auto text-[#0054A6] dark:text-sky-400 opacity-75" />
                        <p className="text-xs font-bold">
                          Belum ada foto temuan yang diambil pada ronde ini
                        </p>
                        <p className={`text-[11px] max-w-md mx-auto ${subtleText}`}>
                          Klik <strong>Ambil Foto Langsung</strong> atau <strong>Pilih / Unggah Foto Temuan</strong> di atas. Setiap foto akan langsung dianalisis untuk mencentang Ceklis Inspeksi A–D dan mengisi Formulir Notulen MFK secara otomatis.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {fieldPhotos.map((entry, idx) => (
                          <div
                            key={entry.id}
                            className={`rounded-xl border overflow-hidden ${
                              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-[#DCE7F3]'
                            }`}
                          >
                            <div className="grid grid-cols-1 md:grid-cols-12">
                              {/* Thumbnail */}
                              <div className="md:col-span-4 lg:col-span-3 relative bg-slate-100 dark:bg-slate-800 min-h-[165px]">
                                <img
                                  src={entry.dataUrl}
                                  alt={entry.analysis?.photoCaption || entry.fileName}
                                  className="w-full h-full max-h-[230px] object-cover"
                                />
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-950/75 text-white font-mono text-[10px] font-bold">
                                  Foto #{idx + 1}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFieldPhoto(entry.id)}
                                  aria-label={`Hapus foto ${idx + 1}`}
                                  className="absolute top-2 right-2 p-1.5 rounded-md bg-slate-950/75 text-white hover:bg-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Analysis Result & Required Caption Input */}
                              <div className="md:col-span-8 lg:col-span-9 p-3.5 space-y-2.5">
                                {/* Always-editable required caption field so AI can read findings even if the photo is unclear */}
                                <div
                                  className={`rounded-lg border p-2.5 space-y-1.5 ${
                                    !entry.officerNote.trim()
                                      ? isDark
                                        ? 'bg-amber-950/35 border-amber-700/80'
                                        : 'bg-amber-50 border-amber-300'
                                      : isDark
                                        ? 'bg-slate-800/50 border-slate-700'
                                        : 'bg-[#F8FBFE] border-[#DCE7F3]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <label className="text-[11px] font-bold flex items-center gap-1">
                                      <span>Caption Dokumentasi</span>
                                      <span className="text-rose-600 dark:text-rose-400">*</span>
                                      {!entry.officerNote.trim() && (
                                        <span className="text-amber-700 dark:text-amber-300 font-semibold">
                                          (Wajib diisi agar terbaca AI)
                                        </span>
                                      )}
                                    </label>
                                    {entry.status === 'done' && (
                                      <button
                                        type="button"
                                        disabled={!entry.officerNote.trim()}
                                        onClick={() => void handleRetryPhotoAnalysis(entry.id)}
                                        className="h-6 px-2 rounded border border-[#0054A6]/35 bg-white dark:bg-slate-900 text-[#0054A6] dark:text-sky-300 text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                      >
                                        <RefreshCw className="w-2.5 h-2.5" />
                                        <span>Analisis Ulang AI</span>
                                      </button>
                                    )}
                                  </div>
                                  <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                      type="text"
                                      value={entry.officerNote}
                                      onChange={(e) => handleUpdatePhotoCaption(entry.id, e.target.value)}
                                      placeholder="Wajib tulis kondisi/temuan pada foto ini (misal: APAR di koridor terhalang troli & tidak ada segel)..."
                                      className={`flex-1 h-8 px-2.5 rounded-md border text-xs outline-none ${inputSurface}`}
                                    />
                                    {(entry.status === 'needs_caption' || entry.status === 'manual') && (
                                      <button
                                        type="button"
                                        disabled={!entry.officerNote.trim()}
                                        onClick={() => void handleRetryPhotoAnalysis(entry.id)}
                                        className="h-8 px-3 rounded-md bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-50 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                                      >
                                        <Sparkles className="w-3.5 h-3.5" />
                                        <span>Analisis Foto + Caption dengan AI</span>
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {entry.status === 'needs_caption' && (
                                  <p className="text-[11px] font-medium text-amber-800 dark:text-amber-200">
                                    Mohon lengkapi caption di atas terlebih dahulu. Caption dipakai AI bersama foto (dan sebagai cadangan utama jika foto buram/kurang jelas).
                                  </p>
                                )}

                                {entry.status === 'manual' && (
                                  <p className={`text-[11px] ${subtleText}`}>
                                    Foto &amp; caption tersimpan dalam mode manual. Anda tetap dapat mengklik <strong>Analisis Foto + Caption dengan AI</strong> kapan saja.
                                  </p>
                                )}

                                {entry.status === 'analyzing' && (
                                  <div className="flex items-center gap-2.5 py-3 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
                                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                                    <span>
                                      Menganalisis foto &amp; caption temuan lalu menyesuaikan Ceklis Inspeksi + Formulir Notulen MFK...
                                    </span>
                                  </div>
                                )}

                                {entry.status === 'error' && (
                                  <div className="space-y-2 py-1">
                                    <div className="text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-start gap-2">
                                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                      <span>{entry.error || 'Gagal menganalisis foto.'}</span>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={!entry.officerNote.trim()}
                                      onClick={() => void handleRetryPhotoAnalysis(entry.id)}
                                      className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-50 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                      <span>Coba Analisis Ulang</span>
                                    </button>
                                  </div>
                                )}

                                {entry.status === 'done' && entry.analysis && (
                                  <>
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div>
                                        <p className={`text-[11px] ${subtleText}`}>
                                          Lokasi: <strong className="text-slate-700 dark:text-slate-200">{entry.analysis.detectedArea}</strong>
                                          {' · '}PIC: <strong className="text-slate-700 dark:text-slate-200">{entry.analysis.suggestedPic}</strong>
                                        </p>
                                      </div>
                                      <span
                                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold shrink-0 ${
                                          entry.analysis.hasFinding
                                            ? entry.analysis.severity === 'Tinggi'
                                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        }`}
                                      >
                                        {entry.analysis.hasFinding
                                          ? `Temuan · Prioritas ${entry.analysis.severity}`
                                          : 'Kondisi Sesuai Standar'}
                                      </span>
                                    </div>

                                    <div
                                      className={`rounded-lg px-3 py-2 text-[11.5px] space-y-1 ${
                                        isDark ? 'bg-slate-800/70' : 'bg-slate-50'
                                      }`}
                                    >
                                      <p>
                                        <span className="font-semibold">Temuan:</span> {entry.analysis.findingSummary}
                                      </p>
                                      <p>
                                        <span className="font-semibold">Tindak Lanjut:</span> {entry.analysis.recommendedAction}
                                      </p>
                                    </div>

                                    {/* Synced Checklist Indicators */}
                                    {entry.analysis.checklistUpdates.length > 0 && (
                                      <div className="space-y-1">
                                        <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#0054A6] dark:text-sky-400">
                                          Otomatis Disesuaikan di Ceklis Inspeksi:
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                          {entry.analysis.checklistUpdates.map((upd) => (
                                            <button
                                              key={upd.itemId}
                                              type="button"
                                              onClick={() => {
                                                setSectionFilter(upd.section);
                                                setFormTab('checklist');
                                              }}
                                              className={`text-left px-2 py-1 rounded-md border text-[10.5px] font-semibold cursor-pointer ${
                                                upd.isCompliant
                                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                                                  : 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-200'
                                              }`}
                                            >
                                              {upd.itemLabel} → <strong>{upd.answer}</strong>{' '}
                                              ({upd.isCompliant ? 'Sesuai' : 'Temuan'})
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    )}

                                    {/* Synced Notulen MFK Rows */}
                                    {entry.analysis.notulenUpdates.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                        <span className="text-[10.5px] font-bold uppercase tracking-wide text-[#00A651] dark:text-emerald-400">
                                          Masuk ke Notulen MFK:
                                        </span>
                                        {entry.analysis.notulenUpdates.map((nu) => (
                                          <button
                                            key={nu.rowNo}
                                            type="button"
                                            onClick={() => setFormTab('minutes')}
                                            className="px-2 py-0.5 rounded-md border border-[#0054A6]/30 bg-[#EFF6FC] dark:bg-sky-950/50 text-[#0054A6] dark:text-sky-300 text-[10.5px] font-semibold cursor-pointer"
                                          >
                                            Butir {nu.rowNo} ({nu.statusKet})
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 1: GAMBARAN UMUM + 55-ITEM CHECKLIST A–D */}
                {formTab === 'checklist' && (
                  <div className="space-y-5">
                    {/* A. GAMBARAN UMUM */}
                    <div
                      className={`rounded-xl border p-4 space-y-3 ${
                        isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                      }`}
                    >
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#0054A6] dark:text-sky-300">
                        A. Gambaran Umum
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold mb-1">
                            1. Nama Satker / Ruangan *
                          </label>
                          <input
                            type="text"
                            list="ft-locations"
                            required
                            value={formData.gambaranUmum.namaSatkerRuangan}
                            onChange={(e) => updateGeneral({ namaSatkerRuangan: e.target.value })}
                            placeholder="Contoh: Lantai Basement"
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                          <datalist id="ft-locations">
                            <option value="Lantai Basement" />
                            {SAFETY_LOCATIONS.map((loc) => (
                              <option key={loc} value={loc} />
                            ))}
                          </datalist>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold mb-1">
                            2. Jenis Pelayanan
                          </label>
                          <input
                            type="text"
                            value={formData.gambaranUmum.jenisPelayanan}
                            onChange={(e) => updateGeneral({ jenisPelayanan: e.target.value })}
                            placeholder="Contoh: Penunjang, Utilitas, Rekam Medis & Parkir"
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            3a. Jumlah Petugas Medis (orang)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={formData.gambaranUmum.jumlahPetugasMedis}
                            onChange={(e) => updateGeneral({ jumlahPetugasMedis: e.target.value })}
                            placeholder="0"
                            className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            3b. Petugas Non Medis (orang)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={formData.gambaranUmum.jumlahPetugasNonMedis}
                            onChange={(e) => updateGeneral({ jumlahPetugasNonMedis: e.target.value })}
                            placeholder="0"
                            className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            4. Kapasitas Pasien (R. Perawatan)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={formData.gambaranUmum.kapasitasPasien}
                            onChange={(e) => updateGeneral({ kapasitasPasien: e.target.value })}
                            placeholder="0"
                            className={`w-full h-9 px-3 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            5. Tahun &amp; Tanggal Inspeksi *
                          </label>
                          <div className="flex gap-1.5">
                            <select
                              aria-label="Tahun Inspeksi Ronde Fasilitas"
                              value={
                                Number((formData.gambaranUmum.tanggalInspeksi || '').slice(0, 4)) ||
                                new Date().getFullYear()
                              }
                              onChange={(e) =>
                                updateGeneral({
                                  tanggalInspeksi: replaceIsoDateYear(
                                    formData.gambaranUmum.tanggalInspeksi,
                                    Number(e.target.value)
                                  ),
                                })
                              }
                              className={`w-24 shrink-0 h-9 px-2 rounded-lg border text-xs font-mono font-semibold outline-none cursor-pointer ${inputSurface}`}
                            >
                              {getDynamicChecklistYears([
                                Number((formData.gambaranUmum.tanggalInspeksi || '').slice(0, 4)) || 2026,
                              ]).map((yr) => (
                                <option key={yr} value={yr}>
                                  {yr}
                                </option>
                              ))}
                            </select>
                            <input
                              type="date"
                              required
                              value={formData.gambaranUmum.tanggalInspeksi}
                              onChange={(e) => updateGeneral({ tanggalInspeksi: e.target.value })}
                              className={`flex-1 min-w-0 h-9 px-2.5 rounded-lg border text-xs font-mono outline-none ${inputSurface}`}
                            />
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold mb-1">
                            Pelaksana Inspeksi K3
                          </label>
                          <input
                            type="text"
                            value={formData.gambaranUmum.pelaksanaInspeksi}
                            onChange={(e) => updateGeneral({ pelaksanaInspeksi: e.target.value })}
                            placeholder="Contoh: Dhea Rosana"
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold mb-1">
                            Mengetahui / Perwakilan Unit
                          </label>
                          <input
                            type="text"
                            value={formData.gambaranUmum.perwakilanUnit}
                            onChange={(e) => updateGeneral({ perwakilanUnit: e.target.value })}
                            placeholder="Contoh: Uli Puspita Sari"
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Section Filter & Quick Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSectionFilter('ALL')}
                          className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                            sectionFilter === 'ALL'
                              ? 'bg-[#0054A6] text-white border-[#0054A6]'
                              : isDark
                                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                                : 'border-[#CBDCEB] text-slate-700 hover:bg-[#EFF6FC]'
                          }`}
                        >
                          Semua (55)
                        </button>
                        {FACILITY_TOUR_SECTIONS.map((sec) => {
                          const st = formCompliance.sectionStats[sec.id];
                          const active = sectionFilter === sec.id;
                          return (
                            <button
                              key={sec.id}
                              type="button"
                              onClick={() => setSectionFilter(sec.id)}
                              className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-[#0054A6] text-white border-[#0054A6]'
                                  : isDark
                                    ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                                    : 'border-[#CBDCEB] text-slate-700 hover:bg-[#EFF6FC]'
                              }`}
                            >
                              {sec.shortTitle} ({st.total})
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAiChecklistOpen((v) => !v)}
                          className={`h-8 px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            aiChecklistOpen
                              ? 'bg-[#0054A6] text-white'
                              : 'bg-[#0054A6]/10 hover:bg-[#0054A6]/20 text-[#0054A6] dark:bg-sky-950/60 dark:text-sky-300 border border-[#0054A6]/35'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Bantu Isi Ceklis dengan AI</span>
                        </button>
                        <button
                          type="button"
                          onClick={applyLocationToAllRows}
                          className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            isDark
                              ? 'border-slate-700 text-sky-300 hover:bg-slate-800'
                              : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'
                          }`}
                        >
                          Isi Lokasi ke Semua Baris
                        </button>
                        <button
                          type="button"
                          onClick={setAllCompliant}
                          className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            isDark
                              ? 'border-emerald-800 text-emerald-300 hover:bg-emerald-950/50'
                              : 'border-emerald-200 text-[#00A651] hover:bg-emerald-50'
                          }`}
                        >
                          Reset Semua Sesuai
                        </button>
                      </div>
                    </div>

                    {/* Optional AI Assist Panel for Ceklis Inspeksi */}
                    {aiChecklistOpen && (
                      <div
                        className={`rounded-xl border p-4 space-y-3 ${
                          isDark
                            ? 'bg-sky-950/25 border-sky-800/70'
                            : 'bg-[#EFF6FC] border-[#B8D4EE]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-[#00356B] dark:text-sky-200 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-[#00A651]" />
                              <span>Opsi Bantuan AI — Penyesuaian Ceklis Inspeksi (55 Indikator)</span>
                            </p>
                            <p className={`text-[11px] mt-0.5 ${subtleText}`}>
                              AI membaca {formData.documentationPhotos?.length ?? 0} foto lapangan yang sudah diunggah dan/atau catatan singkat di bawah untuk otomatis menandai indikator yang sesuai atau temuan.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setFormTab('photo')}
                            className="h-7 px-2.5 rounded-lg border border-[#0054A6]/35 bg-white dark:bg-slate-900 text-[#0054A6] dark:text-sky-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Camera className="w-3 h-3" />
                            <span>Tambah / Kelola Foto ({formData.documentationPhotos?.length ?? 0})</span>
                          </button>
                        </div>

                        <textarea
                          rows={2}
                          value={aiChecklistNotes}
                          onChange={(e) => setAiChecklistNotes(e.target.value)}
                          placeholder="Opsional: ketik ringkasan kondisi/temuan lapangan (misal: plafon bocor di ruang RM, kabel panel berantakan, APAR dekat lift terhalang troli)..."
                          className={`w-full p-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className={`text-[11px] ${subtleText}`}>
                            Seluruh hasil penyesuaian AI tetap dapat Anda ubah manual di tabel ceklis.
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {aiUndoSnapshot && (
                              <button
                                type="button"
                                onClick={handleUndoAiChanges}
                                className="h-8 px-2.5 rounded-lg border border-amber-400/70 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Urungkan</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={aiRefineNotesLoading || aiChecklistLoading}
                              onClick={() => void handleRefineChecklistNotes()}
                              className="h-8 px-3 rounded-lg border border-[#0054A6]/40 bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-slate-800 disabled:opacity-60 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {aiRefineNotesLoading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Wand2 className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {aiRefineNotesLoading
                                  ? 'Menyempurnakan Catatan...'
                                  : 'Sempurnakan Catatan Temuan'}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={aiChecklistLoading || aiRefineNotesLoading}
                              onClick={() => void handleRunAiChecklistAssist()}
                              className="h-8 px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {aiChecklistLoading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {aiChecklistLoading
                                  ? 'Menyesuaikan Ceklis dengan AI...'
                                  : 'Sesuaikan Ceklis dengan AI'}
                              </span>
                            </button>
                          </div>
                        </div>

                        {aiChecklistBanner && (
                          <div
                            className={`rounded-lg border px-3 py-2 text-[11.5px] space-y-1.5 ${
                              aiChecklistBanner.tone === 'error'
                                ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                            }`}
                          >
                            <p className="font-semibold">{aiChecklistBanner.text}</p>
                            {aiChecklistBanner.items && aiChecklistBanner.items.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {aiChecklistBanner.items.map((upd) => (
                                  <span
                                    key={upd.itemId}
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                      upd.isCompliant
                                        ? 'bg-white/80 dark:bg-slate-900/60 border-emerald-300 text-emerald-800 dark:text-emerald-300'
                                        : 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 text-amber-900 dark:text-amber-200'
                                    }`}
                                  >
                                    {upd.itemLabel} → {upd.answer}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Checklist Tables by Section (A, B, C, D) */}
                    {visibleSectionsInForm.map((sec) => {
                      const secItems = FACILITY_TOUR_TEMPLATE_ITEMS.filter((t) => t.section === sec.id);
                      const entryMap = new Map(formData.items.map((e) => [e.id, e]));
                      let lastGroupKey = '';

                      return (
                        <div
                          key={sec.id}
                          className={`rounded-xl border overflow-hidden ${
                            isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
                          }`}
                        >
                          <div
                            className={`px-4 py-2.5 border-b flex items-center justify-between gap-2 ${
                              isDark
                                ? 'bg-[#0B1728] border-slate-800 text-sky-300'
                                : 'bg-[#EFF6FC] border-[#DCE7F3] text-[#003B73]'
                            }`}
                          >
                            <span className="text-xs font-bold">{sec.title}</span>
                            <span className="font-mono text-[11px] font-semibold tabular-nums">
                              {formCompliance.sectionStats[sec.id].compliant}/
                              {formCompliance.sectionStats[sec.id].applicable} sesuai
                            </span>
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse min-w-[680px] text-xs">
                              <thead>
                                <tr
                                  className={`border-b text-[10px] font-semibold uppercase tracking-wide ${
                                    isDark
                                      ? 'bg-slate-900/70 border-slate-800 text-slate-400'
                                      : 'bg-slate-50 border-slate-200 text-slate-600'
                                  }`}
                                >
                                  <th className={`py-2 px-3 w-12 text-center sticky left-0 z-20 ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>NO</th>
                                  <th className={`py-2 px-3 min-w-[180px] sticky left-12 z-20 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)] ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>KONDISI</th>
                                  <th className="py-2 px-2 w-44 text-center">JAWABAN (Ya / Tidak / NA)</th>
                                  <th className="py-2 px-2 w-32">Lokasi / Area / Ruang</th>
                                  <th className="py-2 px-3 w-40">KETERANGAN</th>
                                </tr>
                              </thead>
                              <tbody className={isDark ? 'divide-y divide-slate-800/80' : 'divide-y divide-slate-100'}>
                                {secItems.map((tpl) => {
                                  const entry = entryMap.get(tpl.id) ?? {
                                    id: tpl.id,
                                    section: tpl.section,
                                    answer: tpl.safeAnswer,
                                    lokasiArea: formData.gambaranUmum.namaSatkerRuangan,
                                    keterangan: '',
                                  };
                                  const compliant = isFacilityTourAnswerCompliant(tpl, entry.answer);
                                  const groupKey = `${tpl.section}-${tpl.groupNo}-${tpl.groupTitle}`;
                                  const showGroupHeader = Boolean(tpl.subCode) && groupKey !== lastGroupKey;
                                  lastGroupKey = groupKey;

                                  return (
                                    <Fragment key={tpl.id}>
                                      {showGroupHeader && (
                                        <tr
                                          className={
                                            isDark
                                              ? 'bg-slate-900/40 text-slate-200'
                                              : 'bg-slate-50/70 text-slate-800'
                                          }
                                        >
                                          <td className="py-1.5 px-3 text-center font-mono font-bold">
                                            {tpl.groupNo}
                                          </td>
                                          <td colSpan={4} className="py-1.5 px-3 font-semibold text-xs">
                                            {tpl.groupTitle}
                                          </td>
                                        </tr>
                                      )}
                                      <tr
                                        className={
                                          !compliant
                                            ? isDark
                                              ? 'bg-amber-950/25'
                                              : 'bg-amber-50/70'
                                            : undefined
                                        }
                                      >
                                        <td className={`py-2 px-3 text-center font-mono text-[11px] text-slate-500 sticky left-0 z-10 ${!compliant ? (isDark ? 'bg-amber-950' : 'bg-amber-50') : isDark ? 'bg-slate-900' : 'bg-white'}`}>
                                          {tpl.subCode ? '' : tpl.groupNo}
                                        </td>
                                        <td className={`py-2 px-3 sticky left-12 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)] ${!compliant ? (isDark ? 'bg-amber-950' : 'bg-amber-50') : isDark ? 'bg-slate-900' : 'bg-white'}`}>
                                          <div className={tpl.subCode ? 'pl-2' : 'font-medium'}>
                                            {tpl.subCode && (
                                              <span className="font-mono text-slate-500 mr-1.5">
                                                {tpl.subCode}
                                              </span>
                                            )}
                                            <span>{tpl.conditionLabel}</span>
                                          </div>
                                          {tpl.safeAnswer === 'Tidak' && (
                                            <div className="pl-2 text-[10px] text-slate-400">
                                              Standar aman: Tidak (jawaban Ya = temuan)
                                            </div>
                                          )}
                                        </td>
                                        <td className="py-2 px-2 text-center">
                                          <div className="inline-flex items-center gap-1">
                                            {(['Ya', 'Tidak', 'NA'] as FacilityTourAnswer[]).map(
                                              (opt) => {
                                                const selected = entry.answer === opt;
                                                const optIsSafe = isFacilityTourAnswerCompliant(tpl, opt);
                                                let btnClass = isDark
                                                  ? 'border-slate-700 text-slate-400 hover:border-slate-500'
                                                  : 'border-slate-300 text-slate-600 hover:border-slate-400';
                                                if (selected) {
                                                  if (opt === 'NA') {
                                                    btnClass = 'bg-slate-600 text-white border-slate-600';
                                                  } else if (optIsSafe) {
                                                    btnClass = 'bg-[#00A651] text-white border-[#00A651]';
                                                  } else {
                                                    btnClass = 'bg-amber-600 text-white border-amber-600';
                                                  }
                                                }
                                                return (
                                                  <button
                                                    key={opt}
                                                    type="button"
                                                    onClick={() => updateCheckItem(tpl.id, { answer: opt })}
                                                    className={`h-7 px-2 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${btnClass}`}
                                                  >
                                                    {opt}
                                                  </button>
                                                );
                                              }
                                            )}
                                          </div>
                                        </td>
                                        <td className="py-2 px-2">
                                          <input
                                            type="text"
                                            value={entry.lokasiArea}
                                            onChange={(e) =>
                                              updateCheckItem(tpl.id, { lokasiArea: e.target.value })
                                            }
                                            placeholder={formData.gambaranUmum.namaSatkerRuangan || 'Lokasi'}
                                            className={`w-full h-7 px-2 rounded border text-[11px] outline-none ${inputSurface}`}
                                          />
                                        </td>
                                        <td className="py-2 px-3">
                                          <div className="flex items-center gap-1">
                                            <input
                                              type="text"
                                              value={entry.keterangan}
                                              onChange={(e) =>
                                                updateCheckItem(tpl.id, { keterangan: e.target.value })
                                              }
                                              placeholder={
                                                !compliant ? 'Jelaskan temuan ketidaksesuaian...' : 'Opsional'
                                              }
                                              className={`w-full h-7 px-2 rounded border text-[11px] outline-none ${inputSurface}`}
                                            />
                                            {(!compliant || entry.keterangan.trim().length > 0) && (
                                              <button
                                                type="button"
                                                disabled={refiningChecklistItemId === tpl.id || aiRefineNotesLoading}
                                                onClick={() => void handleRefineChecklistNotes(tpl.id)}
                                                title="Sempurnakan catatan temuan ini dengan AI"
                                                aria-label={`Sempurnakan keterangan ${tpl.conditionLabel} dengan AI`}
                                                className="h-7 w-7 shrink-0 rounded border border-[#0054A6]/35 bg-[#EFF6FC] hover:bg-[#DCEBFA] dark:bg-sky-950/60 dark:border-sky-700 text-[#0054A6] dark:text-sky-300 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                                              >
                                                {refiningChecklistItemId === tpl.id ? (
                                                  <Loader2 className="w-3 h-3 animate-spin" />
                                                ) : (
                                                  <Wand2 className="w-3 h-3" />
                                                )}
                                              </button>
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    </Fragment>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })}

                    {/* Keterangan Kolom Legend */}
                    <div
                      className={`rounded-xl border p-3.5 text-[11px] space-y-1 ${
                        isDark ? 'bg-slate-900/50 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <p className="font-semibold text-slate-800 dark:text-slate-200">Keterangan Kolom:</p>
                      <p><span className="font-semibold">Kondisi:</span> Keadaan yang ada di lapangan baik itu di area kerja maupun ruangan.</p>
                      <p><span className="font-semibold">Jawaban:</span> Hasil observasi yang dilakukan pada area tersebut baik itu Ya, Tidak, atau NA.</p>
                      <p><span className="font-semibold">NA (Not Applicable):</span> Tidak dapat diterapkan di area tersebut (tidak mengurangi skor kepatuhan).</p>
                      <p><span className="font-semibold">Lokasi/Area/Ruang:</span> Tempat yang dilakukan observasi dan ditemukan ketidaksesuaian.</p>
                      <p><span className="font-semibold">Keterangan:</span> Hal-hal yang perlu dijelaskan lebih lanjut terhadap kondisi temuan ketidaksesuaian.</p>
                    </div>
                  </div>
                )}

                {/* TAB 2: HASIL TEMUAN / KONDISI LAINNYA */}
                {formTab === 'findings' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold">Hasil Temuan / Kondisi Lainnya</h4>
                        <p className={`text-xs ${subtleText}`}>
                          Catat seluruh temuan fisik, kelistrikan, kebersihan, rambu, atau wawancara staf di lapangan.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={aiFindingsLoading}
                          onClick={() => void handleRunAiFindingsAssist()}
                          className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          {aiFindingsLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {aiFindingsLoading
                              ? 'Menyempurnakan Temuan...'
                              : 'Bantu Isi & Sempurnakan dengan AI'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBulkPasteOpen((v) => !v)}
                          className={`h-8 px-3 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                            isDark
                              ? 'border-slate-700 text-sky-300 hover:bg-slate-800'
                              : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'
                          }`}
                        >
                          {bulkPasteOpen ? 'Tutup Input Massal' : 'Tempel Banyak Baris'}
                        </button>
                      </div>
                    </div>

                    {aiFindingsBanner && (
                      <div
                        className={`rounded-lg border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
                          aiFindingsBanner.tone === 'error'
                            ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                            : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        }`}
                      >
                        <span className="font-semibold">{aiFindingsBanner.text}</span>
                        {aiUndoSnapshot && aiFindingsBanner.tone === 'success' && (
                          <button
                            type="button"
                            onClick={handleUndoAiChanges}
                            className="h-6 px-2 rounded border border-amber-400/70 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Urungkan</span>
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newFindingText}
                        onChange={(e) => setNewFindingText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addSingleFinding();
                          }
                        }}
                        placeholder="Ketik temuan baru lalu tekan Enter (misal: Plafon bekas bocor di ruang Control Room)..."
                        className={`flex-1 h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                      />
                      <button
                        type="button"
                        onClick={addSingleFinding}
                        className="h-9 px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah</span>
                      </button>
                    </div>

                    {bulkPasteOpen && (
                      <div className="space-y-2">
                        <textarea
                          rows={4}
                          value={bulkFindingsText}
                          onChange={(e) => setBulkFindingsText(e.target.value)}
                          placeholder="Tempel daftar temuan (satu temuan per baris, nomor urut otomatis dibersihkan)..."
                          className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={addBulkFindings}
                            className="h-8 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
                          >
                            Tambahkan Semua Baris
                          </button>
                        </div>
                      </div>
                    )}

                    {formData.temuanLainnya.length === 0 ? (
                      <div
                        className={`rounded-xl border border-dashed p-8 text-center text-xs ${
                          isDark ? 'border-slate-700 text-slate-400' : 'border-[#CBDCEB] text-slate-500'
                        }`}
                      >
                        Belum ada catatan temuan tambahan.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {formData.temuanLainnya.map((finding, idx) => (
                          <div
                            key={`find-${idx}`}
                            className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${
                              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                            }`}
                          >
                            <span className="font-mono text-xs font-bold text-[#0054A6] dark:text-sky-400 w-6 shrink-0 tabular-nums">
                              {idx + 1}.
                            </span>
                            <input
                              type="text"
                              value={finding}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  temuanLainnya: prev.temuanLainnya.map((item, i) =>
                                    i === idx ? e.target.value : item
                                  ),
                                }))
                              }
                              className="flex-1 bg-transparent text-xs outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setFormData((prev) => ({
                                  ...prev,
                                  temuanLainnya: prev.temuanLainnya.filter((_, i) => i !== idx),
                                }))
                              }
                              aria-label={`Hapus temuan ${idx + 1}`}
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: DOKUMENTASI FOTO & DAFTAR HADIR (FRM/MHG/HCT/021-00) */}
                {formTab === 'attendance' && (
                  <div className="space-y-5">
                    {/* Dokumentasi Foto & Lampiran PDF */}
                    <div
                      className={`rounded-xl border p-4 space-y-3 ${
                        isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wide text-[#0054A6] dark:text-sky-300">
                            Dokumentasi Facility Tour &amp; Lampiran PDF
                          </h4>
                          <p className={`text-[11px] ${subtleText}`}>
                            Unggah foto kegiatan inspeksi lapangan (maks. 2 MB/foto) atau scan PDF bundel formulir (maks. 5 MB).
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            ref={photoInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            multiple
                            onChange={(e) => handlePhotoUpload(e.target.files)}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => photoInputRef.current?.click()}
                            className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>Tambah Foto</span>
                          </button>

                          <input
                            ref={pdfInputRef}
                            type="file"
                            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                            onChange={(e) => handleAttachmentUpload(e.target.files?.[0])}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => pdfInputRef.current?.click()}
                            className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                              isDark
                                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                                : 'border-[#CBDCEB] bg-white text-[#0054A6] hover:bg-[#EFF6FC]'
                            }`}
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>{attachment ? 'Ganti Lampiran PDF' : 'Unggah PDF / Scan'}</span>
                          </button>
                        </div>
                      </div>

                      {attachment && (
                        <div className="flex items-center justify-between gap-2 text-xs text-[#00A651] dark:text-emerald-400 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/60 rounded-lg px-3 py-2">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Paperclip className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{attachment.fileName}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setAttachment(undefined)}
                            className="text-slate-400 hover:text-rose-500 cursor-pointer"
                            aria-label="Hapus lampiran"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {formData.documentationPhotos && formData.documentationPhotos.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                          {formData.documentationPhotos.map((photo) => (
                            <div
                              key={photo.id}
                              className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900"
                            >
                              <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-800">
                                <img
                                  src={photo.dataUrl}
                                  alt={photo.caption}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFieldPhoto(photo.id)}
                                  aria-label="Hapus foto"
                                  className="absolute top-1.5 right-1.5 p-1 rounded-md bg-slate-950/70 text-white hover:bg-rose-600 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                              <div className="p-1.5 border-t border-slate-100 dark:border-slate-800">
                                <input
                                  type="text"
                                  required
                                  value={photo.caption}
                                  onChange={(e) => handleUpdatePhotoCaption(photo.id, e.target.value)}
                                  placeholder="Caption foto wajib diisi *"
                                  className={`w-full px-2 py-1 text-[11px] rounded border outline-none ${
                                    !photo.caption.trim()
                                      ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100 placeholder:text-amber-700 dark:placeholder:text-amber-300'
                                      : 'border-transparent bg-transparent'
                                  }`}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* DAFTAR HADIR (FRM/MHG/HCT/021-00) */}
                    {formData.daftarHadir && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wide text-[#0054A6] dark:text-sky-300">
                              Daftar Hadir Facility Tour ({FACILITY_TOUR_ATTENDANCE_DOC_CODE})
                            </h4>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                daftarHadir: prev.daftarHadir
                                  ? {
                                      ...prev.daftarHadir,
                                      attendees: [
                                        ...prev.daftarHadir.attendees,
                                        {
                                          id: `att-${Date.now()}`,
                                          nik: '',
                                          namaLengkap: '',
                                          posisiJabatan: '',
                                          divisiDepartemen: prev.daftarHadir.deptUnit || 'FMSGA',
                                          jamHadir: '14.00',
                                        },
                                      ],
                                    }
                                  : prev.daftarHadir,
                              }))
                            }
                            className="h-8 px-3 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Tambah Peserta</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold mb-1">Topik</label>
                            <input
                              type="text"
                              value={formData.daftarHadir.topik}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  daftarHadir: prev.daftarHadir
                                    ? { ...prev.daftarHadir, topik: e.target.value }
                                    : prev.daftarHadir,
                                }))
                              }
                              className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold mb-1">Dept / Unit</label>
                            <input
                              type="text"
                              value={formData.daftarHadir.deptUnit}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  daftarHadir: prev.daftarHadir
                                    ? { ...prev.daftarHadir, deptUnit: e.target.value }
                                    : prev.daftarHadir,
                                }))
                              }
                              className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold mb-1">Tempat</label>
                            <input
                              type="text"
                              value={formData.daftarHadir.tempat}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  daftarHadir: prev.daftarHadir
                                    ? { ...prev.daftarHadir, tempat: e.target.value }
                                    : prev.daftarHadir,
                                }))
                              }
                              className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                            />
                          </div>
                        </div>

                        <div className="overflow-x-auto rounded-xl border border-[#DCE7F3] dark:border-slate-800">
                          <table className="w-full text-left border-collapse min-w-[680px] text-xs">
                            <thead>
                              <tr
                                className={`border-b text-[10px] font-semibold uppercase ${
                                  isDark
                                    ? 'bg-slate-900/70 border-slate-800 text-slate-400'
                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}
                              >
                                <th className="py-2 px-2.5 w-10 text-center">No</th>
                                <th className="py-2 px-2 w-24">NIK</th>
                                <th className="py-2 px-2">Nama Lengkap</th>
                                <th className="py-2 px-2">Posisi Jabatan</th>
                                <th className="py-2 px-2">Divisi / Departemen</th>
                                <th className="py-2 px-2 w-24">Jam Hadir</th>
                                <th className="py-2 px-2 w-10"></th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {formData.daftarHadir.attendees.map((att, idx) => (
                                <tr key={att.id}>
                                  <td className="py-1.5 px-2.5 text-center font-mono text-slate-500">
                                    {idx + 1}
                                  </td>
                                  <td className="py-1.5 px-2">
                                    <input
                                      type="text"
                                      value={att.nik}
                                      onChange={(e) =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          daftarHadir: prev.daftarHadir
                                            ? {
                                                ...prev.daftarHadir,
                                                attendees: prev.daftarHadir.attendees.map((a) =>
                                                  a.id === att.id ? { ...a, nik: e.target.value } : a
                                                ),
                                              }
                                            : prev.daftarHadir,
                                        }))
                                      }
                                      placeholder="-"
                                      className={`w-full h-7 px-2 rounded border text-[11px] font-mono outline-none ${inputSurface}`}
                                    />
                                  </td>
                                  <td className="py-1.5 px-2">
                                    <input
                                      type="text"
                                      value={att.namaLengkap}
                                      onChange={(e) =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          daftarHadir: prev.daftarHadir
                                            ? {
                                                ...prev.daftarHadir,
                                                attendees: prev.daftarHadir.attendees.map((a) =>
                                                  a.id === att.id
                                                    ? { ...a, namaLengkap: e.target.value }
                                                    : a
                                                ),
                                              }
                                            : prev.daftarHadir,
                                        }))
                                      }
                                      placeholder="Nama peserta"
                                      className={`w-full h-7 px-2 rounded border text-[11px] outline-none ${inputSurface}`}
                                    />
                                  </td>
                                  <td className="py-1.5 px-2">
                                    <input
                                      type="text"
                                      value={att.posisiJabatan}
                                      onChange={(e) =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          daftarHadir: prev.daftarHadir
                                            ? {
                                                ...prev.daftarHadir,
                                                attendees: prev.daftarHadir.attendees.map((a) =>
                                                  a.id === att.id
                                                    ? { ...a, posisiJabatan: e.target.value }
                                                    : a
                                                ),
                                              }
                                            : prev.daftarHadir,
                                        }))
                                      }
                                      placeholder="HSE / K3 / FMS"
                                      className={`w-full h-7 px-2 rounded border text-[11px] outline-none ${inputSurface}`}
                                    />
                                  </td>
                                  <td className="py-1.5 px-2">
                                    <input
                                      type="text"
                                      value={att.divisiDepartemen}
                                      onChange={(e) =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          daftarHadir: prev.daftarHadir
                                            ? {
                                                ...prev.daftarHadir,
                                                attendees: prev.daftarHadir.attendees.map((a) =>
                                                  a.id === att.id
                                                    ? { ...a, divisiDepartemen: e.target.value }
                                                    : a
                                                ),
                                              }
                                            : prev.daftarHadir,
                                        }))
                                      }
                                      placeholder="FMSGA"
                                      className={`w-full h-7 px-2 rounded border text-[11px] outline-none ${inputSurface}`}
                                    />
                                  </td>
                                  <td className="py-1.5 px-2">
                                    <input
                                      type="text"
                                      value={att.jamHadir}
                                      onChange={(e) =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          daftarHadir: prev.daftarHadir
                                            ? {
                                                ...prev.daftarHadir,
                                                attendees: prev.daftarHadir.attendees.map((a) =>
                                                  a.id === att.id ? { ...a, jamHadir: e.target.value } : a
                                                ),
                                              }
                                            : prev.daftarHadir,
                                        }))
                                      }
                                      placeholder="14.00"
                                      className={`w-full h-7 px-2 rounded border text-[11px] font-mono outline-none ${inputSurface}`}
                                    />
                                  </td>
                                  <td className="py-1.5 px-2 text-center">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          daftarHadir: prev.daftarHadir
                                            ? {
                                                ...prev.daftarHadir,
                                                attendees: prev.daftarHadir.attendees.filter(
                                                  (a) => a.id !== att.id
                                                ),
                                              }
                                            : prev.daftarHadir,
                                        }))
                                      }
                                      aria-label="Hapus peserta"
                                      className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: FORMULIR NOTULEN MFK (FRM/MHG/QRM/003-00) */}
                {formTab === 'minutes' && formData.notulen && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wide text-[#0054A6] dark:text-sky-300">
                          Formulir Notulen Pengawasan Program MFK ({FACILITY_TOUR_MINUTES_DOC_CODE})
                        </h4>
                        <p className={`text-[11px] ${subtleText}`}>
                          5 butir evaluasi resmi program Manajemen Fasilitas dan Keselamatan (MFK) MHKN.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAiNotulenOpen((v) => !v)}
                          className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            aiNotulenOpen
                              ? 'bg-[#00A651] text-white'
                              : 'bg-[#00A651] hover:bg-[#008C44] text-white shadow-xs'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Bantu Susun Notulen dengan AI</span>
                        </button>
                        <button
                          type="button"
                          onClick={autoFillMinutesFromFindings}
                          className="h-8 px-3 rounded-lg border border-[#0054A6]/40 bg-[#EFF6FC] dark:bg-sky-950/50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Salin Ringkasan Ceklis &amp; Temuan</span>
                        </button>
                      </div>
                    </div>

                    {/* Optional AI Assist Panel for Formulir Notulen MFK */}
                    {aiNotulenOpen && (
                      <div
                        className={`rounded-xl border p-4 space-y-3 ${
                          isDark
                            ? 'bg-emerald-950/20 border-emerald-800/70'
                            : 'bg-emerald-50/70 border-[#00A651]/40'
                        }`}
                      >
                        <div>
                          <p className="text-xs font-bold text-[#0054A6] dark:text-emerald-300 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-[#00A651]" />
                            <span>Asisten AI — Isi &amp; Sempurnakan 5 Butir Formulir Notulen MFK</span>
                          </p>
                          <p className={`text-[11px] mt-0.5 ${subtleText}`}>
                            AI otomatis merangkum {formCompliance.nonCompliant} temuan ceklis, {formData.temuanLainnya.length} temuan lapangan, {formData.documentationPhotos?.length ?? 0} foto, serta menyempurnakan draf yang sudah Anda tulis ke dalam 5 butir Notulen MFK lengkap dengan Action Plan, PIC unit, dan status.
                          </p>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={aiNotulenInstruction}
                            onChange={(e) => setAiNotulenInstruction(e.target.value)}
                            placeholder="Opsional: arahan tambahan untuk AI (misal: prioritaskan perbaikan plafon & kelistrikan dalam 7 hari)..."
                            className={`flex-1 h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                          {aiUndoSnapshot && (
                            <button
                              type="button"
                              onClick={handleUndoAiChanges}
                              className="h-9 px-3 rounded-lg border border-amber-400/70 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Urungkan</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={aiNotulenLoading}
                            onClick={() => void handleRunAiNotulenAssist()}
                            className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                          >
                            {aiNotulenLoading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {aiNotulenLoading
                                ? 'Menyusun & Menyempurnakan...'
                                : 'Isi & Sempurnakan 5 Butir dengan AI'}
                            </span>
                          </button>
                        </div>

                        {aiNotulenBanner && (
                          <div
                            className={`rounded-lg border px-3 py-2 text-[11.5px] font-semibold ${
                              aiNotulenBanner.tone === 'error'
                                ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                                : 'bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                            }`}
                          >
                            {aiNotulenBanner.text}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">Jam</label>
                        <input
                          type="text"
                          value={formData.notulen.jam}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              notulen: prev.notulen
                                ? { ...prev.notulen, jam: e.target.value }
                                : prev.notulen,
                            }))
                          }
                          className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">Pimpinan / Mengetahui</label>
                        <input
                          type="text"
                          value={formData.notulen.pimpinan}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              notulen: prev.notulen
                                ? { ...prev.notulen, pimpinan: e.target.value }
                                : prev.notulen,
                            }))
                          }
                          className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">Notulen</label>
                        <input
                          type="text"
                          value={formData.notulen.notulen}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              notulen: prev.notulen
                                ? { ...prev.notulen, notulen: e.target.value }
                                : prev.notulen,
                            }))
                          }
                          className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-semibold mb-1">Agenda</label>
                        <input
                          type="text"
                          value={formData.notulen.agenda}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              notulen: prev.notulen
                                ? { ...prev.notulen, agenda: e.target.value }
                                : prev.notulen,
                            }))
                          }
                          className={`w-full h-8 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      {formData.notulen.rows.map((row) => (
                        <div
                          key={row.id}
                          className={`rounded-xl border p-3.5 space-y-2.5 ${
                            isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[#003B73] dark:text-sky-300">
                              {row.no}. {row.topikIssue}
                            </p>
                            <button
                              type="button"
                              disabled={refiningNotulenRowNo === row.no || aiNotulenLoading}
                              onClick={() => void handleRunAiNotulenAssist(row.no)}
                              className="h-7 px-2.5 rounded-lg border border-[#0054A6]/35 bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-slate-800 disabled:opacity-60 text-[#0054A6] dark:text-sky-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              {refiningNotulenRowNo === row.no ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Wand2 className="w-3 h-3" />
                              )}
                              <span>
                                {refiningNotulenRowNo === row.no
                                  ? 'Menyempurnakan...'
                                  : row.keteranganActionPlan.trim()
                                    ? 'Sempurnakan Butir Ini'
                                    : 'Isi Butir Ini dengan AI'}
                              </span>
                            </button>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                            <div className="md:col-span-7">
                              <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                                Keterangan / Action Plan
                              </label>
                              <textarea
                                rows={3}
                                value={row.keteranganActionPlan}
                                onChange={(e) =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    notulen: prev.notulen
                                      ? {
                                          ...prev.notulen,
                                          rows: prev.notulen.rows.map((r) =>
                                            r.id === row.id
                                              ? { ...r, keteranganActionPlan: e.target.value }
                                              : r
                                          ),
                                        }
                                      : prev.notulen,
                                  }))
                                }
                                placeholder="Tuliskan hasil pemantauan / rencana tindak lanjut..."
                                className={`w-full p-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                              />
                            </div>
                            <div className="md:col-span-3">
                              <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                                PIC
                              </label>
                              <textarea
                                rows={3}
                                value={row.pic}
                                onChange={(e) =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    notulen: prev.notulen
                                      ? {
                                          ...prev.notulen,
                                          rows: prev.notulen.rows.map((r) =>
                                            r.id === row.id ? { ...r, pic: e.target.value } : r
                                          ),
                                        }
                                      : prev.notulen,
                                  }))
                                }
                                className={`w-full p-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                              />
                            </div>
                            <div className="md:col-span-2">
                              <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                                Ket / Status
                              </label>
                              <input
                                type="text"
                                value={row.ket}
                                onChange={(e) =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    notulen: prev.notulen
                                      ? {
                                          ...prev.notulen,
                                          rows: prev.notulen.rows.map((r) =>
                                            r.id === row.id ? { ...r, ket: e.target.value } : r
                                          ),
                                        }
                                      : prev.notulen,
                                  }))
                                }
                                className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Footer Actions */}
              <div
                className={`px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                  isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
                }`}
              >
                <span className={`text-[11px] ${subtleText}`}>
                  Kepatuhan saat ini:{' '}
                  <strong className="font-mono text-[#00A651] dark:text-emerald-400">
                    {formCompliance.compliant}/{formCompliance.applicable} ({formCompliance.pct}%)
                  </strong>{' '}
                  · {formCompliance.nonCompliant} temuan ceklis · {formData.temuanLainnya.length} temuan lainnya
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
                    disabled={submitting || fieldPhotos.some((p) => p.status === 'analyzing')}
                    className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {fieldPhotos.some((p) => p.status === 'analyzing')
                      ? 'Menyesuaikan Ceklis & Notulen...'
                      : submitting
                        ? 'Menyimpan...'
                        : 'Simpan Formulir Ronde Fasilitas'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* DETAIL / OFFICIAL FORM VIEWER MODAL                                   */}
      {/* ===================================================================== */}
      {inspectRecord && inspectTourData && inspectCompliance && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Formulir Ronde Fasilitas ${inspectRecord.code}`}
        >
          <div
            className={`rounded-2xl border w-full max-w-5xl shadow-2xl my-auto overflow-hidden flex flex-col max-h-[92vh] ${cardSurface}`}
          >
            {/* Header */}
            <div
              className={`px-5 py-3.5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 ${
                isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  {inspectRecord.code} · {inspectTourData.docCode || FACILITY_TOUR_DOC_CODE} ·{' '}
                  {formatDateId(inspectTourData.gambaranUmum.tanggalInspeksi || inspectRecord.date)}
                </p>
                <h3 className="font-display font-bold text-base sm:text-lg mt-0.5">
                  Formulir Inspeksi Keselamatan — {inspectTourData.gambaranUmum.namaSatkerRuangan}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenPrintReport(buildFacilityTourDetailReport(inspectRecord, user.name))
                  }
                  className="h-8 px-3 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Cetak / Export</span>
                </button>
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

            {/* 4-Document Switcher */}
            <div
              className={`px-5 py-2.5 border-b flex flex-wrap items-center gap-2 shrink-0 ${
                isDark ? 'border-slate-800 bg-[#0E1B2E]' : 'border-[#E6EFF8] bg-white'
              }`}
            >
              {[
                { id: 'checklist' as const, label: '1. Formulir Inspeksi (A–D)', Icon: ListChecks },
                {
                  id: 'findings' as const,
                  label: `2. Hasil Temuan (${inspectTourData.temuanLainnya.length})`,
                  Icon: AlertTriangle,
                },
                {
                  id: 'attendance' as const,
                  label: `3. Dokumentasi & Daftar Hadir (${inspectTourData.daftarHadir?.attendees.length ?? 0})`,
                  Icon: Users,
                },
                { id: 'minutes' as const, label: '4. Formulir Notulen MFK', Icon: FileText },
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
              {/* SHEET 1: FORMULIR INSPEKSI */}
              {detailTab === 'checklist' && (
                <div className="space-y-4">
                  {/* Gambaran Umum Summary */}
                  <div
                    className={`rounded-xl border p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 ${
                      isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                    }`}
                  >
                    <div>
                      <p className={subtleText}>1. Nama Satker / Ruangan</p>
                      <p className="font-semibold mt-0.5">
                        {inspectTourData.gambaranUmum.namaSatkerRuangan}
                      </p>
                    </div>
                    <div>
                      <p className={subtleText}>2. Jenis Pelayanan</p>
                      <p className="font-semibold mt-0.5">
                        {inspectTourData.gambaranUmum.jenisPelayanan || '-'}
                      </p>
                    </div>
                    <div>
                      <p className={subtleText}>3. Petugas (Medis / Non Medis)</p>
                      <p className="font-mono font-semibold mt-0.5 tabular-nums">
                        {inspectTourData.gambaranUmum.jumlahPetugasMedis || '-'} /{' '}
                        {inspectTourData.gambaranUmum.jumlahPetugasNonMedis || '-'} org
                      </p>
                    </div>
                    <div>
                      <p className={subtleText}>4–5. Kapasitas · Tanggal</p>
                      <p className="font-mono font-semibold mt-0.5 tabular-nums">
                        {inspectTourData.gambaranUmum.kapasitasPasien || '-'} org ·{' '}
                        {formatDateSlash(inspectTourData.gambaranUmum.tanggalInspeksi)}
                      </p>
                    </div>
                  </div>

                  {/* Section Compliance Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {FACILITY_TOUR_SECTIONS.map((sec) => {
                      const st = inspectCompliance.sectionStats[sec.id];
                      return (
                        <div
                          key={sec.id}
                          className={`rounded-lg border p-3 ${
                            isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#DCE7F3] bg-white'
                          }`}
                        >
                          <p className={`text-[11px] font-medium ${subtleText}`}>{sec.shortTitle}</p>
                          <p className="font-mono text-base font-bold mt-1 tabular-nums">
                            <span
                              className={
                                st.nonCompliant === 0
                                  ? 'text-[#00A651] dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-300'
                              }
                            >
                              {st.compliant}/{st.applicable} ({st.pct}%)
                            </span>
                          </p>
                          <p className={`text-[10px] ${subtleText}`}>
                            {st.nonCompliant} temuan · {st.naCount} NA
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Section Filter */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'ALL' as const, label: 'Semua Bagian (55)' },
                      {
                        id: 'FINDINGS_ONLY' as const,
                        label: `Temuan Ceklis Saja (${inspectCompliance.nonCompliant})`,
                      },
                      ...FACILITY_TOUR_SECTIONS.map((s) => ({ id: s.id, label: s.shortTitle })),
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

                  {/* Official Checklist Tables */}
                  {FACILITY_TOUR_SECTIONS.filter(
                    (s) =>
                      detailSectionFilter === 'ALL' ||
                      detailSectionFilter === 'FINDINGS_ONLY' ||
                      detailSectionFilter === s.id
                  ).map((sec) => {
                    const entryMap = new Map(inspectTourData.items.map((e) => [e.id, e]));
                    const secItems = FACILITY_TOUR_TEMPLATE_ITEMS.filter((t) => {
                      if (t.section !== sec.id) return false;
                      if (detailSectionFilter === 'FINDINGS_ONLY') {
                        const ans = entryMap.get(t.id)?.answer ?? t.safeAnswer;
                        return !isFacilityTourAnswerCompliant(t, ans);
                      }
                      return true;
                    });
                    if (secItems.length === 0) return null;

                    let lastGroupKey = '';
                    return (
                      <div
                        key={sec.id}
                        className={`rounded-xl border overflow-hidden ${
                          isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
                        }`}
                      >
                        <div
                          className={`px-4 py-2 border-b font-bold text-xs ${
                            isDark
                              ? 'bg-[#0B1728] border-slate-800 text-sky-300'
                              : 'bg-[#EFF6FC] border-[#DCE7F3] text-[#003B73]'
                          }`}
                        >
                          {sec.title}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse min-w-[720px] text-xs">
                            <thead>
                              <tr
                                className={`border-b text-[10px] font-semibold uppercase ${
                                  isDark
                                    ? 'bg-slate-900/70 border-slate-800 text-slate-400'
                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}
                              >
                                <th className="py-2 px-3 w-12 text-center">NO</th>
                                <th className="py-2 px-3">KONDISI</th>
                                <th className="py-2 px-2 w-12 text-center">Ya</th>
                                <th className="py-2 px-2 w-14 text-center">Tidak</th>
                                <th className="py-2 px-2 w-12 text-center">NA</th>
                                <th className="py-2 px-3 w-36">Lokasi/Area</th>
                                <th className="py-2 px-3">Keterangan</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {secItems.map((tpl) => {
                                const entry = entryMap.get(tpl.id);
                                const ans = entry?.answer ?? tpl.safeAnswer;
                                const compliant = isFacilityTourAnswerCompliant(tpl, ans);
                                const groupKey = `${tpl.section}-${tpl.groupNo}-${tpl.groupTitle}`;
                                const showGroup = Boolean(tpl.subCode) && groupKey !== lastGroupKey;
                                lastGroupKey = groupKey;

                                return (
                                  <Fragment key={tpl.id}>
                                    {showGroup && (
                                      <tr
                                        className={isDark ? 'bg-slate-900/40' : 'bg-slate-50/70'}
                                      >
                                        <td className="py-1.5 px-3 text-center font-mono font-bold">
                                          {tpl.groupNo}
                                        </td>
                                        <td colSpan={6} className="py-1.5 px-3 font-semibold">
                                          {tpl.groupTitle}
                                        </td>
                                      </tr>
                                    )}
                                    <tr
                                      className={
                                        !compliant
                                          ? isDark
                                            ? 'bg-amber-950/25'
                                            : 'bg-amber-50/70'
                                          : undefined
                                      }
                                    >
                                      <td className="py-2 px-3 text-center font-mono text-slate-500">
                                        {tpl.subCode ? '' : tpl.groupNo}
                                      </td>
                                      <td className="py-2 px-3">
                                        <span className={tpl.subCode ? 'pl-2' : 'font-medium'}>
                                          {tpl.subCode ? `${tpl.subCode} ` : ''}
                                          {tpl.conditionLabel}
                                        </span>
                                      </td>
                                      <td className="py-2 px-2 text-center font-bold">
                                        {ans === 'Ya' && (
                                          <Check
                                            className={`w-4 h-4 mx-auto ${
                                              compliant ? 'text-[#00A651]' : 'text-amber-600'
                                            }`}
                                          />
                                        )}
                                      </td>
                                      <td className="py-2 px-2 text-center font-bold">
                                        {ans === 'Tidak' && (
                                          <Check
                                            className={`w-4 h-4 mx-auto ${
                                              compliant ? 'text-[#00A651]' : 'text-amber-600'
                                            }`}
                                          />
                                        )}
                                      </td>
                                      <td className="py-2 px-2 text-center font-bold">
                                        {ans === 'NA' && (
                                          <Check className="w-4 h-4 mx-auto text-slate-400" />
                                        )}
                                      </td>
                                      <td className="py-2 px-3 text-[11px]">
                                        {entry?.lokasiArea ||
                                          inspectTourData.gambaranUmum.namaSatkerRuangan}
                                      </td>
                                      <td className="py-2 px-3 text-[11px]">
                                        {entry?.keterangan ||
                                          (ans === 'NA'
                                            ? 'Tidak diterapkan'
                                            : !compliant
                                              ? 'Temuan ketidaksesuaian'
                                              : '-')}
                                      </td>
                                    </tr>
                                  </Fragment>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}

                  {/* Signatures Strip */}
                  <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-center">
                    <div>
                      <p className={subtleText}>Mengetahui / Perwakilan Unit</p>
                      <p className="font-bold mt-3">
                        {inspectTourData.gambaranUmum.perwakilanUnit || '-'}
                      </p>
                    </div>
                    <div>
                      <p className={subtleText}>Pelaksana Inspeksi K3</p>
                      <p className="font-bold mt-3">
                        {inspectTourData.gambaranUmum.pelaksanaInspeksi || inspectRecord.pic}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* SHEET 2: HASIL TEMUAN LAINNYA */}
              {detailTab === 'findings' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm">
                      Hasil Temuan / Kondisi Lainnya ({inspectTourData.temuanLainnya.length} Temuan)
                    </h4>
                    <span className={`font-mono text-[11px] ${subtleText}`}>
                      {inspectTourData.gambaranUmum.namaSatkerRuangan} ·{' '}
                      {formatDateSlash(inspectTourData.gambaranUmum.tanggalInspeksi)}
                    </span>
                  </div>
                  {inspectTourData.temuanLainnya.length === 0 ? (
                    <div className={`rounded-xl border p-8 text-center ${subtleText}`}>
                      Tidak ada catatan temuan tambahan pada inspeksi ini.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 border border-[#DCE7F3] dark:border-slate-800 rounded-xl p-4">
                      {inspectTourData.temuanLainnya.map((item, idx) => (
                        <div
                          key={`dfind-${idx}`}
                          className="flex items-start gap-2 py-1 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0"
                        >
                          <span className="font-mono font-bold text-[#0054A6] dark:text-sky-400 w-6 shrink-0 tabular-nums">
                            {idx + 1}.
                          </span>
                          <span className="leading-relaxed">{item}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SHEET 3: DOKUMENTASI & DAFTAR HADIR */}
              {detailTab === 'attendance' && (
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
                            Dokumen asli bundel Ceklis, Dokumentasi Foto, Daftar Hadir &amp; Notulen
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

                  {inspectTourData.documentationPhotos &&
                    inspectTourData.documentationPhotos.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="font-bold text-sm">Dokumentasi Facility Tour</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          {inspectTourData.documentationPhotos.map((photo) => (
                            <figure
                              key={photo.id}
                              className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                            >
                              <img
                                src={photo.dataUrl}
                                alt={photo.caption}
                                referrerPolicy="no-referrer"
                                className="w-full aspect-[4/3] object-cover"
                              />
                              <figcaption className="px-2.5 py-1.5 text-[11px] text-center">
                                {photo.caption}
                              </figcaption>
                            </figure>
                          ))}
                        </div>
                      </div>
                    )}

                  {inspectTourData.daftarHadir && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-bold text-sm">
                          Daftar Hadir ({inspectTourData.daftarHadir.docCode})
                        </h4>
                        <span className={`text-[11px] ${subtleText}`}>
                          Topik: {inspectTourData.daftarHadir.topik} · Dept:{' '}
                          {inspectTourData.daftarHadir.deptUnit} · Tempat:{' '}
                          {inspectTourData.daftarHadir.tempat}
                        </span>
                      </div>

                      <div className="overflow-x-auto rounded-xl border border-[#DCE7F3] dark:border-slate-800">
                        <table className="w-full text-left border-collapse min-w-[600px] text-xs">
                          <thead>
                            <tr
                              className={`border-b text-[10px] font-semibold uppercase ${
                                isDark
                                  ? 'bg-slate-900/70 border-slate-800 text-slate-400'
                                  : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'
                              }`}
                            >
                              <th className="py-2.5 px-3 w-12 text-center">No</th>
                              <th className="py-2.5 px-3">NIK</th>
                              <th className="py-2.5 px-3">Nama Lengkap</th>
                              <th className="py-2.5 px-3">Posisi Jabatan</th>
                              <th className="py-2.5 px-3">Divisi / Departemen</th>
                              <th className="py-2.5 px-3 text-center">Jam Hadir</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {inspectTourData.daftarHadir.attendees.map((att, idx) => (
                              <tr key={att.id}>
                                <td className="py-2 px-3 text-center font-mono">{idx + 1}</td>
                                <td className="py-2 px-3 font-mono">{att.nik || '-'}</td>
                                <td className="py-2 px-3 font-semibold">{att.namaLengkap}</td>
                                <td className="py-2 px-3">{att.posisiJabatan || '-'}</td>
                                <td className="py-2 px-3">{att.divisiDepartemen || '-'}</td>
                                <td className="py-2 px-3 text-center font-mono tabular-nums">
                                  {att.jamHadir || '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SHEET 4: FORMULIR NOTULEN MFK */}
              {detailTab === 'minutes' && inspectTourData.notulen && (
                <div className="space-y-4">
                  <div
                    className={`rounded-xl border p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 ${
                      isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                    }`}
                  >
                    <div>
                      <p className={subtleText}>Hari / Tanggal · Jam</p>
                      <p className="font-semibold mt-0.5">
                        {formatDateId(inspectTourData.notulen.hariTanggal)} ·{' '}
                        {inspectTourData.notulen.jam}
                      </p>
                    </div>
                    <div>
                      <p className={subtleText}>Tempat</p>
                      <p className="font-semibold mt-0.5">{inspectTourData.notulen.tempat}</p>
                    </div>
                    <div>
                      <p className={subtleText}>Pimpinan · Notulen</p>
                      <p className="font-semibold mt-0.5">
                        {inspectTourData.notulen.pimpinan} · {inspectTourData.notulen.notulen}
                      </p>
                    </div>
                    <div className="sm:col-span-3">
                      <p className={subtleText}>Agenda ({inspectTourData.notulen.docCode})</p>
                      <p className="font-semibold mt-0.5">{inspectTourData.notulen.agenda}</p>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-[#DCE7F3] dark:border-slate-800">
                    <table className="w-full text-left border-collapse min-w-[760px] text-xs">
                      <thead>
                        <tr
                          className={`border-b text-[10px] font-semibold uppercase ${
                            isDark
                              ? 'bg-slate-900/70 border-slate-800 text-slate-400'
                              : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'
                          }`}
                        >
                          <th className="py-2.5 px-3 w-10 text-center">No</th>
                          <th className="py-2.5 px-3 w-52">Topik / Issue</th>
                          <th className="py-2.5 px-3">Keterangan / Action Plan</th>
                          <th className="py-2.5 px-3 w-36">PIC</th>
                          <th className="py-2.5 px-3 w-32">Ket</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 align-top">
                        {inspectTourData.notulen.rows.map((row) => (
                          <tr key={row.id}>
                            <td className="py-3 px-3 text-center font-mono font-bold">{row.no}</td>
                            <td className="py-3 px-3 font-semibold leading-snug">{row.topikIssue}</td>
                            <td className="py-3 px-3 whitespace-pre-line leading-relaxed">
                              {row.keteranganActionPlan || '-'}
                            </td>
                            <td className="py-3 px-3 whitespace-pre-line">{row.pic || '-'}</td>
                            <td className="py-3 px-3 font-semibold text-[#0054A6] dark:text-sky-300">
                              {row.ket || '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Verification Controls */}
              {canVerify && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Catatan verifikasi atau progres tindak lanjut perbaikan..."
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
    </div>
  );
});
