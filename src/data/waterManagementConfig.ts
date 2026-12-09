import type {
  HseRecord,
  WaterEquipmentCondition,
  WaterLabMeasurementCategory,
  WaterLabParameterResult,
  WaterMeasurementShift,
  WaterOperationalRecordPayload,
  WaterSystemType,
} from '../types/hse';

export const WASTEWATER_DEBIT_SUBCATEGORY = 'Rekap Debit Air Limbah';
export const CLEAN_WATER_RO_SUBCATEGORY = 'Air Bersih & RO (Reverse Osmosis)';
export const WATER_LAB_MEASUREMENT_SUBCATEGORY = 'Pengukuran & Uji Laboratorium Kualitas Air';

// Baku Mutu & Standar Operasional IPAL / Air Bersih / RO MHKN (PermenLHK P.68/2016 & Permenkes No. 2/2023)
export const IPAL_PERMIT_MAX_DEBIT_M3 = 180;
export const IPAL_PH_MIN = 6.0;
export const IPAL_PH_MAX = 9.0;
export const IPAL_TEMP_MAX_C = 38.0;

export const CLEAN_WATER_PH_MIN = 6.5;
export const CLEAN_WATER_PH_MAX = 8.5;
export const CLEAN_WATER_TDS_MAX_PPM = 300;
export const RO_HD_TDS_MAX_PPM = 10;
export const RO_GENERAL_TDS_MAX_PPM = 25;

export const WATER_SYSTEM_TYPES: WaterSystemType[] = [
  'Air Bersih PDAM / PAM Jaya',
  'Air Bersih Deep Well / GWT',
  'Instalasi RO Hemodialisa',
  'Instalasi RO CSSD & Laboratorium',
  'Instalasi RO Gizi / Kitchen & Umum',
];

export const WATER_EQUIPMENT_CONDITIONS: WaterEquipmentCondition[] = [
  'Normal / Optimal',
  'Perlu Perhatian / Backwash',
  'Gangguan / Perbaikan',
];

export const WATER_SHIFTS: WaterMeasurementShift[] = [
  'Harian (24 Jam)',
  'Pagi (08:00)',
  'Sore (16:00)',
  'Berkala / Mingguan',
];

export const IPAL_LOCATIONS: string[] = [
  'IPAL & TPS Limbah B3 Area Belakang',
  'Bak Inlet / Ekualisasi IPAL Basement',
  'Bak Outlet & Flowmeter IPAL (MHKN-IPAL-OUT-01)',
  'Grease Trap Dapur Utama & Kafetaria LG',
];

export const CLEAN_WATER_RO_LOCATIONS: string[] = [
  'Meter Induk PAM Jaya — Ruang Pompa Basement',
  'Ground Water Tank (GWT) & Booster Pump Basement',
  'Ruang Water Treatment RO Hemodialisa Lt. 4',
  'Ruang Instalasi RO CSSD & Laboratorium Basement',
  'Instalasi RO Kitchen / Gizi Lower Ground',
  'Roof Tank & Distribusi Air Bersih Lantai 10',
];

// === CLASSIFIERS ===
export function isWaterModuleRecord(record: HseRecord): boolean {
  return record.moduleId === 'ling_air_limbah';
}

export function isWastewaterDebitRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_air_limbah') return false;
  if (record.waterData?.kind === 'wastewater_debit') return true;
  if (record.waterData?.kind) return false;
  const sub = record.subCategory.toLowerCase();
  return sub.includes('debit') || sub.includes('limbah') || sub.includes('ipal');
}

export function isCleanWaterRoRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_air_limbah') return false;
  if (record.waterData?.kind === 'clean_water_ro') return true;
  if (record.waterData?.kind) return false;
  const sub = record.subCategory.toLowerCase();
  return sub.includes('bersih') || sub.includes('ro');
}

export function isWaterLabMeasurementRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_air_limbah') return false;
  if (record.waterData?.kind === 'water_lab_measurement') return true;
  if (record.waterData?.kind) return false;
  const sub = record.subCategory.toLowerCase();
  return sub.includes('pengukuran') || sub.includes('laboratorium') || sub.includes('uji lab');
}

// === PENGUKURAN UJI LABORATORIUM & STANDAR BAKU MUTU ===
export const WATER_LAB_CATEGORIES: WaterLabMeasurementCategory[] = [
  'Air Limbah Outlet IPAL (PermenLHK P.68/2016)',
  'Air Bersih / Air Minum (Permenkes No. 2/2023)',
  'Air RO Hemodialisa / Medis (Standar AAMI)',
];

export const WATER_LAB_REGULATION_REF: Record<WaterLabMeasurementCategory, string> = {
  'Air Limbah Outlet IPAL (PermenLHK P.68/2016)':
    'PermenLHK No. P.68/Menlhk/Setjen/Kum.1/8/2016 (Baku Mutu Air Limbah Domestik / Fasyankes)',
  'Air Bersih / Air Minum (Permenkes No. 2/2023)':
    'Permenkes RI No. 2 Tahun 2023 (Standar Baku Mutu Lingkungan Air Higiene Sanitasi & Air Minum)',
  'Air RO Hemodialisa / Medis (Standar AAMI)':
    'Standar AAMI / ISO 23500 & Pedoman Dialisis Kemenkes RI (Kualitas Air RO Hemodialisa)',
};

export interface WaterLabParameterSpec {
  key: string;
  label: string;
  unit: string;
  standardLabel: string;
  minAllowed?: number;
  maxAllowed?: number;
}

export const WATER_LAB_PARAMETER_TEMPLATES: Record<
  WaterLabMeasurementCategory,
  WaterLabParameterSpec[]
> = {
  'Air Limbah Outlet IPAL (PermenLHK P.68/2016)': [
    { key: 'ph', label: 'pH', unit: '-', standardLabel: '6,0 – 9,0', minAllowed: 6.0, maxAllowed: 9.0 },
    { key: 'suhu', label: 'Suhu', unit: '°C', standardLabel: '≤ 38 °C', maxAllowed: 38 },
    { key: 'bod', label: 'BOD₅ (Biochemical Oxygen Demand)', unit: 'mg/L', standardLabel: '≤ 30 mg/L', maxAllowed: 30 },
    { key: 'cod', label: 'COD (Chemical Oxygen Demand)', unit: 'mg/L', standardLabel: '≤ 100 mg/L', maxAllowed: 100 },
    { key: 'tss', label: 'TSS (Total Suspended Solids)', unit: 'mg/L', standardLabel: '≤ 30 mg/L', maxAllowed: 30 },
    { key: 'amonia', label: 'Amonia (NH₃-N)', unit: 'mg/L', standardLabel: '≤ 10 mg/L', maxAllowed: 10 },
    { key: 'minyak_lemak', label: 'Minyak & Lemak', unit: 'mg/L', standardLabel: '≤ 5 mg/L', maxAllowed: 5 },
    { key: 'coliform', label: 'Total Coliform', unit: 'Jml/100 mL', standardLabel: '≤ 3.000', maxAllowed: 3000 },
  ],
  'Air Bersih / Air Minum (Permenkes No. 2/2023)': [
    { key: 'ph', label: 'pH', unit: '-', standardLabel: '6,5 – 8,5', minAllowed: 6.5, maxAllowed: 8.5 },
    { key: 'tds', label: 'TDS (Zat Padat Terlarut)', unit: 'mg/L', standardLabel: '≤ 300 mg/L', maxAllowed: 300 },
    { key: 'kekeruhan', label: 'Kekeruhan', unit: 'NTU', standardLabel: '≤ 3 NTU', maxAllowed: 3 },
    { key: 'klorin', label: 'Sisa Klorin Bebas', unit: 'mg/L', standardLabel: '0,2 – 0,5 mg/L', minAllowed: 0.2, maxAllowed: 0.5 },
    { key: 'besi', label: 'Besi (Fe)', unit: 'mg/L', standardLabel: '≤ 0,2 mg/L', maxAllowed: 0.2 },
    { key: 'mangan', label: 'Mangan (Mn)', unit: 'mg/L', standardLabel: '≤ 0,1 mg/L', maxAllowed: 0.1 },
    { key: 'ecoli', label: 'E. coli / Coliform', unit: 'CFU/100 mL', standardLabel: '0 CFU/100 mL', maxAllowed: 0 },
  ],
  'Air RO Hemodialisa / Medis (Standar AAMI)': [
    { key: 'tds', label: 'TDS', unit: 'ppm', standardLabel: '≤ 10 ppm', maxAllowed: 10 },
    { key: 'konduktivitas', label: 'Konduktivitas', unit: 'µS/cm', standardLabel: '≤ 20 µS/cm', maxAllowed: 20 },
    { key: 'klorin_total', label: 'Klorin Total / Bebas', unit: 'mg/L', standardLabel: '≤ 0,1 mg/L', maxAllowed: 0.1 },
    { key: 'ph', label: 'pH', unit: '-', standardLabel: '6,0 – 8,0', minAllowed: 6.0, maxAllowed: 8.0 },
    { key: 'endotoksin', label: 'Endotoksin', unit: 'EU/mL', standardLabel: '≤ 0,25 EU/mL', maxAllowed: 0.25 },
    { key: 'tvc', label: 'Total Bakteri (TVC)', unit: 'CFU/mL', standardLabel: '≤ 100 CFU/mL', maxAllowed: 100 },
  ],
};

export function evaluateLabParameter(
  spec: WaterLabParameterSpec,
  measuredValue: number | null,
  note?: string
): WaterLabParameterResult {
  if (measuredValue === null || !Number.isFinite(measuredValue)) {
    return {
      ...spec,
      measuredValue: null,
      status: 'Belum Diuji',
      ...(note ? { note } : {}),
    };
  }
  const belowMin = spec.minAllowed !== undefined && measuredValue < spec.minAllowed;
  const aboveMax = spec.maxAllowed !== undefined && measuredValue > spec.maxAllowed;
  return {
    ...spec,
    measuredValue,
    status: belowMin || aboveMax ? 'Melebihi Baku Mutu' : 'Memenuhi',
    ...(note ? { note } : {}),
  };
}

export function createDefaultLabParameters(
  category: WaterLabMeasurementCategory
): WaterLabParameterResult[] {
  return WATER_LAB_PARAMETER_TEMPLATES[category].map((spec) =>
    evaluateLabParameter(spec, null)
  );
}

export interface LabMeasurementSummary {
  totalParams: number;
  measuredCount: number;
  compliantCount: number;
  exceededCount: number;
  compliancePct: number;
  overallPass: boolean;
}

export function summarizeLabMeasurement(
  params: WaterLabParameterResult[] = []
): LabMeasurementSummary {
  const totalParams = params.length;
  const measured = params.filter((p) => p.measuredValue !== null);
  const compliantCount = measured.filter((p) => p.status === 'Memenuhi').length;
  const exceededCount = measured.filter((p) => p.status === 'Melebihi Baku Mutu').length;
  const compliancePct =
    measured.length > 0 ? Math.round((compliantCount / measured.length) * 100) : 0;
  return {
    totalParams,
    measuredCount: measured.length,
    compliantCount,
    exceededCount,
    compliancePct,
    overallPass: measured.length > 0 && exceededCount === 0,
  };
}

export interface WaterUnifiedMonitoringRow {
  recordId: string;
  code: string;
  date: string;
  sourceKind: 'wastewater_debit' | 'clean_water_ro';
  sourceLabel: string;
  systemOrPoint: string;
  location: string;
  volumeSummary: string;
  qualitySummary: string;
  stabilityStatus: WaterEquipmentCondition;
  compliant: boolean;
  complianceLabel: string;
  issues: string[];
  recommendedLabCategory: WaterLabMeasurementCategory;
  pic: string;
}

export function buildWaterUnifiedMonitoringRows(
  records: HseRecord[]
): WaterUnifiedMonitoringRow[] {
  const rows: WaterUnifiedMonitoringRow[] = [];

  for (const rec of records) {
    if (isWastewaterDebitRecord(rec)) {
      const wd = rec.waterData;
      const outVal = wd?.outletDebitM3 ?? rec.numericValue ?? 0;
      const inVal = wd?.inletDebitM3;
      const maxP = wd?.maxPermitDebitM3 ?? rec.numericTarget ?? IPAL_PERMIT_MAX_DEBIT_M3;
      const utilPct = maxP > 0 ? Math.round((outVal / maxP) * 100) : 0;
      const evalRes = evaluateWastewaterCompliance(rec);

      let stability: WaterEquipmentCondition = 'Normal / Optimal';
      if (
        wd?.blowerCondition === 'Gangguan / Perbaikan' ||
        wd?.pumpCondition === 'Gangguan / Perbaikan' ||
        wd?.chlorinationCondition === 'Gangguan / Perbaikan'
      ) {
        stability = 'Gangguan / Perbaikan';
      } else if (
        wd?.blowerCondition === 'Perlu Perhatian / Backwash' ||
        wd?.pumpCondition === 'Perlu Perhatian / Backwash' ||
        wd?.chlorinationCondition === 'Perlu Perhatian / Backwash'
      ) {
        stability = 'Perlu Perhatian / Backwash';
      }

      rows.push({
        recordId: rec.id,
        code: rec.code,
        date: rec.date,
        sourceKind: 'wastewater_debit',
        sourceLabel: 'Rekap Debit IPAL',
        systemOrPoint: wd?.meterCode || 'MHKN-IPAL-OUT-01',
        location: rec.location,
        volumeSummary:
          inVal !== undefined
            ? `Inlet ${inVal} m³ · Outlet ${outVal} m³ (${utilPct}% izin)`
            : `Outlet ${outVal} m³ (${utilPct}% izin)`,
        qualitySummary: `pH Out ${wd?.phOutlet ?? rec.secondaryValue ?? '-'} · Suhu ${wd?.tempOutletC ?? '-'}°C · Cl₂ ${wd?.chlorineMgL ?? '-'} mg/L`,
        stabilityStatus: stability,
        compliant: evalRes.compliant,
        complianceLabel: evalRes.label,
        issues: evalRes.issues,
        recommendedLabCategory: 'Air Limbah Outlet IPAL (PermenLHK P.68/2016)',
        pic: rec.pic,
      });
    } else if (isCleanWaterRoRecord(rec)) {
      const wd = rec.waterData;
      const isRo = isRoSystemType(wd?.waterSystemType);
      const evalRes = evaluateCleanWaterRoCompliance(rec);

      rows.push({
        recordId: rec.id,
        code: rec.code,
        date: rec.date,
        sourceKind: 'clean_water_ro',
        sourceLabel: isRo ? 'Instalasi RO' : 'Air Bersih',
        systemOrPoint: wd?.waterSystemType || 'Air Bersih',
        location: rec.location,
        volumeSummary: isRo
          ? `Feed ${wd?.usageVolumeM3 ?? rec.numericValue ?? 0} m³ · Permeate ${wd?.roPermeateM3 ?? '-'} m³ (${wd?.roRecoveryPct ?? '-'}%)`
          : `Pemakaian ${wd?.usageVolumeM3 ?? rec.numericValue ?? 0} m³`,
        qualitySummary: `TDS ${wd?.tdsPpm ?? rec.secondaryValue ?? '-'} ppm · pH ${wd?.cleanWaterPh ?? '-'} · Cl₂ ${wd?.freeChlorineMgL ?? '-'} mg/L`,
        stabilityStatus: wd?.systemCondition || 'Normal / Optimal',
        compliant: evalRes.compliant,
        complianceLabel: evalRes.label,
        issues: evalRes.issues,
        recommendedLabCategory: isRo
          ? 'Air RO Hemodialisa / Medis (Standar AAMI)'
          : 'Air Bersih / Air Minum (Permenkes No. 2/2023)',
        pic: rec.pic,
      });
    }
  }

  return rows.sort((a, b) => b.date.localeCompare(a.date) || a.code.localeCompare(b.code));
}

export function isRoSystemType(systemType?: WaterSystemType): boolean {
  if (!systemType) return false;
  return systemType.toLowerCase().includes('ro');
}

// === EVALUATORS & ANALYTICS ===
export interface WaterComplianceEvaluation {
  compliant: boolean;
  label: string;
  issues: string[];
}

export function evaluateWastewaterCompliance(
  record: HseRecord
): WaterComplianceEvaluation {
  const wd = record.waterData;
  const outletDebit = wd?.outletDebitM3 ?? record.numericValue ?? 0;
  const maxPermit = wd?.maxPermitDebitM3 ?? record.numericTarget ?? IPAL_PERMIT_MAX_DEBIT_M3;
  const phOut = wd?.phOutlet ?? record.secondaryValue;
  const tempC = wd?.tempOutletC;
  const issues: string[] = [];

  if (outletDebit > maxPermit) {
    issues.push(`Debit outlet ${outletDebit} m³ melebihi izin ${maxPermit} m³/hari`);
  }
  if (phOut !== undefined && (phOut < IPAL_PH_MIN || phOut > IPAL_PH_MAX)) {
    issues.push(`pH outlet ${phOut} di luar baku mutu (${IPAL_PH_MIN}–${IPAL_PH_MAX})`);
  }
  if (tempC !== undefined && tempC > IPAL_TEMP_MAX_C) {
    issues.push(`Suhu outlet ${tempC}°C melebihi batas ${IPAL_TEMP_MAX_C}°C`);
  }
  if (
    wd?.blowerCondition === 'Gangguan / Perbaikan' ||
    wd?.pumpCondition === 'Gangguan / Perbaikan' ||
    wd?.chlorinationCondition === 'Gangguan / Perbaikan'
  ) {
    issues.push('Terdapat komponen mekanikal IPAL mengalami gangguan');
  }

  return {
    compliant: issues.length === 0,
    label: issues.length === 0 ? 'Memenuhi Baku Mutu' : 'Perlu Evaluasi / Deviasi',
    issues,
  };
}

export function evaluateCleanWaterRoCompliance(
  record: HseRecord
): WaterComplianceEvaluation {
  const wd = record.waterData;
  const isRo = isRoSystemType(wd?.waterSystemType);
  const isHd = wd?.waterSystemType === 'Instalasi RO Hemodialisa';
  const tds = wd?.tdsPpm ?? record.secondaryValue;
  const ph = wd?.cleanWaterPh;
  const maxTds = isHd
    ? RO_HD_TDS_MAX_PPM
    : isRo
      ? RO_GENERAL_TDS_MAX_PPM
      : CLEAN_WATER_TDS_MAX_PPM;
  const issues: string[] = [];

  if (tds !== undefined && tds > maxTds) {
    issues.push(`TDS ${tds} ppm melebihi ambang ${maxTds} ppm`);
  }
  if (!isRo && ph !== undefined && (ph < CLEAN_WATER_PH_MIN || ph > CLEAN_WATER_PH_MAX)) {
    issues.push(`pH ${ph} di luar rentang (${CLEAN_WATER_PH_MIN}–${CLEAN_WATER_PH_MAX})`);
  }
  if (isHd && wd?.freeChlorineMgL !== undefined && wd.freeChlorineMgL > 0.1) {
    issues.push(`Sisa klorin RO HD ${wd.freeChlorineMgL} mg/L (> 0,1 mg/L)`);
  }
  if (wd?.systemCondition === 'Gangguan / Perbaikan') {
    issues.push('Sistem mengalami gangguan operasional');
  }

  return {
    compliant: issues.length === 0,
    label: issues.length === 0 ? 'Memenuhi Standar' : 'Perlu Tindak Lanjut',
    issues,
  };
}

export interface WastewaterChartPoint {
  date: string;
  shortDate: string;
  inletM3: number;
  outletM3: number;
  maxPermitM3: number;
  phOutlet: number;
  utilizationPct: number;
}

export interface CleanWaterSystemBreakdown {
  systemType: WaterSystemType;
  shortLabel: string;
  totalVolumeM3: number;
  permeateM3: number;
  rejectM3: number;
  avgTdsPpm: number;
  recordCount: number;
}

export interface WaterOperationalSummary {
  wastewaterCount: number;
  totalInletM3: number;
  totalOutletM3: number;
  avgOutletM3: number;
  avgUtilizationPct: number;
  avgPhOutlet: number;
  wastewaterCompliantCount: number;
  cleanWaterRoCount: number;
  totalCleanWaterUsageM3: number;
  totalRoPermeateM3: number;
  totalRoRejectM3: number;
  avgRoRecoveryPct: number;
  cleanWaterCompliantCount: number;
  wastewaterToCleanRatioPct: number | null;
}

export function buildWastewaterChartSeries(records: HseRecord[]): WastewaterChartPoint[] {
  return records
    .filter(isWastewaterDebitRecord)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => {
      const wd = r.waterData;
      const outletM3 = round1(wd?.outletDebitM3 ?? r.numericValue ?? 0);
      const inletM3 = round1(wd?.inletDebitM3 ?? Math.round(outletM3 * 1.06 * 10) / 10);
      const maxPermitM3 = wd?.maxPermitDebitM3 ?? r.numericTarget ?? IPAL_PERMIT_MAX_DEBIT_M3;
      const phOutlet = round1(wd?.phOutlet ?? r.secondaryValue ?? 7.0);
      return {
        date: r.date,
        shortDate: r.date.slice(5),
        inletM3,
        outletM3,
        maxPermitM3,
        phOutlet,
        utilizationPct: maxPermitM3 > 0 ? Math.round((outletM3 / maxPermitM3) * 100) : 0,
      };
    });
}

export function buildCleanWaterSystemBreakdown(
  records: HseRecord[]
): CleanWaterSystemBreakdown[] {
  const cleanRecs = records.filter(isCleanWaterRoRecord);
  const byType = new Map<
    WaterSystemType,
    { vol: number; permeate: number; reject: number; tdsSum: number; tdsCount: number; count: number }
  >();

  for (const r of cleanRecs) {
    const sys: WaterSystemType =
      r.waterData?.waterSystemType ?? 'Air Bersih PDAM / PAM Jaya';
    const cur = byType.get(sys) ?? {
      vol: 0,
      permeate: 0,
      reject: 0,
      tdsSum: 0,
      tdsCount: 0,
      count: 0,
    };
    cur.vol += r.waterData?.usageVolumeM3 ?? r.numericValue ?? 0;
    cur.permeate += r.waterData?.roPermeateM3 ?? 0;
    cur.reject += r.waterData?.roRejectM3 ?? 0;
    const tds = r.waterData?.tdsPpm ?? r.secondaryValue;
    if (tds !== undefined && Number.isFinite(tds)) {
      cur.tdsSum += tds;
      cur.tdsCount += 1;
    }
    cur.count += 1;
    byType.set(sys, cur);
  }

  const shortMap: Record<WaterSystemType, string> = {
    'Air Bersih PDAM / PAM Jaya': 'PDAM / PAM Jaya',
    'Air Bersih Deep Well / GWT': 'Deep Well / GWT',
    'Instalasi RO Hemodialisa': 'RO Hemodialisa',
    'Instalasi RO CSSD & Laboratorium': 'RO CSSD & Lab',
    'Instalasi RO Gizi / Kitchen & Umum': 'RO Gizi / Kitchen',
  };

  return Array.from(byType.entries())
    .map(([systemType, d]) => ({
      systemType,
      shortLabel: shortMap[systemType] || systemType,
      totalVolumeM3: round1(d.vol),
      permeateM3: round1(d.permeate),
      rejectM3: round1(d.reject),
      avgTdsPpm: d.tdsCount > 0 ? round1(d.tdsSum / d.tdsCount) : 0,
      recordCount: d.count,
    }))
    .sort((a, b) => b.totalVolumeM3 - a.totalVolumeM3);
}

export function computeWaterOperationalSummary(
  records: HseRecord[]
): WaterOperationalSummary {
  const wwRecs = records.filter(isWastewaterDebitRecord);
  const cwRecs = records.filter(isCleanWaterRoRecord);

  let totalInletM3 = 0;
  let totalOutletM3 = 0;
  let phSum = 0;
  let phCount = 0;
  let utilSum = 0;
  let wwCompliant = 0;

  for (const r of wwRecs) {
    const wd = r.waterData;
    const out = wd?.outletDebitM3 ?? r.numericValue ?? 0;
    const inl = wd?.inletDebitM3 ?? out;
    const maxP = wd?.maxPermitDebitM3 ?? r.numericTarget ?? IPAL_PERMIT_MAX_DEBIT_M3;
    totalOutletM3 += out;
    totalInletM3 += inl;
    utilSum += maxP > 0 ? (out / maxP) * 100 : 0;
    const ph = wd?.phOutlet ?? r.secondaryValue;
    if (ph !== undefined && Number.isFinite(ph)) {
      phSum += ph;
      phCount += 1;
    }
    if (evaluateWastewaterCompliance(r).compliant) wwCompliant += 1;
  }

  let totalCleanUsage = 0;
  let totalRoPermeate = 0;
  let totalRoReject = 0;
  let recoverySum = 0;
  let recoveryCount = 0;
  let cwCompliant = 0;

  for (const r of cwRecs) {
    const wd = r.waterData;
    const isRo = isRoSystemType(wd?.waterSystemType);
    const vol = wd?.usageVolumeM3 ?? r.numericValue ?? 0;
    if (!isRo) {
      totalCleanUsage += vol;
    } else {
      const perm = wd?.roPermeateM3 ?? vol;
      const rej = wd?.roRejectM3 ?? 0;
      totalRoPermeate += perm;
      totalRoReject += rej;
      const recPct =
        wd?.roRecoveryPct ??
        (perm + rej > 0 ? Math.round((perm / (perm + rej)) * 100) : 0);
      if (recPct > 0) {
        recoverySum += recPct;
        recoveryCount += 1;
      }
    }
    if (evaluateCleanWaterRoCompliance(r).compliant) cwCompliant += 1;
  }

  const avgOutlet = wwRecs.length > 0 ? round1(totalOutletM3 / wwRecs.length) : 0;
  const avgCleanPerLog =
    cwRecs.filter((r) => !isRoSystemType(r.waterData?.waterSystemType)).length > 0
      ? totalCleanUsage /
        cwRecs.filter((r) => !isRoSystemType(r.waterData?.waterSystemType)).length
      : 0;

  return {
    wastewaterCount: wwRecs.length,
    totalInletM3: round1(totalInletM3),
    totalOutletM3: round1(totalOutletM3),
    avgOutletM3: avgOutlet,
    avgUtilizationPct: wwRecs.length > 0 ? Math.round(utilSum / wwRecs.length) : 0,
    avgPhOutlet: phCount > 0 ? round1(phSum / phCount) : 7.0,
    wastewaterCompliantCount: wwCompliant,
    cleanWaterRoCount: cwRecs.length,
    totalCleanWaterUsageM3: round1(totalCleanUsage),
    totalRoPermeateM3: round1(totalRoPermeate),
    totalRoRejectM3: round1(totalRoReject),
    avgRoRecoveryPct:
      recoveryCount > 0 ? Math.round(recoverySum / recoveryCount) : 0,
    cleanWaterCompliantCount: cwCompliant,
    wastewaterToCleanRatioPct:
      avgCleanPerLog > 0 ? Math.round((avgOutlet / avgCleanPerLog) * 100) : null,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// === OFFICIAL MHKN SEED DATA ===
// Preserves exact baseline hseAnalytics invariants:
// computeWaterLimbahTrend(records) => 3 points: 2026-11-10 (debitIpal=142), 2026-11-18 (debitIpal=149), 2026-11-26 (debitIpal=138, phOutlet=7.1).
// Zero 'Menunggu Verifikasi' records so pendingVerifications remains 9.
export function createInitialWaterManagementSubRecords(): HseRecord[] {
  const makeWastewater = (p: {
    id: string;
    code: string;
    date: string;
    location: string;
    meterCode: string;
    inletStandAwal: number;
    inletStandAkhir: number;
    outletStandAwal: number;
    outletStandAkhir: number;
    phInlet: number;
    phOutlet: number;
    tempOutletC: number;
    chlorineMgL: number;
    notes: string;
    pic: string;
    createdAt: string;
  }): HseRecord => {
    const inletDebitM3 = round1(p.inletStandAkhir - p.inletStandAwal);
    const outletDebitM3 = round1(p.outletStandAkhir - p.outletStandAwal);
    const waterData: WaterOperationalRecordPayload = {
      kind: 'wastewater_debit',
      shiftLabel: 'Harian (24 Jam)',
      meterCode: p.meterCode,
      inletStandAwal: p.inletStandAwal,
      inletStandAkhir: p.inletStandAkhir,
      inletDebitM3,
      outletStandAwal: p.outletStandAwal,
      outletStandAkhir: p.outletStandAkhir,
      outletDebitM3,
      maxPermitDebitM3: IPAL_PERMIT_MAX_DEBIT_M3,
      phInlet: p.phInlet,
      phOutlet: p.phOutlet,
      tempOutletC: p.tempOutletC,
      chlorineMgL: p.chlorineMgL,
      blowerCondition: 'Normal / Optimal',
      pumpCondition: 'Normal / Optimal',
      chlorinationCondition: 'Normal / Optimal',
    };
    return {
      id: p.id,
      code: p.code,
      moduleId: 'ling_air_limbah',
      branch: 'LINGKUNGAN',
      subCategory: WASTEWATER_DEBIT_SUBCATEGORY,
      title: `Swapantau Flowmeter Debit & pH Outlet IPAL (${p.meterCode})`,
      reportTitle: `Log Harian Debit Inlet & Outlet IPAL — ${p.date}`,
      location: p.location,
      date: p.date,
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: p.pic,
      assigneeUnit: 'FMSGA',
      numericValue: outletDebitM3,
      numericUnit: 'm³/hari',
      numericTarget: IPAL_PERMIT_MAX_DEBIT_M3,
      secondaryValue: p.phOutlet,
      secondaryLabel: 'pH Outlet',
      notes: p.notes,
      waterData,
      createdAt: p.createdAt,
      createdBy: p.pic,
    };
  };

  const makeCleanWaterRo = (p: {
    id: string;
    code: string;
    date: string;
    systemType: WaterSystemType;
    location: string;
    meterCode: string;
    meterStandAwal?: number;
    meterStandAkhir?: number;
    usageVolumeM3: number;
    roPermeateM3?: number;
    roRejectM3?: number;
    tdsPpm: number;
    conductivityUsCm?: number;
    cleanWaterPh: number;
    freeChlorineMgL: number;
    pressureBar?: number;
    condition: WaterEquipmentCondition;
    maintenanceNote: string;
    pic: string;
    status: HseRecord['status'];
  }): HseRecord => {
    const roRecoveryPct =
      p.roPermeateM3 !== undefined && p.roRejectM3 !== undefined && p.roPermeateM3 + p.roRejectM3 > 0
        ? Math.round((p.roPermeateM3 / (p.roPermeateM3 + p.roRejectM3)) * 100)
        : undefined;
    const waterData: WaterOperationalRecordPayload = {
      kind: 'clean_water_ro',
      shiftLabel: 'Harian (24 Jam)',
      meterCode: p.meterCode,
      waterSystemType: p.systemType,
      meterStandAwal: p.meterStandAwal,
      meterStandAkhir: p.meterStandAkhir,
      usageVolumeM3: p.usageVolumeM3,
      roPermeateM3: p.roPermeateM3,
      roRejectM3: p.roRejectM3,
      roRecoveryPct,
      tdsPpm: p.tdsPpm,
      conductivityUsCm: p.conductivityUsCm,
      cleanWaterPh: p.cleanWaterPh,
      freeChlorineMgL: p.freeChlorineMgL,
      pressureBar: p.pressureBar,
      systemCondition: p.condition,
      maintenanceNote: p.maintenanceNote,
    };
    return {
      id: p.id,
      code: p.code,
      moduleId: 'ling_air_limbah',
      branch: 'LINGKUNGAN',
      subCategory: CLEAN_WATER_RO_SUBCATEGORY,
      title: `Pemantauan ${p.systemType} (${p.meterCode})`,
      reportTitle: `Log Operasional ${p.systemType} — ${p.date}`,
      location: p.location,
      date: p.date,
      status: p.status,
      riskLevel: p.condition === 'Gangguan / Perbaikan' ? 'Tinggi' : 'Rendah',
      pic: p.pic,
      assigneeUnit: 'FMSGA',
      numericValue: p.usageVolumeM3,
      numericUnit: 'm³/hari',
      secondaryValue: p.tdsPpm,
      secondaryLabel: 'TDS (ppm)',
      notes: p.maintenanceNote,
      waterData,
      createdAt: `${p.date}T08:30:00.000Z`,
      createdBy: p.pic,
    };
  };

  const wastewaterRecords: HseRecord[] = [
    makeWastewater({
      id: 'rec-ipal-01',
      code: 'IPAL-2026-1110',
      date: '2026-11-10',
      location: 'IPAL & TPS Limbah B3 Area Belakang',
      meterCode: 'MHKN-IPAL-OUT-01',
      inletStandAwal: 48120,
      inletStandAkhir: 48271,
      outletStandAwal: 46310,
      outletStandAkhir: 46452,
      phInlet: 6.8,
      phOutlet: 7.2,
      tempOutletC: 28.4,
      chlorineMgL: 0.4,
      notes: 'Debit outlet 142 m³/hari (inlet 151 m³/hari), di bawah kapasitas izin 180 m³/hari dan pH netral.',
      pic: 'Rudi Hartono',
      createdAt: '2026-11-10T16:00:00.000Z',
    }),
    makeWastewater({
      id: 'rec-ipal-02',
      code: 'IPAL-2026-1118',
      date: '2026-11-18',
      location: 'IPAL & TPS Limbah B3 Area Belakang',
      meterCode: 'MHKN-IPAL-OUT-01',
      inletStandAwal: 49340,
      inletStandAkhir: 49498,
      outletStandAwal: 47450,
      outletStandAkhir: 47599,
      phInlet: 6.9,
      phOutlet: 7.3,
      tempOutletC: 28.9,
      chlorineMgL: 0.45,
      notes: 'Blower aerasi, pompa transfer, dan sistem klorinasi beroperasi normal. Debit outlet 149 m³/hari.',
      pic: 'Rudi Hartono',
      createdAt: '2026-11-18T16:00:00.000Z',
    }),
    makeWastewater({
      id: 'rec-ipal-03',
      code: 'IPAL-2026-1126',
      date: '2026-11-26',
      location: 'IPAL & TPS Limbah B3 Area Belakang',
      meterCode: 'MHKN-IPAL-OUT-01',
      inletStandAwal: 50520,
      inletStandAkhir: 50666,
      outletStandAwal: 48560,
      outletStandAkhir: 48698,
      phInlet: 6.7,
      phOutlet: 7.1,
      tempOutletC: 28.1,
      chlorineMgL: 0.38,
      notes: 'pH outlet 7,1 sesuai baku mutu lingkungan (6,0–9,0) dan debit outlet 138 m³/hari aman.',
      pic: 'Rudi Hartono',
      createdAt: '2026-11-26T09:00:00.000Z',
    }),
  ];

  const cleanWaterRoRecords: HseRecord[] = [
    makeCleanWaterRo({
      id: 'rec-air-cw-01',
      code: 'AIR-PAM-2026-1120',
      date: '2026-11-20',
      systemType: 'Air Bersih PDAM / PAM Jaya',
      location: 'Meter Induk PAM Jaya — Ruang Pompa Basement',
      meterCode: 'MHKN-PAM-IN-01',
      meterStandAwal: 82410,
      meterStandAkhir: 82584,
      usageVolumeM3: 174,
      tdsPpm: 148,
      cleanWaterPh: 7.2,
      freeChlorineMgL: 0.35,
      pressureBar: 3.4,
      condition: 'Normal / Optimal',
      maintenanceNote: 'Suplai PAM Jaya stabil, level GWT 88%, sisa klorin sesuai Permenkes (0,2–0,5 mg/L).',
      pic: 'Teknisi Engineering — Agung',
      status: 'Sesuai',
    }),
    makeCleanWaterRo({
      id: 'rec-air-cw-02',
      code: 'AIR-GWT-2026-1124',
      date: '2026-11-24',
      systemType: 'Air Bersih Deep Well / GWT',
      location: 'Ground Water Tank (GWT) & Booster Pump Basement',
      meterCode: 'MHKN-GWT-BP-01',
      meterStandAwal: 31205,
      meterStandAkhir: 31243,
      usageVolumeM3: 38,
      tdsPpm: 192,
      cleanWaterPh: 7.4,
      freeChlorineMgL: 0.3,
      pressureBar: 4.1,
      condition: 'Normal / Optimal',
      maintenanceNote: 'Sand filter & carbon filter sudah backwash rutin; pompa booster beroperasi bergantian otomatis.',
      pic: 'Teknisi Engineering — Agung',
      status: 'Sesuai',
    }),
    makeCleanWaterRo({
      id: 'rec-air-ro-01',
      code: 'AIR-ROHD-2026-1125',
      date: '2026-11-25',
      systemType: 'Instalasi RO Hemodialisa',
      location: 'Ruang Water Treatment RO Hemodialisa Lt. 4',
      meterCode: 'MHKN-RO-HD-01',
      usageVolumeM3: 12.5,
      roPermeateM3: 9.2,
      roRejectM3: 3.3,
      tdsPpm: 2.4,
      conductivityUsCm: 4.8,
      cleanWaterPh: 6.9,
      freeChlorineMgL: 0.0,
      pressureBar: 8.6,
      condition: 'Normal / Optimal',
      maintenanceNote: 'Kualitas air RO HD memenuhi standar AAMI (TDS 2,4 ppm, konduktivitas 4,8 µS/cm, bebas klorin 0,0 mg/L).',
      pic: 'Rudi Hartono',
      status: 'Sesuai',
    }),
    makeCleanWaterRo({
      id: 'rec-air-ro-02',
      code: 'AIR-ROCS-2026-1126',
      date: '2026-11-26',
      systemType: 'Instalasi RO CSSD & Laboratorium',
      location: 'Ruang Instalasi RO CSSD & Laboratorium Basement',
      meterCode: 'MHKN-RO-CSSD-01',
      usageVolumeM3: 8.4,
      roPermeateM3: 6.1,
      roRejectM3: 2.3,
      tdsPpm: 4.1,
      conductivityUsCm: 8.2,
      cleanWaterPh: 7.0,
      freeChlorineMgL: 0.0,
      pressureBar: 7.9,
      condition: 'Perlu Perhatian / Backwash',
      maintenanceNote: 'Pre-filter cartridge 5 mikron dijadwalkan penggantian akhir pekan; kualitas permeate masih memenuhi syarat.',
      pic: 'Rudi Hartono',
      status: 'Selesai',
    }),
    makeCleanWaterRo({
      id: 'rec-air-ro-03',
      code: 'AIR-ROGZ-2026-1126',
      date: '2026-11-26',
      systemType: 'Instalasi RO Gizi / Kitchen & Umum',
      location: 'Instalasi RO Kitchen / Gizi Lower Ground',
      meterCode: 'MHKN-RO-GIZI-01',
      usageVolumeM3: 6.2,
      roPermeateM3: 4.5,
      roRejectM3: 1.7,
      tdsPpm: 11.5,
      conductivityUsCm: 21.0,
      cleanWaterPh: 7.1,
      freeChlorineMgL: 0.02,
      pressureBar: 6.5,
      condition: 'Normal / Optimal',
      maintenanceNote: 'Air minum & pengolahan makanan dapur utama layak konsumsi; lampu UV sterilisasi aktif normal.',
      pic: 'Teknisi Engineering — Agung',
      status: 'Sesuai',
    }),
  ];

  const makeLabMeasurement = (p: {
    id: string;
    code: string;
    date: string;
    category: WaterLabMeasurementCategory;
    samplingPoint: string;
    labName: string;
    certificateNumber: string;
    values: Record<string, number>;
    conclusion: string;
    correctiveActionPlan?: string;
    pic: string;
    status: HseRecord['status'];
  }): HseRecord => {
    const labParameters = WATER_LAB_PARAMETER_TEMPLATES[p.category].map((spec) =>
      evaluateLabParameter(spec, p.values[spec.key] ?? null)
    );
    const sum = summarizeLabMeasurement(labParameters);
    const waterData: WaterOperationalRecordPayload = {
      kind: 'water_lab_measurement',
      measurementCategory: p.category,
      labName: p.labName,
      certificateNumber: p.certificateNumber,
      samplingPoint: p.samplingPoint,
      regulationRef: WATER_LAB_REGULATION_REF[p.category],
      labParameters,
      evaluationConclusion: p.conclusion,
      correctiveActionPlan: p.correctiveActionPlan,
    };
    return {
      id: p.id,
      code: p.code,
      moduleId: 'ling_air_limbah',
      branch: 'LINGKUNGAN',
      subCategory: WATER_LAB_MEASUREMENT_SUBCATEGORY,
      title: `Hasil Uji Lab ${p.category.split(' (')[0]} — ${p.samplingPoint}`,
      reportTitle: `Laporan Hasil Uji Lab Kualitas Air (${p.certificateNumber})`,
      location: p.samplingPoint,
      date: p.date,
      status: p.status,
      riskLevel: sum.overallPass ? 'Rendah' : 'Tinggi',
      pic: p.pic,
      assigneeUnit: 'FMSGA',
      numericValue: sum.compliancePct,
      numericTarget: 100,
      numericUnit: '%',
      secondaryValue: sum.compliantCount,
      secondaryLabel: 'Parameter Memenuhi',
      documentRef: p.certificateNumber,
      notes: p.conclusion,
      waterData,
      createdAt: `${p.date}T11:00:00.000Z`,
      createdBy: p.pic,
    };
  };

  const labMeasurementRecords: HseRecord[] = [
    makeLabMeasurement({
      id: 'rec-air-lab-01',
      code: 'LAB-IPAL-2026-11',
      date: '2026-11-24',
      category: 'Air Limbah Outlet IPAL (PermenLHK P.68/2016)',
      samplingPoint: 'Bak Outlet IPAL (MHKN-IPAL-OUT-01)',
      labName: 'PT Unilab Perdana (Lab Terakreditasi KAN LP-195-IDN)',
      certificateNumber: 'LHU/UP/2026/11-4821',
      values: {
        ph: 7.2,
        suhu: 28.3,
        bod: 14.2,
        cod: 42.5,
        tss: 11.0,
        amonia: 2.1,
        minyak_lemak: 1.2,
        coliform: 480,
      },
      conclusion:
        'Seluruh 8 parameter uji laboratorium outlet IPAL (pH, Suhu, BOD, COD, TSS, Amonia, Minyak & Lemak, Total Coliform) memenuhi baku mutu PermenLHK P.68/2016 (100% patuh).',
      pic: 'Rudi Hartono',
      status: 'Selesai',
    }),
    makeLabMeasurement({
      id: 'rec-air-lab-02',
      code: 'LAB-AB-2026-11',
      date: '2026-11-21',
      category: 'Air Bersih / Air Minum (Permenkes No. 2/2023)',
      samplingPoint: 'Ground Water Tank (GWT) & Titik Distribusi Gizi',
      labName: 'Balai Besar Lab Kesmas Jakarta (KAN)',
      certificateNumber: 'LHU/BBLK/2026/11-2094',
      values: {
        ph: 7.3,
        tds: 156,
        kekeruhan: 0.8,
        klorin: 0.34,
        besi: 0.04,
        mangan: 0.02,
        ecoli: 0,
      },
      conclusion:
        'Kualitas air bersih rumah sakit memenuhi seluruh standar fisika, kimia, dan mikrobiologi Permenkes No. 2 Tahun 2023 (E. coli 0 CFU/100 mL).',
      pic: 'Rudi Hartono',
      status: 'Sesuai',
    }),
    makeLabMeasurement({
      id: 'rec-air-lab-03',
      code: 'LAB-ROHD-2026-11',
      date: '2026-11-22',
      category: 'Air RO Hemodialisa / Medis (Standar AAMI)',
      samplingPoint: 'Ruang Water Treatment RO Hemodialisa Lt. 4',
      labName: 'PT Saraswanti Indo Genetech (KAN)',
      certificateNumber: 'LHU/SIG/2026/11-7712',
      values: {
        tds: 2.2,
        konduktivitas: 4.5,
        klorin_total: 0.0,
        ph: 6.9,
        endotoksin: 0.05,
        tvc: 12,
      },
      conclusion:
        'Air produk RO Hemodialisa memenuhi standar AAMI/ISO 23500 untuk seluruh parameter kimia & mikrobiologi (Endotoksin 0,05 EU/mL, TVC 12 CFU/mL, bebas klorin).',
      pic: 'Rudi Hartono',
      status: 'Sesuai',
    }),
  ];

  return [...wastewaterRecords, ...cleanWaterRoRecords, ...labMeasurementRecords];
}

