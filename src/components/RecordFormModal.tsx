import { useEffect, useMemo, useState } from 'react';
import { FileUp, Paperclip, Save, Trash2, X } from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import { HOSPITAL_LOCATIONS, MODULE_MAP } from '../data/flowchartCatalog';
import type {
  KomiteK3Stage,
  ModuleId,
  RecordStatus,
  ReportAttachment,
  RiskLevel,
  SessionUser,
} from '../types/hse';
import { komiteK3StatusForStage } from '../utils/komiteK3Stage';
import { MayapadaLogo } from './MayapadaLogo';
import { PengisiSignerField } from './PengisiSignerField';
import {
  initialPengisiSigner,
  normalizePengisiSigner,
  validatePengisiSigner,
} from '../utils/pengisiSigner';
import type { PengisiSigner } from '../types/hse';

interface RecordFormModalProps {
  open: boolean;
  moduleId: ModuleId | null;
  defaultSubCategory?: string;
  defaultLocation?: string;
  defaultTitle?: string;
  customLogoUrl?: string | null;
  user: SessionUser;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}

// ===== Draf otomatis formulir data modul (localStorage) =====
// Seluruh isian formulir tambah data modul — termasuk unggah Laporan
// Komite K3 (moduleId k3_laporan_p2k3) — tersimpan otomatis setiap
// perubahan, per modul + sub-alur awal + mode. Modal ini saat ini hanya
// mode tambah data baru, sehingga segmen mode selalu "baru"; bila kelak
// ada mode edit, segmen itu diisi id data yang diedit.
function recordDraftKey(moduleId: ModuleId, subCategory: string): string {
  return `mhkn_hse_record_draft_v1:${moduleId}:${subCategory}:baru`;
}

interface RecordFormDraftData {
  subCategory: string;
  reportTitle: string;
  title: string;
  location: string;
  date: string;
  dueDate: string;
  status: RecordStatus;
  komiteK3Stage: KomiteK3Stage;
  riskLevel: RiskLevel;
  numericValue: string;
  secondaryValue: string;
  documentRef: string;
  rcaSummary: string;
  notes: string;
  /** Lampiran hanya tersimpan dalam draf bila berupa gambar (dataUrl). */
  attachment: ReportAttachment | null;
  /**
   * Nama lampiran yang tidak ikut tersimpan dalam draf (berkas non-gambar
   * seperti PDF laporan Komite K3, atau gambar yang terpaksa dilepas
   * karena penyimpanan penuh): berkasnya perlu dipilih ulang.
   */
  droppedAttachmentName?: string;
  checklist: { id: string; label: string; checked: boolean }[];
  semesterYear: number;
  /** Penandatangan pengisi (nama, unit, tanda tangan); ikut draf otomatis. */
  pengisi?: PengisiSigner;
}

function slimRecordDraft(data: RecordFormDraftData): RecordFormDraftData {
  return {
    ...data,
    attachment: null,
    droppedAttachmentName: data.droppedAttachmentName ?? data.attachment?.fileName,
  };
}

/** Susun ulang draf dengan urutan kunci tetap agar sidik jari konsisten. */
function normalizeRecordDraft(
  data: RecordFormDraftData,
  validSubCategory: string
): RecordFormDraftData {
  const attachment = data.attachment?.dataUrl ? data.attachment : null;
  return {
    subCategory: validSubCategory,
    reportTitle: data.reportTitle ?? '',
    title: data.title ?? '',
    location: data.location ?? HOSPITAL_LOCATIONS[0],
    date: data.date ?? new Date().toISOString().slice(0, 10),
    dueDate: data.dueDate ?? '',
    status: data.status ?? 'Sesuai',
    komiteK3Stage: data.komiteK3Stage ?? 'penyusunan',
    riskLevel: data.riskLevel ?? 'Rendah',
    numericValue: data.numericValue ?? '',
    secondaryValue: data.secondaryValue ?? '',
    documentRef: data.documentRef ?? '',
    rcaSummary: data.rcaSummary ?? '',
    notes: data.notes ?? '',
    attachment,
    droppedAttachmentName: attachment
      ? undefined
      : (data.droppedAttachmentName ?? data.attachment?.fileName),
    checklist: Array.isArray(data.checklist) ? data.checklist : [],
    pengisi: data.pengisi,
    semesterYear:
      typeof data.semesterYear === 'number'
        ? data.semesterYear
        : Math.max(2026, new Date().getFullYear()),
  };
}

const ALLOWED_ATTACHMENT_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
]);

export function RecordFormModal({
  open,
  moduleId,
  defaultSubCategory,
  defaultLocation,
  defaultTitle,
  customLogoUrl,
  user,
  onClose,
  onSubmit,
}: RecordFormModalProps) {
  const mod = moduleId ? MODULE_MAP[moduleId] : null;

  const [subCategory, setSubCategory] = useState('');
  const [reportTitle, setReportTitle] = useState('');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState(HOSPITAL_LOCATIONS[0]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<RecordStatus>('Sesuai');
  const [komiteK3Stage, setKomiteK3Stage] = useState<KomiteK3Stage>('penyusunan');
  const [riskLevel, setRiskLevel] = useState<RiskLevel>('Rendah');
  const [numericValue, setNumericValue] = useState('');
  const [secondaryValue, setSecondaryValue] = useState('');
  const [documentRef, setDocumentRef] = useState('');
  const [rcaSummary, setRcaSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState<ReportAttachment | null>(null);
  const [checklist, setChecklist] = useState<{ id: string; label: string; checked: boolean }[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Draf otomatis formulir berjalan
  const [draftKey, setDraftKey] = useState('');
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<RecordFormDraftData> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');
  const [attachmentRepickName, setAttachmentRepickName] = useState<string | null>(null);

  const isKomiteK3 = moduleId === 'k3_laporan_p2k3';
  const currentYear = Math.max(2026, new Date().getFullYear());
  const semesterYearOptions = Array.from(
    { length: currentYear - 2026 + 2 },
    (_, i) => currentYear + 1 - i
  );
  const [semesterYear, setSemesterYear] = useState<number>(currentYear);
  const [pengisi, setPengisi] = useState<PengisiSigner>(() => initialPengisiSigner(user));

  // ===== Draf otomatis formulir data modul =====
  const currentDraftData = (): RecordFormDraftData => ({
    subCategory,
    reportTitle,
    title,
    location,
    date,
    dueDate,
    status,
    komiteK3Stage,
    riskLevel,
    numericValue,
    secondaryValue,
    documentRef,
    rcaSummary,
    notes,
    attachment: attachment?.dataUrl ? attachment : null,
    droppedAttachmentName: attachment?.dataUrl
      ? undefined
      : (attachment?.fileName ?? attachmentRepickName ?? undefined),
    checklist,
    semesterYear,
    pengisi,
  });

  const draftFingerprint = useMemo(
    () => JSON.stringify(currentDraftData()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      subCategory,
      reportTitle,
      title,
      location,
      date,
      dueDate,
      status,
      komiteK3Stage,
      riskLevel,
      numericValue,
      secondaryValue,
      documentRef,
      rcaSummary,
      notes,
      attachment,
      attachmentRepickName,
      checklist,
      semesterYear,
      pengisi,
    ]
  );

  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<RecordFormDraftData>({
    key: draftKey,
    // Selama banner draf tampil, autosave ditahan agar draf lama tidak
    // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
    enabled: open && Boolean(mod) && draftKey !== '' && !draftBannerVisible,
    fingerprint: draftFingerprint,
    initialFingerprint,
    buildDraft: currentDraftData,
    slim: slimRecordDraft,
    onSaved: (savedAt, photosDropped) =>
      setSavedDraft({ savedAt, photosDropped, data: currentDraftData() }),
  });

  const applyDraftData = (data: RecordFormDraftData) => {
    setSubCategory(data.subCategory);
    setReportTitle(data.reportTitle);
    setTitle(data.title);
    setLocation(data.location);
    setDate(data.date);
    setDueDate(data.dueDate);
    setStatus(data.status);
    setKomiteK3Stage(data.komiteK3Stage);
    setRiskLevel(data.riskLevel);
    setNumericValue(data.numericValue);
    setSecondaryValue(data.secondaryValue);
    setDocumentRef(data.documentRef);
    setRcaSummary(data.rcaSummary);
    setNotes(data.notes);
    setAttachment(data.attachment);
    setChecklist(data.checklist);
    setSemesterYear(data.semesterYear);
    setPengisi(initialPengisiSigner(user, data.pengisi));
  };

  useEffect(() => {
    if (!mod || !moduleId || !open) return;
    const initialSub = defaultSubCategory || mod.subFlows[0]?.id || mod.title;
    const sf = mod.subFlows.find((s) => s.id === initialSub) ?? mod.subFlows[0];
    const yr = Math.max(2026, new Date().getFullYear());
    const initialTitle = defaultTitle || '';
    const isK3 = moduleId === 'k3_laporan_p2k3';
    const initial: RecordFormDraftData = {
      subCategory: initialSub,
      reportTitle: isK3
        ? initialTitle || `Laporan Komite K3 ${sf?.label ?? 'Semester I'} Tahun ${yr}`
        : initialTitle || `Laporan ${mod.title} — ${sf?.label ?? ''}`.trim(),
      title: isK3
        ? initialTitle || `Laporan Komite K3 ${sf?.label ?? 'Semester I'} ${yr}`
        : initialTitle,
      location: isK3 ? 'Mayapada Hospital Kuningan' : defaultLocation || HOSPITAL_LOCATIONS[0],
      date: new Date().toISOString().slice(0, 10),
      dueDate: '',
      status: isK3
        ? komiteK3StatusForStage('penyusunan')
        : mod.isP2K3Reminder
          ? 'Menunggu Verifikasi'
          : 'Sesuai',
      komiteK3Stage: 'penyusunan',
      riskLevel: 'Rendah',
      numericValue: '',
      secondaryValue: '',
      documentRef: '',
      rcaSummary: '',
      notes: '',
      attachment: null,
      checklist: (sf?.defaultChecklist ?? []).map((label, idx) => ({
        id: `c-${idx + 1}`,
        label,
        checked: true,
      })),
      semesterYear: yr,
      pengisi: initialPengisiSigner(user),
    };
    applyDraftData(initial);
    setAttachmentRepickName(null);
    setError(null);
    const key = recordDraftKey(moduleId, initialSub);
    setDraftKey(key);
    resetDraftTouched();
    setInitialFingerprint(JSON.stringify(initial));
    const existingDraft = readFormDraft<RecordFormDraftData>(key);
    setSavedDraft(existingDraft);
    setDraftBannerVisible(Boolean(existingDraft));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod, moduleId, defaultSubCategory, defaultLocation, defaultTitle, open]);

  const resumeDraft = () => {
    if (!savedDraft || !mod) return;
    const validSub = mod.subFlows.some((s) => s.id === savedDraft.data.subCategory)
      ? savedDraft.data.subCategory
      : defaultSubCategory || mod.subFlows[0]?.id || savedDraft.data.subCategory;
    const normalized = normalizeRecordDraft(savedDraft.data, validSub);
    applyDraftData(normalized);
    setAttachmentRepickName(normalized.droppedAttachmentName ?? null);
    setInitialFingerprint(JSON.stringify(normalized));
    setDraftSavedAt(savedDraft.savedAt);
    setDraftBannerVisible(false);
    setError(null);
  };

  const discardDraft = () => {
    clearFormDraft(draftKey);
    setSavedDraft(null);
    setDraftBannerVisible(false);
    setDraftDiscardOpen(false);
  };

  if (!open || !mod || !moduleId) return null;

  const activeSubFlow = mod.subFlows.find((s) => s.id === subCategory) ?? mod.subFlows[0];

  const savedDraftDetail = savedDraft
    ? [
        savedDraft.data.reportTitle.trim()
          ? `Judul: ${savedDraft.data.reportTitle.trim()}.`
          : '',
        savedDraft.data.droppedAttachmentName
          ? `Berkas lampiran “${savedDraft.data.droppedAttachmentName}” perlu dipilih ulang karena berkas tersebut tidak tersimpan dalam draf.`
          : '',
      ]
        .filter(Boolean)
        .join(' ') || undefined
    : undefined;

  const handleSubChange = (nextSub: string) => {
    setSubCategory(nextSub);
    const sf = mod.subFlows.find((s) => s.id === nextSub);
    if (isKomiteK3) {
      setReportTitle(`Laporan Komite K3 ${sf?.label ?? nextSub} Tahun ${semesterYear}`);
      setTitle(`Laporan Komite K3 ${sf?.label ?? nextSub} ${semesterYear}`);
    } else {
      setReportTitle(`Laporan ${mod.title} — ${sf?.label ?? nextSub}`);
    }
    setChecklist(
      (sf?.defaultChecklist ?? []).map((label, idx) => ({
        id: `c-${idx + 1}`,
        label,
        checked: true,
      }))
    );
  };

  const handleSemesterYearChange = (nextYear: number) => {
    setSemesterYear(nextYear);
    if (isKomiteK3) {
      const sf = mod.subFlows.find((s) => s.id === subCategory);
      setReportTitle(`Laporan Komite K3 ${sf?.label ?? 'Semester'} Tahun ${nextYear}`);
      setTitle(`Laporan Komite K3 ${sf?.label ?? 'Semester'} ${nextYear}`);
    }
  };

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Ukuran lampiran maksimal 2 MB.');
      return;
    }
    if (file.type && !ALLOWED_ATTACHMENT_TYPES.has(file.type)) {
      setError('Format file yang didukung: PDF, PNG, JPG, WebP, DOCX, XLSX, atau CSV.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
      setAttachment({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
        dataUrl: file.type.startsWith('image/') ? dataUrl : undefined,
      });
      setAttachmentRepickName(null);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!reportTitle.trim() || !title.trim()) {
      setError('Judul Laporan Resmi dan Judul Pencatatan wajib diisi.');
      return;
    }
    const pengisiError = validatePengisiSigner(pengisi, user);
    if (pengisiError) {
      setError(pengisiError);
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        moduleId,
        subCategory: isKomiteK3 ? `${activeSubFlow?.label ?? subCategory} · ${semesterYear}` : subCategory,
        reportTitle: reportTitle.trim(),
        title: title.trim(),
        location: isKomiteK3 ? 'Mayapada Hospital Kuningan' : location,
        date,
        dueDate: isKomiteK3 ? undefined : dueDate || undefined,
        status: isKomiteK3 ? komiteK3StatusForStage(komiteK3Stage) : status,
        komiteK3Stage: isKomiteK3 ? komiteK3Stage : undefined,
        // Laporan Komite K3 tidak memakai tingkat risiko & checklist verifikasi lapangan.
        riskLevel: isKomiteK3 ? undefined : riskLevel,
        pic: user.name,
        numericValue: numericValue !== '' ? Number(numericValue) : undefined,
        numericUnit: activeSubFlow?.metricUnit,
        secondaryValue: secondaryValue !== '' ? Number(secondaryValue) : undefined,
        secondaryLabel: activeSubFlow?.secondaryMetricLabel,
        documentRef: documentRef.trim() || undefined,
        rcaSummary: rcaSummary.trim() || undefined,
        notes: notes.trim() || undefined,
        attachment: attachment ?? undefined,
        checklist: isKomiteK3 ? [] : checklist,
        pengisi: normalizePengisiSigner(pengisi, user),
      });
      // Data berhasil disimpan: draf isian ini tidak diperlukan lagi.
      clearFormDraft(draftKey);
      setSavedDraft(null);
      resetDraftTouched();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data HSE.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Unggah Laporan ${mod.title}`}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Unggah Laporan &amp; Checklist — {mod.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{activeSubFlow?.flowPath}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir data HSE"
            className="p-2 shrink-0 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[calc(100dvh-10rem)] overflow-y-auto">
          {draftBannerVisible && savedDraft && (
            <DraftResumeBanner
              title={
                isKomiteK3
                  ? 'Draf Unggah Laporan Komite K3 Belum Selesai'
                  : `Draf Laporan ${mod.title} Belum Selesai`
              }
              savedAt={savedDraft.savedAt}
              photosDropped={savedDraft.photosDropped}
              detail={savedDraftDetail}
              onResume={resumeDraft}
              onDiscard={() => setDraftDiscardOpen(true)}
            />
          )}
          <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />

          {/* Live Official Mayapada Report Header Preview */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <MayapadaLogo customLogoUrl={customLogoUrl} size="sm" />
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                Kop Laporan Resmi HSE
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Pratinjau Judul Laporan Terunggah:
              </p>
              <p className="font-display font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                {reportTitle.trim() || `Laporan ${mod.title}`}
              </p>
            </div>
          </div>

          {error && (
            <p className="p-3 rounded-lg bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 text-xs font-medium text-[#003B73] dark:text-sky-200">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="rec-report-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Judul Laporan Resmi (Tampil bersama Logo Mayapada) *
            </label>
            <input
              id="rec-report-title"
              type="text"
              required
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder={`Contoh: Laporan ${mod.title} Periode Bulan Ini`}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rec-subflow" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isKomiteK3 ? 'Periode Semester *' : 'Sub-Alur Flowchart'}
              </label>
              <select
                id="rec-subflow"
                value={subCategory}
                onChange={(e) => handleSubChange(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              >
                {mod.subFlows.map((sf) => (
                  <option key={sf.id} value={sf.id}>
                    {sf.label}
                  </option>
                ))}
              </select>
            </div>

            {isKomiteK3 ? (
              <div>
                <label htmlFor="rec-semester-year" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Tahun Laporan *
                </label>
                <select
                  id="rec-semester-year"
                  value={semesterYear}
                  onChange={(e) => handleSemesterYearChange(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 font-mono"
                >
                  {semesterYearOptions.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="rec-location" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Lokasi / Unit RS
                </label>
                <select
                  id="rec-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                >
                  {HOSPITAL_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="rec-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Ringkasan Pencatatan / Aktivitas Inspeksi *
            </label>
            <input
              id="rec-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Contoh: Pemeriksaan ${activeSubFlow?.label ?? mod.title} - Shift Pagi`}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="rec-date" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Tanggal Pelaksanaan
              </label>
              <input
                id="rec-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>

            <div>
              <label htmlFor="rec-status" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {isKomiteK3 ? 'Tahap Laporan Komite K3' : 'Status Kepatuhan'}
              </label>
              {isKomiteK3 ? (
                <select
                  id="rec-status"
                  value={komiteK3Stage}
                  onChange={(e) => {
                    const nextStage = e.target.value as KomiteK3Stage;
                    setKomiteK3Stage(nextStage);
                    setStatus(komiteK3StatusForStage(nextStage));
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="penyusunan">Tahap 1 — HSE Membuat Laporan</option>
                  <option value="disnaker">Tahap 2 — Terinput ke Disnaker</option>
                  <option value="terunggah">
                    Tahap 3 — Terunggah ke Web App (menunggu verifikasi HC)
                  </option>
                </select>
              ) : (
                <select
                  id="rec-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as RecordStatus)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="Sesuai">Sesuai</option>
                  <option value="Selesai">Selesai / Ter-submit</option>
                  <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                  <option value="Dalam Proses">Dalam Proses</option>
                  <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
                  <option value="Terlambat">Terlambat</option>
                </select>
              )}
            </div>

            {!isKomiteK3 && (
              <div>
                <label htmlFor="rec-risk" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Tingkat Risiko
                </label>
                <select
                  id="rec-risk"
                  value={riskLevel}
                  onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="Rendah">Rendah</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Tinggi">Tinggi</option>
                  <option value="Kritis">Kritis</option>
                </select>
              </div>
            )}
          </div>

          {isKomiteK3 && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <p className="font-semibold text-slate-900 dark:text-slate-100">Alur Laporan Komite K3</p>
              <p className="mt-1">
                HSE membuat laporan → diinput ke Disnaker → setelah selesai diunggah pada web app ini → HC melihat
                dan memverifikasi laporan. Pilih tahap sesuai posisi laporan saat ini; tahap berikutnya
                dilanjutkan dari tombol tindakan pada detail laporan. Tahap{' '}
                <span className="font-semibold">Terunggah ke Web App</span> membuat laporan menunggu
                verifikasi HC.
              </p>
            </div>
          )}

          {/* File Attachment Upload */}
          <div className="p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Unggah Dokumen / Foto Bukti Laporan (Opsional)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Format: PDF, Word (DOC/DOCX), Excel (XLS/XLSX), PNG, JPG, WebP (maks. 2 MB)
                </p>
              </div>
              <label className="min-h-[36px] px-3 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <FileUp className="w-3.5 h-3.5" />
                <span>Pilih File</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                />
              </label>
            </div>
            {attachment && (
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-200 truncate">
                  <Paperclip className="w-3.5 h-3.5 text-[#00A651] shrink-0" />
                  <span className="truncate">{attachment.fileName}</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    ({Math.max(1, Math.round(attachment.sizeBytes / 1024))} KB)
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Hapus lampiran"
                  className="p-1 text-slate-400 hover:text-[#0054A6] dark:hover:text-sky-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {attachmentRepickName && !attachment && (
              <p className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-medium text-amber-800 dark:text-amber-200">
                Draf dipulihkan tanpa berkas lampiran “{attachmentRepickName}”. Berkas tersebut
                tidak tersimpan dalam draf — pilih ulang berkasnya bila laporan ini memerlukan
                lampiran.
              </p>
            )}
          </div>

          {(activeSubFlow?.metricLabel || mod.hasDocumentRef || mod.isP2K3Reminder) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeSubFlow?.metricLabel && (
                <div>
                  <label htmlFor="rec-num" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {activeSubFlow.metricLabel} ({activeSubFlow.metricUnit})
                  </label>
                  <input
                    id="rec-num"
                    type="number"
                    step="any"
                    value={numericValue}
                    onChange={(e) => setNumericValue(e.target.value)}
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              )}

              {activeSubFlow?.secondaryMetricLabel && (
                <div>
                  <label htmlFor="rec-sec" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {activeSubFlow.secondaryMetricLabel}
                  </label>
                  <input
                    id="rec-sec"
                    type="number"
                    step="any"
                    value={secondaryValue}
                    onChange={(e) => setSecondaryValue(e.target.value)}
                    placeholder="Nilai pembanding / realisasi"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              )}

              {mod.hasDocumentRef && (
                <div>
                  <label htmlFor="rec-docref" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    No. Bukti Dokumen / SKK / SKL / SIMPEL
                  </label>
                  <input
                    id="rec-docref"
                    type="text"
                    value={documentRef}
                    onChange={(e) => setDocumentRef(e.target.value)}
                    placeholder="Nomor registrasi atau tanda terima"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              )}

              {mod.isP2K3Reminder && !isKomiteK3 && (
                <div>
                  <label htmlFor="rec-due" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Batas Waktu Submit (Reminder)
                  </label>
                  <input
                    id="rec-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              )}
            </div>
          )}

          {mod.hasRca && (
            <div>
              <label htmlFor="rec-rca" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Analisis RCA / Rencana Pengendalian
              </label>
              <textarea
                id="rec-rca"
                rows={2}
                value={rcaSummary}
                onChange={(e) => setRcaSummary(e.target.value)}
                placeholder="Tuliskan akar masalah (Root Cause Analysis) dan tindakan mitigasi..."
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          {!isKomiteK3 && checklist.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Checklist Verifikasi Lapangan</p>
              {checklist.map((item) => (
                <label
                  key={item.id}
                  className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() =>
                      setChecklist((prev) =>
                        prev.map((c) => (c.id === item.id ? { ...c, checked: !c.checked } : c))
                      )
                    }
                    className="w-4 h-4 rounded accent-[#0054A6] mt-0.5 shrink-0"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          )}

          <div>
            <label htmlFor="rec-notes" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Catatan Tambahan
            </label>
            <textarea
              id="rec-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Temuan khusus, nomor aset, atau rekomendasi perbaikan..."
              className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <PengisiSignerField user={user} value={pengisi} onChange={setPengisi} />

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{submitting ? 'Menyimpan...' : 'Simpan & Unggah Laporan'}</span>
            </button>
          </div>
        </form>
      </div>

      <ConfirmDeleteModal
        open={draftDiscardOpen}
        itemName={
          isKomiteK3 ? 'Draf unggah Laporan Komite K3' : `Draf laporan ${mod.title}`
        }
        itemDetail={
          savedDraft?.data.reportTitle.trim()
            ? `Judul: ${savedDraft.data.reportTitle.trim()}`
            : undefined
        }
        onCancel={() => setDraftDiscardOpen(false)}
        onConfirm={discardDraft}
      />
    </div>
  );
}
