import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  Activity,
  CalendarCheck,
  Eye,
  FileDown,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  AlertTriangle,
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
import {
  PCRA_DAILY_CHECKLIST_SUBCATEGORY,
  PCRA_MONITORING_PARAMETERS,
  PCRA_MONITORING_SUBCATEGORY,
  PCRA_PARAMETERS,
  computePcraDailyChecklistSummary,
  createDefaultPcraDailyChecklistItems,
  isPcraDailyChecklistRecord,
  isPcraMonitoringRecord,
} from '../data/constructionRenovationConfig';
import type {
  HseRecord,
  PcraDailyChecklistItem,
  PcraDailyChecklistMark,
  PcraMonitoringConclusion,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  buildPcraDailyChecklistArchiveReport,
  buildPcraMonitoringArchiveReport,
  buildSinglePcraDailyChecklistReport,
  buildSinglePcraMonitoringReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export interface PcraDailyMonitoringHandle {
  openCreateModal: () => void;
  openExportReport: () => void;
}

interface SectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

function useSectionChrome(theme: ThemeMode) {
  const isDark = theme === 'dark';
  return {
    isDark,
    cardSurface: isDark
      ? 'bg-[#0F1E34] border-slate-800 text-slate-100'
      : 'bg-white border-[#DCE7F3] text-slate-900',
    subtleText: isDark ? 'text-slate-400' : 'text-slate-500',
    inputCls: `w-full min-h-[40px] px-3 rounded-lg border text-xs focus:outline-none ${
      isDark
        ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
        : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]'
    }`,
    labelCls: 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1',
  };
}

function filterByPeriodSearch(
  records: HseRecord[],
  yearFilter: string,
  monthFilter: string,
  query: string,
  extra: (rec: HseRecord) => string
): HseRecord[] {
  const q = query.trim().toLowerCase();
  return records.filter((rec) => {
    if (yearFilter !== 'SEMUA' && !rec.date.startsWith(yearFilter)) return false;
    if (monthFilter !== 'SEMUA' && rec.date.slice(5, 7) !== monthFilter) return false;
    if (!q) return true;
    return [rec.code, rec.title, rec.location, rec.pic, rec.documentRef ?? '', extra(rec)]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
}

/* ------------------------------------------------------------------ */
/* Checklist Harian PCRA                                               */
/* ------------------------------------------------------------------ */

interface DailyForm {
  date: string;
  projectName: string;
  location: string;
  contractorName: string;
  linkedPcraCode: string;
  pic: string;
  findings: string;
  items: PcraDailyChecklistItem[];
}

const DAILY_DRAFT_KEY = 'mhkn_hse_pcra_checklist_harian_draft_v1';

function emptyDailyForm(userName: string): DailyForm {
  return {
    date: todayIso(),
    projectName: '',
    location: '',
    contractorName: '',
    linkedPcraCode: '',
    pic: userName,
    findings: '',
    items: createDefaultPcraDailyChecklistItems(),
  };
}

export const PcraDailyChecklistSection = forwardRef<PcraDailyMonitoringHandle, SectionProps>(
  function PcraDailyChecklistSection(
    { user, theme, records, onCreateRecord, onUpdateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const { isDark, cardSurface, subtleText, inputCls, labelCls } = useSectionChrome(theme);
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';
    const [searchQuery, setSearchQuery] = useState('');
    const [yearFilter, setYearFilter] = useState('SEMUA');
    const [monthFilter, setMonthFilter] = useState('SEMUA');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<HseRecord | null>(null);
    const [form, setForm] = useState<DailyForm>(() => emptyDailyForm(user.name));
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [verifyNote, setVerifyNote] = useState('');
    const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<DailyForm> | null>(null);
    const [draftBannerVisible, setDraftBannerVisible] = useState(false);
    const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
    const [initialFingerprint, setInitialFingerprint] = useState('');

    const sectionRecords = useMemo(
      () =>
        records
          .filter(isPcraDailyChecklistRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );
    const years = useMemo(
      () => getDynamicChecklistYears(sectionRecords.map((r) => Number(r.date.slice(0, 4))).filter(Boolean)),
      [sectionRecords]
    );
    const filteredRecords = useMemo(
      () =>
        filterByPeriodSearch(sectionRecords, yearFilter, monthFilter, searchQuery, (rec) =>
          [rec.pcraData?.projectName ?? '', rec.pcraData?.dailyFindings ?? ''].join(' ')
        ),
      [sectionRecords, yearFilter, monthFilter, searchQuery]
    );
    const needFollowUpCount = sectionRecords.filter((r) => r.status === 'Perlu Tindak Lanjut').length;
    const formSummary = computePcraDailyChecklistSummary(form.items);

    const fingerprint = JSON.stringify(form);
    const {
      savedAt: draftSavedAt,
      warning: draftWarning,
      resetTouched: resetDraftTouched,
    } = useFormDraftAutosave<DailyForm>({
      key: DAILY_DRAFT_KEY,
      enabled: formOpen && !editing && !draftBannerVisible,
      fingerprint,
      initialFingerprint,
      buildDraft: () => form,
      onSaved: (savedAt) => setSavedDraft({ savedAt, data: form }),
    });

    const openCreateModal = () => {
      const next = emptyDailyForm(user.name);
      setEditing(null);
      setForm(next);
      setFormError('');
      const fp = JSON.stringify(next);
      setInitialFingerprint(fp);
      resetDraftTouched();
      const existing = readFormDraft<DailyForm>(DAILY_DRAFT_KEY);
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
      setEditing(rec);
      setForm({
        date: rec.date,
        projectName: rec.pcraData?.projectName ?? rec.title,
        location: rec.location,
        contractorName: rec.pcraData?.contractorName ?? '',
        linkedPcraCode: rec.pcraData?.linkedPcraCode ?? rec.documentRef ?? '',
        pic: rec.pic,
        findings: rec.pcraData?.dailyFindings ?? '',
        items:
          rec.pcraData?.dailyChecklistItems && rec.pcraData.dailyChecklistItems.length > 0
            ? rec.pcraData.dailyChecklistItems
            : createDefaultPcraDailyChecklistItems(),
      });
      setFormError('');
      setDraftBannerVisible(false);
      setFormOpen(true);
    };

    const openExportReport = () =>
      onOpenPrintReport(buildPcraDailyChecklistArchiveReport(filteredRecords, user.name));

    useImperativeHandle(ref, () => ({ openCreateModal, openExportReport }));

    const setField = (key: keyof DailyForm, value: string) =>
      setForm((prev) => ({ ...prev, [key]: value }));

    const setItemMark = (id: string, mark: PcraDailyChecklistMark) =>
      setForm((prev) => ({
        ...prev,
        items: prev.items.map((it) => (it.id === id ? { ...it, mark } : it)),
      }));

    const setItemNote = (id: string, note: string) =>
      setForm((prev) => ({
        ...prev,
        items: prev.items.map((it) => (it.id === id ? { ...it, note } : it)),
      }));

    const handleCloseForm = () => {
      if (!editing && fingerprint !== initialFingerprint) writeFormDraft(DAILY_DRAFT_KEY, form);
      setFormOpen(false);
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!form.projectName.trim()) return setFormError('Nama proyek / pekerjaan wajib diisi.');
      if (!form.location.trim()) return setFormError('Lokasi wajib diisi.');
      if (!form.date) return setFormError('Tanggal pemeriksaan wajib diisi.');
      if (formSummary.belumDiisi > 0)
        return setFormError(`Masih ada ${formSummary.belumDiisi} butir belum dijawab (Sesuai/Tidak Sesuai/N/A).`);
      const hasTs = formSummary.tidakSesuai > 0;
      const payload: Record<string, unknown> = {
        moduleId: 'k3_konstruksi_renovasi',
        subCategory: PCRA_DAILY_CHECKLIST_SUBCATEGORY,
        flowDetail: 'HSE → Konstruksi dan Renovasi → Checklist Harian PCRA',
        title: `Checklist Harian PCRA — ${form.projectName.trim()} (${form.date})`,
        reportTitle: `Checklist Harian PCRA ${form.projectName.trim()} ${form.date}`,
        location: form.location.trim(),
        date: form.date,
        status: (hasTs ? 'Perlu Tindak Lanjut' : 'Sesuai') as RecordStatus,
        riskLevel: hasTs ? 'Sedang' : 'Rendah',
        pic: form.pic.trim() || user.name,
        documentRef: form.linkedPcraCode.trim() || undefined,
        numericValue: formSummary.compliancePct,
        numericUnit: '%',
        notes: form.findings.trim() || undefined,
        pcraData: {
          kind: 'pcra_daily_checklist',
          projectName: form.projectName.trim(),
          contractorName: form.contractorName.trim() || undefined,
          linkedPcraCode: form.linkedPcraCode.trim() || undefined,
          dailyChecklistItems: form.items,
          dailyFindings: form.findings.trim() || undefined,
        },
      };
      setSubmitting(true);
      setFormError('');
      try {
        if (editing) {
          await onUpdateRecord(editing.id, payload);
        } else {
          await onCreateRecord(payload);
          clearFormDraft(DAILY_DRAFT_KEY);
          setSavedDraft(null);
          setDraftBannerVisible(false);
        }
        setFormOpen(false);
        setEditing(null);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan checklist harian PCRA.');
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

    const markButton = (item: PcraDailyChecklistItem, mark: PcraDailyChecklistMark, label: string) => {
      const active = item.mark === mark;
      const activeCls =
        mark === 'S'
          ? 'bg-[#00A651] text-white border-[#00A651]'
          : mark === 'TS'
            ? 'bg-red-600 text-white border-red-600'
            : 'bg-slate-500 text-white border-slate-500';
      return (
        <button
          key={mark}
          type="button"
          onClick={() => setItemMark(item.id, active ? '' : mark)}
          className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
            active
              ? activeCls
              : isDark
                ? 'bg-slate-900 border-slate-700 text-slate-300'
                : 'bg-white border-[#CBDCEB] text-slate-700'
          }`}
        >
          {label}
        </button>
      );
    };

    return (
      <div className="space-y-4">
        <div
          className={`rounded-xl border px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between ${
            isDark ? 'bg-[#0F2440] border-sky-800/70 text-slate-100' : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
          }`}
        >
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold">Checklist Harian PCRA</h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-sky-200/80' : 'text-[#0054A6]/90'}`}>
              Pemeriksaan harian area konstruksi/renovasi per 8 parameter PCRA (Sesuai / Tidak Sesuai / N/A).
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
              onClick={openCreateModal}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Isi Checklist Harian</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Total Checklist Harian</span>
              <CalendarCheck className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">{sectionRecords.length}</div>
          </div>
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Sesuai</span>
              <ShieldCheck className="w-4 h-4 text-[#00A651] dark:text-emerald-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
              {sectionRecords.filter((r) => r.status === 'Sesuai').length}
            </div>
          </div>
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Perlu Tindak Lanjut</span>
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
              {needFollowUpCount}
            </div>
          </div>
        </div>

        <div className={`rounded-xl border ${cardSurface}`}>
          <div
            className={`flex flex-col gap-3 border-b px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between ${
              isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
            }`}
          >
            <YearMonthFilter
              idPrefix="pcra-checklist-harian"
              year={yearFilter}
              month={monthFilter}
              onYearChange={setYearFilter}
              onMonthChange={setMonthFilter}
              years={years}
              totalCount={sectionRecords.length}
              shownCount={filteredRecords.length}
              countNoun="data"
            />
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari proyek, lokasi, petugas..."
                className={`min-h-[38px] pl-9 pr-3 rounded-lg border text-xs w-full lg:w-72 focus:outline-none ${inputCls}`}
              />
            </div>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRecords.length === 0 && (
              <p className={`px-4 py-8 text-center text-xs ${subtleText}`}>
                Belum ada checklist harian PCRA pada filter ini.
              </p>
            )}
            {filteredRecords.map((rec) => {
              const summary = computePcraDailyChecklistSummary(rec.pcraData?.dailyChecklistItems ?? []);
              return (
                <div
                  key={rec.id}
                  className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">
                      {rec.pcraData?.projectName || rec.title}
                      <span
                        className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          rec.status === 'Perlu Tindak Lanjut'
                            ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        }`}
                      >
                        {rec.status} · {summary.compliancePct}%
                      </span>
                    </p>
                    <p className={`text-[11px] mt-0.5 truncate ${subtleText}`}>
                      {rec.date} · {rec.location} · {rec.pic} · {summary.sesuai} S / {summary.tidakSesuai} TS /{' '}
                      {summary.na} N/A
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
                        onOpenPrintReport(buildSinglePcraDailyChecklistReport(rec, user.name))
                      }
                      className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" /> Export
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rec)}
                      className="min-h-[34px] px-2.5 rounded-lg border border-red-200 dark:border-red-900 text-xs font-semibold text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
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
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
            <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border p-5 ${cardSurface}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold">{inspectRecord.title}</h3>
                  <p className={`text-[11px] mt-0.5 ${subtleText}`}>
                    {inspectRecord.code} · {inspectRecord.date} · {inspectRecord.location} · {inspectRecord.pic} ·{' '}
                    {inspectRecord.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-4 space-y-2">
                {(inspectRecord.pcraData?.dailyChecklistItems ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 dark:border-slate-800 px-3 py-2"
                  >
                    <p className="text-xs">
                      <span className="font-semibold">
                        {PCRA_PARAMETERS.find((p) => p.key === item.parameter)?.shortLabel || item.parameter}:
                      </span>{' '}
                      {item.label}
                      {item.note ? <span className={`block text-[11px] ${subtleText}`}>{item.note}</span> : null}
                    </p>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        item.mark === 'S'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : item.mark === 'TS'
                            ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {item.mark === 'S' ? 'Sesuai' : item.mark === 'TS' ? 'Tidak Sesuai' : item.mark === 'NA' ? 'N/A' : '-'}
                    </span>
                  </div>
                ))}
                {inspectRecord.pcraData?.dailyFindings && (
                  <p className="text-xs">
                    <span className="font-semibold">Temuan:</span> {inspectRecord.pcraData.dailyFindings}
                  </p>
                )}
              </div>
              {canVerify && (
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Catatan verifikasi (opsional)"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await onVerifyRecord(
                        inspectRecord.id,
                        'Sesuai',
                        verifyNote.trim() || `Verifikasi checklist harian PCRA oleh ${user.name}`
                      );
                      setInspectRecord(null);
                      setVerifyNote('');
                    }}
                    className="min-h-[40px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Verifikasi Sesuai
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
            <form
              onSubmit={handleSubmit}
              className={`w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border p-5 ${cardSurface}`}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-bold">
                  {editing ? 'Edit ' : ''}Checklist Harian PCRA
                </h3>
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {draftBannerVisible && savedDraft && !editing && (
                <div className="mt-3">
                  <DraftResumeBanner
                    title="Draf Checklist Harian PCRA Belum Selesai"
                    savedAt={savedDraft.savedAt}
                    detail={savedDraft.data.projectName || undefined}
                    onResume={() => {
                      setForm(savedDraft.data);
                      setInitialFingerprint(JSON.stringify(savedDraft.data));
                      resetDraftTouched();
                      setDraftBannerVisible(false);
                    }}
                    onDiscard={() => setDraftDiscardOpen(true)}
                  />
                </div>
              )}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Tanggal Pemeriksaan *</label>
                  <input type="date" value={form.date} onChange={(e) => setField('date', e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Petugas Pemeriksa</label>
                  <input type="text" value={form.pic} onChange={(e) => setField('pic', e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Nama Proyek / Pekerjaan *</label>
                  <input
                    type="text"
                    value={form.projectName}
                    onChange={(e) => setField('projectName', e.target.value)}
                    placeholder="Mis. Renovasi Ruang Rawat Inap Lantai 5"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Lokasi *</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setField('location', e.target.value)}
                    placeholder="Gedung / lantai / ruangan"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Kontraktor / Pelaksana</label>
                  <input type="text" value={form.contractorName} onChange={(e) => setField('contractorName', e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Ref Kode PCRA</label>
                  <input
                    type="text"
                    value={form.linkedPcraCode}
                    onChange={(e) => setField('linkedPcraCode', e.target.value)}
                    placeholder="Kode asesmen PCRA terkait"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="mt-4 space-y-4">
                {PCRA_PARAMETERS.map((param) => (
                  <div key={param.key}>
                    <h4 className="rounded-lg bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 px-3 py-2 text-xs font-bold text-[#003B73] dark:text-sky-200">
                      {param.label}
                    </h4>
                    <div className="mt-2 space-y-2">
                      {form.items
                        .filter((it) => it.parameter === param.key)
                        .map((item) => (
                          <div
                            key={item.id}
                            className="rounded-lg border border-slate-100 dark:border-slate-800 px-3 py-2.5"
                          >
                            <p className="text-xs">{item.label}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {markButton(item, 'S', 'Sesuai')}
                              {markButton(item, 'TS', 'Tidak Sesuai')}
                              {markButton(item, 'NA', 'N/A')}
                              <input
                                type="text"
                                value={item.note ?? ''}
                                onChange={(e) => setItemNote(item.id, e.target.value)}
                                placeholder="Catatan (opsional)"
                                className={`${inputCls} flex-1 min-w-[160px]`}
                              />
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4">
                <label className={labelCls}>Temuan Hari Ini</label>
                <textarea
                  value={form.findings}
                  onChange={(e) => setField('findings', e.target.value)}
                  rows={3}
                  placeholder="Temuan dan tindak lanjut yang diperlukan"
                  className={`${inputCls} py-2`}
                />
              </div>

              <p className={`mt-3 text-[11px] ${subtleText}`}>
                Hasil sementara: {formSummary.sesuai} Sesuai / {formSummary.tidakSesuai} Tidak Sesuai /{' '}
                {formSummary.na} N/A / {formSummary.belumDiisi} belum diisi · Kepatuhan {formSummary.compliancePct}%
              </p>
              {formError && <p className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">{formError}</p>}
              {!editing && <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />}
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Checklist Harian'}
                </button>
              </div>
            </form>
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
          itemName="Draf Checklist Harian PCRA"
          itemDetail="Draf yang belum selesai akan dihapus dari perangkat ini."
          onCancel={() => setDraftDiscardOpen(false)}
          onConfirm={() => {
            clearFormDraft(DAILY_DRAFT_KEY);
            setSavedDraft(null);
            setDraftBannerVisible(false);
            setDraftDiscardOpen(false);
          }}
        />
      </div>
    );
  }
);

/* ------------------------------------------------------------------ */
/* Monitoring PCRA                                                     */
/* ------------------------------------------------------------------ */

interface MonitoringForm {
  date: string;
  projectName: string;
  location: string;
  linkedPcraCode: string;
  pic: string;
  parameter: string;
  result: string;
  unit: string;
  threshold: string;
  conclusion: PcraMonitoringConclusion;
  followUp: string;
}

const MONITORING_DRAFT_KEY = 'mhkn_hse_pcra_monitoring_draft_v1';
const MONITORING_CONCLUSIONS: PcraMonitoringConclusion[] = [
  'Sesuai',
  'Melebihi Ambang',
  'Perlu Tindak Lanjut',
];

function emptyMonitoringForm(userName: string): MonitoringForm {
  return {
    date: todayIso(),
    projectName: '',
    location: '',
    linkedPcraCode: '',
    pic: userName,
    parameter: PCRA_MONITORING_PARAMETERS[0].label,
    result: '',
    unit: PCRA_MONITORING_PARAMETERS[0].unit,
    threshold: '',
    conclusion: 'Sesuai',
    followUp: '',
  };
}

export const PcraMonitoringSection = forwardRef<PcraDailyMonitoringHandle, SectionProps>(
  function PcraMonitoringSection(
    { user, theme, records, onCreateRecord, onUpdateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const { isDark, cardSurface, subtleText, inputCls, labelCls } = useSectionChrome(theme);
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';
    const [searchQuery, setSearchQuery] = useState('');
    const [yearFilter, setYearFilter] = useState('SEMUA');
    const [monthFilter, setMonthFilter] = useState('SEMUA');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<HseRecord | null>(null);
    const [form, setForm] = useState<MonitoringForm>(() => emptyMonitoringForm(user.name));
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [verifyNote, setVerifyNote] = useState('');
    const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<MonitoringForm> | null>(null);
    const [draftBannerVisible, setDraftBannerVisible] = useState(false);
    const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
    const [initialFingerprint, setInitialFingerprint] = useState('');

    const sectionRecords = useMemo(
      () =>
        records
          .filter(isPcraMonitoringRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );
    const years = useMemo(
      () => getDynamicChecklistYears(sectionRecords.map((r) => Number(r.date.slice(0, 4))).filter(Boolean)),
      [sectionRecords]
    );
    const filteredRecords = useMemo(
      () =>
        filterByPeriodSearch(sectionRecords, yearFilter, monthFilter, searchQuery, (rec) =>
          [rec.pcraData?.projectName ?? '', rec.pcraData?.monitoringParameter ?? ''].join(' ')
        ),
      [sectionRecords, yearFilter, monthFilter, searchQuery]
    );
    const overThresholdCount = sectionRecords.filter(
      (r) => r.pcraData?.monitoringConclusion === 'Melebihi Ambang'
    ).length;

    const fingerprint = JSON.stringify(form);
    const {
      savedAt: draftSavedAt,
      warning: draftWarning,
      resetTouched: resetDraftTouched,
    } = useFormDraftAutosave<MonitoringForm>({
      key: MONITORING_DRAFT_KEY,
      enabled: formOpen && !editing && !draftBannerVisible,
      fingerprint,
      initialFingerprint,
      buildDraft: () => form,
      onSaved: (savedAt) => setSavedDraft({ savedAt, data: form }),
    });

    const openCreateModal = () => {
      const next = emptyMonitoringForm(user.name);
      setEditing(null);
      setForm(next);
      setFormError('');
      const fp = JSON.stringify(next);
      setInitialFingerprint(fp);
      resetDraftTouched();
      const existing = readFormDraft<MonitoringForm>(MONITORING_DRAFT_KEY);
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
      setEditing(rec);
      setForm({
        date: rec.date,
        projectName: rec.pcraData?.projectName ?? rec.title,
        location: rec.location,
        linkedPcraCode: rec.pcraData?.linkedPcraCode ?? rec.documentRef ?? '',
        pic: rec.pic,
        parameter: rec.pcraData?.monitoringParameter ?? PCRA_MONITORING_PARAMETERS[0].label,
        result: rec.pcraData?.monitoringResult ?? '',
        unit: rec.pcraData?.monitoringUnit ?? '',
        threshold: rec.pcraData?.monitoringThreshold ?? '',
        conclusion: rec.pcraData?.monitoringConclusion ?? 'Sesuai',
        followUp: rec.pcraData?.monitoringFollowUp ?? '',
      });
      setFormError('');
      setDraftBannerVisible(false);
      setFormOpen(true);
    };

    const openExportReport = () =>
      onOpenPrintReport(buildPcraMonitoringArchiveReport(filteredRecords, user.name));

    useImperativeHandle(ref, () => ({ openCreateModal, openExportReport }));

    const setField = (key: keyof MonitoringForm, value: string) =>
      setForm((prev) => ({ ...prev, [key]: value }));

    const handleCloseForm = () => {
      if (!editing && fingerprint !== initialFingerprint) writeFormDraft(MONITORING_DRAFT_KEY, form);
      setFormOpen(false);
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!form.projectName.trim()) return setFormError('Nama proyek / pekerjaan wajib diisi.');
      if (!form.location.trim()) return setFormError('Lokasi wajib diisi.');
      if (!form.date) return setFormError('Tanggal monitoring wajib diisi.');
      if (!form.result.trim()) return setFormError('Hasil pengukuran / amatan wajib diisi.');
      const needsAction = form.conclusion !== 'Sesuai';
      const payload: Record<string, unknown> = {
        moduleId: 'k3_konstruksi_renovasi',
        subCategory: PCRA_MONITORING_SUBCATEGORY,
        flowDetail: 'HSE → Konstruksi dan Renovasi → Monitoring PCRA',
        title: `Monitoring PCRA ${form.parameter} — ${form.projectName.trim()} (${form.date})`,
        reportTitle: `Monitoring PCRA ${form.parameter} ${form.projectName.trim()} ${form.date}`,
        location: form.location.trim(),
        date: form.date,
        status: (needsAction ? 'Perlu Tindak Lanjut' : 'Sesuai') as RecordStatus,
        riskLevel: form.conclusion === 'Melebihi Ambang' ? 'Tinggi' : needsAction ? 'Sedang' : 'Rendah',
        pic: form.pic.trim() || user.name,
        documentRef: form.linkedPcraCode.trim() || undefined,
        notes: form.followUp.trim() || undefined,
        pcraData: {
          kind: 'pcra_monitoring',
          projectName: form.projectName.trim(),
          linkedPcraCode: form.linkedPcraCode.trim() || undefined,
          monitoringParameter: form.parameter,
          monitoringResult: form.result.trim(),
          monitoringUnit: form.unit.trim() || undefined,
          monitoringThreshold: form.threshold.trim() || undefined,
          monitoringConclusion: form.conclusion,
          monitoringFollowUp: form.followUp.trim() || undefined,
        },
      };
      setSubmitting(true);
      setFormError('');
      try {
        if (editing) {
          await onUpdateRecord(editing.id, payload);
        } else {
          await onCreateRecord(payload);
          clearFormDraft(MONITORING_DRAFT_KEY);
          setSavedDraft(null);
          setDraftBannerVisible(false);
        }
        setFormOpen(false);
        setEditing(null);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan monitoring PCRA.');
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

    return (
      <div className="space-y-4">
        <div
          className={`rounded-xl border px-5 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between ${
            isDark ? 'bg-[#0F2440] border-sky-800/70 text-slate-100' : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
          }`}
        >
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold">Monitoring PCRA</h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-sky-200/80' : 'text-[#0054A6]/90'}`}>
              Pemantauan parameter area konstruksi/renovasi (kebisingan, debu, tekanan negatif, getaran, dan
              lainnya) terhadap baku mutu/ambang.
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
              onClick={openCreateModal}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Monitoring</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Total Catatan Monitoring</span>
              <Activity className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums">{sectionRecords.length}</div>
          </div>
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Sesuai</span>
              <ShieldCheck className="w-4 h-4 text-[#00A651] dark:text-emerald-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
              {sectionRecords.filter((r) => r.pcraData?.monitoringConclusion === 'Sesuai').length}
            </div>
          </div>
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Melebihi Ambang</span>
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
              {overThresholdCount}
            </div>
          </div>
        </div>

        <div className={`rounded-xl border ${cardSurface}`}>
          <div
            className={`flex flex-col gap-3 border-b px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between ${
              isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
            }`}
          >
            <YearMonthFilter
              idPrefix="pcra-monitoring"
              year={yearFilter}
              month={monthFilter}
              onYearChange={setYearFilter}
              onMonthChange={setMonthFilter}
              years={years}
              totalCount={sectionRecords.length}
              shownCount={filteredRecords.length}
              countNoun="data"
            />
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari proyek, parameter, lokasi..."
                className={`min-h-[38px] pl-9 pr-3 rounded-lg border text-xs w-full lg:w-72 focus:outline-none ${inputCls}`}
              />
            </div>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRecords.length === 0 && (
              <p className={`px-4 py-8 text-center text-xs ${subtleText}`}>
                Belum ada catatan monitoring PCRA pada filter ini.
              </p>
            )}
            {filteredRecords.map((rec) => {
              const p = rec.pcraData;
              const conclusion = p?.monitoringConclusion || rec.status;
              return (
                <div
                  key={rec.id}
                  className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">
                      {p?.monitoringParameter || 'Monitoring'} — {p?.projectName || rec.title}
                      <span
                        className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          conclusion === 'Melebihi Ambang'
                            ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                            : conclusion === 'Sesuai'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                        }`}
                      >
                        {conclusion}
                      </span>
                    </p>
                    <p className={`text-[11px] mt-0.5 truncate ${subtleText}`}>
                      {rec.date} · {rec.location} · Hasil {[p?.monitoringResult, p?.monitoringUnit].filter(Boolean).join(' ') || '-'}
                      {p?.monitoringThreshold ? ` · Ambang ${p.monitoringThreshold}` : ''} · {rec.pic}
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
                      onClick={() => onOpenPrintReport(buildSinglePcraMonitoringReport(rec, user.name))}
                      className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" /> Export
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rec)}
                      className="min-h-[34px] px-2.5 rounded-lg border border-red-200 dark:border-red-900 text-xs font-semibold text-red-600 dark:text-red-400 inline-flex items-center gap-1 cursor-pointer"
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
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
            <div className={`w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border p-5 ${cardSurface}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold">{inspectRecord.title}</h3>
                  <p className={`text-[11px] mt-0.5 ${subtleText}`}>
                    {inspectRecord.code} · {inspectRecord.date} · {inspectRecord.location} · {inspectRecord.pic}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <dl className="mt-4 space-y-2 text-xs">
                {[
                  ['Parameter', inspectRecord.pcraData?.monitoringParameter || '-'],
                  [
                    'Hasil',
                    [inspectRecord.pcraData?.monitoringResult, inspectRecord.pcraData?.monitoringUnit]
                      .filter(Boolean)
                      .join(' ') || '-',
                  ],
                  ['Baku Mutu / Ambang', inspectRecord.pcraData?.monitoringThreshold || '-'],
                  ['Kesimpulan', inspectRecord.pcraData?.monitoringConclusion || inspectRecord.status],
                  ['Tindak Lanjut', inspectRecord.pcraData?.monitoringFollowUp || inspectRecord.notes || '-'],
                ].map(([label, value]) => (
                  <div key={label} className="flex gap-3">
                    <dt className={`w-36 shrink-0 font-semibold ${subtleText}`}>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              {canVerify && (
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Catatan verifikasi (opsional)"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await onVerifyRecord(
                        inspectRecord.id,
                        'Sesuai',
                        verifyNote.trim() || `Verifikasi monitoring PCRA oleh ${user.name}`
                      );
                      setInspectRecord(null);
                      setVerifyNote('');
                    }}
                    className="min-h-[40px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Verifikasi Sesuai
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
            <form
              onSubmit={handleSubmit}
              className={`w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border p-5 ${cardSurface}`}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-bold">{editing ? 'Edit ' : ''}Monitoring PCRA</h3>
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {draftBannerVisible && savedDraft && !editing && (
                <div className="mt-3">
                  <DraftResumeBanner
                    title="Draf Monitoring PCRA Belum Selesai"
                    savedAt={savedDraft.savedAt}
                    detail={savedDraft.data.projectName || undefined}
                    onResume={() => {
                      setForm(savedDraft.data);
                      setInitialFingerprint(JSON.stringify(savedDraft.data));
                      resetDraftTouched();
                      setDraftBannerVisible(false);
                    }}
                    onDiscard={() => setDraftDiscardOpen(true)}
                  />
                </div>
              )}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Tanggal Monitoring *</label>
                  <input type="date" value={form.date} onChange={(e) => setField('date', e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Petugas Monitoring</label>
                  <input type="text" value={form.pic} onChange={(e) => setField('pic', e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Nama Proyek / Pekerjaan *</label>
                  <input
                    type="text"
                    value={form.projectName}
                    onChange={(e) => setField('projectName', e.target.value)}
                    placeholder="Mis. Renovasi Ruang Rawat Inap Lantai 5"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Lokasi *</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setField('location', e.target.value)}
                    placeholder="Gedung / lantai / ruangan"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Ref Kode PCRA</label>
                  <input
                    type="text"
                    value={form.linkedPcraCode}
                    onChange={(e) => setField('linkedPcraCode', e.target.value)}
                    placeholder="Kode asesmen PCRA terkait"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Parameter yang Dipantau *</label>
                  <select
                    value={form.parameter}
                    onChange={(e) => {
                      const next = PCRA_MONITORING_PARAMETERS.find((p) => p.label === e.target.value);
                      setForm((prev) => ({
                        ...prev,
                        parameter: e.target.value,
                        unit: next ? next.unit : prev.unit,
                      }));
                    }}
                    className={inputCls}
                  >
                    {PCRA_MONITORING_PARAMETERS.map((p) => (
                      <option key={p.label} value={p.label}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Hasil Pengukuran / Amatan *</label>
                  <input
                    type="text"
                    value={form.result}
                    onChange={(e) => setField('result', e.target.value)}
                    placeholder="Mis. 68"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Satuan</label>
                  <input type="text" value={form.unit} onChange={(e) => setField('unit', e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Baku Mutu / Ambang</label>
                  <input
                    type="text"
                    value={form.threshold}
                    onChange={(e) => setField('threshold', e.target.value)}
                    placeholder="Mis. maks. 75 dBA"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Kesimpulan *</label>
                  <select
                    value={form.conclusion}
                    onChange={(e) => setField('conclusion', e.target.value)}
                    className={inputCls}
                  >
                    {MONITORING_CONCLUSIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Tindak Lanjut</label>
                  <textarea
                    value={form.followUp}
                    onChange={(e) => setField('followUp', e.target.value)}
                    rows={3}
                    placeholder="Tindakan bila hasil melebihi ambang"
                    className={`${inputCls} py-2`}
                  />
                </div>
              </div>
              {formError && <p className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">{formError}</p>}
              {!editing && <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />}
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Monitoring'}
                </button>
              </div>
            </form>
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
          itemName="Draf Monitoring PCRA"
          itemDetail="Draf yang belum selesai akan dihapus dari perangkat ini."
          onCancel={() => setDraftDiscardOpen(false)}
          onConfirm={() => {
            clearFormDraft(MONITORING_DRAFT_KEY);
            setSavedDraft(null);
            setDraftBannerVisible(false);
            setDraftDiscardOpen(false);
          }}
        />
      </div>
    );
  }
);
