import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  FileDown,
  GraduationCap,
  MapPin,
  Paperclip,
  Plus,
  Search,
  Upload,
  Users,
  X,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  FIRE_TRAINING_SUBCATEGORY,
  FIRE_TRAINING_TYPES,
  type FireTrainingType,
} from '../data/fireProtectionConfig';
import type { HseRecord, RecordStatus, ReportAttachment, SessionUser } from '../types/hse';
import { buildFireTrainingReport, type PrintableReportData } from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface FireTrainingSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface FireTrainingSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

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

export const FireTrainingSection = forwardRef<FireTrainingSectionHandle, FireTrainingSectionProps>(
  function FireTrainingSection(
    { user, theme, records, onCreateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const trainingRecords = useMemo(
      () =>
        records
          .filter(
            (r) =>
              r.moduleId === 'k3_proteksi_kebakaran' &&
              (r.subCategory === FIRE_TRAINING_SUBCATEGORY ||
                /pelatihan/i.test(r.subCategory || ''))
          )
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const [typeFilter, setTypeFilter] = useState<'ALL' | FireTrainingType>('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);

    // Form state
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [trainingType, setTrainingType] = useState<FireTrainingType>('Pelatihan APAR');
    const [title, setTitle] = useState('');
    const [location, setLocation] = useState('Area Terbuka Belakang / Halaman Parkir MHKN');
    const [instructor, setInstructor] = useState(user.name);
    const [participantCount, setParticipantCount] = useState('25');
    const [participantUnits, setParticipantUnits] = useState('Perawat Unit, Security, FMSGA & Staf Penunjang');
    const [notes, setNotes] = useState('');
    const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const handleConfirmDelete = async () => {
      if (!deleteTarget || !onDeleteRecord) return;
      setDeleting(true);
      setDeleteError(null);
      try {
        await onDeleteRecord(deleteTarget.id);
        if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
        setDeleteTarget(null);
      } catch (err) {
        setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus data.');
      } finally {
        setDeleting(false);
      }
    };

    const ym = useYearMonthFilter(trainingRecords, (rec) => rec.date);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return ym.filtered.filter((rec) => {
        const recType = rec.documentRef || '';
        if (typeFilter !== 'ALL' && recType !== typeFilter) return false;
        if (!q) return true;
        return [rec.code, rec.title, rec.location, rec.pic, recType, rec.rcaSummary ?? '', rec.notes ?? '']
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [ym.filtered, typeFilter, searchQuery]);

    const summary = useMemo(() => {
      const totalSessions = trainingRecords.length;
      const totalParticipants = trainingRecords.reduce(
        (acc, r) => acc + (typeof r.numericValue === 'number' ? r.numericValue : 0),
        0
      );
      const aparSessions = trainingRecords.filter((r) => /apar/i.test(r.documentRef || r.title)).length;
      const hydrantSessions = trainingRecords.filter((r) => /hydrant/i.test(r.documentRef || r.title)).length;
      const withEvidence = trainingRecords.filter((r) => Boolean(r.attachment)).length;
      return { totalSessions, totalParticipants, aparSessions, hydrantSessions, withEvidence };
    }, [trainingRecords]);

    const openCreateModal = () => {
      setDate(new Date().toISOString().slice(0, 10));
      setTrainingType('Pelatihan APAR');
      setTitle('');
      setLocation('Area Terbuka Belakang / Halaman Parkir MHKN');
      setInstructor(user.name);
      setParticipantCount('25');
      setParticipantUnits('Perawat Unit, Security, FMSGA & Staf Penunjang');
      setNotes('');
      setAttachment(undefined);
      setFormError('');
      setFormOpen(true);
    };

    const openExportReport = () => {
      onOpenPrintReport(buildFireTrainingReport(filteredRecords, user.name));
    };

    useImperativeHandle(ref, () => ({
      openCreateModal,
      openExportReport,
    }));

    const handleFileSelect = (file: File | null) => {
      if (!file) return;
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFormError('Ukuran file bukti pelatihan maksimal 4 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachment({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            uploadedAt: new Date().toISOString(),
            dataUrl: reader.result,
          });
          setFormError('');
        }
      };
      reader.readAsDataURL(file);
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!title.trim() || !location.trim()) {
        setFormError('Judul pelatihan dan lokasi pelaksanaan wajib diisi.');
        return;
      }
      const qty = Math.max(1, Number(participantCount) || 0);
      setSubmitting(true);
      setFormError('');
      try {
        await onCreateRecord({
          moduleId: 'k3_proteksi_kebakaran',
          subCategory: FIRE_TRAINING_SUBCATEGORY,
          title: title.trim(),
          reportTitle: `${trainingType} — ${title.trim()}`,
          location: location.trim(),
          date,
          status: 'Selesai',
          riskLevel: 'Rendah',
          pic: instructor.trim() || user.name,
          numericValue: qty,
          numericUnit: 'Orang',
          documentRef: trainingType,
          rcaSummary: participantUnits.trim() || undefined,
          notes: notes.trim() || `Pelatihan ${trainingType} diikuti ${qty} peserta.`,
          attachment,
        });
        setFormOpen(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data pelatihan.');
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

    return (
      <div className="space-y-4">
        <div
          className={`rounded-xl border px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between ${
            isDark
              ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
              : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
          }`}
        >
          <h2 className="font-display text-sm sm:text-base font-bold">
            Pelatihan Penanggulangan Kebakaran (APAR &amp; Hydrant)
          </h2>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openExportReport}
              className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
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
              className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Input Data Pelatihan</span>
            </button>
          </div>
        </div>

        {/* 3 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Total Sesi Pelatihan</span>
              <GraduationCap className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold tabular-nums">{summary.totalSessions}</span>
              <span className={`text-xs ${subtleText}`}>
                APAR ({summary.aparSessions}) · Hydrant ({summary.hydrantSessions})
              </span>
            </div>
          </div>

          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Total Peserta Terlatih</span>
              <Users className="w-4 h-4 text-[#00A651] dark:text-emerald-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                {summary.totalParticipants}
              </span>
              <span className={`text-xs ${subtleText}`}>Staf klinis, security &amp; engineering</span>
            </div>
          </div>

          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Bukti Dokumen Terunggah</span>
              <FileCheck2 className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
                {summary.withEvidence}
              </span>
              <span className={`text-xs ${subtleText}`}>Daftar hadir, foto &amp; sertifikat</span>
            </div>
          </div>
        </div>

        {/* Filter & Table */}
        <div className={`rounded-xl border ${cardSurface}`}>
          <div
            className={`flex flex-col gap-3 border-b px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between ${
              isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
            }`}
          >
            <div
              className={`flex flex-wrap items-center gap-1 rounded-lg p-1 ${
                isDark ? 'bg-slate-900' : 'bg-[#F1F6FB]'
              }`}
            >
              {(['ALL', ...FIRE_TRAINING_TYPES] as const).map((t) => {
                const active = typeFilter === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? isDark
                          ? 'bg-[#0054A6] text-white'
                          : 'bg-white text-[#0054A6] shadow-xs font-semibold'
                        : isDark
                          ? 'text-slate-400 hover:text-slate-200'
                          : 'text-slate-600 hover:text-[#003B73]'
                    }`}
                  >
                    {t === 'ALL' ? 'Semua Pelatihan' : t}
                  </button>
                );
              })}
            </div>

            <YearMonthFilter
              idPrefix="fire-training"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={filteredRecords.length}
              countNoun="pelatihan"
            />

            <div className="relative w-full lg:w-72">
              <Search className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${subtleText}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul, instruktur, unit peserta..."
                className={`w-full rounded-lg border py-1.5 pl-9 pr-3 text-xs outline-none ${inputSurface}`}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr
                  className={`border-b text-[11px] font-semibold uppercase tracking-wide ${
                    isDark
                      ? 'border-slate-800 bg-slate-900/50 text-slate-400'
                      : 'border-[#DCE7F3] bg-[#F7FAFD] text-slate-600'
                  }`}
                >
                  <th className="px-4 py-3">Kode &amp; Tanggal</th>
                  <th className="px-3 py-3">Jenis &amp; Judul Pelatihan</th>
                  <th className="px-3 py-3">Peserta &amp; Instruktur</th>
                  <th className="px-3 py-3">Bukti Pelatihan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center">
                      <p className="text-sm font-medium">Belum ada data pelatihan APAR / Hydrant</p>
                      <p className={`mt-1 text-xs ${subtleText}`}>
                        Klik &ldquo;Input Data Pelatihan&rdquo; untuk menambahkan riwayat dan bukti pelatihan.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => (
                    <tr
                      key={rec.id}
                      className={isDark ? 'hover:bg-slate-900/60' : 'hover:bg-[#F7FAFD]'}
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-mono font-semibold text-[#0054A6] dark:text-sky-300 tabular-nums">
                          {rec.code}
                        </div>
                        <div className={`mt-0.5 tabular-nums ${subtleText}`}>{formatDateId(rec.date)}</div>
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <div className="text-[11px] font-semibold text-[#00A651] dark:text-emerald-400">
                          {rec.documentRef || 'Pelatihan APAR & Hydrant'}
                        </div>
                        <div className="font-semibold mt-0.5">{rec.title}</div>
                        <div className={`mt-0.5 flex items-center gap-1 text-[11px] ${subtleText}`}>
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{rec.location}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <div className="font-mono font-semibold tabular-nums">
                          {rec.numericValue ?? 0} Orang
                        </div>
                        <div className={`mt-0.5 text-[11px] ${subtleText}`}>Instruktur: {rec.pic}</div>
                        {rec.rcaSummary && (
                          <div className={`mt-0.5 text-[11px] line-clamp-1 ${subtleText}`}>
                            Unit: {rec.rcaSummary}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        {rec.attachment ? (
                          <span className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-300 font-medium">
                            <Paperclip className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[160px]">{rec.attachment.fileName}</span>
                          </span>
                        ) : (
                          <span className={`text-[11px] ${subtleText}`}>Arsip fisik / belum diunggah</span>
                        )}
                        <div className="mt-0.5 text-[11px] font-semibold text-[#00A651] dark:text-emerald-400">
                          {rec.status}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setInspectRecord(rec);
                            setVerifyNote(rec.verificationNote ?? '');
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                            isDark
                              ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                              : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-[#EFF6FC]'
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Detail &amp; Bukti</span>
                        </button>
                        {onDeleteRecord && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(rec);
                            }}
                            className={`ml-1.5 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                              isDark
                                ? 'border-red-800 bg-slate-900 text-red-300 hover:bg-red-950/40'
                                : 'border-red-200 bg-white text-red-600 hover:bg-red-50'
                            }`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Create Training Modal */}
        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className={`flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}>
              <div className={`flex items-center justify-between border-b px-6 py-4 ${isDark ? 'border-slate-800' : 'border-[#DCE7F3]'}`}>
                <div>
                  <h3 className="text-base font-bold">Input Data &amp; Bukti Pelatihan APAR / Hydrant</h3>
                  <p className={`text-xs ${subtleText}`}>
                    Catat pelaksanaan pelatihan penanggulangan kebakaran beserta lampiran daftar hadir atau sertifikat.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Tutup modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                  {formError && (
                    <div className="rounded-lg border border-[#B8D4EE] bg-[#EFF6FC] px-4 py-2.5 text-xs font-medium text-[#003B73]">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Jenis Pelatihan</label>
                      <select
                        value={trainingType}
                        onChange={(e) => setTrainingType(e.target.value as FireTrainingType)}
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      >
                        {FIRE_TRAINING_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Tanggal Pelaksanaan</label>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        required
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">Judul / Batch Pelatihan *</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Contoh: Pelatihan & Praktik APAR Metode PASS Batch III 2026"
                      required
                      className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-semibold">Lokasi Pelatihan *</label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        required
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Jumlah Peserta (Orang)</label>
                      <input
                        type="number"
                        min={1}
                        value={participantCount}
                        onChange={(e) => setParticipantCount(e.target.value)}
                        required
                        className={`w-full rounded-lg border px-3 py-2 text-sm font-mono outline-none ${inputSurface}`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Instruktur / Narasumber</label>
                      <input
                        type="text"
                        value={instructor}
                        onChange={(e) => setInstructor(e.target.value)}
                        required
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold">Unit / Bagian Peserta</label>
                      <input
                        type="text"
                        value={participantUnits}
                        onChange={(e) => setParticipantUnits(e.target.value)}
                        placeholder="IGD, ICU, Security, Engineering..."
                        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputSurface}`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">Ringkasan Materi &amp; Evaluasi Praktik</label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Tuliskan materi teori/praktik, kelulusan peserta, atau catatan evaluasi..."
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${inputSurface}`}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">
                      Unggah Bukti Pelatihan (Daftar Hadir / Foto / Sertifikat PDF, Word, Excel, Gambar · maks. 4 MB)
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
                      className="hidden"
                    />
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                          isDark
                            ? 'border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800'
                            : 'border-[#B8D4EE] bg-[#EFF6FC] text-[#0054A6] hover:bg-[#E0EEF9]'
                        }`}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{attachment ? 'Ganti File Bukti' : 'Pilih File Bukti Pelatihan'}</span>
                      </button>
                      {attachment && (
                        <>
                          <span className="text-xs font-medium text-[#00A651] dark:text-emerald-400 truncate max-w-[240px]">
                            {attachment.fileName}
                          </span>
                          <button
                            type="button"
                            onClick={() => setAttachment(undefined)}
                            className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            Hapus
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className={`flex items-center justify-end gap-2 border-t px-6 py-4 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-[#DCE7F3] bg-[#F7FAFD]'}`}>
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#00A651] hover:bg-[#008C44] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan Data Pelatihan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Detail Modal */}
        {inspectRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className={`flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${cardSurface}`}>
              <div className={`flex items-start justify-between border-b px-6 py-4 ${isDark ? 'border-slate-800' : 'border-[#DCE7F3]'}`}>
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#00A651] font-semibold">
                    <span>{inspectRecord.documentRef || 'Pelatihan APAR & Hydrant'}</span>
                    <span>·</span>
                    <span className="font-mono text-[#0054A6] dark:text-sky-300">{inspectRecord.code}</span>
                  </div>
                  <h3 className="mt-1 text-base font-bold">{inspectRecord.title}</h3>
                  <p className={`text-xs ${subtleText}`}>
                    {formatDateId(inspectRecord.date)} · {inspectRecord.location}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className={`font-semibold uppercase text-[11px] ${subtleText}`}>Jumlah Peserta</div>
                    <div className="mt-0.5 font-mono text-base font-bold text-[#00A651] dark:text-emerald-400">
                      {inspectRecord.numericValue ?? 0} Orang
                    </div>
                  </div>
                  <div>
                    <div className={`font-semibold uppercase text-[11px] ${subtleText}`}>Instruktur / PIC</div>
                    <div className="mt-0.5 text-sm font-semibold">{inspectRecord.pic}</div>
                  </div>
                </div>

                {inspectRecord.rcaSummary && (
                  <div>
                    <div className={`font-semibold uppercase text-[11px] ${subtleText}`}>Unit Peserta</div>
                    <p className="mt-1 text-sm">{inspectRecord.rcaSummary}</p>
                  </div>
                )}

                {inspectRecord.notes && (
                  <div>
                    <div className={`font-semibold uppercase text-[11px] ${subtleText}`}>Ringkasan &amp; Evaluasi</div>
                    <p className="mt-1 text-sm leading-relaxed">{inspectRecord.notes}</p>
                  </div>
                )}

                {inspectRecord.attachment?.dataUrl ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-[#B8D4EE] dark:border-sky-800 bg-[#EFF6FC] dark:bg-sky-950/30 px-4 py-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <Paperclip className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0" />
                        <span className="font-semibold truncate">{inspectRecord.attachment.fileName}</span>
                      </div>
                      <a
                        href={inspectRecord.attachment.dataUrl}
                        download={inspectRecord.attachment.fileName}
                        className="inline-flex items-center gap-1 font-semibold text-[#0054A6] dark:text-sky-300 hover:underline shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh Bukti</span>
                      </a>
                    </div>
                    {inspectRecord.attachment.mimeType.startsWith('image/') && (
                      <img
                        src={inspectRecord.attachment.dataUrl}
                        alt={inspectRecord.attachment.fileName}
                        className="max-h-64 w-full object-contain rounded-lg border border-[#DCE7F3] dark:border-slate-800"
                      />
                    )}
                  </div>
                ) : (
                  <p className={subtleText}>Tidak ada file bukti digital terlampir pada catatan ini.</p>
                )}

                {canVerify && (
                  <div className={`space-y-2.5 border-t pt-4 ${isDark ? 'border-slate-800' : 'border-[#DCE7F3]'}`}>
                    <div className="font-semibold uppercase text-[11px]">Verifikasi Pelatihan</div>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan verifikasi..."
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${inputSurface}`}
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => handleVerify('Selesai')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verifikasi Selesai</span>
                      </button>
                    </div>
                  </div>
                )}
                {onDeleteRecord && (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(inspectRecord);
                      }}
                      className="min-h-[38px] px-3.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus Data Ini
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        {deleteError && (
          <p className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
            {deleteError}
          </p>
        )}

        <ConfirmDeleteModal
          open={Boolean(deleteTarget)}
          itemName={deleteTarget ? deleteTarget.reportTitle || deleteTarget.title : ''}
          itemDetail={deleteTarget ? deleteTarget.code : undefined}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    );
  }
);
