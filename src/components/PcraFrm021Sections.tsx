import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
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
import {
  isPcraChecklistEvaluationRecord,
  isPcraDailyChecklistRecord,
  isPcraHasilMonitoringRecord,
  isPcraMonitoringRecord,
} from '../data/constructionRenovationConfig';
import {
  getPcraFrm021FormDef,
  pcraFrm021CellKey,
} from '../data/pcraFrm021Forms';
import type {
  HseRecord,
  PcraFrm021Kind,
  RecordStatus,
  SessionUser,
} from '../types/hse';
import {
  buildPcraFrm021ArchiveReport,
  buildSinglePcraEvaluationReport,
  buildSinglePcraDailyChecklistReport,
  buildSinglePcraFrm021Report,
  buildSinglePcraMonitoringReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { PengisiSignerField } from './PengisiSignerField';
import { SignaturePadField } from './SignaturePad';
import {
  initialPengisiSigner,
  isHseAccount,
  normalizePengisiSigner,
  validatePengisiSigner,
} from '../utils/pengisiSigner';
import type { PengisiSigner } from '../types/hse';

export interface PcraFrm021Handle {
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

const KIND_META: Record<
  PcraFrm021Kind,
  {
    recordKind: 'pcra_evaluation' | 'pcra_daily_checklist' | 'pcra_monitoring' | 'pcra_hasil_monitoring';
    draftKey: string;
    createLabel: string;
    icon: typeof CalendarCheck;
    isRecord: (rec: HseRecord) => boolean;
  }
> = {
  'pcra-penilaian': {
    recordKind: 'pcra_evaluation',
    draftKey: 'mhkn_hse_pcra_penilaian_draft_v1',
    createLabel: 'Isi Penilaian Harian PCRA',
    icon: ClipboardList,
    isRecord: isPcraChecklistEvaluationRecord,
  },
  'pcra-checklist': {
    recordKind: 'pcra_daily_checklist',
    draftKey: 'mhkn_hse_pcra_checklist_harian_draft_v2',
    createLabel: 'Isi Checklist Harian',
    icon: CalendarCheck,
    isRecord: isPcraDailyChecklistRecord,
  },
  'pcra-monitoring': {
    recordKind: 'pcra_monitoring',
    draftKey: 'mhkn_hse_pcra_monitoring_draft_v2',
    createLabel: 'Catat Monitoring',
    icon: Activity,
    isRecord: isPcraMonitoringRecord,
  },
  'pcra-hasil-monitoring': {
    recordKind: 'pcra_hasil_monitoring',
    draftKey: 'mhkn_hse_pcra_hasil_monitoring_draft_v1',
    createLabel: 'Isi Tindak Lanjut dan Hasil Monitoring',
    icon: ClipboardCheck,
    isRecord: isPcraHasilMonitoringRecord,
  },
};

function emptyValues(kind: PcraFrm021Kind): Record<string, string> {
  return { tanggalPelaksanaan: todayIso() };
}

function valuesFromRecord(kind: PcraFrm021Kind, rec: HseRecord): Record<string, string> {
  if (rec.pcraData?.frm021?.kind === kind) return { ...rec.pcraData.frm021.values };
  // Data lama (sebelum formulir FRM 021): petakan isian dasarnya.
  return {
    namaKegiatan: rec.pcraData?.projectName ?? rec.title,
    lokasiKegiatan: rec.location,
    tanggalPelaksanaan: rec.date,
    kontraktor: rec.pcraData?.contractorName ?? '',
    penanggungJawab: rec.pic,
  };
}

function needsFollowUp(kind: PcraFrm021Kind, values: Record<string, string>): boolean {
  const def = getPcraFrm021FormDef(kind);
  for (const table of def.tables) {
    for (const row of table.rows) {
      if (kind === 'pcra-checklist' || kind === 'pcra-penilaian') {
        if (values[pcraFrm021CellKey(table.id, row.no, 'jawaban')] === 'Tidak') return true;
      } else if (kind === 'pcra-monitoring') {
        if (values[pcraFrm021CellKey(table.id, row.no, 'temuan')] === 'Ya') return true;
      } else {
        const n = Number(values[pcraFrm021CellKey(table.id, row.no, 'jumlahTemuan')] || 0);
        if (n > 0) return true;
      }
    }
  }
  return false;
}

function createSection(kind: PcraFrm021Kind) {
  const def = getPcraFrm021FormDef(kind);
  const meta = KIND_META[kind];
  const Icon = meta.icon;

  return forwardRef<PcraFrm021Handle, SectionProps>(function PcraFrm021Section(
    { user, theme, records, onCreateRecord, onUpdateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const cardSurface = isDark
      ? 'bg-[#0F1E34] border-slate-800 text-slate-100'
      : 'bg-white border-[#DCE7F3] text-slate-900';
    const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
    const inputCls = `w-full min-h-[40px] px-3 rounded-lg border text-xs focus:outline-none ${
      isDark
        ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
        : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]'
    }`;
    const labelCls = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';
    const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

    const [searchQuery, setSearchQuery] = useState('');
    const [yearFilter, setYearFilter] = useState('SEMUA');
    const [monthFilter, setMonthFilter] = useState('SEMUA');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<HseRecord | null>(null);
    const [values, setValues] = useState<Record<string, string>>(() => emptyValues(kind));
    const [formError, setFormError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<HseRecord | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [verifyNote, setVerifyNote] = useState('');
    const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<Record<string, string>> | null>(null);
    const [draftBannerVisible, setDraftBannerVisible] = useState(false);
    const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
    const [initialFingerprint, setInitialFingerprint] = useState('');

    const sectionRecords = useMemo(
      () =>
        records
          .filter(meta.isRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );
    const years = useMemo(
      () => getDynamicChecklistYears(sectionRecords.map((r) => Number(r.date.slice(0, 4))).filter(Boolean)),
      [sectionRecords]
    );
    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return sectionRecords.filter((rec) => {
        if (yearFilter !== 'SEMUA' && !rec.date.startsWith(yearFilter)) return false;
        if (monthFilter !== 'SEMUA' && rec.date.slice(5, 7) !== monthFilter) return false;
        if (!q) return true;
        return [rec.code, rec.title, rec.location, rec.pic, rec.pcraData?.projectName ?? '']
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [sectionRecords, yearFilter, monthFilter, searchQuery]);

    const fingerprint = JSON.stringify(values);
    const {
      savedAt: draftSavedAt,
      warning: draftWarning,
      resetTouched: resetDraftTouched,
    } = useFormDraftAutosave<Record<string, string>>({
      key: meta.draftKey,
      enabled: formOpen && !editing && !draftBannerVisible,
      fingerprint,
      initialFingerprint,
      buildDraft: () => values,
      onSaved: (savedAt) => setSavedDraft({ savedAt, data: values }),
    });

    const openCreateModal = () => {
      const initPengisi = initialPengisiSigner(user);
      const next = {
        ...emptyValues(kind),
        pengisiNama: initPengisi.name,
        pengisiUnit: initPengisi.unit,
      };
      setEditing(null);
      setValues(next);
      setFormError('');
      const fp = JSON.stringify(next);
      setInitialFingerprint(fp);
      resetDraftTouched();
      const existing = readFormDraft<Record<string, string>>(meta.draftKey);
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
      const base = valuesFromRecord(kind, rec);
      const initPengisi = initialPengisiSigner(user, rec.pengisi);
      setValues({
        ...base,
        pengisiNama: base.pengisiNama ?? initPengisi.name,
        pengisiUnit: base.pengisiUnit ?? initPengisi.unit,
        pengisiTtd: base.pengisiTtd ?? initPengisi.signatureDataUrl ?? '',
      });
      setFormError('');
      setDraftBannerVisible(false);
      setFormOpen(true);
    };

    const openExportReport = () =>
      onOpenPrintReport(buildPcraFrm021ArchiveReport(kind, filteredRecords, user.name));

    useImperativeHandle(ref, () => ({ openCreateModal, openExportReport }));

    const setValue = (key: string, value: string) =>
      setValues((prev) => ({ ...prev, [key]: value }));

    const handleCloseForm = () => {
      if (!editing && fingerprint !== initialFingerprint) writeFormDraft(meta.draftKey, values);
      setFormOpen(false);
    };

    const exportRecord = (rec: HseRecord) => {
      if (rec.pcraData?.frm021?.kind === kind) {
        onOpenPrintReport(buildSinglePcraFrm021Report(rec, user.name));
      } else if (kind === 'pcra-penilaian') {
        // Data Penilaian PCRA lama (evaluasi checklist) tetap diekspor
        // dengan format lamanya; data baru memakai formulir FRM 021.
        onOpenPrintReport(buildSinglePcraEvaluationReport(rec, user.name));
      } else if (kind === 'pcra-checklist') {
        onOpenPrintReport(buildSinglePcraDailyChecklistReport(rec, user.name));
      } else if (kind === 'pcra-monitoring') {
        onOpenPrintReport(buildSinglePcraMonitoringReport(rec, user.name));
      } else {
        onOpenPrintReport(buildSinglePcraFrm021Report(rec, user.name));
      }
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      if (!values.namaKegiatan?.trim()) return setFormError('Nama Kegiatan wajib diisi.');
      if (!values.lokasiKegiatan?.trim()) return setFormError('Lokasi Kegiatan (Area) wajib diisi.');
      if (!values.tanggalPelaksanaan) return setFormError('Tanggal Pelaksanaan wajib diisi.');
      const pengisiValue: PengisiSigner = {
        name: values.pengisiNama ?? '',
        unit: values.pengisiUnit ?? '',
        signatureDataUrl: values.pengisiTtd || undefined,
        username: user.username,
      };
      const pengisiError = validatePengisiSigner(pengisiValue, user);
      if (pengisiError) return setFormError(pengisiError);
      // PCRA wajib dilengkapi tanda tangannya: penandatangan contoh
      // (Kontraktor/HSE/FMS-User/Security) yang namanya terisi wajib
      // bertanda tangan, kecuali akun Unit HSE yang boleh simpan dulu.
      if (!isHseAccount(user)) {
        for (const signer of def.signers) {
          if (
            values[`signer_${signer.key}_nama`]?.trim() &&
            !values[`signer_${signer.key}_ttd`]
          ) {
            return setFormError(
              `Tanda tangan penandatangan ${signer.heading} wajib diisi sebelum simpan.`
            );
          }
        }
      }
      const followUp = needsFollowUp(kind, values);
      const payload: Record<string, unknown> = {
        moduleId: 'k3_konstruksi_renovasi',
        subCategory: def.subCategory,
        flowDetail: `HSE → Konstruksi dan Renovasi → ${def.displayTitle}`,
        title: `${def.displayTitle} — ${values.namaKegiatan.trim()} (${values.tanggalPelaksanaan})`,
        reportTitle: `${def.title} ${values.namaKegiatan.trim()} ${values.tanggalPelaksanaan}`,
        location: values.lokasiKegiatan.trim(),
        date: values.tanggalPelaksanaan,
        status: (followUp ? 'Perlu Tindak Lanjut' : 'Sesuai') as RecordStatus,
        riskLevel: followUp ? 'Sedang' : 'Rendah',
        pic: values.penanggungJawab?.trim() || user.name,
        pengisi: normalizePengisiSigner(pengisiValue, user),
        documentRef: 'FRM/MHG/K3/021-00',
        pcraData: {
          kind: meta.recordKind,
          projectName: values.namaKegiatan.trim(),
          contractorName: values.kontraktor?.trim() || undefined,
          frm021: { kind, values },
        },
      };
      setSubmitting(true);
      setFormError('');
      try {
        if (editing) {
          await onUpdateRecord(editing.id, payload);
        } else {
          await onCreateRecord(payload);
          clearFormDraft(meta.draftKey);
          setSavedDraft(null);
          setDraftBannerVisible(false);
        }
        setFormOpen(false);
        setEditing(null);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : `Gagal menyimpan ${def.displayTitle}.`);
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

    const renderInput = (
      key: string,
      type: string | undefined,
      options: string[] | undefined,
      placeholder?: string
    ) => {
      if (type === 'select' && options) {
        return (
          <select
            value={values[key] ?? ''}
            onChange={(e) => setValue(key, e.target.value)}
            className={inputCls}
          >
            <option value="">— Pilih —</option>
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        );
      }
      if (type === 'textarea') {
        return (
          <textarea
            value={values[key] ?? ''}
            onChange={(e) => setValue(key, e.target.value)}
            placeholder={placeholder}
            rows={3}
            className={`${inputCls} py-2`}
          />
        );
      }
      return (
        <input
          type={type === 'date' ? 'date' : type === 'number' ? 'number' : 'text'}
          value={values[key] ?? ''}
          onChange={(e) => setValue(key, e.target.value)}
          placeholder={placeholder}
          className={inputCls}
        />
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
            <h2 className="font-display text-sm sm:text-base font-bold">{def.displayTitle}</h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-sky-200/80' : 'text-[#0054A6]/90'}`}>
              {def.displaySubtitle}
              {def.intro ? ` ${def.intro}` : ''}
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
              <span>{meta.createLabel}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${subtleText}`}>Total {def.displayTitle}</span>
              <Icon className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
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
              {sectionRecords.filter((r) => r.status === 'Perlu Tindak Lanjut').length}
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
              idPrefix={`pcra-${kind}`}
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
                placeholder="Cari kegiatan, lokasi, petugas..."
                className={`min-h-[38px] pl-9 pr-3 rounded-lg border text-xs w-full lg:w-72 focus:outline-none ${inputCls}`}
              />
            </div>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRecords.length === 0 && (
              <p className={`px-4 py-8 text-center text-xs ${subtleText}`}>
                Belum ada data {def.displayTitle} pada filter ini.
              </p>
            )}
            {filteredRecords.map((rec) => (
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
                      {rec.status}
                    </span>
                  </p>
                  <p className={`text-[11px] mt-0.5 truncate ${subtleText}`}>
                    {rec.code} · {rec.date} · {rec.location} · {rec.pic}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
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
                    onClick={() => exportRecord(rec)}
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
            ))}
          </div>
        </div>

        {inspectRecord && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
            <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border p-5 ${cardSurface}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold">{inspectRecord.title}</h3>
                  <p className={`text-[11px] mt-0.5 ${subtleText}`}>
                    {inspectRecord.code} · {inspectRecord.date} · {inspectRecord.location} ·{' '}
                    {inspectRecord.pic} · {inspectRecord.status}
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
                {def.fields.map((field) => {
                  const val = inspectRecord.pcraData?.frm021?.values[field.key];
                  if (!val) return null;
                  return (
                    <p key={field.key} className="text-xs">
                      <span className="font-semibold">{field.label}:</span> {val}
                    </p>
                  );
                })}
                {inspectRecord.notes && (
                  <p className="text-xs">
                    <span className="font-semibold">Catatan:</span> {inspectRecord.notes}
                  </p>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => exportRecord(inspectRecord)}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" /> Pratinjau &amp; Export
                </button>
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
                        verifyNote.trim() || `Verifikasi ${def.displayTitle} oleh ${user.name}`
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
                <div>
                  <h3 className="text-sm font-bold">
                    {editing ? `Edit ${def.displayTitle}` : meta.createLabel}
                  </h3>
                  <p className={`text-[11px] mt-0.5 ${subtleText}`}>
                    {def.title} · FRM/MHG/K3/021-00
                    {editing ? ` · ${editing.code}` : ''}
                  </p>
                </div>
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
                <div className="mt-4">
                  <DraftResumeBanner
                    title={`Draf ${def.displayTitle} Belum Selesai`}
                    savedAt={savedDraft.savedAt}
                    detail={savedDraft.data.namaKegiatan || undefined}
                    onResume={() => {
                      setValues(savedDraft.data);
                      setInitialFingerprint(JSON.stringify(savedDraft.data));
                      resetDraftTouched();
                      setDraftBannerVisible(false);
                    }}
                    onDiscard={() => setDraftDiscardOpen(true)}
                  />
                </div>
              )}

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {def.fields.map((field) => (
                  <div key={field.key} className={field.type === 'textarea' ? 'sm:col-span-2' : ''}>
                    <label className={labelCls}>
                      {field.label}
                      {field.required ? ' *' : ''}
                    </label>
                    {renderInput(field.key, field.type, field.options)}
                  </div>
                ))}
              </div>

              {def.tables.map((table) => (
                <div key={table.id} className="mt-5">
                  {table.title && <h4 className="text-xs font-bold mb-2">{table.title}</h4>}
                  <div className="space-y-2">
                    {table.rows.map((row) => (
                      <div
                        key={row.no}
                        className="rounded-lg border border-slate-100 dark:border-slate-800 px-3 py-2.5"
                      >
                        <p className="text-xs">
                          <span className="font-semibold">{row.no}.</span> {row.label}
                        </p>
                        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {table.columns.map((col) => (
                            <div key={col.key}>
                              <label className={labelCls}>{col.label}</label>
                              {renderInput(
                                pcraFrm021CellKey(table.id, row.no, col.key),
                                col.type,
                                col.options
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="mt-5">
                <PengisiSignerField
                  user={user}
                  value={{
                    name: values.pengisiNama ?? '',
                    unit: values.pengisiUnit ?? '',
                    signatureDataUrl: values.pengisiTtd || undefined,
                    username: user.username,
                  }}
                  onChange={(next) =>
                    setValues((prev) => ({
                      ...prev,
                      pengisiNama: next.name,
                      pengisiUnit: next.unit,
                      pengisiTtd: next.signatureDataUrl ?? '',
                    }))
                  }
                />
              </div>

              <div className="mt-5">
                <h4 className="text-xs font-bold mb-2">Penandatangan</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {def.signers.map((signer) => (
                    <div key={signer.key} className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className={labelCls}>{signer.heading} — Nama</label>
                          {renderInput(`signer_${signer.key}_nama`, 'text', undefined)}
                        </div>
                        <div>
                          <label className={labelCls}>{signer.heading} — Tgl</label>
                          {renderInput(`signer_${signer.key}_tgl`, 'date', undefined)}
                        </div>
                      </div>
                      <div>
                        <label className={labelCls}>{signer.heading} — Tanda Tangan</label>
                        <SignaturePadField
                          value={values[`signer_${signer.key}_ttd`] || undefined}
                          onChange={(dataUrl) =>
                            setValue(`signer_${signer.key}_ttd`, dataUrl ?? '')
                          }
                          title={`Tanda Tangan ${signer.heading}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {def.notes && (
                <div className={`mt-4 text-[11px] ${subtleText}`}>
                  <p className="font-semibold">Catatan:</p>
                  {def.notes.map((note, i) => (
                    <p key={note}>
                      {i + 1}. {note}
                    </p>
                  ))}
                </div>
              )}

              {formError && <p className="mt-3 text-xs font-semibold text-red-600">{formError}</p>}
              <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan'}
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
          itemName={`Draf ${def.displayTitle}`}
          itemDetail="Draf yang belum selesai akan dihapus dari perangkat ini."
          onCancel={() => setDraftDiscardOpen(false)}
            onConfirm={() => {
              clearFormDraft(meta.draftKey);
              setSavedDraft(null);
              setDraftBannerVisible(false);
              setDraftDiscardOpen(false);
            }}
        />
      </div>
    );
  });
}

export const PcraPenilaianFrm021Section = createSection('pcra-penilaian');
export const PcraDailyChecklistFrm021Section = createSection('pcra-checklist');
export const PcraMonitoringFrm021Section = createSection('pcra-monitoring');
export const PcraHasilMonitoringSection = createSection('pcra-hasil-monitoring');
