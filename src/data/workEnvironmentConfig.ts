import type {
  HseRecord,
  WorkEnvErgonomicsMethod,
  WorkEnvErgonomicsRisk,
  WorkEnvFactor,
  WorkEnvNabStatus,
} from '../types/hse';

export const WORK_ENV_PLAN_SUBCATEGORY = 'Rencana Jadwal Pelaksanaan';
export const WORK_ENV_REALIZATION_SUBCATEGORY = 'Realisasi Jadwal Pelaksanaan';
export const WORK_ENV_BASELINE_SUBCATEGORY = 'Rencana vs Realisasi Pengukuran';
export const WORK_ENV_ERGONOMICS_SUBCATEGORY = 'Pengukuran & Evaluasi Ergonomi';

export const WORK_ENV_ERGONOMICS_METHODS: WorkEnvErgonomicsMethod[] = [
  'REBA',
  'RULA',
  'ROSA (Komputer/VDU)',
  'NIOSH Lifting',
  'Checklist Ergonomi RS',
];

export const WORK_ENV_ERGONOMICS_RISK_LEVELS: WorkEnvErgonomicsRisk[] = [
  'Rendah',
  'Sedang',
  'Tinggi',
  'Sangat Tinggi',
];

export const WORK_ENV_MSD_AREAS: string[] = [
  'Leher & Tengkuk',
  'Bahu Kanan / Kiri',
  'Punggung Atas',
  'Punggung Bawah (Low Back)',
  'Pergelangan & Tangan',
  'Pinggul / Lutut / Kaki',
  'Kelelahan Mata (Computer Vision)',
  'Tidak Ada Keluhan Signifikan',
];

export const WORK_ENV_FACTORS: WorkEnvFactor[] = [
  'Fisik',
  'Kimia',
  'Biologi',
  'Ergonomi',
];

export const WORK_ENV_NAB_STATUSES: WorkEnvNabStatus[] = [
  'Memenuhi NAB',
  'Sebagian Melebihi NAB',
  'Melebihi NAB',
];

export const WORK_ENV_EXECUTOR_TYPES = [
  'Lab Terakreditasi KAN',
  'Internal HSE / Lingkungan',
  'Vendor Spesialis',
] as const;

export const WORK_ENV_PARAMETERS_BY_FACTOR: Record<WorkEnvFactor, string[]> = {
  Fisik: [
    'Pencahayaan (Lux)',
    'Kebisingan (dBA)',
    'Iklim Kerja / Suhu & Kelembaban (ISBB)',
    'Getaran Mekanis',
    'Kecepatan Aliran Udara / Tekanan Positif-Negatif',
    'Radiasi Non-Pengion / UV',
  ],
  Kimia: [
    'Kadar Formaldehida (Formalin)',
    'Gas Anestesi (N₂O / Sevofluran)',
    'Debu Total (TSP) & Partikulat PM₂.₅ / PM₁₀',
    'Senyawa Organik Volatil (VOC)',
    'Gas CO / CO₂ / NO₂ / SO₂ Ruang',
    'Uap Klorin / Disinfektan',
  ],
  Biologi: [
    'Angka Kuman Udara (CFU/m³)',
    'Angka Kuman Permukaan / Usap Alat & Dinding',
    'Angka Jamur / Kapang Udara',
    'Kualitas Mikrobiologi Ruang Isolasi / OK',
  ],
  Ergonomi: [
    'Penilaian Postur Kerja (REBA / RULA)',
    'Beban Angkat Manual & Patient Handling',
    'Tata Letak Stasiun Kerja Komputer (VDU)',
    'Ketinggian Meja, Kursi & Jangkauan Kerja',
    'Kelelahan Kerja & Durasi Posisi Statis',
  ],
};

export const WORK_ENV_UNITS: string[] = [
  'Instalasi Bedah Sentral (OK) Lantai 4',
  'ICU / HCU / NICU Lantai 5',
  'Instalasi Gawat Darurat (IGD) Lantai 1',
  'Laboratorium Patologi Klinik & Anatomi Lantai 2',
  'CSSD & Laundry Basement 1',
  'Farmasi Central & Racik Lantai 3',
  'Instalasi Radiologi & Cathlab Lantai 1',
  'Unit Hemodialisa Lantai 6',
  'Instalasi Gizi / Dapur Central',
  'Ruang Rawat Inap Lantai 7–10',
  'Rekam Medis, Billing & Administrasi',
  'Ruang Genset, Chiller & Utility Basement 2',
];

export const WORK_ENV_LAB_EXECUTORS: string[] = [
  'PT Unilab Perdana (Lab Terakreditasi KAN LP-195-IDN)',
  'Balai K3 Jakarta / Kemnaker RI (Lab Terakreditasi KAN)',
  'PT Sucofindo Laboratorium Lingkungan (KAN)',
  'BTKLPP Kelas I Jakarta (Kemenkes RI)',
  'Tim Internal HSE & Lingkungan MHKN',
  'Tim Ergonomi HSE & Fisioterapi MHKN',
];

export const WORK_ENV_MONTHS = [
  { num: 1, short: 'Jan', label: 'Januari' },
  { num: 2, short: 'Feb', label: 'Februari' },
  { num: 3, short: 'Mar', label: 'Maret' },
  { num: 4, short: 'Apr', label: 'April' },
  { num: 5, short: 'Mei', label: 'Mei' },
  { num: 6, short: 'Jun', label: 'Juni' },
  { num: 7, short: 'Jul', label: 'Juli' },
  { num: 8, short: 'Agu', label: 'Agustus' },
  { num: 9, short: 'Sep', label: 'September' },
  { num: 10, short: 'Okt', label: 'Oktober' },
  { num: 11, short: 'Nov', label: 'November' },
  { num: 12, short: 'Des', label: 'Desember' },
] as const;

export function getMonthLabel(monthNum: number): string {
  return WORK_ENV_MONTHS.find((m) => m.num === monthNum)?.label ?? `Bulan ${monthNum}`;
}

export function getMonthShort(monthNum: number): string {
  return WORK_ENV_MONTHS.find((m) => m.num === monthNum)?.short ?? `B${monthNum}`;
}

export function isWorkEnvRecord(record: HseRecord): boolean {
  return record.moduleId === 'ling_pengukuran_kerja';
}

export function isWorkEnvPlanRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_pengukuran_kerja') return false;
  if (record.workEnvData?.kind === 'work_env_plan') return true;
  return record.subCategory === WORK_ENV_PLAN_SUBCATEGORY;
}

export function isWorkEnvRealizationRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_pengukuran_kerja') return false;
  if (record.workEnvData?.kind === 'work_env_realization') return true;
  return record.subCategory === WORK_ENV_REALIZATION_SUBCATEGORY;
}

export function isWorkEnvErgonomicsRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_pengukuran_kerja') return false;
  if (record.workEnvData?.kind === 'work_env_ergonomics') return true;
  return record.subCategory === WORK_ENV_ERGONOMICS_SUBCATEGORY;
}

export function evaluateErgonomicsRisk(
  method: WorkEnvErgonomicsMethod,
  score: number
): { riskLevel: WorkEnvErgonomicsRisk; actionLabel: string } {
  const s = Number.isFinite(score) ? score : 0;
  switch (method) {
    case 'REBA':
      if (s <= 3) return { riskLevel: 'Rendah', actionLabel: 'Risiko rendah — pertahankan postur & peregangan berkala' };
      if (s <= 7) return { riskLevel: 'Sedang', actionLabel: 'Risiko sedang — perlu investigasi & penyesuaian ergonomi' };
      if (s <= 10) return { riskLevel: 'Tinggi', actionLabel: 'Risiko tinggi — segera lakukan rekayasa stasiun kerja' };
      return { riskLevel: 'Sangat Tinggi', actionLabel: 'Risiko sangat tinggi — hentikan/ubah metode kerja segera' };
    case 'RULA':
      if (s <= 2) return { riskLevel: 'Rendah', actionLabel: 'Postur dapat diterima bila tidak dipertahankan lama' };
      if (s <= 4) return { riskLevel: 'Sedang', actionLabel: 'Perlu investigasi lanjutan & penyesuaian workstation' };
      if (s <= 6) return { riskLevel: 'Tinggi', actionLabel: 'Perlu investigasi & perubahan segera' };
      return { riskLevel: 'Sangat Tinggi', actionLabel: 'Perlu perubahan postur & alat bantu secepatnya' };
    case 'ROSA (Komputer/VDU)':
      if (s <= 3) return { riskLevel: 'Rendah', actionLabel: 'Stasiun kerja komputer ergonomis (skor aman ≤ 3)' };
      if (s <= 5) return { riskLevel: 'Sedang', actionLabel: 'Perlu penyesuaian tinggi kursi, monitor, atau sandaran tangan' };
      if (s <= 7) return { riskLevel: 'Tinggi', actionLabel: 'Risiko MSDs tinggi — intervensi tata letak VDU segera' };
      return { riskLevel: 'Sangat Tinggi', actionLabel: 'Kritis — redesain menyeluruh workstation VDU' };
    case 'NIOSH Lifting':
      if (s <= 1) return { riskLevel: 'Rendah', actionLabel: 'Lifting Index ≤ 1,0 — aman bagi mayoritas pekerja' };
      if (s <= 2) return { riskLevel: 'Sedang', actionLabel: 'Lifting Index 1,1–2,0 — gunakan troli / alat bantu angkat' };
      if (s <= 3) return { riskLevel: 'Tinggi', actionLabel: 'Lifting Index 2,1–3,0 — wajib alat bantu mekanis & 2 petugas' };
      return { riskLevel: 'Sangat Tinggi', actionLabel: 'Lifting Index > 3,0 — larang angkat manual tanpa alat bantu' };
    case 'Checklist Ergonomi RS':
    default:
      if (s >= 80) return { riskLevel: 'Rendah', actionLabel: 'Kepatuhan ergonomi ≥ 80% — memenuhi standar K3RS' };
      if (s >= 60) return { riskLevel: 'Sedang', actionLabel: 'Kepatuhan 60–79% — jadwalkan perbaikan ergonomi unit' };
      if (s >= 40) return { riskLevel: 'Tinggi', actionLabel: 'Kepatuhan 40–59% — perlu intervensi ergonomi prioritas' };
      return { riskLevel: 'Sangat Tinggi', actionLabel: 'Kepatuhan < 40% — perlu perbaikan menyeluruh segera' };
  }
}

export interface WorkEnvErgonomicsSummary {
  totalAssessments: number;
  totalEvaluatedWorkers: number;
  lowRiskCount: number;
  interventionCount: number;
  compliancePct: number;
  byMethod: { method: WorkEnvErgonomicsMethod; count: number; avgScore: number }[];
  topMsdComplaints: { area: string; count: number }[];
}

export function computeWorkEnvErgonomicsSummary(
  records: HseRecord[]
): WorkEnvErgonomicsSummary {
  const ergRecords = records.filter(isWorkEnvErgonomicsRecord);
  const totalAssessments = ergRecords.length;
  const totalEvaluatedWorkers = ergRecords.reduce(
    (sum, r) => sum + (r.workEnvData?.evaluatedWorkers ?? r.numericValue ?? 0),
    0
  );
  const lowRiskCount = ergRecords.filter((r) => {
    const risk = r.workEnvData?.ergonomicsRiskLevel;
    return risk === 'Rendah' || (!risk && (r.status === 'Sesuai' || r.status === 'Selesai'));
  }).length;
  const interventionCount = Math.max(0, totalAssessments - lowRiskCount);
  const compliancePct =
    totalAssessments > 0 ? Math.round((lowRiskCount / totalAssessments) * 100) : 100;

  const byMethod = WORK_ENV_ERGONOMICS_METHODS.map((method) => {
    const items = ergRecords.filter((r) => r.workEnvData?.ergonomicsMethod === method);
    const avgScore =
      items.length > 0
        ? Math.round(
            (items.reduce((s, i) => s + (i.workEnvData?.ergonomicsScore ?? 0), 0) / items.length) *
              10
          ) / 10
        : 0;
    return { method, count: items.length, avgScore };
  }).filter((m) => m.count > 0);

  const msdMap = new Map<string, number>();
  for (const r of ergRecords) {
    for (const area of r.workEnvData?.msdComplaints ?? []) {
      if (!area || area === 'Tidak Ada Keluhan Signifikan') continue;
      msdMap.set(area, (msdMap.get(area) ?? 0) + 1);
    }
  }
  const topMsdComplaints = Array.from(msdMap.entries())
    .map(([area, count]) => ({ area, count }))
    .sort((a, b) => b.count - a.count || a.area.localeCompare(b.area));

  return {
    totalAssessments,
    totalEvaluatedWorkers,
    lowRiskCount,
    interventionCount,
    compliancePct,
    byMethod,
    topMsdComplaints,
  };
}

export type ScheduleTimelinessState =
  | 'Tepat Waktu'
  | 'Lebih Awal'
  | 'Mundur dari Target'
  | 'Terjadwal'
  | 'Belum Terlaksana (Lewat Target)';

export interface PlanComparisonItem {
  plan: HseRecord;
  realizations: HseRecord[];
  latestRealization: HseRecord | null;
  factor: WorkEnvFactor;
  targetYear: number;
  targetMonth: number;
  targetDate: string;
  plannedPoints: number;
  realizedPoints: number;
  achievementPct: number;
  timeliness: ScheduleTimelinessState;
  daysDelta: number | null;
  nabStatus: WorkEnvNabStatus | 'Belum Diukur';
  isCompleted: boolean;
}

function diffDays(actualIso: string, targetIso: string): number {
  const a = new Date(`${actualIso}T00:00:00Z`).getTime();
  const t = new Date(`${targetIso}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(t)) return 0;
  return Math.round((a - t) / 86_400_000);
}

export function evaluateRealizationTimeliness(
  actualDate: string,
  targetDate?: string,
  targetYear?: number,
  targetMonth?: number
): { state: ScheduleTimelinessState; daysDelta: number | null; label: string } {
  if (targetDate) {
    const delta = diffDays(actualDate, targetDate);
    if (delta < -3) {
      return {
        state: 'Lebih Awal',
        daysDelta: delta,
        label: `Lebih Awal (${Math.abs(delta)} hari)`,
      };
    }
    if (delta <= 7) {
      return { state: 'Tepat Waktu', daysDelta: delta, label: 'Tepat Waktu' };
    }
    return {
      state: 'Mundur dari Target',
      daysDelta: delta,
      label: `Mundur +${delta} hari`,
    };
  }
  if (targetYear && targetMonth) {
    const actualY = Number(actualDate.slice(0, 4));
    const actualM = Number(actualDate.slice(5, 7));
    if (actualY < targetYear || (actualY === targetYear && actualM < targetMonth)) {
      return { state: 'Lebih Awal', daysDelta: null, label: 'Lebih Awal' };
    }
    if (actualY === targetYear && actualM === targetMonth) {
      return { state: 'Tepat Waktu', daysDelta: 0, label: 'Tepat Waktu' };
    }
    return {
      state: 'Mundur dari Target',
      daysDelta: null,
      label: 'Mundur dari Target Bulan',
    };
  }
  return { state: 'Tepat Waktu', daysDelta: 0, label: 'Tepat Waktu' };
}

export function buildWorkEnvPlanComparisons(
  records: HseRecord[],
  referenceDateIso = new Date().toISOString().slice(0, 10)
): PlanComparisonItem[] {
  const plans = records
    .filter(isWorkEnvPlanRecord)
    .sort((a, b) => {
      const ya = a.workEnvData?.targetYear ?? Number(a.date.slice(0, 4));
      const yb = b.workEnvData?.targetYear ?? Number(b.date.slice(0, 4));
      if (ya !== yb) return ya - yb;
      const ma = a.workEnvData?.targetMonth ?? Number(a.date.slice(5, 7));
      const mb = b.workEnvData?.targetMonth ?? Number(b.date.slice(5, 7));
      return ma - mb || a.code.localeCompare(b.code);
    });

  const allRealizations = records.filter(isWorkEnvRealizationRecord);

  return plans.map((plan) => {
    const pd = plan.workEnvData;
    const targetYear = pd?.targetYear ?? (Number(plan.date.slice(0, 4)) || 2026);
    const targetMonth = pd?.targetMonth ?? (Number(plan.date.slice(5, 7)) || 1);
    const targetDate = pd?.targetDate || plan.dueDate || plan.date;
    const plannedPoints = pd?.plannedPoints ?? plan.numericValue ?? 0;

    const linked = allRealizations
      .filter(
        (r) =>
          r.workEnvData?.linkedPlanId === plan.id ||
          r.workEnvData?.linkedPlanCode === plan.code
      )
      .sort((a, b) =>
        (b.workEnvData?.actualDate || b.date).localeCompare(
          a.workEnvData?.actualDate || a.date
        )
      );

    const latest = linked[0] ?? null;
    const realizedPoints = linked.reduce(
      (sum, r) => sum + (r.workEnvData?.realizedPoints ?? r.numericValue ?? 0),
      0
    );
    const cappedRealized =
      linked.length === 1
        ? realizedPoints
        : Math.max(realizedPoints, latest?.workEnvData?.realizedPoints ?? 0);
    const achievementPct =
      plannedPoints > 0
        ? Math.min(100, Math.round((cappedRealized / plannedPoints) * 100))
        : latest
          ? 100
          : 0;

    let timeliness: ScheduleTimelinessState = 'Terjadwal';
    let daysDelta: number | null = null;
    if (latest) {
      const actualIso = latest.workEnvData?.actualDate || latest.date;
      const evalTime = evaluateRealizationTimeliness(
        actualIso,
        targetDate,
        targetYear,
        targetMonth
      );
      timeliness = evalTime.state;
      daysDelta = evalTime.daysDelta;
    } else if (referenceDateIso > targetDate) {
      timeliness = 'Belum Terlaksana (Lewat Target)';
      daysDelta = diffDays(referenceDateIso, targetDate);
    }

    const nabStatus: WorkEnvNabStatus | 'Belum Diukur' = latest
      ? latest.workEnvData?.nabStatus ?? 'Memenuhi NAB'
      : 'Belum Diukur';

    const isCompleted =
      Boolean(latest) &&
      (achievementPct >= 100 ||
        latest?.status === 'Selesai' ||
        latest?.status === 'Sesuai');

    return {
      plan,
      realizations: linked,
      latestRealization: latest,
      factor: pd?.factor ?? 'Fisik',
      targetYear,
      targetMonth,
      targetDate,
      plannedPoints,
      realizedPoints: cappedRealized,
      achievementPct,
      timeliness,
      daysDelta,
      nabStatus,
      isCompleted,
    };
  });
}

export interface WorkEnvFactorBreakdown {
  factor: WorkEnvFactor;
  planCount: number;
  completedPlanCount: number;
  plannedPoints: number;
  realizedPoints: number;
  achievementPct: number;
  nabCompliantCount: number;
}

export function buildWorkEnvFactorBreakdown(
  records: HseRecord[],
  referenceDateIso?: string
): WorkEnvFactorBreakdown[] {
  const comparisons = buildWorkEnvPlanComparisons(records, referenceDateIso);
  return WORK_ENV_FACTORS.map((factor) => {
    const items = comparisons.filter((c) => c.factor === factor);
    const plannedPoints = items.reduce((s, i) => s + i.plannedPoints, 0);
    const realizedPoints = items.reduce((s, i) => s + i.realizedPoints, 0);
    const completedPlanCount = items.filter((i) => i.isCompleted).length;
    const nabCompliantCount = items.filter(
      (i) => i.nabStatus === 'Memenuhi NAB'
    ).length;
    const achievementPct =
      plannedPoints > 0
        ? Math.min(100, Math.round((realizedPoints / plannedPoints) * 100))
        : 0;
    return {
      factor,
      planCount: items.length,
      completedPlanCount,
      plannedPoints,
      realizedPoints,
      achievementPct,
      nabCompliantCount,
    };
  });
}

export interface WorkEnvSummaryMetrics {
  totalPlans: number;
  completedPlans: number;
  pendingPlans: number;
  overduePlans: number;
  totalRealizations: number;
  totalPlannedPoints: number;
  totalRealizedPoints: number;
  overallAchievementPct: number;
  onTimeCount: number;
  onTimePct: number;
  nabCompliantRealizations: number;
  nabCompliancePct: number;
}

export function computeWorkEnvSummary(
  records: HseRecord[],
  referenceDateIso?: string
): WorkEnvSummaryMetrics {
  const comparisons = buildWorkEnvPlanComparisons(records, referenceDateIso);
  const realizations = records.filter(isWorkEnvRealizationRecord);

  const totalPlans = comparisons.length;
  const completedPlans = comparisons.filter((c) => c.isCompleted).length;
  const overduePlans = comparisons.filter(
    (c) => c.timeliness === 'Belum Terlaksana (Lewat Target)'
  ).length;
  const pendingPlans = Math.max(0, totalPlans - completedPlans);

  const totalPlannedPoints = comparisons.reduce((s, c) => s + c.plannedPoints, 0);
  const totalRealizedPoints = comparisons.reduce(
    (s, c) => s + c.realizedPoints,
    0
  );
  const overallAchievementPct =
    totalPlannedPoints > 0
      ? Math.min(100, Math.round((totalRealizedPoints / totalPlannedPoints) * 100))
      : 0;

  const realizedComparisons = comparisons.filter((c) => c.latestRealization);
  const onTimeCount = realizedComparisons.filter(
    (c) => c.timeliness === 'Tepat Waktu' || c.timeliness === 'Lebih Awal'
  ).length;
  const onTimePct =
    realizedComparisons.length > 0
      ? Math.round((onTimeCount / realizedComparisons.length) * 100)
      : 100;

  const nabCompliantRealizations = realizations.filter(
    (r) => (r.workEnvData?.nabStatus ?? 'Memenuhi NAB') === 'Memenuhi NAB'
  ).length;
  const nabCompliancePct =
    realizations.length > 0
      ? Math.round((nabCompliantRealizations / realizations.length) * 100)
      : 100;

  return {
    totalPlans,
    completedPlans,
    pendingPlans,
    overduePlans,
    totalRealizations: realizations.length,
    totalPlannedPoints,
    totalRealizedPoints,
    overallAchievementPct,
    onTimeCount,
    onTimePct,
    nabCompliantRealizations,
    nabCompliancePct,
  };
}

/**
 * Official Mayapada Hospital Kuningan seed records for Modul Pengukuran Lingkungan Kerja:
 * - Preserves rec-ukur-01 & rec-ukur-02 (Rencana vs Realisasi Pengukuran) for Executive Dashboard invariants
 * - Adds structured Rencana Jadwal Pelaksanaan (Fisik, Kimia, Biologi, Ergonomi across 2026)
 * - Adds linked Realisasi Jadwal Pelaksanaan records with NAB compliance & LHU references
 * - Zero 'Menunggu Verifikasi' records to keep baseline executive pendingVerifications === 9 intact
 */
export function createInitialWorkEnvironmentSubRecords(): HseRecord[] {
  return [
    // === BASELINE SEMESTER BENCHMARK RECORDS (Preserve hseAnalytics invariants) ===
    {
      id: 'rec-ukur-01',
      code: 'UKUR-2026-S1',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_BASELINE_SUBCATEGORY,
      title: 'Pengukuran Pencahayaan, Kebisingan & Kualitas Udara Semester I 2026',
      reportTitle: 'Realisasi Uji Lab KAN Lingkungan Kerja Semester I 2026',
      location: 'Instalasi Bedah Sentral (OK) Lantai 4',
      date: '2026-06-25',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 36,
      numericUnit: 'Titik',
      secondaryValue: 36,
      secondaryLabel: 'Realisasi',
      notes: '100% titik sampling selesai diuji oleh laboratorium terakreditasi KAN.',
      createdAt: '2026-06-28T10:00:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-ukur-02',
      code: 'UKUR-2026-S2',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_BASELINE_SUBCATEGORY,
      title: 'Pengukuran Pencahayaan, Kebisingan & Kualitas Udara Semester II 2026',
      reportTitle: 'Progres Uji Lab KAN Lingkungan Kerja Semester II 2026',
      location: 'ICU / HCU / NICU Lantai 5',
      date: '2026-11-24',
      status: 'Dalam Proses',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 36,
      numericUnit: 'Titik',
      secondaryValue: 29,
      secondaryLabel: 'Realisasi',
      notes: '29 dari 36 titik telah selesai sampling; 7 titik rawat inap dijadwalkan awal Desember.',
      createdAt: '2026-11-24T15:00:00.000Z',
      createdBy: 'Siti Rahayu',
    },

    // === RENCANA JADWAL PELAKSANAAN (6 Jadwal mencakup Fisik, Kimia, Biologi, Ergonomi) ===
    {
      id: 'rec-wenv-plan-01',
      code: 'RJP-2026-FIS-01',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_PLAN_SUBCATEGORY,
      title: 'Rencana Pengukuran Faktor Fisik — OK, ICU & IGD (Semester I)',
      reportTitle: 'Rencana Jadwal Pengukuran Faktor Fisik Semester I 2026',
      location: 'Instalasi Bedah Sentral (OK) Lantai 4',
      date: '2026-03-20',
      dueDate: '2026-03-25',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 18,
      numericUnit: 'Titik',
      notes: 'Pengukuran pencahayaan, kebisingan, suhu/kelembaban (ISBB), dan tekanan ruang kritis.',
      workEnvData: {
        kind: 'work_env_plan',
        factor: 'Fisik',
        parameters: [
          'Pencahayaan (Lux)',
          'Kebisingan (dBA)',
          'Iklim Kerja / Suhu & Kelembaban (ISBB)',
          'Kecepatan Aliran Udara / Tekanan Positif-Negatif',
        ],
        targetYear: 2026,
        targetMonth: 3,
        targetDate: '2026-03-25',
        plannedPoints: 18,
        executorLab: 'PT Unilab Perdana (Lab Terakreditasi KAN LP-195-IDN)',
        executorType: 'Lab Terakreditasi KAN',
      },
      createdAt: '2026-01-12T08:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-wenv-plan-02',
      code: 'RJP-2026-BIO-01',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_PLAN_SUBCATEGORY,
      title: 'Rencana Pengukuran Faktor Biologi — Angka Kuman Udara & Usap OK/ICU',
      reportTitle: 'Rencana Jadwal Pengukuran Faktor Biologi Semester I 2026',
      location: 'ICU / HCU / NICU Lantai 5',
      date: '2026-05-18',
      dueDate: '2026-05-22',
      status: 'Selesai',
      riskLevel: 'Sedang',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 14,
      numericUnit: 'Titik',
      notes: 'Sampling angka kuman udara (CFU/m³), usap permukaan, dan jamur ruang isolasi/ICU/OK.',
      workEnvData: {
        kind: 'work_env_plan',
        factor: 'Biologi',
        parameters: [
          'Angka Kuman Udara (CFU/m³)',
          'Angka Kuman Permukaan / Usap Alat & Dinding',
          'Angka Jamur / Kapang Udara',
        ],
        targetYear: 2026,
        targetMonth: 5,
        targetDate: '2026-05-22',
        plannedPoints: 14,
        executorLab: 'BTKLPP Kelas I Jakarta (Kemenkes RI)',
        executorType: 'Lab Terakreditasi KAN',
      },
      createdAt: '2026-01-12T08:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-wenv-plan-03',
      code: 'RJP-2026-KIM-01',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_PLAN_SUBCATEGORY,
      title: 'Rencana Pengukuran Faktor Kimia — Formalin Lab PA, Gas Anestesi OK & Debu',
      reportTitle: 'Rencana Jadwal Pengukuran Faktor Kimia 2026',
      location: 'Laboratorium Patologi Klinik & Anatomi Lantai 2',
      date: '2026-08-20',
      dueDate: '2026-08-25',
      status: 'Selesai',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      numericValue: 10,
      numericUnit: 'Titik',
      notes: 'Pemantauan uap formalin, gas anestesi N₂O/Sevofluran, VOC, dan partikulat PM₂.₅/PM₁₀.',
      workEnvData: {
        kind: 'work_env_plan',
        factor: 'Kimia',
        parameters: [
          'Kadar Formaldehida (Formalin)',
          'Gas Anestesi (N₂O / Sevofluran)',
          'Debu Total (TSP) & Partikulat PM₂.₅ / PM₁₀',
          'Senyawa Organik Volatil (VOC)',
        ],
        targetYear: 2026,
        targetMonth: 8,
        targetDate: '2026-08-25',
        plannedPoints: 10,
        executorLab: 'Balai K3 Jakarta / Kemnaker RI (Lab Terakreditasi KAN)',
        executorType: 'Lab Terakreditasi KAN',
      },
      createdAt: '2026-01-12T08:30:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-wenv-plan-04',
      code: 'RJP-2026-ERG-01',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_PLAN_SUBCATEGORY,
      title: 'Rencana Pengukuran Faktor Ergonomi — Stasiun Kerja Rekam Medis, CSSD & Perawat',
      reportTitle: 'Rencana Jadwal Evaluasi Ergonomi Kerja 2026',
      location: 'Rekam Medis, Billing & Administrasi',
      date: '2026-10-15',
      dueDate: '2026-10-20',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      numericValue: 12,
      numericUnit: 'Titik',
      notes: 'Penilaian postur kerja REBA/RULA, patient handling, serta ergonomi layar VDU/komputer.',
      workEnvData: {
        kind: 'work_env_plan',
        factor: 'Ergonomi',
        parameters: [
          'Penilaian Postur Kerja (REBA / RULA)',
          'Beban Angkat Manual & Patient Handling',
          'Tata Letak Stasiun Kerja Komputer (VDU)',
        ],
        targetYear: 2026,
        targetMonth: 10,
        targetDate: '2026-10-20',
        plannedPoints: 12,
        executorLab: 'Tim Ergonomi HSE & Fisioterapi MHKN',
        executorType: 'Internal HSE / Lingkungan',
      },
      createdAt: '2026-01-12T08:45:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-wenv-plan-05',
      code: 'RJP-2026-FIS-02',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_PLAN_SUBCATEGORY,
      title: 'Rencana Pengukuran Faktor Fisik Semester II — Rawat Inap, Farmasi & Utility',
      reportTitle: 'Rencana Jadwal Pengukuran Faktor Fisik Semester II 2026',
      location: 'Ruang Rawat Inap Lantai 7–10',
      date: '2026-11-20',
      dueDate: '2026-11-28',
      status: 'Dalam Proses',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 20,
      numericUnit: 'Titik',
      notes: 'Pengukuran pencahayaan, kebisingan ruang genset/chiller, dan iklim kerja ruang perawatan.',
      workEnvData: {
        kind: 'work_env_plan',
        factor: 'Fisik',
        parameters: [
          'Pencahayaan (Lux)',
          'Kebisingan (dBA)',
          'Iklim Kerja / Suhu & Kelembaban (ISBB)',
          'Getaran Mekanis',
        ],
        targetYear: 2026,
        targetMonth: 11,
        targetDate: '2026-11-28',
        plannedPoints: 20,
        executorLab: 'PT Unilab Perdana (Lab Terakreditasi KAN LP-195-IDN)',
        executorType: 'Lab Terakreditasi KAN',
      },
      createdAt: '2026-01-12T09:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-wenv-plan-06',
      code: 'RJP-2026-BIO-02',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_PLAN_SUBCATEGORY,
      title: 'Rencana Pengukuran Faktor Biologi Semester II — CSSD, Farmasi Racik & Gizi',
      reportTitle: 'Rencana Jadwal Pengukuran Faktor Biologi Semester II 2026',
      location: 'CSSD & Laundry Basement 1',
      date: '2026-12-15',
      dueDate: '2026-12-18',
      status: 'Dalam Proses',
      riskLevel: 'Sedang',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 12,
      numericUnit: 'Titik',
      notes: 'Jadwal sampling angka kuman udara & usap permukaan akhir tahun bersama PPI dan Lab KAN.',
      workEnvData: {
        kind: 'work_env_plan',
        factor: 'Biologi',
        parameters: [
          'Angka Kuman Udara (CFU/m³)',
          'Angka Kuman Permukaan / Usap Alat & Dinding',
          'Kualitas Mikrobiologi Ruang Isolasi / OK',
        ],
        targetYear: 2026,
        targetMonth: 12,
        targetDate: '2026-12-18',
        plannedPoints: 12,
        executorLab: 'BTKLPP Kelas I Jakarta (Kemenkes RI)',
        executorType: 'Lab Terakreditasi KAN',
      },
      createdAt: '2026-01-12T09:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },

    // === REALISASI JADWAL PELAKSANAAN (5 Realisasi terhubung langsung ke Rencana) ===
    {
      id: 'rec-wenv-real-01',
      code: 'RLP-2026-FIS-01',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_REALIZATION_SUBCATEGORY,
      title: 'Realisasi Pengukuran Faktor Fisik — OK, ICU & IGD (18/18 Titik)',
      reportTitle: 'Laporan Hasil Uji Faktor Fisik Lingkungan Kerja S1 2026',
      location: 'Instalasi Bedah Sentral (OK) Lantai 4',
      date: '2026-03-23',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 18,
      numericTarget: 18,
      numericUnit: 'Titik',
      secondaryValue: 100,
      secondaryLabel: 'Capaian (%)',
      documentRef: 'LHU/UP/2026/03-118',
      notes: '18 dari 18 titik selesai tepat waktu. Pencahayaan OK 420 Lux, kebisingan ICU 43 dBA, suhu 21,5°C — seluruh parameter memenuhi Permenkes 7/2019 & Permenaker 5/2018.',
      workEnvData: {
        kind: 'work_env_realization',
        factor: 'Fisik',
        parameters: [
          'Pencahayaan (Lux)',
          'Kebisingan (dBA)',
          'Iklim Kerja / Suhu & Kelembaban (ISBB)',
          'Kecepatan Aliran Udara / Tekanan Positif-Negatif',
        ],
        targetYear: 2026,
        targetMonth: 3,
        targetDate: '2026-03-25',
        plannedPoints: 18,
        executorLab: 'PT Unilab Perdana (Lab Terakreditasi KAN LP-195-IDN)',
        executorType: 'Lab Terakreditasi KAN',
        linkedPlanId: 'rec-wenv-plan-01',
        linkedPlanCode: 'RJP-2026-FIS-01',
        actualDate: '2026-03-23',
        realizedPoints: 18,
        reportNumber: 'LHU/UP/2026/03-118',
        nabStatus: 'Memenuhi NAB',
        measuredSummary:
          'Pencahayaan 320–450 Lux, Kebisingan 41–52 dBA, Suhu 20,8–23,4°C, RH 50–56%, Tekanan positif OK +14 Pa (100% Memenuhi NAB).',
        recommendation:
          'Pertahankan jadwal perawatan berkala HEPA filter dan kalibrasi sensor suhu/kelembaban ruang OK & ICU.',
      },
      createdAt: '2026-03-26T10:00:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-wenv-real-02',
      code: 'RLP-2026-BIO-01',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_REALIZATION_SUBCATEGORY,
      title: 'Realisasi Pengukuran Faktor Biologi — Angka Kuman Udara & Usap ICU/OK',
      reportTitle: 'Laporan Hasil Uji Mikrobiologi Udara & Permukaan S1 2026',
      location: 'ICU / HCU / NICU Lantai 5',
      date: '2026-05-21',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 14,
      numericTarget: 14,
      numericUnit: 'Titik',
      secondaryValue: 100,
      secondaryLabel: 'Capaian (%)',
      documentRef: 'LHU/BTKL/2026/05-204',
      notes: 'Seluruh 14 titik sampel udara dan usap dinding ruang kritis memenuhi baku mutu Permenkes No. 2 Tahun 2023.',
      workEnvData: {
        kind: 'work_env_realization',
        factor: 'Biologi',
        parameters: [
          'Angka Kuman Udara (CFU/m³)',
          'Angka Kuman Permukaan / Usap Alat & Dinding',
          'Angka Jamur / Kapang Udara',
        ],
        targetYear: 2026,
        targetMonth: 5,
        targetDate: '2026-05-22',
        plannedPoints: 14,
        executorLab: 'BTKLPP Kelas I Jakarta (Kemenkes RI)',
        executorType: 'Lab Terakreditasi KAN',
        linkedPlanId: 'rec-wenv-plan-02',
        linkedPlanCode: 'RJP-2026-BIO-01',
        actualDate: '2026-05-21',
        realizedPoints: 14,
        reportNumber: 'LHU/BTKL/2026/05-204',
        nabStatus: 'Memenuhi NAB',
        measuredSummary:
          'Angka kuman udara OK 8 CFU/m³ (NAB ≤ 10), ICU 45 CFU/m³ (NAB ≤ 200), usap permukaan 0–2 CFU/cm² (Memenuhi NAB).',
        recommendation:
          'Lanjutkan protokol terminal cleaning dan fogging H₂O₂ pasca tindakan operasi berisiko tinggi.',
      },
      createdAt: '2026-05-27T11:30:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-wenv-real-03',
      code: 'RLP-2026-KIM-01',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_REALIZATION_SUBCATEGORY,
      title: 'Realisasi Pengukuran Faktor Kimia — Lab PA, Gas Anestesi & Debu',
      reportTitle: 'Laporan Hasil Uji Faktor Kimia Lingkungan Kerja 2026',
      location: 'Laboratorium Patologi Klinik & Anatomi Lantai 2',
      date: '2026-08-26',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      numericValue: 10,
      numericTarget: 10,
      numericUnit: 'Titik',
      secondaryValue: 100,
      secondaryLabel: 'Capaian (%)',
      documentRef: 'LHU/BK3J/2026/08-092',
      notes: '10 titik uji kimia selesai dilaksanakan sesuai jadwal. Kadar formalin 0,04 ppm (NAB ≤ 0,3 ppm) dan N₂O 8 ppm (NAB ≤ 50 ppm).',
      workEnvData: {
        kind: 'work_env_realization',
        factor: 'Kimia',
        parameters: [
          'Kadar Formaldehida (Formalin)',
          'Gas Anestesi (N₂O / Sevofluran)',
          'Debu Total (TSP) & Partikulat PM₂.₅ / PM₁₀',
          'Senyawa Organik Volatil (VOC)',
        ],
        targetYear: 2026,
        targetMonth: 8,
        targetDate: '2026-08-25',
        plannedPoints: 10,
        executorLab: 'Balai K3 Jakarta / Kemnaker RI (Lab Terakreditasi KAN)',
        executorType: 'Lab Terakreditasi KAN',
        linkedPlanId: 'rec-wenv-plan-03',
        linkedPlanCode: 'RJP-2026-KIM-01',
        actualDate: '2026-08-26',
        realizedPoints: 10,
        reportNumber: 'LHU/BK3J/2026/08-092',
        nabStatus: 'Memenuhi NAB',
        measuredSummary:
          'Formalin 0,04 ppm, Gas Anestesi N₂O 8 ppm, PM₂.₅ 14 µg/m³, VOC 0,18 ppm — seluruh parameter di bawah NAB Permenaker 5/2018.',
        recommendation:
          'Pertahankan fungsi exhaust fume hood Lab PA dan penggantian filter karbon aktif sesuai jadwal.',
      },
      createdAt: '2026-08-30T09:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-wenv-real-04',
      code: 'RLP-2026-ERG-01',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_REALIZATION_SUBCATEGORY,
      title: 'Realisasi Evaluasi Faktor Ergonomi — Rekam Medis, CSSD & Keperawatan',
      reportTitle: 'Laporan Evaluasi Postur Kerja (REBA/RULA) & Ergonomi VDU 2026',
      location: 'Rekam Medis, Billing & Administrasi',
      date: '2026-10-19',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      numericValue: 12,
      numericTarget: 12,
      numericUnit: 'Titik',
      secondaryValue: 100,
      secondaryLabel: 'Capaian (%)',
      documentRef: 'MHKN/HSE/ERG/2026-10',
      notes: '12 stasiun kerja selesai dievaluasi tepat waktu. Skor RULA rata-rata 3 (risiko rendah); 2 workstation billing telah disesuaikan tinggi monitor & kursi ergonomis.',
      workEnvData: {
        kind: 'work_env_realization',
        factor: 'Ergonomi',
        parameters: [
          'Penilaian Postur Kerja (REBA / RULA)',
          'Beban Angkat Manual & Patient Handling',
          'Tata Letak Stasiun Kerja Komputer (VDU)',
        ],
        targetYear: 2026,
        targetMonth: 10,
        targetDate: '2026-10-20',
        plannedPoints: 12,
        executorLab: 'Tim Ergonomi HSE & Fisioterapi MHKN',
        executorType: 'Internal HSE / Lingkungan',
        linkedPlanId: 'rec-wenv-plan-04',
        linkedPlanCode: 'RJP-2026-ERG-01',
        actualDate: '2026-10-19',
        realizedPoints: 12,
        reportNumber: 'MHKN/HSE/ERG/2026-10',
        nabStatus: 'Memenuhi NAB',
        measuredSummary:
          'Skor RULA 2–4 (risiko rendah), beban angkat CSSD sesuai batas ergonomis (≤ 15 kg dengan troli), seluruh stasiun VDU telah dilengkapi monitor riser.',
        recommendation:
          'Lanjutkan peregangan kerja (micro-break) setiap 2 jam pada unit administrasi dan pelatihan safe patient handling untuk perawat baru.',
      },
      createdAt: '2026-10-21T14:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-wenv-real-05',
      code: 'RLP-2026-FIS-02',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_REALIZATION_SUBCATEGORY,
      title: 'Realisasi Parsial Pengukuran Faktor Fisik Semester II (16/20 Titik)',
      reportTitle: 'Laporan Progres Uji Fisik Rawat Inap, Farmasi & Utility S2 2026',
      location: 'Ruang Rawat Inap Lantai 7–10',
      date: '2026-11-26',
      status: 'Dalam Proses',
      riskLevel: 'Sedang',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 16,
      numericTarget: 20,
      numericUnit: 'Titik',
      secondaryValue: 80,
      secondaryLabel: 'Capaian (%)',
      documentRef: 'LHU/UP/2026/11-311-DRAFT',
      notes: '16 dari 20 titik selesai diukur tepat waktu; 1 titik ruang genset 86,5 dBA (melebihi NAB 85 dBA, wajib ear muff); 4 titik rawat inap tersisa dijadwalkan awal Desember.',
      workEnvData: {
        kind: 'work_env_realization',
        factor: 'Fisik',
        parameters: [
          'Pencahayaan (Lux)',
          'Kebisingan (dBA)',
          'Iklim Kerja / Suhu & Kelembaban (ISBB)',
          'Getaran Mekanis',
        ],
        targetYear: 2026,
        targetMonth: 11,
        targetDate: '2026-11-28',
        plannedPoints: 20,
        executorLab: 'PT Unilab Perdana (Lab Terakreditasi KAN LP-195-IDN)',
        executorType: 'Lab Terakreditasi KAN',
        linkedPlanId: 'rec-wenv-plan-05',
        linkedPlanCode: 'RJP-2026-FIS-02',
        actualDate: '2026-11-26',
        realizedPoints: 16,
        reportNumber: 'LHU/UP/2026/11-311-DRAFT',
        nabStatus: 'Sebagian Melebihi NAB',
        measuredSummary:
          'Pencahayaan Rawat Inap & Farmasi 180–310 Lux (Memenuhi), Suhu 22–24,5°C (Memenuhi), Kebisingan Ruang Genset saat uji beban 86,5 dBA (NAB 85 dBA).',
        recommendation:
          'Wajib penggunaan ear muff saat inspeksi ruang genset, periksa peredam akustik pintu genset, dan selesaikan 4 titik rawat inap tersisa minggu pertama Desember.',
      },
      createdAt: '2026-11-26T16:15:00.000Z',
      createdBy: 'Siti Rahayu',
    },

    // === PENGUKURAN & EVALUASI ERGONOMI KERJA (REBA / RULA / ROSA / NIOSH) ===
    {
      id: 'rec-wenv-erg-01',
      code: 'ERG-2026-001',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_ERGONOMICS_SUBCATEGORY,
      title: 'Evaluasi Ergonomi Stasiun Kerja Komputer (ROSA) — Rekam Medis & Billing',
      reportTitle: 'Laporan Pengukuran Ergonomi VDU/Komputer (ROSA) Rekam Medis 2026',
      location: 'Rekam Medis, Billing & Administrasi',
      date: '2026-10-19',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      numericValue: 18,
      numericUnit: 'Staf',
      secondaryValue: 3,
      secondaryLabel: 'Skor ROSA',
      documentRef: 'MHKN/HSE/ERG-ROSA/2026-01',
      notes:
        '18 workstation komputer dievaluasi menggunakan metode ROSA. Skor rata-rata 3 (Risiko Rendah) setelah pemasangan monitor riser dan penyetelan kursi sandaran lumbal.',
      workEnvData: {
        kind: 'work_env_ergonomics',
        factor: 'Ergonomi',
        parameters: [
          'Tata Letak Stasiun Kerja Komputer (VDU)',
          'Ketinggian Meja, Kursi & Jangkauan Kerja',
          'Kelelahan Kerja & Durasi Posisi Statis',
        ],
        targetYear: 2026,
        targetMonth: 10,
        actualDate: '2026-10-19',
        plannedPoints: 18,
        realizedPoints: 18,
        executorLab: 'Tim Ergonomi HSE & Fisioterapi MHKN',
        executorType: 'Internal HSE / Lingkungan',
        reportNumber: 'MHKN/HSE/ERG-ROSA/2026-01',
        nabStatus: 'Memenuhi NAB',
        ergonomicsMethod: 'ROSA (Komputer/VDU)',
        ergonomicsScore: 3,
        ergonomicsRiskLevel: 'Rendah',
        workActivity: 'Input Data Rekam Medis Elektronik & Verifikasi Billing Duduk Statis',
        evaluatedWorkers: 18,
        msdComplaints: ['Leher & Tengkuk', 'Kelelahan Mata (Computer Vision)'],
        postureFindings:
          'Posisi monitor sejajar garis mata (55–65 cm), kursi 5 roda dengan dukungan lumbal berfungsi baik; 3 staf mengeluhkan pegal ringan di tengkuk saat akhir shift.',
        controlRecommendations:
          'Terapkan aturan 20-20-20 untuk mata, peregangan bahu/leher (micro-break 3 menit tiap 2 jam), dan pastikan footrest tersedia bagi staf bertinggi badan < 158 cm.',
      },
      createdAt: '2026-10-19T14:30:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-wenv-erg-02',
      code: 'ERG-2026-002',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_ERGONOMICS_SUBCATEGORY,
      title: 'Penilaian Postur Patient Handling (REBA) — Perawat Rawat Inap Lt. 7–10',
      reportTitle: 'Laporan Evaluasi Ergonomi Patient Handling (REBA) Rawat Inap 2026',
      location: 'Ruang Rawat Inap Lantai 7–10',
      date: '2026-11-05',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 24,
      numericUnit: 'Staf',
      secondaryValue: 6,
      secondaryLabel: 'Skor REBA',
      documentRef: 'MHKN/HSE/ERG-REBA/2026-02',
      notes:
        'Skor REBA 6 (Risiko Sedang) pada aktivitas memindahkan pasien ketergantungan total ke brankar/kursi roda karena sudut membungkuk batang tubuh > 30°.',
      workEnvData: {
        kind: 'work_env_ergonomics',
        factor: 'Ergonomi',
        parameters: [
          'Penilaian Postur Kerja (REBA / RULA)',
          'Beban Angkat Manual & Patient Handling',
        ],
        targetYear: 2026,
        targetMonth: 11,
        actualDate: '2026-11-05',
        plannedPoints: 24,
        realizedPoints: 24,
        executorLab: 'Tim Ergonomi HSE & Fisioterapi MHKN',
        executorType: 'Internal HSE / Lingkungan',
        reportNumber: 'MHKN/HSE/ERG-REBA/2026-02',
        nabStatus: 'Sebagian Melebihi NAB',
        ergonomicsMethod: 'REBA',
        ergonomicsScore: 6,
        ergonomicsRiskLevel: 'Sedang',
        workActivity: 'Transfer & Mobilisasi Pasien Tirah Baring (Safe Patient Handling)',
        evaluatedWorkers: 24,
        msdComplaints: ['Punggung Bawah (Low Back)', 'Bahu Kanan / Kiri'],
        postureFindings:
          'Saat memindahkan pasien imobilisasi, tinggi tempat tidur sering belum disamakan dengan pinggang perawat sehingga terjadi fleksi punggung > 30° dan torsi ringan.',
        controlRecommendations:
          'Wajibkan penggunaan slide sheet & transfer board minimal 2 perawat, naikkan bed pasien setinggi pinggang sebelum transfer, dan jadwalkan refresher workshop Safe Patient Handling.',
      },
      createdAt: '2026-11-05T11:20:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-wenv-erg-03',
      code: 'ERG-2026-003',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_ERGONOMICS_SUBCATEGORY,
      title: 'Pengukuran Beban Angkat Manual (NIOSH Lifting) — CSSD & Laundry',
      reportTitle: 'Laporan Evaluasi NIOSH Lifting Index CSSD & Laundry 2026',
      location: 'CSSD & Laundry Basement 1',
      date: '2026-11-12',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      numericValue: 12,
      numericUnit: 'Staf',
      secondaryValue: 1.4,
      secondaryLabel: 'Lifting Index',
      documentRef: 'MHKN/HSE/ERG-NIOSH/2026-03',
      notes:
        'Lifting Index 1,4 (Risiko Sedang) pada proses pemindahan kontainer set instrumen bedah (14–16 kg) ke rak autoclave bagian atas.',
      workEnvData: {
        kind: 'work_env_ergonomics',
        factor: 'Ergonomi',
        parameters: [
          'Beban Angkat Manual & Patient Handling',
          'Ketinggian Meja, Kursi & Jangkauan Kerja',
        ],
        targetYear: 2026,
        targetMonth: 11,
        actualDate: '2026-11-12',
        plannedPoints: 12,
        realizedPoints: 12,
        executorLab: 'Tim Ergonomi HSE & Fisioterapi MHKN',
        executorType: 'Internal HSE / Lingkungan',
        reportNumber: 'MHKN/HSE/ERG-NIOSH/2026-03',
        nabStatus: 'Sebagian Melebihi NAB',
        ergonomicsMethod: 'NIOSH Lifting',
        ergonomicsScore: 1.4,
        ergonomicsRiskLevel: 'Sedang',
        workActivity: 'Loading/Unloading Kontainer Instrumen Steril & Kantong Linen Kotor',
        evaluatedWorkers: 12,
        msdComplaints: ['Punggung Bawah (Low Back)', 'Pergelangan & Tangan', 'Bahu Kanan / Kiri'],
        postureFindings:
          'Frekuensi angkat 6–8 kali/jam dengan jarak horizontal 45 cm; beberapa kontainer berat masih diletakkan pada rak di atas tinggi bahu.',
        controlRecommendations:
          'Batasi berat maksimum per kontainer ≤ 10 kg (Permenaker 5/2018), gunakan troli hidrolik sejajar meja autoclave, dan simpan set terberat di rak setinggi pinggang.',
      },
      createdAt: '2026-11-12T15:10:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-wenv-erg-04',
      code: 'ERG-2026-004',
      moduleId: 'ling_pengukuran_kerja',
      branch: 'LINGKUNGAN',
      subCategory: WORK_ENV_ERGONOMICS_SUBCATEGORY,
      title: 'Penilaian Postur Tubuh Atas (RULA) — Peracikan & Dispensing Farmasi',
      reportTitle: 'Laporan Pengukuran Postur Kerja (RULA) Farmasi Central 2026',
      location: 'Farmasi Central & Racik Lantai 3',
      date: '2026-11-18',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'PPI',
      numericValue: 14,
      numericUnit: 'Staf',
      secondaryValue: 2,
      secondaryLabel: 'Skor RULA',
      documentRef: 'MHKN/HSE/ERG-RULA/2026-04',
      notes:
        'Skor RULA 2 (Risiko Rendah) pada 14 petugas dispensing dan racik obat. Tinggi meja racik (92 cm) serta anti-fatigue mat sudah sesuai postur berdiri.',
      workEnvData: {
        kind: 'work_env_ergonomics',
        factor: 'Ergonomi',
        parameters: [
          'Penilaian Postur Kerja (REBA / RULA)',
          'Ketinggian Meja, Kursi & Jangkauan Kerja',
          'Kelelahan Kerja & Durasi Posisi Statis',
        ],
        targetYear: 2026,
        targetMonth: 11,
        actualDate: '2026-11-18',
        plannedPoints: 14,
        realizedPoints: 14,
        executorLab: 'Tim Ergonomi HSE & Fisioterapi MHKN',
        executorType: 'Internal HSE / Lingkungan',
        reportNumber: 'MHKN/HSE/ERG-RULA/2026-04',
        nabStatus: 'Memenuhi NAB',
        ergonomicsMethod: 'RULA',
        ergonomicsScore: 2,
        ergonomicsRiskLevel: 'Rendah',
        workActivity: 'Peracikan Obat, Penyiapan Resep & Verifikasi Etiket Posisi Berdiri',
        evaluatedWorkers: 14,
        msdComplaints: ['Tidak Ada Keluhan Signifikan'],
        postureFindings:
          'Posisi lengan bawah netral (sudut siku 85–95°), obat fast-moving berada pada zona jangkauan primer, dan alas anti-fatigue mengurangi pegal kaki.',
        controlRecommendations:
          'Pertahankan rotasi tugas antara counter dispensing berdiri dan verifikasi duduk setiap 3 jam serta pastikan stok anti-fatigue mat selalu bersih dan rata.',
      },
      createdAt: '2026-11-18T13:45:00.000Z',
      createdBy: 'Siti Rahayu',
    },
  ];
}
