import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Camera,
  ClipboardCheck,
  Eye,
  FileDown,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import { YearMonthFilter } from './YearMonthFilter';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  writeFormDraft,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import { getDynamicChecklistYears } from '../utils/checklistPeriod';
import { compressImageFileToDataUrl } from '../utils/imageCompression';
import {
  HYDRANT_BERITA_ACARA_SUBCATEGORY,
  buildHydrantHasilUji,
  emptyHydrantBeritaAcara,
  formatTanggalPanjangId,
} from '../utils/hydrantBeritaAcaraForm';
import type {
  HseRecord,
  HydrantBeritaAcaraPayload,
  HydrantUnit,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import { hydrantPointLabel } from '../data/hydrantTestConfig';
import {
  buildHydrantBeritaAcaraRekapReport,
  buildHydrantBeritaAcaraReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

interface HydrantBeritaAcaraSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  hydrantUnits: HydrantUnit[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const DRAFT_KEY = 'mhkn_hse_hydrant_berita_acara_draft_v1';
const MAX_FOTO = 12;

function isBeritaAcara(rec: HseRecord): boolean {
  return (
    rec.subCategory === HYDRANT_BERITA_ACARA_SUBCATEGORY ||
    Boolean(rec.hydrantBeritaAcaraData)
  );
}

function slimDraft(data: HydrantBeritaAcaraPayload): HydrantBeritaAcaraPayload {
  // Foto dokumentasi tidak ikut draf localStorage agar tidak memenuhi
  // penyimpanan; isian teksnya tetap tersimpan otomatis.
  return { ...data, dokumentasiFoto: [] };
}

/**
 * Berita Acara Uji Fungsi Hydrant Indoor/Gedung di dalam bagian
 * Pengujian Hydrant: input mengikuti dokumen unggahan pengguna
 * (Perihal/Lampiran, hasil uji bernomor, rekomendasi HSE,
 * penandatangan, dokumentasi foto). Hasil Pengujian Hydrant lama
 * tetap tampil di daftar atas dan tidak berubah.
 */
export function HydrantBeritaAcaraSection({
  user,
  theme,
  records,
  hydrantUnits,
  onCreateRecord,
  onUpdateRecord,
  onDeleteRecord,
  onVerifyRecord,
  onOpenPrintReport,
}: HydrantBeritaAcaraSectionProps) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';
  const [searchQuery, setSearchQuery] = useState('');
  const [yearFilter, setYearFilter] = useState('SEMUA');
  const [monthFilter, setMonthFilter] = useState('SEMUA');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HseRecord | null>(null);
  const [form, setForm] = useState<HydrantBeritaAcaraPayload>(() =>
    emptyHydrantBeritaAcara()
  );
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [verifyNote, setVerifyNote] = useState('');
  const [savedDraft, setSavedDraft] =
    useState<FormDraftEnvelope<HydrantBeritaAcaraPayload> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');
  const fotoInputRef = useRef<HTMLInputElement | null>(null);

  const baRecords = useMemo(
    () =>
      records
        .filter((r) => r.moduleId === 'k3_proteksi_kebakaran' && isBeritaAcara(r))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );
  const years = useMemo(
    () => getDynamicChecklistYears(baRecords.map((r) => Number(r.date.slice(0, 4))).filter(Boolean)),
    [baRecords]
  );
  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baRecords.filter((rec) => {
      if (yearFilter !== 'SEMUA' && !rec.date.startsWith(yearFilter)) return false;
      if (monthFilter !== 'SEMUA' && rec.date.slice(5, 7) !== monthFilter) return false;
      if (!q) return true;
      const d = rec.hydrantBeritaAcaraData;
      const hay = [
        rec.code,
        rec.title,
        rec.location,
        rec.pic,
        d?.perihal ?? '',
        d?.areaLokasi ?? '',
        d?.kondisiValve ?? '',
        d?.kondisiNozzle ?? '',
        d?.tekananAirBar ?? '',
        rec.notes ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [baRecords, searchQuery, yearFilter, monthFilter]);

  const fingerprint = JSON.stringify(slimDraft(form));
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<HydrantBeritaAcaraPayload>({
    key: DRAFT_KEY,
    enabled: formOpen && !editing && !draftBannerVisible,
    fingerprint,
    initialFingerprint,
    buildDraft: () => form,
    slim: slimDraft,
    onSaved: (savedAt) => setSavedDraft({ savedAt, data: slimDraft(form) }),
  });

  const openCreateModal = () => {
    const next = emptyHydrantBeritaAcara();
    setEditing(null);
    setForm(next);
    setFormError('');
    const fp = JSON.stringify(slimDraft(next));
    setInitialFingerprint(fp);
    resetDraftTouched();
    const existing = readFormDraft<HydrantBeritaAcaraPayload>(DRAFT_KEY);
    if (existing && JSON.stringify(slimDraft(existing.data)) !== fp) {
      setSavedDraft(existing);
      setDraftBannerVisible(true);
    } else {
      setSavedDraft(null);
      setDraftBannerVisible(false);
    }
    setFormOpen(true);
  };

  const openEditModal = (rec: HseRecord) => {
    if (!rec.hydrantBeritaAcaraData) return;
    setEditing(rec);
    setForm({ ...emptyHydrantBeritaAcara(), ...rec.hydrantBeritaAcaraData });
    setFormError('');
    setDraftBannerVisible(false);
    setFormOpen(true);
  };

  const set = (key: keyof HydrantBeritaAcaraPayload, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleCloseForm = () => {
    if (!editing && fingerprint !== initialFingerprint) {
      writeFormDraft(DRAFT_KEY, form, slimDraft);
    }
    setFormOpen(false);
  };

  const handleFotoSelect = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const current = form.dokumentasiFoto ?? [];
    const room = Math.max(0, MAX_FOTO - current.length);
    if (room === 0) {
      setFormError(`Foto dokumentasi maksimal ${MAX_FOTO} foto.`);
      return;
    }
    try {
      const added: string[] = [];
      for (const file of Array.from(files).slice(0, room)) {
        added.push(
          await compressImageFileToDataUrl(file, { maxDim: 1600, quality: 0.78 })
        );
      }
      setForm((prev) => ({
        ...prev,
        dokumentasiFoto: [...(prev.dokumentasiFoto ?? []), ...added],
      }));
      setFormError('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal membaca foto dokumentasi.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.tanggalUji) return setFormError('Tanggal uji fungsi wajib diisi.');
    if (!form.hydrantUnitId) return setFormError('Pilih unit hydrant dari Data Inventaris terlebih dahulu.');
    if (!form.areaLokasi.trim()) return setFormError('Area lokasi uji wajib diisi.');
    if (buildHydrantHasilUji(form).length === 0) {
      return setFormError('Isi minimal satu hasil uji (valve, nozzle, selang, atau tekanan air).');
    }
    const adaTemuan = /bocor|rusak|perlu perbaikan/i.test(
      `${form.kondisiValve} ${form.kondisiNozzle} ${form.kondisiSelang} ${form.hasilLainnya ?? ''}`
    );
    const payload: Record<string, unknown> = {
      moduleId: 'k3_proteksi_kebakaran',
      subCategory: HYDRANT_BERITA_ACARA_SUBCATEGORY,
      flowDetail: 'HSE → Proteksi Kebakaran → Uji Coba & Pemeliharaan → Pengujian Hydrant',
      title: `Berita Acara ${form.perihal.trim()} — ${form.areaLokasi.trim()}`,
      reportTitle: `Berita Acara ${form.perihal.trim()}`,
      location: form.areaLokasi.trim(),
      date: form.tanggalUji,
      status: (adaTemuan ? 'Perlu Tindak Lanjut' : 'Sesuai') as RecordStatus,
      riskLevel: adaTemuan ? 'Sedang' : 'Rendah',
      pic: form.namaPembuatLaporan.trim() || user.name,
      numericValue: Number(form.tekananAirBar.replace(',', '.')) || undefined,
      numericUnit: form.tekananAirBar.trim() ? 'bar' : undefined,
      notes: buildHydrantHasilUji(form).join('; '),
      hydrantBeritaAcaraData: { ...form },
    };
    setSubmitting(true);
    setFormError('');
    try {
      if (editing) {
        await onUpdateRecord(editing.id, payload);
      } else {
        await onCreateRecord(payload);
        clearFormDraft(DRAFT_KEY);
        setSavedDraft(null);
        setDraftBannerVisible(false);
      }
      setFormOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan berita acara.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteRecord(deleteTarget.id);
      if (inspectRecord?.id === deleteTarget.id) setInspectRecord(null);
      setDeleteTarget(null);
    } catch {
      // Pesan kegagalan tampil lewat toast global.
    } finally {
      setDeleting(false);
    }
  };

  const cardSurface = isDark
    ? 'bg-[#0F1E34] border-slate-800 text-slate-100'
    : 'bg-white border-[#DCE7F3] text-slate-900';
  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputSurface = isDark
    ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
    : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';
  const inputCls = `w-full min-h-[40px] px-3 rounded-lg border text-xs focus:outline-none ${inputSurface}`;
  const labelCls = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';

  const textField = (
    label: string,
    key: keyof HydrantBeritaAcaraPayload,
    opts: { type?: string; placeholder?: string; required?: boolean } = {}
  ) => (
    <div>
      <label className={labelCls}>
        {label}
        {opts.required ? ' *' : ''}
      </label>
      <input
        type={opts.type ?? 'text'}
        value={String(form[key] ?? '')}
        onChange={(e) => set(key, e.target.value)}
        placeholder={opts.placeholder}
        className={inputCls}
      />
    </div>
  );

  const areaField = (
    label: string,
    key: keyof HydrantBeritaAcaraPayload,
    placeholder?: string
  ) => (
    <div className="sm:col-span-2">
      <label className={labelCls}>{label}</label>
      <textarea
        value={String(form[key] ?? '')}
        onChange={(e) => set(key, e.target.value)}
        placeholder={placeholder}
        rows={3}
        className={`${inputCls} py-2`}
      />
    </div>
  );

  const sectionTitle = (text: string) => (
    <h4 className="sm:col-span-2 mt-2 rounded-lg bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 px-3 py-2 text-xs font-bold text-[#003B73] dark:text-sky-200">
      {text}
    </h4>
  );

  return (
    <div className="space-y-4">
      <div
        className={`rounded-xl border px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between ${
          isDark
            ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
            : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
        }`}
      >
        <div>
          <h2 className="font-display text-sm sm:text-base font-bold">
            Berita Acara Uji Fungsi Hydrant Indoor/Gedung
          </h2>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-sky-200/80' : 'text-[#0054A6]/90'}`}>
            Input dan export mengikuti berita acara hydrant: hasil uji, rekomendasi HSE,
            penandatangan, dan dokumentasi foto.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              onOpenPrintReport(buildHydrantBeritaAcaraRekapReport(filteredRecords, user.name))
            }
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
            <span>Isi Berita Acara Hydrant</span>
          </button>
        </div>
      </div>

      <div className={`rounded-xl border ${cardSurface}`}>
        <div
          className={`flex flex-col gap-3 border-b px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between ${
            isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <ClipboardCheck className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            <span>{baRecords.length} Berita Acara tercatat</span>
          </div>
          <YearMonthFilter
            idPrefix="hydrant-berita-acara"
            year={yearFilter}
            month={monthFilter}
            onYearChange={setYearFilter}
            onMonthChange={setMonthFilter}
            years={years}
            totalCount={baRecords.length}
            shownCount={filteredRecords.length}
            countNoun="berita acara"
          />
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari area, hasil uji, tekanan..."
              className={`min-h-[38px] pl-9 pr-3 rounded-lg border text-xs w-full lg:w-72 focus:outline-none ${inputSurface}`}
            />
          </div>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filteredRecords.length === 0 && (
            <p className={`px-4 py-8 text-center text-xs ${subtleText}`}>
              Belum ada Berita Acara Uji Fungsi Hydrant pada filter ini. Klik
              &ldquo;Isi Berita Acara Hydrant&rdquo; untuk mulai.
            </p>
          )}
          {filteredRecords.map((rec) => {
            const d = rec.hydrantBeritaAcaraData;
            return (
              <div
                key={rec.id}
                className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {rec.title}
                    <span className="ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-sky-50 text-[#0054A6] dark:bg-sky-950/50 dark:text-sky-300">
                      {rec.status}
                    </span>
                  </p>
                  <p className={`text-[11px] mt-0.5 truncate ${subtleText}`}>
                    {formatTanggalPanjangId(rec.date)}
                    {d?.waktuUji ? ` · ${d.waktuUji.replace(':', '.')} WIB` : ''} · {rec.location}
                    {d?.tekananAirBar ? ` · Tekanan ${d.tekananAirBar} bar` : ''} · {rec.pic}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setInspectRecord(rec)}
                    className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" /> Lihat
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(rec)}
                    className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPrintReport(buildHydrantBeritaAcaraReport(rec, user.name))
                    }
                    className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" /> Export
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rec)}
                    className="min-h-[34px] px-2.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {inspectRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Berita Acara Uji Fungsi Hydrant Indoor/Gedung
                </p>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  {inspectRecord.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                aria-label="Tutup"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-5 py-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
              {inspectRecord.hydrantBeritaAcaraData ? (
                buildHydrantBeritaAcaraReport(inspectRecord, user.name).rows.map((row, i) => (
                  <div
                    key={i}
                    className={`flex gap-2 ${row[2] === '' ? 'font-bold text-[#003B73] dark:text-sky-200 pt-2' : ''}`}
                  >
                    <span className="w-6 shrink-0 font-mono">{row[0]}</span>
                    <span className="w-56 shrink-0">{row[1]}</span>
                    <span className="flex-1 whitespace-pre-line">{row[2]}</span>
                  </div>
                ))
              ) : (
                <p>{inspectRecord.notes || 'Tidak ada catatan.'}</p>
              )}
              {(inspectRecord.hydrantBeritaAcaraData?.dokumentasiFoto?.length ?? 0) > 0 && (
                <div className="grid grid-cols-2 gap-2 pt-2">
                  {inspectRecord.hydrantBeritaAcaraData?.dokumentasiFoto?.map((foto, i) => (
                    <img
                      key={i}
                      src={foto}
                      alt={`Dokumentasi uji hydrant ${i + 1}`}
                      className="w-full h-40 object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                    />
                  ))}
                </div>
              )}
              {canVerify && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Catatan verifikasi (opsional)"
                    className={inputCls}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await onVerifyRecord(inspectRecord.id, 'Selesai', verifyNote.trim());
                        setInspectRecord({ ...inspectRecord, status: 'Selesai' });
                      }}
                      className="min-h-[36px] px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold cursor-pointer"
                    >
                      Verifikasi Selesai
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onVerifyRecord(
                          inspectRecord.id,
                          'Perlu Tindak Lanjut',
                          verifyNote.trim()
                        );
                        setInspectRecord({ ...inspectRecord, status: 'Perlu Tindak Lanjut' });
                      }}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Perlu Tindak Lanjut
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Berita Acara Uji Fungsi Hydrant Indoor/Gedung"
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  Pengujian Hydrant · Berita Acara
                </p>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  {editing ? 'Edit ' : ''}Berita Acara Uji Fungsi Hydrant Indoor/Gedung
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseForm}
                aria-label="Tutup formulir"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
              {draftBannerVisible && savedDraft && !editing && (
                <DraftResumeBanner
                  title="Draf Berita Acara Hydrant Belum Selesai"
                  savedAt={savedDraft.savedAt}
                  detail={`${formatTanggalPanjangId(savedDraft.data.tanggalUji)} · ${savedDraft.data.areaLokasi || '-'}. Foto dokumentasi perlu dipilih lagi.`}
                  onResume={() => {
                    setForm({ ...emptyHydrantBeritaAcara(), ...savedDraft.data });
                    setInitialFingerprint(JSON.stringify(slimDraft(savedDraft.data)));
                    resetDraftTouched();
                    setDraftSavedAt(savedDraft.savedAt);
                    setDraftBannerVisible(false);
                  }}
                  onDiscard={() => setDraftDiscardOpen(true)}
                />
              )}
              {formError && (
                <p className="text-xs font-medium text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 rounded-lg px-3.5 py-2.5">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {sectionTitle('BERITA ACARA')}
                {textField('Perihal', 'perihal')}
                {textField('Lampiran', 'lampiran')}
                {textField('Tanggal Uji Fungsi', 'tanggalUji', { type: 'date', required: true })}
                {textField('Waktu Uji Fungsi (WIB)', 'waktuUji', { type: 'time' })}
                {textField('Bagian Pelaksana', 'bagianPelaksana')}
                <div>
                  <label className={labelCls}>Unit Hydrant (dari Data Inventaris) *</label>
                  <select
                    value={form.hydrantUnitId ?? ''}
                    onChange={(e) => {
                      const unit = hydrantUnits.find((u) => u.id === e.target.value);
                      setForm((prev) => ({
                        ...prev,
                        hydrantUnitId: unit?.id,
                        areaLokasi:
                          unit && !prev.areaLokasi.trim()
                            ? hydrantPointLabel(unit)
                            : prev.areaLokasi,
                      }));
                    }}
                    required
                    className={inputCls}
                  >
                    <option value="">Pilih unit hydrant dari inventaris...</option>
                    {hydrantUnits.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {hydrantPointLabel(unit)}
                      </option>
                    ))}
                  </select>
                </div>
                {textField('Area Lokasi Uji (keterangan tambahan)', 'areaLokasi', {
                  required: true,
                  placeholder: 'Contoh: lantai 10 Rooftop',
                })}
                {sectionTitle('HASIL UJI FUNGSI')}
                {textField('1. Kondisi Valve', 'kondisiValve', {
                  placeholder: 'Contoh: Valve dalam keadaan bocor bagian karet seal',
                })}
                {textField('2. Kondisi Nozzle', 'kondisiNozzle', {
                  placeholder: 'Contoh: Nozle dalam keadaan bocor bagian karet seal',
                })}
                {textField('3. Kondisi Selang Hydrant', 'kondisiSelang', {
                  placeholder: 'Contoh: Selang Hydrant tidak ada bocor',
                })}
                <div className="grid grid-cols-2 gap-3">
                  {textField('4. Tekanan Air (bar)', 'tekananAirBar', { placeholder: 'Contoh: 5' })}
                  {textField('Pompa yang Digunakan', 'pompaDigunakan')}
                </div>
                {areaField(
                  'Hasil Uji Tambahan (satu baris per butir)',
                  'hasilLainnya',
                  'Kosongkan bila tidak ada'
                )}
                {sectionTitle('REKOMENDASI HSE')}
                {areaField('1. Rekomendasi Standar Tekanan Pompa', 'rekomendasiStandar')}
                {textField('- Pompa Elektrik', 'tekananPompaElektrik')}
                {textField('- Pompa Jockey', 'tekananPompaJockey')}
                {textField('- Pompa Diesel', 'tekananPompaDiesel')}
                {areaField('2. Rekomendasi Tindak Lanjut', 'rekomendasiTindakLanjut')}
                {textField('Deadline Tindak Lanjut', 'deadlineTindakLanjut', { type: 'date' })}
                {areaField(
                  'Rekomendasi Tambahan (satu baris per butir)',
                  'rekomendasiLainnya',
                  'Kosongkan bila tidak ada'
                )}
                {sectionTitle('PENANDATANGAN')}
                {textField('Kota Berita Acara', 'kotaBeritaAcara')}
                {textField('Tanggal Berita Acara', 'tanggalBeritaAcara', { type: 'date' })}
                {textField('Pembuat Laporan (nama)', 'namaPembuatLaporan')}
                {textField('Pembuat Laporan (jabatan)', 'jabatanPembuatLaporan')}
                {textField('Pelaksana Kegiatan 1 (nama)', 'namaPelaksana1')}
                {textField('Pelaksana Kegiatan 1 (jabatan)', 'jabatanPelaksana1')}
                {textField('Pelaksana Kegiatan 2 (nama)', 'namaPelaksana2')}
                {textField('Pelaksana Kegiatan 2 (jabatan)', 'jabatanPelaksana2')}
                {textField('Mengetahui 1 (nama)', 'namaMengetahui1')}
                {textField('Mengetahui 1 (jabatan)', 'jabatanMengetahui1')}
                {textField('Mengetahui 2 (nama)', 'namaMengetahui2')}
                {textField('Mengetahui 2 (jabatan)', 'jabatanMengetahui2')}
                {sectionTitle('DOKUMENTASI')}
                {textField('Tanggal Dokumentasi', 'dokumentasiTanggal', { type: 'date' })}
                <div>
                  <span className={labelCls}>
                    Foto Dokumentasi ({form.dokumentasiFoto?.length ?? 0}/{MAX_FOTO})
                  </span>
                  <button
                    type="button"
                    onClick={() => fotoInputRef.current?.click()}
                    className="min-h-[40px] px-3.5 rounded-lg border border-[#B8D4EE] dark:border-sky-800 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Tambah Foto</span>
                  </button>
                  <input
                    ref={fotoInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleFotoSelect(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </div>
                {(form.dokumentasiFoto?.length ?? 0) > 0 && (
                  <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {form.dokumentasiFoto?.map((foto, i) => (
                      <div key={i} className="relative">
                        <img
                          src={foto}
                          alt={`Dokumentasi uji hydrant ${i + 1}`}
                          className="w-full h-32 object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                        />
                        <button
                          type="button"
                          aria-label={`Hapus foto ${i + 1}`}
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              dokumentasiFoto: (prev.dokumentasiFoto ?? []).filter(
                                (_, idx) => idx !== i
                              ),
                            }))
                          }
                          className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-slate-950/70 text-white cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {!editing && <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {submitting
                    ? 'Menyimpan...'
                    : editing
                      ? 'Simpan Perubahan'
                      : 'Simpan Berita Acara'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget?.title ?? ''}
        itemDetail={
          deleteTarget
            ? `${deleteTarget.code} · ${formatTanggalPanjangId(deleteTarget.date)} · ${deleteTarget.location}. Berita acara ini akan terhapus permanen.`
            : undefined
        }
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
      <ConfirmDeleteModal
        open={draftDiscardOpen}
        itemName="Draf Berita Acara Hydrant"
        itemDetail="Isian draf yang tersimpan otomatis di perangkat ini akan dihapus."
        onCancel={() => setDraftDiscardOpen(false)}
        onConfirm={() => {
          clearFormDraft(DRAFT_KEY);
          setSavedDraft(null);
          setDraftBannerVisible(false);
          setDraftDiscardOpen(false);
        }}
      />
    </div>
  );
}
