import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  ClipboardList,
  Eye,
  FileDown,
  FileText,
  HeartPulse,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Siren,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';
import {
  PASCA_BENCANA_FORMS,
  PASCA_BENCANA_SUBCATEGORY,
  emptyPascaBencanaForm,
  getPascaBencanaFormDef,
  isPascaBencanaRecord,
  type PascaFieldDef,
} from '../data/pascaBencanaForms';
import type {
  HseRecord,
  PascaBencanaFormKind,
  PascaBencanaFormPayload,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  writeFormDraft,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import {
  buildPascaBencanaRekapReport,
  buildSinglePascaBencanaReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';

export interface PascaBencanaHandle {
  openCreateModal: (kind?: PascaBencanaFormKind) => void;
  openExportReport: () => void;
}

interface PascaBencanaSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const DRAFT_KEY = 'mhkn_hse_pasca_bencana_draft_v1';

const TONES: Record<PascaBencanaFormKind, { bar: string; tile: string; card: string; badge: string }> = {
  'gempa-dampak': {
    bar: 'bg-gradient-to-r from-amber-400 via-orange-500 to-red-500',
    tile: 'bg-gradient-to-br from-amber-400 to-red-500',
    card: 'bg-gradient-to-br from-orange-50 via-amber-50 to-red-50 dark:from-orange-950/50 dark:via-amber-950/40 dark:to-red-950/50 border-orange-200/80 dark:border-orange-800/60',
    badge: 'bg-orange-100 text-orange-700 dark:bg-orange-900/60 dark:text-orange-200',
  },
  'gempa-rekap': {
    bar: 'bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500',
    tile: 'bg-gradient-to-br from-orange-500 to-amber-600',
    card: 'bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 dark:from-amber-950/50 dark:via-orange-950/40 dark:to-yellow-950/50 border-amber-200/80 dark:border-amber-800/60',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-200',
  },
  rha: {
    bar: 'bg-gradient-to-r from-sky-400 via-[#005EB8] to-cyan-500',
    tile: 'bg-gradient-to-br from-sky-400 to-[#005EB8]',
    card: 'bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-50 dark:from-sky-950/50 dark:via-blue-950/40 dark:to-cyan-950/50 border-sky-200/80 dark:border-sky-800/60',
    badge: 'bg-sky-100 text-[#0054A6] dark:bg-sky-900/60 dark:text-sky-200',
  },
  heoc: {
    bar: 'bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500',
    tile: 'bg-gradient-to-br from-indigo-500 to-violet-600',
    card: 'bg-gradient-to-br from-indigo-50 via-violet-50 to-purple-50 dark:from-indigo-950/50 dark:via-violet-950/40 dark:to-purple-950/50 border-indigo-200/80 dark:border-indigo-800/60',
    badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-200',
  },
  triase: {
    bar: 'bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500',
    tile: 'bg-gradient-to-br from-emerald-500 to-teal-600',
    card: 'bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 dark:from-emerald-950/50 dark:via-teal-950/40 dark:to-cyan-950/50 border-emerald-200/80 dark:border-emerald-800/60',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200',
  },
};

const ICONS: Record<PascaBencanaFormKind, typeof Siren> = {
  'gempa-dampak': ShieldAlert,
  'gempa-rekap': ClipboardList,
  rha: HeartPulse,
  heoc: FileText,
  triase: Siren,
};

function formatDateId(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Pilar kelima Kedaruratan dan Bencana: lima dokumen pasca bencana
 * unggahan pengguna (036 evaluasi dampak gempa, 036 rekap tindak
 * lanjut, 037 RHA, 038 laporan harian HEOC, 039 perlengkapan triase).
 */
export const PascaBencanaSection = forwardRef<PascaBencanaHandle, PascaBencanaSectionProps>(
  function PascaBencanaSection(
    { user, theme, records, onCreateRecord, onUpdateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';
    const docRecords = useMemo(
      () =>
        records
          .filter(isPascaBencanaRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );
    const ym = useYearMonthFilter(docRecords, (rec) => rec.date);
    const [kindFilter, setKindFilter] = useState<'ALL' | PascaBencanaFormKind>('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [formPayload, setFormPayload] = useState<PascaBencanaFormPayload>(() =>
      emptyPascaBencanaForm('gempa-dampak')
    );
    const [editing, setEditing] = useState<HseRecord | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<PascaBencanaFormPayload> | null>(null);
    const [draftBannerVisible, setDraftBannerVisible] = useState(false);
    const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
    const [initialFingerprint, setInitialFingerprint] = useState('');
    const [verifyNote, setVerifyNote] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const activeDef = getPascaBencanaFormDef(formPayload.kind);
    const counts = useMemo(() => {
      const c = Object.fromEntries(PASCA_BENCANA_FORMS.map((f) => [f.kind, 0])) as Record<PascaBencanaFormKind, number>;
      for (const r of docRecords) if (r.pascaBencanaFormData) c[r.pascaBencanaFormData.kind] += 1;
      return c;
    }, [docRecords]);

    const filtered = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return ym.filtered.filter((rec) => {
        if (kindFilter !== 'ALL' && rec.pascaBencanaFormData?.kind !== kindFilter) return false;
        if (!q) return true;
        return [rec.code, rec.title, rec.location, rec.pic, rec.notes ?? '']
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [ym.filtered, kindFilter, searchQuery]);

    const fingerprint = JSON.stringify(formPayload);
    const { savedAt: draftSavedAt, warning: draftWarning, resetTouched } =
      useFormDraftAutosave<PascaBencanaFormPayload>({
        key: DRAFT_KEY,
        enabled: formOpen && !editing && !draftBannerVisible,
        fingerprint,
        initialFingerprint,
        buildDraft: () => formPayload,
        onSaved: (savedAt) => setSavedDraft({ savedAt, data: formPayload }),
      });

    const openCreateModal = (kind?: PascaBencanaFormKind) => {
      const chosen = kind ?? (kindFilter !== 'ALL' ? kindFilter : 'gempa-dampak');
      const next = emptyPascaBencanaForm(chosen);
      setEditing(null);
      setFormPayload(next);
      setFormError('');
      const fp = JSON.stringify(next);
      setInitialFingerprint(fp);
      resetTouched();
      const existing = readFormDraft<PascaBencanaFormPayload>(DRAFT_KEY);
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
      if (!rec.pascaBencanaFormData) return;
      setEditing(rec);
      setFormPayload({
        ...emptyPascaBencanaForm(rec.pascaBencanaFormData.kind),
        ...rec.pascaBencanaFormData,
        values: { ...rec.pascaBencanaFormData.values },
        checks: { ...rec.pascaBencanaFormData.checks },
        selected: { ...rec.pascaBencanaFormData.selected },
      });
      setFormError('');
      setDraftBannerVisible(false);
      setFormOpen(true);
    };

    const handleCloseForm = () => {
      if (!editing && fingerprint !== initialFingerprint) writeFormDraft(DRAFT_KEY, formPayload);
      setFormOpen(false);
      setEditing(null);
    };

    const setValue = (key: string, value: string) =>
      setFormPayload((prev) => ({ ...prev, values: { ...prev.values, [key]: value } }));
    const toggleSelected = (key: string, option: string) =>
      setFormPayload((prev) => {
        const cur = prev.selected[key] ?? [];
        return {
          ...prev,
          selected: {
            ...prev.selected,
            [key]: cur.includes(option) ? cur.filter((o) => o !== option) : [...cur, option],
          },
        };
      });

    const openExportReport = () => onOpenPrintReport(buildPascaBencanaRekapReport(filtered, user.name));
    useImperativeHandle(ref, () => ({ openCreateModal, openExportReport }));

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      const def = activeDef;
      for (const f of [...def.fields, ...def.trailingFields]) {
        if (f.required && !(formPayload.values[f.key] ?? '').trim()) {
          setFormError(`${f.label} wajib diisi.`);
          return;
        }
      }
      const v = formPayload.values;
      const date =
        (def.dateKey ? v[def.dateKey] : '') || new Date().toISOString().slice(0, 10);
      const titleSuffix = def.titleKey ? v[def.titleKey]?.trim() : '';
      const payload: Record<string, unknown> = {
        moduleId: 'k3_kedaruratan_bencana',
        subCategory: PASCA_BENCANA_SUBCATEGORY,
        flowDetail: `HSE → Kedaruratan dan Bencana → Dokumen Pasca Bencana → ${def.displayTitle}`,
        title: titleSuffix ? `${def.displayTitle} — ${titleSuffix}` : def.displayTitle,
        reportTitle: `${def.title}${titleSuffix ? ` — ${titleSuffix}` : ''}`,
        location: v.lokasiKejadian?.trim() || v.lantaiAreaTerdampak?.trim() || 'Mayapada Hospital Kuningan',
        date,
        pic: v.namaPemeriksa?.trim() || v.petugasPemeriksa?.trim() || user.name,
        riskLevel: 'Tinggi',
        status: 'Menunggu Verifikasi',
        documentRef: def.formCode,
        notes: `${def.title} (${def.formCode})${editing ? ` · Nomor Dokumen ${editing.code}` : ''}`,
        pascaBencanaFormData: formPayload,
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
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan dokumen.');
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
          prev ? { ...prev, status, verifiedBy: user.name, verifiedAt: new Date().toISOString(), verificationNote: verifyNote.trim() || undefined } : null
        );
      } finally {
        setVerifying(false);
      }
    };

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

    const cardSurface = isDark
      ? 'bg-[#0F1E34] border-slate-800 text-slate-100'
      : 'bg-white border-[#DCE7F3] text-slate-900';
    const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
    const inputSurface = isDark
      ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
      : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';
    const inputCls = `w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`;

    const renderField = (f: PascaFieldDef) => (
      <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
        <label className="block text-xs font-semibold mb-1">
          {f.label}{f.required ? ' *' : ''}
        </label>
        {f.type === 'textarea' ? (
          <textarea
            rows={3}
            value={formPayload.values[f.key] ?? ''}
            onChange={(e) => setValue(f.key, e.target.value)}
            className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
          />
        ) : f.type === 'select' ? (
          <select
            value={formPayload.values[f.key] ?? ''}
            onChange={(e) => setValue(f.key, e.target.value)}
            className={inputCls}
          >
            <option value="">— Pilih —</option>
            {(f.options ?? []).map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        ) : (
          <input
            type={f.type ?? 'text'}
            value={formPayload.values[f.key] ?? ''}
            onChange={(e) => setValue(f.key, e.target.value)}
            className={inputCls}
          />
        )}
      </div>
    );

    return (
      <div className="space-y-4">
        <div
          className={`rounded-xl border px-5 py-4 space-y-3.5 ${
            isDark ? 'bg-[#0F2440] border-sky-800/70 text-slate-100' : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
              <FileText className="w-4 h-4 shrink-0" />
              <span>Dokumen Pasca Bencana · Evaluasi Gempa, RHA, HEOC, Triase</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openExportReport}
                className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isDark ? 'border-sky-700 bg-slate-900 text-sky-200 hover:bg-slate-800' : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-sky-50'
                }`}
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export Rekap</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Isi Dokumen Pasca Bencana</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {PASCA_BENCANA_FORMS.map((formDef) => {
              const tone = TONES[formDef.kind];
              const Icon = ICONS[formDef.kind];
              const selected = kindFilter === formDef.kind;
              return (
                <button
                  key={formDef.kind}
                  type="button"
                  onClick={() => setKindFilter((prev) => (prev === formDef.kind ? 'ALL' : formDef.kind))}
                  className={`h-full flex flex-col text-left rounded-2xl border overflow-hidden cursor-pointer transition-shadow hover:shadow-[0_12px_32px_-16px_rgba(0,84,166,0.35)] ${tone.card} ${
                    selected ? 'ring-2 ring-[#005EB8] border-[#005EB8]' : ''
                  }`}
                >
                  <div className={`h-1.5 w-full ${tone.bar}`} />
                  <div className="p-3.5 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                        <span className={`w-8 h-8 rounded-xl ${tone.tile} text-white shadow-sm flex items-center justify-center shrink-0`}>
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="leading-snug">{formDef.displayTitle}</span>
                      </span>
                      <span className={`font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${tone.badge}`}>
                        {counts[formDef.kind]} Dok.
                      </span>
                    </div>
                    <p className={`text-[11px] font-semibold mt-1.5 ml-10 ${subtleText}`}>
                      {formDef.displaySubtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-3 ${cardSurface}`}>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setKindFilter('ALL')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                kindFilter === 'ALL' ? 'bg-[#0054A6] text-white' : isDark ? 'bg-slate-800/80 text-slate-300' : 'bg-[#F3F8FC] text-slate-600'
              }`}
            >
              Semua Dokumen
            </button>
            {PASCA_BENCANA_FORMS.map((f) => (
              <button
                key={f.kind}
                type="button"
                onClick={() => setKindFilter(f.kind)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  kindFilter === f.kind ? 'bg-[#0054A6] text-white' : isDark ? 'bg-slate-800/80 text-slate-300' : 'bg-[#F3F8FC] text-slate-600'
                }`}
              >
                {f.displayTitle}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 min-w-0 lg:ml-auto">
            <YearMonthFilter
              idPrefix="pasca-bencana"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={filtered.length}
              countNoun="dokumen"
            />
            <div className="relative flex-1 min-w-[200px] sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor dokumen, kejadian, lokasi..."
                className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
              />
            </div>
          </div>
        </div>

        <div className={`rounded-xl border overflow-hidden ${cardSurface}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[860px] text-xs">
              <thead>
                <tr className={`border-b text-[11px] font-semibold uppercase tracking-wide ${isDark ? 'bg-slate-900/70 border-slate-800 text-slate-300' : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'}`}>
                  <th className="py-3 px-4">Nomor Dokumen</th>
                  <th className="py-3 px-3">Tanggal</th>
                  <th className="py-3 px-3">Dokumen</th>
                  <th className="py-3 px-3">Kejadian / Lokasi</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center">
                      <p className={`text-sm font-medium ${subtleText}`}>Belum ada dokumen pasca bencana.</p>
                      <button
                        type="button"
                        onClick={() => openCreateModal()}
                        className="mt-3 min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Isi Dokumen Pertama</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filtered.map((rec) => {
                    const def = rec.pascaBencanaFormData
                      ? getPascaBencanaFormDef(rec.pascaBencanaFormData.kind)
                      : null;
                    return (
                      <tr key={rec.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#F7FBFF]'}>
                        <td className="py-3 px-4 font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">{rec.code}</td>
                        <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">{formatDateId(rec.date)}</td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[#0054A6] dark:text-sky-300">{def?.displayTitle ?? rec.title}</div>
                          <div className={`text-[11px] ${subtleText}`}>{def?.formCode}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold">{rec.title}</div>
                          <div className={`text-[11px] ${subtleText}`}>{rec.location} · {rec.pic}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-semibold">{rec.status}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => { setInspectRecord(rec); setVerifyNote(rec.verificationNote ?? ''); }}
                              className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'}`}
                            >
                              <Eye className="w-3.5 h-3.5" /><span>Detail</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(rec)}
                              className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'}`}
                            >
                              <Pencil className="w-3.5 h-3.5" /><span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenPrintReport(buildSinglePascaBencanaReport(rec, user.name))}
                              aria-label={`Export ${rec.code}`}
                              className={`h-8 w-8 rounded-md border inline-flex items-center justify-center cursor-pointer ${isDark ? 'border-slate-700 text-emerald-300 hover:bg-slate-800' : 'border-[#CBDCEB] text-[#00A651] hover:bg-emerald-50'}`}
                            >
                              <FileDown className="w-3.5 h-3.5" />
                            </button>
                            {onDeleteRecord && (
                              <button
                                type="button"
                                onClick={() => { setDeleteError(null); setDeleteTarget(rec); }}
                                aria-label={`Hapus ${rec.code}`}
                                className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${isDark ? 'border-red-800 text-red-300 hover:bg-red-950/40' : 'border-red-200 text-red-600 hover:bg-red-50'}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" /><span>Hapus</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {formOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Input Dokumen Pasca Bencana">
            <div className={`rounded-2xl border w-full max-w-4xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
              <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'}`}>
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    Dokumen Pasca Bencana · {activeDef.formCode}
                    {editing ? ` · Nomor Dokumen ${editing.code}` : ' · Nomor dokumen otomatis'}
                  </p>
                  <h3 className="font-display font-bold text-lg">{editing ? 'Edit' : 'Isi'} {activeDef.displayTitle}</h3>
                </div>
                <button type="button" onClick={handleCloseForm} aria-label="Tutup modal" className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                {formError && (
                  <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" /><span>{formError}</span>
                  </div>
                )}
                {draftBannerVisible && savedDraft && !editing && (
                  <DraftResumeBanner
                    title="Draf Dokumen Pasca Bencana Belum Selesai"
                    savedAt={savedDraft.savedAt}
                    detail={getPascaBencanaFormDef(savedDraft.data.kind).displayTitle}
                    onResume={() => { setFormPayload(savedDraft.data); setDraftBannerVisible(false); }}
                    onDiscard={() => setDraftDiscardOpen(true)}
                  />
                )}
                <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />

                {!editing && (
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Jenis Dokumen *</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {PASCA_BENCANA_FORMS.map((item) => {
                        const active = formPayload.kind === item.kind;
                        return (
                          <button
                            key={item.kind}
                            type="button"
                            onClick={() => setFormPayload(emptyPascaBencanaForm(item.kind))}
                            className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                              active ? 'bg-[#0054A6] text-white border-[#0054A6]' : isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-sky-500' : 'bg-white border-[#CBDCEB] text-slate-800 hover:border-[#0054A6]'
                            }`}
                          >
                            <div className="text-xs font-bold">{item.displayTitle}</div>
                            <div className={`text-[11px] mt-0.5 ${active ? 'text-sky-100' : subtleText}`}>{item.formCode}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeDef.intro && <p className={`text-[11px] leading-relaxed ${subtleText}`}>{activeDef.intro}</p>}
                {activeDef.warning && (
                  <div className="text-[11px] leading-relaxed text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg px-3.5 py-2.5">
                    {activeDef.warning}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeDef.fields.map(renderField)}
                </div>

                {activeDef.multi.map((m) => (
                  <div key={m.key}>
                    <label className="block text-xs font-semibold mb-1.5">{m.label}</label>
                    <div className="flex flex-wrap gap-2">
                      {m.options.map((opt) => {
                        const active = (formPayload.selected[m.key] ?? []).includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => toggleSelected(m.key, opt)}
                            className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                              active ? 'bg-[#0054A6] text-white border-[#0054A6]' : isDark ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-white border-[#CBDCEB] text-slate-700'
                            }`}
                          >
                            {active ? '☑ ' : '☐ '}{opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {activeDef.tables.map((t) => {
                  let lastGroup = '';
                  let groupNo = 0;
                  return (
                    <div key={t.id} className="space-y-2">
                      {t.title && <h4 className="text-xs font-bold">{t.title}</h4>}
                      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                        <table className="w-full text-left border-collapse min-w-[760px] text-xs">
                          <thead>
                            <tr className={isDark ? 'bg-slate-900/70 text-slate-300' : 'bg-[#D9EAF3] text-[#003B73]'}>
                              <th className="py-2 px-2 w-10 text-center">NO</th>
                              <th className="py-2 px-2">{t.rowLabelHeader}</th>
                              {t.columns.map((c) => (
                                <th key={c.key} className="py-2 px-2" style={c.width ? { width: c.width } : undefined}>{c.label}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {t.rows.map((row, idx) => {
                              let groupRow = null;
                              if (row.group && row.group !== lastGroup) {
                                lastGroup = row.group;
                                groupNo = 0;
                                groupRow = (
                                  <tr key={`g-${idx}`} className={isDark ? 'bg-sky-950/60' : 'bg-[#D9EAF3]'}>
                                    <td colSpan={t.columns.length + 2} className="py-2 px-2 font-bold">{row.group}</td>
                                  </tr>
                                );
                              }
                              groupNo += 1;
                              const no = groupNo;
                              return [
                                groupRow,
                                <tr key={idx} className="border-t border-slate-200 dark:border-slate-800 align-top">
                                  <td className="py-2 px-2 text-center font-mono">{no}</td>
                                  <td className="py-2 px-2 font-medium">{row.label}</td>
                                  {t.columns.map((c) => {
                                    const key = `${t.id}:${idx}:${c.key}`;
                                    return (
                                      <td key={c.key} className="py-1.5 px-1.5">
                                        {c.type === 'select' ? (
                                          <select
                                            value={formPayload.values[key] ?? ''}
                                            onChange={(e) => setValue(key, e.target.value)}
                                            aria-label={`${row.label} — ${c.label}`}
                                            className={inputCls}
                                          >
                                            <option value="">—</option>
                                            {(c.options ?? []).map((o) => (
                                              <option key={o} value={o}>{o}</option>
                                            ))}
                                          </select>
                                        ) : (
                                          <input
                                            type={c.type ?? 'text'}
                                            value={formPayload.values[key] ?? ''}
                                            onChange={(e) => setValue(key, e.target.value)}
                                            aria-label={`${row.label} — ${c.label}`}
                                            className={inputCls}
                                          />
                                        )}
                                      </td>
                                    );
                                  })}
                                </tr>,
                              ];
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeDef.trailingFields.map(renderField)}
                </div>

                {activeDef.signers.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold mb-2">Penandatangan</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeDef.signers.map((s) => (
                        <div key={s.key}>
                          <label className="block text-xs font-semibold mb-1">{s.heading} ({s.role})</label>
                          <input
                            type="text"
                            value={formPayload.values[s.key] ?? ''}
                            onChange={(e) => setValue(s.key, e.target.value)}
                            placeholder="Nama penandatangan"
                            className={inputCls}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(activeDef.notes ?? []).map((n, i) => (
                  <p key={i} className={`text-[11px] leading-relaxed ${subtleText}`}>{n}</p>
                ))}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button type="button" onClick={handleCloseForm} className={`min-h-[40px] px-4 rounded-lg border text-xs font-semibold cursor-pointer ${isDark ? 'border-slate-700 text-slate-200' : 'border-[#CBDCEB] text-slate-700'}`}>
                    Tutup
                  </button>
                  <button type="submit" disabled={submitting} className="min-h-[40px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer">
                    {submitting ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Simpan Dokumen'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {inspectRecord && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Detail Dokumen Pasca Bencana">
            <div className={`rounded-2xl border w-full max-w-lg shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
              <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'}`}>
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">{inspectRecord.code}</p>
                  <h3 className="font-display font-bold text-base">{inspectRecord.title}</h3>
                </div>
                <button type="button" onClick={() => setInspectRecord(null)} aria-label="Tutup detail" className="p-2 rounded-lg text-slate-400 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <p>Tanggal: <b>{formatDateId(inspectRecord.date)}</b> · Status: <b>{inspectRecord.status}</b></p>
                <p>Lokasi: {inspectRecord.location} · PIC: {inspectRecord.pic}</p>
                {inspectRecord.verifiedBy && (
                  <p>Diverifikasi oleh {inspectRecord.verifiedBy}
                    {inspectRecord.verificationNote ? ` — ${inspectRecord.verificationNote}` : ''}</p>
                )}
                {canVerify && (
                  <div className="space-y-2">
                    <label className="block font-semibold">Catatan verifikasi</label>
                    <textarea rows={2} value={verifyNote} onChange={(e) => setVerifyNote(e.target.value)} className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`} />
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={verifying} onClick={() => handleVerify('Sesuai')} className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] text-white font-semibold cursor-pointer disabled:opacity-60">Sesuai</button>
                      <button type="button" disabled={verifying} onClick={() => handleVerify('Perlu Tindak Lanjut')} className="min-h-[38px] px-3.5 rounded-lg bg-amber-600 text-white font-semibold cursor-pointer disabled:opacity-60">Perlu Tindak Lanjut</button>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" onClick={() => onOpenPrintReport(buildSinglePascaBencanaReport(inspectRecord, user.name))} className="min-h-[38px] px-3.5 rounded-lg bg-[#0054A6] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <FileDown className="w-3.5 h-3.5" /><span>Pratinjau &amp; Export</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {deleteError && <p className="text-xs text-red-600">{deleteError}</p>}
        <ConfirmDeleteModal
          open={Boolean(deleteTarget)}
          itemName={deleteTarget ? deleteTarget.title : ''}
          itemDetail={deleteTarget ? deleteTarget.code : undefined}
          deleting={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
        <ConfirmDeleteModal
          open={draftDiscardOpen}
          itemName="Draf Dokumen Pasca Bencana"
          deleting={false}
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
