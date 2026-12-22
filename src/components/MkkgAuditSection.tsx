import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  FileDown,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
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
import { matchesFireChecklistCategory } from '../data/fireProtectionConfig';
import {
  MKKG_DOCUMENTS,
  mkkgDefaultGrids,
  mkkgDefaultValues,
  mkkgFieldCounts,
  mkkgFilledCounts,
} from '../data/mkkgAuditDocuments';
import type {
  HseRecord,
  MkkgAuditPayload,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  buildMkkgAuditReport,
  buildSingleFireChecklistReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export interface MkkgAuditSectionHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface MkkgAuditSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

export const MKKG_AUDIT_SUBCATEGORY = 'Audit MKKG Dokumen 1-11';

const DRAFT_KEY = 'mhkn_hse_mkkg_audit_draft_v1';
const TOTAL_STEPS = MKKG_DOCUMENTS.length + 1; // 11 dokumen + penandatangan

function emptyPayload(): MkkgAuditPayload {
  const today = new Date().toISOString().slice(0, 10);
  return {
    tanggalAudit: today,
    kotaTanggal: 'Jakarta,',
    namaFireSafetyManager: 'Dedi Handoko',
    values: mkkgDefaultValues(),
    grids: mkkgDefaultGrids(),
  };
}

function isMkkgAudit(rec: HseRecord): boolean {
  return rec.subCategory === MKKG_AUDIT_SUBCATEGORY || Boolean(rec.mkkgAuditData);
}

/**
 * Bagian MKKG: input Audit Manajemen Keselamatan Kebakaran Gedung
 * dokumen 1–11 berurutan mengikuti 11 dokumen acuan pengguna,
 * draf otomatis tersimpan, export satu dokumen gabungan 1–11.
 * Record checklist MKKG lama tetap tampil agar data lama tidak hilang.
 */
export const MkkgAuditSection = forwardRef<MkkgAuditSectionHandle, MkkgAuditSectionProps>(
  function MkkgAuditSection(
    { user, theme, records, onCreateRecord, onUpdateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';
    const [searchQuery, setSearchQuery] = useState('');
    const [yearFilter, setYearFilter] = useState('SEMUA');
    const [monthFilter, setMonthFilter] = useState('SEMUA');
    const [formOpen, setFormOpen] = useState(false);
    const [step, setStep] = useState(0);
    const [editing, setEditing] = useState<HseRecord | null>(null);
    const [form, setForm] = useState<MkkgAuditPayload>(() => emptyPayload());
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [verifyNote, setVerifyNote] = useState('');
    const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<MkkgAuditPayload> | null>(null);
    const [draftBannerVisible, setDraftBannerVisible] = useState(false);
    const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
    const [initialFingerprint, setInitialFingerprint] = useState('');

    const mkkgRecords = useMemo(
      () =>
        records
          .filter(
            (r) =>
              r.moduleId === 'k3_proteksi_kebakaran' &&
              (isMkkgAudit(r) || matchesFireChecklistCategory(r, 'mkkg_audit'))
          )
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );
    const auditRecords = useMemo(() => mkkgRecords.filter(isMkkgAudit), [mkkgRecords]);
    const years = useMemo(
      () => getDynamicChecklistYears(mkkgRecords.map((r) => Number(r.date.slice(0, 4))).filter(Boolean)),
      [mkkgRecords]
    );
    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return mkkgRecords.filter((rec) => {
        if (yearFilter !== 'SEMUA' && !rec.date.startsWith(yearFilter)) return false;
        if (monthFilter !== 'SEMUA' && rec.date.slice(5, 7) !== monthFilter) return false;
        if (!q) return true;
        return [rec.code, rec.title, rec.location, rec.pic, rec.notes ?? '']
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [mkkgRecords, searchQuery, yearFilter, monthFilter]);

    const fieldCounts = useMemo(() => mkkgFieldCounts(), []);
    const filledCounts = useMemo(() => mkkgFilledCounts(form.values), [form.values]);
    const totalFilled = filledCounts.reduce((a, b) => a + b, 0);
    const totalFields = fieldCounts.reduce((a, b) => a + b, 0);

    const fingerprint = JSON.stringify(form);
    const {
      savedAt: draftSavedAt,
      warning: draftWarning,
      resetTouched: resetDraftTouched,
      setSavedAt: setDraftSavedAt,
    } = useFormDraftAutosave<MkkgAuditPayload>({
      key: DRAFT_KEY,
      enabled: formOpen && !editing && !draftBannerVisible,
      fingerprint,
      initialFingerprint,
      buildDraft: () => form,
      onSaved: (savedAt) => setSavedDraft({ savedAt, data: form }),
    });

    const openCreateModal = () => {
      const next = emptyPayload();
      setEditing(null);
      setForm(next);
      setStep(0);
      setFormError('');
      const fp = JSON.stringify(next);
      setInitialFingerprint(fp);
      resetDraftTouched();
      const existing = readFormDraft<MkkgAuditPayload>(DRAFT_KEY);
      if (existing && JSON.stringify(existing.data) !== fp) {
        setSavedDraft(existing);
        setDraftBannerVisible(true);
      } else {
        setSavedDraft(null);
        setDraftBannerVisible(false);
      }
      setFormOpen(true);
    };

    const openEditModal = (rec: HseRecord) => {
      if (!rec.mkkgAuditData) return;
      const base = emptyPayload();
      setEditing(rec);
      setForm({
        ...base,
        ...rec.mkkgAuditData,
        values: { ...base.values, ...rec.mkkgAuditData.values },
        grids: { ...base.grids, ...rec.mkkgAuditData.grids },
      });
      setStep(0);
      setFormError('');
      setDraftBannerVisible(false);
      setFormOpen(true);
    };

    const openExportReport = () => {
      const latest = filteredRecords.find(isMkkgAudit) ?? auditRecords[0];
      if (latest) {
        onOpenPrintReport(buildMkkgAuditReport(latest, user.name));
      } else {
        openCreateModal();
      }
    };

    useImperativeHandle(ref, () => ({ openCreateModal, openExportReport }));

    const setValue = (id: string, value: string) =>
      setForm((prev) => ({ ...prev, values: { ...prev.values, [id]: value } }));

    const setGridCell = (id: string, rowIdx: number, colIdx: number, value: string) =>
      setForm((prev) => {
        const rows = (prev.grids[id] ?? []).map((r) => [...r]);
        if (!rows[rowIdx]) return prev;
        rows[rowIdx][colIdx] = value;
        return { ...prev, grids: { ...prev.grids, [id]: rows } };
      });

    const handleCloseForm = () => {
      if (!editing && fingerprint !== initialFingerprint) {
        writeFormDraft(DRAFT_KEY, form);
      }
      setFormOpen(false);
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!form.tanggalAudit) return setFormError('Tanggal audit wajib diisi.');
      const payload: Record<string, unknown> = {
        moduleId: 'k3_proteksi_kebakaran',
        subCategory: MKKG_AUDIT_SUBCATEGORY,
        flowDetail: 'K3 → Proteksi Kebakaran → MKKG',
        title: `Audit Manajemen Keselamatan Kebakaran Gedung (MKKG) ${form.tanggalAudit}`,
        reportTitle: 'Audit Manajemen Keselamatan Kebakaran Gedung (MKKG) Dokumen 1-11',
        location: 'Seluruh Gedung Mayapada Hospital Kuningan (MHKN)',
        date: form.tanggalAudit,
        status: 'Sesuai' as RecordStatus,
        riskLevel: 'Rendah',
        pic: form.namaFireSafetyManager.trim() || user.name,
        documentRef: 'MKKG Dokumen 1-11',
        notes: `Audit MKKG dokumen 1–11 terisi ${totalFilled} dari ${totalFields} isian. Penandatangan: ${form.namaFireSafetyManager} (Fire Safety Manager).`,
        mkkgAuditData: { ...form },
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
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan audit MKKG.');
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
    const inputCls = `w-full min-h-[38px] px-3 rounded-lg border text-xs focus:outline-none ${inputSurface}`;
    const labelCls = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';

    const currentDoc = step < MKKG_DOCUMENTS.length ? MKKG_DOCUMENTS[step] : null;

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
              Audit Manajemen Keselamatan Kebakaran Gedung (MKKG)
            </h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-sky-200/80' : 'text-[#0054A6]/90'}`}>
              Input dokumen 1–11 berurutan, export satu dokumen gabungan. Data MKKG lama tetap tampil di daftar ini.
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
              <span>Export Gabungan 1–11</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Isi Audit MKKG 1–11</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Total Audit MKKG 1–11</span>
              <ClipboardCheck className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold tabular-nums">{auditRecords.length}</span>
              <span className={`text-xs ${subtleText}`}>Dokumen gabungan</span>
            </div>
          </div>
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Dokumen Acuan</span>
              <ShieldCheck className="w-4 h-4 text-[#00A651] dark:text-emerald-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">11</div>
          </div>
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Total Isian per Audit</span>
              <ClipboardCheck className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">{totalFields}</div>
          </div>
        </div>

        <div className={`rounded-xl border ${cardSurface}`}>
          <div
            className={`flex flex-col gap-3 border-b px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between ${
              isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
            }`}
          >
            <YearMonthFilter
              idPrefix="mkkg-audit"
              year={yearFilter}
              month={monthFilter}
              onYearChange={setYearFilter}
              onMonthChange={setMonthFilter}
              years={years}
              totalCount={mkkgRecords.length}
              shownCount={filteredRecords.length}
              countNoun="data"
            />
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari audit MKKG..."
                className={`min-h-[38px] pl-9 pr-3 rounded-lg border text-xs w-full lg:w-72 focus:outline-none ${inputSurface}`}
              />
            </div>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRecords.length === 0 && (
              <p className={`px-4 py-8 text-center text-xs ${subtleText}`}>
                Belum ada data MKKG pada filter ini.
              </p>
            )}
            {filteredRecords.map((rec) => {
              const audit = isMkkgAudit(rec);
              return (
                <div key={rec.id} className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">
                      {rec.title}
                      <span
                        className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          audit
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'bg-sky-50 text-[#0054A6] dark:bg-sky-950/50 dark:text-sky-300'
                        }`}
                      >
                        {audit ? 'Dokumen 1–11' : 'Audit MKKG (lama)'}
                      </span>
                    </p>
                    <p className={`text-[11px] mt-0.5 truncate ${subtleText}`}>
                      {rec.date} · {rec.location} · {rec.pic} · {rec.status}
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
                    {audit && (
                      <button
                        type="button"
                        onClick={() => openEditModal(rec)}
                        className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPrintReport(
                          audit
                            ? buildMkkgAuditReport(rec, user.name)
                            : buildSingleFireChecklistReport(
                                'Audit Manajemen Keselamatan Kebakaran Gedung (MKKG)',
                                rec,
                                user.name
                              )
                        )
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
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    {isMkkgAudit(inspectRecord)
                      ? 'Audit MKKG Dokumen 1–11'
                      : 'Audit MKKG (data lama)'}
                  </p>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    {inspectRecord.title}
                  </h3>
                </div>
                <button type="button" onClick={() => setInspectRecord(null)} aria-label="Tutup" className="p-2 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-5 py-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                {inspectRecord.mkkgAuditData ? (
                  <>
                    <p>{inspectRecord.notes}</p>
                    {MKKG_DOCUMENTS.map((doc, i) => (
                      <div key={doc.no} className="flex gap-2">
                        <span className="w-6 shrink-0 font-mono">{doc.no}</span>
                        <span className="flex-1">{doc.title}</span>
                        <span className="font-mono">
                          {mkkgFilledCounts(inspectRecord.mkkgAuditData.values)[i]}/{fieldCounts[i]} terisi
                        </span>
                      </div>
                    ))}
                  </>
                ) : (
                  <p>{inspectRecord.notes || 'Tidak ada catatan.'}</p>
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
                          await onVerifyRecord(inspectRecord.id, 'Perlu Tindak Lanjut', verifyNote.trim());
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
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Input Audit MKKG Dokumen 1 sampai 11">
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    Langkah {step + 1} dari {TOTAL_STEPS} · Terisi {totalFilled}/{totalFields} isian
                  </p>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    {editing ? 'Edit ' : ''}Audit Manajemen Keselamatan Kebakaran Gedung (MKKG)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {currentDoc ? currentDoc.title : 'Penandatangan & Simpan'}
                  </p>
                </div>
                <button type="button" onClick={handleCloseForm} aria-label="Tutup formulir" className="p-2 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-5 pt-3 flex flex-wrap gap-1.5">
                {MKKG_DOCUMENTS.map((doc, i) => (
                  <button
                    key={doc.no}
                    type="button"
                    onClick={() => setStep(i)}
                    title={doc.title}
                    className={`min-h-[30px] px-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      step === i
                        ? 'bg-[#0054A6] text-white border-[#0054A6]'
                        : isDark
                          ? 'bg-slate-900 border-slate-700 text-slate-300'
                          : 'bg-white border-[#CBDCEB] text-slate-700'
                    }`}
                  >
                    {doc.no}. {filledCounts[i]}/{fieldCounts[i]}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setStep(MKKG_DOCUMENTS.length)}
                  className={`min-h-[30px] px-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    step === MKKG_DOCUMENTS.length
                      ? 'bg-[#0054A6] text-white border-[#0054A6]'
                      : isDark
                        ? 'bg-slate-900 border-slate-700 text-slate-300'
                        : 'bg-white border-[#CBDCEB] text-slate-700'
                  }`}
                >
                  Penandatangan
                </button>
              </div>
              <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
                {draftBannerVisible && savedDraft && !editing && (
                  <DraftResumeBanner
                    title="Draf Audit MKKG Belum Selesai"
                    savedAt={savedDraft.savedAt}
                    detail={`Tanggal audit ${savedDraft.data.tanggalAudit || '-'}. Isian tersimpan otomatis di perangkat ini.`}
                    onResume={() => {
                      const base = emptyPayload();
                      const data = {
                        ...base,
                        ...savedDraft.data,
                        values: { ...base.values, ...savedDraft.data.values },
                        grids: { ...base.grids, ...savedDraft.data.grids },
                      };
                      setForm(data);
                      setInitialFingerprint(JSON.stringify(data));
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
                {currentDoc ? (
                  <div className="space-y-3">
                    {currentDoc.blocks.map((block, bi) => {
                      if (block.kind === 'heading') {
                        return (
                          <h4 key={bi} className="mt-2 rounded-lg bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 px-3 py-2 text-xs font-bold text-[#003B73] dark:text-sky-200">
                            {block.text}
                          </h4>
                        );
                      }
                      if (block.kind === 'para') {
                        return (
                          <p key={bi} className="text-xs text-slate-600 dark:text-slate-300">
                            {block.text}
                          </p>
                        );
                      }
                      if (block.kind === 'field') {
                        return (
                          <div key={block.id} className={block.indent ? 'pl-5' : undefined}>
                            <label className={labelCls}>{block.label}</label>
                            <input
                              type="text"
                              value={form.values[block.id] ?? ''}
                              onChange={(e) => setValue(block.id, e.target.value)}
                              className={inputCls}
                            />
                          </div>
                        );
                      }
                      const rows = form.grids[block.id] ?? block.defaultRows;
                      const colCount = Math.max(...rows.map((r) => r.length), 1);
                      return (
                        <div key={block.id} className="overflow-x-auto">
                          <table className="w-full border-collapse text-xs">
                            <tbody>
                              {rows.map((row, ri) => (
                                <tr key={ri}>
                                  {Array.from({ length: colCount }).map((_, ci) => (
                                    <td key={ci} className="border border-slate-200 dark:border-slate-700 p-1 align-top">
                                      <input
                                        type="text"
                                        value={row[ci] ?? ''}
                                        onChange={(e) => setGridCell(block.id, ri, ci, e.target.value)}
                                        className={`min-h-[32px] px-2 rounded border text-xs w-full focus:outline-none ${inputSurface}`}
                                      />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Tanggal Audit *</label>
                      <input
                        type="date"
                        value={form.tanggalAudit}
                        onChange={(e) => setForm((p) => ({ ...p, tanggalAudit: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Kota, Tanggal Penandatanganan</label>
                      <input
                        type="text"
                        value={form.kotaTanggal}
                        onChange={(e) => setForm((p) => ({ ...p, kotaTanggal: e.target.value }))}
                        placeholder="Jakarta, 15 Agustus 2025"
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Nama Fire Safety Manager (penandatangan dokumen 1–11)</label>
                      <input
                        type="text"
                        value={form.namaFireSafetyManager}
                        onChange={(e) => setForm((p) => ({ ...p, namaFireSafetyManager: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                    <p className="sm:col-span-2 text-xs text-slate-500 dark:text-slate-400">
                      Sesudah disimpan, dokumen 1–11 dapat di-export sebagai satu dokumen gabungan
                      dari daftar MKKG. Tanda tangan digital pengekspor, pilihan penandatangan export,
                      dan antrean verifikator berjalan seperti sebelumnya.
                    </p>
                  </div>
                )}
                {!editing && <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />}
                <div className="flex flex-wrap justify-between gap-2 pt-2">
                  <button
                    type="button"
                    disabled={step === 0}
                    onClick={() => setStep((s) => Math.max(0, s - 1))}
                    className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" /> Sebelumnya
                  </button>
                  <div className="flex gap-2">
                    <button type="button" onClick={handleCloseForm} className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                      Batal
                    </button>
                    {step < TOTAL_STEPS - 1 ? (
                      <button
                        type="button"
                        onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}
                        className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        Berikutnya <ChevronRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button type="submit" disabled={submitting} className="min-h-[40px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                        <ClipboardCheck className="w-4 h-4" />
                        {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Audit MKKG 1–11'}
                      </button>
                    )}
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmDeleteModal
          open={Boolean(deleteTarget)}
          itemName={deleteTarget?.title ?? ''}
          itemDetail={deleteTarget ? `${deleteTarget.code} · ${deleteTarget.date} · ${deleteTarget.location}` : undefined}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
        <ConfirmDeleteModal
          open={draftDiscardOpen}
          itemName="Draf Audit MKKG"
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
);
