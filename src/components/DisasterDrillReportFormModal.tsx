import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, Siren, X } from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  DISASTER_DRILL_CATEGORIES,
  DISASTER_LOCATIONS,
} from '../data/emergencyDisasterConfig';
import type {
  DisasterDrillActionPlan,
  DisasterDrillEvaluationEntry,
  DisasterDrillEvaluationValue,
  DisasterDrillReportPayload,
  HseRecord,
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
  DISASTER_DRILL_CONCLUSION_AREAS,
  DISASTER_DRILL_EVALUATION_AREAS,
  DISASTER_DRILL_EVALUATION_VALUES,
  DISASTER_DRILL_REPORT_FORM_CODE,
  DISASTER_DRILL_REPORT_SUBCATEGORY,
  countDisasterDrillEvaluation,
  disasterDrillReportNeedsFollowUp,
  emptyDisasterDrillReportPayload,
  normalizeDisasterDrillReportPayload,
} from '../utils/disasterDrillReportForm';
import type { ThemeMode } from '../utils/theme';

export interface DisasterDrillReportFormModalProps {
  /** 'bencana' (bawaan) atau 'kebakaran': pola isian/evaluasi yang sama. */
  variant?: 'bencana' | 'kebakaran';
  user: SessionUser;
  theme: ThemeMode;
  open: boolean;
  /** Record laporan drill yang diedit; null untuk buat baru. */
  editing: HseRecord | null;
  /** Kategori simulasi pilihan aplikasi (disimpan sebagai documentRef). */
  category: string;
  onCategoryChange?: (category: string) => void;
  onClose: () => void;
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
}

const DRAFT_KEY = 'mhkn_hse_disaster_drill_report_draft_v1';

interface DisasterDrillReportDraft {
  category: string;
  form: DisasterDrillReportPayload;
}

type TextKey =
  | 'tanggalSimulasi'
  | 'koordinatorSimulasi'
  | 'deskripsiSimulasi'
  | 'lokasi'
  | 'unitKerjaTerlibat'
  | 'estimasiMulai'
  | 'pukulMulai'
  | 'estimasiSelesai'
  | 'pukulSelesai'
  | 'tujuanUmum'
  | 'namaPetugasPencatat'
  | 'catatanPenting'
  | 'simpulanSingkat'
  | 'namaK3l'
  | 'namaKadeptFmsga'
  | 'namaHospitalDirector';

const EVALUATION_ACTIVE_CLASS: Record<string, string> = {
  'Ya, Lengkap': 'bg-[#00A651] text-white border-[#00A651]',
  Sebagian: 'bg-amber-500 text-white border-amber-500',
  Tidak: 'bg-red-600 text-white border-red-600',
  'N/A': 'bg-slate-500 text-white border-slate-500',
};

/**
 * Modal input Laporan Drill Emergency Bencana mengikuti isi/bentuk
 * formulir MHKN/K3/034/2025-00: Informasi Latar Belakang, Evaluasi
 * Simulasi 10 area inti, SIMPULAN DAN PERENCANAAN AKSI 7 area, dan
 * penandatangan. Draf otomatis hanya untuk buat baru (pola MCFA);
 * edit record tersimpan tidak memakai draf.
 */
const FIRE_DRILL_CATEGORIES = [
  'Laporan Fire Drill',
  'Simulasi Code Red',
  'Simulasi Code Purple',
  'Simulasi Evakuasi Kebakaran',
  'Praktik Penggunaan APAR',
  'Uji Hydrant Indoor & Tim Damkar Internal',
  'Uji Hydrant Outdoor & Tim Damkar Internal',
  'Simulasi Gabungan (Joint Drill Damkar)',
];

export function DisasterDrillReportFormModal({
  variant = 'bencana',
  user,
  theme,
  open,
  editing,
  category: categoryProp,
  onCategoryChange,
  onClose,
  onCreateRecord,
  onUpdateRecord,
}: DisasterDrillReportFormModalProps) {
  const isDark = theme === 'dark';
  const [form, setForm] = useState<DisasterDrillReportPayload>(() =>
    emptyDisasterDrillReportPayload(user.name)
  );
  const isFire = variant === 'kebakaran';
  const categoryOptions: string[] = isFire ? FIRE_DRILL_CATEGORIES : [...DISASTER_DRILL_CATEGORIES];
  const draftKey = isFire ? 'mhkn_hse_fire_drill_report_draft_v1' : DRAFT_KEY;
  const reportLabel = isFire ? 'Laporan Simulasi Kebakaran' : 'Laporan Drill Emergency Bencana';
  const [category, setCategory] = useState<string>(categoryProp);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedDraft, setSavedDraft] =
    useState<FormDraftEnvelope<DisasterDrillReportDraft> | null>(null);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');
  const initKeyRef = useRef<string | null>(null);

  const fingerprint = JSON.stringify({ category, form });
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<DisasterDrillReportDraft>({
    key: draftKey,
    enabled: open && !editing && !draftBannerVisible,
    fingerprint,
    initialFingerprint,
    buildDraft: () => ({ category, form }),
    onSaved: (savedAt) => setSavedDraft({ savedAt, data: { category, form } }),
  });

  // Inisialisasi sekali setiap modal dibuka (buat baru / edit record lain).
  useEffect(() => {
    if (!open) {
      initKeyRef.current = null;
      return;
    }
    const key = editing ? `edit:${editing.id}` : 'new';
    if (initKeyRef.current === key) return;
    initKeyRef.current = key;
    resetDraftTouched();
    setFormError('');
    setSubmitting(false);
    if (editing) {
      const next = normalizeDisasterDrillReportPayload(
        editing.disasterDrillReportData,
        user.name
      );
      const editingCategory =
        editing.documentRef && categoryOptions.includes(editing.documentRef)
          ? editing.documentRef
          : categoryProp;
      setForm(next);
      setCategory(editingCategory);
      setInitialFingerprint(JSON.stringify({ category: editingCategory, form: next }));
      setDraftBannerVisible(false);
      return;
    }
    const next = emptyDisasterDrillReportPayload(user.name);
    setForm(next);
    setCategory(categoryProp);
    const fp = JSON.stringify({ category: categoryProp, form: next });
    setInitialFingerprint(fp);
    const existing = readFormDraft<DisasterDrillReportDraft>(draftKey);
    if (existing && JSON.stringify(existing.data) !== fp) {
      setSavedDraft(existing);
      setDraftBannerVisible(true);
    } else {
      setSavedDraft(null);
      setDraftBannerVisible(false);
    }
    // categoryProp hanya dibaca saat modal dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, user.name]);

  if (!open) return null;

  const counts = countDisasterDrillEvaluation(form.evaluasi);

  const setText = (key: TextKey, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setCategoryAndNotify = (next: string) => {
    setCategory(next);
    onCategoryChange?.(next);
  };

  const setEvaluation = (itemId: string, patch: Partial<DisasterDrillEvaluationEntry>) =>
    setForm((prev) => {
      const current = prev.evaluasi[itemId] as DisasterDrillEvaluationEntry | undefined;
      return {
        ...prev,
        evaluasi: {
          ...prev.evaluasi,
          [itemId]: { ...(current ?? { value: '', keterangan: '' }), ...patch },
        },
      };
    });

  const setActionPlan = (areaId: string, patch: Partial<DisasterDrillActionPlan>) =>
    setForm((prev) => {
      const current = prev.rencanaAksi[areaId] as DisasterDrillActionPlan | undefined;
      return {
        ...prev,
        rencanaAksi: {
          ...prev.rencanaAksi,
          [areaId]: {
            ...(current ?? { isu: '', rencana: '', pic: '', deadline: '', keterangan: '' }),
            ...patch,
          },
        },
      };
    });

  const handleClose = () => {
    if (!editing && fingerprint !== initialFingerprint) {
      writeFormDraft<DisasterDrillReportDraft>(draftKey, { category, form });
    }
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.tanggalSimulasi) {
      setFormError('Tanggal simulasi wajib diisi.');
      return;
    }
    if (!form.lokasi.trim()) {
      setFormError('Lokasi wajib diisi.');
      return;
    }
    const needsFollowUp = disasterDrillReportNeedsFollowUp(form);
    const lokasi = form.lokasi.trim();
    const payload: Record<string, unknown> = {
      moduleId: isFire ? 'k3_proteksi_kebakaran' : 'k3_kedaruratan_bencana',
      subCategory: isFire ? 'Laporan Simulasi Kebakaran' : DISASTER_DRILL_REPORT_SUBCATEGORY,
      flowDetail: category,
      title: `${reportLabel} — ${lokasi}`,
      reportTitle: isFire
        ? `${reportLabel} — ${lokasi}`
        : `${reportLabel} (${DISASTER_DRILL_REPORT_FORM_CODE}) — ${lokasi}`,
      location: lokasi,
      date: form.tanggalSimulasi,
      pic: form.koordinatorSimulasi.trim() || user.name,
      documentRef: category,
      assigneeUnit: 'QR',
      riskLevel: needsFollowUp ? 'Sedang' : 'Rendah',
      status: (needsFollowUp ? 'Perlu Tindak Lanjut' : 'Selesai') as RecordStatus,
      notes: form.simpulanSingkat,
      disasterDrillReportData: { ...form, lokasi },
    };
    setSubmitting(true);
    setFormError('');
    try {
      if (editing) {
        await onUpdateRecord(editing.id, payload);
      } else {
        await onCreateRecord(payload);
        clearFormDraft(draftKey);
        setSavedDraft(null);
        setDraftBannerVisible(false);
      }
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : `Gagal menyimpan ${reportLabel.toLowerCase()}.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputSurface = isDark
    ? 'bg-slate-900/90 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-[#00A651]'
    : 'bg-white border-[#CBDCEB] text-slate-900 placeholder:text-slate-400 focus:border-[#0054A6]';
  const inputCls = `w-full min-h-[40px] px-3 rounded-lg border text-xs focus:outline-none ${inputSurface}`;
  const labelCls = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';
  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';

  const sectionTitle = (text: string) => (
    <h4 className="mt-2 rounded-lg bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 px-3 py-2 text-xs font-bold text-[#003B73] dark:text-sky-200">
      {text}
    </h4>
  );

  const textField = (
    label: string,
    key: TextKey,
    opts: { type?: string; placeholder?: string; required?: boolean; list?: string } = {}
  ) => (
    <div>
      <label className={labelCls}>
        {label}
        {opts.required ? ' *' : ''}
      </label>
      <input
        type={opts.type ?? 'text'}
        value={String(form[key] ?? '')}
        onChange={(e) => setText(key, e.target.value)}
        placeholder={opts.placeholder}
        list={opts.list}
        className={inputCls}
      />
    </div>
  );

  const areaField = (label: string, key: TextKey, rows = 3) => (
    <div className="sm:col-span-2">
      <label className={labelCls}>{label}</label>
      <textarea
        value={String(form[key] ?? '')}
        onChange={(e) => setText(key, e.target.value)}
        rows={rows}
        className={`${inputCls} py-2`}
      />
    </div>
  );

  const choiceField = (
    label: string,
    value: string,
    options: string[],
    onChange: (value: string) => void
  ) => (
    <div>
      <span className={labelCls}>{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = value === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(active ? '' : opt)}
              className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                active
                  ? 'bg-[#0054A6] text-white border-[#0054A6]'
                  : isDark
                    ? 'bg-slate-900 border-slate-700 text-slate-300'
                    : 'bg-white border-[#CBDCEB] text-slate-700'
              }`}
            >
              {active ? '☑ ' : '☐ '}
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Formulir ${reportLabel}`}
    >
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 inline-flex items-center gap-1.5">
              <Siren className="w-3.5 h-3.5" />
              {isFire ? `${DISASTER_DRILL_REPORT_FORM_CODE} · Laporan Simulasi Kebakaran` : `${DISASTER_DRILL_REPORT_FORM_CODE} · ${DISASTER_DRILL_REPORT_SUBCATEGORY}`}
            </p>
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              {editing ? 'Edit ' : 'Isi '}{reportLabel}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup formulir"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
          {draftBannerVisible && savedDraft && !editing && (
            <DraftResumeBanner
              title={`Draf ${reportLabel} Belum Selesai`}
              savedAt={savedDraft.savedAt}
              detail={`${savedDraft.data.form.lokasi || '-'} · ${savedDraft.data.category}.`}
              onResume={() => {
                const resumedForm = normalizeDisasterDrillReportPayload(
                  savedDraft.data.form,
                  user.name
                );
                const resumedCategory = categoryOptions.includes(savedDraft.data.category)
                  ? savedDraft.data.category
                  : categoryProp;
                setForm(resumedForm);
                setCategory(resumedCategory);
                setInitialFingerprint(
                  JSON.stringify({ category: resumedCategory, form: resumedForm })
                );
                resetDraftTouched();
                setDraftSavedAt(savedDraft.savedAt);
                setDraftBannerVisible(false);
              }}
              onDiscard={() => setDraftDiscardOpen(true)}
            />
          )}
          {formError && (
            <p className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </p>
          )}

          {sectionTitle('Informasi Latar Belakang')}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Kategori Simulasi (pilihan aplikasi) *</label>
              <select
                value={category}
                onChange={(e) =>
                  setCategoryAndNotify(e.target.value)
                }
                className={inputCls}
              >
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            {textField('Tanggal simulasi', 'tanggalSimulasi', {
              type: 'date',
              required: true,
            })}
            {textField('Koordinator simulasi', 'koordinatorSimulasi')}
            {choiceField('Tipe simulasi', form.tipeSimulasi, ['Aktual', 'Simulasi'], (v) =>
              setForm((prev) => ({
                ...prev,
                tipeSimulasi: v as DisasterDrillReportPayload['tipeSimulasi'],
              }))
            )}
            <div className="hidden sm:block" />
            {areaField('Deskripsi simulasi', 'deskripsiSimulasi', 2)}
            {choiceField(
              'Melibatkan komunitas secara luas',
              form.melibatkanKomunitas,
              ['Ya', 'Tidak'],
              (v) =>
                setForm((prev) => ({
                  ...prev,
                  melibatkanKomunitas:
                    v as DisasterDrillReportPayload['melibatkanKomunitas'],
                }))
            )}
            {choiceField(
              'Melibatkan pimpinan-pimpinan tertinggi',
              form.melibatkanPimpinan,
              ['Ya', 'Tidak'],
              (v) =>
                setForm((prev) => ({
                  ...prev,
                  melibatkanPimpinan: v as DisasterDrillReportPayload['melibatkanPimpinan'],
                }))
            )}
            {textField('Lokasi', 'lokasi', { required: true, list: 'drill-report-locs' })}
            <datalist id="drill-report-locs">
              {DISASTER_LOCATIONS.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>
            {textField('Unit kerja yang terlibat', 'unitKerjaTerlibat')}
            {textField('Estimasi waktu mulai simulasi', 'estimasiMulai', {
              placeholder: 'Contoh: 09.00 WIB',
            })}
            {textField('Simulasi dimulai pukul', 'pukulMulai', { type: 'time' })}
            {textField('Estimasi waktu selesai simulasi', 'estimasiSelesai', {
              placeholder: 'Contoh: 11.00 WIB',
            })}
            {textField('Simulasi selesai pukul', 'pukulSelesai', { type: 'time' })}
            {areaField('Tujuan umum simulasi', 'tujuanUmum', 2)}
            {textField('Nama petugas pencatat', 'namaPetugasPencatat')}
            <div className="hidden sm:block" />
            {areaField('Catatan-catatan penting', 'catatanPenting', 2)}
          </div>

          {sectionTitle('Evaluasi Simulasi')}
          <p className={`text-xs ${subtleText}`}>
            Ya, Lengkap {counts.yaLengkap}/{counts.total} butir · Sebagian {counts.sebagian}{' '}
            · Tidak {counts.tidak} · N/A {counts.na} · Belum diisi {counts.belumDiisi}
          </p>
          <div className="space-y-3">
            {DISASTER_DRILL_EVALUATION_AREAS.map((area) => {
              const areaYa = area.items.filter(
                (item) => form.evaluasi[item.id]?.value === 'Ya, Lengkap'
              ).length;
              return (
                <div
                  key={area.id}
                  className={`rounded-xl border overflow-hidden ${
                    isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
                  }`}
                >
                  <div
                    className={`px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                      isDark ? 'bg-slate-900/70' : 'bg-[#F4F9FD]'
                    }`}
                  >
                    <h5 className="text-xs font-bold text-[#003B73] dark:text-sky-200">
                      {area.label}
                    </h5>
                    <span className={`font-mono text-[11px] tabular-nums ${subtleText}`}>
                      {areaYa}/{area.items.length} Ya, Lengkap
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {area.items.map((item) => {
                      const entry = form.evaluasi[item.id] ?? {
                        value: '' as DisasterDrillEvaluationValue,
                        keterangan: '',
                      };
                      return (
                        <div key={item.id} className="px-3.5 py-2.5 space-y-2">
                          <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                            {item.label}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {DISASTER_DRILL_EVALUATION_VALUES.map((value) => {
                              const active = entry.value === value;
                              return (
                                <button
                                  key={value}
                                  type="button"
                                  onClick={() =>
                                    setEvaluation(item.id, {
                                      value: active ? '' : value,
                                    })
                                  }
                                  className={`min-h-[32px] px-2.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                                    active
                                      ? EVALUATION_ACTIVE_CLASS[value]
                                      : isDark
                                        ? 'bg-slate-900 border-slate-700 text-slate-300'
                                        : 'bg-white border-[#CBDCEB] text-slate-700'
                                  }`}
                                >
                                  {active ? '☑ ' : '☐ '}
                                  {value}
                                </button>
                              );
                            })}
                            <input
                              type="text"
                              value={entry.keterangan}
                              onChange={(e) =>
                                setEvaluation(item.id, { keterangan: e.target.value })
                              }
                              placeholder="Keterangan"
                              aria-label={`Keterangan ${item.label}`}
                              className={`flex-1 min-w-[170px] min-h-[32px] px-2.5 rounded-md border text-xs focus:outline-none ${inputSurface}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {sectionTitle('SIMPULAN DAN PERENCANAAN AKSI')}
          <div>
            <label className={labelCls}>Simpulan singkat dari simulasi kedaruratan</label>
            <textarea
              value={form.simpulanSingkat}
              onChange={(e) => setText('simpulanSingkat', e.target.value)}
              rows={3}
              className={`${inputCls} py-2`}
            />
          </div>
          <div className="space-y-3">
            {DISASTER_DRILL_CONCLUSION_AREAS.map((area) => {
              const plan = form.rencanaAksi[area.id] ?? {
                isu: '',
                rencana: '',
                pic: '',
                deadline: '',
                keterangan: '',
              };
              return (
                <div
                  key={area.id}
                  className={`rounded-xl border overflow-hidden ${
                    isDark ? 'border-slate-800' : 'border-[#DCE7F3]'
                  }`}
                >
                  <div
                    className={`px-3.5 py-2.5 ${isDark ? 'bg-slate-900/70' : 'bg-[#F4F9FD]'}`}
                  >
                    <h5 className="text-xs font-bold text-[#003B73] dark:text-sky-200">
                      {area.label}
                    </h5>
                  </div>
                  <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Isu / Konklusi</label>
                      <textarea
                        value={plan.isu}
                        onChange={(e) => setActionPlan(area.id, { isu: e.target.value })}
                        rows={2}
                        className={`${inputCls} py-2`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Rencana Tindak Lanjut</label>
                      <textarea
                        value={plan.rencana}
                        onChange={(e) =>
                          setActionPlan(area.id, { rencana: e.target.value })
                        }
                        rows={2}
                        className={`${inputCls} py-2`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>PIC</label>
                      <input
                        type="text"
                        value={plan.pic}
                        onChange={(e) => setActionPlan(area.id, { pic: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Deadline</label>
                      <input
                        type="date"
                        value={plan.deadline}
                        onChange={(e) =>
                          setActionPlan(area.id, { deadline: e.target.value })
                        }
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Keterangan</label>
                      <input
                        type="text"
                        value={plan.keterangan}
                        onChange={(e) =>
                          setActionPlan(area.id, { keterangan: e.target.value })
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {sectionTitle('Penandatangan')}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {textField('Pembuat Laporan — K3L (nama)', 'namaK3l')}
            {textField('Mengetahui — Kadept FMS-GA (nama)', 'namaKadeptFmsga')}
            {textField('Mengetahui — Hospital Director (nama)', 'namaHospitalDirector')}
          </div>

          {!editing && <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Siren className="w-4 h-4" />
              {submitting
                ? 'Menyimpan...'
                : editing
                  ? 'Simpan Perubahan'
                  : 'Simpan Laporan Drill'}
            </button>
          </div>
        </form>
      </div>

      <ConfirmDeleteModal
        open={draftDiscardOpen}
        itemName={`Draf ${reportLabel}`}
        itemDetail="Isian draf yang tersimpan otomatis di perangkat ini akan dihapus."
        onCancel={() => setDraftDiscardOpen(false)}
        onConfirm={() => {
          clearFormDraft(draftKey);
          setSavedDraft(null);
          setDraftBannerVisible(false);
          setDraftDiscardOpen(false);
        }}
      />
    </div>
  );
}
