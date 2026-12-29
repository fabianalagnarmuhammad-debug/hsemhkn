import { useEffect, useState } from 'react';
import { DataVerificationControl } from './DataVerificationControl';
import {
  buildDataVerificationSheet,
  verificationExportFields,
} from '../utils/dataVerifications';
import {
  ShieldAlert,
  AlertCircle,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  FileCheck2,
  FileText,
  FileUp,
  Image as ImageIcon,
  ListChecks,
  Loader2,
  Paperclip,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ModuleHeaderCard } from './ModuleHeaderCard';
import type {
  IncidentRecipientUnit,
  IncidentReport,
  IncidentReportType,
  InvestigationEvidenceAttachment,
  InvestigationUnitName,
  NeedlestickBloodCheckData,
  NeedlestickBloodCheckResultStatus,
  ReportAttachment,
  SessionUser,
  WorkAccidentSeverityCode,
} from '../types/hse';
import {
  buildIncidentsReport,
  buildWorkAccidentStats2026Report,
  buildWorkAccidentVictimListReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import { apiFetch } from '../utils/toastBus';
import { displayInvestigationUnit } from '../utils/unitLabels';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { compressImageFileToDataUrl } from '../utils/imageCompression';
import {
  INCIDENT_TYPES_ORDER,
  INCIDENT_TYPE_CATALOG,
  type TrafficLightTone,
  collectBloodCheckLabAttachments,
  createDefaultBloodCheckData,
  createDefaultBloodCheckRounds,
  evaluateBloodFollowUpStatus,
  getWorkflowTrafficLight,
  hasNegativeBloodResult,
  normalizeBloodCheckRounds,
  resolveIncidentType,
  resolveInvestigationPdca,
  resolveWorkflowStage,
} from '../utils/incidentWorkflow';
import {
  formatIndonesianDateShort,
  formatVictimStatusLabel,
} from '../utils/workAccidentForm';
import {
  SEVERITY_CODE_META,
  computeWorkAccident2026Stats,
  formatAccidentDateOnlyId,
  formatAccidentDayDateId,
  formatAccidentTimeId,
  resolveAccidentSeverityCode,
  resolveEventCategoryLabel,
  resolveWorkerAgeLabel,
  resolveWorkerName,
  resolveWorkerRoleLabel,
} from '../utils/workAccidentStats';
import { readWorkAccidentWorkers } from '../utils/workAccidentWorkers';
import type { ThemeMode } from '../utils/theme';
import { DigitalSignatureField } from './DigitalSignaturePad';
import { IncidentFormPreviewModal } from './IncidentFormPreviewModal';
import { IncidentReportingFlowchart } from './IncidentReportingFlowchart';
import { NeedlestickBloodFlow } from './NeedlestickBloodFlow';
import { InvestigationReportPreviewModal } from './InvestigationReportPreviewModal';
import { MayapadaLogo } from './MayapadaLogo';
import { WorkAccidentStatsSection } from './WorkAccidentStatsSection';
import {
  buildCountRecapSheet,
  buildRecapSheet,
  downloadExportWorkbook,
  type ExportFormat,
  objectsToSheet,
  type ExportSheetData,
} from '../utils/exportAllData';
import { INCIDENT_FLOW } from '../utils/exportFlows';
import { buildYearOptions } from '../utils/yearOptions';
import { ExportAllButton } from './ExportAllButton';

interface IncidentPortalProps {
  user: SessionUser;
  token?: string;
  theme?: ThemeMode;
  customLogoUrl?: string | null;
  incidents: IncidentReport[];
  initialInspectIncidentId?: string | null;
  onClearInitialInspect?: () => void;
  onOpenNewIncident: () => void;
  onDeleteIncident?: (incidentId: string) => Promise<void>;
  onVerifyIncident: (
    incidentId: string,
    unit: IncidentRecipientUnit,
    status: 'Terverifikasi' | 'Perlu Revisi',
    note: string
  ) => Promise<void>;
  onK3StartInvestigation: (
    incidentId: string,
    note: string,
    investigationDeadline?: string
  ) => Promise<void>;
  onUpdateInvestigationDeadline?: (
    incidentId: string,
    investigationDeadline: string | null
  ) => Promise<void>;
  onSaveInvestigationFinding: (
    incidentId: string,
    payload: { unit: InvestigationUnitName; findings: string; recommendation: string }
  ) => Promise<void>;
  onUpdateBloodCheck: (incidentId: string, payload: NeedlestickBloodCheckData) => Promise<void>;
  onCreateInvestigationReport: (
    incidentId: string,
    payload: {
      plan: string;
      doAction: string;
      checkEvaluation: string;
      actionFollowUp: string;
      rootCause: string;
      correctiveAction: string;
      conclusion: string;
      evidenceAttachments?: InvestigationEvidenceAttachment[];
      k3SignatureDataUrl?: string;
      ppiSignatureDataUrl?: string;
      ppiSignedBy?: string;
      qrmSignatureDataUrl?: string;
      qrmSignedBy?: string;
      k3Findings?: string;
      k3Recommendation?: string;
    }
  ) => Promise<void>;
  onHcVerifyInvestigation: (
    incidentId: string,
    status: 'Terverifikasi' | 'Perlu Revisi',
    note: string,
    hcSignatureDataUrl?: string
  ) => Promise<void>;
  onUpdateIncidentSignature?: (
    incidentId: string,
    target: string,
    signatureDataUrl: string
  ) => Promise<void>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

const inputClass =
  'w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]';

const textareaClass =
  'w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6] resize-y';

export function IncidentPortal({
  user,
  token,
  theme = 'light',
  customLogoUrl,
  incidents,
  initialInspectIncidentId,
  onClearInitialInspect,
  onOpenNewIncident,
  onDeleteIncident,
  onK3StartInvestigation,
  onUpdateInvestigationDeadline,
  onSaveInvestigationFinding,
  onUpdateBloodCheck,
  onCreateInvestigationReport,
  onHcVerifyInvestigation,
  onUpdateIncidentSignature,
  onOpenPrintReport,
}: IncidentPortalProps) {
  const currentCalendarYear = Math.max(2026, new Date().getFullYear());
  const [selectedYear, setSelectedYear] = useState<number | 'ALL'>(currentCalendarYear);
  const [selectedMonth, setSelectedMonth] = useState<'SEMUA' | number>('SEMUA');
  const [portalTab, setPortalTab] = useState<'workflow' | 'statistik' | 'korban'>('workflow');
  const [showTopStatsPanel, setShowTopStatsPanel] = useState(true);
  const [selectedType, setSelectedType] = useState<'SEMUA' | IncidentReportType>('SEMUA');
  const [selectedTone, setSelectedTone] = useState<'SEMUA' | TrafficLightTone>('SEMUA');
  const [selectedSeverityCode, setSelectedSeverityCode] = useState<'SEMUA' | WorkAccidentSeverityCode>('SEMUA');
  const [deleteTarget, setDeleteTarget] = useState<IncidentReport | null>(null);
  const [deletingIncident, setDeletingIncident] = useState(false);
  const [deleteIncidentError, setDeleteIncidentError] = useState<string | null>(null);

  const handleConfirmDeleteIncident = async () => {
    if (!deleteTarget || !onDeleteIncident) return;
    setDeletingIncident(true);
    setDeleteIncidentError(null);
    try {
      await onDeleteIncident(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteIncidentError(err instanceof Error ? err.message : 'Gagal menghapus laporan insiden.');
    } finally {
      setDeletingIncident(false);
    }
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIncident, setActiveIncident] = useState<IncidentReport | null>(null);
  const [previewFormIncidentId, setPreviewFormIncidentId] = useState<string | null>(null);
  const [previewInvestigationIncidentId, setPreviewInvestigationIncidentId] =
    useState<string | null>(null);

  // Action states inside drawer
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // HSE start investigation note & deadline
  const defaultDeadlineIso = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  };
  const [k3StartNote, setK3StartNote] = useState('');
  const [k3StartDeadline, setK3StartDeadline] = useState(defaultDeadlineIso);
  const [deadlineDraft, setDeadlineDraft] = useState('');

  const getDeadlineMeta = (deadline?: string, isCompleted?: boolean) => {
    if (!deadline) return null;
    const todayStr = new Date().toISOString().slice(0, 10);
    const diffMs = Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${todayStr}T00:00:00Z`);
    const days = Math.round(diffMs / 86_400_000);
    if (isCompleted) {
      return {
        label: `Tenggat: ${formatIndonesianDateShort(deadline)}`,
        toneClass: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
      };
    }
    if (days < 0) {
      return {
        label: `Lewat Tenggat ${Math.abs(days)} hari (${formatIndonesianDateShort(deadline)})`,
        toneClass: 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800',
      };
    }
    if (days <= 2) {
      return {
        label: days === 0 ? `Tenggat Hari Ini (${formatIndonesianDateShort(deadline)})` : `Sisa ${days} hari (${formatIndonesianDateShort(deadline)})`,
        toneClass: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800',
      };
    }
    return {
      label: `Tenggat: ${formatIndonesianDateShort(deadline)} (${days} hari lagi)`,
      toneClass: 'bg-sky-50 dark:bg-sky-950/40 text-[#0054A6] dark:text-sky-300 border-sky-200 dark:border-sky-800',
    };
  };

  // Unit finding form (HSE / PPI / QRM)
  const [findingUnit, setFindingUnit] = useState<InvestigationUnitName>(
    user.role === 'VERIFIKATOR' && user.unit === 'PPI'
      ? 'PPI'
      : user.role === 'VERIFIKATOR' && user.unit === 'QR'
        ? 'QRM'
        : 'K3'
  );
  const [findingText, setFindingText] = useState('');
  const [findingRec, setFindingRec] = useState('');

  // Blood check editor (Tertusuk Jarum)
  const [bloodDraft, setBloodDraft] = useState<NeedlestickBloodCheckData | null>(null);

  // Create Investigation Report form (HSE — PDCA + Evidence + Digital Signatures: HSE, PPI, QRM)
  const [invPlan, setInvPlan] = useState('');
  const [invDo, setInvDo] = useState('');
  const [invCheck, setInvCheck] = useState('');
  const [invAction, setInvAction] = useState('');
  const [invEvidence, setInvEvidence] = useState<InvestigationEvidenceAttachment[]>([]);
  const [invK3Signature, setInvK3Signature] = useState('');
  const [invPpiSignature, setInvPpiSignature] = useState('');
  const [invPpiSignerName, setInvPpiSignerName] = useState('');
  const [invQrmSignature, setInvQrmSignature] = useState('');
  const [invQrmSignerName, setInvQrmSignerName] = useState('');
  const [showEditInvestigation, setShowEditInvestigation] = useState(false);

  // AI PDCA auto-fill state
  const [aiPdcaBusy, setAiPdcaBusy] = useState(false);
  const [aiPdcaError, setAiPdcaError] = useState<string | null>(null);
  const [aiPdcaSuccess, setAiPdcaSuccess] = useState<string | null>(null);

  // HC final verification form + Digital Signature
  const [hcNote, setHcNote] = useState('');
  const [hcSignature, setHcSignature] = useState('');

  useEffect(() => {
    if (!initialInspectIncidentId) return;
    const found = incidents.find((i) => i.id === initialInspectIncidentId);
    if (found) {
      setActiveIncident(found);
      onClearInitialInspect?.();
    }
  }, [initialInspectIncidentId, incidents, onClearInitialInspect]);

  const currentIncident = activeIncident
    ? incidents.find((i) => i.id === activeIncident.id) ?? activeIncident
    : null;

  const previewFormIncident = previewFormIncidentId
    ? incidents.find((i) => i.id === previewFormIncidentId) ?? null
    : null;
  const previewInvestigationIncident = previewInvestigationIncidentId
    ? incidents.find((i) => i.id === previewInvestigationIncidentId) ?? null
    : null;

  const setPreviewFormIncident = (inc: IncidentReport | null) =>
    setPreviewFormIncidentId(inc ? inc.id : null);
  const setPreviewInvestigationIncident = (inc: IncidentReport | null) =>
    setPreviewInvestigationIncidentId(inc ? inc.id : null);

  useEffect(() => {
    if (!currentIncident) return;
    setActionError(null);
    setActionNotice(null);
    setK3StartNote('');
    setK3StartDeadline(currentIncident.investigationDeadline || defaultDeadlineIso());
    setDeadlineDraft(currentIncident.investigationDeadline || '');
    setFindingText('');
    setFindingRec('');
    setHcNote('');
    setShowEditInvestigation(false);

    const incType = resolveIncidentType(currentIncident);
    if (incType === 'tertusuk_jarum') {
      const baseBlood = currentIncident.bloodCheck
        ? { ...currentIncident.bloodCheck }
        : createDefaultBloodCheckData(currentIncident.occurredAt);
      setBloodDraft({
        ...baseBlood,
        rounds: normalizeBloodCheckRounds(baseBlood),
      });
    } else {
      setBloodDraft(null);
    }

    setAiPdcaError(null);
    setAiPdcaSuccess(null);

    if (currentIncident.investigationReport) {
      const pdca = resolveInvestigationPdca(currentIncident.investigationReport);
      setInvPlan(pdca.plan);
      setInvDo(pdca.doAction);
      setInvCheck(pdca.checkEvaluation);
      setInvAction(pdca.actionFollowUp);
      setInvEvidence(currentIncident.investigationReport.evidenceAttachments ?? []);
      setInvK3Signature(currentIncident.investigationReport.k3SignatureDataUrl || '');
      setInvPpiSignature(currentIncident.investigationReport.ppiSignatureDataUrl || '');
      setInvPpiSignerName(currentIncident.investigationReport.ppiSignedBy || '');
      setInvQrmSignature(currentIncident.investigationReport.qrmSignatureDataUrl || '');
      setInvQrmSignerName(currentIncident.investigationReport.qrmSignedBy || '');
      setHcSignature(currentIncident.investigationReport.hcSignatureDataUrl || '');
    } else {
      setInvPlan('');
      setInvDo('');
      setInvCheck('');
      setInvAction('');
      setInvEvidence([]);
      setInvK3Signature('');
      setInvPpiSignature('');
      setInvPpiSignerName('');
      setInvQrmSignature('');
      setInvQrmSignerName('');
      setHcSignature('');
    }
  }, [currentIncident?.id]);

  const handleGenerateAiPdca = async () => {
    if (!currentIncident || aiPdcaBusy) return;
    setAiPdcaBusy(true);
    setAiPdcaError(null);
    setAiPdcaSuccess(null);
    try {
      const evidenceImages = invEvidence
        .filter((ev) => ev.mimeType.startsWith('image/') && ev.dataUrl)
        .slice(0, 4)
        .map((ev) => ({
          mimeType: ev.mimeType,
          dataUrl: ev.dataUrl,
          caption: ev.caption || ev.fileName,
          fileName: ev.fileName,
        }));

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const incidentSnapshot = {
        code: currentIncident.code,
        incidentType: resolveIncidentType(currentIncident),
        title: currentIncident.title,
        category: currentIncident.category,
        severity: currentIncident.severity,
        occurredAt: currentIncident.occurredAt,
        location: currentIncident.location,
        unitPelapor: currentIncident.unitPelapor,
        reporterName: currentIncident.reporterName,
        affectedPerson: currentIncident.affectedPerson,
        description: currentIncident.description,
        immediateAction: currentIncident.immediateAction,
        formData: currentIncident.formData
          ? {
              nama: currentIncident.formData.nama,
              jenisPekerjaanKecelakaan: currentIncident.formData.jenisPekerjaanKecelakaan,
              bahanPaparan: currentIncident.formData.bahanPaparan,
              akibatPetugas: currentIncident.formData.akibatPetugas,
              kronologis: currentIncident.formData.kronologis,
              pertolonganPertama: currentIncident.formData.pertolonganPertama,
            }
          : undefined,
        b3FormData: currentIncident.b3FormData
          ? {
              namaB3Limbah: currentIncident.b3FormData.namaB3Limbah,
              jenisB3: currentIncident.b3FormData.jenisB3,
              jenisKejadian: currentIncident.b3FormData.jenisKejadian,
              kronologis: currentIncident.b3FormData.kronologis,
              penangananKejadian: currentIncident.b3FormData.penangananKejadian,
            }
          : undefined,
        bloodCheck: currentIncident.bloodCheck
          ? {
              initialCheckDone: currentIncident.bloodCheck.initialCheckDone,
              initialCheckResult: currentIncident.bloodCheck.initialCheckResult,
            }
          : undefined,
        investigationReport: {
          unitFindings: currentIncident.investigationReport?.unitFindings ?? [],
        },
      };

      type PdcaResponse = {
        pdca?: { plan?: string; doAction?: string; checkEvaluation?: string; actionFollowUp?: string };
        analyzedImagesCount?: number;
        source?: string;
        error?: string;
      };

      const applyPdcaResult = (data: PdcaResponse, source: 'gemini' | 'local') => {
        if (!data.pdca) return;
        setInvPlan(data.pdca.plan || '');
        setInvDo(data.pdca.doAction || '');
        setInvCheck(data.pdca.checkEvaluation || '');
        setInvAction(data.pdca.actionFollowUp || '');
        const imgCount = data.analyzedImagesCount ?? 0;
        if (source === 'gemini') {
          setAiPdcaSuccess(
            imgCount > 0
              ? `PDCA berhasil disusun oleh Gemini berdasarkan detail insiden dan ${imgCount} foto bukti. Silakan tinjau atau sesuaikan sebelum diterbitkan.`
              : 'PDCA berhasil disusun oleh Gemini berdasarkan detail insiden. Anda dapat mengunggah foto bukti lalu klik ulang agar Gemini ikut menganalisis gambar.'
          );
        } else {
          setAiPdcaSuccess(
            imgCount > 0
              ? `Draf PDCA lokal dibuat karena layanan AI server belum aktif, berdasarkan detail insiden dan ${imgCount} foto bukti. Silakan tinjau atau sesuaikan sebelum diterbitkan.`
              : 'Draf PDCA lokal dibuat karena layanan AI server belum aktif, berdasarkan detail insiden. Silakan tinjau atau sesuaikan sebelum diterbitkan.'
          );
        }
      };

      let serverError = '';
      try {
        const serverRes = await window.fetch('/api/ai/generate-pdca', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            incidentId: currentIncident.id,
            incident: incidentSnapshot,
            evidenceImages,
          }),
        });
        const serverData = (await serverRes.json().catch(() => ({}))) as PdcaResponse;
        if (serverRes.ok && serverData.pdca) {
          applyPdcaResult(serverData, 'gemini');
          return;
        }
        serverError = serverData.error || '';
      } catch {
        serverError = '';
      }

      const res = await apiFetch('/api/ai/generate-pdca', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          incidentId: currentIncident.id,
          evidenceImages,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as PdcaResponse;
      if (!res.ok || !data.pdca) {
        throw new Error(data.error || serverError || 'Gagal membuat draf PDCA otomatis.');
      }

      applyPdcaResult(data, 'local');
    } catch (err) {
      setAiPdcaError(
        err instanceof Error ? err.message : 'Terjadi kendala saat menghubungi layanan AI.'
      );
    } finally {
      setAiPdcaBusy(false);
    }
  };

  const readFileAsValidatedAttachment = (
    file: File,
    maxBytes = 5 * 1024 * 1024
  ): Promise<ReportAttachment> =>
    new Promise((resolve, reject) => {
      const allowedMimes = new Set([
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/webp',
      ]);
      if (!allowedMimes.has(file.type)) {
        reject(new Error('Format berkas harus PDF, PNG, JPG, atau WebP.'));
        return;
      }
      if (file.size > maxBytes) {
        reject(new Error('Ukuran berkas melebihi batas maksimal 5 MB.'));
        return;
      }
      if (file.type.startsWith('image/')) {
        compressImageFileToDataUrl(file)
          .then((dataUrl) => {
            const base64 = dataUrl.split(',')[1] || '';
            const mimeMatch = dataUrl.match(/^data:([^;]+);base64,/);
            resolve({
              fileName: file.name,
              mimeType: mimeMatch ? mimeMatch[1] : file.type,
              sizeBytes: Math.floor((base64.length * 3) / 4),
              uploadedAt: new Date().toISOString(),
              dataUrl,
            });
          })
          .catch(() => reject(new Error('Gagal membaca berkas.')));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') {
          reject(new Error('Gagal membaca berkas yang dipilih.'));
          return;
        }
        resolve({
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          uploadedAt: new Date().toISOString(),
          dataUrl: reader.result,
        });
      };
      reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
      reader.readAsDataURL(file);
    });

  const handleUploadBloodLabFile = async (
    target: 'initial' | 1 | 2 | 3,
    file?: File
  ) => {
    if (!file || !bloodDraft) return;
    setActionError(null);
    try {
      const attachment = await readFileAsValidatedAttachment(file);
      if (target === 'initial') {
        setBloodDraft((prev) => (prev ? { ...prev, initialLabAttachment: attachment } : prev));
      } else {
        setBloodDraft((prev) => {
          if (!prev) return prev;
          const rounds = normalizeBloodCheckRounds(prev).map((r) =>
            r.round === target ? { ...r, labAttachment: attachment } : r
          );
          return { ...prev, rounds };
        });
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mengunggah hasil lab.');
    }
  };

  const handleUploadInvestigationEvidence = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setActionError(null);
    const remainingSlots = Math.max(0, 6 - invEvidence.length);
    if (remainingSlots === 0) {
      setActionError('Maksimal 6 berkas bukti foto/dokumentasi pada satu laporan investigasi.');
      return;
    }
    const picked = Array.from(files).slice(0, remainingSlots);
    const added: InvestigationEvidenceAttachment[] = [];
    try {
      for (const file of picked) {
        const att = await readFileAsValidatedAttachment(file);
        added.push({
          ...att,
          id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          caption: file.name.replace(/\.[^.]+$/, ''),
        });
      }
      setInvEvidence((prev) => [...prev, ...added]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mengunggah bukti investigasi.');
    }
  };

  // Auto-expanding yearly list starting from 2026; automatically adds new years every Jan 1 or when newer incidents exist
  const getIncidentYear = (inc: IncidentReport): number => {
    const dt = new Date(inc.occurredAt || inc.createdAt || '');
    return Number.isNaN(dt.getTime()) ? 2026 : dt.getFullYear();
  };

  // Rentang tahun bersama: tahun data tertua (atau 2026) s.d. tahun berjalan + 10.
  const availableYears = buildYearOptions(incidents.map((inc) => getIncidentYear(inc)));

  const countsByYear = incidents.reduce<Record<number, number>>((acc, inc) => {
    const yr = getIncidentYear(inc);
    acc[yr] = (acc[yr] ?? 0) + 1;
    return acc;
  }, {});

  const isAllYears = selectedYear === 'ALL';
  const activeYearNum =
    !isAllYears && availableYears.includes(selectedYear)
      ? selectedYear
      : currentCalendarYear;
  const dataYears = Object.keys(countsByYear).map(Number).sort((a, b) => a - b);
  const activePeriodLabel = isAllYears
    ? dataYears.length > 1
      ? `${dataYears[0]}–${dataYears[dataYears.length - 1]}`
      : dataYears.length === 1
        ? `${dataYears[0]}`
        : 'Semua Tahun'
    : String(activeYearNum);

  const yearScopedIncidents = isAllYears
    ? incidents
    : incidents.filter((inc) => getIncidentYear(inc) === activeYearNum);

  const MONTH_LABELS = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ] as const;

  const getIncidentMonth = (inc: IncidentReport): number | null => {
    const dt = new Date(inc.occurredAt || inc.createdAt || '');
    return Number.isNaN(dt.getTime()) ? null : dt.getMonth();
  };

  const countsByMonth = yearScopedIncidents.reduce<Record<number, number>>((acc, inc) => {
    const m = getIncidentMonth(inc);
    if (m !== null) acc[m] = (acc[m] ?? 0) + 1;
    return acc;
  }, {});

  const periodScopedIncidents =
    selectedMonth === 'SEMUA'
      ? yearScopedIncidents
      : yearScopedIncidents.filter((inc) => getIncidentMonth(inc) === selectedMonth);

  const activeMonthLabel =
    selectedMonth === 'SEMUA' ? 'Semua Bulan' : MONTH_LABELS[selectedMonth] ?? 'Semua Bulan';

  const handleExportAllData = async (format: ExportFormat) => {
    const scoped = yearScopedIncidents;
    const stats = computeWorkAccident2026Stats(
      scoped,
      readWorkAccidentWorkers(activeYearNum),
      activeYearNum
    );
    const incidentVerificationSheet = buildDataVerificationSheet('incident', (id) =>
      scoped.find((i) => i.id === id)?.code ?? id
    );
    const incidentSheets: ExportSheetData[] = [
      objectsToSheet(
        'Data Insiden',
        scoped.map((inc) => ({
          kode: inc.code,
          kategori: inc.category,
          jenisInsiden: resolveIncidentType(inc),
          keparahan: inc.severity,
          kodeKeparahanKorban: inc.accidentSeverityCode ?? '',
          judul: inc.reportTitle || inc.title,
          lokasi: inc.location,
          unitPelapor: inc.unitPelapor,
          pelapor: `${inc.reporterName} (${inc.reporterRole})`,
          waktuKejadian: inc.occurredAt,
          tahun: getIncidentYear(inc),
          bulan: (() => { const m = getIncidentMonth(inc); return m === null ? '' : MONTH_LABELS[m]; })(),
          statusKeseluruhan: inc.overallStatus,
          tahapAlur: resolveWorkflowStage(inc),
          verifikasiUnit: inc.verifications.map((v) => `${v.unit}: ${v.status}`).join(' | '),
          pihakTerdampak: inc.affectedPerson ?? '',
          bagianTubuhCedera: inc.injuredBodyPart ?? '',
          fasilitasPerawatan: inc.treatmentFacility ?? '',
          hariHilang: inc.lostTimeLabel ?? '',
          jamHilang: inc.lostTimeHours ?? '',
          deskripsi: inc.description,
          tindakanSegera: inc.immediateAction,
          saluranSumber: inc.sourceChannel,
          lampiran: inc.attachment ? inc.attachment.fileName : '',
          dibuatPada: inc.createdAt,
          ...verificationExportFields('incident', inc.id),
          id: inc.id,
        })) as unknown as Record<string, unknown>[],
        undefined,
        `Seluruh insiden ${isAllYears ? 'semua tahun' : `Tahun ${activeYearNum}`}. Filter bulan pada halaman tidak diterapkan pada export semua data.`
      ),
      objectsToSheet(
        'Daftar Korban',
        scoped.map((inc) => {
          const f = inc.formData;
          return {
            kode: inc.code,
            namaKorban: resolveWorkerName(inc),
            umur: resolveWorkerAgeLabel(inc),
            peran: resolveWorkerRoleLabel(inc),
            unitKerja: f?.unitKerjaBagian ?? inc.unitPelapor,
            statusKorban: f ? formatVictimStatusLabel(f) : '',
            kategoriKejadian: resolveEventCategoryLabel(inc),
            kodeKeparahan: resolveAccidentSeverityCode(inc) ?? '',
            tanggalKejadian: formatAccidentDateOnlyId(f?.tanggalKejadian || inc.occurredAt),
            hariTanggal: formatAccidentDayDateId(f?.tanggalKejadian || inc.occurredAt),
            jam: formatAccidentTimeId(inc.occurredAt),
            lokasi: f?.lokasiKejadian ?? inc.location,
            akibatPetugas: f?.akibatPetugas ?? '',
            kronologis: f?.kronologis ?? inc.description,
            pertolonganPertama: f?.pertolonganPertama ?? '',
            hasilTindakan: f?.hasilTindakan ?? '',
          };
        }) as unknown as Record<string, unknown>[]
      ),
      {
        name: 'Statistik P2K3 (Komite K3) Bulanan',
        headers: ['Bulan', 'Jumlah Pekerja', 'Luka Ringan (LR)', 'Luka Berat (LB)', 'Meninggal (M)', 'Total Korban', 'LR (%)', 'LB (%)', 'M (%)', 'Total (%)'],
        rows: stats.monthlyRows.map((r) => [
          r.monthUpper, (r as { workers?: number }).workers ?? stats.totalWorkers, r.lr, r.lb, r.m, r.total,
          r.lrPctLabel, r.lbPctLabel, r.mPctLabel, r.totalPctLabel,
        ]),
        note: `Statistik kecelakaan kerja P2K3 (Komite K3) Tahun ${stats.year}: ${stats.totalVictims} korban dari rata-rata ${stats.totalWorkers} pekerja; total jam hilang ${stats.totalLostTimeHours} jam.`,
      },
      buildCountRecapSheet('Rekapitulasi Insiden', scoped, [
        { label: 'Per Kategori', keyFn: (i) => i.category },
        { label: 'Per Jenis Insiden', keyFn: (i) => resolveIncidentType(i) },
        { label: 'Per Keparahan', keyFn: (i) => i.severity },
        { label: 'Per Status Keseluruhan', keyFn: (i) => i.overallStatus },
        { label: 'Per Bulan', keyFn: (i) => { const m = getIncidentMonth(i); return m === null ? '(tanpa tanggal)' : MONTH_LABELS[m]; } },
        { label: 'Per Tahun', keyFn: (i) => String(getIncidentYear(i)) },
        { label: 'Per Unit Pelapor', keyFn: (i) => i.unitPelapor },
        { label: 'Per Lokasi', keyFn: (i) => i.location },
      ], [
        ['Terverifikasi lengkap', scoped.filter((i) => i.overallStatus === 'Terverifikasi Lengkap').length],
        ['Keparahan Tinggi / Kritis', scoped.filter((i) => i.severity === 'Tinggi' || i.severity === 'Kritis').length],
        ['Total jam hilang', stats.totalLostTimeHours],
      ]),
      buildRecapSheet(
        'Rekap P2K3 (Komite K3)',
        [
          ['Tahun statistik', stats.year],
          ['Rata-rata jumlah pekerja', stats.totalWorkers],
          ['Total korban', stats.totalVictims],
          ['Luka Ringan (LR)', `${stats.lrCount} (${stats.lrPctLabel})`],
          ['Luka Berat (LB)', `${stats.lbCount} (${stats.lbPctLabel})`],
          ['Meninggal (M)', `${stats.mCount} (${stats.mPctLabel})`],
          ['Total jam hilang', stats.totalLostTimeHours],
        ],
        [
          { label: 'Peran Korban', entries: stats.roleSummary.map((r) => [r.label, r.count] as [string, number]) },
          { label: 'Jenis Kejadian', entries: stats.eventTypeSummary.map((r) => [r.label, r.count] as [string, number]) },
        ]
      ),
      ...(incidentVerificationSheet ? [incidentVerificationSheet] : []),
    ];
    await downloadExportWorkbook({
      flows: [INCIDENT_FLOW],
      title: `Export Semua Data - Pelaporan Insiden ${activePeriodLabel}`,
      slug: 'pelaporan-insiden',
      yearLabel: isAllYears ? 'semua' : String(activeYearNum),
      preparedBy: user.name,
      sheets: incidentSheets,
    }, format);
  };

  // Traffic-light KPI counts (scoped to selected year & month)
  const countsByTone = periodScopedIncidents.reduce(
    (acc, inc) => {
      const stage = resolveWorkflowStage(inc);
      const tone = getWorkflowTrafficLight(stage, resolveIncidentType(inc)).tone;
      acc[tone] += 1;
      return acc;
    },
    { red: 0, yellow: 0, green: 0 }
  );

  const countsByType = periodScopedIncidents.reduce(
    (acc, inc) => {
      const t = resolveIncidentType(inc);
      acc[t] += 1;
      return acc;
    },
    { umum: 0, tertusuk_jarum: 0, tumpahan_b3: 0 }
  );

  // Jumlah pekerja per bulan untuk tahun aktif (basis statistik P2K3 (Komite K3));
  // diperbarui saat tahun berubah atau setelah penyuntingan di tabel statistik.
  const [workersByMonth, setWorkersByMonth] = useState<number[]>(() =>
    readWorkAccidentWorkers(activeYearNum)
  );
  useEffect(() => {
    setWorkersByMonth(readWorkAccidentWorkers(activeYearNum));
  }, [activeYearNum]);

  const p2k3Stats = computeWorkAccident2026Stats(
    yearScopedIncidents,
    workersByMonth,
    activeYearNum
  );
  const filteredVictimCases =
    selectedMonth === 'SEMUA'
      ? p2k3Stats.chronologicalCases
      : p2k3Stats.chronologicalCases.filter((inc) => getIncidentMonth(inc) === selectedMonth);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = periodScopedIncidents.filter((inc) => {
    const incType = resolveIncidentType(inc);
    const stage = resolveWorkflowStage(inc);
    const tone = getWorkflowTrafficLight(stage, incType).tone;
    const sevCode = resolveAccidentSeverityCode(inc);
    if (selectedType !== 'SEMUA' && incType !== selectedType) return false;
    if (selectedTone !== 'SEMUA' && tone !== selectedTone) return false;
    if (selectedSeverityCode !== 'SEMUA' && sevCode !== selectedSeverityCode) return false;
    if (normalizedQuery) {
      const hay = [
        inc.code,
        inc.title,
        inc.reportTitle || '',
        resolveWorkerName(inc),
        resolveWorkerRoleLabel(inc),
        inc.location,
        inc.injuredBodyPart || '',
        inc.treatmentFacility || '',
        resolveEventCategoryLabel(inc),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const runAction = async (fn: () => Promise<void>, successMessage: string) => {
    setActionBusy(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await fn();
      setActionNotice(successMessage);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses aksi.');
    } finally {
      setActionBusy(false);
    }
  };

  const isAdmin = user.role === 'ADMIN';
  const isHcVerifier = isAdmin || (user.role === 'VERIFIKATOR' && user.unit === 'Human Capital');
  const canSubmitUnitFinding =
    isAdmin || (user.role === 'VERIFIKATOR' && (user.unit === 'PPI' || user.unit === 'QR'));

  const currentType = currentIncident ? resolveIncidentType(currentIncident) : 'umum';
  const currentTypeMeta = INCIDENT_TYPE_CATALOG[currentType];
  const currentStage = currentIncident ? resolveWorkflowStage(currentIncident) : 'belum_investigasi';
  const currentTraffic = getWorkflowTrafficLight(currentStage, currentType);
  const currentBloodEval =
    currentIncident && currentType === 'tertusuk_jarum' && currentIncident.bloodCheck
      ? evaluateBloodFollowUpStatus(currentIncident.bloodCheck)
      : null;

  return (
    <div className="space-y-5 pb-20 md:pb-8">
      {/* Header & Traffic-Light KPI Strip */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span>Admin / User</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
          <span>HSE</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
          <span>Pelaporan Insiden</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
          <span className="text-[#0054A6] dark:text-sky-400 font-medium">
            Insiden Umum · Tertusuk Jarum · Tumpahan/Paparan B3
          </span>
        </div>

        <ModuleHeaderCard
          bare
          icon={ShieldAlert}
        tone="amber"
        groupLabel="HSE · MHKN"
        title={<>Pelaporan Insiden &amp; Statistik Kecelakaan Kerja {activePeriodLabel}</>}
        actions={
          <>
            <ExportAllButton onExport={handleExportAllData} />
            <button
              type="button"
              onClick={() =>
                onOpenPrintReport(
                  buildWorkAccidentStats2026Report(yearScopedIncidents, user.name, activeYearNum)
                )
              }
              className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
              <span>Export Statistik P2K3 (Komite K3)</span>
            </button>
            <button
              type="button"
              onClick={onOpenNewIncident}
              className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Laporkan Insiden Baru</span>
            </button>

          </>
        }
      />

        {/* Dedicated Yearly & Monthly Incident Data Dropdown Bar */}
        <div className="rounded-xl border border-[#DCE7F3] dark:border-sky-900/60 bg-[#F4F9FD] dark:bg-[#0D203B] px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#003F7D] dark:text-sky-200">
              <CalendarClock className="w-4 h-4 text-[#0054A6] dark:text-sky-400 shrink-0" />
              <label htmlFor="incident-year-filter" className="whitespace-nowrap">
                Filter Periode Insiden:
              </label>
            </div>
            <select
              id="incident-year-filter"
              value={isAllYears ? 'ALL' : String(activeYearNum)}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedYear(val === 'ALL' ? 'ALL' : Number(val));
              }}
              aria-label="Pilih tahun untuk melihat data pelaporan insiden"
              className="min-h-[38px] min-w-[195px] px-3 rounded-lg border border-[#0054A6]/40 dark:border-sky-500/50 bg-white dark:bg-[#111C2E] text-xs font-semibold text-[#003F7D] dark:text-sky-100 focus:outline-none focus:ring-2 focus:ring-[#0054A6]/30 cursor-pointer shadow-2xs"
            >
              {availableYears.map((yr) => (
                <option
                  key={yr}
                  value={String(yr)}
                  className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  Tahun {yr} ({countsByYear[yr] ?? 0} insiden)
                </option>
              ))}
              <option
                value="ALL"
                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                Semua Tahun ({incidents.length} insiden)
              </option>
            </select>
            <select
              id="incident-month-filter"
              value={selectedMonth === 'SEMUA' ? 'SEMUA' : String(selectedMonth)}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedMonth(val === 'SEMUA' ? 'SEMUA' : Number(val));
              }}
              aria-label="Pilih bulan untuk melihat data pelaporan insiden"
              className="min-h-[38px] min-w-[180px] px-3 rounded-lg border border-[#0054A6]/40 dark:border-sky-500/50 bg-white dark:bg-[#111C2E] text-xs font-semibold text-[#003F7D] dark:text-sky-100 focus:outline-none focus:ring-2 focus:ring-[#0054A6]/30 cursor-pointer shadow-2xs"
            >
              <option
                value="SEMUA"
                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                Semua Bulan ({yearScopedIncidents.length} insiden)
              </option>
              {MONTH_LABELS.map((monthName, idx) => (
                <option
                  key={monthName}
                  value={String(idx)}
                  className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  {monthName} ({countsByMonth[idx] ?? 0})
                </option>
              ))}
            </select>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            Menampilkan{' '}
            <span className="font-mono font-bold text-[#0054A6] dark:text-sky-300">
              {periodScopedIncidents.length}
            </span>{' '}
            laporan ({activeMonthLabel} · {isAllYears ? 'Semua Tahun' : `Tahun ${activeYearNum}`}) ·
            Tahun otomatis bertambah setiap tahun baru.
          </p>
        </div>

        {/* Workspace Navigation Sub-Tabs */}
        <div
          className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Sub-halaman Pelaporan Insiden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={portalTab === 'workflow'}
            onClick={() => setPortalTab('workflow')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              portalTab === 'workflow'
                ? 'bg-[#0054A6] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <ListChecks className="w-4 h-4 shrink-0" />
            <span>Daftar &amp; Alur Investigasi ({periodScopedIncidents.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={portalTab === 'statistik'}
            onClick={() => setPortalTab('statistik')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              portalTab === 'statistik'
                ? 'bg-[#0054A6] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>Statistik &amp; Grafik P2K3 (Komite K3) {p2k3Stats.year}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={portalTab === 'korban'}
            onClick={() => setPortalTab('korban')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              portalTab === 'korban'
                ? 'bg-[#0054A6] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>Daftar Korban &amp; Kronologis ({filteredVictimCases.length})</span>
          </button>
        </div>

      </div>

      {/* ==================== TAB 1: DAFTAR & ALUR INVESTIGASI ==================== */}
      {portalTab === 'workflow' && (
        <div className="space-y-4">
          {/* Alur Pelaporan Insiden ditempatkan paling atas agar langsung terlihat saat membuka modul */}
          <IncidentReportingFlowchart />

          {/* Alur khusus tertusuk jarum + pengecekan darah, terikat
              laporan Tertusuk Jarum terakhir agar indikator
              Monitoring Cek Darah (x/3) mengikuti data tersimpan,
              bukan contoh kosong yang selalu 0/3. */}
          <NeedlestickBloodFlow
            bloodCheck={
              [...periodScopedIncidents, ...incidents].find(
                (i) => resolveIncidentType(i) === 'tertusuk_jarum' && i.bloodCheck
              )?.bloodCheck
            }
          />

          {/* 4-Column Traffic-Light KPI Strip */}
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setSelectedTone('SEMUA')}
              className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer mhkn-stagger-card ${
                selectedTone === 'SEMUA'
                  ? 'border-[#0054A6] bg-slate-50 dark:bg-slate-800/80'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">Total Laporan Insiden</p>
              <p
                data-kpi-count="true"
                className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5"
              >
                {periodScopedIncidents.length}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Umum {countsByType.umum} · Jarum {countsByType.tertusuk_jarum} · B3{' '}
                {countsByType.tumpahan_b3}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedTone(selectedTone === 'red' ? 'SEMUA' : 'red')}
              className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer mhkn-stagger-card ${
                selectedTone === 'red'
                  ? 'border-red-600 bg-red-50 dark:bg-red-950/60'
                  : 'border-red-200 dark:border-red-900/70 bg-red-50/50 dark:bg-red-950/25 hover:bg-red-50 dark:hover:bg-red-950/45'
              }`}
            >
              <p className="text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Merah · Belum Investigasi HSE</span>
              </p>
              <p
                data-kpi-count="true"
                className="font-mono text-2xl font-bold text-red-700 dark:text-red-300 tabular-nums mt-0.5"
              >
                {countsByTone.red}
              </p>
              <p className="text-[11px] text-red-700/80 dark:text-red-300/80 mt-1">
                Menunggu verifikasi awal Unit HSE
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedTone(selectedTone === 'yellow' ? 'SEMUA' : 'yellow')}
              className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer mhkn-stagger-card ${
                selectedTone === 'yellow'
                  ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/60'
                  : 'border-amber-200 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/25 hover:bg-amber-50 dark:hover:bg-amber-950/45'
              }`}
            >
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Kuning · Sedang Investigasi</span>
              </p>
              <p
                data-kpi-count="true"
                className="font-mono text-2xl font-bold text-amber-700 dark:text-amber-300 tabular-nums mt-0.5"
              >
                {countsByTone.yellow}
              </p>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-1">
                Investigasi aktif HSE / HSE·PPI·QRM
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedTone(selectedTone === 'green' ? 'SEMUA' : 'green')}
              className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer mhkn-stagger-card ${
                selectedTone === 'green'
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60'
                  : 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/25 hover:bg-emerald-50 dark:hover:bg-emerald-950/45'
              }`}
            >
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Hijau · Laporan Investigasi</span>
              </p>
              <p
                data-kpi-count="true"
                className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5"
              >
                {countsByTone.green}
              </p>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 mt-1">
                Laporan tersedia / Selesai verif HC
              </p>
            </button>
          </div>

          {/* Detailed Work Accident Statistics Banner */}
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/50 border-b border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <BarChart3 className="w-4 h-4 text-[#0054A6] dark:text-sky-400 shrink-0" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Ringkasan Statistik &amp; Tren Kecelakaan Kerja {p2k3Stats.year} (P2K3 — Komite K3)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPortalTab('statistik')}
                  className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Tab Statistik Penuh
                </button>
                <button
                  type="button"
                  onClick={() => setShowTopStatsPanel((prev) => !prev)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{showTopStatsPanel ? 'Sembunyikan Statistik' : 'Tampilkan Statistik'}</span>
                  {showTopStatsPanel ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
            {showTopStatsPanel && (
              <div className="p-3 sm:p-4">
                <WorkAccidentStatsSection
                  incidents={yearScopedIncidents}
                  theme={theme}
                  mode="dashboard"
                  selectedYear={activeYearNum}
                  workersByMonth={workersByMonth}
                  onWorkersChange={(_year, nextWorkers) => setWorkersByMonth(nextWorkers)}
                  availableYears={availableYears}
                  selectedYearFilter={selectedYear}
                  onChangeYearFilter={setSelectedYear}
                  selectedMonthFilter={selectedMonth}
                  onChangeMonthFilter={setSelectedMonth}
                  onExportStatsReport={() =>
                    onOpenPrintReport(
                      buildWorkAccidentStats2026Report(yearScopedIncidents, user.name, activeYearNum)
                    )
                  }
                />
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          <div className="mhkn-filter-toolbar justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedType('SEMUA')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  selectedType === 'SEMUA'
                    ? 'bg-[#0054A6] text-white'
                    : 'bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                Semua Insiden ({periodScopedIncidents.length})
              </button>
              {INCIDENT_TYPES_ORDER.map((typeId) => {
                const meta = INCIDENT_TYPE_CATALOG[typeId];
                return (
                  <button
                    key={typeId}
                    type="button"
                    onClick={() => setSelectedType(typeId)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      selectedType === typeId
                        ? 'bg-[#0054A6] text-white'
                        : 'bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {meta.shortLabel} ({countsByType[typeId]})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Dropdown Tahun & Bulan pada Rekap Tabel */}
              <select
                value={isAllYears ? 'ALL' : String(activeYearNum)}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedYear(val === 'ALL' ? 'ALL' : Number(val));
                }}
                aria-label="Filter tahun rekap tabel insiden"
                className="h-8 px-2.5 rounded-lg border border-[#0054A6]/35 dark:border-sky-500/40 bg-[#EFF6FC] dark:bg-[#0D203B] text-xs font-semibold text-[#003F7D] dark:text-sky-200 focus:outline-none cursor-pointer"
              >
                {availableYears.map((yr) => (
                  <option
                    key={yr}
                    value={String(yr)}
                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    Tahun {yr}
                  </option>
                ))}
                <option
                  value="ALL"
                  className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  Semua Tahun
                </option>
              </select>

              <select
                value={selectedMonth === 'SEMUA' ? 'SEMUA' : String(selectedMonth)}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedMonth(val === 'SEMUA' ? 'SEMUA' : Number(val));
                }}
                aria-label="Filter bulan rekap tabel insiden"
                className="h-8 px-2.5 rounded-lg border border-[#0054A6]/35 dark:border-sky-500/40 bg-[#EFF6FC] dark:bg-[#0D203B] text-xs font-semibold text-[#003F7D] dark:text-sky-200 focus:outline-none cursor-pointer"
              >
                <option
                  value="SEMUA"
                  className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  Semua Bulan
                </option>
                {MONTH_LABELS.map((monthName, idx) => (
                  <option
                    key={monthName}
                    value={String(idx)}
                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {monthName} ({countsByMonth[idx] ?? 0})
                  </option>
                ))}
              </select>

              {/* P2K3 (Komite K3) Severity Filter */}
              <div className="flex items-center gap-1">
                {(['SEMUA', 'LR', 'LB', 'M'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSelectedSeverityCode(code)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      selectedSeverityCode === code
                        ? 'bg-slate-900 dark:bg-sky-500 text-white'
                        : 'bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {code === 'SEMUA' ? 'Semua Status' : code}
                  </button>
                ))}
              </div>

              {/* Search Box */}
              <div className="relative min-w-[200px] flex-1 sm:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, jabatan, lokasi..."
                  aria-label="Cari insiden kecelakaan kerja"
                  className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => onOpenPrintReport(buildIncidentsReport(filtered, user.name))}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                <span>Rekap Tabel</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Menampilkan <strong>{filtered.length}</strong> dari {yearScopedIncidents.length} laporan insiden ({activeMonthLabel} · {activePeriodLabel})
            </span>
            {(selectedTone !== 'SEMUA' ||
              selectedSeverityCode !== 'SEMUA' ||
              selectedMonth !== 'SEMUA' ||
              searchQuery.trim()) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedTone('SEMUA');
                  setSelectedSeverityCode('SEMUA');
                  setSelectedMonth('SEMUA');
                  setSearchQuery('');
                }}
                className="font-medium text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
              >
                Reset semua filter
              </button>
            )}
          </div>

          <div className="overflow-x-auto -mx-4 px-4">
            {filtered.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Belum ada laporan insiden pada filter ini
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Klik tombol &quot;Laporkan Insiden Baru&quot; untuk membuat laporan Insiden Umum,
                  Tertusuk Jarum, atau Tumpahan/Paparan B3.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[980px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3">Kode &amp; Jenis</th>
                    <th className="py-2.5 px-3">Korban, Cedera &amp; Perawatan (P2K3 — Komite K3)</th>
                    <th className="py-2.5 px-3">Status &amp; Alur Penanganan</th>
                    <th className="py-2.5 px-3">Tim Investigasi &amp; Tindak Lanjut</th>
                    <th className="py-2.5 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                  {filtered.map((inc) => {
                    const incType = resolveIncidentType(inc);
                    const meta = INCIDENT_TYPE_CATALOG[incType];
                    const stage = resolveWorkflowStage(inc);
                    const traffic = getWorkflowTrafficLight(stage, incType);
                    const sevCode = resolveAccidentSeverityCode(inc);
                    const sevMeta = SEVERITY_CODE_META[sevCode];
                    const bloodEval =
                      incType === 'tertusuk_jarum' && inc.bloodCheck
                        ? evaluateBloodFollowUpStatus(inc.bloodCheck)
                        : null;

                    return (
                      <tr
                        key={inc.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 pr-3 align-top whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                              {inc.code}
                            </span>
                            <span
                              className={`font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded border ${sevMeta.badgeBg} ${sevMeta.badgeText} ${sevMeta.borderClass}`}
                              title={sevMeta.fullLabel}
                            >
                              {sevCode}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-[#0054A6] dark:text-sky-400 mt-1">
                            {meta.shortLabel}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                            {formatAccidentDateOnlyId(inc.occurredAt)} · {formatAccidentTimeId(inc.occurredAt)} WIB
                          </p>
                        </td>

                        <td className="py-3.5 px-3 align-top max-w-[330px]">
                          <p className="font-semibold text-slate-900 dark:text-slate-100 text-[13px] leading-snug">
                            {resolveWorkerName(inc)}{' '}
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                              · {resolveWorkerRoleLabel(inc)}
                              {resolveWorkerAgeLabel(inc) !== '-'
                                ? ` (${resolveWorkerAgeLabel(inc)} th)`
                                : ''}
                            </span>
                          </p>
                          <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 leading-snug">
                            {resolveEventCategoryLabel(inc)}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            Cedera:{' '}
                            <strong className="text-slate-700 dark:text-slate-200">
                              {inc.injuredBodyPart || '-'}
                            </strong>{' '}
                            · Perawatan:{' '}
                            <strong className="text-slate-700 dark:text-slate-200">
                              {inc.treatmentFacility || inc.location}
                            </strong>{' '}
                            · Lost Time:{' '}
                            <span className="font-mono font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                              {inc.lostTimeLabel || '0'}
                            </span>
                          </p>
                          {inc.attachment && (
                            <p className="text-[11px] text-[#00A651] dark:text-emerald-400 mt-1 inline-flex items-center gap-1 font-medium">
                              <Paperclip className="w-3 h-3" />
                              <span className="truncate max-w-[200px]">{inc.attachment.fileName}</span>
                            </p>
                          )}
                        </td>

                        {/* Clear Color-Coded Traffic-Light Status & 4-Step Bar */}
                        <td className="py-3.5 px-3 align-top min-w-[255px]">
                          <div
                            className={`p-2.5 rounded-lg border ${traffic.surfaceClass} ${traffic.borderClass} space-y-2`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2.5 h-2.5 rounded-full shrink-0 ${traffic.dotClass}`}
                                aria-hidden="true"
                              />
                              <span className={`text-xs font-bold leading-tight ${traffic.textClass}`}>
                                {traffic.label}
                              </span>
                            </div>
                            <div
                              className="grid grid-cols-4 gap-1"
                              aria-label={`Tahap ${traffic.stepNumber} dari 4`}
                            >
                              {[1, 2, 3, 4].map((step) => {
                                const active = step <= traffic.stepNumber;
                                const segColor = !active
                                  ? 'bg-slate-200 dark:bg-slate-700'
                                  : traffic.tone === 'red'
                                    ? 'bg-red-600'
                                    : traffic.tone === 'yellow'
                                      ? 'bg-amber-500'
                                      : 'bg-emerald-600';
                                return <div key={step} className={`h-1.5 rounded-sm ${segColor}`} />;
                              })}
                            </div>
                            <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-tight">
                              1. Laporan · 2. Investigasi · 3. Lap. Investigasi · 4. Verif HC
                            </p>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 align-top text-xs space-y-1">
                          <p className="font-semibold text-slate-800 dark:text-slate-100">
                            Tim: {meta.investigatorsLabel} → HC
                          </p>
                          {(() => {
                            const dl = getDeadlineMeta(
                              inc.investigationDeadline,
                              stage === 'selesai_verifikasi_hc'
                            );
                            if (!dl) return null;
                            return (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] font-semibold ${dl.toneClass}`}
                              >
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>{dl.label}</span>
                              </span>
                            );
                          })()}
                          {inc.investigationReport?.createdAt ? (
                            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                              Laporan: {inc.investigationReport.reportNumber} · HC:{' '}
                              {inc.investigationReport.hcVerificationStatus}
                            </p>
                          ) : (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {stage === 'belum_investigasi'
                                ? 'Belum diverifikasi HSE'
                                : 'Laporan investigasi belum diterbitkan'}
                            </p>
                          )}
                          <div className="pt-1">
                            <DataVerificationControl dataKind="incident" dataId={inc.id} user={user} compact />
                          </div>
                          {bloodEval && (
                            <p
                              className={`text-[11px] font-medium flex items-center gap-1 ${
                                bloodEval.status === 'completed'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : bloodEval.status === 'overdue' || bloodEval.status === 'due_soon'
                                    ? 'text-red-700 dark:text-red-400'
                                    : 'text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                              <span>{bloodEval.label}</span>
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 pl-3 align-top text-right whitespace-nowrap space-y-1.5">
                          <button
                            type="button"
                            onClick={() => setActiveIncident(inc)}
                            className="block ml-auto text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                          >
                            Buka Alur &amp; Investigasi
                          </button>
                          {inc.investigationReport?.createdAt && (
                            <button
                              type="button"
                              onClick={() => setPreviewInvestigationIncident(inc)}
                              className="block ml-auto text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                            >
                              Lihat Laporan Investigasi
                            </button>
                          )}
                          {onDeleteIncident && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteIncidentError(null);
                                setDeleteTarget(inc);
                              }}
                              className="block ml-auto text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                            >
                              Hapus
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: STATISTIK & GRAFIK P2K3 (Komite K3) ==================== */}
      {portalTab === 'statistik' && (
        <WorkAccidentStatsSection
          incidents={yearScopedIncidents}
          theme={theme}
          mode="full"
          selectedYear={activeYearNum}
          workersByMonth={workersByMonth}
          onWorkersChange={(_year, nextWorkers) => setWorkersByMonth(nextWorkers)}
          availableYears={availableYears}
          selectedYearFilter={selectedYear}
          onChangeYearFilter={setSelectedYear}
          selectedMonthFilter={selectedMonth}
          onChangeMonthFilter={setSelectedMonth}
          onExportStatsReport={() =>
            onOpenPrintReport(
              buildWorkAccidentStats2026Report(yearScopedIncidents, user.name, activeYearNum)
            )
          }
          onExportVictimListReport={() =>
            onOpenPrintReport(buildWorkAccidentVictimListReport(periodScopedIncidents, user.name))
          }
        />
      )}

      {/* ==================== TAB 3: DAFTAR KORBAN & KRONOLOGIS ==================== */}
      {portalTab === 'korban' && (
        <div className="space-y-5">
          {/* Daftar Korban Table */}
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Daftar Korban Kecelakaan Kerja {activePeriodLabel}
                  {selectedMonth !== 'SEMUA' ? ` — ${activeMonthLabel}` : ''}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tanda (-) pada kolom umur berarti umur tidak diisi pada form asli. Klik baris untuk
                  membuka alur investigasi &amp; dokumen.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={isAllYears ? 'ALL' : String(activeYearNum)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedYear(val === 'ALL' ? 'ALL' : Number(val));
                  }}
                  aria-label="Filter tahun daftar korban"
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#0054A6]/35 dark:border-sky-500/40 bg-[#EFF6FC] dark:bg-[#0D203B] text-xs font-semibold text-[#003F7D] dark:text-sky-200 focus:outline-none cursor-pointer"
                >
                  {availableYears.map((yr) => (
                    <option
                      key={yr}
                      value={String(yr)}
                      className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      Tahun {yr}
                    </option>
                  ))}
                  <option
                    value="ALL"
                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    Semua Tahun
                  </option>
                </select>
                <select
                  value={selectedMonth === 'SEMUA' ? 'SEMUA' : String(selectedMonth)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedMonth(val === 'SEMUA' ? 'SEMUA' : Number(val));
                  }}
                  aria-label="Filter bulan daftar korban"
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#0054A6]/35 dark:border-sky-500/40 bg-[#EFF6FC] dark:bg-[#0D203B] text-xs font-semibold text-[#003F7D] dark:text-sky-200 focus:outline-none cursor-pointer"
                >
                  <option
                    value="SEMUA"
                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    Semua Bulan
                  </option>
                  {MONTH_LABELS.map((monthName, idx) => (
                    <option
                      key={monthName}
                      value={String(idx)}
                      className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      {monthName} ({countsByMonth[idx] ?? 0})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    onOpenPrintReport(buildWorkAccidentVictimListReport(periodScopedIncidents, user.name))
                  }
                  className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400" />
                  <span>Export Daftar Korban</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[980px] text-xs">
                <thead>
                  <tr className="bg-[#1B365D] text-white">
                    <th className="py-2.5 px-3 text-center font-semibold">No</th>
                    <th className="py-2.5 px-3 font-semibold">Nama Pekerja</th>
                    <th className="py-2.5 px-2.5 text-center font-semibold">Umur</th>
                    <th className="py-2.5 px-3 font-semibold">Hari, Tanggal</th>
                    <th className="py-2.5 px-2.5 text-center font-semibold">Jam</th>
                    <th className="py-2.5 px-2.5 text-center font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold">Jabatan</th>
                    <th className="py-2.5 px-3 font-semibold">Bagian Tubuh Cedera</th>
                    <th className="py-2.5 px-3 font-semibold">Tempat Perawatan</th>
                    <th className="py-2.5 px-3 font-semibold">Lost Time</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Alur</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredVictimCases.map((inc, idx) => {
                    const sevCode = resolveAccidentSeverityCode(inc);
                    const sevMeta = SEVERITY_CODE_META[sevCode];
                    return (
                      <tr
                        key={inc.id}
                        className="hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {resolveWorkerName(inc)}
                        </td>
                        <td className="py-2.5 px-2.5 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {resolveWorkerAgeLabel(inc)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatAccidentDayDateId(inc.occurredAt)}
                        </td>
                        <td className="py-2.5 px-2.5 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatAccidentTimeId(inc.occurredAt)}
                        </td>
                        <td className="py-2.5 px-2.5 text-center">
                          <span
                            className={`inline-block font-mono text-[11px] font-bold px-2 py-0.5 rounded border ${sevMeta.badgeBg} ${sevMeta.badgeText} ${sevMeta.borderClass}`}
                          >
                            {sevCode}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          {resolveWorkerRoleLabel(inc)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                          {inc.injuredBodyPart || '-'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                          {inc.treatmentFacility || inc.formData?.tindakanOleh || '-'}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {inc.lostTimeLabel || '0'}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setActiveIncident(inc)}
                            className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                          >
                            Detail
                          </button>
                          {onDeleteIncident && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteIncidentError(null);
                                setDeleteTarget(inc);
                              }}
                              className="ml-3 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                            >
                              Hapus
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Kronologis Kejadian Lengkap */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Kronologis Kejadian ({p2k3Stats.chronologicalCases.length} Kasus)
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Urutan kronologis Januari – Desember {p2k3Stats.year}
              </span>
            </div>

            {p2k3Stats.chronologicalCases.map((inc, idx) => {
              const sevCode = resolveAccidentSeverityCode(inc);
              const sevMeta = SEVERITY_CODE_META[sevCode];
              const ageLabel = resolveWorkerAgeLabel(inc);
              return (
                <article
                  key={inc.id}
                  className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        {idx + 1}. {resolveWorkerName(inc)}
                      </h4>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        — {formatAccidentDateOnlyId(inc.occurredAt)},{' '}
                        {formatAccidentTimeId(inc.occurredAt)} WIB
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-[11px] font-bold px-2.5 py-0.5 rounded border ${sevMeta.badgeBg} ${sevMeta.badgeText} ${sevMeta.borderClass}`}
                      >
                        {sevMeta.fullLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveIncident(inc)}
                        className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Buka Investigasi →
                      </button>
                    </div>
                  </div>

                  <div className="px-4 py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 border-b border-slate-100 dark:border-slate-800/80 text-xs">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Umur
                      </p>
                      <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                        {ageLabel === '-' ? 'Tidak diisi' : `${ageLabel} tahun`}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Jabatan
                      </p>
                      <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                        {resolveWorkerRoleLabel(inc)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Bagian Tubuh
                      </p>
                      <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                        {inc.injuredBodyPart || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Jenis Kejadian
                      </p>
                      <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                        {resolveEventCategoryLabel(inc)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Tempat Perawatan
                      </p>
                      <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                        {inc.treatmentFacility || inc.formData?.tindakanOleh || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Lost Time
                      </p>
                      <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                        {inc.lostTimeLabel || '0'}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-3.5 text-xs sm:text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed">
                    {inc.description}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== INVESTIGATION & WORKFLOW DRAWER ==================== */}
      {currentIncident && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-xs no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail & Alur Investigasi ${currentIncident.code}`}
        >
          <div className="w-full max-w-2xl bg-white dark:bg-[#111C2E] h-full overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-5 border-l border-slate-200 dark:border-slate-800">
            {/* Drawer Header */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <MayapadaLogo customLogoUrl={customLogoUrl} size="sm" />
                <button
                  type="button"
                  onClick={() => setActiveIncident(null)}
                  aria-label="Tutup detail insiden"
                  className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {currentIncident.code} · {currentTypeMeta.label} · {currentTypeMeta.docCode}
                  </p>
                  {(() => {
                    const sevCode = resolveAccidentSeverityCode(currentIncident);
                    const sevMeta = SEVERITY_CODE_META[sevCode];
                    return (
                      <span
                        className={`font-mono text-[10.5px] font-bold px-2 py-0.5 rounded border ${sevMeta.badgeBg} ${sevMeta.badgeText} ${sevMeta.borderClass}`}
                      >
                        {sevMeta.fullLabel}
                      </span>
                    );
                  })()}
                </div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mt-1 leading-snug">
                  {currentIncident.reportTitle || currentIncident.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  {currentIncident.location} · Korban: {resolveWorkerName(currentIncident)} (
                  {resolveWorkerRoleLabel(currentIncident)})
                </p>

                {/* Compact P2K3 (Komite K3) Victim Metadata Strip */}
                <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-400 block">Umur</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {resolveWorkerAgeLabel(currentIncident) === '-'
                        ? 'Tidak diisi'
                        : `${resolveWorkerAgeLabel(currentIncident)} tahun`}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Bagian Tubuh</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {currentIncident.injuredBodyPart || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Tempat Perawatan</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {currentIncident.treatmentFacility || currentIncident.formData?.tindakanOleh || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Lost Time</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      {currentIncident.lostTimeLabel || '0'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewFormIncident(currentIncident)}
                  className="flex-1 min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-[#0054A6] dark:text-sky-300 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Pratinjau Formulir Awal ({currentTypeMeta.docCode})</span>
                </button>
                {currentIncident.investigationReport?.createdAt && (
                  <button
                    type="button"
                    onClick={() => setPreviewInvestigationIncident(currentIncident)}
                    className="flex-1 min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>Pratinjau &amp; Export Laporan Investigasi</span>
                  </button>
                )}
              </div>
            </div>

            {/* Visual Traffic-Light 4-Step Alur Banner */}
            <div
              className={`p-4 rounded-xl border ${currentTraffic.surfaceClass} ${currentTraffic.borderClass} space-y-3`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className={`text-xs font-bold flex items-center gap-2 ${currentTraffic.textClass}`}>
                    <span
                      className={`w-3 h-3 rounded-full shrink-0 ${currentTraffic.dotClass}`}
                      aria-hidden="true"
                    />
                    <span>{currentTraffic.label}</span>
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">
                    {currentTraffic.description}
                  </p>
                </div>
                <span className={`font-mono text-[11px] font-bold shrink-0 ${currentTraffic.textClass}`}>
                  Tahap {currentTraffic.stepNumber}/4
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                {[
                  { n: 1, title: '1. Laporan Awal', sub: 'Diisi Pelapor' },
                  {
                    n: 2,
                    title: '2. Investigasi',
                    sub: currentTypeMeta.investigatorsLabel,
                  },
                  { n: 3, title: '3. Lap. Investigasi', sub: 'Disusun Unit HSE' },
                  { n: 4, title: '4. Verifikasi HC', sub: 'Human Capital' },
                ].map((s) => {
                  const done = s.n < currentTraffic.stepNumber || currentStage === 'selesai_verifikasi_hc';
                  const active = s.n === currentTraffic.stepNumber && currentStage !== 'selesai_verifikasi_hc';
                  return (
                    <div
                      key={s.n}
                      className={`p-2 rounded-lg border ${
                        done
                          ? 'bg-emerald-100/80 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                          : active
                            ? currentTraffic.tone === 'red'
                              ? 'bg-red-100/80 dark:bg-red-950/60 border-red-400 dark:border-red-700 text-red-900 dark:text-red-200'
                              : currentTraffic.tone === 'yellow'
                                ? 'bg-amber-100/80 dark:bg-amber-950/60 border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                                : 'bg-emerald-100/80 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                            : 'bg-white/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <p className="font-bold leading-tight">{s.title}</p>
                      <p className="text-[10px] mt-0.5 opacity-85">{s.sub}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {currentType === 'tertusuk_jarum' && (
              <NeedlestickBloodFlow bloodCheck={currentIncident.bloodCheck} compact />
            )}

            {actionError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-medium text-red-800 dark:text-red-200">
                {actionError}
              </div>
            )}
            {actionNotice && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                {actionNotice}
              </div>
            )}

            {/* ==================== STEP 2 ACTION: HSE VERIFIES & STARTS INVESTIGATION (RED -> YELLOW) ==================== */}
            {currentStage === 'belum_investigasi' && isAdmin && (
              <div className="p-4 rounded-xl border border-red-300 dark:border-red-800 bg-red-50/40 dark:bg-red-950/20 space-y-3">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Tahap 2 · Verifikasi Unit HSE untuk Memulai Investigasi
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Verifikasi bahwa insiden ini dilanjutkan ke tahap investigasi oleh{' '}
                    <strong>{currentTypeMeta.investigatorsLabel}</strong>. Status akan berubah dari{' '}
                    <strong>Merah</strong> menjadi <strong>Kuning (Sedang Investigasi)</strong>.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tenggat / Deadline Investigasi (Unit HSE)
                    </label>
                    <input
                      type="date"
                      value={k3StartDeadline}
                      onChange={(e) => setK3StartDeadline(e.target.value)}
                      className={`${inputClass} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Catatan Penugasan HSE (Opsional)
                    </label>
                    <input
                      type="text"
                      value={k3StartNote}
                      onChange={(e) => setK3StartNote(e.target.value)}
                      placeholder="Instruksi atau fokus investigasi..."
                      className={inputClass}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    runAction(
                      () =>
                        onK3StartInvestigation(
                          currentIncident.id,
                          k3StartNote,
                          k3StartDeadline || undefined
                        ),
                      `Diverifikasi HSE — status berubah menjadi Kuning (Sedang Investigasi oleh ${currentTypeMeta.investigatorsLabel}).`
                    )
                  }
                  className="min-h-[40px] px-4 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    Verifikasi Unit HSE &amp; Mulai Investigasi ({currentTypeMeta.investigatorsLabel})
                  </span>
                </button>
              </div>
            )}

            {/* ==================== INVESTIGATION DEADLINE CONTROL (UNIT HSE) ==================== */}
            {(currentStage !== 'belum_investigasi' || currentIncident.investigationDeadline) && (
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
                    <span>Tenggat / Deadline Tahap Investigasi</span>
                  </p>
                  {(() => {
                    const dl = getDeadlineMeta(
                      currentIncident.investigationDeadline,
                      currentStage === 'selesai_verifikasi_hc'
                    );
                    if (!dl) {
                      return (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Belum ditetapkan oleh Unit HSE.
                        </p>
                      );
                    }
                    return (
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${dl.toneClass}`}
                        >
                          {dl.label}
                        </span>
                        {currentIncident.investigationDeadlineSetBy && (
                          <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                            Ditetapkan oleh {currentIncident.investigationDeadlineSetBy}
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {isAdmin && onUpdateInvestigationDeadline && currentStage !== 'selesai_verifikasi_hc' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <input
                      type="date"
                      aria-label="Tanggal tenggat investigasi"
                      value={deadlineDraft}
                      onChange={(e) => setDeadlineDraft(e.target.value)}
                      className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      disabled={actionBusy || !deadlineDraft}
                      onClick={() =>
                        runAction(
                          () => onUpdateInvestigationDeadline(currentIncident.id, deadlineDraft),
                          `Tenggat investigasi diperbarui menjadi ${formatIndonesianDateShort(deadlineDraft)}.`
                        )
                      }
                      className="h-9 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      Simpan Tenggat
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ==================== NEEDLESTICK BLOOD CHECK TRACKER (3x EVERY 3 MONTHS + EARLY STOP ON NEGATIVE) ==================== */}
            {currentType === 'tertusuk_jarum' && bloodDraft && (() => {
              const draftRounds = normalizeBloodCheckRounds(bloodDraft);
              const draftNeg = hasNegativeBloodResult({ ...bloodDraft, rounds: draftRounds });
              const draftEval = evaluateBloodFollowUpStatus({ ...bloodDraft, rounds: draftRounds });
              return (
                <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50/40 dark:bg-amber-950/20 space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        <span>Pemantauan Cek Darah Berkala (3 Bulan Sekali · Maks. 3 Kali)</span>
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        Pengecekan dilakukan setiap 3 bulan (Bulan ke-3, ke-6, ke-9 sejak kejadian).
                        Jika hasil lab <strong>Negatif</strong>, cek darah 3 bulan berikutnya tidak
                        diperlukan dan Unit HSE dapat melakukan verifikasi serta evaluasi. Hasil lab
                        yang diunggah otomatis terlampir pada Laporan Investigasi.
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border shrink-0 ${
                        draftEval.status === 'completed'
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                          : draftEval.status === 'overdue' || draftEval.status === 'due_soon'
                            ? 'bg-red-50 dark:bg-red-950/50 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300'
                            : 'bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {draftEval.status === 'completed'
                        ? draftNeg.isNegative
                          ? 'Hasil Negatif · Selesai'
                          : 'Selesai'
                        : `Jatuh Tempo: ${draftEval.dueDateFormatted}`}
                    </span>
                  </div>

                  {/* Baseline Day-0 Optional Check */}
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={bloodDraft.initialCheckDone}
                          disabled={!canSubmitUnitFinding}
                          onChange={(e) =>
                            setBloodDraft((prev) =>
                              prev ? { ...prev, initialCheckDone: e.target.checked } : prev
                            )
                          }
                          className="w-4 h-4 rounded accent-[#0054A6]"
                        />
                        <span>Cek Darah Awal (Baseline / Hari Kejadian)</span>
                      </label>
                      <span className="text-[10.5px] text-slate-500">
                        Tanggal acuan jadwal +3, +6, +9 bulan
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="date"
                        value={bloodDraft.initialCheckDate}
                        disabled={!canSubmitUnitFinding}
                        onChange={(e) => {
                          const newBase = e.target.value;
                          const refreshed = createDefaultBloodCheckRounds(newBase);
                          setBloodDraft((prev) => {
                            if (!prev) return prev;
                            const currRounds = normalizeBloodCheckRounds(prev);
                            const nextRounds = refreshed.map((def) => {
                              const old = currRounds.find((r) => r.round === def.round);
                              return old ? { ...old, dueDate: def.dueDate } : def;
                            });
                            return {
                              ...prev,
                              initialCheckDate: newBase,
                              followUpDueDate: nextRounds[0].dueDate,
                              rounds: nextRounds,
                            };
                          });
                        }}
                        className={`${inputClass} font-mono tabular-nums`}
                      />
                      <input
                        type="text"
                        value={bloodDraft.initialCheckResult}
                        disabled={!canSubmitUnitFinding}
                        onChange={(e) =>
                          setBloodDraft((prev) =>
                            prev ? { ...prev, initialCheckResult: e.target.value } : prev
                          )
                        }
                        placeholder="Hasil lab awal (HBsAg, Anti-HCV, Anti-HIV)"
                        className={`${inputClass} sm:col-span-2`}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {bloodDraft.initialLabAttachment ? (
                        <div className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-200 min-w-0">
                          <Paperclip className="w-3.5 h-3.5 text-[#00A651] shrink-0" />
                          <span className="truncate font-mono">
                            {bloodDraft.initialLabAttachment.fileName}
                          </span>
                          {bloodDraft.initialLabAttachment.dataUrl && (
                            <a
                              href={bloodDraft.initialLabAttachment.dataUrl}
                              download={bloodDraft.initialLabAttachment.fileName}
                              className="text-[#0054A6] dark:text-sky-400 font-semibold hover:underline shrink-0"
                            >
                              Unduh
                            </a>
                          )}
                          {canSubmitUnitFinding && (
                            <button
                              type="button"
                              onClick={() =>
                                setBloodDraft((prev) =>
                                  prev ? { ...prev, initialLabAttachment: undefined } : prev
                                )
                              }
                              className="text-red-600 hover:underline shrink-0 cursor-pointer"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Belum ada lampiran hasil lab awal
                        </span>
                      )}
                      {canSubmitUnitFinding && (
                        <label className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-semibold text-[#0054A6] dark:text-sky-300 inline-flex items-center gap-1 cursor-pointer shrink-0">
                          <FileUp className="w-3.5 h-3.5" />
                          <span>Unggah Lab Awal</span>
                          <input
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            className="hidden"
                            onChange={(e) => {
                              handleUploadBloodLabFile('initial', e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  {/* 3 Periodic Blood Check Rounds (Month 3, 6, 9) */}
                  <div className="space-y-2.5">
                    {draftRounds.map((round) => {
                      const isSkipped = round.resultStatus === 'Tidak Diperlukan';
                      const isNeg = round.done && round.resultStatus === 'Negatif';
                      return (
                        <div
                          key={round.round}
                          className={`p-3 rounded-lg border text-xs space-y-2 ${
                            isSkipped
                              ? 'bg-slate-100/80 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-80'
                              : isNeg
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                                : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label
                              className={`inline-flex items-center gap-2 font-semibold ${
                                isSkipped
                                  ? 'text-slate-500 dark:text-slate-400 cursor-not-allowed'
                                  : 'text-slate-900 dark:text-white cursor-pointer'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={round.done}
                                disabled={!canSubmitUnitFinding || isSkipped}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setBloodDraft((prev) => {
                                    if (!prev) return prev;
                                    const nextRounds = normalizeBloodCheckRounds({
                                      ...prev,
                                      rounds: normalizeBloodCheckRounds(prev).map((item) =>
                                        item.round === round.round
                                          ? {
                                              ...item,
                                              done: checked,
                                              checkDate:
                                                checked && !item.checkDate
                                                  ? new Date().toISOString().slice(0, 10)
                                                  : item.checkDate,
                                              resultStatus:
                                                !checked && item.resultStatus === 'Negatif'
                                                  ? 'Belum'
                                                  : item.resultStatus,
                                            }
                                          : item
                                      ),
                                    });
                                    return {
                                      ...prev,
                                      rounds: nextRounds,
                                      followUpCheckDone: nextRounds[0].done,
                                      followUpCheckDate: nextRounds[0].checkDate,
                                      followUpCheckResult: nextRounds[0].resultNote,
                                    };
                                  });
                                }}
                                className="w-4 h-4 rounded accent-[#0054A6]"
                              />
                              <span>{round.label}</span>
                            </label>

                            <span
                              className={`text-[10.5px] font-bold px-2 py-0.5 rounded ${
                                isNeg
                                  ? 'bg-emerald-600 text-white'
                                  : isSkipped
                                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    : round.resultStatus === 'Positif' ||
                                        round.resultStatus === 'Reaktif'
                                      ? 'bg-red-600 text-white'
                                      : 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {isSkipped
                                ? 'Tidak Diperlukan (Hasil Sudah Negatif)'
                                : round.resultStatus === 'Belum'
                                  ? round.done
                                    ? 'Selesai'
                                    : 'Menunggu'
                                  : `Hasil: ${round.resultStatus}`}
                            </span>
                          </div>

                          {isSkipped ? (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                              Pengecekan tidak diperlukan karena hasil lab pada pengecekan sebelumnya
                              sudah dinyatakan <strong>Negatif</strong>.
                            </p>
                          ) : (
                            <>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <div>
                                  <span className="block text-[10px] text-slate-500 mb-0.5">
                                    Jadwal (+{round.monthsAfter} Bln)
                                  </span>
                                  <input
                                    type="date"
                                    value={round.dueDate}
                                    disabled={!canSubmitUnitFinding}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setBloodDraft((prev) => {
                                        if (!prev) return prev;
                                        const nextRounds = normalizeBloodCheckRounds(prev).map((item) =>
                                          item.round === round.round ? { ...item, dueDate: val } : item
                                        );
                                        return {
                                          ...prev,
                                          rounds: nextRounds,
                                          followUpDueDate: nextRounds[0].dueDate,
                                        };
                                      });
                                    }}
                                    className={`${inputClass} font-mono tabular-nums`}
                                  />
                                </div>
                                <div>
                                  <span className="block text-[10px] text-slate-500 mb-0.5">
                                    Tgl Pelaksanaan
                                  </span>
                                  <input
                                    type="date"
                                    value={round.checkDate}
                                    disabled={!canSubmitUnitFinding}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setBloodDraft((prev) => {
                                        if (!prev) return prev;
                                        const nextRounds = normalizeBloodCheckRounds(prev).map((item) =>
                                          item.round === round.round ? { ...item, checkDate: val } : item
                                        );
                                        return { ...prev, rounds: nextRounds };
                                      });
                                    }}
                                    className={`${inputClass} font-mono tabular-nums`}
                                  />
                                </div>
                                <div>
                                  <span className="block text-[10px] text-slate-500 mb-0.5">
                                    Status Hasil Lab
                                  </span>
                                  <select
                                    value={round.resultStatus}
                                    disabled={!canSubmitUnitFinding}
                                    onChange={(e) => {
                                      const nextStatus = e.target
                                        .value as NeedlestickBloodCheckResultStatus;
                                      setBloodDraft((prev) => {
                                        if (!prev) return prev;
                                        const rawNext = normalizeBloodCheckRounds(prev).map((item) =>
                                          item.round === round.round
                                            ? {
                                                ...item,
                                                resultStatus: nextStatus,
                                                done: nextStatus !== 'Belum' ? true : item.done,
                                                checkDate:
                                                  nextStatus !== 'Belum' && !item.checkDate
                                                    ? new Date().toISOString().slice(0, 10)
                                                    : item.checkDate,
                                              }
                                            : item
                                        );
                                        const normalized = normalizeBloodCheckRounds({
                                          ...prev,
                                          rounds: rawNext,
                                        });
                                        return {
                                          ...prev,
                                          rounds: normalized,
                                          followUpCheckDone: normalized[0].done,
                                          followUpCheckDate: normalized[0].checkDate,
                                        };
                                      });
                                    }}
                                    className={inputClass}
                                  >
                                    <option value="Belum">Belum Ada Hasil</option>
                                    <option value="Negatif">Negatif (Hentikan cek berikutnya)</option>
                                    <option value="Positif">Positif (Lanjut pantau)</option>
                                    <option value="Reaktif">Reaktif (Lanjut pantau)</option>
                                  </select>
                                </div>
                              </div>

                              <input
                                type="text"
                                value={round.resultNote}
                                disabled={!canSubmitUnitFinding}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setBloodDraft((prev) => {
                                    if (!prev) return prev;
                                    const nextRounds = normalizeBloodCheckRounds(prev).map((item) =>
                                      item.round === round.round ? { ...item, resultNote: val } : item
                                    );
                                    return {
                                      ...prev,
                                      rounds: nextRounds,
                                      followUpCheckResult: nextRounds[0].resultNote,
                                    };
                                  });
                                }}
                                placeholder={`Detail hasil lab ${round.label} (HBsAg, Anti-HCV, Anti-HIV)...`}
                                className={inputClass}
                              />

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                {round.labAttachment ? (
                                  <div className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-200 min-w-0">
                                    <Paperclip className="w-3.5 h-3.5 text-[#00A651] shrink-0" />
                                    <span className="truncate font-mono">
                                      {round.labAttachment.fileName}
                                    </span>
                                    {round.labAttachment.dataUrl && (
                                      <a
                                        href={round.labAttachment.dataUrl}
                                        download={round.labAttachment.fileName}
                                        className="text-[#0054A6] dark:text-sky-400 font-semibold hover:underline shrink-0"
                                      >
                                        Unduh
                                      </a>
                                    )}
                                    {canSubmitUnitFinding && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setBloodDraft((prev) => {
                                            if (!prev) return prev;
                                            const nextRounds = normalizeBloodCheckRounds(prev).map(
                                              (item) =>
                                                item.round === round.round
                                                  ? { ...item, labAttachment: undefined }
                                                  : item
                                            );
                                            return { ...prev, rounds: nextRounds };
                                          })
                                        }
                                        className="text-red-600 hover:underline shrink-0 cursor-pointer"
                                      >
                                        Hapus
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-slate-400">
                                    Lampirkan hasil lab (PDF/Foto, maks 5 MB)
                                  </span>
                                )}
                                {canSubmitUnitFinding && (
                                  <label className="px-2.5 py-1 rounded-md border border-[#0054A6]/30 bg-[#0054A6]/5 hover:bg-[#0054A6]/15 text-[11px] font-semibold text-[#0054A6] dark:text-sky-300 inline-flex items-center gap-1 cursor-pointer shrink-0">
                                    <FileUp className="w-3.5 h-3.5" />
                                    <span>Unggah Hasil Lab</span>
                                    <input
                                      type="file"
                                      accept=".pdf,.png,.jpg,.jpeg,.webp"
                                      className="hidden"
                                      onChange={(e) => {
                                        handleUploadBloodLabFile(round.round, e.target.files?.[0]);
                                        e.target.value = '';
                                      }}
                                    />
                                  </label>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* HSE Verification & Evaluation Panel when Negative Result is Recorded */}
                  {draftNeg.isNegative && (
                    <div className="p-3.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/75 dark:bg-emerald-950/35 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                          <span>Verifikasi &amp; Evaluasi Unit HSE (Hasil Lab Negatif)</span>
                        </p>
                        {bloodDraft.k3NegativeVerified && (
                          <span className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">
                            Terverifikasi HSE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                        Hasil lab dinyatakan <strong>Negatif</strong> pada Cek Darah Ke-
                        {draftNeg.round}. Cek darah 3 bulan berikutnya otomatis dihentikan. Unit HSE
                        dapat memverifikasi dan memberikan evaluasi penutupan pemantauan.
                      </p>

                      {isAdmin ? (
                        <div className="space-y-2">
                          <label className="inline-flex items-center gap-2 font-semibold text-slate-900 dark:text-white cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(bloodDraft.k3NegativeVerified)}
                              onChange={(e) =>
                                setBloodDraft((prev) =>
                                  prev ? { ...prev, k3NegativeVerified: e.target.checked } : prev
                                )
                              }
                              className="w-4 h-4 rounded accent-[#00A651]"
                            />
                            <span>
                              Verifikasi Unit HSE: Hasil Lab Negatif &amp; Pengecekan Lanjutan
                              Dihentikan
                            </span>
                          </label>
                          <textarea
                            rows={2}
                            value={bloodDraft.k3EvaluationNote || ''}
                            onChange={(e) =>
                              setBloodDraft((prev) =>
                                prev ? { ...prev, k3EvaluationNote: e.target.value } : prev
                              )
                            }
                            placeholder="Catatan evaluasi Unit HSE (mis. edukasi ulang teknik recapping aman, kepatuhan APD, dan penutupan pemantauan medis)..."
                            className={textareaClass}
                          />
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-700 dark:text-slate-300 space-y-1">
                          <p>
                            Status Verifikasi HSE:{' '}
                            <strong>
                              {bloodDraft.k3NegativeVerified
                                ? `Terverifikasi oleh ${bloodDraft.k3NegativeVerifiedBy || 'Unit HSE'}`
                                : 'Menunggu Verifikasi Unit HSE'}
                            </strong>
                          </p>
                          {bloodDraft.k3EvaluationNote && (
                            <p>
                              <strong>Evaluasi HSE:</strong> {bloodDraft.k3EvaluationNote}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {canSubmitUnitFinding && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        runAction(
                          () =>
                            onUpdateBloodCheck(currentIncident.id, {
                              ...bloodDraft,
                              rounds: draftRounds,
                            }),
                          'Data pemantauan cek darah (3x / 3 bulan), lampiran lab & evaluasi HSE berhasil disimpan.'
                        )
                      }
                      className="min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      Simpan Pemantauan Cek Darah &amp; Hasil Lab
                    </button>
                  )}
                </div>
              );
            })()}

            {/* ==================== STEP 2B: UNIT INVESTIGATION FINDINGS (HSE / PPI / QRM) ==================== */}
            {currentStage === 'sedang_investigasi' && canSubmitUnitFinding && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Catat Temuan Investigasi Unit ({currentTypeMeta.investigatorsLabel})
                  </p>
                  {isAdmin && currentType === 'tertusuk_jarum' && (
                    <select
                      aria-label="Pilih unit investigasi"
                      value={findingUnit}
                      onChange={(e) => setFindingUnit(e.target.value as InvestigationUnitName)}
                      className="h-8 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                    >
                      <option value="K3">Unit HSE</option>
                      <option value="PPI">Unit PPI</option>
                      <option value="QRM">Unit QRM</option>
                    </select>
                  )}
                </div>

                {currentIncident.investigationReport?.unitFindings &&
                  currentIncident.investigationReport.unitFindings.length > 0 && (
                    <div className="space-y-1.5">
                      {currentIncident.investigationReport.unitFindings.map((uf) => (
                        <div
                          key={uf.unit}
                          className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                        >
                          <p className="font-semibold text-[#0054A6] dark:text-sky-400">
                            Unit {displayInvestigationUnit(uf.unit)} · {uf.investigatorName}
                          </p>
                          <p className="text-slate-700 dark:text-slate-300 mt-0.5">{uf.findings}</p>
                          {uf.recommendation && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Rekomendasi: {uf.recommendation}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                <textarea
                  rows={2}
                  value={findingText}
                  onChange={(e) => setFindingText(e.target.value)}
                  placeholder={`Tuliskan temuan investigasi dari Unit ${
                    currentType === 'tertusuk_jarum'
                      ? displayInvestigationUnit(findingUnit)
                      : 'HSE'
                  }...`}
                  className={textareaClass}
                />
                <input
                  type="text"
                  value={findingRec}
                  onChange={(e) => setFindingRec(e.target.value)}
                  placeholder="Rekomendasi perbaikan unit (opsional)"
                  className={inputClass}
                />
                <button
                  type="button"
                  disabled={actionBusy || !findingText.trim()}
                  onClick={() =>
                    runAction(async () => {
                      await onSaveInvestigationFinding(currentIncident.id, {
                        unit: currentType === 'tertusuk_jarum' ? findingUnit : 'K3',
                        findings: findingText.trim(),
                        recommendation: findingRec.trim(),
                      });
                      setFindingText('');
                      setFindingRec('');
                    }, 'Temuan investigasi unit berhasil disimpan.')
                  }
                  className="min-h-[36px] px-3.5 rounded-lg border border-[#0054A6] text-[#0054A6] dark:text-sky-300 hover:bg-[#0054A6]/10 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Simpan Temuan Unit (
                    {currentType === 'tertusuk_jarum'
                      ? displayInvestigationUnit(findingUnit)
                      : 'HSE'}
                  )
                </button>
              </div>
            )}

            {/* ==================== STEP 3: CREATE / VIEW INVESTIGATION REPORT (YELLOW -> GREEN) ==================== */}
            {isAdmin &&
              (currentStage === 'sedang_investigasi' || showEditInvestigation) && (
                <div className="p-4 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Tahap 3 · Susun &amp; Terbitkan Laporan Investigasi HSE (Metode PDCA)
                    </p>
                  </div>

                  {/* AI PDCA Auto-Fill Bar */}
                  <div className="p-3 rounded-xl border border-sky-200 dark:border-sky-800/80 bg-gradient-to-r from-sky-50/90 via-white to-emerald-50/70 dark:from-sky-950/50 dark:via-slate-900/90 dark:to-emerald-950/40 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0054A6] dark:text-sky-300 inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>Asisten AI Pengisian PDCA Otomatis</span>
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                          Analisis otomatis kronologi insiden, temuan tim, dan{' '}
                          <strong>
                            {invEvidence.filter((e) => e.mimeType.startsWith('image/')).length +
                              (currentIncident.attachment?.mimeType?.startsWith('image/') ? 1 : 0)}{' '}
                            foto terlampir
                          </strong>{' '}
                          untuk mengisi kolom Plan, Do, Check, dan Action.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={aiPdcaBusy || actionBusy}
                        onClick={handleGenerateAiPdca}
                        className="min-h-[36px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0 whitespace-nowrap shadow-xs"
                      >
                        {aiPdcaBusy ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Menganalisis Insiden &amp; Foto...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Buat PDCA Otomatis dengan AI</span>
                          </>
                        )}
                      </button>
                    </div>
                    {aiPdcaSuccess && (
                      <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-lg px-2.5 py-1.5">
                        {aiPdcaSuccess}
                      </p>
                    )}
                    {aiPdcaError && (
                      <p className="text-[11px] font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 rounded-lg px-2.5 py-1.5">
                        {aiPdcaError}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0054A6] dark:text-sky-300 mb-1">
                        1. PLAN (Perencanaan &amp; Identifikasi Masalah) *
                      </label>
                      <textarea
                        rows={3}
                        value={invPlan}
                        onChange={(e) => setInvPlan(e.target.value)}
                        placeholder="Identifikasi akar masalah, faktor risiko, serta rencana perbaikan..."
                        className={textareaClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#007A3D] dark:text-emerald-300 mb-1">
                        2. DO (Pelaksanaan Tindakan Perbaikan) *
                      </label>
                      <textarea
                        rows={3}
                        value={invDo}
                        onChange={(e) => setInvDo(e.target.value)}
                        placeholder="Langkah perbaikan/korektif yang dilaksanakan di lapangan..."
                        className={textareaClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1">
                        3. CHECK (Pemeriksaan &amp; Evaluasi Efektivitas) *
                      </label>
                      <textarea
                        rows={3}
                        value={invCheck}
                        onChange={(e) => setInvCheck(e.target.value)}
                        placeholder="Hasil pemantauan, verifikasi efektivitas tindakan, dan evaluasi kepatuhan..."
                        className={textareaClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-indigo-800 dark:text-indigo-300 mb-1">
                        4. ACTION (Tindak Lanjut &amp; Standardisasi) *
                      </label>
                      <textarea
                        rows={3}
                        value={invAction}
                        onChange={(e) => setInvAction(e.target.value)}
                        placeholder="Standardisasi SOP, sosialisasi lintas unit, dan pencegahan berulang..."
                        className={textareaClass}
                      />
                    </div>
                  </div>

                  {/* Evidence Photo / Document Upload for Investigation Report */}
                  <div className="p-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5 text-[#0054A6]" />
                          <span>Bukti Foto / Dokumentasi Investigasi ({invEvidence.length}/6)</span>
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Unggah foto lokasi, bukti perbaikan, atau dokumen pendukung (PNG/JPG/WebP/PDF, maks 5 MB/file). Foto gambar juga otomatis dianalisis saat memakai tombol AI PDCA.
                        </p>
                      </div>
                      <label className="px-3 py-1.5 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                        <FileUp className="w-3.5 h-3.5" />
                        <span>Unggah Foto / Dokumen</span>
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.png,.jpg,.jpeg,.webp"
                          className="hidden"
                          onChange={(e) => {
                            handleUploadInvestigationEvidence(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>

                    {invEvidence.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {invEvidence.map((ev) => (
                          <div
                            key={ev.id}
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 space-y-1.5"
                          >
                            {ev.mimeType.startsWith('image/') && ev.dataUrl ? (
                              <img
                                src={ev.dataUrl}
                                alt={ev.caption || ev.fileName}
                                className="w-full h-28 object-cover rounded border border-slate-200 dark:border-slate-700 bg-white"
                              />
                            ) : (
                              <div className="h-12 px-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-[11px] font-mono text-slate-700 dark:text-slate-300">
                                <FileText className="w-4 h-4 text-[#0054A6] shrink-0" />
                                <span className="truncate">{ev.fileName}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={ev.caption || ''}
                                onChange={(e) =>
                                  setInvEvidence((prev) =>
                                    prev.map((item) =>
                                      item.id === ev.id ? { ...item, caption: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder="Keterangan foto / bukti..."
                                className="flex-1 h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                              />
                              <button
                                type="button"
                                aria-label="Hapus bukti investigasi"
                                onClick={() =>
                                  setInvEvidence((prev) => prev.filter((item) => item.id !== ev.id))
                                }
                                className="p-1.5 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Tanda tangan tim investigasi: PPI/QRM hanya tertusuk
                      jarum; tumpahan B3 Mengetahui Kepala Unit QRM. */}
                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {currentType === 'tertusuk_jarum'
                        ? 'Tanda Tangan Digital Tim Investigasi (Unit HSE · Unit PPI · Unit QRM)'
                        : currentType === 'tumpahan_b3'
                          ? 'Tanda Tangan Digital Tim Investigasi (Unit HSE · Kepala Unit QRM)'
                          : 'Tanda Tangan Digital Tim Investigasi (Unit HSE)'}
                    </p>
                    <div
                      className={`grid grid-cols-1 gap-3 ${
                        currentType === 'tertusuk_jarum'
                          ? 'md:grid-cols-3'
                          : currentType === 'tumpahan_b3'
                            ? 'md:grid-cols-2'
                            : 'md:max-w-sm'
                      }`}
                    >
                      <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 space-y-2">
                        <DigitalSignatureField
                          label="Unit HSE"
                          signerName={user.name}
                          value={invK3Signature}
                          onChange={setInvK3Signature}
                          compact
                        />
                      </div>
                      {currentType === 'tertusuk_jarum' && (
                        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 space-y-2">
                          <DigitalSignatureField
                            label="Unit PPI"
                            signerName={invPpiSignerName || 'Unit PPI'}
                            value={invPpiSignature}
                            onChange={setInvPpiSignature}
                            compact
                          />
                          <input
                            type="text"
                            value={invPpiSignerName}
                            onChange={(e) => setInvPpiSignerName(e.target.value)}
                            placeholder="Nama pejabat / petugas PPI..."
                            className="w-full h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                          />
                        </div>
                      )}
                      {(currentType === 'tertusuk_jarum' ||
                        currentType === 'tumpahan_b3') && (
                        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 space-y-2">
                          <DigitalSignatureField
                            label={currentType === 'tumpahan_b3' ? 'Kepala Unit QRM' : 'Unit QRM'}
                            signerName={invQrmSignerName || (currentType === 'tumpahan_b3' ? 'Kepala Unit QRM' : 'Unit QRM')}
                            value={invQrmSignature}
                            onChange={setInvQrmSignature}
                            compact
                          />
                          <input
                            type="text"
                            value={invQrmSignerName}
                            onChange={(e) => setInvQrmSignerName(e.target.value)}
                            placeholder={currentType === 'tumpahan_b3' ? 'Nama Kepala Unit QRM...' : 'Nama pejabat / petugas QRM...'}
                            className="w-full h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={
                      actionBusy ||
                      !invPlan.trim() ||
                      !invDo.trim() ||
                      !invCheck.trim() ||
                      !invAction.trim()
                    }
                    onClick={() =>
                      runAction(async () => {
                        await onCreateInvestigationReport(currentIncident.id, {
                          plan: invPlan.trim(),
                          doAction: invDo.trim(),
                          checkEvaluation: invCheck.trim(),
                          actionFollowUp: invAction.trim(),
                          rootCause: invPlan.trim(),
                          correctiveAction: invDo.trim(),
                          conclusion: invAction.trim(),
                          evidenceAttachments: invEvidence,
                          k3SignatureDataUrl: invK3Signature || undefined,
                          // PPI/QRM hanya tertusuk jarum; QRM juga
                          // tumpahan B3 sebagai Kepala Unit QRM.
                          ppiSignatureDataUrl:
                            currentType === 'tertusuk_jarum'
                              ? invPpiSignature || undefined
                              : undefined,
                          ppiSignedBy:
                            currentType === 'tertusuk_jarum'
                              ? invPpiSignerName.trim() || undefined
                              : undefined,
                          qrmSignatureDataUrl:
                            currentType === 'tertusuk_jarum' ||
                            currentType === 'tumpahan_b3'
                              ? invQrmSignature || undefined
                              : undefined,
                          qrmSignedBy:
                            currentType === 'tertusuk_jarum' ||
                            currentType === 'tumpahan_b3'
                              ? invQrmSignerName.trim() || undefined
                              : undefined,
                        });
                        setShowEditInvestigation(false);
                      }, 'Laporan Investigasi (PDCA) berhasil diterbitkan (Status Hijau) & dikirim ke Human Capital (HC) untuk verifikasi.')
                    }
                    className="min-h-[40px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <FileCheck2 className="w-4 h-4" />
                    <span>Terbitkan Laporan Investigasi PDCA &amp; Kirim ke HC</span>
                  </button>
                </div>
              )}

            {/* Published Investigation Report Summary Card */}
            {currentIncident.investigationReport?.createdAt && (() => {
              const pdca = resolveInvestigationPdca(currentIncident.investigationReport);
              const invEvList = currentIncident.investigationReport.evidenceAttachments ?? [];
              const invLabList =
                currentType === 'tertusuk_jarum'
                  ? collectBloodCheckLabAttachments(currentIncident.bloodCheck)
                  : [];
              return (
                <div className="p-4 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-display font-bold text-emerald-900 dark:text-emerald-200">
                        Laporan Investigasi (PDCA) — {currentIncident.investigationReport.reportNumber}
                      </p>
                      <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                        Disusun oleh {currentIncident.investigationReport.createdBy} ·{' '}
                        {new Date(currentIncident.investigationReport.createdAt).toLocaleString('id-ID', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin && currentStage !== 'selesai_verifikasi_hc' && (
                        <button
                          type="button"
                          onClick={() => setShowEditInvestigation((prev) => !prev)}
                          className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          {showEditInvestigation ? 'Tutup Edit' : 'Perbarui'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPreviewInvestigationIncident(currentIncident)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Pratinjau &amp; Export PDF/Word/Excel
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-800 dark:text-slate-200">
                    <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-sky-200/80 dark:border-sky-900/60">
                      <p className="font-bold text-[#0054A6] dark:text-sky-300 text-[11px]">1. PLAN</p>
                      <p className="mt-0.5 whitespace-pre-wrap">{pdca.plan || '-'}</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-emerald-200/80 dark:border-emerald-900/60">
                      <p className="font-bold text-[#007A3D] dark:text-emerald-300 text-[11px]">2. DO</p>
                      <p className="mt-0.5 whitespace-pre-wrap">{pdca.doAction || '-'}</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-amber-200/80 dark:border-amber-900/60">
                      <p className="font-bold text-amber-800 dark:text-amber-300 text-[11px]">3. CHECK</p>
                      <p className="mt-0.5 whitespace-pre-wrap">{pdca.checkEvaluation || '-'}</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-indigo-200/80 dark:border-indigo-900/60">
                      <p className="font-bold text-indigo-800 dark:text-indigo-300 text-[11px]">4. ACTION</p>
                      <p className="mt-0.5 whitespace-pre-wrap">{pdca.actionFollowUp || '-'}</p>
                    </div>
                  </div>

                  {(invEvList.length > 0 || invLabList.length > 0) && (
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-700 dark:text-slate-300 pt-1">
                      {invEvList.length > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0054A6] dark:text-sky-300">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>{invEvList.length} bukti foto/dokumentasi terlampir</span>
                        </span>
                      )}
                      {invLabList.length > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>{invLabList.length} hasil lab cek darah terlampir</span>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Step 4: Human Capital Verification Box */}
                  <div className="pt-3 border-t border-emerald-200 dark:border-emerald-800/70 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Tahap 4 · Verifikasi Human Capital (HC)
                      </span>
                      <span
                        className={`font-semibold ${
                          currentIncident.investigationReport.hcVerificationStatus === 'Terverifikasi'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : currentIncident.investigationReport.hcVerificationStatus === 'Perlu Revisi'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {currentIncident.investigationReport.hcVerificationStatus}
                      </span>
                    </div>

                    {currentIncident.investigationReport.hcVerifiedBy && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Oleh {currentIncident.investigationReport.hcVerifiedBy} ·{' '}
                        {currentIncident.investigationReport.hcVerifiedAt
                          ? new Date(currentIncident.investigationReport.hcVerifiedAt).toLocaleString(
                              'id-ID',
                              { dateStyle: 'short', timeStyle: 'short' }
                            )
                          : ''}
                        {currentIncident.investigationReport.hcNote
                          ? ` — ${currentIncident.investigationReport.hcNote}`
                          : ''}
                      </p>
                    )}

                    {isHcVerifier &&
                      currentIncident.investigationReport.hcVerificationStatus !== 'Terverifikasi' && (
                        <div className="space-y-2.5 pt-1">
                          <textarea
                            rows={2}
                            value={hcNote}
                            onChange={(e) => setHcNote(e.target.value)}
                            placeholder="Catatan verifikasi Human Capital (HC)..."
                            className={textareaClass}
                          />
                          <div className="max-w-xs">
                            <DigitalSignatureField
                              label="Tanda Tangan Digital Human Capital (HC)"
                              signerName={user.name}
                              value={hcSignature}
                              onChange={setHcSignature}
                              compact
                            />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() =>
                                runAction(
                                  () =>
                                    onHcVerifyInvestigation(
                                      currentIncident.id,
                                      'Terverifikasi',
                                      hcNote,
                                      hcSignature || undefined
                                    ),
                                  'Laporan investigasi telah diverifikasi oleh Human Capital (HC). Kasus Selesai.'
                                )
                              }
                              className="min-h-[38px] px-4 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                            >
                              Verifikasi Human Capital (Selesai)
                            </button>
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() =>
                                runAction(
                                  () =>
                                    onHcVerifyInvestigation(
                                      currentIncident.id,
                                      'Perlu Revisi',
                                      hcNote,
                                      hcSignature || undefined
                                    ),
                                  'Laporan dikembalikan ke Unit HSE untuk revisi investigasi.'
                                )
                              }
                              className="min-h-[38px] px-3.5 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer disabled:opacity-60"
                            >
                              Minta Revisi HSE
                            </button>
                          </div>
                        </div>
                      )}
                  </div>
                </div>
              );
            })()}

            {/* ==================== INITIAL INCIDENT REPORT DETAILS ==================== */}
            {currentIncident.attachment && (
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#00A651]" />
                    Lampiran Bukti Laporan
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {Math.max(1, Math.round(currentIncident.attachment.sizeBytes / 1024))} KB
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 truncate">
                  {currentIncident.attachment.fileName}
                </p>
                {currentIncident.attachment.mimeType.startsWith('image/') &&
                  currentIncident.attachment.dataUrl && (
                    <img
                      src={currentIncident.attachment.dataUrl}
                      alt={currentIncident.reportTitle || currentIncident.title}
                      className="w-full max-h-48 object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  )}
              </div>
            )}

            {/* Render B3 Form Data OR Work Accident Form Data OR Legacy Summary */}
            {currentIncident.b3FormData ? (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 space-y-3 text-xs">
                <p className="font-display font-bold text-slate-900 dark:text-white">
                  Data Formulir Tumpahan / Paparan B3 ({currentIncident.b3FormData.docCode})
                </p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11.5px]">
                  <div>
                    <span className="text-slate-500">Pelapor:</span>{' '}
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {currentIncident.b3FormData.namaPelapor}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Departemen/Unit:</span>{' '}
                    <span className="text-slate-800 dark:text-slate-200">
                      {currentIncident.b3FormData.departemenUnit || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Tanggal &amp; Jam:</span>{' '}
                    <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {formatIndonesianDateShort(currentIncident.b3FormData.tanggal)}{' '}
                      {currentIncident.b3FormData.jam}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Nama B3/Limbah:</span>{' '}
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {currentIncident.b3FormData.namaB3Limbah}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Jenis B3:</span>{' '}
                    <span className="text-slate-800 dark:text-slate-200">
                      {currentIncident.b3FormData.jenisB3.join(', ') || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Jenis Kejadian:</span>{' '}
                    <span className="text-slate-800 dark:text-slate-200">
                      {currentIncident.b3FormData.jenisKejadian.join(', ') || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Mengenai seseorang:</span>{' '}
                    <span className="text-slate-800 dark:text-slate-200">
                      {currentIncident.b3FormData.mengenaiSeseorang || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Pernah terjadi sebelumnya:</span>{' '}
                    <span className="text-slate-800 dark:text-slate-200">
                      {currentIncident.b3FormData.pernahTerjadiSebelumnya || '-'}
                    </span>
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-100">Kronologis</p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5 whitespace-pre-wrap">
                      {currentIncident.b3FormData.kronologis}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-100">
                      Penanganan Kejadian
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5 whitespace-pre-wrap">
                      {currentIncident.b3FormData.penangananKejadian || '-'}
                    </p>
                  </div>
                </div>
              </div>
            ) : currentIncident.formData ? (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 space-y-2">
                  <p className="font-display font-bold text-slate-900 dark:text-white">
                    I. Data Umum ({currentIncident.formData.docCode})
                  </p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11.5px]">
                    <div>
                      <span className="text-slate-500">Nama:</span>{' '}
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {currentIncident.formData.nama || '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Jenis Kelamin / Umur:</span>{' '}
                      <span className="text-slate-800 dark:text-slate-200">
                        {[currentIncident.formData.jenisKelamin, currentIncident.formData.umur]
                          .filter(Boolean)
                          .join(' · ') || '-'}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-500">Status Korban:</span>{' '}
                      <span className="text-slate-800 dark:text-slate-200">
                        {formatVictimStatusLabel(currentIncident.formData)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Unit Kerja:</span>{' '}
                      <span className="text-slate-800 dark:text-slate-200">
                        {currentIncident.formData.unitKerjaBagian || '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Pembiayaan:</span>{' '}
                      <span className="text-slate-800 dark:text-slate-200">
                        {currentIncident.formData.pembiayaan || '-'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 space-y-2">
                  <p className="font-display font-bold text-slate-900 dark:text-white">
                    Rincian, Kronologi &amp; Tindakan Awal
                  </p>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {currentIncident.formData.kronologis}
                  </p>
                  <p className="text-[11.5px] text-slate-600 dark:text-slate-400">
                    Akibat Petugas: <strong>{currentIncident.formData.akibatPetugas || '-'}</strong> ·
                    Pertolongan Pertama: {currentIncident.formData.pertolonganPertama || '-'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">Kronologi Kejadian</p>
                  <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {currentIncident.description}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Tindakan Segera di Lapangan
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {currentIncident.immediateAction}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <IncidentFormPreviewModal
        incident={previewFormIncident}
        preparedBy={user.name}
        user={user}
        customLogoUrl={customLogoUrl}
        onSaveSignature={
          onUpdateIncidentSignature
            ? (incidentId, target, sig) => onUpdateIncidentSignature(incidentId, target, sig)
            : undefined
        }
        onClose={() => setPreviewFormIncident(null)}
      />

      <InvestigationReportPreviewModal
        incident={previewInvestigationIncident}
        preparedBy={user.name}
        user={user}
        customLogoUrl={customLogoUrl}
        onSaveSignature={
          onUpdateIncidentSignature
            ? (incidentId, target, sig) => onUpdateIncidentSignature(incidentId, target, sig)
            : undefined
        }
        onClose={() => setPreviewInvestigationIncident(null)}
      />

      {deleteIncidentError && (
        <p className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
          {deleteIncidentError}
        </p>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? deleteTarget.title : ''}
        itemDetail={deleteTarget ? deleteTarget.code : undefined}
        deleting={deletingIncident}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteIncident}
      />
    </div>
  );
}
