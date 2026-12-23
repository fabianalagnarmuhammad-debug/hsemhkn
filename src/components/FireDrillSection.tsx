import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Flame,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  FIRE_DRILL_ALLOWED_MIMES,
  FIRE_DRILL_MAX_FILE_BYTES,
  FIRE_DRILL_SCENARIOS,
  FIRE_DRILL_STATUSES,
  formatDocumentSize,
  summarizeFireDrillReports,
} from '../data/fireDrillConfig';
import type {
  FireDrillReport,
  HseRecord,
  FireDrillScenario,
  FireDrillStatus,
  SessionUser,
} from '../types/hse';
import { compressEvidencePhoto } from '../utils/aparBarcode';
import { buildDisasterDrillReportFormReport, buildFireDrillReportsExport, type PrintableReportData } from '../utils/exportHelpers';
import { DisasterDrillReportFormModal } from './DisasterDrillReportFormModal';
import type { ThemeMode } from '../utils/theme';
import { apiFetch } from '../utils/toastBus';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface FireDrillUploadPayload {
  fileName: string;
  mimeType: string;
  base64Data: string;
}

export interface FireDrillSubmitPayload {
  code?: string;
  judulKegiatan: string;
  tanggal: string;
  waktu?: string;
  lokasi: string;
  skenario: FireDrillScenario;
  jumlahPeserta: number;
  unitPeserta: string;
  waktuEvakuasi?: string;
  koordinator: string;
  ringkasan: string;
  evaluasi?: string;
  rekomendasi?: string;
  status: FireDrillStatus;
  documentUpload?: FireDrillUploadPayload;
  removeDocument?: boolean;
  photoDataUrl?: string;
  photoName?: string;
  removePhoto?: boolean;
}

export interface FireDrillSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface FireDrillSectionProps {
  token: string;
  user: SessionUser;
  reports: FireDrillReport[];
  onCreateReport: (payload: FireDrillSubmitPayload) => Promise<void>;
  onUpdateReport: (id: string, payload: Partial<FireDrillSubmitPayload>) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
  theme?: ThemeMode;
  records?: HseRecord[];
  onCreateRecord?: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord?: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
}

interface DraftForm {
  code: string;
  judulKegiatan: string;
  tanggal: string;
  waktu: string;
  lokasi: string;
  skenario: FireDrillScenario;
  jumlahPeserta: string;
  unitPeserta: string;
  waktuEvakuasi: string;
  koordinator: string;
  ringkasan: string;
  evaluasi: string;
  rekomendasi: string;
  status: FireDrillStatus;
}

const inputClass =
  'w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getStatusMeta(status: FireDrillStatus): {
  textClass: string;
  surfaceClass: string;
} {
  if (status === 'Terverifikasi') {
    return {
      textClass: 'text-emerald-700 dark:text-emerald-300',
      surfaceClass: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
    };
  }
  if (status === 'Perlu Tindak Lanjut') {
    return {
      textClass: 'text-amber-700 dark:text-amber-300',
      surfaceClass: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
    };
  }
  return {
    textClass: 'text-[#0054A6] dark:text-sky-300',
    surfaceClass: 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800',
  };
}

function getFileTypeLabel(mimeType?: string): string {
  if (!mimeType) return 'Dokumen';
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType.includes('word')) return 'Word';
  if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return 'Excel';
  if (mimeType.includes('powerpoint') || mimeType.includes('presentation')) return 'PowerPoint';
  if (mimeType.startsWith('image/')) return 'Gambar';
  return 'Dokumen';
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca file dokumen.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca file dokumen.'));
    reader.readAsDataURL(file);
  });
}

export const FireDrillSection = forwardRef<FireDrillSectionHandle, FireDrillSectionProps>(
  function FireDrillSection(
    {
      token,
      user,
      reports,
      onCreateReport,
      onUpdateReport,
      onDeleteReport,
      onOpenPrintReport,
      theme = 'light',
      records = [],
      onCreateRecord,
      onUpdateRecord,
      onDeleteRecord,
    },
    ref
  ) {
    const [searchQuery, setSearchQuery] = useState('');
    const [scenarioFilter, setScenarioFilter] = useState<'ALL' | FireDrillScenario>('ALL');
    const [statusFilter, setStatusFilter] = useState<'ALL' | FireDrillStatus>('ALL');

    // Create / Edit Modal
    const [modalOpen, setModalOpen] = useState(false);
    const [editingReport, setEditingReport] = useState<FireDrillReport | null>(null);
    const [form, setForm] = useState<DraftForm>({
      code: '',
      judulKegiatan: '',
      tanggal: getTodayIso(),
      waktu: '09.00 - 11.00 WIB',
      lokasi: '',
      skenario: 'Laporan Fire Drill',
      jumlahPeserta: '25',
      unitPeserta: 'Tim Code Red / Code Purple, Security, Perawat Unit, FMSGA & HSE',
      waktuEvakuasi: '',
      koordinator: user.name || 'Dedi Handoko',
      ringkasan: '',
      evaluasi: '',
      rekomendasi: '',
      status: 'Menunggu Verifikasi',
    });
    const [pendingDoc, setPendingDoc] = useState<{
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      base64Data: string;
    } | null>(null);
    const [removeExistingDoc, setRemoveExistingDoc] = useState(false);
    const [pendingPhoto, setPendingPhoto] = useState<{ dataUrl: string; name: string } | null>(null);
    const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    const docInputRef = useRef<HTMLInputElement | null>(null);
    const photoInputRef = useRef<HTMLInputElement | null>(null);

    // Detail & Document Preview Modal
    const [detailReport, setDetailReport] = useState<FireDrillReport | null>(null);
    const [previewState, setPreviewState] = useState<{
      report: FireDrillReport;
      blobUrl: string | null;
      loading: boolean;
      error: string | null;
    } | null>(null);

    // Inline delete confirmation
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [deleteReportName, setDeleteReportName] = useState('');
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [verifyingId, setVerifyingId] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    const isAdmin = user.role === 'ADMIN';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const summary = useMemo(() => summarizeFireDrillReports(reports), [reports]);
    const [fireFormOpen, setFireFormOpen] = useState(false);
    const [editingFireRecord, setEditingFireRecord] = useState<HseRecord | null>(null);
    const fireReportRecords = useMemo(
      () => records.filter((r) => r.subCategory === 'Laporan Simulasi Kebakaran' && r.disasterDrillReportData)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const ym = useYearMonthFilter(reports, (r) => r.tanggal);

    const filteredReports = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return ym.filtered.filter((r) => {
        if (scenarioFilter !== 'ALL' && r.skenario !== scenarioFilter) return false;
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        if (q) {
          const hay = [
            r.code,
            r.judulKegiatan,
            r.lokasi,
            r.skenario,
            r.koordinator,
            r.unitPeserta,
            r.document?.fileName ?? '',
            r.tanggal,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }, [ym.filtered, searchQuery, scenarioFilter, statusFilter]);

    // Revoke object URL when preview closes or unmounts
    useEffect(() => {
      return () => {
        if (previewState?.blobUrl) {
          URL.revokeObjectURL(previewState.blobUrl);
        }
      };
    }, [previewState]);

    const openCreateModal = () => {
      setEditingReport(null);
      setForm({
        code: '',
        judulKegiatan: '',
        tanggal: getTodayIso(),
        waktu: '09.00 - 11.00 WIB',
        lokasi: '',
        skenario: 'Laporan Fire Drill',
        jumlahPeserta: '25',
        unitPeserta: 'Tim Code Red / Code Purple, Security, Perawat Unit, FMSGA & HSE',
        waktuEvakuasi: '',
        koordinator: user.name || 'Dedi Handoko',
        ringkasan: '',
        evaluasi: '',
        rekomendasi: '',
        status: 'Menunggu Verifikasi',
      });
      setPendingDoc(null);
      setRemoveExistingDoc(false);
      setPendingPhoto(null);
      setRemoveExistingPhoto(false);
      setFormError(null);
      setModalOpen(true);
    };

    const openEditModal = (report: FireDrillReport) => {
      setEditingReport(report);
      setForm({
        code: report.code,
        judulKegiatan: report.judulKegiatan,
        tanggal: report.tanggal,
        waktu: report.waktu ?? '',
        lokasi: report.lokasi,
        skenario: report.skenario,
        jumlahPeserta: String(report.jumlahPeserta),
        unitPeserta: report.unitPeserta,
        waktuEvakuasi: report.waktuEvakuasi ?? '',
        koordinator: report.koordinator,
        ringkasan: report.ringkasan,
        evaluasi: report.evaluasi ?? '',
        rekomendasi: report.rekomendasi ?? '',
        status: report.status,
      });
      setPendingDoc(null);
      setRemoveExistingDoc(false);
      setPendingPhoto(null);
      setRemoveExistingPhoto(false);
      setFormError(null);
      setModalOpen(true);
    };

    useImperativeHandle(ref, () => ({
      // Tombol utama header membuka formulir Isi Laporan Simulasi
      // Kebakaran pola simulasi bencana; unggah dokumen lama tetap
      // tersedia lewat tombol di dalam bagian ini.
      openCreateModal: () => { setEditingFireRecord(null); setFireFormOpen(true); },
      openExportReport: () => {
        onOpenPrintReport(buildFireDrillReportsExport(filteredReports, user.name));
      },
    }));

    const handleDocumentFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setFormError(null);

      if (!FIRE_DRILL_ALLOWED_MIMES[file.type]) {
        setFormError(
          'Format dokumen tidak didukung. Gunakan PDF, Word (.doc/.docx), Excel (.xls/.xlsx), PowerPoint (.ppt/.pptx), atau gambar (PNG/JPG/WebP).'
        );
        return;
      }
      if (file.size > FIRE_DRILL_MAX_FILE_BYTES) {
        setFormError('Ukuran dokumen terlalu besar. Maksimal 10 MB per dokumen.');
        return;
      }

      try {
        const base64Data = await fileToBase64(file);
        setPendingDoc({
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          base64Data,
        });
        setRemoveExistingDoc(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal membaca dokumen.');
      }
    };

    const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setFormError(null);
      try {
        const compressed = await compressEvidencePhoto(file);
        setPendingPhoto({ dataUrl: compressed, name: file.name });
        setRemoveExistingPhoto(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal memproses foto dokumentasi.');
      }
    };

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!form.judulKegiatan.trim() || !form.tanggal.trim() || !form.lokasi.trim()) {
        setFormError('Judul kegiatan, tanggal pelaksanaan, dan lokasi wajib diisi.');
        return;
      }

      setSaving(true);
      setFormError(null);
      try {
        const payload: FireDrillSubmitPayload = {
          code: form.code.trim() || undefined,
          judulKegiatan: form.judulKegiatan.trim(),
          tanggal: form.tanggal.trim(),
          waktu: form.waktu.trim() || undefined,
          lokasi: form.lokasi.trim(),
          skenario: form.skenario,
          jumlahPeserta: Math.max(0, Number(form.jumlahPeserta) || 0),
          unitPeserta: form.unitPeserta.trim() || 'Tim Code Red & Staf Unit Terkait',
          waktuEvakuasi: form.waktuEvakuasi.trim() || undefined,
          koordinator: form.koordinator.trim() || user.name || 'Dedi Handoko',
          ringkasan: form.ringkasan.trim() || 'Simulasi fire drill terlaksana sesuai prosedur Code Red MHKN.',
          evaluasi: form.evaluasi.trim() || undefined,
          rekomendasi: form.rekomendasi.trim() || undefined,
          status: form.status,
          documentUpload: pendingDoc
            ? {
                fileName: pendingDoc.fileName,
                mimeType: pendingDoc.mimeType,
                base64Data: pendingDoc.base64Data,
              }
            : undefined,
          removeDocument: removeExistingDoc && !pendingDoc ? true : undefined,
          photoDataUrl: pendingPhoto?.dataUrl,
          photoName: pendingPhoto?.name,
          removePhoto: removeExistingPhoto && !pendingPhoto ? true : undefined,
        };

        if (editingReport) {
          await onUpdateReport(editingReport.id, payload);
          setFeedback({
            type: 'ok',
            text: `Dokumen laporan Fire Drill "${payload.judulKegiatan}" berhasil diperbarui.`,
          });
        } else {
          await onCreateReport(payload);
          setFeedback({
            type: 'ok',
            text: `Dokumen laporan Fire Drill "${payload.judulKegiatan}" berhasil disimpan.`,
          });
        }
        setModalOpen(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan laporan Fire Drill.');
      } finally {
        setSaving(false);
      }
    };

    const openDocumentPreview = async (report: FireDrillReport) => {
      if (!report.document) return;
      if (previewState?.blobUrl) {
        URL.revokeObjectURL(previewState.blobUrl);
      }
      setPreviewState({ report, blobUrl: null, loading: true, error: null });
      try {
        const res = await apiFetch(`/api/fire-drill/${encodeURIComponent(report.id)}/document`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          throw new Error('Gagal memuat dokumen dari server.');
        }
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        setPreviewState({ report, blobUrl, loading: false, error: null });
      } catch (err) {
        setPreviewState({
          report,
          blobUrl: null,
          loading: false,
          error: err instanceof Error ? err.message : 'Gagal memuat dokumen.',
        });
      }
    };

    const handleDownloadDocument = async (report: FireDrillReport) => {
      if (!report.document) return;
      try {
        const res = await apiFetch(
          `/api/fire-drill/${encodeURIComponent(report.id)}/document?download=1`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) throw new Error('Gagal mengunduh dokumen Fire Drill.');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = report.document.fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Gagal mengunduh file dokumen.',
        });
      }
    };

    const handleVerifyReport = async (report: FireDrillReport) => {
      setVerifyingId(report.id);
      try {
        await onUpdateReport(report.id, { status: 'Terverifikasi' });
        setFeedback({
          type: 'ok',
          text: `Laporan Fire Drill ${report.code} telah diverifikasi.`,
        });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Gagal memverifikasi laporan.',
        });
      } finally {
        setVerifyingId(null);
      }
    };

    const handleDelete = async (id: string) => {
      setDeletingId(id);
      try {
        await onDeleteReport(id);
        setConfirmDeleteId(null);
        if (detailReport?.id === id) setDetailReport(null);
        setFeedback({ type: 'ok', text: 'Dokumen laporan kegiatan Fire Drill telah dihapus.' });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Gagal menghapus dokumen laporan.',
        });
      } finally {
        setDeletingId(null);
      }
    };

    return (
      <div className="space-y-5">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            <span className="font-medium">{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 4-Card KPI Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Laporan Simulasi
            </p>
            <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {summary.totalReports}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Fire Drill, Code Red &amp; Code Purple MHKN
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Dokumen Laporan Terunggah
            </p>
            <p className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-400 mt-1 tabular-nums">
              {summary.withDocuments}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              PDF, Word, Excel, PPT, atau Foto
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Peserta Terlatih
            </p>
            <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {summary.totalParticipants}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Staf, Tim Code Red &amp; Evakuasi Code Purple
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Status Verifikasi
            </p>
            <p className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 mt-1 tabular-nums">
              {summary.verifiedCount}/{summary.totalReports}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {summary.pendingCount} menunggu verifikasi
            </p>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col lg:flex-row lg:flex-wrap lg:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul kegiatan, kode dokumen, lokasi, koordinator, atau nama file..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <select
              value={scenarioFilter}
              onChange={(e) => setScenarioFilter(e.target.value as 'ALL' | FireDrillScenario)}
              aria-label="Filter skenario fire drill"
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
            >
              <option value="ALL">Semua Skenario</option>
              {FIRE_DRILL_SCENARIOS.map((sc) => (
                <option key={sc} value={sc}>
                  {sc}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | FireDrillStatus)}
              aria-label="Filter status verifikasi"
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
            >
              <option value="ALL">Semua Status</option>
              {FIRE_DRILL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <YearMonthFilter
              idPrefix="fire-drill"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={filteredReports.length}
              countNoun="laporan"
            />

            <button
              type="button"
              onClick={() => { setEditingFireRecord(null); setFireFormOpen(true); }}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Isi Laporan Simulasi Kebakaran</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Input Dokumen Fire Drill</span>
            </button>
          </div>
        </div>

        {fireReportRecords.length > 0 && (
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">Laporan Simulasi Kebakaran (pola simulasi bencana)</h3>
            {fireReportRecords.map((rec) => (
              <div key={rec.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2.5">
                <span className="font-mono text-[11px] font-bold text-[#B91C1C] dark:text-red-400">{rec.code}</span>
                <span className="text-xs font-semibold text-slate-900 dark:text-white">{rec.title}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{rec.date} · {rec.documentRef || '-'} · {rec.status}</span>
                <span className="ml-auto flex gap-1.5">
                  <button type="button" onClick={() => onOpenPrintReport(buildDisasterDrillReportFormReport(rec, user.name))} className="min-h-[36px] px-3 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold cursor-pointer">Pratinjau &amp; Export</button>
                  <button type="button" onClick={() => { setEditingFireRecord(rec); setFireFormOpen(true); }} className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer">Edit</button>
                  {onDeleteRecord && (
                    <button type="button" onClick={() => void onDeleteRecord(rec.id)} className="min-h-[36px] px-3 rounded-lg border border-red-200 text-red-600 text-xs font-semibold cursor-pointer">Hapus</button>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}

        {onCreateRecord && onUpdateRecord && (
          <DisasterDrillReportFormModal
            variant="kebakaran"
            user={user}
            theme={theme}
            open={fireFormOpen}
            editing={editingFireRecord}
            category={editingFireRecord?.documentRef || 'Laporan Fire Drill'}
            onClose={() => { setFireFormOpen(false); setEditingFireRecord(null); }}
            onCreateRecord={onCreateRecord}
            onUpdateRecord={onUpdateRecord}
          />
        )}

        {/* Reports Table */}
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {filteredReports.length === 0 ? (
            <div className="px-6 py-14 text-center max-w-md mx-auto">
              <div className="w-12 h-12 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 flex items-center justify-center mx-auto mb-3">
                <Flame className="w-6 h-6 text-[#0054A6] dark:text-sky-400" />
              </div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                {reports.length === 0
                  ? 'Belum Ada Dokumen Laporan Fire Drill'
                  : 'Tidak Ada Laporan Sesuai Filter'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                {reports.length === 0
                  ? 'Unggah dokumen laporan kegiatan simulasi kebakaran (PDF, Word, Excel, PPT, atau foto) beserta data peserta, waktu evakuasi, dan hasil evaluasi.'
                  : 'Ubah kata kunci pencarian atau filter skenario/status untuk menampilkan dokumen lain.'}
              </p>
              {reports.length === 0 && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-4 min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Input Dokumen Fire Drill Pertama</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[920px] text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-4">Kode &amp; Tanggal</th>
                    <th className="py-3 px-3">Kegiatan &amp; Skenario</th>
                    <th className="py-3 px-3">Lokasi &amp; Peserta</th>
                    <th className="py-3 px-3">Dokumen Laporan</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredReports.map((r) => {
                    const stMeta = getStatusMeta(r.status);
                    return (
                      <tr
                        key={r.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <div className="font-mono font-bold text-[#0054A6] dark:text-sky-400 tabular-nums">
                            {r.code}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                            {r.tanggal}
                            {r.waktu ? ` · ${r.waktu}` : ''}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top max-w-[280px]">
                          <button
                            type="button"
                            onClick={() => setDetailReport(r)}
                            className="text-left font-semibold text-slate-900 dark:text-white hover:text-[#0054A6] dark:hover:text-sky-400 transition-colors cursor-pointer"
                          >
                            {r.judulKegiatan}
                          </button>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {r.skenario} · Koordinator: {r.koordinator}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {r.lokasi}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                            {r.jumlahPeserta} peserta
                            {r.waktuEvakuasi ? ` · Evakuasi: ${r.waktuEvakuasi}` : ''}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top">
                          {r.document ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200 font-medium max-w-[220px]">
                                <FileText className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400 shrink-0" />
                                <span className="truncate" title={r.document.fileName}>
                                  {r.document.fileName}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                <span>
                                  {getFileTypeLabel(r.document.mimeType)} ·{' '}
                                  {formatDocumentSize(r.document.sizeBytes)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openDocumentPreview(r)}
                                  className="text-[#0054A6] dark:text-sky-400 font-semibold hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>Lihat</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadDocument(r)}
                                  className="text-[#00A651] dark:text-emerald-400 font-semibold hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>Unduh</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">
                              Belum ada file lampiran
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${stMeta.textClass}`}
                          >
                            {r.status === 'Terverifikasi' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : r.status === 'Perlu Tindak Lanjut' ? (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            ) : (
                              <Clock className="w-3.5 h-3.5" />
                            )}
                            <span>{r.status}</span>
                          </span>
                          {r.verifiedBy && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Oleh {r.verifiedBy}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailReport(r)}
                              className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Detail</span>
                            </button>

                            {canVerify && r.status !== 'Terverifikasi' && (
                              <button
                                type="button"
                                disabled={verifyingId === r.id}
                                onClick={() => handleVerifyReport(r)}
                                className="h-8 px-2.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                <FileCheck2 className="w-3.5 h-3.5" />
                                <span>{verifyingId === r.id ? '...' : 'Verifikasi'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => openEditModal(r)}
                              aria-label={`Edit ${r.code}`}
                              className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>

                            {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(r.id);
                                    setDeleteReportName(r.code);
                                  }}
                                  aria-label={`Hapus ${r.code}`}
                                  className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:border-rose-200 dark:hover:border-rose-800 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* CREATE / EDIT FIRE DRILL REPORT MODAL */}
        {modalOpen && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={
              editingReport
                ? 'Edit Dokumen Laporan Kegiatan Fire Drill'
                : 'Input Dokumen Laporan Kegiatan Fire Drill'
            }
          >
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl my-auto overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    Proteksi Kebakaran · Mayapada Hospital Kuningan
                  </p>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    {editingReport
                      ? `Edit Laporan Fire Drill (${editingReport.code})`
                      : 'Input Dokumen Laporan Kegiatan Fire Drill'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Tutup modal"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
                {formError && (
                  <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Judul Kegiatan Fire Drill *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.judulKegiatan}
                      onChange={(e) => setForm((p) => ({ ...p, judulKegiatan: e.target.value }))}
                      placeholder="Contoh: Simulasi Fire Drill & Evakuasi Code Red Lantai 6 ICU"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Nomor Dokumen (Opsional)
                    </label>
                    <input
                      type="text"
                      value={form.code}
                      onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                      placeholder="Otomatis: FD-MHKN-..."
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tanggal Pelaksanaan *
                    </label>
                    <input
                      type="date"
                      required
                      value={form.tanggal}
                      onChange={(e) => setForm((p) => ({ ...p, tanggal: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Waktu Pelaksanaan
                    </label>
                    <input
                      type="text"
                      value={form.waktu}
                      onChange={(e) => setForm((p) => ({ ...p, waktu: e.target.value }))}
                      placeholder="09.00 - 11.00 WIB"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Skenario Fire Drill
                    </label>
                    <select
                      value={form.skenario}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, skenario: e.target.value as FireDrillScenario }))
                      }
                      className={inputClass}
                    >
                      {FIRE_DRILL_SCENARIOS.map((sc) => (
                        <option key={sc} value={sc}>
                          {sc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Lokasi / Area Simulasi *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.lokasi}
                      onChange={(e) => setForm((p) => ({ ...p, lokasi: e.target.value }))}
                      placeholder="Contoh: Lantai 6 ICU & Titik Kumpul Parkir Selatan"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Waktu Respons / Evakuasi
                    </label>
                    <input
                      type="text"
                      value={form.waktuEvakuasi}
                      onChange={(e) => setForm((p) => ({ ...p, waktuEvakuasi: e.target.value }))}
                      placeholder="Contoh: 4 menit 15 detik"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Jumlah Peserta (Orang)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      value={form.jumlahPeserta}
                      onChange={(e) => setForm((p) => ({ ...p, jumlahPeserta: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Koordinator / PIC
                    </label>
                    <input
                      type="text"
                      value={form.koordinator}
                      onChange={(e) => setForm((p) => ({ ...p, koordinator: e.target.value }))}
                      placeholder="Dedi Handoko"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Status Laporan
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, status: e.target.value as FireDrillStatus }))
                      }
                      className={inputClass}
                    >
                      {FIRE_DRILL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Unit / Peserta Terlibat
                  </label>
                  <input
                    type="text"
                    value={form.unitPeserta}
                    onChange={(e) => setForm((p) => ({ ...p, unitPeserta: e.target.value }))}
                    placeholder="Tim Code Red, Perawat Rawat Inap, Security, FMSGA, HSE"
                    className={inputClass}
                  />
                </div>

                {/* DOCUMENT FILE UPLOAD */}
                <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        Unggah Dokumen Laporan Kegiatan Fire Drill
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Format: PDF, Word (.doc/.docx), Excel (.xls/.xlsx), PowerPoint (.ppt/.pptx), atau Gambar · Maks. 10 MB
                      </p>
                    </div>
                    <input
                      ref={docInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                      onChange={handleDocumentFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => docInputRef.current?.click()}
                      className="min-h-[36px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{pendingDoc || (editingReport?.document && !removeExistingDoc) ? 'Ganti Dokumen' : 'Pilih Dokumen'}</span>
                    </button>
                  </div>

                  {pendingDoc ? (
                    <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#111C2E] border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-[#00A651] shrink-0" />
                        <span className="font-medium text-slate-900 dark:text-white truncate">
                          {pendingDoc.fileName}
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0">
                          ({formatDocumentSize(pendingDoc.sizeBytes)})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingDoc(null)}
                        className="text-rose-600 dark:text-rose-400 hover:underline text-[11px] font-semibold shrink-0 cursor-pointer"
                      >
                        Batalkan
                      </button>
                    </div>
                  ) : editingReport?.document && !removeExistingDoc ? (
                    <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileSpreadsheet className="w-4 h-4 text-[#0054A6] dark:text-sky-400 shrink-0" />
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {editingReport.document.fileName}
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0">
                          ({formatDocumentSize(editingReport.document.sizeBytes)})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRemoveExistingDoc(true)}
                        className="text-rose-600 dark:text-rose-400 hover:underline text-[11px] font-semibold shrink-0 cursor-pointer"
                      >
                        Hapus File
                      </button>
                    </div>
                  ) : null}
                </div>

                {/* OPTIONAL PHOTO DOCUMENTATION */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-white dark:bg-slate-900/40">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Camera className="w-4 h-4 text-slate-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Foto Dokumentasi Kegiatan (Opsional)
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {pendingPhoto
                          ? `Terpilih: ${pendingPhoto.name}`
                          : editingReport?.photoDataUrl && !removeExistingPhoto
                            ? `Terlampir: ${editingReport.photoName || 'dokumentasi.jpg'}`
                            : 'Tambahkan foto lapangan kegiatan fire drill'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                    {(pendingPhoto || (editingReport?.photoDataUrl && !removeExistingPhoto)) && (
                      <button
                        type="button"
                        onClick={() => {
                          setPendingPhoto(null);
                          setRemoveExistingPhoto(true);
                        }}
                        className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Hapus Foto
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Pilih Foto
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Ringkasan Pelaksanaan Kegiatan
                  </label>
                  <textarea
                    rows={3}
                    value={form.ringkasan}
                    onChange={(e) => setForm((p) => ({ ...p, ringkasan: e.target.value }))}
                    placeholder="Uraikan jalannya simulasi Code Red, aktivasi alarm, pemadaman awal APAR/Hydrant, dan proses evakuasi..."
                    className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Evaluasi &amp; Temuan Lapangan
                    </label>
                    <textarea
                      rows={2}
                      value={form.evaluasi}
                      onChange={(e) => setForm((p) => ({ ...p, evaluasi: e.target.value }))}
                      placeholder="Catatan kendala atau kekuatan selama simulasi..."
                      className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Rekomendasi Tindak Lanjut
                    </label>
                    <textarea
                      rows={2}
                      value={form.rekomendasi}
                      onChange={(e) => setForm((p) => ({ ...p, rekomendasi: e.target.value }))}
                      placeholder="Rencana perbaikan untuk simulasi berikutnya..."
                      className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {saving
                      ? 'Menyimpan...'
                      : editingReport
                        ? 'Simpan Perubahan'
                        : 'Simpan Laporan Fire Drill'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* REPORT DETAIL MODAL */}
        {detailReport && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail Laporan Fire Drill ${detailReport.code}`}
          >
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl my-auto overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-bold text-[#0054A6] dark:text-sky-400">
                    {detailReport.code} · {detailReport.skenario}
                  </p>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mt-0.5">
                    {detailReport.judulKegiatan}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailReport(null)}
                  aria-label="Tutup detail"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Tanggal
                    </p>
                    <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                      {detailReport.tanggal}
                    </p>
                    {detailReport.waktu && (
                      <p className="text-[11px] text-slate-500">{detailReport.waktu}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Users className="w-3 h-3" /> Peserta
                    </p>
                    <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                      {detailReport.jumlahPeserta} orang
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Evakuasi
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {detailReport.waktuEvakuasi || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Status</p>
                    <p className={`font-semibold mt-0.5 ${getStatusMeta(detailReport.status).textClass}`}>
                      {detailReport.status}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Lokasi Simulasi
                    </p>
                    <p className="text-slate-900 dark:text-white font-medium mt-0.5">
                      {detailReport.lokasi}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Koordinator &amp; Unit Peserta
                    </p>
                    <p className="text-slate-900 dark:text-white font-medium mt-0.5">
                      {detailReport.koordinator} · {detailReport.unitPeserta}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Ringkasan Pelaksanaan
                  </p>
                  <p className="text-slate-800 dark:text-slate-200 mt-1 whitespace-pre-line leading-relaxed">
                    {detailReport.ringkasan}
                  </p>
                </div>

                {detailReport.evaluasi && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Evaluasi &amp; Temuan Lapangan
                    </p>
                    <p className="text-slate-800 dark:text-slate-200 mt-1 whitespace-pre-line leading-relaxed">
                      {detailReport.evaluasi}
                    </p>
                  </div>
                )}

                {detailReport.rekomendasi && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Rekomendasi Tindak Lanjut
                    </p>
                    <p className="text-slate-800 dark:text-slate-200 mt-1 whitespace-pre-line leading-relaxed">
                      {detailReport.rekomendasi}
                    </p>
                  </div>
                )}

                {detailReport.document && (
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/50">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-5 h-5 text-[#0054A6] dark:text-sky-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                          {detailReport.document.fileName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {getFileTypeLabel(detailReport.document.mimeType)} ·{' '}
                          {formatDocumentSize(detailReport.document.sizeBytes)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openDocumentPreview(detailReport)}
                        className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Pratinjau</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadDocument(detailReport)}
                        className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh</span>
                      </button>
                    </div>
                  </div>
                )}

                {detailReport.photoDataUrl && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      Foto Dokumentasi Kegiatan
                    </p>
                    <img
                      src={detailReport.photoDataUrl}
                      alt={`Dokumentasi ${detailReport.judulKegiatan}`}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-72 object-cover rounded-xl border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* INLINE DOCUMENT PREVIEW MODAL */}
        {previewState && (
          <div
            className="fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Pratinjau Dokumen Laporan Fire Drill"
          >
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden shadow-2xl">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {previewState.report.document?.fileName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {previewState.report.code} ·{' '}
                    {getFileTypeLabel(previewState.report.document?.mimeType)} ·{' '}
                    {formatDocumentSize(previewState.report.document?.sizeBytes ?? 0)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDownloadDocument(previewState.report)}
                    className="h-8 px-3 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (previewState.blobUrl) URL.revokeObjectURL(previewState.blobUrl);
                      setPreviewState(null);
                    }}
                    aria-label="Tutup pratinjau"
                    className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 bg-slate-100 dark:bg-slate-950 overflow-auto flex items-center justify-center p-4">
                {previewState.loading ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Memuat pratinjau dokumen...
                  </p>
                ) : previewState.error ? (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{previewState.error}</p>
                ) : previewState.blobUrl &&
                  previewState.report.document?.mimeType === 'application/pdf' ? (
                  <iframe
                    src={previewState.blobUrl}
                    title={previewState.report.document.fileName}
                    className="w-full h-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
                  />
                ) : previewState.blobUrl &&
                  previewState.report.document?.mimeType.startsWith('image/') ? (
                  <img
                    src={previewState.blobUrl}
                    alt={previewState.report.document.fileName}
                    referrerPolicy="no-referrer"
                    className="max-w-full max-h-full object-contain rounded-lg"
                  />
                ) : (
                  <div className="text-center max-w-sm bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                    <FileText className="w-10 h-10 text-[#0054A6] dark:text-sky-400 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {previewState.report.document?.fileName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Pratinjau langsung browser tersedia untuk PDF dan Gambar. Klik tombol di bawah untuk mengunduh dan membuka dokumen{' '}
                      {getFileTypeLabel(previewState.report.document?.mimeType)}.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDownloadDocument(previewState.report)}
                      className="mt-4 min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Dokumen</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <ConfirmDeleteModal
          open={confirmDeleteId !== null}
          itemName={deleteReportName || 'Laporan Fire Drill'}
          deleting={deletingId !== null}
          onCancel={() => setConfirmDeleteId(null)}
          onConfirm={() => {
            if (confirmDeleteId) void handleDelete(confirmDeleteId);
          }}
        />
      </div>
    );
  }
);
