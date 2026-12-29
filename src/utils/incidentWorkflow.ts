import type {
  B3EventKind,
  B3MaterialForm,
  B3SpillFormData,
  IncidentInvestigationReport,
  IncidentReport,
  IncidentReportType,
  IncidentWorkflowStage,
  InvestigationUnitName,
  NeedlestickBloodCheckData,
  NeedlestickBloodCheckResultStatus,
  NeedlestickBloodCheckRound,
  ReportAttachment,
  SessionUser,
} from '../types/hse';
import { formatIndonesianDateShort } from './workAccidentForm';

export const B3_SPILL_DOC_CODE = 'MH/2470/05/2021-00';

export const B3_MATERIAL_OPTIONS: B3MaterialForm[] = ['Padat', 'Cair'];

export const B3_EVENT_KIND_OPTIONS: B3EventKind[] = [
  'Tumpahan',
  'Semburan',
  'Paparan',
  'Ceceran',
  'Cipratan',
  'Lain-Lain',
];

export interface IncidentTypeMeta {
  id: IncidentReportType;
  label: string;
  shortLabel: string;
  description: string;
  docCode: string;
  investigators: InvestigationUnitName[];
  investigatorsLabel: string;
  hasBloodCheckFollowUp: boolean;
}

export const INCIDENT_TYPE_CATALOG: Record<IncidentReportType, IncidentTypeMeta> = {
  umum: {
    id: 'umum',
    label: 'Laporan Insiden Umum',
    shortLabel: 'Insiden Umum',
    description:
      'Pelaporan kecelakaan kerja / insiden umum. Diverifikasi & diinvestigasi oleh Unit HSE, dilanjutkan verifikasi akhir Human Capital (HC).',
    docCode: 'MHKN/K3/026/2024/01',
    investigators: ['K3'],
    investigatorsLabel: 'Unit HSE',
    hasBloodCheckFollowUp: false,
  },
  tertusuk_jarum: {
    id: 'tertusuk_jarum',
    label: 'Laporan Insiden Tertusuk Jarum',
    shortLabel: 'Tertusuk Jarum',
    description:
      'Insiden tertusuk jarum / benda tajam. Diinvestigasi bersama oleh Unit HSE, PPI, dan QRM dengan pemantauan cek darah 3 bulan sekali (maks. 3 kali: Bulan ke-3, ke-6, ke-9). Jika hasil lab negatif, pengecekan lanjutan dihentikan & diverifikasi/dievaluasi Unit HSE.',
    docCode: 'MHKN/K3/026/2024/01',
    investigators: ['K3', 'PPI', 'QRM'],
    investigatorsLabel: 'HSE · PPI · QRM',
    hasBloodCheckFollowUp: true,
  },
  tumpahan_b3: {
    id: 'tumpahan_b3',
    label: 'Laporan Insiden Tumpahan / Paparan B3',
    shortLabel: 'Tumpahan / Paparan B3',
    description:
      'Penanganan kejadian tumpahan, semburan, paparan, ceceran, atau cipratan B3 & Limbah B3. Diinvestigasi Unit HSE, lalu verifikasi akhir Human Capital (HC).',
    docCode: B3_SPILL_DOC_CODE,
    investigators: ['K3'],
    investigatorsLabel: 'Unit HSE',
    hasBloodCheckFollowUp: false,
  },
};

export const INCIDENT_TYPES_ORDER: IncidentReportType[] = [
  'umum',
  'tertusuk_jarum',
  'tumpahan_b3',
];

export function resolveIncidentType(incident: IncidentReport): IncidentReportType {
  if (
    incident.incidentType === 'umum' ||
    incident.incidentType === 'tertusuk_jarum' ||
    incident.incidentType === 'tumpahan_b3'
  ) {
    return incident.incidentType;
  }
  if (incident.b3FormData) return 'tumpahan_b3';
  if (incident.bloodCheck) return 'tertusuk_jarum';
  const hay = `${incident.title} ${incident.reportTitle || ''} ${incident.description}`.toLowerCase();
  if (hay.includes('jarum') || hay.includes('needlestick') || hay.includes('benda tajam')) {
    return 'tertusuk_jarum';
  }
  if (hay.includes('tumpahan') || hay.includes('b3') || hay.includes('paparan kimia')) {
    return 'tumpahan_b3';
  }
  return 'umum';
}

export function resolveWorkflowStage(incident: IncidentReport): IncidentWorkflowStage {
  if (
    incident.workflowStage === 'belum_investigasi' ||
    incident.workflowStage === 'sedang_investigasi' ||
    incident.workflowStage === 'laporan_investigasi_dibuat' ||
    incident.workflowStage === 'selesai_verifikasi_hc'
  ) {
    return incident.workflowStage;
  }
  if (incident.investigationReport) {
    return incident.investigationReport.hcVerificationStatus === 'Terverifikasi'
      ? 'selesai_verifikasi_hc'
      : 'laporan_investigasi_dibuat';
  }
  if (incident.overallStatus === 'Terverifikasi Lengkap') {
    return 'selesai_verifikasi_hc';
  }
  if (incident.overallStatus === 'Dalam Investigasi') {
    return 'sedang_investigasi';
  }
  return 'belum_investigasi';
}

export type TrafficLightTone = 'red' | 'yellow' | 'green';

export interface WorkflowTrafficLightMeta {
  tone: TrafficLightTone;
  stepNumber: 1 | 2 | 3 | 4;
  label: string;
  shortLabel: string;
  description: string;
  surfaceClass: string;
  textClass: string;
  dotClass: string;
  borderClass: string;
}

export function getWorkflowTrafficLight(
  stage: IncidentWorkflowStage,
  incidentType: IncidentReportType = 'umum'
): WorkflowTrafficLightMeta {
  const investigators = INCIDENT_TYPE_CATALOG[incidentType].investigatorsLabel;

  switch (stage) {
    case 'belum_investigasi':
      return {
        tone: 'red',
        stepNumber: 1,
        label: 'Belum Diinvestigasi / Verifikasi HSE',
        shortLabel: 'Merah · Menunggu HSE',
        description: 'Laporan awal baru masuk. Menunggu verifikasi Unit HSE untuk memulai investigasi.',
        surfaceClass: 'bg-red-50 dark:bg-red-950/45',
        textClass: 'text-red-700 dark:text-red-300',
        dotClass: 'bg-red-600 dark:bg-red-500',
        borderClass: 'border-red-300 dark:border-red-800/80',
      };
    case 'sedang_investigasi':
      return {
        tone: 'yellow',
        stepNumber: 2,
        label: `Sedang Investigasi (${investigators})`,
        shortLabel: 'Kuning · Investigasi',
        description: `Terverifikasi HSE. Sedang dalam proses investigasi oleh ${investigators}.`,
        surfaceClass: 'bg-amber-50 dark:bg-amber-950/45',
        textClass: 'text-amber-800 dark:text-amber-300',
        dotClass: 'bg-amber-500 dark:bg-amber-400',
        borderClass: 'border-amber-300 dark:border-amber-800/80',
      };
    case 'laporan_investigasi_dibuat':
      return {
        tone: 'green',
        stepNumber: 3,
        label: 'Laporan Investigasi Selesai · Menunggu Verifikasi HC',
        shortLabel: 'Hijau · Laporan Siap (Verif HC)',
        description:
          'Laporan investigasi resmi telah disusun Unit HSE. Menunggu verifikasi akhir dari Human Capital (HC).',
        surfaceClass: 'bg-emerald-50 dark:bg-emerald-950/45',
        textClass: 'text-emerald-800 dark:text-emerald-300',
        dotClass: 'bg-emerald-600 dark:bg-emerald-400',
        borderClass: 'border-emerald-300 dark:border-emerald-800/80',
      };
    case 'selesai_verifikasi_hc':
      return {
        tone: 'green',
        stepNumber: 4,
        label: 'Selesai · Terverifikasi Human Capital (HC)',
        shortLabel: 'Hijau · Selesai (HC)',
        description:
          'Laporan investigasi telah diverifikasi oleh Human Capital (HC). Kasus dinyatakan selesai.',
        surfaceClass: 'bg-emerald-50 dark:bg-emerald-950/45',
        textClass: 'text-emerald-800 dark:text-emerald-300',
        dotClass: 'bg-emerald-600 dark:bg-emerald-400',
        borderClass: 'border-emerald-300 dark:border-emerald-800/80',
      };
  }
}

export function isDigitalSignatureImage(value?: string | null): boolean {
  return typeof value === 'string' && value.startsWith('data:image/png;base64,');
}

export function computeAddMonthsDate(baseIsoDate: string | undefined, monthsToAdd: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  let year: number;
  let monthIdx: number;
  let day: number;

  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec((baseIsoDate || '').trim());
  if (match) {
    year = Number(match[1]);
    monthIdx = Number(match[2]) - 1;
    day = Number(match[3]);
  } else {
    const d = baseIsoDate ? new Date(baseIsoDate) : new Date();
    const safe = Number.isNaN(d.getTime()) ? new Date() : d;
    year = safe.getFullYear();
    monthIdx = safe.getMonth();
    day = safe.getDate();
  }

  // Add exact calendar months clamping day to month length
  const targetMonthTotal = year * 12 + monthIdx + monthsToAdd;
  const targetYear = Math.floor(targetMonthTotal / 12);
  const targetMonthIdx = targetMonthTotal % 12;
  const maxDaysInTarget = new Date(Date.UTC(targetYear, targetMonthIdx + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDaysInTarget);

  return `${targetYear}-${pad(targetMonthIdx + 1)}-${pad(clampedDay)}`;
}

export function computeThreeMonthFollowUpDate(baseIsoDate?: string): string {
  return computeAddMonthsDate(baseIsoDate, 3);
}

export function createDefaultBloodCheckRounds(baseDateIso: string): NeedlestickBloodCheckRound[] {
  const specs: Array<{ round: 1 | 2 | 3; monthsAfter: 3 | 6 | 9; label: string }> = [
    { round: 1, monthsAfter: 3, label: 'Cek Darah Ke-1 (Bulan ke-3)' },
    { round: 2, monthsAfter: 6, label: 'Cek Darah Ke-2 (Bulan ke-6)' },
    { round: 3, monthsAfter: 9, label: 'Cek Darah Ke-3 (Bulan ke-9)' },
  ];
  return specs.map((spec) => ({
    round: spec.round,
    label: spec.label,
    monthsAfter: spec.monthsAfter,
    dueDate: computeAddMonthsDate(baseDateIso, spec.monthsAfter),
    done: false,
    checkDate: '',
    resultStatus: 'Belum',
    resultNote: '',
  }));
}

export function createDefaultBloodCheckData(baseDateIso?: string): NeedlestickBloodCheckData {
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const baseDate =
    baseDateIso && /^\d{4}-\d{2}-\d{2}/.test(baseDateIso) ? baseDateIso.slice(0, 10) : todayIso;
  const rounds = createDefaultBloodCheckRounds(baseDate);

  return {
    initialCheckDone: false,
    initialCheckDate: baseDate,
    initialCheckResult: '',
    followUpDueDate: rounds[0].dueDate,
    followUpCheckDone: false,
    followUpCheckDate: '',
    followUpCheckResult: '',
    rounds,
    stoppedEarly: false,
    k3NegativeVerified: false,
    k3EvaluationNote: '',
  };
}

function inferStatusFromNote(
  rawStatus: NeedlestickBloodCheckResultStatus | undefined,
  done: boolean,
  note: string
): NeedlestickBloodCheckResultStatus {
  if (
    rawStatus === 'Negatif' ||
    rawStatus === 'Positif' ||
    rawStatus === 'Reaktif' ||
    rawStatus === 'Tidak Diperlukan'
  ) {
    return rawStatus;
  }
  const lower = note.toLowerCase();
  if (done) {
    if (lower.includes('non-reaktif') || lower.includes('non reaktif') || lower.includes('negatif')) {
      return 'Negatif';
    }
    if (lower.includes('reaktif')) return 'Reaktif';
    if (lower.includes('positif')) return 'Positif';
  }
  return 'Belum';
}

/**
 * Resolves the 3 periodic blood check rounds (3, 6, 9 months after accident date)
 * and enforces the clinical early-stop rule: once any completed check is Negatif,
 * subsequent 3-month checks are marked 'Tidak Diperlukan'.
 */
export function normalizeBloodCheckRounds(
  bloodCheck: NeedlestickBloodCheckData
): NeedlestickBloodCheckRound[] {
  const baseDate = bloodCheck.initialCheckDate || new Date().toISOString().slice(0, 10);
  const defaults = createDefaultBloodCheckRounds(baseDate);
  const incoming = Array.isArray(bloodCheck.rounds) ? bloodCheck.rounds : [];

  const merged: NeedlestickBloodCheckRound[] = defaults.map((def) => {
    const found = incoming.find((r) => r.round === def.round);
    if (found) {
      const note = found.resultNote || '';
      const status = inferStatusFromNote(found.resultStatus, Boolean(found.done), note);
      // Status hasil lab (Negatif/Positif/Reaktif) berarti cek
      // darah ronde ini sudah dilakukan, walau kotak "selesai"
      // belum tercentang — indikator Monitoring Cek Darah harus
      // naik sesudah status disimpan (temuan uji 2026-12-29).
      const done =
        Boolean(found.done) ||
        status === 'Negatif' ||
        status === 'Positif' ||
        status === 'Reaktif';
      return {
        ...def,
        dueDate: found.dueDate || def.dueDate,
        done,
        checkDate: found.checkDate || '',
        resultStatus: status,
        resultNote: note,
        labAttachment: found.labAttachment,
      };
    }
    // Migrate legacy single follow-up check into Round 1
    if (def.round === 1 && (bloodCheck.followUpCheckDone || bloodCheck.followUpCheckResult)) {
      const done = Boolean(bloodCheck.followUpCheckDone);
      const note = bloodCheck.followUpCheckResult || '';
      return {
        ...def,
        dueDate: bloodCheck.followUpDueDate || def.dueDate,
        done,
        checkDate: bloodCheck.followUpCheckDate || '',
        resultStatus: inferStatusFromNote(undefined, done, note),
        resultNote: note,
      };
    }
    return def;
  });

  // Enforce early-stop rule when any completed round is Negatif
  let negativeFound = false;
  return merged.map((round) => {
    if (negativeFound) {
      return {
        ...round,
        done: false,
        resultStatus: 'Tidak Diperlukan',
      };
    }
    if (round.done && round.resultStatus === 'Negatif') {
      negativeFound = true;
    }
    return round;
  });
}

export function hasNegativeBloodResult(bloodCheck?: NeedlestickBloodCheckData): {
  isNegative: boolean;
  round?: 1 | 2 | 3;
  checkDate?: string;
} {
  if (!bloodCheck) return { isNegative: false };
  const rounds = normalizeBloodCheckRounds(bloodCheck);
  const neg = rounds.find((r) => r.done && r.resultStatus === 'Negatif');
  if (neg) {
    return { isNegative: true, round: neg.round, checkDate: neg.checkDate || neg.dueDate };
  }
  return { isNegative: false };
}

export interface BloodLabAttachmentEntry {
  roundLabel: string;
  checkDate: string;
  resultStatus: string;
  attachment: ReportAttachment;
}

export function collectBloodCheckLabAttachments(
  bloodCheck?: NeedlestickBloodCheckData
): BloodLabAttachmentEntry[] {
  if (!bloodCheck) return [];
  const items: BloodLabAttachmentEntry[] = [];
  if (bloodCheck.initialLabAttachment) {
    items.push({
      roundLabel: 'Cek Darah Awal (Baseline)',
      checkDate: bloodCheck.initialCheckDate || '-',
      resultStatus: bloodCheck.initialCheckResult || (bloodCheck.initialCheckDone ? 'Selesai' : 'Baseline'),
      attachment: bloodCheck.initialLabAttachment,
    });
  }
  const rounds = normalizeBloodCheckRounds(bloodCheck);
  for (const r of rounds) {
    if (r.labAttachment) {
      items.push({
        roundLabel: r.label,
        checkDate: r.checkDate || r.dueDate || '-',
        resultStatus:
          r.resultStatus !== 'Belum' ? r.resultStatus : r.done ? 'Selesai' : 'Terlampir',
        attachment: r.labAttachment,
      });
    }
  }
  return items;
}

export interface ResolvedInvestigationPdca {
  plan: string;
  doAction: string;
  checkEvaluation: string;
  actionFollowUp: string;
}

export function resolveInvestigationPdca(
  report?: Partial<IncidentInvestigationReport> | null
): ResolvedInvestigationPdca {
  if (!report) {
    return { plan: '', doAction: '', checkEvaluation: '', actionFollowUp: '' };
  }
  return {
    plan: (report.plan || report.rootCause || '').trim(),
    doAction: (report.doAction || report.correctiveAction || '').trim(),
    checkEvaluation: (report.checkEvaluation || '').trim(),
    actionFollowUp: (report.actionFollowUp || report.conclusion || '').trim(),
  };
}

export interface BloodFollowUpEvaluation {
  status: 'completed' | 'overdue' | 'due_soon' | 'scheduled';
  daysRemaining: number;
  dueDateIso: string;
  dueDateFormatted: string;
  label: string;
  shouldNotify: boolean;
  activeRound?: 1 | 2 | 3;
  stoppedEarly?: boolean;
  negativeFound?: boolean;
  k3Verified?: boolean;
}

export function evaluateBloodFollowUpStatus(
  bloodCheck: NeedlestickBloodCheckData,
  referenceDateIso?: string
): BloodFollowUpEvaluation {
  const hasExplicitRoundActivity =
    Array.isArray(bloodCheck.rounds) &&
    bloodCheck.rounds.some(
      (r) => r.done || r.resultStatus !== 'Belum' || Boolean(r.resultNote) || Boolean(r.labAttachment)
    );

  // Preserve backward compatibility when legacy caller only marks followUpCheckDone = true
  if (!hasExplicitRoundActivity && bloodCheck.followUpCheckDone) {
    const dueIso =
      bloodCheck.followUpDueDate || computeThreeMonthFollowUpDate(bloodCheck.initialCheckDate);
    return {
      status: 'completed',
      daysRemaining: 0,
      dueDateIso: dueIso,
      dueDateFormatted: formatIndonesianDateShort(dueIso),
      label: `Cek Darah Ke-1 (+3 Bln) Selesai (${formatIndonesianDateShort(bloodCheck.followUpCheckDate || dueIso)})`,
      shouldNotify: false,
      activeRound: 1,
    };
  }

  const rounds = normalizeBloodCheckRounds(bloodCheck);
  const negRound = rounds.find((r) => r.done && r.resultStatus === 'Negatif');
  if (negRound) {
    const negDate = formatIndonesianDateShort(negRound.checkDate || negRound.dueDate);
    const verified = Boolean(bloodCheck.k3NegativeVerified);
    return {
      status: 'completed',
      daysRemaining: 0,
      dueDateIso: negRound.dueDate,
      dueDateFormatted: negDate,
      label: verified
        ? `Hasil Lab Negatif di Cek Ke-${negRound.round} (${negDate}) · Diverifikasi & Dievaluasi HSE`
        : `Hasil Lab Negatif di Cek Ke-${negRound.round} (${negDate}) · Cek lanjutan tidak diperlukan (Menunggu verifikasi HSE)`,
      shouldNotify: false,
      activeRound: negRound.round,
      stoppedEarly: negRound.round < 3,
      negativeFound: true,
      k3Verified: verified,
    };
  }

  const nextRound = rounds.find((r) => !r.done && r.resultStatus !== 'Tidak Diperlukan');
  if (!nextRound) {
    const lastRound = rounds[rounds.length - 1];
    const lastDate = formatIndonesianDateShort(lastRound.checkDate || lastRound.dueDate);
    return {
      status: 'completed',
      daysRemaining: 0,
      dueDateIso: lastRound.dueDate,
      dueDateFormatted: lastDate,
      label: `Seluruh 3× Cek Darah (Bulan ke-3, 6, 9) Selesai (${lastDate})`,
      shouldNotify: false,
      activeRound: 3,
      stoppedEarly: false,
      negativeFound: false,
      k3Verified: Boolean(bloodCheck.k3NegativeVerified),
    };
  }

  const dueIso =
    nextRound.round === 1 && bloodCheck.followUpDueDate
      ? bloodCheck.followUpDueDate
      : nextRound.dueDate;
  const formatted = formatIndonesianDateShort(dueIso);

  const refDate = referenceDateIso
    ? new Date(`${referenceDateIso.slice(0, 10)}T00:00:00Z`)
    : new Date();
  const refUtc = Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), refDate.getUTCDate());
  const dueMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dueIso);
  const dueUtc = dueMatch
    ? Date.UTC(Number(dueMatch[1]), Number(dueMatch[2]) - 1, Number(dueMatch[3]))
    : refUtc;
  const daysRemaining = Math.round((dueUtc - refUtc) / (24 * 60 * 60 * 1000));

  if (daysRemaining <= 0) {
    return {
      status: 'overdue',
      daysRemaining,
      dueDateIso: dueIso,
      dueDateFormatted: formatted,
      label:
        daysRemaining === 0
          ? `Jatuh Tempo Hari Ini (${formatted}) — ${nextRound.label}`
          : `Lewat ${Math.abs(daysRemaining)} hari (${formatted}) — Wajib ${nextRound.label}`,
      shouldNotify: true,
      activeRound: nextRound.round,
    };
  }

  if (daysRemaining <= 7) {
    return {
      status: 'due_soon',
      daysRemaining,
      dueDateIso: dueIso,
      dueDateFormatted: formatted,
      label: `H-${daysRemaining} menuju ${nextRound.label} (${formatted})`,
      shouldNotify: true,
      activeRound: nextRound.round,
    };
  }

  return {
    status: 'scheduled',
    daysRemaining,
    dueDateIso: dueIso,
    dueDateFormatted: formatted,
    label: `Jadwal ${nextRound.label}: ${formatted} (${daysRemaining} hari lagi)`,
    shouldNotify: false,
    activeRound: nextRound.round,
  };
}

export function createEmptyB3SpillForm(user?: SessionUser): B3SpillFormData {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const currentTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

  return {
    docCode: B3_SPILL_DOC_CODE,
    nomorInsidenUmum: '',
    // Tamu: kosongkan bawaan nama/unit agar tidak menjebak
    // (tampak terisi "Tamu" tetapi ditolak saat kirim).
    namaPelapor: user?.accessRole === 'tamu' ? '' : user?.name || '',
    departemenUnit: user?.accessRole === 'tamu' ? '' : user?.department || '',
    tanggal: todayIso,
    jam: currentTime,
    lokasi: '',
    namaB3Limbah: '',
    jenisB3: ['Cair'],
    jenisKejadian: ['Tumpahan'],
    jenisKejadianLainnya: '',
    mengenaiSeseorang: 'Tidak',
    pernahTerjadiSebelumnya: 'Tidak',
    kronologis: '',
    penangananKejadian: '',
    pembuatTanggal: todayIso,
    pembuatNama: user?.accessRole === 'tamu' ? '' : user?.name || '',
    pembuatTtd: user?.accessRole === 'tamu' ? '' : user?.name || '',
    atasanTanggal: '',
    atasanNama: '',
    atasanTtd: '',
    penerimaTanggal: '',
    penerimaNama: '',
    penerimaTtd: '',
  };
}

export function buildB3SummaryTitle(form: B3SpillFormData): string {
  const jenis = form.jenisKejadian.length > 0 ? form.jenisKejadian.join('/') : 'Tumpahan B3';
  const bahan = form.namaB3Limbah.trim();
  const lokasi = form.lokasi.trim();
  if (bahan && lokasi) return `${jenis} ${bahan} — ${lokasi}`;
  if (bahan) return `${jenis} ${bahan}`;
  if (lokasi) return `Kejadian B3 (${jenis}) — ${lokasi}`;
  return `Laporan Kejadian Tumpahan / Paparan B3`;
}

export function resolveB3SpillFormData(incident: IncidentReport): B3SpillFormData {
  if (incident.b3FormData) {
    const b3 = incident.b3FormData;
    return {
      ...b3,
      docCode: b3.docCode || B3_SPILL_DOC_CODE,
      // Mengetahui B3 kini Kepala Unit HSE & Kepala Unit QRM.
      // Tanda tangan QRM lama tetap sah sebagai Kepala Unit QRM;
      // tanda tangan PPI lama TIDAK dipindahkan menjadi HSE.
      kepalaUnitQrmNama: b3.kepalaUnitQrmNama || b3.qrmNama,
      kepalaUnitQrmTtd: b3.kepalaUnitQrmTtd || b3.qrmTtd,
    };
  }
  const occurred = new Date(incident.occurredAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  const toIso = (d: Date) =>
    Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toTime = (d: Date) =>
    Number.isNaN(d.getTime()) ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  return {
    docCode: B3_SPILL_DOC_CODE,
    nomorInsidenUmum: incident.code,
    namaPelapor: incident.reporterName,
    departemenUnit: incident.unitPelapor,
    tanggal: toIso(occurred),
    jam: toTime(occurred),
    lokasi: incident.location,
    namaB3Limbah: incident.title,
    jenisB3: ['Cair'],
    jenisKejadian: ['Tumpahan'],
    mengenaiSeseorang: 'Tidak',
    pernahTerjadiSebelumnya: 'Tidak',
    kronologis: incident.description,
    penangananKejadian: incident.immediateAction,
    pembuatTanggal: toIso(occurred),
    pembuatNama: incident.reporterName,
    pembuatTtd: incident.reporterName,
    atasanTanggal: '',
    atasanNama: '',
    atasanTtd: '',
    penerimaTanggal: '',
    penerimaNama: '',
    penerimaTtd: '',
  };
}
