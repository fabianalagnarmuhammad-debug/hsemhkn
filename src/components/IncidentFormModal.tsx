import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import { CalendarClock, FileUp, Paperclip, Send, Trash2, X } from 'lucide-react';
import { HOSPITAL_LOCATIONS } from '../data/flowchartCatalog';
import type {
  B3EventKind,
  B3MaterialForm,
  B3SpillFormData,
  IncidentCategory,
  IncidentFirstReporterType,
  IncidentOfficerImpact,
  IncidentReportType,
  IncidentWorkScope,
  NeedlestickBloodCheckData,
  ReportAttachment,
  RiskLevel,
  SessionUser,
  VictimStatusGroup,
  WorkAccidentFormData,
} from '../types/hse';
import {
  B3_EVENT_KIND_OPTIONS,
  B3_MATERIAL_OPTIONS,
  B3_SPILL_DOC_CODE,
  INCIDENT_TYPES_ORDER,
  INCIDENT_TYPE_CATALOG,
  buildB3SummaryTitle,
  computeThreeMonthFollowUpDate,
  createDefaultBloodCheckData,
  createEmptyB3SpillForm,
} from '../utils/incidentWorkflow';
import {
  FIRST_REPORTER_OPTIONS,
  INCIDENT_WORK_SCOPE_OPTIONS,
  KARYAWAN_TETAP_OPTIONS,
  KARYAWAN_TIDAK_TETAP_OPTIONS,
  OFFICER_IMPACT_OPTIONS,
  WORK_ACCIDENT_DOC_CODE,
  buildIncidentSummaryTitle,
  createEmptyWorkAccidentForm,
  formatIndonesianDateShort,
  mapOfficerImpactToSeverity,
} from '../utils/workAccidentForm';
import { DigitalSignatureField } from './DigitalSignaturePad';
import { K3Emblem } from './K3Emblem';
import { MayapadaLogo } from './MayapadaLogo';

interface IncidentFormModalProps {
  open: boolean;
  user: SessionUser;
  customLogoUrl?: string | null;
  defaultIncidentType?: IncidentReportType;
  onClose: () => void;
  onSubmit: (payload: {
    incidentType?: IncidentReportType;
    reportTitle?: string;
    title: string;
    category: IncidentCategory;
    severity: RiskLevel;
    location: string;
    unitPelapor: string;
    reporterName?: string;
    occurredAt?: string;
    description: string;
    immediateAction: string;
    affectedPerson: string;
    formData?: WorkAccidentFormData;
    b3FormData?: B3SpillFormData;
    bloodCheck?: NeedlestickBloodCheckData;
    sourceChannel: 'Web Portal' | 'Mobile Lapangan';
    attachment?: ReportAttachment;
    checklist: { id: string; label: string; checked: boolean }[];
  }) => Promise<void>;
}

// ===== Draf otomatis pelaporan insiden (localStorage) =====
// Pengisian laporan insiden sering terputus di lapangan; draf disimpan
// setiap perubahan agar seluruh isian ketiga jenis laporan (umum,
// tertusuk jarum, tumpahan B3), cek darah, kategori/keparahan, lampiran,
// dan tanda tangan digital dapat dilanjutkan persis seperti terakhir
// bila modal tertutup atau halaman terputus di tengah pengisian.
const INCIDENT_DRAFT_KEY = 'mhkn_hse_insiden_draft_v1';

interface IncidentDraftData {
  incidentType: IncidentReportType;
  form: WorkAccidentFormData;
  b3Form: B3SpillFormData;
  bloodCheck: NeedlestickBloodCheckData;
  category: IncidentCategory;
  severity: RiskLevel;
  attachment: ReportAttachment | null;
  activeSheet: 'page1' | 'page2';
}

function slimIncidentDraft(data: IncidentDraftData): IncidentDraftData {
  return {
    ...data,
    attachment: null,
    form: {
      ...data.form,
      pembuatLaporanTtd: '',
      penerimaLaporanTtd: '',
      diketahuiOlehTtd: undefined,
      ppiTtd: undefined,
      qrmTtd: undefined,
    },
    b3Form: {
      ...data.b3Form,
      pembuatTtd: '',
      atasanTtd: '',
      penerimaTtd: '',
      kepalaUnitHseTtd: undefined,
      kepalaUnitQrmTtd: undefined,
      ppiTtd: undefined,
      qrmTtd: undefined,
    },
    bloodCheck: {
      ...data.bloodCheck,
      initialLabAttachment: undefined,
      rounds: data.bloodCheck.rounds?.map((round) => ({ ...round, labAttachment: undefined })),
    },
  };
}

const inputLineClass =
  'w-full h-9 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6] dark:focus:border-sky-400 transition-colors';

const textareaClass =
  'w-full p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6] dark:focus:border-sky-400 transition-colors resize-y';

export function IncidentFormModal({
  open,
  user,
  customLogoUrl,
  defaultIncidentType = 'umum',
  onClose,
  onSubmit,
}: IncidentFormModalProps) {
  // Ruang lingkup QR/PPI: hanya Insiden Tertusuk Jarum.
  const tertusukOnly = user.accessRole === 'qr' || user.accessRole === 'ppi';
  const [incidentType, setIncidentType] = useState<IncidentReportType>(
    tertusukOnly ? 'tertusuk_jarum' : defaultIncidentType
  );
  const [form, setForm] = useState<WorkAccidentFormData>(() => createEmptyWorkAccidentForm(user));
  const [b3Form, setB3Form] = useState<B3SpillFormData>(() => createEmptyB3SpillForm(user));
  const [bloodCheck, setBloodCheck] = useState<NeedlestickBloodCheckData>(() =>
    createDefaultBloodCheckData()
  );
  const [category, setCategory] = useState<IncidentCategory>('Kecelakaan Kerja (KAK)');
  const [severity, setSeverity] = useState<RiskLevel>('Sedang');
  const [attachment, setAttachment] = useState<ReportAttachment | null>(null);
  const [activeSheet, setActiveSheet] = useState<'page1' | 'page2'>('page1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Draf otomatis pelaporan insiden berjalan
  const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<IncidentDraftData> | null>(
    () => readFormDraft<IncidentDraftData>(INCIDENT_DRAFT_KEY)
  );
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
  const [initialFingerprint, setInitialFingerprint] = useState('');

  const page1Ref = useRef<HTMLDivElement | null>(null);
  const page2Ref = useRef<HTMLDivElement | null>(null);

  // ===== Draf otomatis pelaporan insiden =====
  const draftFingerprint = useMemo(
    () =>
      JSON.stringify({
        incidentType,
        form,
        b3Form,
        bloodCheck,
        category,
        severity,
        attachment,
      }),
    [incidentType, form, b3Form, bloodCheck, category, severity, attachment]
  );
  const {
    savedAt: draftSavedAt,
    warning: draftWarning,
    resetTouched: resetDraftTouched,
    setSavedAt: setDraftSavedAt,
  } = useFormDraftAutosave<IncidentDraftData>({
    key: INCIDENT_DRAFT_KEY,
    // Selama banner draf tampil, autosave ditahan agar draf lama tidak
    // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
    enabled: open && !draftBannerVisible,
    fingerprint: draftFingerprint,
    initialFingerprint,
    buildDraft: () => ({
      incidentType,
      form,
      b3Form,
      bloodCheck,
      category,
      severity,
      attachment,
      activeSheet,
    }),
    slim: slimIncidentDraft,
    onSaved: (savedAt, photosDropped) =>
      setSavedDraft({
        savedAt,
        photosDropped,
        data: { incidentType, form, b3Form, bloodCheck, category, severity, attachment, activeSheet },
      }),
  });

  const resumeDraft = () => {
    if (!savedDraft) return;
    const draft = savedDraft.data;
    setIncidentType(tertusukOnly ? 'tertusuk_jarum' : draft.incidentType);
    if (user.accessRole === 'tamu') {
      // Draf lama dapat berisi bawaan "Tamu" yang menjebak.
      const clean = (v: string) =>
        v.trim().toLowerCase() === 'tamu' || v.trim() === 'Tamu (tanpa login)' ? '' : v;
      setForm({
        ...draft.form,
        pembuatLaporanNama: clean(draft.form.pembuatLaporanNama),
        pembuatLaporanTtd: clean(draft.form.pembuatLaporanTtd),
        unitKerjaBagian: clean(draft.form.unitKerjaBagian),
      });
      setB3Form({
        ...draft.b3Form,
        namaPelapor: clean(draft.b3Form.namaPelapor),
        departemenUnit: clean(draft.b3Form.departemenUnit),
        pembuatNama: clean(draft.b3Form.pembuatNama),
        pembuatTtd: clean(draft.b3Form.pembuatTtd),
      });
    } else {
      setForm(draft.form);
      setB3Form(draft.b3Form);
    }
    setBloodCheck(draft.bloodCheck);
    setCategory(draft.category);
    setSeverity(draft.severity);
    setAttachment(draft.attachment);
    setActiveSheet(draft.activeSheet);
    setInitialFingerprint(
      JSON.stringify({
        incidentType: draft.incidentType,
        form: draft.form,
        b3Form: draft.b3Form,
        bloodCheck: draft.bloodCheck,
        category: draft.category,
        severity: draft.severity,
        attachment: draft.attachment,
      })
    );
    resetDraftTouched();
    setDraftSavedAt(savedDraft.savedAt);
    setDraftBannerVisible(false);
    setError(null);
  };

  const discardDraft = () => {
    clearFormDraft(INCIDENT_DRAFT_KEY);
    setSavedDraft(null);
    setDraftBannerVisible(false);
    setDraftDiscardOpen(false);
  };

  useEffect(() => {
    if (open) {
      const freshForm = createEmptyWorkAccidentForm(user);
      const freshB3 = createEmptyB3SpillForm(user);
      const freshBloodCheck = createDefaultBloodCheckData(freshForm.tanggalKejadian);
      // QR/PPI hanya Tertusuk Jarum: form langsung terbuka sebagai
      // Tertusuk Jarum, bukan Insiden Umum (temuan uji 2026-12-29).
      const initialType = tertusukOnly ? 'tertusuk_jarum' : defaultIncidentType;
      const freshSeverity =
        initialType === 'tertusuk_jarum'
          ? 'Tinggi'
          : mapOfficerImpactToSeverity(freshForm.akibatPetugas);
      setIncidentType(initialType);
      setForm(freshForm);
      setB3Form(freshB3);
      setBloodCheck(freshBloodCheck);
      setCategory('Kecelakaan Kerja (KAK)');
      setSeverity(freshSeverity);
      setAttachment(null);
      setError(null);
      setActiveSheet('page1');
      resetDraftTouched();
      setInitialFingerprint(
        JSON.stringify({
          incidentType: initialType,
          form: freshForm,
          b3Form: freshB3,
          bloodCheck: freshBloodCheck,
          category: 'Kecelakaan Kerja (KAK)',
          severity: freshSeverity,
          attachment: null,
        })
      );
      const existingDraft = readFormDraft<IncidentDraftData>(INCIDENT_DRAFT_KEY);
      setSavedDraft(existingDraft);
      setDraftBannerVisible(Boolean(existingDraft));
    }
    // resetDraftTouched stabil secara perilaku (hanya mengosongkan penanda sentuh)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user, defaultIncidentType]);

  if (!open) return null;

  const activeTypeMeta = INCIDENT_TYPE_CATALOG[incidentType];

  const handleSwitchType = (nextType: IncidentReportType) => {
    if (tertusukOnly && nextType !== 'tertusuk_jarum') return;
    setIncidentType(nextType);
    setError(null);
    if (nextType === 'tertusuk_jarum') {
      setSeverity('Tinggi');
      setCategory('Kecelakaan Kerja (KAK)');
      setBloodCheck((prev) => ({
        ...prev,
        initialCheckDate: prev.initialCheckDate || form.tanggalKejadian,
        followUpDueDate: computeThreeMonthFollowUpDate(
          prev.initialCheckDate || form.tanggalKejadian
        ),
      }));
    } else if (nextType === 'tumpahan_b3') {
      setSeverity(b3Form.mengenaiSeseorang === 'Ya' ? 'Tinggi' : 'Sedang');
      setCategory('Kecelakaan Kerja (KAK)');
    } else {
      setSeverity(mapOfficerImpactToSeverity(form.akibatPetugas));
    }
  };

  const updateField = <K extends keyof WorkAccidentFormData>(
    key: K,
    value: WorkAccidentFormData[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === 'tanggalKejadian' && typeof value === 'string' && value) {
      setBloodCheck((prev) => ({
        ...prev,
        initialCheckDate: prev.initialCheckDone ? prev.initialCheckDate : value,
        followUpDueDate: computeThreeMonthFollowUpDate(value),
      }));
    }
  };

  const updateB3Field = <K extends keyof B3SpillFormData>(key: K, value: B3SpillFormData[K]) => {
    setB3Form((prev) => ({ ...prev, [key]: value }));
    if (key === 'mengenaiSeseorang') {
      setSeverity(value === 'Ya' ? 'Tinggi' : 'Sedang');
    }
  };

  const toggleB3Material = (mat: B3MaterialForm) => {
    setB3Form((prev) => {
      const exists = prev.jenisB3.includes(mat);
      return {
        ...prev,
        jenisB3: exists ? prev.jenisB3.filter((m) => m !== mat) : [...prev.jenisB3, mat],
      };
    });
  };

  const toggleB3EventKind = (kind: B3EventKind) => {
    setB3Form((prev) => {
      const exists = prev.jenisKejadian.includes(kind);
      return {
        ...prev,
        jenisKejadian: exists
          ? prev.jenisKejadian.filter((k) => k !== kind)
          : [...prev.jenisKejadian, kind],
      };
    });
  };

  const selectVictimStatus = (group: VictimStatusGroup, detail: string) => {
    setForm((prev) => ({
      ...prev,
      statusKorbanGroup: group,
      statusKorbanDetail: detail,
      statusKorbanLainnya: detail === 'Lain-lain' ? prev.statusKorbanLainnya : '',
    }));
  };

  const handleImpactChange = (impact: IncidentOfficerImpact) => {
    updateField('akibatPetugas', impact);
    setSeverity(
      incidentType === 'tertusuk_jarum' && impact === 'Cedera ringan'
        ? 'Tinggi'
        : mapOfficerImpactToSeverity(impact)
    );
  };

  const scrollToSheet = (sheet: 'page1' | 'page2') => {
    setActiveSheet(sheet);
    const target = sheet === 'page1' ? page1Ref.current : page2Ref.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Ukuran lampiran maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
      setAttachment({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
        dataUrl: file.type.startsWith('image/') ? dataUrl : undefined,
      });
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Tamu tanpa login: nama pelapor + unit wajib diisi sendiri,
    // tidak boleh terisi otomatis sebagai "Tamu".
    if (user.accessRole === 'tamu') {
      const nama =
        incidentType === 'tumpahan_b3'
          ? b3Form.namaPelapor.trim()
          : form.pembuatLaporanNama.trim() || form.nama.trim();
      const unit =
        incidentType === 'tumpahan_b3'
          ? b3Form.departemenUnit.trim()
          : form.unitKerjaBagian.trim();
      if (
        !nama ||
        nama.toLowerCase() === 'tamu' ||
        !unit ||
        unit === 'Tamu (tanpa login)'
      ) {
        setError(
          'Nama pelapor dan unit wajib diisi dengan nama dan unit Anda sendiri untuk laporan tanpa login.'
        );
        return;
      }
    }

    if (incidentType === 'tumpahan_b3') {
      if (!b3Form.namaPelapor.trim()) {
        setError('Nama pelapor pada bagian Data Pelapor wajib diisi.');
        return;
      }
      if (!b3Form.lokasi.trim() || !b3Form.namaB3Limbah.trim()) {
        setError('Lokasi kejadian dan Nama B3/Limbah B3 wajib diisi.');
        return;
      }
      if (!b3Form.kronologis.trim()) {
        setError('Kronologis kejadian tumpahan/paparan B3 wajib diisi.');
        return;
      }

      const occurredIso =
        b3Form.tanggal && b3Form.jam
          ? new Date(`${b3Form.tanggal}T${b3Form.jam}:00`).toISOString()
          : b3Form.tanggal
            ? new Date(`${b3Form.tanggal}T08:00:00`).toISOString()
            : new Date().toISOString();

      const finalB3: B3SpillFormData = {
        ...b3Form,
        docCode: B3_SPILL_DOC_CODE,
        pembuatNama: b3Form.pembuatNama.trim() || b3Form.namaPelapor.trim(),
        pembuatTanggal: b3Form.pembuatTanggal || b3Form.tanggal,
      };
      const summaryTitle = buildB3SummaryTitle(finalB3);

      setSubmitting(true);
      try {
        await onSubmit({
          incidentType: 'tumpahan_b3',
          reportTitle: `Formulir Laporan Kejadian Tumpahan / Paparan B3 — ${finalB3.namaB3Limbah.trim()}`,
          title: summaryTitle,
          category,
          severity,
          location: finalB3.lokasi.trim(),
          unitPelapor: finalB3.departemenUnit.trim() || user.department,
          reporterName: finalB3.namaPelapor.trim(),
          occurredAt: Number.isNaN(new Date(occurredIso).getTime())
            ? new Date().toISOString()
            : occurredIso,
          description: finalB3.kronologis.trim(),
          immediateAction:
            finalB3.penangananKejadian.trim() || 'Penanganan tumpahan B3 menggunakan spill kit & APD.',
          affectedPerson: finalB3.mengenaiSeseorang === 'Ya' ? finalB3.namaPelapor.trim() : '',
          b3FormData: finalB3,
          sourceChannel: window.innerWidth < 768 ? 'Mobile Lapangan' : 'Web Portal',
          attachment: attachment ?? undefined,
          checklist: [
            {
              id: 'b3-1',
              label: `Identifikasi B3 (${finalB3.namaB3Limbah.trim()} · ${finalB3.jenisB3.join('/') || '-'}) & jenis kejadian (${finalB3.jenisKejadian.join(', ') || '-'})`,
              checked: true,
            },
            {
              id: 'b3-2',
              label: 'Penanganan kejadian (Spill Kit & APD lengkap) terdokumentasi',
              checked: Boolean(finalB3.penangananKejadian.trim()),
            },
            {
              id: 'b3-3',
              label: 'Status Merah — Menunggu verifikasi & investigasi Unit HSE',
              checked: true,
            },
          ],
        });
        clearFormDraft(INCIDENT_DRAFT_KEY);
        setSavedDraft(null);
        setDraftBannerVisible(false);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal mengirim laporan tumpahan B3.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Insiden Umum OR Insiden Tertusuk Jarum -> MHKN/K3/026/2024/01
    if (!form.nama.trim()) {
      setError('Nama korban pada Bagian I (Data Umum) wajib diisi.');
      scrollToSheet('page1');
      return;
    }
    if (!form.lokasiKejadian.trim()) {
      setError('Lokasi kejadian kecelakaan (No. 2) wajib diisi.');
      scrollToSheet('page1');
      return;
    }
    if (!form.kronologis.trim()) {
      setError('Kronologis insiden/kecelakaan kerja (No. 5) wajib diisi.');
      scrollToSheet('page2');
      return;
    }

    const occurredIso =
      form.tanggalKejadian && form.jamKejadian
        ? new Date(`${form.tanggalKejadian}T${form.jamKejadian}:00`).toISOString()
        : form.tanggalKejadian
          ? new Date(`${form.tanggalKejadian}T08:00:00`).toISOString()
          : new Date().toISOString();

    const summaryTitle =
      incidentType === 'tertusuk_jarum'
        ? `Tertusuk Jarum — ${form.nama.trim()} (${form.lokasiKejadian.trim()})`
        : buildIncidentSummaryTitle(form);

    const finalForm: WorkAccidentFormData = {
      ...form,
      docCode: WORK_ACCIDENT_DOC_CODE,
      pembuatLaporanNama: form.pembuatLaporanNama.trim() || user.name,
      pembuatLaporanTanggal: form.pembuatLaporanTanggal || form.tanggalLapor,
    };

    const finalBloodCheck: NeedlestickBloodCheckData | undefined =
      incidentType === 'tertusuk_jarum'
        ? {
            ...bloodCheck,
            initialCheckDate: bloodCheck.initialCheckDate || finalForm.tanggalKejadian,
            followUpDueDate:
              bloodCheck.followUpDueDate ||
              computeThreeMonthFollowUpDate(
                bloodCheck.initialCheckDate || finalForm.tanggalKejadian
              ),
          }
        : undefined;

    const checklist = [
      {
        id: 'f1',
        label: `Data Umum korban lengkap (${finalForm.nama.trim()}${finalForm.unitKerjaBagian ? ` · ${finalForm.unitKerjaBagian}` : ''})`,
        checked: Boolean(finalForm.nama.trim()),
      },
      {
        id: 'f2',
        label: `Rincian kejadian, lokasi (${finalForm.lokasiKejadian.trim()}) & kronologi terdokumentasi`,
        checked: Boolean(finalForm.lokasiKejadian.trim() && finalForm.kronologis.trim()),
      },
      ...(incidentType === 'tertusuk_jarum' && finalBloodCheck
        ? [
            {
              id: 'f-blood-1',
              label: `Cek darah awal korban (${finalBloodCheck.initialCheckDone ? 'Sudah dilakukan' : 'Wajib segera dilakukan'})`,
              checked: finalBloodCheck.initialCheckDone,
            },
            {
              id: 'f-blood-2',
              label: `Pengingat otomatis cek darah ke-2 (+3 bulan: ${formatIndonesianDateShort(finalBloodCheck.followUpDueDate)}) untuk HSE, PPI & QRM`,
              checked: true,
            },
          ]
        : [
            {
              id: 'f3',
              label: 'Pertolongan pertama / tindakan penanganan pasca insiden tercatat',
              checked: Boolean(finalForm.pertolonganPertama.trim()),
            },
          ]),
      {
        id: 'f4',
        label:
          incidentType === 'tertusuk_jarum'
            ? 'Status Merah — Menunggu verifikasi HSE untuk investigasi bersama Unit HSE, PPI & QRM'
            : 'Status Merah — Menunggu verifikasi & investigasi Unit HSE',
        checked: true,
      },
    ];

    setSubmitting(true);
    try {
      await onSubmit({
        incidentType,
        reportTitle:
          incidentType === 'tertusuk_jarum'
            ? `Formulir Pelaporan Insiden Tertusuk Jarum — ${finalForm.nama.trim()}`
            : `Formulir Pelaporan Kecelakaan Kerja — ${finalForm.nama.trim()}`,
        title: summaryTitle,
        category,
        severity,
        location: finalForm.lokasiKejadian.trim(),
        unitPelapor: finalForm.unitKerjaBagian.trim() || user.department,
        reporterName: finalForm.pembuatLaporanNama.trim() || user.name,
        occurredAt: Number.isNaN(new Date(occurredIso).getTime())
          ? new Date().toISOString()
          : occurredIso,
        description: finalForm.kronologis.trim(),
        immediateAction:
          finalForm.pertolonganPertama.trim() ||
          'Penanganan awal dicatat pada formulir kecelakaan kerja.',
        affectedPerson: finalForm.nama.trim(),
        formData: finalForm,
        bloodCheck: finalBloodCheck,
        sourceChannel: window.innerWidth < 768 ? 'Mobile Lapangan' : 'Web Portal',
        attachment: attachment ?? undefined,
        checklist,
      });
      clearFormDraft(INCIDENT_DRAFT_KEY);
      setSavedDraft(null);
      setDraftBannerVisible(false);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mengirim formulir pelaporan insiden.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Formulir Pelaporan Insiden Baru MHKN"
    >
      <div className="w-full max-w-5xl bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[94vh]">
        {/* Modal Top Toolbar + 3-Type Incident Switcher */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-3 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                Laporkan Insiden Baru — Pilih Jenis Pelaporan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeTypeMeta.label} ({activeTypeMeta.docCode}) · Investigasi oleh{' '}
                {activeTypeMeta.investigatorsLabel} · Verifikasi Akhir HC
              </p>
            </div>

            <div className="flex items-center gap-2">
              {incidentType !== 'tumpahan_b3' && (
                <div className="hidden md:flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/75 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => scrollToSheet('page1')}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      activeSheet === 'page1'
                        ? 'bg-white dark:bg-[#0054A6] text-[#0054A6] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Hal. 1 · Data Umum
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSheet('page2')}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      activeSheet === 'page2'
                        ? 'bg-white dark:bg-[#0054A6] text-[#0054A6] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Hal. 2 · Kronologi &amp; TTD
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup formulir laporan insiden"
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* 3 Official Incident Type Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(tertusukOnly
              ? INCIDENT_TYPES_ORDER.filter((t) => t === 'tertusuk_jarum')
              : INCIDENT_TYPES_ORDER
            ).map((typeId, idx) => {
              const meta = INCIDENT_TYPE_CATALOG[typeId];
              const isSelected = incidentType === typeId;
              return (
                <button
                  key={typeId}
                  type="button"
                  onClick={() => handleSwitchType(typeId)}
                  className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#0054A6] bg-[#0054A6] text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <p className="text-xs font-bold leading-snug">
                    {idx + 1}. {meta.shortLabel}
                  </p>
                  <p
                    className={`text-[11px] mt-0.5 truncate ${
                      isSelected ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {meta.docCode} · {meta.investigatorsLabel} → HC
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
          <div className="p-4 sm:p-6 space-y-6 bg-slate-100/60 dark:bg-slate-950/60 flex-1">
            {draftBannerVisible && savedDraft && (
              <DraftResumeBanner
                title="Draf Laporan Insiden Belum Selesai"
                savedAt={savedDraft.savedAt}
                photosDropped={savedDraft.photosDropped}
                detail={`${INCIDENT_TYPE_CATALOG[savedDraft.data.incidentType].label}${
                  savedDraft.data.incidentType === 'tumpahan_b3'
                    ? savedDraft.data.b3Form.namaB3Limbah.trim()
                      ? ` · ${savedDraft.data.b3Form.namaB3Limbah.trim()}`
                      : ''
                    : savedDraft.data.form.nama.trim()
                      ? ` · ${savedDraft.data.form.nama.trim()}`
                      : ''
                }.`}
                onResume={resumeDraft}
                onDiscard={() => setDraftDiscardOpen(true)}
              />
            )}
            <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />
            {error && (
              <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-medium text-red-800 dark:text-red-200">
                {error}
              </div>
            )}

            {/* ==================== FORMULIR 3: TUMPAHAN / PAPARAN B3 (MH/2470/05/2021-00) ==================== */}
            {incidentType === 'tumpahan_b3' ? (
              <div className="bg-white dark:bg-[#111C2E] rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-5">
                {/* Official B3 Form Header */}
                <div className="flex flex-col items-center text-center gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <MayapadaLogo customLogoUrl={customLogoUrl} size="sm" showWordmark={false} />
                  <h4 className="font-display font-bold text-sm sm:text-base tracking-wide text-slate-900 dark:text-white max-w-xl">
                    FORMULIR LAPORAN INVESTIGASI KEJADIAN TUMPAHAN B3 DAN LIMBAH B3
                  </h4>
                  <div className="w-full max-w-xl pt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <label htmlFor="b3-nomor-umum" className="font-medium whitespace-nowrap">
                      Laporan Insiden Umum No. :
                    </label>
                    <input
                      id="b3-nomor-umum"
                      type="text"
                      value={b3Form.nomorInsidenUmum}
                      onChange={(e) => updateB3Field('nomorInsidenUmum', e.target.value)}
                      placeholder="Diisi oleh sub komite keselamatan pasien (opsional)"
                      className="h-8 px-2.5 w-60 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      (diisi oleh sub komite keselamatan pasien)
                    </span>
                  </div>
                </div>

                {/* Bordered Boxed Form Sections matching PDF */}
                <div className="border border-slate-300 dark:border-slate-700 rounded-lg overflow-hidden divide-y divide-slate-300 dark:divide-slate-700">
                  {/* DATA PELAPOR */}
                  <div>
                    <div className="px-4 py-2 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-300 dark:border-slate-700">
                      <h5 className="font-display font-bold text-xs tracking-wide text-slate-900 dark:text-white">
                        DATA PELAPOR
                      </h5>
                    </div>
                    <div className="p-4 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <label
                          htmlFor="b3-nama"
                          className="sm:col-span-3 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          Nama <span className="text-red-600">*</span>
                        </label>
                        <div className="sm:col-span-9">
                          <input
                            id="b3-nama"
                            type="text"
                            required
                            value={b3Form.namaPelapor}
                            onChange={(e) => updateB3Field('namaPelapor', e.target.value)}
                            placeholder="Nama pelapor kejadian"
                            className={inputLineClass}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <label
                          htmlFor="b3-dept"
                          className="sm:col-span-3 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          Departemen/Unit
                        </label>
                        <div className="sm:col-span-9">
                          <input
                            id="b3-dept"
                            type="text"
                            value={b3Form.departemenUnit}
                            onChange={(e) => updateB3Field('departemenUnit', e.target.value)}
                            placeholder="Contoh: SJS / Radioterapi Bunker Linac 1 / Rawat Inap"
                            className={inputLineClass}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* RINCIAN KEJADIAN */}
                  <div>
                    <div className="px-4 py-2 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-300 dark:border-slate-700">
                      <h5 className="font-display font-bold text-xs tracking-wide text-slate-900 dark:text-white">
                        RINCIAN KEJADIAN
                      </h5>
                    </div>
                    <div className="p-4 space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <label
                          htmlFor="b3-tanggal"
                          className="sm:col-span-3 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          Tanggal &amp; Jam
                        </label>
                        <div className="sm:col-span-5">
                          <input
                            id="b3-tanggal"
                            type="date"
                            value={b3Form.tanggal}
                            onChange={(e) => updateB3Field('tanggal', e.target.value)}
                            className={`${inputLineClass} font-mono tabular-nums`}
                          />
                        </div>
                        <div className="sm:col-span-4 flex items-center gap-2">
                          <label
                            htmlFor="b3-jam"
                            className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
                          >
                            Jam :
                          </label>
                          <input
                            id="b3-jam"
                            type="time"
                            value={b3Form.jam}
                            onChange={(e) => updateB3Field('jam', e.target.value)}
                            className={`${inputLineClass} font-mono tabular-nums`}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <label
                          htmlFor="b3-lokasi"
                          className="sm:col-span-3 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          Lokasi <span className="text-red-600">*</span>
                        </label>
                        <div className="sm:col-span-9">
                          <input
                            id="b3-lokasi"
                            type="text"
                            required
                            list="mhkn-b3-locations"
                            value={b3Form.lokasi}
                            onChange={(e) => updateB3Field('lokasi', e.target.value)}
                            placeholder="Contoh: 9 Dewasa Kamar 9018 / Bunker Linac 1 / TPS Limbah B3"
                            className={inputLineClass}
                          />
                          <datalist id="mhkn-b3-locations">
                            {HOSPITAL_LOCATIONS.map((loc) => (
                              <option key={loc} value={loc} />
                            ))}
                          </datalist>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <label
                          htmlFor="b3-nama-bahan"
                          className="sm:col-span-3 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          Nama B3/Limbah B3 <span className="text-red-600">*</span>
                        </label>
                        <div className="sm:col-span-9">
                          <input
                            id="b3-nama-bahan"
                            type="text"
                            required
                            value={b3Form.namaB3Limbah}
                            onChange={(e) => updateB3Field('namaB3Limbah', e.target.value)}
                            placeholder="Contoh: Muntahan / Tumpahan Urine / Formalin / Reagen Lab / Merkuri"
                            className={inputLineClass}
                          />
                        </div>
                      </div>

                      {/* Jenis B3/Limbah B3 */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <span className="sm:col-span-3 text-xs font-medium text-slate-700 dark:text-slate-200">
                          Jenis B3/Limbah B3
                        </span>
                        <div className="sm:col-span-9 flex flex-wrap items-center gap-8">
                          {B3_MATERIAL_OPTIONS.map((mat) => (
                            <label
                              key={mat}
                              className="inline-flex items-center gap-2 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={b3Form.jenisB3.includes(mat)}
                                onChange={() => toggleB3Material(mat)}
                                className="w-4 h-4 rounded accent-[#0054A6]"
                              />
                              <span>{mat}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Jenis Kejadian */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
                        <span className="sm:col-span-3 text-xs font-medium text-slate-700 dark:text-slate-200 pt-1">
                          Jenis Kejadian
                        </span>
                        <div className="sm:col-span-9 space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {B3_EVENT_KIND_OPTIONS.map((kind) => (
                              <label
                                key={kind}
                                className="inline-flex items-center gap-2 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={b3Form.jenisKejadian.includes(kind)}
                                  onChange={() => toggleB3EventKind(kind)}
                                  className="w-4 h-4 rounded accent-[#0054A6]"
                                />
                                <span>{kind}</span>
                              </label>
                            ))}
                          </div>
                          {b3Form.jenisKejadian.includes('Lain-Lain') && (
                            <input
                              type="text"
                              value={b3Form.jenisKejadianLainnya || ''}
                              onChange={(e) =>
                                updateB3Field('jenisKejadianLainnya', e.target.value)
                              }
                              placeholder="Sebutkan jenis kejadian lainnya..."
                              className={inputLineClass}
                            />
                          )}
                        </div>
                      </div>

                      {/* Apakah tumpahan mengenai seseorang */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <span className="sm:col-span-3 text-xs font-medium text-slate-700 dark:text-slate-200">
                          Apakah tumpahan mengenai seseorang
                        </span>
                        <div className="sm:col-span-9 flex items-center gap-8">
                          {(['Ya', 'Tidak'] as const).map((ans) => (
                            <label
                              key={ans}
                              className="inline-flex items-center gap-2 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name="b3-mengenai"
                                checked={b3Form.mengenaiSeseorang === ans}
                                onChange={() => updateB3Field('mengenaiSeseorang', ans)}
                                className="w-4 h-4 accent-[#0054A6]"
                              />
                              <span>{ans}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Apakah kejadian pernah terjadi sebelumnya */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <span className="sm:col-span-3 text-xs font-medium text-slate-700 dark:text-slate-200">
                          Apakah kejadian pernah terjadi sebelumnya
                        </span>
                        <div className="sm:col-span-9 flex items-center gap-8">
                          {(['Ya', 'Tidak'] as const).map((ans) => (
                            <label
                              key={ans}
                              className="inline-flex items-center gap-2 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name="b3-pernah"
                                checked={b3Form.pernahTerjadiSebelumnya === ans}
                                onChange={() => updateB3Field('pernahTerjadiSebelumnya', ans)}
                                className="w-4 h-4 accent-[#0054A6]"
                              />
                              <span>{ans}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* KRONOLOGIS */}
                  <div>
                    <div className="px-4 py-2 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-300 dark:border-slate-700">
                      <label
                        htmlFor="b3-kronologis"
                        className="font-display font-bold text-xs tracking-wide text-slate-900 dark:text-white"
                      >
                        KRONOLOGIS <span className="text-red-600">*</span>
                      </label>
                    </div>
                    <div className="p-4">
                      <textarea
                        id="b3-kronologis"
                        rows={4}
                        required
                        value={b3Form.kronologis}
                        onChange={(e) => updateB3Field('kronologis', e.target.value)}
                        placeholder="Uraikan secara runtut kronologis kejadian tumpahan / paparan B3 atau limbah B3..."
                        className={textareaClass}
                      />
                    </div>
                  </div>

                  {/* PENANGANAN KEJADIAN */}
                  <div>
                    <div className="px-4 py-2 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-300 dark:border-slate-700">
                      <label
                        htmlFor="b3-penanganan"
                        className="font-display font-bold text-xs tracking-wide text-slate-900 dark:text-white"
                      >
                        PENANGANAN KEJADIAN
                      </label>
                    </div>
                    <div className="p-4">
                      <textarea
                        id="b3-penanganan"
                        rows={3}
                        value={b3Form.penangananKejadian}
                        onChange={(e) => updateB3Field('penangananKejadian', e.target.value)}
                        placeholder="Contoh: Penanganan kejadian pembersihan menggunakan Spill Kit dan APD lengkap..."
                        className={textareaClass}
                      />
                    </div>
                  </div>

                  {/* 3-Column Signature Block matching PDF */}
                  <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Pembuat Laporan,
                      </p>
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                          Tanggal
                        </label>
                        <input
                          type="date"
                          value={b3Form.pembuatTanggal}
                          onChange={(e) => updateB3Field('pembuatTanggal', e.target.value)}
                          className={`${inputLineClass} font-mono tabular-nums`}
                        />
                      </div>
                      <input
                        type="text"
                        value={b3Form.pembuatNama}
                        onChange={(e) => updateB3Field('pembuatNama', e.target.value)}
                        placeholder="Nama Pembuat Laporan"
                        className={inputLineClass}
                      />
                      <DigitalSignatureField
                        label="Tanda Tangan Digital Pembuat"
                        signerName={b3Form.pembuatNama}
                        value={b3Form.pembuatTtd}
                        onChange={(val) => updateB3Field('pembuatTtd', val)}
                        compact
                      />
                    </div>

                    <div className="space-y-2 md:border-l md:border-slate-200 dark:md:border-slate-700 md:pl-4">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Atasan Pelapor,
                      </p>
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                          Tanggal
                        </label>
                        <input
                          type="date"
                          value={b3Form.atasanTanggal}
                          onChange={(e) => updateB3Field('atasanTanggal', e.target.value)}
                          className={`${inputLineClass} font-mono tabular-nums`}
                        />
                      </div>
                      <input
                        type="text"
                        value={b3Form.atasanNama}
                        onChange={(e) => updateB3Field('atasanNama', e.target.value)}
                        placeholder="Nama Atasan Pelapor"
                        className={inputLineClass}
                      />
                      <DigitalSignatureField
                        label="Tanda Tangan Digital Atasan"
                        signerName={b3Form.atasanNama}
                        value={b3Form.atasanTtd}
                        onChange={(val) => updateB3Field('atasanTtd', val)}
                        compact
                      />
                    </div>

                    <div className="space-y-2 md:border-l md:border-slate-200 dark:md:border-slate-700 md:pl-4">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Penerima Laporan,
                      </p>
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                          Tanggal
                        </label>
                        <input
                          type="date"
                          value={b3Form.penerimaTanggal}
                          onChange={(e) => updateB3Field('penerimaTanggal', e.target.value)}
                          className={`${inputLineClass} font-mono tabular-nums`}
                        />
                      </div>
                      <input
                        type="text"
                        value={b3Form.penerimaNama}
                        onChange={(e) => updateB3Field('penerimaNama', e.target.value)}
                        placeholder="Nama Penerima Laporan (opsional)"
                        className={inputLineClass}
                      />
                      <DigitalSignatureField
                        label="Tanda Tangan Digital Penerima"
                        signerName={b3Form.penerimaNama}
                        value={b3Form.penerimaTtd}
                        onChange={(val) => updateB3Field('penerimaTtd', val)}
                        compact
                      />
                    </div>
                  </div>

                  {/* Mengetahui: Kepala Unit HSE & Kepala Unit QRM (bukan PPI) */}
                  <div className="px-4 pb-4 pt-3 border-t border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Mengetahui — Kepala Unit HSE
                      </p>
                      <input
                        type="text"
                        value={b3Form.kepalaUnitHseNama || ''}
                        onChange={(e) => updateB3Field('kepalaUnitHseNama', e.target.value)}
                        placeholder="Nama Kepala Unit HSE (opsional)"
                        className={inputLineClass}
                      />
                      <DigitalSignatureField
                        label="Tanda Tangan Digital Kepala Unit HSE"
                        signerName={b3Form.kepalaUnitHseNama || 'Kepala Unit HSE'}
                        value={b3Form.kepalaUnitHseTtd || ''}
                        onChange={(val) => updateB3Field('kepalaUnitHseTtd', val)}
                        compact
                      />
                    </div>
                    <div className="space-y-2 md:border-l md:border-slate-200 dark:md:border-slate-700 md:pl-4">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Mengetahui — Kepala Unit QRM
                      </p>
                      <input
                        type="text"
                        value={b3Form.kepalaUnitQrmNama || b3Form.qrmNama || ''}
                        onChange={(e) => updateB3Field('kepalaUnitQrmNama', e.target.value)}
                        placeholder="Nama Kepala Unit QRM (opsional)"
                        className={inputLineClass}
                      />
                      <DigitalSignatureField
                        label="Tanda Tangan Digital Kepala Unit QRM"
                        signerName={b3Form.kepalaUnitQrmNama || b3Form.qrmNama || 'Kepala Unit QRM'}
                        value={b3Form.kepalaUnitQrmTtd || b3Form.qrmTtd || ''}
                        onChange={(val) => updateB3Field('kepalaUnitQrmTtd', val)}
                        compact
                      />
                    </div>
                  </div>
                </div>

                {/* Official Footer Notes matching PDF */}
                <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                  <p>*Berikan tanda &quot;✓&quot; pada kotak yang tersedia</p>
                  <p>Lembar asli : disimpan oleh sub komite keselamatan pasien</p>
                  <p>Lembar copy : disimpan oleh P2K3 (Komite K3)</p>
                  <p className="font-mono pt-1">{B3_SPILL_DOC_CODE}</p>
                </div>
              </div>
            ) : (
              /* ==================== FORMULIR 1 (UMUM) & 2 (TERTUSUK JARUM): MHKN/K3/026/2024/01 ==================== */
              <>
                {/* Needlestick Blood Check Banner (only shown for Tertusuk Jarum) */}
                {incidentType === 'tertusuk_jarum' && (
                  <div className="bg-white dark:bg-[#111C2E] rounded-xl border border-amber-300 dark:border-amber-800/80 p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <CalendarClock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <h5 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                            Pemantauan Pengecekan Darah Korban Tertusuk Jarum (Wajib Awal &amp; +3 Bulan)
                          </h5>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                            Investigasi dilakukan bersama oleh <strong>Unit HSE, PPI, dan QRM</strong>. Sistem akan
                            mengirimkan notifikasi pengingat otomatis setelah 3 bulan untuk pengecekan darah ke-2.
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Jadwal Cek Darah Ke-2 (+3 Bulan)
                        </p>
                        <p className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                          {formatIndonesianDateShort(bloodCheck.followUpDueDate)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 items-end">
                      <div className="md:col-span-4">
                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer mb-1.5">
                          <input
                            type="checkbox"
                            checked={bloodCheck.initialCheckDone}
                            onChange={(e) =>
                              setBloodCheck((prev) => ({
                                ...prev,
                                initialCheckDone: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 rounded accent-[#0054A6]"
                          />
                          <span>Cek darah awal sudah dilakukan</span>
                        </label>
                        <input
                          type="date"
                          aria-label="Tanggal cek darah awal"
                          value={bloodCheck.initialCheckDate}
                          onChange={(e) =>
                            setBloodCheck((prev) => ({
                              ...prev,
                              initialCheckDate: e.target.value,
                              followUpDueDate: computeThreeMonthFollowUpDate(e.target.value),
                            }))
                          }
                          className={`${inputLineClass} font-mono tabular-nums`}
                        />
                      </div>
                      <div className="md:col-span-5">
                        <label
                          htmlFor="f-blood-initial-res"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                        >
                          Catatan / Hasil Cek Darah Awal (HBsAg, Anti-HCV, Anti-HIV)
                        </label>
                        <input
                          id="f-blood-initial-res"
                          type="text"
                          value={bloodCheck.initialCheckResult}
                          onChange={(e) =>
                            setBloodCheck((prev) => ({
                              ...prev,
                              initialCheckResult: e.target.value,
                            }))
                          }
                          placeholder="Contoh: Sampel diambil di IGD / Menunggu hasil lab"
                          className={inputLineClass}
                        />
                      </div>
                      <div className="md:col-span-3">
                        <label
                          htmlFor="f-blood-due"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                        >
                          Tanggal Cek Darah Ke-2 (+3 Bln)
                        </label>
                        <input
                          id="f-blood-due"
                          type="date"
                          value={bloodCheck.followUpDueDate}
                          onChange={(e) =>
                            setBloodCheck((prev) => ({
                              ...prev,
                              followUpDueDate: e.target.value,
                            }))
                          }
                          className={`${inputLineClass} font-mono tabular-nums`}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* ==================== HALAMAN 1 (MHKN/K3/026/2024/01) ==================== */}
                <div
                  ref={page1Ref}
                  onFocus={() => setActiveSheet('page1')}
                  className="bg-white dark:bg-[#111C2E] rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-6"
                >
                  <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                    <MayapadaLogo customLogoUrl={customLogoUrl} size="sm" showWordmark={false} />
                    <div className="text-center flex-1 min-w-0">
                      <h4 className="font-display font-bold text-sm sm:text-base tracking-wide text-slate-900 dark:text-white">
                        FORMULIR PELAPORAN KECELAKAAN KERJA
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {incidentType === 'tertusuk_jarum'
                          ? 'Insiden Tertusuk Jarum / Benda Tajam · '
                          : 'Insiden Umum · '}
                        Mayapada Hospital Kuningan (MHKN) · Halaman 1 dari 2
                      </p>
                    </div>
                    <K3Emblem className="w-10 h-10 sm:w-12 sm:h-12 shrink-0" />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                    {/* LEFT COLUMN: I. DATA UMUM */}
                    <div className="space-y-4">
                      <h5 className="font-display font-bold text-sm text-slate-900 dark:text-white pb-1.5 border-b border-slate-200 dark:border-slate-800">
                        I. DATA UMUM
                      </h5>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-center">
                        <label
                          htmlFor="f-nama"
                          className="sm:col-span-5 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          1. Nama <span className="text-red-600">*</span>
                        </label>
                        <div className="sm:col-span-7">
                          <input
                            id="f-nama"
                            type="text"
                            required
                            value={form.nama}
                            onChange={(e) => updateField('nama', e.target.value)}
                            placeholder="Nama lengkap korban / petugas"
                            className={inputLineClass}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-center">
                        <label
                          htmlFor="f-ttl"
                          className="sm:col-span-5 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          2. Tempat &amp; Tanggal Lahir
                        </label>
                        <div className="sm:col-span-7">
                          <input
                            id="f-ttl"
                            type="text"
                            value={form.tempatTanggalLahir}
                            onChange={(e) => updateField('tempatTanggalLahir', e.target.value)}
                            placeholder="Contoh: Jakarta, 14 Mei 1995"
                            className={inputLineClass}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-center">
                        <span className="sm:col-span-5 text-xs font-medium text-slate-700 dark:text-slate-200">
                          3. Jenis Kelamin
                        </span>
                        <div className="sm:col-span-7 flex flex-wrap items-center gap-5">
                          {(['Laki-Laki', 'Perempuan'] as const).map((jk) => (
                            <label
                              key={jk}
                              className="inline-flex items-center gap-2 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name="jenisKelamin"
                                checked={form.jenisKelamin === jk}
                                onChange={() => updateField('jenisKelamin', jk)}
                                className="w-4 h-4 accent-[#0054A6]"
                              />
                              <span>{jk}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-center">
                        <label
                          htmlFor="f-umur"
                          className="sm:col-span-5 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          4. Umur
                        </label>
                        <div className="sm:col-span-7">
                          <input
                            id="f-umur"
                            type="text"
                            value={form.umur}
                            onChange={(e) => updateField('umur', e.target.value)}
                            placeholder="Contoh: 31 Tahun"
                            className={inputLineClass}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-center">
                        <label
                          htmlFor="f-lama-kerja"
                          className="sm:col-span-5 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          5. Lama Kerja
                        </label>
                        <div className="sm:col-span-7">
                          <input
                            id="f-lama-kerja"
                            type="text"
                            value={form.lamaKerja}
                            onChange={(e) => updateField('lamaKerja', e.target.value)}
                            placeholder="Contoh: 2 Tahun 6 Bulan"
                            className={inputLineClass}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-center">
                        <label
                          htmlFor="f-unit-kerja"
                          className="sm:col-span-5 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          6. Unit Kerja/Bagian
                        </label>
                        <div className="sm:col-span-7">
                          <input
                            id="f-unit-kerja"
                            type="text"
                            value={form.unitKerjaBagian}
                            onChange={(e) => updateField('unitKerjaBagian', e.target.value)}
                            placeholder="Contoh: IGD / Rawat Inap Lt. 7 / CSSD"
                            className={inputLineClass}
                          />
                        </div>
                      </div>

                      <div className="space-y-3 pt-1">
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                          7. Status Korban
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pl-3">
                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                              a. Karyawan tetap RS
                            </p>
                            <div className="space-y-1.5 pl-2">
                              {KARYAWAN_TETAP_OPTIONS.map((opt) => (
                                <label
                                  key={opt}
                                  className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                                >
                                  <input
                                    type="radio"
                                    name="statusKorban"
                                    checked={
                                      form.statusKorbanGroup === 'karyawan_tetap' &&
                                      form.statusKorbanDetail === opt
                                    }
                                    onChange={() => selectVictimStatus('karyawan_tetap', opt)}
                                    className="w-3.5 h-3.5 accent-[#0054A6]"
                                  />
                                  <span>{opt}</span>
                                </label>
                              ))}
                              {form.statusKorbanGroup === 'karyawan_tetap' &&
                                form.statusKorbanDetail === 'Lain-lain' && (
                                  <input
                                    type="text"
                                    value={form.statusKorbanLainnya || ''}
                                    onChange={(e) =>
                                      updateField('statusKorbanLainnya', e.target.value)
                                    }
                                    placeholder="Sebutkan profesi/jabatan..."
                                    className={`${inputLineClass} mt-1`}
                                  />
                                )}
                            </div>
                          </div>

                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                              b. Karyawan Tidak Tetap RS
                            </p>
                            <div className="space-y-1.5 pl-2">
                              {KARYAWAN_TIDAK_TETAP_OPTIONS.map((opt) => (
                                <label
                                  key={opt}
                                  className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                                >
                                  <input
                                    type="radio"
                                    name="statusKorban"
                                    checked={
                                      form.statusKorbanGroup === 'karyawan_tidak_tetap' &&
                                      form.statusKorbanDetail === opt
                                    }
                                    onChange={() => selectVictimStatus('karyawan_tidak_tetap', opt)}
                                    className="w-3.5 h-3.5 accent-[#0054A6]"
                                  />
                                  <span>{opt}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-center pt-2 border-t border-slate-100 dark:border-slate-800/80">
                        <span className="sm:col-span-5 text-xs font-medium text-slate-700 dark:text-slate-200">
                          Pembiayaan
                        </span>
                        <div className="sm:col-span-7 flex flex-wrap items-center gap-6">
                          {(['Asuransi', 'Umum'] as const).map((biaya) => (
                            <label
                              key={biaya}
                              className="inline-flex items-center gap-2 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name="pembiayaan"
                                checked={form.pembiayaan === biaya}
                                onChange={() => updateField('pembiayaan', biaya)}
                                className="w-4 h-4 accent-[#0054A6]"
                              />
                              <span>{biaya}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* RIGHT COLUMN: RINCIAN KEJADIAN KECELAKAAN */}
                    <div className="space-y-4 lg:border-l lg:border-slate-200 dark:lg:border-slate-800 lg:pl-7">
                      <h5 className="font-display font-bold text-sm text-slate-900 dark:text-white pb-1.5 border-b border-slate-200 dark:border-slate-800">
                        RINCIAN KEJADIAN KECELAKAAN
                      </h5>

                      <div className="space-y-2">
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                          1. a. Tanggal dan waktu lapor
                        </p>
                        <div className="grid grid-cols-2 gap-3 pl-4">
                          <div>
                            <label
                              htmlFor="f-tgl-lapor"
                              className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                            >
                              Tanggal
                            </label>
                            <input
                              id="f-tgl-lapor"
                              type="date"
                              value={form.tanggalLapor}
                              onChange={(e) => {
                                updateField('tanggalLapor', e.target.value);
                                if (!form.pembuatLaporanTanggal) {
                                  updateField('pembuatLaporanTanggal', e.target.value);
                                }
                              }}
                              className={`${inputLineClass} font-mono tabular-nums`}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="f-jam-lapor"
                              className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                            >
                              Jam
                            </label>
                            <input
                              id="f-jam-lapor"
                              type="time"
                              value={form.jamLapor}
                              onChange={(e) => updateField('jamLapor', e.target.value)}
                              className={`${inputLineClass} font-mono tabular-nums`}
                            />
                          </div>
                        </div>

                        <p className="text-xs font-medium text-slate-700 dark:text-slate-200 pl-3 pt-1">
                          b. Tanggal dan waktu kejadian
                        </p>
                        <div className="grid grid-cols-2 gap-3 pl-4">
                          <div>
                            <label
                              htmlFor="f-tgl-kejadian"
                              className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                            >
                              Tanggal
                            </label>
                            <input
                              id="f-tgl-kejadian"
                              type="date"
                              value={form.tanggalKejadian}
                              onChange={(e) => updateField('tanggalKejadian', e.target.value)}
                              className={`${inputLineClass} font-mono tabular-nums`}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="f-jam-kejadian"
                              className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                            >
                              Jam
                            </label>
                            <input
                              id="f-jam-kejadian"
                              type="time"
                              value={form.jamKejadian}
                              onChange={(e) => updateField('jamKejadian', e.target.value)}
                              className={`${inputLineClass} font-mono tabular-nums`}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="f-lokasi"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          2. Lokasi kejadian kecelakaan <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="f-lokasi"
                          type="text"
                          required
                          list="mhkn-incident-locations"
                          value={form.lokasiKejadian}
                          onChange={(e) => updateField('lokasiKejadian', e.target.value)}
                          placeholder="Pilih atau ketik lokasi kejadian di RS..."
                          className={inputLineClass}
                        />
                        <datalist id="mhkn-incident-locations">
                          {HOSPITAL_LOCATIONS.map((loc) => (
                            <option key={loc} value={loc} />
                          ))}
                        </datalist>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                          3. Jenis insiden/kecelakaan kerja :
                        </p>
                        <div className="space-y-1.5 pl-3">
                          {INCIDENT_WORK_SCOPE_OPTIONS.map((scope: IncidentWorkScope) => (
                            <label
                              key={scope}
                              className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name="jenisInsidenLingkup"
                                checked={form.jenisInsidenLingkup === scope}
                                onChange={() => updateField('jenisInsidenLingkup', scope)}
                                className="w-4 h-4 mt-0.5 accent-[#0054A6] shrink-0"
                              />
                              <span>{scope}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-3 pt-1">
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                          4. Jenis pekerjaan yang menyebabkan terjadinya kecelakaan kerja :
                        </p>

                        <div className="space-y-3 pl-3">
                          <div>
                            <label
                              htmlFor="f-pekerjaan-1"
                              className="block text-xs font-semibold text-slate-800 dark:text-slate-100"
                            >
                              I. Kecelakaan Kerja
                            </label>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                              (Misalnya : Menyuntik, memasang infus, mengangkat pasien, dorong roda, dll)
                            </p>
                            <textarea
                              id="f-pekerjaan-1"
                              rows={2}
                              value={form.jenisPekerjaanKecelakaan}
                              onChange={(e) =>
                                updateField('jenisPekerjaanKecelakaan', e.target.value)
                              }
                              placeholder={
                                incidentType === 'tertusuk_jarum'
                                  ? 'Contoh: Menyuntik / memasang infus / recapping jarum / membuang spuit ke safety box...'
                                  : 'Tuliskan jenis pekerjaan saat kecelakaan terjadi...'
                              }
                              className={textareaClass}
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="f-pekerjaan-2"
                              className="block text-xs font-semibold text-slate-800 dark:text-slate-100"
                            >
                              II. Bahan Paparan
                            </label>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                              (misalnya: darah, urin, feses, dll)
                            </p>
                            <input
                              id="f-pekerjaan-2"
                              type="text"
                              value={form.bahanPaparan}
                              onChange={(e) => updateField('bahanPaparan', e.target.value)}
                              placeholder={
                                incidentType === 'tertusuk_jarum'
                                  ? 'Contoh: Darah pasien pada jarum suntik / abocath'
                                  : "Kosongkan atau isi '-' jika tidak ada paparan"
                              }
                              className={inputLineClass}
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="f-pekerjaan-3"
                              className="block text-xs font-semibold text-slate-800 dark:text-slate-100"
                            >
                              III. Sumber Paparan memiliki infeksi di bawah ini
                            </label>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                              (misalnya: HIV, Hepatitis B, Hepatitis C, dll)
                            </p>
                            <input
                              id="f-pekerjaan-3"
                              type="text"
                              value={form.sumberPaparanInfeksi}
                              onChange={(e) => updateField('sumberPaparanInfeksi', e.target.value)}
                              placeholder="Contoh: Hepatitis B / HIV / Non-Reaktif / Belum diketahui"
                              className={inputLineClass}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span>{WORK_ACCIDENT_DOC_CODE}</span>
                    <span>Halaman 1 / 2</span>
                  </div>
                </div>

                {/* ==================== HALAMAN 2 (MHKN/K3/026/2024/01) ==================== */}
                <div
                  ref={page2Ref}
                  onFocus={() => setActiveSheet('page2')}
                  className="bg-white dark:bg-[#111C2E] rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-6"
                >
                  <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                    <MayapadaLogo customLogoUrl={customLogoUrl} size="sm" showWordmark={false} />
                    <div className="text-center flex-1 min-w-0">
                      <p className="font-display font-bold text-xs sm:text-sm tracking-wide text-slate-900 dark:text-white">
                        FORMULIR PELAPORAN KECELAKAAN KERJA (LANJUTAN)
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Kronologis, Akibat, Tindakan &amp; Lembar Pengesahan · Halaman 2 dari 2
                      </p>
                    </div>
                    <K3Emblem className="w-10 h-10 sm:w-12 sm:h-12 shrink-0" />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                    {/* LEFT COLUMN: 5, 6, 7, 8a */}
                    <div className="space-y-5">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="f-kronologis"
                          className="block text-xs font-semibold text-slate-800 dark:text-slate-100"
                        >
                          5. Kronologis insiden/kecelakaan kerja <span className="text-red-600">*</span>
                        </label>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          (Jelaskan bagian tubuh yang terpapar &amp; pemakaian APD)
                        </p>
                        <textarea
                          id="f-kronologis"
                          rows={5}
                          required
                          value={form.kronologis}
                          onChange={(e) => updateField('kronologis', e.target.value)}
                          placeholder="Uraikan secara runtut kronologi kejadian, bagian tubuh yang cedera/terpapar, serta APD yang digunakan saat kejadian..."
                          className={textareaClass}
                        />
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          6. Orang pertama yang melaporkan insiden
                        </p>
                        <div className="space-y-1.5 pl-3">
                          {FIRST_REPORTER_OPTIONS.map((opt) => (
                            <label
                              key={opt.code}
                              className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name="pelaporPertama"
                                checked={form.pelaporPertamaKategori === opt.value}
                                onChange={() =>
                                  updateField(
                                    'pelaporPertamaKategori',
                                    opt.value as IncidentFirstReporterType
                                  )
                                }
                                className="w-4 h-4 mt-0.5 accent-[#0054A6] shrink-0"
                              />
                              <span>
                                {opt.code}. {opt.value}
                              </span>
                            </label>
                          ))}
                          <input
                            type="text"
                            value={form.pelaporPertamaKeterangan || ''}
                            onChange={(e) =>
                              updateField('pelaporPertamaKeterangan', e.target.value)
                            }
                            placeholder="Nama / keterangan orang pertama yang melaporkan (opsional)"
                            className={`${inputLineClass} mt-1.5`}
                          />
                        </div>
                      </div>

                      <div className="space-y-3">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          7. Akibat terjadinya insiden/kecelakaan kerja
                        </p>

                        <div className="space-y-3 pl-3">
                          <div className="space-y-1.5">
                            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                              a. Petugas :
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              (Tidak ada cedera / Cedera ringan / Cedera sedang / Cedera berat / Kematian)
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                              {OFFICER_IMPACT_OPTIONS.map((impact) => (
                                <label
                                  key={impact}
                                  className={`flex items-center gap-2 px-2.5 py-2 rounded-md border text-xs cursor-pointer transition-colors ${
                                    form.akibatPetugas === impact
                                      ? 'border-[#0054A6] bg-[#0054A6]/5 dark:bg-sky-950/50 text-[#0054A6] dark:text-sky-300 font-semibold'
                                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name="akibatPetugas"
                                    checked={form.akibatPetugas === impact}
                                    onChange={() => handleImpactChange(impact)}
                                    className="w-3.5 h-3.5 accent-[#0054A6]"
                                  />
                                  <span>{impact}</span>
                                </label>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="f-kerusakan-asset"
                              className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                            >
                              b. Kerusakan asset (Gedung, peralatan, sarana prasarana) :
                            </label>
                            <input
                              id="f-kerusakan-asset"
                              type="text"
                              value={form.kerusakanAsset}
                              onChange={(e) => updateField('kerusakanAsset', e.target.value)}
                              placeholder="Tuliskan kerusakan asset jika ada, atau isi 'Tidak ada'"
                              className={inputLineClass}
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="f-kerusakan-lingkungan"
                              className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                            >
                              c. Kerusakan lingkungan rumah sakit :
                            </label>
                            <input
                              id="f-kerusakan-lingkungan"
                              type="text"
                              value={form.kerusakanLingkungan}
                              onChange={(e) => updateField('kerusakanLingkungan', e.target.value)}
                              placeholder="Tuliskan dampak lingkungan RS jika ada, atau isi 'Tidak ada'"
                              className={inputLineClass}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          8. Tindakan yang dilakukan setelah insiden/kecelakaan dan hasilnya :
                        </p>
                        <div className="pl-3">
                          <label
                            htmlFor="f-pertolongan"
                            className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                          >
                            a. Pertolongan pertama pada korban :
                          </label>
                          <textarea
                            id="f-pertolongan"
                            rows={2}
                            value={form.pertolonganPertama}
                            onChange={(e) => updateField('pertolonganPertama', e.target.value)}
                            placeholder="Contoh: Luka dicuci air mengalir & sabun antiseptik, dirujuk ke IGD untuk cek darah awal..."
                            className={textareaClass}
                          />
                        </div>
                      </div>
                    </div>

                    {/* RIGHT COLUMN: 8b, 8c, 9, 10, Signature Table, Pengesahan */}
                    <div className="space-y-5 lg:border-l lg:border-slate-200 dark:lg:border-slate-800 lg:pl-7">
                      <div className="space-y-3">
                        <div>
                          <label
                            htmlFor="f-tindakan-oleh"
                            className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                          >
                            b. Tindakan dilakukan oleh :
                          </label>
                          <input
                            id="f-tindakan-oleh"
                            type="text"
                            value={form.tindakanOleh}
                            onChange={(e) => updateField('tindakanOleh', e.target.value)}
                            placeholder="Contoh: Dokter Jaga IGD / Kepala Ruangan / Unit Head HSE"
                            className={inputLineClass}
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="f-hasil-tindakan"
                            className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                          >
                            c. Hasil Tindakan yang dilakukan :
                          </label>
                          <textarea
                            id="f-hasil-tindakan"
                            rows={2}
                            value={form.hasilTindakan}
                            onChange={(e) => updateField('hasilTindakan', e.target.value)}
                            placeholder="Tuliskan hasil pertolongan/penanganan medis yang sudah diberikan..."
                            className={textareaClass}
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          9. Apakah insiden/kecelakaan kerja yang sama sering terjadi di unit kerja lain
                        </p>
                        <div className="flex items-center gap-6 pl-3">
                          {([
                            { code: 'a', value: 'Ya' },
                            { code: 'b', value: 'Tidak' },
                          ] as const).map((opt) => (
                            <label
                              key={opt.value}
                              className="inline-flex items-center gap-2 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name="seringTerjadiDiUnitLain"
                                checked={form.seringTerjadiDiUnitLain === opt.value}
                                onChange={() => updateField('seringTerjadiDiUnitLain', opt.value)}
                                className="w-4 h-4 accent-[#0054A6]"
                              />
                              <span>
                                {opt.code}. {opt.value}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="f-next-followup"
                          className="block text-xs font-semibold text-slate-800 dark:text-slate-100"
                        >
                          10. Next Follow Up :
                        </label>
                        <textarea
                          id="f-next-followup"
                          rows={2}
                          value={form.nextFollowUp}
                          onChange={(e) => updateField('nextFollowUp', e.target.value)}
                          placeholder={
                            incidentType === 'tertusuk_jarum'
                              ? `Cek darah ulang 3 bulan (${formatIndonesianDateShort(bloodCheck.followUpDueDate)}), investigasi HSE, PPI & QRM`
                              : 'Rencana tindak lanjut, kontrol medis berkala, RCA, atau edukasi unit...'
                          }
                          className={textareaClass}
                        />
                      </div>

                      <div className="border border-slate-300 dark:border-slate-700 rounded-lg overflow-hidden">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-300 dark:border-slate-700">
                              <th className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-100 w-1/2 border-r border-slate-300 dark:border-slate-700">
                                Pembuat laporan
                              </th>
                              <th className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-100 w-1/2">
                                Penerima laporan
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                            <tr>
                              <td className="p-2.5 border-r border-slate-300 dark:border-slate-700">
                                <label
                                  htmlFor="f-pembuat-nama"
                                  className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                                >
                                  Nama Pembuat
                                </label>
                                <input
                                  id="f-pembuat-nama"
                                  type="text"
                                  value={form.pembuatLaporanNama}
                                  onChange={(e) => updateField('pembuatLaporanNama', e.target.value)}
                                  placeholder="Nama pembuat laporan"
                                  className={inputLineClass}
                                />
                              </td>
                              <td className="p-2.5">
                                <label
                                  htmlFor="f-penerima-nama"
                                  className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                                >
                                  Nama Penerima
                                </label>
                                <input
                                  id="f-penerima-nama"
                                  type="text"
                                  value={form.penerimaLaporanNama}
                                  onChange={(e) =>
                                    updateField('penerimaLaporanNama', e.target.value)
                                  }
                                  placeholder="Opsional (diisi penerima)"
                                  className={inputLineClass}
                                />
                              </td>
                            </tr>
                            <tr>
                              <td className="p-2.5 border-r border-slate-300 dark:border-slate-700 align-top">
                                <DigitalSignatureField
                                  label="Tanda Tangan Pembuat Laporan"
                                  signerName={form.pembuatLaporanNama}
                                  value={form.pembuatLaporanTtd}
                                  onChange={(val) => updateField('pembuatLaporanTtd', val)}
                                  compact
                                />
                              </td>
                              <td className="p-2.5 align-top">
                                <DigitalSignatureField
                                  label="Tanda Tangan Penerima Laporan"
                                  signerName={form.penerimaLaporanNama}
                                  value={form.penerimaLaporanTtd}
                                  onChange={(val) => updateField('penerimaLaporanTtd', val)}
                                  compact
                                />
                              </td>
                            </tr>
                            <tr>
                              <td className="p-2.5 border-r border-slate-300 dark:border-slate-700">
                                <label
                                  htmlFor="f-pembuat-tgl"
                                  className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                                >
                                  Tanggal lapor
                                </label>
                                <input
                                  id="f-pembuat-tgl"
                                  type="date"
                                  value={form.pembuatLaporanTanggal}
                                  onChange={(e) =>
                                    updateField('pembuatLaporanTanggal', e.target.value)
                                  }
                                  className={`${inputLineClass} font-mono tabular-nums`}
                                />
                              </td>
                              <td className="p-2.5">
                                <label
                                  htmlFor="f-penerima-tgl"
                                  className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                                >
                                  Tanggal terima
                                </label>
                                <input
                                  id="f-penerima-tgl"
                                  type="date"
                                  value={form.penerimaLaporanTanggal}
                                  onChange={(e) =>
                                    updateField('penerimaLaporanTanggal', e.target.value)
                                  }
                                  className={`${inputLineClass} font-mono tabular-nums`}
                                />
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      <div className="pt-3 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {incidentType === 'tertusuk_jarum'
                              ? 'Pengesahan Diketahui Oleh (Unit HSE · Unit PPI · Unit QRM)'
                              : 'Pengesahan Diketahui Oleh (Unit HSE)'}
                          </p>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-slate-700 dark:text-slate-200 font-medium whitespace-nowrap">
                              {form.kotaPengesahan || 'Jakarta'},
                            </span>
                            <input
                              type="date"
                              aria-label="Tanggal pengesahan Jakarta"
                              value={form.tanggalPengesahan}
                              onChange={(e) => updateField('tanggalPengesahan', e.target.value)}
                              className={`${inputLineClass} font-mono tabular-nums w-36`}
                            />
                          </div>
                        </div>

                        <div
                          className={`grid grid-cols-1 gap-3 text-xs ${
                            incidentType === 'tertusuk_jarum' ? 'md:grid-cols-3' : 'md:max-w-sm'
                          }`}
                        >
                          <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 space-y-2">
                            <p className="text-slate-700 dark:text-slate-200 font-medium text-center">
                              Diketahui Oleh · Unit HSE
                            </p>
                            <DigitalSignatureField
                              label="Tanda Tangan Digital Unit HSE"
                              signerName={form.diketahuiOlehNama || form.diketahuiOlehJabatan || 'Unit Head HSE'}
                              value={form.diketahuiOlehTtd}
                              onChange={(val) => updateField('diketahuiOlehTtd', val)}
                              compact
                            />
                            <input
                              type="text"
                              aria-label="Nama pejabat Unit Head HSE"
                              value={form.diketahuiOlehNama || ''}
                              onChange={(e) => updateField('diketahuiOlehNama', e.target.value)}
                              placeholder="Nama penandatangan HSE (opsional)"
                              className={`${inputLineClass} text-center`}
                            />
                            <p className="font-semibold text-slate-900 dark:text-white text-center">
                              {form.diketahuiOlehJabatan || 'Unit Head HSE'}
                            </p>
                          </div>

                          {/* PPI & QRM hanya untuk Pelaporan Insiden Tertusuk Jarum */}
                          {incidentType === 'tertusuk_jarum' && (
                            <>
                            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 space-y-2">
                              <p className="text-slate-700 dark:text-slate-200 font-medium text-center">
                                Diketahui Oleh · Unit PPI
                              </p>
                              <DigitalSignatureField
                                label="Tanda Tangan Digital Unit PPI"
                                signerName={form.ppiNama || 'Unit PPI'}
                                value={form.ppiTtd}
                                onChange={(val) => updateField('ppiTtd', val)}
                                compact
                              />
                              <input
                                type="text"
                                aria-label="Nama pejabat Unit PPI"
                                value={form.ppiNama || ''}
                                onChange={(e) => updateField('ppiNama', e.target.value)}
                                placeholder="Nama penandatangan PPI (opsional)"
                                className={`${inputLineClass} text-center`}
                              />
                              <p className="font-semibold text-slate-900 dark:text-white text-center">
                                Unit PPI
                              </p>
                            </div>

                            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 space-y-2">
                              <p className="text-slate-700 dark:text-slate-200 font-medium text-center">
                                Diketahui Oleh · Unit QRM
                              </p>
                              <DigitalSignatureField
                                label="Tanda Tangan Digital Unit QRM"
                                signerName={form.qrmNama || 'Unit QRM'}
                                value={form.qrmTtd}
                                onChange={(val) => updateField('qrmTtd', val)}
                                compact
                              />
                              <input
                                type="text"
                                aria-label="Nama pejabat Unit QRM"
                                value={form.qrmNama || ''}
                                onChange={(e) => updateField('qrmNama', e.target.value)}
                                placeholder="Nama penandatangan QRM (opsional)"
                                className={`${inputLineClass} text-center`}
                              />
                              <p className="font-semibold text-slate-900 dark:text-white text-center">
                                Unit QRM
                              </p>
                            </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span>{WORK_ACCIDENT_DOC_CODE}</span>
                    <span>Halaman 2 / 2</span>
                  </div>
                </div>
              </>
            )}

            {/* Compact Portal Classification & Evidence Attachment Strip */}
            <div className="bg-white dark:bg-[#111C2E] rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-4">
                <label
                  htmlFor="f-portal-category"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Kategori Portal HSE
                </label>
                <select
                  id="f-portal-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                  className={inputLineClass}
                >
                  <option value="Kecelakaan Kerja (KAK)">Kecelakaan Kerja (KAK)</option>
                  <option value="Penyakit Akibat Kerja (PAK)">Penyakit Akibat Kerja (PAK)</option>
                  <option value="Near Miss">Near Miss</option>
                  <option value="Kondisi Tidak Aman">Kondisi Tidak Aman</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="f-portal-severity"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Tingkat Keparahan
                </label>
                <select
                  id="f-portal-severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as RiskLevel)}
                  className={inputLineClass}
                >
                  <option value="Rendah">Rendah</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Tinggi">Tinggi</option>
                  <option value="Kritis">Kritis</option>
                </select>
              </div>

              <div className="md:col-span-5">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Lampiran Foto / Bukti Tambahan (Opsional, maks 2 MB)
                </p>
                <div className="flex items-center justify-between gap-2 min-h-[36px] px-2.5 rounded-md border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50">
                  {attachment ? (
                    <div className="flex items-center justify-between gap-2 w-full text-xs text-slate-700 dark:text-slate-200">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Paperclip className="w-3.5 h-3.5 text-[#00A651] shrink-0" />
                        <span className="truncate">{attachment.fileName}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setAttachment(null)}
                        aria-label="Hapus lampiran"
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        PDF, Word, Excel, atau Foto
                      </span>
                      <label className="py-1 px-2.5 rounded-md bg-[#00A651] hover:bg-[#008742] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                        <FileUp className="w-3.5 h-3.5" />
                        <span>Unggah</span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                          className="hidden"
                          onChange={(e) => handleFileChange(e.target.files?.[0])}
                        />
                      </label>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Modal Footer */}
          <div className="px-4 sm:px-6 py-3.5 bg-white dark:bg-[#111C2E] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {activeTypeMeta.docCode} · Status Awal: Merah (Menunggu Verifikasi HSE)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[40px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Mengirim...' : 'Kirim Laporan Insiden'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      <ConfirmDeleteModal
        open={draftDiscardOpen}
        itemName="Draf laporan insiden yang belum selesai"
        itemDetail={
          savedDraft
            ? INCIDENT_TYPE_CATALOG[savedDraft.data.incidentType].label
            : undefined
        }
        onCancel={() => setDraftDiscardOpen(false)}
        onConfirm={discardDraft}
      />
    </div>
  );
}
