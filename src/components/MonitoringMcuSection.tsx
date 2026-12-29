import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  Download,
  FileText,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { EmployeeCoveragePanel } from './EmployeeCoveragePanel';
import { HOSPITAL_HEALTH_UNITS } from '../data/occupationalHealthConfig';
import type {
  HseRecord,
  MonitoringMcuHasil,
  MonitoringMcuPayload,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import { canViewMonitoringMcu, isFullAccess } from '../utils/authAccess';
import {
  EMPLOYEE_COVERAGE_SETTING_SUBCATEGORY,
  MONITORING_MCU_SUBCATEGORY,
  clearFormDraftKey,
  downloadCsv,
  isMonitoringMcuRecord,
  latestEmployeeCoverageSetting,
  loadFormDraft,
  mcuCoverageByYear,
  saveFormDraft,
  totalKaryawanOf,
} from '../utils/employeeCoverage';
import { compressImageFileToDataUrl } from '../utils/imageCompression';
import type { ThemeMode } from '../utils/theme';

export interface MonitoringMcuHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface MonitoringMcuSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  /** Semua record (termasuk pengaturan jumlah karyawan). */
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord?: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
}

const HASIL_OPTIONS: MonitoringMcuHasil[] = [
  'Fit',
  'Fit dengan Catatan',
  'Tidak Fit',
  'Menunggu Hasil',
  'Belum MCU',
];
const DRAFT_KEY = 'mhkn_hse_monitoring_mcu_draft_v1';
// Satu lampiran dokumen/foto hasil MCU per karyawan, menempel pada
// field generik HseRecord.attachment (pola Pengujian Siamese).
// Batas 3 MB jujur: pintu spreadsheet/Drive menolak base64 di atas
// 4.000.000 karakter (maks ±3 MB biner), jadi berkas yang lebih
// besar ditolak di sini sebelum simpan, bukan gagal saat sinkron.
const MAX_MCU_ATTACHMENT_BYTES = 3 * 1024 * 1024;
const MAX_MCU_ATTACHMENT_BASE64_CHARS = 4_000_000;
const MCU_ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
];
const MCU_ATTACHMENT_EXT_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

/** Draf lokal: field form + penanda nama lampiran (berkasnya tidak ikut draf). */
type MonitoringMcuDraft = MonitoringMcuPayload & { lampiranNama?: string };

function formatAttachmentSize(bytes: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

function dataUrlByteSize(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? '';
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function emptyForm(): MonitoringMcuPayload {
  return {
    namaKaryawan: '',
    unit: HOSPITAL_HEALTH_UNITS[0] ?? '',
    tanggalMcu: new Date().toISOString().slice(0, 10),
    hasilStatus: 'Fit',
    keterangan: '',
  };
}

function formatDateId(iso?: string): string {
  if (!iso) return '-';
  const parsed = new Date(`${iso}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? iso
    : parsed.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Monitoring MCU per karyawan (Kesehatan Kerja no. 5).
 * MCU dilakukan setahun sekali. Hanya HSE (Fabian/Unit HSE) dan
 * HC yang boleh melihat; HC hanya melihat + ekspor, input/edit/
 * hapus hanya Fabian/Unit HSE. Data kesehatan ini tidak
 * ditampilkan di dashboard umum.
 */
export const MonitoringMcuSection = forwardRef<MonitoringMcuHandle, MonitoringMcuSectionProps>(
  function MonitoringMcuSection(
    { user, theme, records, onCreateRecord, onUpdateRecord, onDeleteRecord },
    ref
  ) {
    const isDark = theme === 'dark';
    const canView = canViewMonitoringMcu(user.accessRole);
    const canEdit = isFullAccess(user.accessRole);
    const [yearFilter, setYearFilter] = useState<string>(String(new Date().getFullYear()));
    const [searchQuery, setSearchQuery] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<HseRecord | null>(null);
    const [form, setForm] = useState<MonitoringMcuPayload>(emptyForm);
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
    const [attachmentProcessing, setAttachmentProcessing] = useState(false);
    const [attachmentRepickName, setAttachmentRepickName] = useState('');
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const mcuRecords = useMemo(
      () =>
        records
          .filter(isMonitoringMcuRecord)
          .sort(
            (a, b) =>
              (b.monitoringMcuData?.tanggalMcu || b.date).localeCompare(
                a.monitoringMcuData?.tanggalMcu || a.date
              ) || b.createdAt.localeCompare(a.createdAt)
          ),
      [records]
    );
    const totalKaryawan = useMemo(() => totalKaryawanOf(records), [records]);
    const coverageRows = useMemo(
      () => mcuCoverageByYear(records, totalKaryawan),
      [records, totalKaryawan]
    );
    const years = useMemo(() => {
      const set = new Set(coverageRows.map((row) => row.tahun));
      set.add(String(new Date().getFullYear()));
      return Array.from(set).sort();
    }, [coverageRows]);
    const filtered = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return mcuRecords.filter((rec) => {
        const d = rec.monitoringMcuData;
        const tahun = (d?.tanggalMcu || rec.date || '').slice(0, 4);
        if (yearFilter !== 'SEMUA' && tahun !== yearFilter) return false;
        if (!q) return true;
        return [d?.namaKaryawan, d?.unit, d?.hasilStatus, d?.keterangan, rec.code, rec.attachment?.fileName]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [mcuRecords, yearFilter, searchQuery]);

    // Autosave draf formulir baru (belum tersimpan tidak hilang).
    // Berkas lampiran tidak ikut draf (ukuran + data kesehatan);
    // hanya nama berkasnya disimpan sebagai penanda pilih ulang.
    useEffect(() => {
      if (formOpen && !editing) {
        const draft: MonitoringMcuDraft = {
          ...form,
          lampiranNama: attachment?.fileName ?? (attachmentRepickName || undefined),
        };
        saveFormDraft(DRAFT_KEY, draft);
      }
    }, [form, formOpen, editing, attachment, attachmentRepickName]);

    const openCreateModal = () => {
      if (!canEdit) return;
      setEditing(null);
      const draft = loadFormDraft<MonitoringMcuDraft>(DRAFT_KEY);
      const { lampiranNama, ...draftForm } = draft ?? {};
      setForm({ ...emptyForm(), ...draftForm });
      setAttachment(undefined);
      setAttachmentRepickName(lampiranNama ?? '');
      setFormError('');
      setFormOpen(true);
    };
    const openEditModal = (rec: HseRecord) => {
      if (!canEdit || !rec.monitoringMcuData) return;
      setEditing(rec);
      setForm({ ...emptyForm(), ...rec.monitoringMcuData });
      setAttachment(rec.attachment ?? undefined);
      setAttachmentRepickName('');
      setFormError('');
      setFormOpen(true);
    };
    const handleFileSelect = async (file: File | undefined) => {
      if (!file || !canEdit) return;
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      const mimeType = file.type || MCU_ATTACHMENT_EXT_MIME[ext] || '';
      if (!MCU_ATTACHMENT_MIME_TYPES.includes(mimeType)) {
        setFormError('Lampiran hasil MCU hanya PDF, JPG, PNG, atau WebP.');
        return;
      }
      if (file.size > MAX_MCU_ATTACHMENT_BYTES) {
        setFormError('Ukuran dokumen/foto hasil MCU maksimal 3 MB.');
        return;
      }
      setAttachmentProcessing(true);
      try {
        let dataUrl: string;
        let fileName = file.name;
        let finalMime = mimeType;
        if (mimeType.startsWith('image/')) {
          // Preset dokumen (2000px, kualitas 0,9) agar teks hasil
          // MCU pada foto tetap terbaca; hasil kompresi JPEG.
          dataUrl = await compressImageFileToDataUrl(file, { maxDim: 2000, quality: 0.9 });
          finalMime = dataUrl.slice(5, dataUrl.indexOf(';')) || 'image/jpeg';
          if (finalMime === 'image/jpeg') {
            fileName = fileName.replace(/\.[^.]+$/, '') + '.jpg';
          }
        } else {
          dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Gagal membaca berkas lampiran.'));
            reader.onload = () =>
              typeof reader.result === 'string'
                ? resolve(reader.result)
                : reject(new Error('Gagal membaca berkas lampiran.'));
            reader.readAsDataURL(file);
          });
        }
        const base64Chars = (dataUrl.split(',')[1] ?? '').length;
        if (base64Chars > MAX_MCU_ATTACHMENT_BASE64_CHARS) {
          setFormError(
            'Lampiran hasil MCU terlalu besar untuk disimpan ke spreadsheet/Drive (maks ±3 MB). Kecilkan berkasnya lalu coba lagi.'
          );
          return;
        }
        setAttachment({
          fileName,
          mimeType: finalMime,
          sizeBytes: dataUrlByteSize(dataUrl),
          dataUrl,
          uploadedAt: new Date().toISOString(),
        });
        setAttachmentRepickName('');
        setFormError('');
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal memproses lampiran hasil MCU.');
      } finally {
        setAttachmentProcessing(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    const exportCsv = () => {
      downloadCsv(`monitoring-mcu-${yearFilter}.csv`, [
        ['Nama Karyawan', 'Unit', 'Tanggal MCU', 'Hasil/Status', 'Keterangan', 'Lampiran'],
        ...filtered.map((rec) => [
          rec.monitoringMcuData?.namaKaryawan ?? rec.title,
          rec.monitoringMcuData?.unit ?? rec.location,
          rec.monitoringMcuData?.tanggalMcu ?? rec.date,
          rec.monitoringMcuData?.hasilStatus ?? '',
          rec.monitoringMcuData?.keterangan ?? '',
          rec.attachment?.fileName ?? '',
        ]),
      ]);
    };
    useImperativeHandle(ref, () => ({ openCreateModal, openExportReport: exportCsv }));

    const saveTotalKaryawan = async (total: number) => {
      const payload = {
        moduleId: 'pelatihan',
        subCategory: EMPLOYEE_COVERAGE_SETTING_SUBCATEGORY,
        title: 'Pengaturan Jumlah Karyawan',
        location: 'MHKN',
        date: new Date().toISOString().slice(0, 10),
        status: 'Selesai',
        pic: user.name,
        numericValue: total,
        numericUnit: 'Karyawan',
        employeeCoverageData: {
          totalKaryawan: total,
          updatedAt: new Date().toISOString(),
          updatedBy: user.name,
        },
      };
      const existing = latestEmployeeCoverageSetting(records);
      if (existing && onUpdateRecord) await onUpdateRecord(existing.id, payload);
      else await onCreateRecord(payload);
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!canEdit) return;
      if (!form.namaKaryawan.trim() || !form.unit.trim()) {
        setFormError('Nama karyawan dan unit wajib diisi.');
        return;
      }
      if (form.hasilStatus !== 'Belum MCU' && !form.tanggalMcu) {
        setFormError('Tanggal MCU wajib diisi bila karyawan sudah MCU.');
        return;
      }
      setSubmitting(true);
      setFormError('');
      const payload = {
        moduleId: 'k3_kesehatan_kerja',
        subCategory: MONITORING_MCU_SUBCATEGORY,
        title: `Monitoring MCU — ${form.namaKaryawan.trim()}`,
        reportTitle: `Monitoring MCU ${form.namaKaryawan.trim()} (${form.unit.trim()})`,
        location: form.unit.trim(),
        date: form.tanggalMcu || new Date().toISOString().slice(0, 10),
        status: form.hasilStatus === 'Belum MCU' ? 'Perlu Tindak Lanjut' : 'Selesai',
        pic: user.name,
        notes: form.keterangan.trim() || undefined,
        // null (bukan undefined) agar menghapus lampiran saat edit
        // benar-benar mengosongkan lampiran lama.
        attachment: attachment ?? null,
        monitoringMcuData: { ...form, namaKaryawan: form.namaKaryawan.trim(), unit: form.unit.trim() },
      };
      try {
        if (editing && onUpdateRecord) await onUpdateRecord(editing.id, payload);
        else await onCreateRecord(payload);
        clearFormDraftKey(DRAFT_KEY);
        setFormOpen(false);
        setEditing(null);
        setAttachment(undefined);
        setAttachmentRepickName('');
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan Monitoring MCU.');
      } finally {
        setSubmitting(false);
      }
    };

    const handleConfirmDelete = async () => {
      if (!deleteTarget || !onDeleteRecord || !canEdit) return;
      setDeleting(true);
      try {
        await onDeleteRecord(deleteTarget.id);
        setDeleteTarget(null);
      } finally {
        setDeleting(false);
      }
    };

    if (!canView) {
      return (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 text-sm">
          Monitoring MCU hanya dapat dilihat oleh HSE dan HC.
        </section>
      );
    }

    const inputClass =
      'mt-1 block w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 text-sm';

    return (
      <div className="space-y-4">
        <EmployeeCoveragePanel
          title="Diagram Monitoring MCU per Tahun (MCU setahun sekali)"
          sudahLabel="Sudah MCU"
          belumLabel="Belum MCU"
          rows={coverageRows}
          totalKaryawan={totalKaryawan}
          canEditTotal={canEdit}
          onSaveTotal={saveTotalKaryawan}
          isDark={isDark}
        />
        <section
          className={`rounded-2xl border p-4 space-y-3 ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80 shadow-xs'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Stethoscope className="w-4 h-4 text-rose-600" />
            <h3 className="text-sm font-bold mr-auto">Hasil Monitoring MCU Karyawan</h3>
            <label className="text-[11px] font-semibold">
              Filter Tahun
              <select
                aria-label="Filter tahun Monitoring MCU"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="ml-2 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 text-sm"
              >
                <option value="SEMUA">Semua Tahun</option>
                {years.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </label>
            <label className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                aria-label="Cari karyawan Monitoring MCU"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama / unit"
                className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent pl-8 pr-3 text-sm"
              />
            </label>
            <button type="button" onClick={exportCsv} className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Export Monitoring MCU
            </button>
            {canEdit && (
              <button type="button" onClick={openCreateModal} className="min-h-[40px] px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Plus className="w-4 h-4" /> Input Monitoring MCU
              </button>
            )}
          </div>
          {!canEdit && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Akun HC hanya melihat dan mengekspor Monitoring MCU; input dan edit dilakukan HSE.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[760px]">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">Nama Karyawan</th>
                  <th className="py-2 pr-3">Unit</th>
                  <th className="py-2 pr-3">Tanggal MCU</th>
                  <th className="py-2 pr-3">Hasil/Status</th>
                  <th className="py-2 pr-3">Keterangan</th>
                  <th className="py-2 pr-3">Lampiran</th>
                  {canEdit && <th className="py-2">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((rec) => (
                  <tr key={rec.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2 pr-3 font-semibold">{rec.monitoringMcuData?.namaKaryawan ?? rec.title}</td>
                    <td className="py-2 pr-3">{rec.monitoringMcuData?.unit ?? rec.location}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{formatDateId(rec.monitoringMcuData?.tanggalMcu)}</td>
                    <td className="py-2 pr-3">{rec.monitoringMcuData?.hasilStatus ?? '-'}</td>
                    <td className="py-2 pr-3">{rec.monitoringMcuData?.keterangan || '-'}</td>
                    <td className="py-2 pr-3">
                      {rec.attachment?.dataUrl ? (
                        <a
                          href={rec.attachment.dataUrl}
                          download={rec.attachment.fileName}
                          title={`Unduh lampiran ${rec.attachment.fileName}`}
                          className="inline-flex items-center gap-1.5 text-[#0054A6] dark:text-sky-300 hover:underline font-semibold"
                        >
                          {rec.attachment.mimeType?.startsWith('image/') ? (
                            <img
                              src={rec.attachment.dataUrl}
                              alt={`Lampiran hasil MCU ${rec.monitoringMcuData?.namaKaryawan ?? ''}`}
                              className="h-9 w-9 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <FileText className="w-4 h-4 shrink-0" />
                          )}
                          <span className="max-w-[150px] truncate">{rec.attachment.fileName}</span>
                        </a>
                      ) : rec.attachment?.fileName ? (
                        <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <Paperclip className="w-3.5 h-3.5 shrink-0" />
                          <span className="max-w-[150px] truncate">{rec.attachment.fileName}</span>
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    {canEdit && (
                      <td className="py-2 whitespace-nowrap">
                        <button type="button" onClick={() => openEditModal(rec)} className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer">
                          <Pencil className="w-3 h-3" /> Edit
                        </button>{' '}
                        <button type="button" onClick={() => setDeleteTarget(rec)} className="px-2 py-1 rounded-md border border-rose-300 text-rose-600 font-semibold inline-flex items-center gap-1 cursor-pointer">
                          <Trash2 className="w-3 h-3" /> Hapus
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={canEdit ? 7 : 6} className="py-6 text-center text-slate-500">Belum ada data Monitoring MCU pada filter ini.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {formOpen && canEdit && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-3" role="dialog" aria-label="Formulir Monitoring MCU">
            <form onSubmit={handleSubmit} className={`w-full max-w-lg rounded-2xl p-5 space-y-3 max-h-[92vh] overflow-y-auto ${isDark ? 'bg-slate-900' : 'bg-white'}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">{editing ? 'Edit Monitoring MCU' : 'Input Monitoring MCU'}</h3>
                <button type="button" aria-label="Tutup formulir" onClick={() => setFormOpen(false)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <p className="text-[11px] text-slate-500">Isian tersimpan otomatis sebagai draf di perangkat ini.</p>
              <label className="block text-[11px] font-semibold">Nama Karyawan
                <input required value={form.namaKaryawan} onChange={(e) => setForm({ ...form, namaKaryawan: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-[11px] font-semibold">Unit
                <input required list="monitoring-mcu-units" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={inputClass} />
                <datalist id="monitoring-mcu-units">
                  {HOSPITAL_HEALTH_UNITS.map((unit) => <option key={unit} value={unit} />)}
                </datalist>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[11px] font-semibold">Tanggal MCU
                  <input type="date" value={form.tanggalMcu} onChange={(e) => setForm({ ...form, tanggalMcu: e.target.value })} className={inputClass} />
                </label>
                <label className="block text-[11px] font-semibold">Hasil/Status
                  <select value={form.hasilStatus} onChange={(e) => setForm({ ...form, hasilStatus: e.target.value as MonitoringMcuHasil })} className={inputClass}>
                    {HASIL_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </label>
              </div>
              <label className="block text-[11px] font-semibold">Keterangan
                <textarea value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} rows={3} className={inputClass} />
              </label>
              <div className="space-y-2">
                <p className="text-[11px] font-semibold">Dokumen/Foto Hasil MCU (opsional)</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Satu lampiran per karyawan: PDF/JPG/PNG/WebP, maks 3 MB; foto
                  dikompresi otomatis. Lampiran hanya terlihat oleh HSE dan HC,
                  dan berkasnya tidak ikut draf otomatis (pilih ulang bila keluar
                  sebelum menyimpan).
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                  className="hidden"
                  aria-label="Unggah dokumen atau foto hasil MCU"
                  onChange={(e) => void handleFileSelect(e.target.files?.[0])}
                />
                {attachmentRepickName && !attachment && (
                  <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    Lampiran &quot;{attachmentRepickName}&quot; pada draf perlu dipilih ulang.
                  </p>
                )}
                {attachment && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 p-2">
                    {attachment.dataUrl && attachment.mimeType.startsWith('image/') ? (
                      <img
                        src={attachment.dataUrl}
                        alt="Lampiran hasil MCU"
                        className="h-14 w-14 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <FileText className="w-6 h-6 text-rose-600 shrink-0" />
                    )}
                    <span className="text-xs font-semibold break-all">
                      {attachment.fileName}
                      {attachment.sizeBytes ? (
                        <span className="font-normal text-slate-500"> ({formatAttachmentSize(attachment.sizeBytes)})</span>
                      ) : null}
                    </span>
                    {attachment.dataUrl && (
                      <a
                        href={attachment.dataUrl}
                        download={attachment.fileName}
                        className="text-xs font-semibold text-[#0054A6] dark:text-sky-300 hover:underline"
                      >
                        Buka/Unduh
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setAttachment(undefined)}
                      className="px-2 py-1 rounded-md border border-rose-300 text-rose-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Hapus Lampiran
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  disabled={attachmentProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[40px] px-3 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {attachmentProcessing
                    ? 'Memproses lampiran…'
                    : attachment
                      ? 'Ganti Lampiran'
                      : 'Unggah Dokumen/Foto'}
                </button>
              </div>
              {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}
              <button type="submit" disabled={submitting || attachmentProcessing} className="w-full min-h-[42px] rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60">
                {submitting ? 'Menyimpan…' : 'Simpan Monitoring MCU'}
              </button>
            </form>
          </div>
        )}
        <ConfirmDeleteModal
          open={Boolean(deleteTarget)}
          itemName={deleteTarget?.monitoringMcuData?.namaKaryawan ?? deleteTarget?.title ?? ''}
          itemDetail={deleteTarget?.code}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    );
  }
);
