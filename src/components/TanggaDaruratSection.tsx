import {
  forwardRef,
  useEffect,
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
  AlertTriangle,
  ClipboardCheck,
  DoorOpen,
  Eye,
  FileDown,
  Pencil,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  ChecklistDocumentationGallery,
  ChecklistDocumentationPhotos,
} from './ChecklistDocumentationPhotos';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import { TanggaDaruratBarcodeLabelModal } from './TanggaDaruratBarcodeLabelModal';
import { YearMonthFilter } from './YearMonthFilter';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  writeFormDraft,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import { getDynamicChecklistYears } from '../utils/checklistPeriod';
import {
  TANGGA_DARURAT_FORM_CODE,
  TANGGA_DARURAT_SUBCATEGORY,
  TANGGA_DARURAT_UNITS,
  computeTanggaDaruratCompliance,
  createEmptyTanggaDaruratPayload,
  getTanggaDaruratUnit,
  isTanggaDaruratRecord,
  tanggaDaruratPayloadFromRecord,
  type TanggaDaruratUnit,
  type TanggaDaruratUnitId,
} from '../data/tanggaDaruratConfig';
import type {
  HseRecord,
  RecordStatus,
  SessionUser,
  TanggaDaruratPayload,
} from '../types/hse';
import {
  buildTanggaDaruratRekapReport,
  buildTanggaDaruratReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export interface TanggaDaruratSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface TanggaDaruratSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  /** Unit dari pindaian barcode/QR: form pemantauannya langsung dibuka. */
  initialUnitId?: string | null;
  onClearInitialUnit?: () => void;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const DRAFT_KEY = 'mhkn_hse_tangga_darurat_draft_v1';

/**
 * Bagian Tangga Darurat: inventaris dua unit gedung MHKN (Timur dan
 * Barat) masing-masing berlabel barcode/QR, dan pemantauan mengikuti
 * Formulir Pemantauan Tangga Darurat MHKN/K3/031/2025-00 (Lokasi,
 * Tanggal Inspeksi, 13 butir Penilaian Ya/Tidak + Keterangan,
 * Pelaksana Inspeksi). Record checklist lama tetap tampil di daftar
 * yang sama agar data lama tidak hilang.
 */
export const TanggaDaruratSection = forwardRef<
  TanggaDaruratSectionHandle,
  TanggaDaruratSectionProps
>(function TanggaDaruratSection(
  {
    user,
    theme,
    records,
    initialUnitId,
    onClearInitialUnit,
    onCreateRecord,
    onUpdateRecord,
    onDeleteRecord,
    onVerifyRecord,
    onOpenPrintReport,
  },
  ref
) {
  const isDark = theme === 'dark';
  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';
  const [searchQuery, setSearchQuery] = useState('');
  const [yearFilter, setYearFilter] = useState('SEMUA');
  const [monthFilter, setMonthFilter] = useState('SEMUA');
  const [unitFilter, setUnitFilter] = useState<'ALL' | TanggaDaruratUnitId>('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HseRecord | null>(null);
  const [form, setForm] = useState<TanggaDaruratPayload>(() =>
    createEmptyTanggaDaruratPayload('timur', user.name)
  );
  const [formError, setFormError] = useState('');
  const [pengisi, setPengisi] = useState<PengisiSigner>(() => initialPengisiSigner(user));
  const [submitting, setSubmitting] = useState(false);
  const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [verifyNote, setVerifyNote] = useState('');
  const [labelUnit, setLabelUnit] = useState<TanggaDaruratUnit | null>(null);
  const [savedDraft, setSavedDraft] =
    useState<FormDraftEnvelope<TanggaDaruratPayload> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');
  const handledInitialUnitRef = useRef<string | null>(null);

  const tanggaRecords = useMemo(
    () =>
      records
        .filter(isTanggaDaruratRecord)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [records]
  );
  const years = useMemo(
    () =>
      getDynamicChecklistYears(
        tanggaRecords.map((r) => Number(r.date.slice(0, 4))).filter(Boolean)
      ),
    [tanggaRecords]
  );
  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tanggaRecords.filter((rec) => {
      if (yearFilter !== 'SEMUA' && !rec.date.startsWith(yearFilter)) return false;
      if (monthFilter !== 'SEMUA' && rec.date.slice(5, 7) !== monthFilter) return false;
      const d = tanggaDaruratPayloadFromRecord(rec);
      if (unitFilter !== 'ALL' && d.unitId !== unitFilter) return false;
      if (!q) return true;
      const hay = [
        rec.code,
        rec.title,
        rec.location,
        rec.pic,
        rec.documentRef ?? '',
        getTanggaDaruratUnit(d.unitId).nama,
        getTanggaDaruratUnit(d.unitId).barcodeValue,
        d.pelaksanaInspeksi,
        ...d.items.map((i) => `${i.label} ${i.keterangan}`),
        rec.notes ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [tanggaRecords, searchQuery, yearFilter, monthFilter, unitFilter]);

  const latestByUnit = useMemo(() => {
    const map = new Map<string, HseRecord>();
    for (const rec of tanggaRecords) {
      const unitId = tanggaDaruratPayloadFromRecord(rec).unitId;
      if (!map.has(unitId)) map.set(unitId, rec);
    }
    return map;
  }, [tanggaRecords]);

  const fingerprint = JSON.stringify(form);
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<TanggaDaruratPayload>({
    key: DRAFT_KEY,
    enabled: formOpen && !editing && !draftBannerVisible,
    fingerprint,
    initialFingerprint,
    buildDraft: () => form,
    slim: (data) => ({ ...data, documentationPhotos: [] }),
    onSaved: (savedAt, photosDropped) =>
      setSavedDraft({ savedAt, photosDropped, data: form }),
  });

  const openCreateModal = (unitId: TanggaDaruratUnitId = 'timur') => {
    const next = createEmptyTanggaDaruratPayload(unitId, user.name);
    setEditing(null);
    setForm(next);
    setFormError('');
    const fp = JSON.stringify(next);
    setInitialFingerprint(fp);
    resetDraftTouched();
    const existing = readFormDraft<TanggaDaruratPayload>(DRAFT_KEY);
    if (existing && JSON.stringify(existing.data) !== fp) {
      setSavedDraft(existing);
      setDraftBannerVisible(true);
    } else {
      setSavedDraft(null);
      setDraftBannerVisible(false);
    }
    setFormOpen(true);
  };

  // Pindaian barcode/QR label unit membuka form pemantauan unit itu.
  useEffect(() => {
    if (!initialUnitId || handledInitialUnitRef.current === initialUnitId) return;
    handledInitialUnitRef.current = initialUnitId;
    const unit = TANGGA_DARURAT_UNITS.find((u) => u.id === initialUnitId);
    if (unit) openCreateModal(unit.id);
    onClearInitialUnit?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUnitId]);

  const openEditModal = (rec: HseRecord) => {
    setEditing(rec);
    setPengisi(initialPengisiSigner(user, rec.pengisi));
    setForm(tanggaDaruratPayloadFromRecord(rec));
    setFormError('');
    setDraftBannerVisible(false);
    setFormOpen(true);
  };

  const openExportReport = () => {
    onOpenPrintReport(buildTanggaDaruratRekapReport(filteredRecords, user.name));
  };

  useImperativeHandle(ref, () => ({
    openCreateModal: () => openCreateModal('timur'),
    openExportReport,
  }));

  const handleCloseForm = () => {
    if (!editing && fingerprint !== initialFingerprint) {
      writeFormDraft(DRAFT_KEY, form);
    }
    setFormOpen(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const pengisiError = validatePengisiSigner(pengisi, user);
    if (pengisiError) return setFormError(pengisiError);
    if (!form.tanggalInspeksi) return setFormError('Tanggal Inspeksi wajib diisi.');
    if (!form.pelaksanaInspeksi.trim())
      return setFormError('Pelaksana Inspeksi wajib diisi.');
    const belum = form.items.filter((i) => !i.penilaian).length;
    if (belum > 0)
      return setFormError(
        `Penilaian Ya/Tidak belum diisi pada ${belum} butir. Lengkapi ke-13 butir formulir.`
      );
    const unit = getTanggaDaruratUnit(form.unitId);
    const compliance = computeTanggaDaruratCompliance(form);
    const temuan = form.items.filter((i) => i.penilaian === 'Tidak');
    const payload: Record<string, unknown> = {
      moduleId: 'k3_proteksi_kebakaran',
      subCategory: TANGGA_DARURAT_SUBCATEGORY,
      flowDetail: 'HSE → Proteksi Kebakaran → Tangga Darurat',
      title: `Pemantauan ${unit.nama}`,
      reportTitle: `Formulir Pemantauan ${unit.nama} (${TANGGA_DARURAT_FORM_CODE})`,
      location: unit.lokasi,
      date: form.tanggalInspeksi,
      status: (temuan.length > 0 ? 'Perlu Tindak Lanjut' : 'Sesuai') as RecordStatus,
      riskLevel: temuan.length > 0 ? 'Sedang' : 'Rendah',
      pic: form.pelaksanaInspeksi.trim(),
      documentRef: unit.barcodeValue,
      numericValue: compliance.percent,
      numericTarget: 100,
      numericUnit: '%',
      checklist: form.items.map((i) => ({
        id: i.id,
        label: i.label,
        checked: i.penilaian === 'Ya',
        note: i.keterangan,
      })),
      notes:
        temuan.length > 0
          ? `Penilaian Tidak: ${temuan
              .map((i) => (i.keterangan.trim() ? `${i.label} (${i.keterangan.trim()})` : i.label))
              .join('; ')}`
          : `Seluruh 13 butir formulir ${TANGGA_DARURAT_FORM_CODE} dinilai Ya.`,
      pengisi: normalizePengisiSigner(pengisi, user),
      tanggaDaruratData: { ...form, lokasi: unit.lokasi },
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
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan pemantauan.');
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
  const smallBtn =
    'min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer';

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
            Tangga Darurat — Pemantauan HSE
          </h2>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-sky-200/80' : 'text-[#0054A6]/90'}`}>
            Formulir {TANGGA_DARURAT_FORM_CODE} · Inventaris gedung MHKN: Timur &amp; Barat ·
            Pindai barcode/QR label unit untuk membuka pemantauannya.
          </p>
        </div>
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
            onClick={() => openCreateModal('timur')}
            className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Isi Pemantauan Tangga Darurat</span>
          </button>
        </div>
      </div>

      {/* Inventaris: dua unit tangga darurat gedung MHKN */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {TANGGA_DARURAT_UNITS.map((unit) => {
          const latest = latestByUnit.get(unit.id);
          const latestPayload = latest ? tanggaDaruratPayloadFromRecord(latest) : null;
          const compliance = latestPayload
            ? computeTanggaDaruratCompliance(latestPayload)
            : null;
          return (
            <div key={unit.id} className={`rounded-xl border p-4 ${cardSurface}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold inline-flex items-center gap-1.5">
                    <DoorOpen className="w-4 h-4 text-[#00A651]" />
                    {unit.nama}
                  </p>
                  <p className={`text-[11px] mt-0.5 ${subtleText}`}>
                    {unit.lokasi} · <span className="font-mono">{unit.barcodeValue}</span>
                  </p>
                </div>
                {compliance && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      compliance.tidak > 0
                        ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    }`}
                  >
                    {compliance.ya}/{compliance.total} Ya · {compliance.percent}%
                  </span>
                )}
              </div>
              <p className={`text-[11px] mt-2 ${subtleText}`}>
                {latest
                  ? `Pemantauan terakhir ${latest.date} · ${latest.pic} · ${latest.status}`
                  : 'Belum ada pemantauan tercatat untuk unit ini.'}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-3">
                <button
                  type="button"
                  onClick={() => setLabelUnit(unit)}
                  className={smallBtn}
                >
                  <QrCode className="w-3.5 h-3.5" /> Label Barcode/QR
                </button>
                <button
                  type="button"
                  onClick={() => openCreateModal(unit.id)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" /> Isi Pemantauan
                </button>
                {latest && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPrintReport(buildTanggaDaruratReport(latest, user.name))
                    }
                    className={smallBtn}
                  >
                    <FileDown className="w-3.5 h-3.5" /> Export Terakhir
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className={`rounded-xl border ${cardSurface}`}>
        <div
          className={`flex flex-col gap-3 border-b px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between ${
            isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <YearMonthFilter
              idPrefix="tangga-darurat"
              year={yearFilter}
              month={monthFilter}
              onYearChange={setYearFilter}
              onMonthChange={setMonthFilter}
              years={years}
              totalCount={tanggaRecords.length}
              shownCount={filteredRecords.length}
              countNoun="data"
            />
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'ALL' as const, label: 'Semua Unit' },
                  { id: 'timur' as const, label: 'Timur' },
                  { id: 'barat' as const, label: 'Barat' },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setUnitFilter(opt.id)}
                  className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    unitFilter === opt.id
                      ? 'bg-[#0054A6] text-white border-[#0054A6]'
                      : isDark
                        ? 'bg-slate-900 border-slate-700 text-slate-300'
                        : 'bg-white border-[#CBDCEB] text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari unit, lokasi, pelaksana, temuan..."
              className={`min-h-[38px] pl-9 pr-3 rounded-lg border text-xs w-full lg:w-72 focus:outline-none ${inputSurface}`}
            />
          </div>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filteredRecords.length === 0 && (
            <p className={`px-4 py-8 text-center text-xs ${subtleText}`}>
              Belum ada data pemantauan Tangga Darurat pada filter ini.
            </p>
          )}
          {filteredRecords.map((rec) => {
            const d = tanggaDaruratPayloadFromRecord(rec);
            const unit = getTanggaDaruratUnit(d.unitId);
            const c = computeTanggaDaruratCompliance(d);
            const legacy = !rec.tanggaDaruratData;
            return (
              <div
                key={rec.id}
                className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    Pemantauan {unit.nama}
                    <span
                      className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        c.tidak > 0
                          ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      }`}
                    >
                      {c.ya}/{c.total} Ya · {c.percent}%
                    </span>
                    {legacy && (
                      <span className="ml-1.5 rounded bg-sky-50 text-[#0054A6] dark:bg-sky-950/50 dark:text-sky-300 px-1.5 py-0.5 text-[10px] font-semibold">
                        Checklist (lama)
                      </span>
                    )}
                  </p>
                  <p className={`text-[11px] mt-0.5 truncate ${subtleText}`}>
                    {d.tanggalInspeksi || rec.date} · {d.lokasi || rec.location} ·{' '}
                    {d.pelaksanaInspeksi || rec.pic} · {rec.status}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => setInspectRecord(rec)} className={smallBtn}>
                    <Eye className="w-3.5 h-3.5" /> Lihat
                  </button>
                  <button type="button" onClick={() => openEditModal(rec)} className={smallBtn}>
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPrintReport(buildTanggaDaruratReport(rec, user.name))
                    }
                    className={smallBtn}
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
                  Formulir Pemantauan Tangga Darurat · {TANGGA_DARURAT_FORM_CODE}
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
              {(() => {
                const d = tanggaDaruratPayloadFromRecord(inspectRecord);
                return (
                  <>
                    <p>
                      <strong>Lokasi:</strong> {d.lokasi} ·{' '}
                      <strong>Tanggal Inspeksi:</strong> {d.tanggalInspeksi} ·{' '}
                      <strong>Pelaksana Inspeksi:</strong> {d.pelaksanaInspeksi}
                    </p>
                    {d.items.map((item, idx) => (
                      <div key={item.id} className="flex gap-2">
                        <span className="w-6 shrink-0 font-mono">{idx + 1}</span>
                        <span className="flex-1">{item.label}</span>
                        <span
                          className={`w-14 shrink-0 text-center font-bold ${
                            item.penilaian === 'Tidak'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-[#00A651]'
                          }`}
                        >
                          {item.penilaian || '—'}
                        </span>
                        <span className="w-40 shrink-0">{item.keterangan}</span>
                      </div>
                    ))}
                  </>
                );
              })()}
              <ChecklistDocumentationGallery
                photos={tanggaDaruratPayloadFromRecord(inspectRecord).documentationPhotos}
              />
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
                      className="min-h-[36px] px-3 rounded-lg bg-[#00A651] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" /> Verifikasi Selesai
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onVerifyRecord(
                          inspectRecord.id,
                          'Perlu Tindak Lanjut',
                          verifyNote.trim()
                        );
                        setInspectRecord({
                          ...inspectRecord,
                          status: 'Perlu Tindak Lanjut',
                        });
                      }}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" /> Perlu Tindak Lanjut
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
          aria-label="Formulir Pemantauan Tangga Darurat"
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                  {TANGGA_DARURAT_FORM_CODE} · Tangga Darurat
                </p>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  {editing ? 'Edit ' : ''}Formulir Pemantauan Tangga Darurat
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
                  title="Draf Pemantauan Tangga Darurat Belum Selesai"
                  savedAt={savedDraft.savedAt}
                  photosDropped={savedDraft.photosDropped}
                  detail={`${getTanggaDaruratUnit(savedDraft.data.unitId).nama} · ${savedDraft.data.tanggalInspeksi || '-'}.`}
                  onResume={() => {
                    setForm(savedDraft.data);
                    setInitialFingerprint(JSON.stringify(savedDraft.data));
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
                <div>
                  <span className={labelCls}>Unit Tangga Darurat (Inventaris) *</span>
                  <div className="flex gap-2">
                    {TANGGA_DARURAT_UNITS.map((unit) => {
                      const active = form.unitId === unit.id;
                      return (
                        <button
                          key={unit.id}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              unitId: unit.id,
                              lokasi: unit.lokasi,
                            }))
                          }
                          className={`min-h-[40px] flex-1 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                            active
                              ? 'bg-[#00A651] text-white border-[#00A651]'
                              : isDark
                                ? 'bg-slate-900 border-slate-700 text-slate-300'
                                : 'bg-white border-[#CBDCEB] text-slate-700'
                          }`}
                        >
                          {unit.nama}
                          <span className="block font-mono text-[10px] font-normal">
                            {unit.barcodeValue}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Tanggal Inspeksi *</label>
                  <input
                    type="date"
                    value={form.tanggalInspeksi}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, tanggalInspeksi: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Pelaksana Inspeksi *</label>
                  <input
                    type="text"
                    value={form.pelaksanaInspeksi}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, pelaksanaInspeksi: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="grid grid-cols-[2rem_1fr_7.5rem] sm:grid-cols-[2rem_1fr_8rem_12rem] gap-2 px-3 py-2 bg-[#EFF6FC] dark:bg-sky-950/50 text-[11px] font-bold text-[#003B73] dark:text-sky-200">
                  <span>No</span>
                  <span>Uraian Inspeksi/ Objek Penilaian</span>
                  <span className="text-center">Penilaian</span>
                  <span className="hidden sm:block">Keterangan</span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {form.items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-[2rem_1fr_7.5rem] sm:grid-cols-[2rem_1fr_8rem_12rem] gap-2 px-3 py-2 items-center"
                    >
                      <span className="font-mono text-xs">{idx + 1}</span>
                      <span className="text-xs text-slate-700 dark:text-slate-300">
                        {item.label}
                        <input
                          type="text"
                          value={item.keterangan}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              items: prev.items.map((i) =>
                                i.id === item.id
                                  ? { ...i, keterangan: e.target.value }
                                  : i
                              ),
                            }))
                          }
                          placeholder="Keterangan"
                          className={`${inputCls} mt-1.5 sm:hidden`}
                        />
                      </span>
                      <span className="flex gap-1">
                        {(['Ya', 'Tidak'] as const).map((opt) => {
                          const active = item.penilaian === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  items: prev.items.map((i) =>
                                    i.id === item.id ? { ...i, penilaian: opt } : i
                                  ),
                                }))
                              }
                              className={`min-h-[34px] flex-1 px-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                                active
                                  ? opt === 'Ya'
                                    ? 'bg-[#00A651] text-white border-[#00A651]'
                                    : 'bg-red-600 text-white border-red-600'
                                  : isDark
                                    ? 'bg-slate-900 border-slate-700 text-slate-300'
                                    : 'bg-white border-[#CBDCEB] text-slate-700'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </span>
                      <input
                        type="text"
                        value={item.keterangan}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            items: prev.items.map((i) =>
                              i.id === item.id
                                ? { ...i, keterangan: e.target.value }
                                : i
                            ),
                          }))
                        }
                        placeholder="Keterangan"
                        className={`${inputCls} hidden sm:block`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <ChecklistDocumentationPhotos
                photos={form.documentationPhotos ?? []}
                onChange={(documentationPhotos) =>
                  setForm((prev) => ({ ...prev, documentationPhotos }))
                }
              />
              <PengisiSignerField user={user} value={pengisi} onChange={setPengisi} />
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
                  className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <DoorOpen className="w-4 h-4" />
                  {submitting
                    ? 'Menyimpan...'
                    : editing
                      ? 'Simpan Perubahan'
                      : 'Simpan Pemantauan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <TanggaDaruratBarcodeLabelModal
        unit={labelUnit}
        onClose={() => setLabelUnit(null)}
        onOpenInspectionCard={(unit) => {
          setLabelUnit(null);
          openCreateModal(unit.id);
        }}
      />
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget?.title ?? ''}
        itemDetail={
          deleteTarget
            ? `${deleteTarget.code} · ${deleteTarget.date} · ${deleteTarget.location}`
            : undefined
        }
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
      <ConfirmDeleteModal
        open={draftDiscardOpen}
        itemName="Draf Pemantauan Tangga Darurat"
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
});
