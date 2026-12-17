import type {
  AparUnit,
  DomesticWasteEntry,
  EyeWashUnit,
  HseRecord,
  HydrantUnit,
  IncidentReport,
  KotakK3Unit,
  KotakP3kUnit,
  ModuleId,
  RecordStatus,
} from '../types/hse';
import { isSpillKitInventoryRecord } from '../data/inventoryConfig';
import { computeKotakK3InspectionSummary } from './kotakK3Barcode';
import { computeKotakP3kInspectionSummary } from './kotakP3kBarcode';
import { computeEyeWashInspectionSummary } from './eyeWashBarcode';

export interface ExecutiveSummary {
  totalRecords: number;
  complianceRate: number;
  openIncidents: number;
  totalIncidents: number;
  pendingVerifications: number;
  p2k3OverdueCount: number;
  p2k3UpcomingCount: number;
  highRiskOpenCount: number;
  k3ComplianceRate: number;
  lingkunganComplianceRate: number;
}

export interface ModuleCompliancePoint {
  moduleId: ModuleId;
  label: string;
  total: number;
  compliant: number;
  compliancePct: number;
}

export interface PestControlTrendPoint {
  period: string;
  komplain: number;
  temuan: number;
  target: number;
}

export interface WaterTrendPoint {
  date: string;
  debitIpal: number;
  batasIpal: number;
  phOutlet: number;
}

export interface ScheduleComparisonPoint {
  code: string;
  title: string;
  rencana: number;
  realisasi: number;
  pct: number;
}

export interface P2K3ReminderItem {
  id: string;
  code: string;
  title: string;
  dueDate: string;
  status: RecordStatus;
  reminderState: 'Sudah di-Submit' | 'Terlambat Submit' | 'Segera Jatuh Tempo' | 'Terjadwal';
  daysDelta: number;
}

export interface DomesticWasteMonthlyPoint {
  monthKey: string;
  periodLabel: string;
  shortLabel: string;
  daurUlangKg: number;
  residuKg: number;
  mudahTeruraiKg: number;
  totalKg: number;
  olahKg: number;
  entryCount: number;
  recyclingRatePct: number;
}

export interface DomesticWasteMonthComparison {
  currentMonth: DomesticWasteMonthlyPoint | null;
  previousMonth: DomesticWasteMonthlyPoint | null;
  deltaKg: number;
  deltaPct: number | null;
  averageMonthlyKg: number;
  efficiencyStatus: 'menurun' | 'stabil' | 'meningkat' | 'awal';
}

const COMPLIANT_STATUSES: ReadonlySet<RecordStatus> = new Set(['Sesuai', 'Selesai']);

export function computeExecutiveSummary(
  records: HseRecord[],
  incidents: IncidentReport[],
  referenceDateIso = '2026-11-26'
): ExecutiveSummary {
  const totalRecords = records.length;
  const compliantRecords = records.filter((r) => COMPLIANT_STATUSES.has(r.status)).length;
  const complianceRate = totalRecords > 0 ? Math.round((compliantRecords / totalRecords) * 100) : 100;

  const k3Records = records.filter((r) => r.branch === 'K3');
  const k3Compliant = k3Records.filter((r) => COMPLIANT_STATUSES.has(r.status)).length;
  const k3ComplianceRate = k3Records.length > 0 ? Math.round((k3Compliant / k3Records.length) * 100) : 100;

  const lingRecords = records.filter((r) => r.branch === 'LINGKUNGAN');
  const lingCompliant = lingRecords.filter((r) => COMPLIANT_STATUSES.has(r.status)).length;
  const lingkunganComplianceRate = lingRecords.length > 0 ? Math.round((lingCompliant / lingRecords.length) * 100) : 100;

  const openIncidents = incidents.filter((inc) => inc.overallStatus !== 'Terverifikasi Lengkap').length;

  const pendingIncidentUnitChecks = incidents.reduce(
    (sum, inc) => sum + inc.verifications.filter((v) => v.status === 'Menunggu').length,
    0
  );
  const pendingRecordChecks = records.filter((r) => r.status === 'Menunggu Verifikasi').length;
  const pendingVerifications = pendingIncidentUnitChecks + pendingRecordChecks;

  const p2k3Reminders = computeP2K3ReminderStatus(records, referenceDateIso);
  const p2k3OverdueCount = p2k3Reminders.filter((p) => p.reminderState === 'Terlambat Submit').length;
  const p2k3UpcomingCount = p2k3Reminders.filter((p) => p.reminderState === 'Segera Jatuh Tempo').length;

  const highRiskOpenCount =
    records.filter(
      (r) => (r.riskLevel === 'Tinggi' || r.riskLevel === 'Kritis') && !COMPLIANT_STATUSES.has(r.status)
    ).length +
    incidents.filter(
      (inc) => (inc.severity === 'Tinggi' || inc.severity === 'Kritis') && inc.overallStatus !== 'Terverifikasi Lengkap'
    ).length;

  return {
    totalRecords,
    complianceRate,
    openIncidents,
    totalIncidents: incidents.length,
    pendingVerifications,
    p2k3OverdueCount,
    p2k3UpcomingCount,
    highRiskOpenCount,
    k3ComplianceRate,
    lingkunganComplianceRate,
  };
}

export function computeP2K3ReminderStatus(
  records: HseRecord[],
  referenceDateIso = '2026-11-26'
): P2K3ReminderItem[] {
  const refMs = Date.parse(`${referenceDateIso}T00:00:00Z`);
  return records
    .filter((r) => r.moduleId === 'k3_laporan_p2k3')
    .map((r) => {
      const dueStr = r.dueDate || r.date;
      const dueMs = Date.parse(`${dueStr}T00:00:00Z`);
      const daysDelta = Math.round((dueMs - refMs) / 86_400_000);

      let reminderState: P2K3ReminderItem['reminderState'];
      if (r.status === 'Selesai' || r.status === 'Sesuai') {
        reminderState = 'Sudah di-Submit';
      } else if (r.status === 'Terlambat' || daysDelta < 0) {
        reminderState = 'Terlambat Submit';
      } else if (daysDelta <= 21) {
        reminderState = 'Segera Jatuh Tempo';
      } else {
        reminderState = 'Terjadwal';
      }

      return {
        id: r.id,
        code: r.code,
        title: r.title,
        dueDate: dueStr,
        status: r.status,
        reminderState,
        daysDelta,
      };
    });
}

export function computeModuleComplianceBreakdown(
  records: HseRecord[],
  moduleIds: { id: ModuleId; shortLabel: string }[]
): ModuleCompliancePoint[] {
  return moduleIds.map(({ id, shortLabel }) => {
    const items = records.filter((r) => r.moduleId === id);
    const compliant = items.filter((r) => COMPLIANT_STATUSES.has(r.status)).length;
    const compliancePct = items.length > 0 ? Math.round((compliant / items.length) * 100) : 100;
    return {
      moduleId: id,
      label: shortLabel,
      total: items.length,
      compliant,
      compliancePct,
    };
  });
}

export function computePestControlTrend(records: HseRecord[]): PestControlTrendPoint[] {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const byMonth = new Map<string, { komplain: number; temuan: number; target: number }>();

  for (const r of records) {
    if (r.moduleId !== 'ling_pest_control') continue;
    // Exclude RCA records from complaint/finding incident trend
    if (r.pestData?.kind === 'pest_rca' || r.subCategory.toLowerCase().includes('rca')) continue;
    const monthKey = r.date.slice(0, 7);
    if (!monthKey || monthKey.length < 7) continue;

    const bucket = byMonth.get(monthKey) ?? {
      komplain: 0,
      temuan: 0,
      target: r.numericTarget ?? 10,
    };

    if (r.pestData?.kind === 'pest_complaint') {
      bucket.komplain += r.pestData.caseCount ?? r.numericValue ?? 1;
    } else if (r.pestData?.kind === 'pest_finding') {
      bucket.temuan += r.pestData.caseCount ?? r.numericValue ?? 1;
    } else {
      // Legacy monthly summary record compatibility
      bucket.komplain += r.numericValue ?? 0;
      bucket.temuan += r.secondaryValue ?? 0;
    }
    byMonth.set(monthKey, bucket);
  }

  return Array.from(byMonth.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([monthKey, val]) => {
      const parts = monthKey.split('-');
      const monthIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
      return {
        period: `${monthNames[monthIdx]} ${parts[0]?.slice(2) ?? ''}`,
        komplain: val.komplain,
        temuan: val.temuan,
        target: val.target,
      };
    });
}

export function computeWaterLimbahTrend(records: HseRecord[]): WaterTrendPoint[] {
  return records
    .filter((r) => r.moduleId === 'ling_air_limbah' && r.subCategory === 'Rekap Debit Air Limbah')
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({
      date: r.date.slice(5),
      debitIpal: r.numericValue ?? 0,
      batasIpal: r.numericTarget ?? 180,
      phOutlet: r.secondaryValue ?? 7.0,
    }));
}

export function computeScheduleComparison(records: HseRecord[]): ScheduleComparisonPoint[] {
  return records
    .filter(
      (r) =>
        r.moduleId === 'ling_pengukuran_kerja' &&
        r.subCategory === 'Rencana vs Realisasi Pengukuran'
    )
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => {
      const rencana = r.numericValue ?? 0;
      const realisasi = r.secondaryValue ?? 0;
      const pct = rencana > 0 ? Math.round((realisasi / rencana) * 100) : 0;
      return {
        code: r.code,
        title: r.title,
        rencana,
        realisasi,
        pct,
      };
    });
}

export function computeIncidentCategoryDistribution(incidents: IncidentReport[]) {
  const counts: Record<string, number> = {
    'Kecelakaan Kerja (KAK)': 0,
    'Penyakit Akibat Kerja (PAK)': 0,
    'Near Miss': 0,
    'Kondisi Tidak Aman': 0,
  };
  for (const inc of incidents) {
    counts[inc.category] = (counts[inc.category] ?? 0) + 1;
  }
  return Object.entries(counts).map(([name, value]) => ({ name, value }));
}

const ID_MONTH_FULL = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
] as const;

const ID_MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function resolveWasteMonthKey(entry: DomesticWasteEntry): {
  monthKey: string;
  periodLabel: string;
  shortLabel: string;
} {
  const isoMatch = entry.date?.match(/^(\d{4})-(\d{2})-/);
  if (isoMatch) {
    const year = isoMatch[1];
    const monIdx = Math.max(0, Math.min(11, Number(isoMatch[2]) - 1));
    return {
      monthKey: `${year}-${String(monIdx + 1).padStart(2, '0')}`,
      periodLabel: `${ID_MONTH_FULL[monIdx]} ${year}`,
      shortLabel: `${ID_MONTH_SHORT[monIdx]} ${year.slice(-2)}`,
    };
  }
  const parts = (entry.periodLabel || 'NOVEMBER 2026').trim().toUpperCase().split(/\s+/);
  const year = parts.find((p) => /^\d{4}$/.test(p)) ?? '2026';
  const monIdx = Math.max(
    0,
    ID_MONTH_FULL.findIndex((m) => parts.includes(m))
  );
  return {
    monthKey: `${year}-${String(monIdx + 1).padStart(2, '0')}`,
    periodLabel: `${ID_MONTH_FULL[monIdx]} ${year}`,
    shortLabel: `${ID_MONTH_SHORT[monIdx]} ${year.slice(-2)}`,
  };
}

export function computeDomesticWasteMonthlyTrend(
  entries: DomesticWasteEntry[]
): DomesticWasteMonthlyPoint[] {
  const buckets = new Map<
    string,
    {
      monthKey: string;
      periodLabel: string;
      shortLabel: string;
      daurUlangKg: number;
      residuKg: number;
      mudahTeruraiKg: number;
      olahKg: number;
      entryCount: number;
    }
  >();

  for (const entry of entries) {
    const { monthKey, periodLabel, shortLabel } = resolveWasteMonthKey(entry);
    const cur = buckets.get(monthKey) ?? {
      monthKey,
      periodLabel,
      shortLabel,
      daurUlangKg: 0,
      residuKg: 0,
      mudahTeruraiKg: 0,
      olahKg: 0,
      entryCount: 0,
    };

    const du =
      (entry.kardusKg ?? 0) +
      (entry.botolKg ?? 0) +
      (entry.kertasKg ?? 0) +
      (entry.daurUlangLainnyaKg ?? 0);
    const residu = entry.residuKg ?? 0;
    const mudahTerurai = entry.mudahTeruraiKg ?? 0;
    const olah =
      (entry.olahDaurUlangKg ?? 0) +
      (entry.olahResiduKg ?? 0) +
      (entry.olahMudahTeruraiKg ?? 0);

    cur.daurUlangKg += du;
    cur.residuKg += residu;
    cur.mudahTeruraiKg += mudahTerurai;
    cur.olahKg += olah;
    cur.entryCount += 1;
    buckets.set(monthKey, cur);
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((b) => {
      const daurUlangKg = round2(b.daurUlangKg);
      const residuKg = round2(b.residuKg);
      const mudahTeruraiKg = round2(b.mudahTeruraiKg);
      const totalKg = round2(daurUlangKg + residuKg + mudahTeruraiKg);
      const olahKg = round2(b.olahKg);
      const recyclingRatePct = totalKg > 0 ? Math.round((daurUlangKg / totalKg) * 1000) / 10 : 0;
      return {
        monthKey: b.monthKey,
        periodLabel: b.periodLabel,
        shortLabel: b.shortLabel,
        daurUlangKg,
        residuKg,
        mudahTeruraiKg,
        totalKg,
        olahKg,
        entryCount: b.entryCount,
        recyclingRatePct,
      };
    });
}

export function computeDomesticWasteMonthComparison(
  entries: DomesticWasteEntry[]
): DomesticWasteMonthComparison {
  const trend = computeDomesticWasteMonthlyTrend(entries);
  if (trend.length === 0) {
    return {
      currentMonth: null,
      previousMonth: null,
      deltaKg: 0,
      deltaPct: null,
      averageMonthlyKg: 0,
      efficiencyStatus: 'awal',
    };
  }

  const currentMonth = trend[trend.length - 1];
  const previousMonth = trend.length >= 2 ? trend[trend.length - 2] : null;
  const averageMonthlyKg = round2(trend.reduce((s, m) => s + m.totalKg, 0) / trend.length);

  if (!previousMonth || previousMonth.totalKg <= 0) {
    return {
      currentMonth,
      previousMonth,
      deltaKg: 0,
      deltaPct: null,
      averageMonthlyKg,
      efficiencyStatus: 'awal',
    };
  }

  const deltaKg = round2(currentMonth.totalKg - previousMonth.totalKg);
  const deltaPct = Math.round(((currentMonth.totalKg - previousMonth.totalKg) / previousMonth.totalKg) * 1000) / 10;

  let efficiencyStatus: DomesticWasteMonthComparison['efficiencyStatus'];
  if (Math.abs(deltaPct) <= 1) {
    efficiencyStatus = 'stabil';
  } else if (deltaPct < 0) {
    efficiencyStatus = 'menurun';
  } else {
    efficiencyStatus = 'meningkat';
  }

  return {
    currentMonth,
    previousMonth,
    deltaKg,
    deltaPct,
    averageMonthlyKg,
    efficiencyStatus,
  };
}

export function filterRecords(
  records: HseRecord[],
  options: {
    moduleId?: ModuleId;
    subCategory?: string;
    status?: string;
    query?: string;
  }
): HseRecord[] {
  const q = (options.query ?? '').trim().toLowerCase();
  return records.filter((r) => {
    if (options.moduleId && r.moduleId !== options.moduleId) return false;
    if (options.subCategory && options.subCategory !== 'SEMUA' && r.subCategory !== options.subCategory) return false;
    if (options.status && options.status !== 'SEMUA' && r.status !== options.status) return false;
    if (q) {
      const haystack = `${r.code} ${r.title} ${r.location} ${r.pic} ${r.subCategory} ${r.documentRef ?? ''} ${r.notes ?? ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Neutralizes CSV formula injection (=, +, -, @, tab, CR) and applies RFC-4180 quoting.
 */
export function sanitizeCsvCell(rawValue: unknown): string {
  const str = rawValue === null || rawValue === undefined ? '' : String(rawValue);
  const trimmedStart = str.replace(/^[\t\r\n]+/, '');
  const formulaSafe = /^[=+\-@]/.test(trimmedStart) ? `'${str}` : str;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function generateCsvContent(headers: string[], rows: unknown[][]): string {
  const bom = '\uFEFF';
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','));
  return bom + [headerLine, ...dataLines].join('\r\n');
}

export interface ChecklistInspectionProgressItem {
  id: string;
  label: string;
  category: 'K3 Kebakaran' | 'Keselamatan Kerja' | 'Pengelolaan B3 & Fasilitas';
  inspected: number;
  total: number;
  percentage: number;
  issueCount: number;
  unitLabel: string;
  targetModuleId: ModuleId;
}

export function computeChecklistInspectionProgress(input: {
  aparUnits: AparUnit[];
  hydrantUnits: HydrantUnit[];
  kotakK3Units: KotakK3Unit[];
  kotakP3kUnits: KotakP3kUnit[];
  eyeWashUnits: EyeWashUnit[];
  records: HseRecord[];
}): {
  items: ChecklistInspectionProgressItem[];
  overallPercentage: number;
  totalInspected: number;
  totalUnits: number;
} {
  const { aparUnits, hydrantUnits, kotakK3Units, kotakP3kUnits, eyeWashUnits, records } = input;

  // 1. APAR
  let aparInspected = 0;
  let aparIssues = 0;
  for (const u of aparUnits) {
    const entries = Object.values(u.inspections || {}).filter(
      (ins) =>
        ins &&
        Boolean(
          ins.tanggalInspeksi?.trim() ||
            ins.pinPengaman ||
            ins.valve ||
            ins.handle ||
            ins.pressure ||
            ins.tabung ||
            ins.hose ||
            ins.nozzle
        )
    );
    if (entries.length > 0) {
      aparInspected += 1;
      const latest = entries[entries.length - 1]!;
      const vals = [
        latest.pinPengaman,
        latest.valve,
        latest.handle,
        latest.pressure,
        latest.tabung,
        latest.hose,
        latest.nozzle,
        latest.roda,
      ];
      if (vals.some((v) => v === 'R' || v === 'T/A')) aparIssues += 1;
    }
  }

  // 2. Hydrant
  let hydrantInspected = 0;
  let hydrantIssues = 0;
  for (const u of hydrantUnits) {
    const entries = Object.values(u.inspections || {}).filter(
      (ins) =>
        ins &&
        Boolean(
          ins.tanggalInspeksi?.trim() ||
            ins.itemNormal ||
            ins.lampuIndikator ||
            ins.pullPushButton ||
            ins.hoseSelang ||
            ins.nozzle ||
            ins.valve
        )
    );
    if (entries.length > 0) {
      hydrantInspected += 1;
      const latest = entries[entries.length - 1]!;
      const vals = [
        latest.itemNormal,
        latest.lampuIndikator,
        latest.pullPushButton,
        latest.phoneJack,
        latest.hornSirene,
        latest.hoseSelang,
        latest.nozzle,
        latest.valve,
      ];
      if (vals.some((v) => v === 'R' || v === 'T/A')) hydrantIssues += 1;
    }
  }

  // 3. Kotak K3 (Emergency Box)
  const kk3 = computeKotakK3InspectionSummary(kotakK3Units);

  // 4. Kotak P3K Type A
  const p3k = computeKotakP3kInspectionSummary(kotakP3kUnits);

  // 5. Eye Wash & Body Washer
  const ew = computeEyeWashInspectionSummary(eyeWashUnits);

  // 6. Spill Kit B3 (records in ling_inventaris with spill kit cards / checklist)
  const spillKitRecords = records.filter((r) => isSpillKitInventoryRecord(r));
  const spillKitInspected = spillKitRecords.filter((r) => {
    if (r.inventoryData?.spillKitCard?.rows?.length) {
      return r.inventoryData.spillKitCard.rows.some(
        (row) => Boolean(row.week1 || row.week2 || row.week3 || row.week4)
      );
    }
    if (r.inventoryData?.checklistItems?.length) {
      return r.inventoryData.checklistItems.some((c) => Boolean(c.mark));
    }
    return COMPLIANT_STATUSES.has(r.status);
  }).length;
  const spillKitIssues = spillKitRecords.filter(
    (r) => r.status === 'Perlu Tindak Lanjut' || r.status === 'Terlambat'
  ).length;

  // 7. Ronde Fasilitas & Inspeksi Tenant
  const rondeTenantRecords = records.filter(
    (r) =>
      r.moduleId === 'k3_keselamatan_kerja' &&
      (Boolean(r.facilityTourData) ||
        Boolean(r.tenantAuditData) ||
        r.subCategory.toLowerCase().includes('ronde') ||
        r.subCategory.toLowerCase().includes('tenant'))
  );
  const rondeTenantInspected = rondeTenantRecords.filter(
    (r) =>
      COMPLIANT_STATUSES.has(r.status) ||
      r.status === 'Perlu Tindak Lanjut' ||
      Boolean(r.facilityTourData?.items?.length) ||
      Boolean(r.tenantAuditData?.items?.length)
  ).length;
  const rondeTenantIssues = rondeTenantRecords.filter(
    (r) => r.status === 'Perlu Tindak Lanjut'
  ).length;

  // 8. Ceklis Uji & Pemeliharaan Sistem Kebakaran
  const fireCheckRecords = records.filter(
    (r) =>
      r.moduleId === 'k3_proteksi_kebakaran' &&
      (Boolean(r.checklist?.length) || r.subCategory.toLowerCase().includes('uji'))
  );
  const fireCheckInspected = fireCheckRecords.filter(
    (r) => COMPLIANT_STATUSES.has(r.status) || Boolean(r.checklist?.some((c) => c.checked))
  ).length;
  const fireCheckIssues = fireCheckRecords.filter(
    (r) => r.status === 'Perlu Tindak Lanjut' || r.status === 'Terlambat'
  ).length;

  const pct = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : 0);

  const items: ChecklistInspectionProgressItem[] = [
    {
      id: 'apar',
      label: 'Daftar Periksa APAR',
      category: 'K3 Kebakaran',
      inspected: aparInspected,
      total: aparUnits.length,
      percentage: pct(aparInspected, aparUnits.length),
      issueCount: aparIssues,
      unitLabel: 'tabung',
      targetModuleId: 'k3_proteksi_kebakaran',
    },
    {
      id: 'hydrant',
      label: 'Daftar Periksa Hidran',
      category: 'K3 Kebakaran',
      inspected: hydrantInspected,
      total: hydrantUnits.length,
      percentage: pct(hydrantInspected, hydrantUnits.length),
      issueCount: hydrantIssues,
      unitLabel: 'titik',
      targetModuleId: 'k3_proteksi_kebakaran',
    },
    {
      id: 'kotak_k3',
      label: 'Daftar Periksa Kotak Darurat',
      category: 'K3 Kebakaran',
      inspected: kk3.inspectedCount,
      total: kk3.total,
      percentage: kk3.percentage,
      issueCount: kk3.issueCount,
      unitLabel: 'kotak',
      targetModuleId: 'k3_proteksi_kebakaran',
    },
    {
      id: 'kotak_p3k',
      label: 'Daftar Periksa Kotak P3K Tipe A',
      category: 'Keselamatan Kerja',
      inspected: p3k.inspectedCount,
      total: p3k.total,
      percentage: p3k.percentage,
      issueCount: p3k.issueCount,
      unitLabel: 'kotak',
      targetModuleId: 'k3_keselamatan_kerja',
    },
    {
      id: 'eye_wash',
      label: 'Daftar Periksa Pencuci Mata & Pancuran Badan',
      category: 'Pengelolaan B3 & Fasilitas',
      inspected: ew.inspectedCount,
      total: ew.total,
      percentage: ew.percentage,
      issueCount: ew.issueCount,
      unitLabel: 'unit',
      targetModuleId: 'ling_inventaris',
    },
    {
      id: 'spill_kit',
      label: 'Daftar Periksa Kit Penanganan Tumpahan B3',
      category: 'Pengelolaan B3 & Fasilitas',
      inspected: spillKitInspected,
      total: spillKitRecords.length,
      percentage: pct(spillKitInspected, spillKitRecords.length),
      issueCount: spillKitIssues,
      unitLabel: 'set',
      targetModuleId: 'ling_inventaris',
    },
    {
      id: 'ronde_tenant',
      label: 'Ronde Fasilitas & Tenant',
      category: 'Keselamatan Kerja',
      inspected: rondeTenantInspected,
      total: rondeTenantRecords.length,
      percentage: pct(rondeTenantInspected, rondeTenantRecords.length),
      issueCount: rondeTenantIssues,
      unitLabel: 'ceklis',
      targetModuleId: 'k3_keselamatan_kerja',
    },
    {
      id: 'uji_kebakaran',
      label: 'Uji Pemeliharaan Kebakaran',
      category: 'K3 Kebakaran',
      inspected: fireCheckInspected,
      total: fireCheckRecords.length,
      percentage: pct(fireCheckInspected, fireCheckRecords.length),
      issueCount: fireCheckIssues,
      unitLabel: 'ceklis',
      targetModuleId: 'k3_proteksi_kebakaran',
    },
  ];

  const totalInspected = items.reduce((sum, i) => sum + i.inspected, 0);
  const totalUnits = items.reduce((sum, i) => sum + i.total, 0);
  const overallPercentage = pct(totalInspected, totalUnits);

  return { items, overallPercentage, totalInspected, totalUnits };
}

