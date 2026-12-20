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
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileDown,
  FileText,
  ListChecks,
  Loader2,
  MapPin,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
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
  checklistItemLabel,
  deriveFindingsFromLegacy,
  matchFindingToChecklistItem,
  suggestTindakLanjut,
  syncFacilityTourFromFindings,
} from '../data/facilityRoundAuto';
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

type Step = 1 | 2 | 3;
type DetailTab = 'temuan' | 'ceklis' | 'notulen' | 'dokumentasi';

const MAX_PHOTOS = 20;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

interface PhotoAnalysisResult {
  photoCaption: string;
  detectedArea: string;
  hasFinding: boolean;
  severity: 'Rendah' | 'Sedang' | 'Tinggi';
  findingSummary: string;
  recommendedAction: string;
  suggestedPic: string;
  checklistUpdates: Array<{ itemId: string; isCompliant: boolean }>;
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

export const FacilityRoundSection = forwardRef<FacilityRoundSectionHandle, FacilityRoundSectionProps>(
  function FacilityRoundSection({ user, theme, records, onCreateRecord, onVerifyRecord, onOpenPrintReport }, ref) {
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

    const groupedByFloor = useMemo(() => {
      const groups = new Map<string, HseRecord[]>();
      for (const rec of filteredRecords) {
        const data = resolveFacilityTourData(rec);
        const floor = data.gambaranUmum.namaSatkerRuangan || rec.location || 'Area Lainnya';
        const list = groups.get(floor) ?? [];
        list.push(rec);
        groups.set(floor, list);
      }
      return Array.from(groups.entries()).sort((a, b) => (b[1][0]?.date ?? '').localeCompare(a[1][0]?.date ?? ''));
    }, [filteredRecords]);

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

    // ===== Form ronde baru (3 langkah) =====
    const [formOpen, setFormOpen] = useState(false);
    const [step, setStep] = useState<Step>(1);
    const [formData, setFormData] = useState<FacilityTourFormData>(() =>
      createDefaultFacilityTourData('Lantai Basement', new Date().toISOString().slice(0, 10), user.name)
    );
    const [photos, setPhotos] = useState<FacilityTourPhoto[]>([]);
    const [customFloor, setCustomFloor] = useState('');
    const [useCustomFloor, setUseCustomFloor] = useState(false);
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [exportingPdf, setExportingPdf] = useState(false);
    const [showAllChecklist, setShowAllChecklist] = useState(false);
    const [aiBusyFindingId, setAiBusyFindingId] = useState<string | null>(null);
    const [aiFindingMessage, setAiFindingMessage] = useState<Record<string, string>>({});
    const [aiNotulenBusy, setAiNotulenBusy] = useState(false);
    const [aiNotulenMessage, setAiNotulenMessage] = useState('');
    const photoInputRef = useRef<HTMLInputElement | null>(null);

    const findings = formData.findings ?? [];
    const formCompliance = useMemo(() => computeFacilityTourCompliance(formData.items), [formData.items]);

    const openCreateModal = () => {
      const today = new Date().toISOString().slice(0, 10);
      const base = createDefaultFacilityTourData('Lantai Basement', today, user.name);
      setFormData(syncFacilityTourFromFindings(base, [], [], { regenerateNotulen: true }));
      setPhotos([]);
      setCustomFloor('');
      setUseCustomFloor(false);
      setStep(1);
      setFormError('');
      setShowAllChecklist(false);
      setAiFindingMessage({});
      setAiNotulenMessage('');
      setFormOpen(true);
    };

    const openExportReport = () => {
      onOpenPrintReport(buildFacilityTourRekapReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({ openCreateModal, openExportReport }));

    const applyFindings = (nextFindings: FacilityTourFinding[], nextPhotos: FacilityTourPhoto[]) => {
      setPhotos(nextPhotos);
      setFormData((prev) => syncFacilityTourFromFindings(prev, nextFindings, nextPhotos));
    };

    const updateGeneral = (patch: Partial<FacilityTourFormData['gambaranUmum']>) => {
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

    const updateAttendee = (id: string, patch: Partial<FacilityTourAttendee>) => {
      setFormData((prev) =>
        prev.daftarHadir
          ? {
              ...prev,
              daftarHadir: {
                ...prev.daftarHadir,
                attendees: prev.daftarHadir.attendees.map((a) => (a.id === id ? { ...a, ...patch } : a)),
              },
            }
          : prev
      );
    };

    const addAttendee = () => {
      setFormData((prev) =>
        prev.daftarHadir
          ? {
              ...prev,
              daftarHadir: {
                ...prev.daftarHadir,
                attendees: [
                  ...prev.daftarHadir.attendees,
                  { id: uid('att'), nik: '', namaLengkap: '', posisiJabatan: '', divisiDepartemen: 'FMSGA', jamHadir: '14.00' },
                ],
              },
            }
          : prev
      );
    };

    const removeAttendee = (id: string) => {
      setFormData((prev) =>
        prev.daftarHadir
          ? { ...prev, daftarHadir: { ...prev.daftarHadir, attendees: prev.daftarHadir.attendees.filter((a) => a.id !== id) } }
          : prev
      );
    };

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
    };

    const addFindingWithoutPhoto = () => {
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
    };

    const handlePhotoUpload = async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      setFormError('');
      const remaining = Math.max(0, MAX_PHOTOS - photos.length);
      if (remaining === 0) {
        setFormError(`Maksimal ${MAX_PHOTOS} foto temuan per ronde.`);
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
      }
      if (photoInputRef.current) photoInputRef.current.value = '';
    };

    const analyzeFindingWithAi = async (finding: FacilityTourFinding) => {
      const photo = finding.photoId ? photos.find((p) => p.id === finding.photoId) : undefined;
      if (!photo) return;
      setAiBusyFindingId(finding.id);
      setAiFindingMessage((prev) => ({ ...prev, [finding.id]: '' }));
      try {
        const res = await window.fetch('/api/ai/analyze-facility-round-photo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageDataUrl: photo.dataUrl,
            areaName: formData.gambaranUmum.namaSatkerRuangan || 'Area Rumah Sakit',
            specificLocation: finding.location,
            photoCaption: finding.caption.trim() || 'Temuan ronde fasilitas',
            officerNote: finding.caption.trim(),
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as { analysis?: PhotoAnalysisResult; error?: string };
        if (!res.ok || !payload.analysis) {
          throw new Error(payload.error || `Analisis AI gagal (Kode ${res.status}). Caption manual tetap dapat dipakai.`);
        }
        const analysis = payload.analysis;
        const caption = finding.caption.trim() || analysis.photoCaption || analysis.findingSummary;
        const aiItemId = analysis.checklistUpdates.find((u) => !u.isCompliant && FACILITY_TOUR_TEMPLATE_MAP[u.itemId])?.itemId;
        const next = findings.map((f) =>
          f.id === finding.id
            ? {
                ...f,
                caption,
                location: f.location.trim() || analysis.detectedArea || '',
                checklistItemId: aiItemId ?? matchFindingToChecklistItem(caption, f.location || analysis.detectedArea),
                tindakLanjut: f.tindakLanjut?.trim() || analysis.recommendedAction || '',
                pic: f.pic?.trim() || analysis.suggestedPic || '',
              }
            : f
        );
        applyFindings(next, photos);
        setAiFindingMessage((prev) => ({
          ...prev,
          [finding.id]: analysis.hasFinding
            ? `AI: ${analysis.findingSummary} (tingkat ${analysis.severity}). Caption dan tindak lanjut terisi, silakan periksa.`
            : 'AI tidak menemukan ketidaksesuaian pada foto ini. Caption manual tetap menjadi dasar dokumen.',
        }));
      } catch (err) {
        setAiFindingMessage((prev) => ({
          ...prev,
          [finding.id]: err instanceof Error ? err.message : 'Analisis AI gagal. Caption manual tetap dapat dipakai.',
        }));
      } finally {
        setAiBusyFindingId(null);
      }
    };

    const updateNotulenRow = (rowNo: number, patch: Partial<{ keteranganActionPlan: string; pic: string; ket: string }>) => {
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

    const regenerateNotulen = () => {
      setFormData((prev) => syncFacilityTourFromFindings(prev, prev.findings ?? [], photos, { regenerateNotulen: true }));
      setAiNotulenMessage('Notulen disusun ulang dari temuan terbaru.');
    };

    const refineNotulenWithAi = async () => {
      setAiNotulenBusy(true);
      setAiNotulenMessage('');
      try {
        const comp = computeFacilityTourCompliance(formData.items);
        const res = await window.fetch('/api/ai/assist-facility-round', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'notulen',
            areaName: formData.gambaranUmum.namaSatkerRuangan || 'Area Rumah Sakit',
            inspectionDate: formData.gambaranUmum.tanggalInspeksi,
            inspectorName: formData.gambaranUmum.pelaksanaInspeksi || user.name,
            complianceSummary: `${comp.compliant}/${comp.applicable} sesuai (${comp.pct}%), ${comp.nonCompliant} temuan ceklis, ${comp.naCount} NA`,
            nonCompliantItems: comp.nonCompliantItems.map(({ template, entry }) => ({
              label: `${template.section}.${template.groupNo} ${template.groupTitle} — ${template.conditionLabel}`,
              lokasiArea: entry.lokasiArea,
              keterangan: entry.keterangan,
            })),
            findings: formData.temuanLainnya,
            existingRows: (formData.notulen?.rows ?? []).map((r) => ({
              rowNo: r.no,
              topikIssue: r.topikIssue,
              keteranganActionPlan: r.keteranganActionPlan,
              pic: r.pic,
              ket: r.ket,
            })),
            images: photos.slice(0, 12).map((p) => {
              const owner = findings.find((f) => f.photoId === p.id);
              return { dataUrl: p.dataUrl, caption: owner?.caption || p.caption, location: owner?.location || '' };
            }),
            customInstruction: '',
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          rows?: Array<{ rowNo: number; keteranganActionPlan: string; pic: string; ket: string }>;
          error?: string;
        };
        if (!res.ok || !Array.isArray(payload.rows)) {
          throw new Error(payload.error || `Penyusunan notulen AI gagal (Kode ${res.status}). Notulen otomatis tetap dapat dipakai dan diedit manual.`);
        }
        const rowMap = new Map(payload.rows.map((r) => [r.rowNo, r]));
        setFormData((prev) =>
          prev.notulen
            ? {
                ...prev,
                notulenEditedManually: true,
                notulen: {
                  ...prev.notulen,
                  rows: prev.notulen.rows.map((row) => {
                    const draft = rowMap.get(row.no);
                    return draft
                      ? { ...row, keteranganActionPlan: draft.keteranganActionPlan, pic: draft.pic || row.pic, ket: draft.ket || row.ket }
                      : row;
                  }),
                },
              }
            : prev
        );
        setAiNotulenMessage('Notulen berhasil dirapikan AI. Silakan periksa sebelum disimpan.');
      } catch (err) {
        setAiNotulenMessage(err instanceof Error ? err.message : 'Penyusunan notulen AI gagal. Notulen otomatis tetap dapat dipakai.');
      } finally {
        setAiNotulenBusy(false);
      }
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
        const attendees = formData.daftarHadir?.attendees.filter((a) => a.namaLengkap.trim()) ?? [];
        if (attendees.length === 0) {
          setFormError('Isi minimal satu nama peserta ronde pada daftar hadir.');
          setStep(1);
          return false;
        }
      }
      if (target >= 3) {
        const missingCaption = findings.filter((f) => !f.caption.trim()).length;
        if (missingCaption > 0) {
          setFormError(`Setiap temuan wajib memiliki caption (${missingCaption} temuan belum memiliki caption).`);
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
        await onCreateRecord(buildSavePayload(dataToSave));
        if (exportAfterSave) {
          const { downloadFacilityRoundPdf } = await import('../utils/facilityRoundPdf');
          await downloadFacilityRoundPdf(dataToSave, { preparedBy: user.name, status: buildSavePayload(dataToSave).status });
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

    const renderChecklistTable = (
      data: FacilityTourFormData,
      opts: { onlyFindings?: boolean } = {}
    ) => {
      const entryMap = new Map(data.items.map((e) => [e.id, e]));
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px] text-xs">
            <thead>
              <tr className={isDark ? 'bg-slate-900/70 text-slate-300' : 'bg-[#F4F9FD] text-[#003B73]'}>
                <th className="py-2 px-3">No</th>
                <th className="py-2 px-3">Kondisi / Uraian</th>
                <th className="py-2 px-2 text-center">Ya</th>
                <th className="py-2 px-2 text-center">Tidak</th>
                <th className="py-2 px-2 text-center">NA</th>
                <th className="py-2 px-3">Lokasi / Area</th>
                <th className="py-2 px-3">Keterangan</th>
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
                        <td className="py-2 px-3 whitespace-nowrap">{`${tpl.groupNo}${tpl.subCode ? ` ${tpl.subCode}` : ''}`}</td>
                        <td className="py-2 px-3">{tpl.subCode ? `${tpl.groupTitle} — ${tpl.conditionLabel}` : tpl.conditionLabel}</td>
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
                lalu diekspor menjadi satu PDF gabungan berisi ceklis, notulen, daftar hadir, dan dokumentasi.
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-2.5 text-[11px] font-semibold">
                {['1. Mulai Ronde', '2. Foto + Caption Temuan', '3. Dokumen Otomatis & Ekspor PDF'].map((label, i) => (
                  <span key={label} className="inline-flex items-center gap-1.5">
                    <span className={`px-2 py-1 rounded-md ${isDark ? 'bg-slate-900 text-sky-200' : 'bg-white text-[#0054A6] border border-[#B8D4EE]'}`}>{label}</span>
                    {i < 2 && <span aria-hidden="true">→</span>}
                  </span>
                ))}
              </div>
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
        <div className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:items-center gap-3 ${cardSurface}`}>
          <div className="relative flex-1 min-w-0">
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
        </div>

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
                          Pelaksana: {data.gambaranUmum.pelaksanaInspeksi || rec.pic} · {recFindings.length} temuan · Kepatuhan {comp.compliant}/{comp.applicable} ({comp.pct}%) · {hadirCount} peserta hadir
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
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Ronde fasilitas baru">
            <form
              onSubmit={(e) => handleSubmit(e, false)}
              className={`w-full max-w-5xl max-h-[96dvh] sm:max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border shadow-2xl ${cardSurface}`}
            >
              <div className={`sticky top-0 z-10 px-5 py-4 border-b flex items-start justify-between gap-3 ${isDark ? 'bg-[#0F1E34] border-slate-800' : 'bg-white border-[#EDF3F9]'}`}>
                <div className="min-w-0">
                  <h3 className="text-base font-bold">Ronde Fasilitas Baru</h3>
                  <p className={`text-xs mt-0.5 ${subtleText}`}>Foto temuan + caption saja — ceklis dan notulen tersusun otomatis.</p>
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
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                          step === item.id
                            ? 'bg-[#0054A6] text-white'
                            : isDark
                              ? 'bg-slate-800 text-slate-200'
                              : 'bg-[#EFF6FC] text-[#0054A6] border border-[#B8D4EE]'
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
                      <div>
                        <label className={labelCls} htmlFor="ronde-perwakilan">Perwakilan Unit</label>
                        <input
                          id="ronde-perwakilan"
                          type="text"
                          value={formData.gambaranUmum.perwakilanUnit}
                          onChange={(e) => updateGeneral({ perwakilanUnit: e.target.value })}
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

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <h4 className="text-sm font-bold inline-flex items-center gap-1.5">
                          <Users className="w-4 h-4 text-[#0054A6] dark:text-sky-300" />
                          Peserta Ronde (Daftar Hadir)
                        </h4>
                        <button type="button" onClick={addAttendee} className="min-h-[34px] px-3 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                          <Plus className="w-3.5 h-3.5" /> Tambah Peserta
                        </button>
                      </div>
                      <div className="space-y-2">
                        {(formData.daftarHadir?.attendees ?? []).map((att, idx) => (
                          <div key={att.id} className={`rounded-lg border p-3 grid grid-cols-2 lg:grid-cols-[36px_1.4fr_1fr_1fr_90px_36px] gap-2 items-end ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#EDF3F9] bg-[#F7FBFF]'}`}>
                            <span className={`text-xs font-mono font-bold pb-2.5 ${subtleText}`}>{idx + 1}</span>
                            <div>
                              <label className={labelCls}>Nama Lengkap</label>
                              <input type="text" value={att.namaLengkap} onChange={(e) => updateAttendee(att.id, { namaLengkap: e.target.value })} className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`} />
                            </div>
                            <div>
                              <label className={labelCls}>Posisi / Jabatan</label>
                              <input type="text" value={att.posisiJabatan} onChange={(e) => updateAttendee(att.id, { posisiJabatan: e.target.value })} className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`} />
                            </div>
                            <div>
                              <label className={labelCls}>Divisi</label>
                              <input type="text" value={att.divisiDepartemen} onChange={(e) => updateAttendee(att.id, { divisiDepartemen: e.target.value })} className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`} />
                            </div>
                            <div>
                              <label className={labelCls}>Jam Hadir</label>
                              <input type="text" value={att.jamHadir} onChange={(e) => updateAttendee(att.id, { jamHadir: e.target.value })} className={`w-full h-9 px-2.5 rounded-lg border text-xs outline-none ${inputSurface}`} />
                            </div>
                            <button type="button" onClick={() => removeAttendee(att.id)} aria-label="Hapus peserta" className="min-h-[36px] min-w-[36px] rounded-lg border border-red-200 text-red-600 inline-flex items-center justify-center cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <div className={`rounded-xl border border-dashed p-4 text-center ${isDark ? 'border-slate-700 bg-slate-900/40' : 'border-[#B8D4EE] bg-[#F7FBFF]'}`}>
                      <Camera className="w-6 h-6 mx-auto text-[#0054A6] dark:text-sky-300" />
                      <p className="text-sm font-bold mt-2">Dokumentasikan Temuan</p>
                      <p className={`text-xs mt-1 ${subtleText}`}>
                        Ambil/unggah foto temuan seperti yang biasa dikirim ke grup WhatsApp, lalu tulis caption temuannya
                        (mis. “Dinding retak”). Ceklis dan notulen akan tersusun otomatis dari caption ini.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 mt-3">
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
                      <p className={`text-[11px] mt-2 ${subtleText}`}>{photos.length}/{MAX_PHOTOS} foto · foto diperkecil otomatis agar penyimpanan ringan</p>
                    </div>

                    {findings.length === 0 ? (
                      <div className={`rounded-lg border p-4 text-xs ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#EDF3F9] bg-white'}`}>
                        <p className="font-semibold">Belum ada temuan.</p>
                        <p className={`mt-1 ${subtleText}`}>
                          Bila ronde tidak menemukan ketidaksesuaian, lanjutkan ke langkah 3 — ceklis akan tercatat sesuai
                          dan notulen menyatakan kondisi baik.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {findings.map((finding, idx) => {
                          const photo = finding.photoId ? photos.find((p) => p.id === finding.photoId) : undefined;
                          const matchedTpl = finding.checklistItemId ? FACILITY_TOUR_TEMPLATE_MAP[finding.checklistItemId] : undefined;
                          return (
                            <article key={finding.id} className={`rounded-xl border p-3.5 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#DCE7F3] bg-white'}`}>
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
                                    {photo && (
                                      <button
                                        type="button"
                                        disabled={aiBusyFindingId === finding.id}
                                        onClick={() => analyzeFindingWithAi(finding)}
                                        className="min-h-[34px] px-3 rounded-lg border border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                      >
                                        {aiBusyFindingId === finding.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                        Bantu Isi dengan AI
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => removeFinding(finding.id)}
                                      className="min-h-[34px] px-3 rounded-lg border border-red-200 text-red-600 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" /> Hapus Temuan
                                    </button>
                                  </div>
                                  {aiFindingMessage[finding.id] && (
                                    <p className={`text-[11px] ${subtleText}`}>{aiFindingMessage[finding.id]}</p>
                                  )}
                                </div>
                              </div>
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
                        { label: 'Peserta Hadir', value: String(formData.daftarHadir?.attendees.filter((a) => a.namaLengkap.trim()).length ?? 0) },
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
                          <table className="w-full text-left border-collapse min-w-[680px] text-xs">
                            <thead>
                              <tr className={isDark ? 'bg-slate-900/70 text-slate-300' : 'bg-[#F4F9FD] text-[#003B73]'}>
                                <th className="py-2 px-3">No</th>
                                <th className="py-2 px-3">Kondisi / Uraian</th>
                                <th className="py-2 px-2 text-center">Ya</th>
                                <th className="py-2 px-2 text-center">Tidak</th>
                                <th className="py-2 px-2 text-center">NA</th>
                                <th className="py-2 px-3">Lokasi / Area</th>
                                <th className="py-2 px-3">Keterangan</th>
                              </tr>
                            </thead>
                            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
                              {checklistPreviewRows.map(({ tpl, entry, ans, compliant }) => (
                                <tr key={tpl.id} className={!compliant ? (isDark ? 'bg-amber-950/30' : 'bg-amber-50') : ''}>
                                  <td className="py-2 px-3 whitespace-nowrap">{`${tpl.section}.${tpl.groupNo}${tpl.subCode ? ` ${tpl.subCode}` : ''}`}</td>
                                  <td className="py-2 px-3">{tpl.subCode ? `${tpl.groupTitle} — ${tpl.conditionLabel}` : tpl.conditionLabel}</td>
                                  <td className="py-2 px-2 text-center">{ans === 'Ya' ? '✓' : ''}</td>
                                  <td className="py-2 px-2 text-center">{ans === 'Tidak' ? '✓' : ''}</td>
                                  <td className="py-2 px-2 text-center">{ans === 'NA' ? '✓' : ''}</td>
                                  <td className="py-2 px-3">{entry?.lokasiArea || formData.gambaranUmum.namaSatkerRuangan}</td>
                                  <td className="py-2 px-3">{entry?.keterangan || (compliant ? 'Sesuai' : 'Temuan ketidaksesuaian')}</td>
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
                          <button
                            type="button"
                            disabled={aiNotulenBusy}
                            onClick={refineNotulenWithAi}
                            className="min-h-[32px] px-3 rounded-lg border border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            {aiNotulenBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                            Rapikan dengan AI
                          </button>
                        </div>
                      </div>
                      <p className={`text-[11px] mb-2 ${subtleText}`}>
                        Teks notulen tersusun otomatis dari temuan dan dapat diedit sebelum disimpan/diekspor.
                        {formData.notulenEditedManually ? ' Notulen ini sudah diedit manual dan tidak ditimpa otomatis.' : ''}
                      </p>
                      {aiNotulenMessage && <p className={`text-[11px] mb-2 ${subtleText}`}>{aiNotulenMessage}</p>}
                      <div className="space-y-3">
                        {(formData.notulen?.rows ?? []).map((row) => (
                          <div key={row.id} className={`rounded-lg border p-3 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#EDF3F9] bg-[#F7FBFF]'}`}>
                            <p className="text-xs font-bold">
                              {row.no}. {row.topikIssue}
                            </p>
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
                        {submitting ? 'Menyimpan...' : 'Simpan Ronde'}
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={(e) => handleSubmit(e as unknown as FormEvent, true)}
                        className="min-h-[40px] px-5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <FileDown className="w-4 h-4" />
                        Simpan &amp; Ekspor PDF Gabungan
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
                    {inspectFindings.length === 0 ? (
                      <p className={`text-xs ${subtleText}`}>Ronde ini tidak mencatat temuan — seluruh butir ceklis sesuai.</p>
                    ) : (
                      inspectFindings.map((f, i) => {
                        const photo = f.photoId ? inspectData.documentationPhotos?.find((p) => p.id === f.photoId) : undefined;
                        return (
                          <article key={f.id} className={`rounded-xl border p-3.5 flex flex-col sm:flex-row gap-3.5 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#DCE7F3] bg-white'}`}>
                            {photo && <img src={photo.dataUrl} alt={f.caption} className="w-full sm:w-44 h-32 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0" />}
                            <div className="min-w-0">
                              <p className="text-sm font-bold">
                                {i + 1}. {f.caption}
                              </p>
                              <p className={`text-xs mt-1 ${subtleText}`}>
                                Lokasi: {f.location || inspectData.gambaranUmum.namaSatkerRuangan} · {checklistItemLabel(f.checklistItemId)}
                              </p>
                              {f.tindakLanjut && <p className="text-xs mt-1">Tindak lanjut: {f.tindakLanjut}</p>}
                              <p className={`text-[11px] mt-1 ${subtleText}`}>
                                PIC: {f.pic || '-'} · Status: {f.status || 'On Progress Perbaikan'}
                              </p>
                            </div>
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
                      <div className="space-y-3">
                        {(detailNotulenDraft ?? inspectData).notulen?.rows.map((row) => (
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
                <button type="button" onClick={() => setInspectRecord(null)} className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                  Tutup
                </button>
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
                    Ekspor PDF Gabungan
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);
