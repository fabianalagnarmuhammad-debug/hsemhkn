import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { PengisiSignerField } from './PengisiSignerField';
import {
  initialPengisiSigner,
  normalizePengisiSigner,
  validatePengisiSigner,
} from '../utils/pengisiSigner';
import type { PengisiSigner } from '../types/hse';
import {
  Download,
  FileDown,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { JadwalPengujianSection } from './JadwalPengujianSection';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import { YearMonthFilter } from './YearMonthFilter';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import { getDynamicChecklistYears } from '../utils/checklistPeriod';
import { compressImageFileToDataUrl } from '../utils/imageCompression';
import type { HseRecord, ReportAttachment, SessionUser } from '../types/hse';
import {
  buildPengujianSiameseReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export const PENGUJIAN_SIAMESE_SUBCATEGORY = 'Pengujian Siamese';

export function isPengujianSiameseRecord(rec: HseRecord): boolean {
  return (
    rec.moduleId === 'k3_proteksi_kebakaran' &&
    rec.subCategory === PENGUJIAN_SIAMESE_SUBCATEGORY
  );
}

export interface PengujianSiameseSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface PengujianSiameseSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const DRAFT_KEY = 'mhkn_hse_pengujian_siamese_draft_v1';
const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

interface SiameseDraftData {
  date: string;
  notes: string;
}

function formatDateId(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Bagian Pengujian Siamese pada Pemeriksaan Uji Coba & Pemeliharaan
 * (permintaan pengguna 2026-12-23): isinya hanya input dokumen hasil
 * pengujian dari DAMKAR — unggah dokumen, tanggal, dan keterangan —
 * beserta daftar riwayat yang dapat diedit, dihapus berpop-up, dan
 * diekspor sebagai daftar.
 */
export const PengujianSiameseSection = forwardRef<
  PengujianSiameseSectionHandle,
  PengujianSiameseSectionProps
>(function PengujianSiameseSection(
  { user, theme, records, onCreateRecord, onUpdateRecord, onDeleteRecord, onOpenPrintReport },
  ref
) {
  const isDark = theme === 'dark';
  const [searchQuery, setSearchQuery] = useState('');
  const [yearFilter, setYearFilter] = useState('SEMUA');
  const [monthFilter, setMonthFilter] = useState('SEMUA');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HseRecord | null>(null);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [pengisi, setPengisi] = useState<PengisiSigner>(() => initialPengisiSigner(user));
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<SiameseDraftData> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const scopedRecords = useMemo(
    () =>
      records
        .filter(isPengujianSiameseRecord)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedRecords.filter((rec) => {
      if (yearFilter !== 'SEMUA' && !rec.date.startsWith(yearFilter)) return false;
      if (monthFilter !== 'SEMUA' && rec.date.slice(5, 7) !== monthFilter) return false;
      if (!q) return true;
      return [rec.code, rec.title, rec.notes ?? '', rec.attachment?.fileName ?? '', rec.pic]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [scopedRecords, searchQuery, yearFilter, monthFilter]);

  const buildDraftData = (): SiameseDraftData => ({ date, notes });
  const draftFingerprint = JSON.stringify(buildDraftData());
  const { savedAt: draftSavedAt, warning: draftWarning } =
    useFormDraftAutosave<SiameseDraftData>({
      key: DRAFT_KEY,
      enabled: formOpen && !editing && !draftBannerVisible,
      fingerprint: draftFingerprint,
      initialFingerprint: '',
      buildDraft: buildDraftData,
      onSaved: (savedAt, photosDropped) =>
        setSavedDraft({ savedAt, photosDropped, data: buildDraftData() }),
    });

  const openCreateModal = () => {
    setEditing(null);
    setDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setAttachment(undefined);
    setFormError('');
    const existingDraft = readFormDraft<SiameseDraftData>(DRAFT_KEY);
    if (existingDraft && (existingDraft.data.notes.trim() || existingDraft.data.date)) {
      setSavedDraft(existingDraft);
      setDraftBannerVisible(true);
    } else {
      setSavedDraft(null);
      setDraftBannerVisible(false);
    }
    setFormOpen(true);
  };

  const openEditModal = (rec: HseRecord) => {
    setEditing(rec);
    setPengisi(initialPengisiSigner(user, rec.pengisi));
    setDate(rec.date);
    setNotes(rec.notes ?? '');
    setAttachment(rec.attachment);
    setFormError('');
    setDraftBannerVisible(false);
    setFormOpen(true);
  };

  const openExportReport = () => {
    onOpenPrintReport(buildPengujianSiameseReport(filteredRecords, user.name));
  };

  useImperativeHandle(ref, () => ({ openCreateModal, openExportReport }));

  const handleFileSelect = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setFormError('Ukuran dokumen maksimal 4 MB.');
      return;
    }
    try {
      let dataUrl: string;
      let mimeType = file.type || 'application/octet-stream';
      if (file.type.startsWith('image/')) {
        dataUrl = await compressImageFileToDataUrl(file, { maxDim: 2000, quality: 0.9 });
        mimeType = 'image/jpeg';
      } else {
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            typeof reader.result === 'string'
              ? resolve(reader.result)
              : reject(new Error('Gagal membaca dokumen.'));
          reader.onerror = () => reject(new Error('Gagal membaca dokumen.'));
          reader.readAsDataURL(file);
        });
      }
      setAttachment({
        fileName: file.name,
        mimeType,
        sizeBytes: file.size,
        dataUrl,
        uploadedAt: new Date().toISOString(),
      });
      setFormError('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal membaca dokumen.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!date) {
      setFormError('Tanggal pengujian wajib diisi.');
      return;
    }
    if (!attachment) {
      setFormError('Dokumen dari DAMKAR wajib diunggah.');
      return;
    }
    const pengisiError = validatePengisiSigner(pengisi, user);
    if (pengisiError) {
      setFormError(pengisiError);
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const payload: Record<string, unknown> = {
        title: 'Dokumen Pengujian Siamese DAMKAR',
        reportTitle: 'Pengujian Siamese — Dokumen DAMKAR',
        location: 'Mayapada Hospital Kuningan',
        date,
        pic: editing?.pic || user.name,
        status: 'Selesai',
        riskLevel: 'Rendah',
        notes: notes.trim(),
        attachment,
        pengisi: normalizePengisiSigner(pengisi, user),
      };
      if (editing) {
        await onUpdateRecord(editing.id, payload);
      } else {
        await onCreateRecord({
          moduleId: 'k3_proteksi_kebakaran',
          subCategory: PENGUJIAN_SIAMESE_SUBCATEGORY,
          ...payload,
        });
        clearFormDraft(DRAFT_KEY);
        setSavedDraft(null);
      }
      setFormOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan dokumen.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteRecord(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';

  return (
    <div className="space-y-4">
      <JadwalPengujianSection
          jenis="siamese"
          user={user}
          theme={theme}
          records={records}
          onCreateRecord={onCreateRecord}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
        />
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
              Pengujian Siamese
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openExportReport}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileDown className="w-3.5 h-3.5" />
              Export Daftar
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="h-9 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Input Dokumen DAMKAR
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode, keterangan, nama dokumen..."
              className={`${inputClass} pl-8`}
            />
          </div>
          <YearMonthFilter
            idPrefix="pengujian-siamese"
            year={yearFilter}
            month={monthFilter}
            onYearChange={setYearFilter}
            onMonthChange={setMonthFilter}
            years={getDynamicChecklistYears()}
            totalCount={scopedRecords.length}
            shownCount={filteredRecords.length}
            countNoun="dokumen"
          />
        </div>

        {filteredRecords.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
            Belum ada dokumen Pengujian Siamese dari DAMKAR. Tekan “Input Dokumen DAMKAR”
            untuk mengunggah dokumen pertama.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-xs">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 pr-3 font-semibold">No. Dokumen</th>
                  <th className="py-2 pr-3 font-semibold">Tanggal Pengujian</th>
                  <th className="py-2 pr-3 font-semibold">Dokumen DAMKAR</th>
                  <th className="py-2 pr-3 font-semibold">Keterangan</th>
                  <th className="py-2 pr-3 font-semibold">Diinput Oleh</th>
                  <th className="py-2 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((rec) => (
                  <tr
                    key={rec.id}
                    className="border-b border-slate-100 dark:border-slate-800/60 align-top"
                  >
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      {rec.code}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {formatDateId(rec.date)}
                    </td>
                    <td className="py-2.5 pr-3">
                      {rec.attachment?.dataUrl ? (
                        <a
                          href={rec.attachment.dataUrl}
                          download={rec.attachment.fileName}
                          className="inline-flex items-center gap-1.5 font-medium text-[#0054A6] dark:text-sky-300 hover:underline break-all"
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          {rec.attachment.fileName}
                          <Download className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-slate-400">Tidak ada dokumen</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">
                      {rec.notes?.trim() || '-'}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">{rec.pic}</td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(rec)}
                        aria-label={`Edit dokumen ${rec.code}`}
                        className="p-1.5 rounded-md text-slate-500 hover:text-[#0054A6] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(rec)}
                        aria-label={`Hapus dokumen ${rec.code}`}
                        className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Input Dokumen Pengujian Siamese DAMKAR"
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl my-auto overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Pengujian Siamese · Pemeriksaan Uji Coba &amp; Pemeliharaan
                </p>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {editing ? 'Edit Dokumen DAMKAR' : 'Input Dokumen DAMKAR'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup formulir"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {draftBannerVisible && savedDraft && !editing && (
                <DraftResumeBanner
                  title="Draf Input Dokumen Siamese Belum Selesai"
                  savedAt={savedDraft.savedAt}
                  photosDropped={savedDraft.photosDropped}
                  onResume={() => {
                    setDate(savedDraft.data.date || new Date().toISOString().slice(0, 10));
                    setNotes(savedDraft.data.notes);
                    setDraftBannerVisible(false);
                  }}
                  onDiscard={() => {
                    clearFormDraft(DRAFT_KEY);
                    setSavedDraft(null);
                    setDraftBannerVisible(false);
                  }}
                />
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tanggal Pengujian <span className="text-[#0054A6] dark:text-sky-400">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dokumen dari DAMKAR (PDF/foto, maks. 4 MB){' '}
                  <span className="text-[#0054A6] dark:text-sky-400">*</span>
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => void handleFileSelect(e.target.files?.[0])}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      isDark
                        ? 'border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800'
                        : 'border-[#B8D4EE] bg-[#EFF6FC] text-[#0054A6] hover:bg-[#E0EEF9]'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {attachment ? 'Ganti Dokumen' : 'Unggah Dokumen'}
                  </button>
                  {attachment && (
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 break-all">
                      Terlampir: {attachment.fileName}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Keterangan
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Pengujian Siamese connection oleh DAMKAR, hasil baik / temuan..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6] resize-none"
                />
              </div>

              {!editing && <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />}

              {formError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-300">{formError}</p>
              )}

              <PengisiSignerField user={user} value={pengisi} onChange={setPengisi} />
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Dokumen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? `Dokumen Pengujian Siamese ${deleteTarget.code}` : ''}
        itemDetail={deleteTarget?.attachment?.fileName}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
});
