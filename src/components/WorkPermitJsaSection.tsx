import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileDown,
  FileText,
  Flame,
  Layers,
  MapPin,
  Paperclip,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  BadgeCheck,
  CalendarClock,
  ClipboardList,
  HardHat,
  Hourglass,
  RefreshCw,
  XCircle,
  X,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  writeFormDraft,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import {
  WORK_PERMIT_FORMS,
  emptyWorkPermitForm,
  flattenWorkPermitForm,
  getWorkPermitFormDef,
} from '../data/workPermitForms';
import {
  WORK_PERMIT_SUBCATEGORY,
  WORK_PERMIT_TYPES,
  computeSafetyChecklistScore,
  isWorkPermitRecord,
  resolveWorkPermitSubType,
  type WorkPermitSubType,
} from '../data/workSafetyConfig';
import type {
  HseRecord,
  RecordStatus,
  ReportAttachment,
  SessionUser,
  WorkPermitFormKind,
  WorkPermitFormPayload,
} from '../types/hse';
import {
  buildSingleWorkPermitReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { FlowStageCards } from './FlowStageCards';
import { loadExportRecipients } from '../utils/exportSignature';
import {
  KELENGKAPAN_DOKUMEN,
  buildWorkPermitDataReport,
  canApproveWorkPermitStage,
  nextWorkPermitStage,
  periodFromFormValues,
  recordStatusForStage,
  syncPeriodToFormValues,
  validateWorkPermitPeriod,
  workPermitApprovalStage,
  workPermitApprovalActionLabel,
  workPermitApprovalStageLabel,
  workPermitApprovalVerb,
  workPermitContractor,
  workPermitDisplayState,
  workPermitExtensionApprovalStage,
  workPermitStage,
  workPermitStageLabel,
  type WorkPermitApprovalStage,
} from '../utils/workPermitFlow';
import type { WorkPermitApproval, WorkPermitFlow } from '../types/hse';
import { SignaturePadField } from './SignaturePad';
import { PengisiSignerField } from './PengisiSignerField';
import {
  initialPengisiSigner,
  normalizePengisiSigner,
  validatePengisiSigner,
} from '../utils/pengisiSigner';
import type { PengisiSigner } from '../types/hse';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface WorkPermitJsaHandle {
  openCreateModal: (defaultType?: WorkPermitSubType) => void;
  openExportReport: () => void;
}

interface WorkPermitJsaSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  records: HseRecord[];
  onCreateRecord: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateRecord: (recordId: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteRecord?: (recordId: string) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, verificationNote: string) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

function formatDateId(isoDate?: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const WorkPermitJsaSection = forwardRef<WorkPermitJsaHandle, WorkPermitJsaSectionProps>(
  function WorkPermitJsaSection(
    { user, theme, records, onCreateRecord, onUpdateRecord, onDeleteRecord, onVerifyRecord, onOpenPrintReport },
    ref
  ) {
    const isDark = theme === 'dark';
    const canVerify =
      user.role === 'ADMIN' || user.role === 'VERIFIKATOR' || user.accessRole === 'security';
    const accessRole = user.accessRole;

    const jsaRecords = useMemo(
      () =>
        records
          .filter(isWorkPermitRecord)
          .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      [records]
    );

    const ym = useYearMonthFilter(jsaRecords, (rec) => rec.date);

    const [permitFilter, setPermitFilter] = useState<'ALL' | WorkPermitSubType>('ALL');
    const [statusFilter, setStatusFilter] = useState<'ALL' | RecordStatus>('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [inspectRecord, setInspectRecord] = useState<HseRecord | null>(null);

    // Form state — tiga formulir izin kerja resmi unggahan pengguna.
    const [formPayload, setFormPayload] = useState<WorkPermitFormPayload>(() =>
      emptyWorkPermitForm('hot')
    );
    const [editing, setEditing] = useState<HseRecord | null>(null);
    const [attachment, setAttachment] = useState<ReportAttachment | undefined>(undefined);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<WorkPermitFormPayload> | null>(null);
    const [draftBannerVisible, setDraftBannerVisible] = useState(false);
    const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
    const [initialFingerprint, setInitialFingerprint] = useState('');

    const [verifyNote, setVerifyNote] = useState('');
    const [emailNote, setEmailNote] = useState('');
    const [flowBusyId, setFlowBusyId] = useState<string | null>(null);
    const [extensionTarget, setExtensionTarget] = useState<HseRecord | null>(null);
    const [extensionForm, setExtensionForm] = useState({
      mulaiTanggal: '', mulaiJam: '', selesaiTanggal: '', selesaiJam: '', keterangan: '',
    });
    // Tanda tangan persetujuan tahap yang sedang dibuka + pilihan
    // Hospital Director (ditentukan Unit HSE saat menyetujui).
    const [approvalSignature, setApprovalSignature] = useState<string | undefined>(undefined);
    const [hospitalDirectorChecked, setHospitalDirectorChecked] = useState(false);
    const [directorName, setDirectorName] = useState('');
    const [directorSignature, setDirectorSignature] = useState<string | undefined>(undefined);
    const expiryNotifiedRef = useRef<Set<string>>(new Set());
    const [extensionError, setExtensionError] = useState('');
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

    const activeFormDef = getWorkPermitFormDef(formPayload.kind);

    const countsByType = useMemo(() => {
      const counts: Record<WorkPermitSubType, number> = {
        'High Work Permit': 0,
        'Confined Space Permit': 0,
        'Hot Work Permit': 0,
        'Izin Kerja Umum': 0,
      };
      for (const rec of jsaRecords) {
        counts[resolveWorkPermitSubType(rec)] += 1;
      }
      return counts;
    }, [jsaRecords]);


    // Alur izin kerja berurutan: kontraktor → Security → Unit HSE →
    // FMS → berlangsung maks 3 hari → selesai / perpanjangan.
    const pendingApproval = jsaRecords.filter((r) => workPermitApprovalStage(r) !== null);
    const pendingByStage = (stage: WorkPermitApprovalStage) =>
      pendingApproval.filter((r) => workPermitApprovalStage(r) === stage).length;
    const pendingExtension = jsaRecords.filter(
      (r) => r.workPermitFormData?.flow?.perpanjanganMenunggu
    );
    const runningCount = jsaRecords.filter((r) =>
      ['berlangsung', 'mendekati-habis', 'disetujui-belum-mulai'].includes(
        workPermitDisplayState(r)
      )
    ).length;
    const finishedCount = jsaRecords.filter((r) => workPermitStage(r) === 'selesai').length;
    const expiringSoon = jsaRecords.filter(
      (r) => workPermitDisplayState(r) === 'mendekati-habis'
    );
    const overduePermits = jsaRecords.filter(
      (r) => workPermitDisplayState(r) === 'lewat-3-hari'
    );
    const recipientsWithEmail = loadExportRecipients().filter((r) => r.email?.trim());

    useEffect(() => {
      if (
        (pendingApproval.length > 0 || pendingExtension.length > 0 || overduePermits.length > 0) &&
        recipientsWithEmail.length === 0
      ) {
        setEmailNote(
          'Notifikasi email izin kerja belum terkirim: daftar penerima belum ada yang memiliki alamat email untuk Unit HSE/FMS/Security. Isi email penerima di Kontrol Pengguna (daftar resmi masih menunggu); antrean di web ini tetap tampil.'
        );
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pendingApproval.length, pendingExtension.length, overduePermits.length]);

    /**
     * Email ke Unit HSE, FMS, dan Security lewat mekanisme penerima
     * yang ada: penerima dipilih dari daftar penerima berdasarkan
     * jabatan/namanya, dan hanya yang punya alamat email yang
     * dikirimi. Pihak yang belum punya penerima beremail dinyatakan
     * apa adanya, tidak dikarang alamatnya.
     */
    const notifyPartiesByEmail = async (kind: string, title: string, message: string) => {
      const parties: Array<{ key: string; label: string; match: RegExp }> = [
        { key: 'hse', label: 'Unit HSE', match: /hse|\bk3\b/i },
        { key: 'fms', label: 'FMS', match: /fms/i },
        { key: 'security', label: 'Security', match: /security|keamanan/i },
      ];
      const missing: string[] = [];
      let sent = 0;
      let failed = 0;
      for (const party of parties) {
        const targets = recipientsWithEmail.filter((r) =>
          party.match.test(`${r.title} ${r.name}`)
        );
        if (targets.length === 0) {
          missing.push(party.label);
          continue;
        }
        for (const recipient of targets) {
          try {
            const res = await fetch('/api/notify-verifier', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                kind,
                to: recipient.email,
                recipientName: recipient.name,
                title,
                message,
              }),
            });
            const data = (await res.json().catch(() => ({}))) as { status?: string };
            if (data.status === 'terkirim') sent += 1;
            else failed += 1;
          } catch {
            failed += 1;
          }
        }
      }
      const parts: string[] = [];
      if (sent > 0) parts.push(`Email terkirim ke ${sent} penerima Unit HSE/FMS/Security yang memiliki email.`);
      if (missing.length > 0) {
        parts.push(
          `Email ke ${missing.join(', ')} belum terkirim: belum ada penerima beremail untuk pihak itu di Kontrol Pengguna.`
        );
      }
      if (failed > 0 && sent === 0) {
        parts.push('Email belum terkirim (layanan email belum aktif/gagal); antrean di web ini tetap tampil.');
      }
      setEmailNote(parts.join(' '));
      return sent > 0 ? 'terkirim' : missing.length === parties.length ? 'belum-ada-email' : 'gagal';
    };
    // Nama lama dipertahankan untuk pemanggilan yang sudah ada.
    const notifyHseByEmail = notifyPartiesByEmail;

    const updateFlow = async (
      rec: HseRecord,
      flowPatch: Partial<WorkPermitFlow>,
      extra: Record<string, unknown> = {}
    ) => {
      if (!rec.workPermitFormData) return;
      const flow: WorkPermitFlow = {
        ...(rec.workPermitFormData.flow ?? { stage: workPermitStage(rec) }),
        ...flowPatch,
      };
      setFlowBusyId(rec.id);
      try {
        await onUpdateRecord(rec.id, {
          status: recordStatusForStage(flow.stage),
          workPermitFormData: { ...rec.workPermitFormData, flow },
          ...extra,
        });
        setInspectRecord((prev): HseRecord | null =>
          prev && prev.id === rec.id && rec.workPermitFormData
            ? {
                ...prev,
                status: recordStatusForStage(flow.stage),
                workPermitFormData: { ...rec.workPermitFormData, flow },
              }
            : prev
        );
      } finally {
        setFlowBusyId(null);
      }
    };

    const approvalOf = (stage: WorkPermitApprovalStage): WorkPermitApproval => ({
      oleh: user.name,
      username: user.username,
      pada: new Date().toISOString(),
      tandaTanganDataUrl: approvalSignature,
      catatan: verifyNote.trim() || undefined,
      // Tahap FMS oleh Fabian/Unit HSE = pelaksana sementara selama
      // akun FMS belum dibuat; dicatat apa adanya.
      ...(stage === 'fms' && accessRole !== 'fmsga'
        ? { sebagaiPelaksanaSementara: true }
        : {}),
    });

    const openInspect = (rec: HseRecord) => {
      setInspectRecord(rec);
      setVerifyNote(rec.verificationNote ?? '');
      setApprovalSignature(undefined);
      setHospitalDirectorChecked(
        Boolean(rec.workPermitFormData?.flow?.hospitalDirectorDiperlukan)
      );
      setDirectorName(rec.workPermitFormData?.flow?.hospitalDirectorOleh ?? '');
      setDirectorSignature(rec.workPermitFormData?.flow?.hospitalDirectorTandaTanganDataUrl);
    };

    /** Setujui tahap yang sedang ditunggu (Security → Unit HSE → FMS). */
    const approvePermit = async (rec: HseRecord) => {
      const stage = workPermitApprovalStage(rec);
      if (!stage || !canApproveWorkPermitStage(accessRole, stage)) return;
      if (!approvalSignature) {
        setEmailNote(
          `${workPermitApprovalActionLabel(stage)} wajib bertanda tangan: tanda tangani dulu pada panel persetujuan.`
        );
        return;
      }
      const approval = approvalOf(stage);
      const next = nextWorkPermitStage(stage);
      await updateFlow(rec, {
        stage: next,
        ...(stage === 'security' ? { persetujuanSecurity: approval } : {}),
        ...(stage === 'hse'
          ? {
              persetujuanHse: approval,
              hospitalDirectorDiperlukan: hospitalDirectorChecked,
            }
          : {}),
        ...(stage === 'fms'
          ? {
              persetujuanFms: approval,
              disetujuiOleh: user.name,
              disetujuiPada: approval.pada,
            }
          : {}),
      });
      setApprovalSignature(undefined);
      void notifyPartiesByEmail(
        'izin-kerja-persetujuan',
        `Izin kerja ${rec.code} — ${stage === 'security' ? 'Mengetahui Security' : `disetujui ${workPermitApprovalStageLabel(stage)}`}`,
        next === 'disetujui'
          ? `Izin kerja ${rec.title} (${rec.code}) oleh ${workPermitContractor(rec)} sudah diketahui Security serta disetujui Unit HSE dan FMS. Kontraktor boleh bekerja sesuai masa berlaku izin.`
          : `Izin kerja ${rec.title} (${rec.code}) oleh ${workPermitContractor(rec)} ${stage === 'security' ? 'sudah diketahui Security (Mengetahui Security)' : `sudah disetujui ${workPermitApprovalStageLabel(stage)}`} dan kini menunggu persetujuan ${stage === 'security' ? 'Unit HSE' : 'FMS'}.`
      );
    };

    const rejectPermit = async (rec: HseRecord) => {
      const stage = workPermitApprovalStage(rec);
      await updateFlow(rec, {
        stage: 'ditolak',
        ditolakOleh: stage
          ? `${workPermitApprovalStageLabel(stage)} — ${user.name}`
          : user.name,
        ditolakPada: new Date().toISOString(),
        catatanPenolakan: verifyNote.trim() || undefined,
      });
      void notifyPartiesByEmail(
        'izin-kerja-ditolak',
        `Izin kerja ditolak — ${rec.code}`,
        `Izin kerja ${rec.title} (${rec.code}) oleh ${workPermitContractor(rec)} ditolak pada tahap ${stage ? workPermitApprovalStageLabel(stage) : 'persetujuan'} oleh ${user.name}.${verifyNote.trim() ? ` Catatan: ${verifyNote.trim()}` : ''}`
      );
    };

    /** Catat tanda tangan Hospital Director bila HSE menentukannya perlu. */
    const saveDirectorSignature = async (rec: HseRecord) => {
      if (!directorName.trim() || !directorSignature) {
        setEmailNote('Nama dan tanda tangan Hospital Director wajib diisi.');
        return;
      }
      await updateFlow(rec, {
        hospitalDirectorDiperlukan: true,
        hospitalDirectorOleh: directorName.trim(),
        hospitalDirectorPada: new Date().toISOString(),
        hospitalDirectorTandaTanganDataUrl: directorSignature,
      });
    };

    const finishPermit = async (rec: HseRecord) => {
      await updateFlow(rec, {
        stage: 'selesai',
        selesaiOleh: user.name,
        selesaiPada: new Date().toISOString(),
        perpanjanganMenunggu: undefined,
      });
      void notifyPartiesByEmail(
        'izin-kerja-selesai',
        `Izin kerja selesai — ${rec.code}`,
        `Pekerjaan ${rec.title} (${rec.code}) oleh ${workPermitContractor(rec)} sudah ditandai selesai dalam masa berlaku izin. Silakan periksa di menu Keselamatan Kerja > Izin Kerja.`
      );
    };

    const openExtension = (rec: HseRecord) => {
      const period = periodFromFormValues(rec.workPermitFormData);
      // Formulir perpanjangan terisi dari izin lama: mulai dari akhir
      // masa berlaku lama, selesai usulan maks 3 hari sesudahnya,
      // keterangan dari izin lama; kontraktor tinggal mengubah
      // tanggal/keterangan yang perlu.
      const mulai = period.selesaiTanggal;
      let selesaiUsulan = '';
      if (mulai) {
        const d = new Date(`${mulai}T00:00:00+07:00`);
        if (!Number.isNaN(d.getTime())) {
          d.setDate(d.getDate() + 3);
          selesaiUsulan = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
        }
      }
      setExtensionTarget(rec);
      setExtensionForm({
        mulaiTanggal: mulai,
        mulaiJam: period.selesaiJam,
        selesaiTanggal: selesaiUsulan,
        selesaiJam: period.selesaiJam,
        keterangan: rec.workPermitFormData?.flow?.keterangan ?? '',
      });
      setExtensionError('');
    };

    const submitExtension = async () => {
      if (!extensionTarget) return;
      const error = validateWorkPermitPeriod(
        extensionForm.mulaiTanggal,
        extensionForm.mulaiJam,
        extensionForm.selesaiTanggal,
        extensionForm.selesaiJam
      );
      if (error) {
        setExtensionError(error);
        return;
      }
      const rec = extensionTarget;
      await updateFlow(rec, {
        perpanjanganMenunggu: {
          mulaiTanggal: extensionForm.mulaiTanggal,
          mulaiJam: extensionForm.mulaiJam,
          selesaiTanggal: extensionForm.selesaiTanggal,
          selesaiJam: extensionForm.selesaiJam,
          keterangan: extensionForm.keterangan.trim() || undefined,
          diajukanOleh: user.name,
          diajukanPada: new Date().toISOString(),
          stage: 'menunggu-security',
        },
      });
      setExtensionTarget(null);
      void notifyPartiesByEmail(
        'izin-kerja-perpanjangan',
        `Perpanjangan izin kerja diajukan — ${rec.code}`,
        `Kontraktor ${workPermitContractor(rec)} mengajukan perpanjangan izin kerja ${rec.title} (${rec.code}) sampai ${extensionForm.selesaiTanggal} pukul ${extensionForm.selesaiJam} WIB. Perpanjangan menunggu Mengetahui Security lalu persetujuan Unit HSE → FMS di menu Keselamatan Kerja > Izin Kerja.`
      );
    };

    /** Setujui tahap perpanjangan yang ditunggu; tahap terakhir menerapkan masa berlaku baru. */
    const approveExtension = async (rec: HseRecord) => {
      const pending = rec.workPermitFormData?.flow?.perpanjanganMenunggu;
      if (!pending || !rec.workPermitFormData) return;
      const stage = workPermitExtensionApprovalStage(pending);
      if (!stage || !canApproveWorkPermitStage(accessRole, stage)) return;
      if (!approvalSignature) {
        setEmailNote(
          `Perpanjangan tahap ${workPermitApprovalActionLabel(stage)} wajib bertanda tangan: tanda tangani dulu pada panel persetujuan.`
        );
        return;
      }
      const approval = approvalOf(stage);
      const withApproval = {
        ...pending,
        ...(stage === 'security' ? { persetujuanSecurity: approval } : {}),
        ...(stage === 'hse'
          ? { persetujuanHse: approval, hospitalDirectorDiperlukan: hospitalDirectorChecked }
          : {}),
        ...(stage === 'fms' ? { persetujuanFms: approval } : {}),
      };
      setApprovalSignature(undefined);
      if (stage !== 'fms') {
        await updateFlow(rec, {
          perpanjanganMenunggu: {
            ...withApproval,
            stage: nextWorkPermitStage(stage) as 'menunggu-hse' | 'menunggu-fms',
          },
        });
        return;
      }
      const approved = {
        ...withApproval,
        stage: 'disetujui' as const,
        disetujuiOleh: user.name,
        disetujuiPada: approval.pada,
      };
      const flow: WorkPermitFlow = {
        ...(rec.workPermitFormData.flow ?? { stage: 'disetujui' as const }),
        stage: 'disetujui',
        mulaiTanggal: pending.mulaiTanggal,
        mulaiJam: pending.mulaiJam,
        selesaiTanggal: pending.selesaiTanggal,
        selesaiJam: pending.selesaiJam,
        keterangan: pending.keterangan ?? rec.workPermitFormData.flow?.keterangan,
        hospitalDirectorDiperlukan:
          pending.hospitalDirectorDiperlukan ??
          rec.workPermitFormData.flow?.hospitalDirectorDiperlukan,
        perpanjanganMenunggu: undefined,
        riwayatPerpanjangan: [
          ...(rec.workPermitFormData.flow?.riwayatPerpanjangan ?? []),
          approved,
        ],
      };
      setFlowBusyId(rec.id);
      try {
        await onUpdateRecord(rec.id, {
          status: recordStatusForStage('disetujui'),
          date: pending.mulaiTanggal,
          dueDate: pending.selesaiTanggal,
          workPermitFormData: {
            ...rec.workPermitFormData,
            values: syncPeriodToFormValues(rec.workPermitFormData, pending),
            flow,
          },
        });
        setInspectRecord((prev): HseRecord | null =>
          prev && prev.id === rec.id && rec.workPermitFormData
            ? { ...prev, status: recordStatusForStage('disetujui'), workPermitFormData: { ...rec.workPermitFormData, flow } }
            : prev
        );
      } finally {
        setFlowBusyId(null);
      }
      void notifyPartiesByEmail(
        'izin-kerja-perpanjangan-disetujui',
        `Perpanjangan izin kerja disetujui — ${rec.code}`,
        `Perpanjangan izin kerja ${rec.title} (${rec.code}) oleh ${workPermitContractor(rec)} sudah diketahui Security serta disetujui Unit HSE dan FMS sampai ${pending.selesaiTanggal} pukul ${pending.selesaiJam} WIB.`
      );
    };

    const rejectExtension = async (rec: HseRecord) => {
      const pending = rec.workPermitFormData?.flow?.perpanjanganMenunggu;
      const stage = workPermitExtensionApprovalStage(pending);
      await updateFlow(rec, { perpanjanganMenunggu: undefined });
      void notifyPartiesByEmail(
        'izin-kerja-perpanjangan-ditolak',
        `Perpanjangan izin kerja ditolak — ${rec.code}`,
        `Perpanjangan izin kerja ${rec.title} (${rec.code}) ditolak pada tahap ${stage ? workPermitApprovalStageLabel(stage) : 'persetujuan'} oleh ${user.name}.`
      );
    };

    // Email saat izin mendekati habis / lewat masa berlaku (sekali per
    // masa berlaku), ke Unit HSE, FMS, dan Security beremail.
    useEffect(() => {
      if (!['fabian', 'hse', 'security', 'fmsga'].includes(accessRole ?? '')) return;
      const targets = jsaRecords.filter((rec) =>
        ['mendekati-habis', 'lewat-3-hari'].includes(workPermitDisplayState(rec))
      );
      for (const rec of targets) {
        const period = periodFromFormValues(rec.workPermitFormData);
        const key = `${rec.id}:${period.selesaiTanggal}:${workPermitDisplayState(rec)}`;
        if (expiryNotifiedRef.current.has(key)) continue;
        if (rec.workPermitFormData?.flow?.emailStatus === key) continue;
        expiryNotifiedRef.current.add(key);
        void (async () => {
          const status = await notifyPartiesByEmail(
            workPermitDisplayState(rec) === 'lewat-3-hari'
              ? 'izin-kerja-lewat-masa-berlaku'
              : 'izin-kerja-mendekati-habis',
            workPermitDisplayState(rec) === 'lewat-3-hari'
              ? `Izin kerja lewat masa berlaku — ${rec.code}`
              : `Izin kerja mendekati habis masa berlaku — ${rec.code}`,
            `Izin kerja ${rec.title} (${rec.code}) oleh ${workPermitContractor(rec)} berlaku sampai ${period.selesaiTanggal} pukul ${period.selesaiJam} WIB. Bila pekerjaan belum selesai, kontraktor wajib mengajukan perpanjangan (tombol Perpanjang) yang diketahui Security lalu disetujui Unit HSE → FMS.`
          );
          if (status === 'terkirim') {
            await updateFlow(rec, {
              emailNotifiedAt: new Date().toISOString(),
              emailStatus: key,
            }).catch(() => undefined);
          }
        })();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [jsaRecords.length, overduePermits.length, expiringSoon.length]);

    const filteredRecords = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return ym.filtered.filter((rec) => {
        const subType = resolveWorkPermitSubType(rec);
        // Ruang Terbatas lama sudah gabung ke Ketinggian: ikut tampil pada filter gabungan.
        const matchesFilter =
          permitFilter === 'ALL' ||
          subType === permitFilter ||
          (permitFilter === 'High Work Permit' && subType === 'Confined Space Permit');
        if (!matchesFilter) return false;
        if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
        if (!q) return true;
        return [
          rec.code,
          rec.title,
          rec.location,
          rec.pic,
          rec.rcaSummary ?? '',
          rec.notes ?? '',
          subType,
          rec.attachment?.fileName ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [ym.filtered, permitFilter, statusFilter, searchQuery]);

    const DRAFT_KEY = 'mhkn_hse_izin_kerja_draft_v1';
    const fingerprint = JSON.stringify(formPayload);
    const {
      savedAt: draftSavedAt,
      warning: draftWarning,
      resetTouched: resetDraftTouched,
    } = useFormDraftAutosave<WorkPermitFormPayload>({
      key: DRAFT_KEY,
      enabled: formOpen && !editing && !draftBannerVisible,
      fingerprint,
      initialFingerprint,
      buildDraft: () => formPayload,
      onSaved: (savedAt) => setSavedDraft({ savedAt, data: formPayload }),
    });

    const kindForType = (type: WorkPermitSubType): WorkPermitFormKind =>
      type === 'Izin Kerja Umum' ? 'umum' : type === 'High Work Permit' ? 'height' : 'hot';

    const openCreateModal = (defaultType?: WorkPermitSubType) => {
      const chosenType =
        defaultType ?? (permitFilter !== 'ALL' ? permitFilter : 'Hot Work Permit');
      const initPengisi = initialPengisiSigner(user);
      const baseForm = emptyWorkPermitForm(kindForType(chosenType));
      const next: WorkPermitFormPayload = {
        ...baseForm,
        values: {
          ...baseForm.values,
          pengisiNama: initPengisi.name,
          pengisiUnit: initPengisi.unit,
        },
        flow: { stage: 'menunggu-security', kelengkapan: {} },
      };
      setEditing(null);
      setFormPayload(next);
      setAttachment(undefined);
      setFormError('');
      const fp = JSON.stringify(next);
      setInitialFingerprint(fp);
      resetDraftTouched();
      const existing = readFormDraft<WorkPermitFormPayload>(DRAFT_KEY);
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
      if (!rec.workPermitFormData) return;
      setEditing(rec);
      setFormPayload({
        ...emptyWorkPermitForm(rec.workPermitFormData.kind),
        ...rec.workPermitFormData,
        values: {
          ...rec.workPermitFormData.values,
          pengisiNama:
            rec.workPermitFormData.values.pengisiNama ??
            initialPengisiSigner(user, rec.pengisi).name,
          pengisiUnit:
            rec.workPermitFormData.values.pengisiUnit ??
            initialPengisiSigner(user, rec.pengisi).unit,
          pengisiTtd:
            rec.workPermitFormData.values.pengisiTtd ??
            rec.pengisi?.signatureDataUrl ??
            '',
        },
        checks: { ...rec.workPermitFormData.checks },
        selected: { ...rec.workPermitFormData.selected },
        flow: rec.workPermitFormData.flow
          ? { ...rec.workPermitFormData.flow, kelengkapan: { ...rec.workPermitFormData.flow.kelengkapan } }
          : { stage: workPermitStage(rec), ...periodFromFormValues(rec.workPermitFormData), kelengkapan: {} },
      });
      setAttachment(rec.attachment);
      setFormError('');
      setDraftBannerVisible(false);
      setFormOpen(true);
    };

    const handleCloseForm = () => {
      if (!editing && fingerprint !== initialFingerprint) {
        writeFormDraft(DRAFT_KEY, formPayload);
      }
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
    const setCheck = (key: string, value: string) =>
      setFormPayload((prev) => ({ ...prev, checks: { ...prev.checks, [key]: value } }));

    const openExportReport = () => {
      onOpenPrintReport(
        buildWorkPermitDataReport(filteredRecords, user.name, { year: ym.year, month: ym.month })
      );
    };

    useImperativeHandle(ref, () => ({
      openCreateModal,
      openExportReport,
    }));

    const handleAttachmentChange = (file?: File) => {
      if (!file) return;
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFormError('Ukuran dokumen JSA maksimal 4 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachment({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            dataUrl: reader.result,
            uploadedAt: new Date().toISOString(),
          });
          setFormError('');
        }
      };
      reader.readAsDataURL(file);
    };

    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      const def = activeFormDef;
      for (const f of def.fields) {
        if (f.required && !(formPayload.values[f.key] ?? '').trim()) {
          setFormError(`${f.label} wajib diisi.`);
          return;
        }
      }
      const flowIn: WorkPermitFlow = formPayload.flow ?? { stage: 'menunggu-security' };
      const period = {
        mulaiTanggal: flowIn.mulaiTanggal ?? '',
        mulaiJam: flowIn.mulaiJam ?? '',
        selesaiTanggal: flowIn.selesaiTanggal ?? '',
        selesaiJam: flowIn.selesaiJam ?? '',
      };
      const periodError = validateWorkPermitPeriod(
        period.mulaiTanggal, period.mulaiJam, period.selesaiTanggal, period.selesaiJam
      );
      if (periodError) {
        setFormError(periodError);
        return;
      }
      if (!flowIn.namaKontraktorVendor?.trim()) {
        setFormError('Nama kontraktor/vendor wajib diisi.');
        return;
      }
      const pengisiValue: PengisiSigner = {
        name: formPayload.values.pengisiNama ?? '',
        unit: formPayload.values.pengisiUnit ?? '',
        signatureDataUrl: formPayload.values.pengisiTtd || undefined,
        username: user.username,
      };
      const pengisiError = validatePengisiSigner(pengisiValue, user);
      if (pengisiError) {
        setFormError(pengisiError);
        return;
      }
      const syncedPayload: WorkPermitFormPayload = {
        ...formPayload,
        values: syncPeriodToFormValues(formPayload, period),
        flow: {
          ...flowIn,
          stage: editing ? flowIn.stage : 'menunggu-security',
          diajukanOleh: flowIn.diajukanOleh ?? user.name,
          diajukanPada: flowIn.diajukanPada ?? new Date().toISOString(),
        },
      };
      const v = syncedPayload.values;
      const title =
        formPayload.kind === 'hot'
          ? v.namaPekerjaan?.trim()
          : formPayload.kind === 'umum'
            ? v.deskripsiPekerjaan?.trim()
            : v.deskripsiPekerjaan?.trim();
      const location =
        formPayload.kind === 'umum'
          ? v.pemohon?.trim()
          : v.lokasi?.trim();
      const date = period.mulaiTanggal;
      const dueDate = period.selesaiTanggal;
      const pic =
        v.pemohon?.trim() ||
        v.ttdHso?.trim() ||
        v.melakukanPekerjaan?.trim() ||
        user.name;
      const yaTidak = def.checkGroups
        .filter((g) => g.mode === 'ya-tidak')
        .flatMap((g) => g.items.map((_, idx) => formPayload.checks[`${g.id}-${idx}`] ?? ''));
      void yaTidak;
      const payload: Record<string, unknown> = {
        moduleId: 'k3_keselamatan_kerja',
        subCategory: WORK_PERMIT_SUBCATEGORY,
        flowDetail: `HSE → Keselamatan Kerja → Izin Kerja → ${def.title}`,
        title: title || def.title,
        reportTitle: `${def.title} — ${title || def.indonesianLabel}`,
        location: location || 'Mayapada Hospital Kuningan',
        date,
        dueDate,
        pic,
        riskLevel: 'Tinggi',
        status: recordStatusForStage(syncedPayload.flow?.stage ?? 'menunggu-security'),
        documentRef: def.subType,
        rcaSummary:
          flowIn.namaKontraktorVendor?.trim() ||
          v.namaKontraktor?.trim() || v.melakukanPekerjaan?.trim() || v.pemohon?.trim() || '',
        checklist: def.checkGroups.flatMap((g) =>
          g.items.map((item, idx) => ({
            id: `${g.id}-${idx}`,
            label: `${g.title} — ${item}`,
            checked:
              g.mode === 'ya-tidak'
                ? formPayload.checks[`${g.id}-${idx}`] === 'Ya'
                : (formPayload.selected[g.id] ?? []).includes(item),
          }))
        ),
        notes: flowIn.keterangan?.trim()
          ? `${def.title} (${def.formCode}) · ${flowIn.keterangan.trim()}`
          : `${def.title} (${def.formCode})${editing ? ` · Nomor Dokumen ${editing.code}` : ''}`,
        attachment,
        pengisi: normalizePengisiSigner(pengisiValue, user),
        workPermitFormData: syncedPayload,
      };
      setSubmitting(true);
      setFormError('');
      try {
        if (editing) {
          await onUpdateRecord(editing.id, payload);
        } else {
          await onCreateRecord(payload);
          void notifyHseByEmail(
            'izin-kerja-diajukan',
            `Izin kerja baru diajukan — ${title || def.title}`,
            `Kontraktor ${flowIn.namaKontraktorVendor} mengajukan ${def.displayTitle} untuk pekerjaan ${title || def.title} pada ${period.mulaiTanggal} pukul ${period.mulaiJam} WIB sampai ${period.selesaiTanggal} pukul ${period.selesaiJam} WIB. Izin menunggu Mengetahui Security lalu persetujuan Unit HSE → FMS sebelum pekerjaan dimulai, di menu Keselamatan Kerja > Izin Kerja.`
          );
          clearFormDraft(DRAFT_KEY);
          setSavedDraft(null);
          setDraftBannerVisible(false);
        }
        setFormOpen(false);
        setEditing(null);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan izin kerja.');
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

    const verifiedCount = jsaRecords.filter((r) => ['disetujui','selesai'].includes(workPermitStage(r))).length;
    const withArchiveCount = jsaRecords.filter((r) => Boolean(r.attachment)).length;

    return (
      <div className="space-y-4">
        {/* Intro Banner + 3 Sub-Category Quick Selectors */}
        <div
          className={`rounded-xl border px-5 py-4 space-y-3.5 ${
            isDark
              ? 'bg-[#0F2440] border-sky-800/70 text-slate-100'
              : 'bg-[#EFF6FC] border-[#B8D4EE] text-[#003B73]'
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0054A6] dark:text-sky-300">
              <FileText className="w-4 h-4 shrink-0" />
              <span>Izin Kerja (Work Permit) · Arsip &amp; Pengelolaan Dokumen JSA</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openExportReport}
                className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isDark
                    ? 'border-sky-700 bg-slate-900 text-sky-200 hover:bg-slate-800'
                    : 'border-[#B8D4EE] bg-white text-[#0054A6] hover:bg-sky-50'
                }`}
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export Data Izin Kerja</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Isi Izin Kerja</span>
              </button>
            </div>
          </div>

          {/* 3 Special Work Permit Sub-Category Cards — style warna alur pelaporan insiden */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {WORK_PERMIT_FORMS.map((formDef) => {
              const item = WORK_PERMIT_TYPES.find((w) => w.type === formDef.subType) ?? WORK_PERMIT_TYPES[0];
              const selected = permitFilter === item.type;
              const Icon =
                formDef.kind === 'height' ? Layers : formDef.kind === 'umum' ? ShieldCheck : Flame;
              // Warna mengikuti makna jenis izin, pola kartu gradasi alur pelaporan insiden:
              // panas = oranye-merah api, umum = biru langit, ketinggian = indigo.
              const tone =
                formDef.kind === 'hot'
                  ? {
                      card: 'bg-gradient-to-br from-orange-50 via-amber-50 to-red-50 dark:from-orange-950/50 dark:via-amber-950/40 dark:to-red-950/50 border-orange-200/80 dark:border-orange-800/60',
                      bar: 'bg-gradient-to-r from-amber-400 via-orange-500 to-red-500',
                      iconTile: 'bg-gradient-to-br from-amber-400 to-red-500',
                      subtitle: 'text-orange-700 dark:text-orange-300',
                      badge: 'bg-orange-100 text-orange-700 dark:bg-orange-900/60 dark:text-orange-200',
                      ring: 'ring-2 ring-orange-500 border-orange-500 shadow-[0_12px_32px_-16px_rgba(249,115,22,0.55)]',
                    }
                  : formDef.kind === 'umum'
                    ? {
                        card: 'bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-50 dark:from-sky-950/50 dark:via-blue-950/40 dark:to-cyan-950/50 border-sky-200/80 dark:border-sky-800/60',
                        bar: 'bg-gradient-to-r from-sky-400 via-[#005EB8] to-cyan-500',
                        iconTile: 'bg-gradient-to-br from-sky-400 to-[#005EB8]',
                        subtitle: 'text-[#0054A6] dark:text-sky-300',
                        badge: 'bg-sky-100 text-[#0054A6] dark:bg-sky-900/60 dark:text-sky-200',
                        ring: 'ring-2 ring-[#005EB8] border-[#005EB8] shadow-[0_12px_32px_-16px_rgba(0,94,184,0.55)]',
                      }
                    : {
                        card: 'bg-gradient-to-br from-indigo-50 via-violet-50 to-emerald-50 dark:from-indigo-950/50 dark:via-violet-950/40 dark:to-emerald-950/50 border-indigo-200/80 dark:border-indigo-800/60',
                        bar: 'bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500',
                        iconTile: 'bg-gradient-to-br from-indigo-500 to-violet-600',
                        subtitle: 'text-indigo-700 dark:text-indigo-300',
                        badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-200',
                        ring: 'ring-2 ring-indigo-500 border-indigo-500 shadow-[0_12px_32px_-16px_rgba(99,102,241,0.55)]',
                      };
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => setPermitFilter((prev) => (prev === item.type ? 'ALL' : item.type))}
                  className={`text-left rounded-2xl border overflow-hidden cursor-pointer transition-shadow hover:shadow-[0_12px_32px_-16px_rgba(0,84,166,0.35)] ${tone.card} ${
                    selected ? tone.ring : ''
                  }`}
                >
                  <div className={`h-1.5 w-full ${tone.bar}`} />
                  <div className="p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                        <span
                          className={`w-8 h-8 rounded-xl ${tone.iconTile} text-white shadow-sm flex items-center justify-center shrink-0`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span>{formDef.displayTitle}</span>
                      </span>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded-full ${tone.badge}`}
                      >
                        {countsByType[item.type] + (formDef.kind === 'height' ? countsByType['Confined Space Permit'] : 0)} Dok.
                      </span>
                    </div>
                    <p className={`text-[11px] font-semibold mt-1.5 ml-10 ${tone.subtitle}`}>
                      {formDef.displaySubtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>


        {/* Alur izin kerja berwarna gaya alur pelaporan insiden */}
        <FlowStageCards
          title="Alur Izin Kerja"
          ariaLabel="Alur izin kerja"
          steps={[
            {
              label: 'Diajukan Kontraktor',
              desc: 'Kontraktor tamu mengisi formulir izin kerja',
              icon: HardHat,
              badge: `${pendingApproval.length} Dok.`,
              state: pendingApproval.length > 0 ? 'active' : 'pending',
            },
            {
              label: 'Mengetahui Security',
              desc: 'Security memeriksa dan mengetahui bertanda tangan',
              icon: ShieldCheck,
              badge: `${pendingByStage('security')} menunggu`,
              state: pendingByStage('security') > 0 ? 'active' : 'pending',
            },
            {
              label: 'Disetujui Unit HSE',
              desc: 'Unit HSE wajib menyetujui; menentukan perlu/tidaknya tanda tangan Hospital Director',
              icon: BadgeCheck,
              badge: `${pendingByStage('hse')} menunggu`,
              state: pendingByStage('hse') > 0 ? 'active' : 'pending',
            },
            {
              label: 'Disetujui FMS',
              desc: 'FMS wajib menyetujui (sementara akun fmsga/Kadept FMSGA atau Fabian/Unit HSE); sesudahnya kontraktor boleh bekerja',
              icon: ClipboardCheck,
              badge: `${pendingByStage('fms')} menunggu`,
              state: pendingByStage('fms') > 0 ? 'active' : 'pending',
            },
            {
              label: 'Pekerjaan Berlangsung (Maks 3 Hari)',
              desc: 'Masa berlaku hanya 3 hari; belum selesai wajib perpanjangan',
              icon: CalendarClock,
              badge: `${overduePermits.length} lewat`,
              state: overduePermits.length > 0 ? 'active' : 'pending',
            },
            {
              label: 'Selesai',
              desc: 'Pekerjaan selesai dalam masa berlaku; Unit HSE, FMS & Security ternotifikasi email',
              icon: CheckCircle2,
              badge: `${finishedCount} Dok.`,
              branch: true,
              stageLabel: '6A',
              state: finishedCount > 0 ? 'done' : 'pending',
            },
            {
              label: 'Perpanjangan',
              desc: 'Tombol Perpanjang: formulir terisi dari izin lama, Mengetahui Security → persetujuan Unit HSE → FMS lagi',
              icon: RefreshCw,
              badge: `${pendingExtension.length} menunggu`,
              branch: true,
              stageLabel: '6B',
              state: pendingExtension.length > 0 ? 'active' : 'pending',
            },
          ]}
        />

        {(overduePermits.length > 0 || expiringSoon.length > 0 || emailNote) && (
          <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 space-y-1.5">
            {overduePermits.map((rec) => (
              <p key={rec.id} className="text-xs font-semibold text-red-700 dark:text-red-300 flex items-start gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Izin kerja {rec.code} ({rec.title} — {workPermitContractor(rec)}) sudah lewat masa
                  berlaku 3 hari dan belum ditandai selesai. Kontraktor wajib memperpanjang izin kerja (tombol Perpanjang).
                </span>
              </p>
            ))}
            {expiringSoon.map((rec) => (
              <p key={rec.id} className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-start gap-1.5">
                <Hourglass className="w-4 h-4 shrink-0" />
                <span>
                  Izin kerja {rec.code} ({rec.title}) mendekati habis masa berlakunya. Bila pekerjaan
                  belum selesai, segera ajukan perpanjangan.
                </span>
              </p>
            ))}
            {emailNote && <p className="text-[11px] text-red-600/80 dark:text-red-400/80">{emailNote}</p>}
          </div>
        )}

        {(pendingApproval.length > 0 || pendingExtension.length > 0) && (
          <div className={`rounded-xl border p-4 space-y-3 ${cardSurface}`}>
            <p className="text-xs font-bold flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4 text-[#0054A6] dark:text-sky-300" />
              <span>
                Antrean Izin Kerja — {pendingApproval.length} izin menunggu (Mengetahui Security {pendingByStage('security')} · Unit HSE {pendingByStage('hse')} · FMS {pendingByStage('fms')})
                {pendingExtension.length > 0
                  ? ` · ${pendingExtension.length} perpanjangan menunggu persetujuan`
                  : ''}
              </span>
            </p>
            <div className="space-y-2">
              {pendingApproval.map((rec) => {
                const period = periodFromFormValues(rec.workPermitFormData);
                return (
                  <div
                    key={rec.id}
                    className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center gap-2 ${
                      isDark ? 'border-slate-800 bg-slate-900/60' : 'border-[#DCE7F3] bg-[#F8FBFE]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate">
                        {rec.code} · {rec.title}
                      </p>
                      <p className={`text-[11px] ${subtleText}`}>
                        {workPermitContractor(rec)} · {period.mulaiTanggal} {period.mulaiJam} s/d{' '}
                        {period.selesaiTanggal} {period.selesaiJam} WIB · {workPermitStageLabel(rec)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => openInspect(rec)}
                        className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                          isDark
                            ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                            : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat Pengajuan</span>
                      </button>
                      {(() => {
                        const stage = workPermitApprovalStage(rec);
                        return stage && canApproveWorkPermitStage(accessRole, stage) ? (
                          <button
                            type="button"
                            disabled={flowBusyId === rec.id}
                            onClick={() => openInspect(rec)}
                            className="min-h-[34px] px-3 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {workPermitApprovalVerb(stage)} &amp; Tanda Tangan ({workPermitApprovalStageLabel(stage)})
                          </button>
                        ) : (
                          <span className={`text-[11px] font-semibold ${subtleText}`}>
                            Menunggu {stage ? workPermitApprovalStageLabel(stage) : ''}
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
              {pendingExtension.map((rec) => {
                const pending = rec.workPermitFormData?.flow?.perpanjanganMenunggu;
                if (!pending) return null;
                return (
                  <div
                    key={`ext-${rec.id}`}
                    className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center gap-2 ${
                      isDark ? 'border-amber-800/60 bg-amber-950/30' : 'border-amber-200 bg-amber-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate">
                        Perpanjangan {rec.code} · {rec.title}
                      </p>
                      <p className={`text-[11px] ${subtleText}`}>
                        {workPermitContractor(rec)} · {pending.mulaiTanggal} {pending.mulaiJam} s/d{' '}
                        {pending.selesaiTanggal} {pending.selesaiJam} WIB · menunggu{' '}
                        {(() => { const st = workPermitExtensionApprovalStage(pending); return st ? workPermitApprovalActionLabel(st) : ''; })()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => openInspect(rec)}
                        className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                          isDark
                            ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                            : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat Pengajuan</span>
                      </button>
                      {(() => {
                        const stage = workPermitExtensionApprovalStage(pending);
                        return stage && canApproveWorkPermitStage(accessRole, stage) ? (
                          <button
                            type="button"
                            disabled={flowBusyId === rec.id}
                            onClick={() => openInspect(rec)}
                            className="min-h-[34px] px-3 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {workPermitApprovalVerb(stage)} Perpanjangan &amp; Tanda Tangan ({workPermitApprovalStageLabel(stage)})
                          </button>
                        ) : (
                          <span className={`text-[11px] font-semibold ${subtleText}`}>
                            Menunggu {stage ? workPermitApprovalStageLabel(stage) : ''}
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3 KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <p className={`text-xs font-medium ${subtleText}`}>Total Dokumen JSA &amp; PTW</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold tabular-nums">{jsaRecords.length}</span>
              <span className={`text-xs ${subtleText}`}>
                Panas ({countsByType['Hot Work Permit']}) · Umum ({countsByType['Izin Kerja Umum']}) · Ketinggian &amp; Ruang Terbatas ({countsByType['High Work Permit'] + countsByType['Confined Space Permit']})
              </span>
            </div>
          </div>

          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <p className={`text-xs font-medium ${subtleText}`}>Mengetahui Security, Disetujui Unit HSE &amp; FMS / Selesai</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
                {verifiedCount}/{jsaRecords.length}
              </span>
              <span className={`text-xs ${subtleText}`}>Kontraktor boleh bekerja sesudah Security mengetahui dan Unit HSE &amp; FMS menyetujui</span>
            </div>
          </div>

          <div className={`rounded-xl border p-4 ${cardSurface}`}>
            <p className={`text-xs font-medium ${subtleText}`}>Arsip File JSA Terunggah</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
                {withArchiveCount}
              </span>
              <span className={`text-xs ${subtleText}`}>Lampiran digital PDF / Word / Foto</span>
            </div>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-3 ${cardSurface}`}>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'Hot Work Permit', 'Izin Kerja Umum', 'High Work Permit'] as Array<'ALL' | WorkPermitSubType>).map(
              (item) => {
                const active = permitFilter === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPermitFilter(item)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#0054A6] text-white'
                        : isDark
                          ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                          : 'bg-[#F3F8FC] text-slate-600 hover:bg-[#E4F0FA] hover:text-[#0054A6]'
                    }`}
                  >
                    {item === 'ALL' ? 'Semua Izin Kerja' : item === 'Hot Work Permit' ? 'Izin Kerja Panas' : item === 'Izin Kerja Umum' ? 'Formulir Izin Kerja (Umum)' : 'Izin Kerja di Ketinggian dan Ruang Terbatas'}
                  </button>
                );
              }
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0 lg:ml-auto">
            <YearMonthFilter
              idPrefix="work-permit-jsa"
              year={ym.year}
              month={ym.month}
              onYearChange={ym.setYear}
              onMonthChange={ym.setMonth}
              years={ym.years}
              yearCounts={ym.yearCounts}
              totalCount={ym.totalCount}
              shownCount={filteredRecords.length}
              countNoun="dokumen"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RecordStatus)}
              aria-label="Filter status izin kerja"
              className={`h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
            >
              <option value="ALL">Semua Status</option>
              <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
              <option value="Sesuai">Sesuai</option>
              <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
              <option value="Selesai">Selesai</option>
            </select>

            <div className="relative flex-1 min-w-[200px] sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode JSA, pekerjaan, lokasi..."
                className={`w-full h-9 pl-9 pr-3 rounded-lg border text-xs outline-none ${inputSurface}`}
              />
            </div>
          </div>
        </div>

        {/* JSA & Work Permit Archive Table */}
        <div className={`rounded-xl border overflow-hidden ${cardSurface}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px] text-xs">
              <thead>
                <tr
                  className={`border-b text-[11px] font-semibold uppercase tracking-wide ${
                    isDark
                      ? 'bg-slate-900/70 border-slate-800 text-slate-300'
                      : 'bg-[#F4F9FD] border-[#DCE7F3] text-[#003B73]'
                  }`}
                >
                  <th className="py-3 px-4">Kode JSA</th>
                  <th className="py-3 px-3">Periode</th>
                  <th className="py-3 px-3">Sub-Kategori Izin Kerja</th>
                  <th className="py-3 px-3">Uraian Pekerjaan &amp; Lokasi</th>
                  <th className="py-3 px-3">Checklist JSA</th>
                  <th className="py-3 px-3">Arsip Dokumen</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-[#EDF3F9]'}>
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center">
                      <p className={`text-sm font-medium ${subtleText}`}>
                        Belum ada dokumen JSA / Izin Kerja.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const subType = resolveWorkPermitSubType(rec);
                    const score = computeSafetyChecklistScore(rec.checklist);
                    return (
                      <tr
                        key={rec.id}
                        className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#F7FBFF]'}
                      >
                        <td className="py-3 px-4 font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                          {rec.code}
                        </td>
                        <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                          <div>{formatDateId(rec.date)}</div>
                          {rec.dueDate && rec.dueDate !== rec.date && (
                            <div className={`text-[11px] ${subtleText}`}>s/d {formatDateId(rec.dueDate)}</div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
                            {subType}
                          </div>
                          <div className={`text-[11px] ${subtleText}`}>
                            {WORK_PERMIT_TYPES.find((w) => w.type === subType)?.indonesianLabel}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold">{rec.title}</div>
                          <div className={`text-[11px] mt-0.5 flex items-center gap-1 ${subtleText}`}>
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-[260px]">{rec.location}</span>
                          </div>
                          {rec.rcaSummary && (
                            <div className={`text-[11px] truncate max-w-[280px] ${subtleText}`}>
                              {rec.rcaSummary}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono whitespace-nowrap tabular-nums">
                          {score.total > 0 ? (
                            <span
                              className={`font-semibold ${
                                score.pct === 100
                                  ? 'text-[#00A651] dark:text-emerald-400'
                                  : 'text-[#003B73] dark:text-sky-300'
                              }`}
                            >
                              {score.passed}/{score.total} ({score.pct}%)
                            </span>
                          ) : (
                            <span className={subtleText}>Arsip Manual</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {rec.attachment ? (
                            <a
                              href={rec.attachment.dataUrl}
                              download={rec.attachment.fileName}
                              className="inline-flex items-center gap-1 text-[#0054A6] dark:text-sky-300 hover:underline font-medium max-w-[150px] truncate"
                            >
                              <Paperclip className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{rec.attachment.fileName}</span>
                            </a>
                          ) : (
                            <span className={subtleText}>Formulir Digital</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-semibold">
                          <span
                            className={
                              workPermitDisplayState(rec) === 'selesai'
                                ? 'text-[#00A651] dark:text-emerald-400'
                                : workPermitDisplayState(rec) === 'lewat-3-hari' ||
                                    workPermitDisplayState(rec) === 'ditolak'
                                  ? 'text-red-600 dark:text-red-300'
                                  : workPermitDisplayState(rec) === 'mendekati-habis'
                                    ? 'text-amber-600 dark:text-amber-300'
                                    : 'text-[#0054A6] dark:text-sky-300'
                            }
                          >
                            {workPermitStageLabel(rec)}
                          </span>
                          {rec.workPermitFormData?.flow?.perpanjanganMenunggu && (
                            <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                              Perpanjangan menunggu {(() => { const st = workPermitExtensionApprovalStage(rec.workPermitFormData.flow.perpanjanganMenunggu); return st ? workPermitApprovalActionLabel(st) : ''; })()}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openInspect(rec)}
                              className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                isDark
                                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                  : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'
                              }`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Detail</span>
                            </button>
                            {rec.workPermitFormData && workPermitApprovalStage(rec) && (
                              (() => {
                                const stage = workPermitApprovalStage(rec) as WorkPermitApprovalStage;
                                return canApproveWorkPermitStage(accessRole, stage) ? (
                                  <button
                                    type="button"
                                    disabled={flowBusyId === rec.id}
                                    onClick={() => openInspect(rec)}
                                    className="h-8 px-2.5 rounded-md bg-[#00A651] hover:bg-[#008C44] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                                  >
                                    {workPermitApprovalVerb(stage)} ({workPermitApprovalStageLabel(stage)})
                                  </button>
                                ) : null;
                              })()
                            )}
                            {rec.workPermitFormData && workPermitStage(rec) === 'disetujui' && (
                              <>
                                <button
                                  type="button"
                                  disabled={flowBusyId === rec.id}
                                  onClick={() => void finishPermit(rec)}
                                  className="h-8 px-2.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                                >
                                  Tandai Selesai
                                </button>
                                {!rec.workPermitFormData.flow?.perpanjanganMenunggu && (
                                  <button
                                    type="button"
                                    onClick={() => openExtension(rec)}
                                    className="h-8 px-2.5 rounded-md border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-[11px] font-semibold cursor-pointer"
                                  >
                                    Perpanjang
                                  </button>
                                )}
                              </>
                            )}
                            {rec.workPermitFormData && (
                              <button
                                type="button"
                                onClick={() => openEditModal(rec)}
                                className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                  isDark
                                    ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                    : 'border-[#CBDCEB] text-[#0054A6] hover:bg-[#EFF6FC]'
                                }`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPrintReport(buildSingleWorkPermitReport(rec, user.name))
                              }
                              aria-label={`Export JSA ${rec.code}`}
                              className={`h-8 w-8 rounded-md border inline-flex items-center justify-center cursor-pointer ${
                                isDark
                                  ? 'border-slate-700 text-emerald-300 hover:bg-slate-800'
                                  : 'border-[#CBDCEB] text-[#00A651] hover:bg-emerald-50'
                              }`}
                            >
                              <FileDown className="w-3.5 h-3.5" />
                            </button>
                            {onDeleteRecord && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(rec);
                                }}
                                aria-label={`Hapus ${rec.code}`}
                                className={`h-8 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                  isDark
                                    ? 'border-red-800 text-red-300 hover:bg-red-950/40'
                                    : 'border-red-200 text-red-600 hover:bg-red-50'
                                }`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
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

        {/* CREATE / EDIT IZIN KERJA — tiga formulir resmi unggahan pengguna */}
        {formOpen && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Input Izin Kerja"
          >
            <div className={`rounded-2xl border w-full max-w-3xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
              <div
                className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                  isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    Izin Kerja · {activeFormDef.formCode}
                    {editing ? ` · Nomor Dokumen ${editing.code}` : ' · Nomor dokumen otomatis'}
                  </p>
                  <h3 className="font-display font-bold text-lg">
                    {editing ? 'Edit' : 'Isi'} {activeFormDef.displayTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCloseForm}
                  aria-label="Tutup modal"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                {formError && (
                  <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {draftBannerVisible && savedDraft && !editing && (
                  <DraftResumeBanner
                    title="Draf Izin Kerja Belum Selesai"
                    savedAt={savedDraft.savedAt}
                    detail={getWorkPermitFormDef(savedDraft.data.kind).displayTitle}
                    onResume={() => {
                      setFormPayload(savedDraft.data);
                      setDraftBannerVisible(false);
                    }}
                    onDiscard={() => setDraftDiscardOpen(true)}
                  />
                )}
                <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />

                {!editing && (
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Jenis Izin Kerja *</label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {WORK_PERMIT_FORMS.map((item) => {
                        const active = formPayload.kind === item.kind;
                        return (
                          <button
                            key={item.kind}
                            type="button"
                            onClick={() => setFormPayload((prev) => ({ ...emptyWorkPermitForm(item.kind), flow: prev.flow ?? { stage: 'menunggu-security', kelengkapan: {} } }))}
                            className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#0054A6] text-white border-[#0054A6]'
                                : isDark
                                  ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-sky-500'
                                  : 'bg-white border-[#CBDCEB] text-slate-800 hover:border-[#0054A6]'
                            }`}
                          >
                            <div className="text-xs font-bold">{item.displayTitle}</div>
                            <div className={`text-[11px] mt-0.5 ${active ? 'text-sky-100' : subtleText}`}>
                              {item.displaySubtitle} · {item.formCode}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}


                {/* Alur & masa berlaku izin kerja (maks 3 hari) + kelengkapan dokumen */}
                <div
                  className={`rounded-xl border p-3.5 space-y-3 ${
                    isDark ? 'border-sky-800/60 bg-sky-950/30' : 'border-[#B8D4EE] bg-[#EFF6FC]'
                  }`}
                >
                  <p className="text-xs font-bold text-[#0054A6] dark:text-sky-300">
                    Alur &amp; Masa Berlaku Izin Kerja (Maks 3 Hari)
                  </p>
                  <p className={`text-[11px] leading-relaxed ${subtleText}`}>
                    Sesudah formulir diajukan, izin diketahui Security (tanda tangan Mengetahui
                    Security), lalu disetujui Unit HSE, lalu FMS; kontraktor baru boleh bekerja
                    sesudah ketiganya selesai. Masa berlaku hanya 3 hari — pekerjaan yang belum
                    selesai dalam 3 hari wajib mengajukan perpanjangan izin kerja dengan alur yang sama.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold mb-1">Nama Kontraktor/Vendor *</label>
                      <input
                        type="text"
                        value={formPayload.flow?.namaKontraktorVendor ?? ''}
                        onChange={(e) =>
                          setFormPayload((prev) => ({
                            ...prev,
                            flow: { ...(prev.flow ?? { stage: 'menunggu-security' as const }), namaKontraktorVendor: e.target.value },
                          }))
                        }
                        placeholder="Nama perusahaan kontraktor/vendor pelaksana"
                        className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Tanggal Mulai *</label>
                      <input
                        type="date"
                        value={formPayload.flow?.mulaiTanggal ?? ''}
                        onChange={(e) =>
                          setFormPayload((prev) => ({
                            ...prev,
                            flow: { ...(prev.flow ?? { stage: 'menunggu-security' as const }), mulaiTanggal: e.target.value },
                          }))
                        }
                        className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Jam Mulai (WIB) *</label>
                      <input
                        type="time"
                        value={formPayload.flow?.mulaiJam ?? ''}
                        onChange={(e) =>
                          setFormPayload((prev) => ({
                            ...prev,
                            flow: { ...(prev.flow ?? { stage: 'menunggu-security' as const }), mulaiJam: e.target.value },
                          }))
                        }
                        className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Tanggal Selesai *</label>
                      <input
                        type="date"
                        value={formPayload.flow?.selesaiTanggal ?? ''}
                        onChange={(e) =>
                          setFormPayload((prev) => ({
                            ...prev,
                            flow: { ...(prev.flow ?? { stage: 'menunggu-security' as const }), selesaiTanggal: e.target.value },
                          }))
                        }
                        className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Jam Selesai (WIB) *</label>
                      <input
                        type="time"
                        value={formPayload.flow?.selesaiJam ?? ''}
                        onChange={(e) =>
                          setFormPayload((prev) => ({
                            ...prev,
                            flow: { ...(prev.flow ?? { stage: 'menunggu-security' as const }), selesaiJam: e.target.value },
                          }))
                        }
                        className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Kelengkapan Dokumen (Ada/Tidak)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {KELENGKAPAN_DOKUMEN.map((doc) => {
                        const current = formPayload.flow?.kelengkapan?.[doc.key] ?? '';
                        return (
                          <div
                            key={doc.key}
                            className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 ${
                              isDark ? 'border-slate-700 bg-slate-900/70' : 'border-[#CBDCEB] bg-white'
                            }`}
                          >
                            <span className="text-xs font-medium">{doc.label}</span>
                            <span className="inline-flex items-center gap-1 shrink-0">
                              {['Ada', 'Tidak'].map((ans) => (
                                <button
                                  key={ans}
                                  type="button"
                                  onClick={() =>
                                    setFormPayload((prev) => ({
                                      ...prev,
                                      flow: {
                                        ...(prev.flow ?? { stage: 'menunggu-security' as const }),
                                        kelengkapan: {
                                          ...(prev.flow?.kelengkapan ?? {}),
                                          [doc.key]: current === ans ? '' : ans,
                                        },
                                      },
                                    }))
                                  }
                                  className={`h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                                    current === ans
                                      ? ans === 'Ada'
                                        ? 'bg-[#00A651] text-white'
                                        : 'bg-[#003B73] text-white'
                                      : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  {ans}
                                </button>
                              ))}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Keterangan</label>
                    <textarea
                      rows={2}
                      value={formPayload.flow?.keterangan ?? ''}
                      onChange={(e) =>
                        setFormPayload((prev) => ({
                          ...prev,
                          flow: { ...(prev.flow ?? { stage: 'menunggu-security' as const }), keterangan: e.target.value },
                        }))
                      }
                      placeholder="Keterangan tambahan untuk tabel DATA IJIN KERJA"
                      className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                </div>

                {activeFormDef.intro && (
                  <p className={`text-[11px] leading-relaxed ${subtleText}`}>{activeFormDef.intro}</p>
                )}
                {activeFormDef.multi.map((m) => (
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
                              active
                                ? 'bg-[#0054A6] text-white border-[#0054A6]'
                                : isDark
                                  ? 'bg-slate-900 border-slate-700 text-slate-300'
                                  : 'bg-white border-[#CBDCEB] text-slate-700'
                            }`}
                          >
                            {active ? '☑ ' : '☐ '}{opt}
                          </button>
                        );
                      })}
                    </div>
                    {m.otherKey && (
                      <input
                        type="text"
                        value={formPayload.values[m.otherKey] ?? ''}
                        onChange={(e) => setValue(m.otherKey as string, e.target.value)}
                        placeholder="Lainnya: sebutkan"
                        className={`w-full h-9 px-3 mt-2 rounded-lg border text-xs outline-none ${inputSurface}`}
                      />
                    )}
                  </div>
                ))}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeFormDef.fields.map((f) => (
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
                      ) : (
                        <input
                          type={f.type ?? 'text'}
                          value={formPayload.values[f.key] ?? ''}
                          onChange={(e) => setValue(f.key, e.target.value)}
                          className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                      )}
                    </div>
                  ))}
                </div>

                {activeFormDef.checkGroups.map((g) => (
                  <div key={g.id} className="space-y-2">
                    <label className="text-xs font-semibold flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                      <span>{g.title}{g.mode === 'ya-tidak' ? ' — YA / TIDAK (N/A)' : ''}</span>
                    </label>
                    {g.items.map((item, idx) => (
                      <div
                        key={`${g.id}-${idx}`}
                        className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                          isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-[#F8FBFE] border-[#DCE7F3]'
                        }`}
                      >
                        <p className="text-xs font-medium min-w-0">
                          {g.mode === 'ya-tidak' ? `${idx + 1}. ` : ''}{item}
                        </p>
                        {g.mode === 'ya-tidak' ? (
                          <div className="inline-flex items-center gap-1 shrink-0">
                            {['Ya', 'Tidak'].map((ans) => {
                              const active = formPayload.checks[`${g.id}-${idx}`] === ans;
                              return (
                                <button
                                  key={ans}
                                  type="button"
                                  onClick={() => setCheck(`${g.id}-${idx}`, active ? '' : ans)}
                                  className={`h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                                    active
                                      ? ans === 'Ya'
                                        ? 'bg-[#00A651] text-white'
                                        : 'bg-[#003B73] text-white'
                                      : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  {active ? '☑ ' : '☐ '}{ans === 'Tidak' ? 'Tidak (N/A)' : 'Ya'}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleSelected(g.id, item)}
                            className={`h-7 px-2.5 rounded-md text-[11px] font-semibold shrink-0 cursor-pointer ${
                              (formPayload.selected[g.id] ?? []).includes(item)
                                ? 'bg-[#00A651] text-white'
                                : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {(formPayload.selected[g.id] ?? []).includes(item) ? '☑ Tercentang' : '☐ Centang'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ))}

                {activeFormDef.trailingFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeFormDef.trailingFields.map((f) => (
                      <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                        <label className="block text-xs font-semibold mb-1">{f.label}</label>
                        {f.type === 'textarea' ? (
                          <textarea
                            rows={3}
                            value={formPayload.values[f.key] ?? ''}
                            onChange={(e) => setValue(f.key, e.target.value)}
                            className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        ) : (
                          <input
                            type="text"
                            value={formPayload.values[f.key] ?? ''}
                            onChange={(e) => setValue(f.key, e.target.value)}
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-xs font-semibold">Penandatangan (nama)</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeFormDef.signers.map((sg) => (
                      <div key={sg.key}>
                        <label className="block text-[11px] font-medium mb-1">{sg.role}</label>
                        <input
                          type="text"
                          value={formPayload.values[sg.key] ?? ''}
                          onChange={(e) => setValue(sg.key, e.target.value)}
                          placeholder="Nama penandatangan"
                          className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                        />
                        {sg.extraKey && (
                          <input
                            type="text"
                            value={formPayload.values[sg.extraKey] ?? ''}
                            onChange={(e) => setValue(sg.extraKey as string, e.target.value)}
                            placeholder={sg.extraLabel}
                            className={`w-full h-9 px-3 mt-2 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <PengisiSignerField
                  user={user}
                  title="Penandatangan Pengisi (Pemohon/Kontraktor)"
                  value={{
                    name: formPayload.values.pengisiNama ?? '',
                    unit: formPayload.values.pengisiUnit ?? '',
                    signatureDataUrl: formPayload.values.pengisiTtd || undefined,
                    username: user.username,
                  }}
                  onChange={(next) =>
                    setFormPayload((prev) => ({
                      ...prev,
                      values: {
                        ...prev.values,
                        pengisiNama: next.name,
                        pengisiUnit: next.unit,
                        pengisiTtd: next.signatureDataUrl ?? '',
                      },
                    }))
                  }
                />

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Lampiran Gambar / Dokumen (PDF, Word, Excel, Gambar ≤ 4 MB)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                    onChange={(e) => handleAttachmentChange(e.target.files?.[0])}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        isDark
                          ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                          : 'border-[#CBDCEB] bg-white text-[#0054A6] hover:bg-[#EFF6FC]'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{attachment ? 'Ganti Lampiran' : 'Pilih Lampiran'}</span>
                    </button>
                    {attachment && (
                      <span className="text-xs font-medium text-[#00A651] dark:text-emerald-400 inline-flex items-center gap-1.5">
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>{attachment.fileName}</span>
                        <button
                          type="button"
                          onClick={() => setAttachment(undefined)}
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                          aria-label="Hapus lampiran"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleCloseForm}
                    className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Ajukan Izin Kerja (Mengetahui Security → Unit HSE → FMS)'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmDeleteModal
          open={draftDiscardOpen}
          itemName="Draf Izin Kerja"
          deleting={false}
          onCancel={() => setDraftDiscardOpen(false)}
          onConfirm={() => {
            clearFormDraft(DRAFT_KEY);
            setSavedDraft(null);
            setDraftBannerVisible(false);
            setDraftDiscardOpen(false);
          }}
        />

        {/* DETAIL & VERIFICATION MODAL */}
        {inspectRecord && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail JSA ${inspectRecord.code}`}
          >
            <div
              className={`rounded-2xl border w-full max-w-3xl shadow-2xl my-auto overflow-hidden ${cardSurface}`}
            >
              <div
                className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                  isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    {workPermitApprovalStage(inspectRecord) ||
                    inspectRecord.workPermitFormData?.flow?.perpanjanganMenunggu
                      ? 'Pengajuan Izin Kerja — periksa isi formulir sebelum menyetujui/menolak · '
                      : ''}
                    {inspectRecord.code} · {resolveWorkPermitSubType(inspectRecord)}
                  </p>
                  <h3 className="font-display font-bold text-base mt-0.5">{inspectRecord.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectRecord(null)}
                  aria-label="Tutup detail"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <p className={subtleText}>Lokasi</p>
                    <p className="font-semibold mt-0.5">{inspectRecord.location}</p>
                  </div>
                  <div>
                    <p className={subtleText}>Periode Kerja</p>
                    <p className="font-mono font-semibold mt-0.5">
                      {formatDateId(inspectRecord.date)}
                      {inspectRecord.dueDate ? ` – ${formatDateId(inspectRecord.dueDate)}` : ''}
                    </p>
                  </div>
                  <div>
                    <p className={subtleText}>Pengawas / PIC</p>
                    <p className="font-semibold mt-0.5">{inspectRecord.pic}</p>
                  </div>
                  <div>
                    <p className={subtleText}>Status</p>
                    <p className="font-semibold text-[#00A651] dark:text-emerald-400 mt-0.5">
                      {workPermitStageLabel(inspectRecord)}
                    </p>
                  </div>
                </div>

                {inspectRecord.rcaSummary && (
                  <div className={`rounded-xl border p-3 ${isDark ? 'border-slate-800 bg-slate-900/60' : 'border-[#DCE7F3] bg-[#F8FBFE]'}`}>
                    <p className={`text-[11px] font-semibold ${subtleText}`}>Pelaksana / Kontraktor</p>
                    <p className="mt-0.5 font-medium">{inspectRecord.rcaSummary}</p>
                  </div>
                )}


                {inspectRecord.workPermitFormData?.flow && (
                  <div className={`rounded-xl border p-3 space-y-1 ${isDark ? 'border-slate-800 bg-slate-900/60' : 'border-[#DCE7F3] bg-[#F8FBFE]'}`}>
                    <p className="font-semibold text-[#0054A6] dark:text-sky-300">Riwayat Alur Izin Kerja</p>
                    {(() => {
                      const flow = inspectRecord.workPermitFormData.flow;
                      const period = periodFromFormValues(inspectRecord.workPermitFormData);
                      const lines: string[] = [
                        `Kontraktor/Vendor: ${workPermitContractor(inspectRecord)}`,
                        `Masa berlaku: ${period.mulaiTanggal} ${period.mulaiJam} s/d ${period.selesaiTanggal} ${period.selesaiJam} WIB (maks 3 hari)`,
                      ];
                      if (flow.diajukanOleh) lines.push(`Diajukan oleh ${flow.diajukanOleh}`);
                      if (flow.persetujuanSecurity) lines.push(`Mengetahui Security oleh ${flow.persetujuanSecurity.oleh} (bertanda tangan)`);
                      if (flow.persetujuanHse) lines.push(`Disetujui Unit HSE oleh ${flow.persetujuanHse.oleh} (bertanda tangan)`);
                      if (flow.persetujuanFms) lines.push(`Disetujui FMS oleh ${flow.persetujuanFms.oleh}${flow.persetujuanFms.sebagaiPelaksanaSementara ? ' (pelaksana sementara, akun FMS belum dibuat)' : ''} (bertanda tangan)`);
                      if (!flow.persetujuanHse && flow.disetujuiOleh) lines.push(`Disetujui Unit HSE oleh ${flow.disetujuiOleh} (izin lama)`);
                      if (flow.hospitalDirectorDiperlukan) lines.push(`Hospital Director: ${flow.hospitalDirectorOleh ? `ditandatangani ${flow.hospitalDirectorOleh}` : 'menunggu tanda tangan (ditentukan perlu oleh Unit HSE)'}`);
                      if (flow.ditolakOleh)
                        lines.push(`Ditolak oleh ${flow.ditolakOleh}${flow.catatanPenolakan ? ` — ${flow.catatanPenolakan}` : ''}`);
                      (flow.riwayatPerpanjangan ?? []).forEach((ext, i) =>
                        lines.push(
                          `Perpanjangan ${i + 1}: ${ext.mulaiTanggal} ${ext.mulaiJam} s/d ${ext.selesaiTanggal} ${ext.selesaiJam} WIB${ext.disetujuiOleh ? ` (disetujui ${ext.disetujuiOleh})` : ''}`
                        )
                      );
                      if (flow.perpanjanganMenunggu) {
                        const st = workPermitExtensionApprovalStage(flow.perpanjanganMenunggu);
                        lines.push(
                          `Perpanjangan menunggu ${st ? workPermitApprovalActionLabel(st) : ''}: s/d ${flow.perpanjanganMenunggu.selesaiTanggal} ${flow.perpanjanganMenunggu.selesaiJam} WIB${flow.perpanjanganMenunggu.keterangan ? ` · ${flow.perpanjanganMenunggu.keterangan}` : ''}`
                        );
                      }
                      if (flow.selesaiOleh) lines.push(`Ditandai selesai oleh ${flow.selesaiOleh}`);
                      const kelengkapan = KELENGKAPAN_DOKUMEN.map(
                        (doc) => `${doc.label}: ${flow.kelengkapan?.[doc.key] || '-'}`
                      ).join(' · ');
                      lines.push(`Kelengkapan dokumen: ${kelengkapan}`);
                      if (flow.keterangan) lines.push(`Keterangan: ${flow.keterangan}`);
                      return lines.map((line) => (
                        <p key={line} className="text-[11px] leading-relaxed">{line}</p>
                      ));
                    })()}
                  </div>
                )}

                {inspectRecord.workPermitFormData && (
                  <div className="space-y-1.5">
                    <p className="font-semibold text-[#0054A6] dark:text-sky-300">
                      Isian {getWorkPermitFormDef(inspectRecord.workPermitFormData.kind).displayTitle} ({getWorkPermitFormDef(inspectRecord.workPermitFormData.kind).formCode})
                    </p>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-[#DCE7F3] dark:border-slate-800 rounded-xl overflow-hidden">
                      {flattenWorkPermitForm(inspectRecord.workPermitFormData).map((row, rowIdx) => (
                        <div
                          key={`${row.label}-${rowIdx}`}
                          className="px-3.5 py-2 flex items-start justify-between gap-3"
                        >
                          <p className="font-medium">{row.label}</p>
                          <p className="text-right whitespace-pre-line">
                            {row.value.trim() !== '' ? row.value : '—'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!inspectRecord.workPermitFormData && inspectRecord.checklist && inspectRecord.checklist.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-semibold text-[#0054A6] dark:text-sky-300">
                      Rincian Checklist Persyaratan JSA
                    </p>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-[#DCE7F3] dark:border-slate-800 rounded-xl overflow-hidden">
                      {inspectRecord.checklist.map((item, idx) => (
                        <div key={item.id} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium">
                              {idx + 1}. {item.label}
                            </p>
                            {item.note && <p className={`text-[11px] mt-0.5 ${subtleText}`}>{item.note}</p>}
                          </div>
                          <span
                            className={`font-semibold whitespace-nowrap ${
                              item.checked
                                ? 'text-[#00A651] dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-300'
                            }`}
                          >
                            {item.checked ? 'Sesuai' : 'Temuan'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {inspectRecord.notes && (
                  <div>
                    <p className={`text-[11px] font-semibold ${subtleText}`}>Catatan Analisis Bahaya (JSA)</p>
                    <p className="mt-1 leading-relaxed">{inspectRecord.notes}</p>
                  </div>
                )}

                {inspectRecord.attachment && (
                  <div className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${isDark ? 'border-slate-800 bg-slate-900/60' : 'border-[#DCE7F3] bg-[#F8FBFE]'}`}>
                    <div className="flex items-center gap-2 min-w-0">
                      <Paperclip className="w-4 h-4 text-[#0054A6] shrink-0" />
                      <span className="font-medium truncate">{inspectRecord.attachment.fileName}</span>
                    </div>
                    <a
                      href={inspectRecord.attachment.dataUrl}
                      download={inspectRecord.attachment.fileName}
                      className="min-h-[34px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Arsip</span>
                    </a>
                  </div>
                )}

                {(canVerify || inspectRecord.workPermitFormData) && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <p className="font-semibold text-[#0054A6] dark:text-sky-300">
                      Verifikasi &amp; Persetujuan Izin Kerja
                    </p>
                    <input
                      type="text"
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Catatan persetujuan/penolakan Security / Unit HSE / FMS..."
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                    {inspectRecord.workPermitFormData &&
                      (workPermitApprovalStage(inspectRecord) ||
                        inspectRecord.workPermitFormData.flow?.perpanjanganMenunggu) && (
                        // data-keep-for-role: tombol pad "Tanda Tangani"
                        // tidak boleh disembunyikan filter peran untuk
                        // penyetuju tahap ini (termasuk fmsga pada tahap
                        // FMS; temuan uji klik bundle live 2026-12-29).
                        <div
                          className="space-y-2"
                          {...(() => {
                            const st =
                              workPermitApprovalStage(inspectRecord) ??
                              workPermitExtensionApprovalStage(
                                inspectRecord.workPermitFormData.flow?.perpanjanganMenunggu
                              );
                            return st && canApproveWorkPermitStage(accessRole, st)
                              ? { 'data-keep-for-role': 'izin-kerja-persetujuan' }
                              : {};
                          })()}
                        >
                          <span className="block text-xs font-semibold">
                            Tanda Tangan{' '}
                            {(() => {
                              const st =
                                workPermitApprovalStage(inspectRecord) ??
                                workPermitExtensionApprovalStage(
                                  inspectRecord.workPermitFormData.flow?.perpanjanganMenunggu
                                );
                              return st ? workPermitApprovalActionLabel(st) : '';
                            })()}{' '}
                            *
                          </span>
                          <SignaturePadField
                            value={approvalSignature}
                            onChange={setApprovalSignature}
                            title="Tanda Tangan Persetujuan Izin Kerja"
                          />
                          {(workPermitApprovalStage(inspectRecord) === 'hse' ||
                            workPermitExtensionApprovalStage(
                              inspectRecord.workPermitFormData.flow?.perpanjanganMenunggu
                            ) === 'hse') && (
                            <label className="flex items-start gap-2 text-xs font-medium cursor-pointer">
                              <input
                                type="checkbox"
                                checked={hospitalDirectorChecked}
                                onChange={(e) => setHospitalDirectorChecked(e.target.checked)}
                                className="mt-0.5"
                              />
                              <span>
                                Perlu penandatanganan Hospital Director (ditentukan Unit HSE saat
                                menyetujui)
                              </span>
                            </label>
                          )}
                        </div>
                      )}
                    {inspectRecord.workPermitFormData?.flow?.hospitalDirectorDiperlukan &&
                      !inspectRecord.workPermitFormData.flow.hospitalDirectorOleh &&
                      (accessRole === 'fabian' || accessRole === 'hse') && (
                        <div className="space-y-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3">
                          <p className="text-xs font-bold">Menunggu Tanda Tangan Hospital Director</p>
                          <input
                            type="text"
                            value={directorName}
                            onChange={(e) => setDirectorName(e.target.value)}
                            placeholder="Nama Hospital Director"
                            aria-label="Nama Hospital Director"
                            className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                          />
                          <SignaturePadField
                            value={directorSignature}
                            onChange={setDirectorSignature}
                            title="Tanda Tangan Hospital Director"
                          />
                          <button
                            type="button"
                            disabled={flowBusyId === inspectRecord.id}
                            onClick={() => void saveDirectorSignature(inspectRecord)}
                            className="min-h-[36px] px-4 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            Simpan Tanda Tangan Hospital Director
                          </button>
                        </div>
                      )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPrintReport(buildSingleWorkPermitReport(inspectRecord, user.name))
                        }
                        className="min-h-[36px] px-3.5 rounded-lg border border-[#0054A6]/30 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>Pratinjau Formulir seperti Export</span>
                      </button>

                      <div className="flex flex-wrap items-center gap-2">
                        {inspectRecord.workPermitFormData ? (
                          <>
                            {(() => {
                              const stage = workPermitApprovalStage(inspectRecord);
                              if (!stage) return null;
                              return canApproveWorkPermitStage(accessRole, stage) ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={flowBusyId === inspectRecord.id}
                                    onClick={() => void rejectPermit(inspectRecord)}
                                    className="min-h-[36px] px-3.5 rounded-lg border border-red-300 dark:border-red-700 text-red-600 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>Tolak ({workPermitApprovalStageLabel(stage)})</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={flowBusyId === inspectRecord.id}
                                    onClick={() => void approvePermit(inspectRecord)}
                                    className="min-h-[36px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{workPermitApprovalVerb(stage)} &amp; Tanda Tangan ({workPermitApprovalStageLabel(stage)})</span>
                                  </button>
                                </>
                              ) : (
                                <span className={`text-[11px] font-semibold ${subtleText}`}>
                                  Menunggu {workPermitApprovalActionLabel(stage)}
                                </span>
                              );
                            })()}
                            {workPermitStage(inspectRecord) === 'disetujui' && (
                              <>
                                {!inspectRecord.workPermitFormData.flow?.perpanjanganMenunggu && (
                                  <button
                                    type="button"
                                    onClick={() => openExtension(inspectRecord)}
                                    className="min-h-[36px] px-3.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    <span>Perpanjang</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={flowBusyId === inspectRecord.id}
                                  onClick={() => void finishPermit(inspectRecord)}
                                  className="min-h-[36px] px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Tandai Selesai</span>
                                </button>
                              </>
                            )}
                            {inspectRecord.workPermitFormData.flow?.perpanjanganMenunggu &&
                              (() => {
                                const stage = workPermitExtensionApprovalStage(
                                  inspectRecord.workPermitFormData.flow.perpanjanganMenunggu
                                );
                                if (!stage) return null;
                                return canApproveWorkPermitStage(accessRole, stage) ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={flowBusyId === inspectRecord.id}
                                      onClick={() => void rejectExtension(inspectRecord)}
                                      className="min-h-[36px] px-3.5 rounded-lg border border-red-300 dark:border-red-700 text-red-600 dark:text-red-300 text-xs font-semibold cursor-pointer disabled:opacity-60"
                                    >
                                      Tolak Perpanjangan ({workPermitApprovalStageLabel(stage)})
                                    </button>
                                    <button
                                      type="button"
                                      disabled={flowBusyId === inspectRecord.id}
                                      onClick={() => void approveExtension(inspectRecord)}
                                      className="min-h-[36px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                                    >
                                      {workPermitApprovalVerb(stage)} Perpanjangan &amp; Tanda Tangan ({workPermitApprovalStageLabel(stage)})
                                    </button>
                                  </>
                                ) : (
                                  <span className={`text-[11px] font-semibold ${subtleText}`}>
                                    Perpanjangan menunggu {workPermitApprovalStageLabel(stage)}
                                  </span>
                                );
                              })()}
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={verifying}
                              onClick={() => handleVerify('Perlu Tindak Lanjut')}
                              className="min-h-[36px] px-3.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer disabled:opacity-60"
                            >
                              Perlu Tindak Lanjut
                            </button>
                            <button
                              type="button"
                              disabled={verifying}
                              onClick={() => handleVerify('Sesuai')}
                              className="min-h-[36px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008C44] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Setujui &amp; Verifikasi</span>
                            </button>
                          </>
                        )}
                      </div>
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


        {/* AJUKAN PERPANJANGAN IZIN KERJA (maks 3 hari, disetujui Unit HSE) */}
        {extensionTarget && (
          <div
            className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Perpanjang Izin Kerja"
          >
            <div className={`rounded-2xl border w-full max-w-md shadow-2xl my-auto overflow-hidden ${cardSurface}`}>
              <div
                className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                  isDark ? 'border-slate-800 bg-[#0B1728]' : 'border-[#DCE7F3] bg-[#F4F9FD]'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    {extensionTarget.code} · {workPermitContractor(extensionTarget)}
                  </p>
                  <h3 className="font-display font-bold text-base">Perpanjang Izin Kerja</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setExtensionTarget(null)}
                  aria-label="Tutup perpanjangan"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3">
                <p className={`text-[11px] leading-relaxed ${subtleText}`}>
                  Formulir terisi dari izin lama ({extensionTarget.title} ·{' '}
                  {workPermitContractor(extensionTarget)} · masa berlaku lama s/d{' '}
                  {periodFromFormValues(extensionTarget.workPermitFormData).selesaiTanggal}{' '}
                  {periodFromFormValues(extensionTarget.workPermitFormData).selesaiJam} WIB).
                  Ubah tanggal/keterangan yang perlu. Perpanjangan berlaku maks 3 hari dan
                  diketahui Security lalu disetujui Unit HSE → FMS sebelum pekerjaan dilanjutkan
                  melewati masa berlaku sebelumnya.
                </p>
                {extensionError && (
                  <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{extensionError}</span>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tanggal Mulai *</label>
                    <input
                      type="date"
                      value={extensionForm.mulaiTanggal}
                      onChange={(e) => setExtensionForm((prev) => ({ ...prev, mulaiTanggal: e.target.value }))}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Jam Mulai (WIB) *</label>
                    <input
                      type="time"
                      value={extensionForm.mulaiJam}
                      onChange={(e) => setExtensionForm((prev) => ({ ...prev, mulaiJam: e.target.value }))}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tanggal Selesai *</label>
                    <input
                      type="date"
                      value={extensionForm.selesaiTanggal}
                      onChange={(e) => setExtensionForm((prev) => ({ ...prev, selesaiTanggal: e.target.value }))}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Jam Selesai (WIB) *</label>
                    <input
                      type="time"
                      value={extensionForm.selesaiJam}
                      onChange={(e) => setExtensionForm((prev) => ({ ...prev, selesaiJam: e.target.value }))}
                      className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Keterangan Perpanjangan</label>
                  <textarea
                    rows={2}
                    value={extensionForm.keterangan}
                    onChange={(e) => setExtensionForm((prev) => ({ ...prev, keterangan: e.target.value }))}
                    placeholder="Keterangan dari izin lama — ubah bila perlu"
                    className={`w-full p-3 rounded-lg border text-xs outline-none ${inputSurface}`}
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setExtensionTarget(null)}
                    className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={flowBusyId === extensionTarget.id}
                    onClick={() => void submitExtension()}
                    className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    Kirim Perpanjangan (Mengetahui Security → Unit HSE → FMS)
                  </button>
                </div>
              </div>
            </div>
          </div>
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
