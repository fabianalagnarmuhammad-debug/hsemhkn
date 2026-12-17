import type {
  AparExpiryNotificationStage,
  AparUnit,
  RealtimeNotification,
  RiskLevel,
} from '../types/hse';

export type AparExpiryTier =
  | 'EXPIRED'
  | 'KRITIS_30'
  | 'PERINGATAN_90'
  | 'MENDATANG_12M'
  | 'SAFE'
  | 'UNKNOWN';

export interface AparExpiryEvaluation {
  unit: AparUnit;
  expDateObj: Date | null;
  daysRemaining: number | null;
  tier: AparExpiryTier;
  isWithin3Months: boolean;
  isWithin6Months: boolean;
  isWithin12Months: boolean;
  countdownLabel: string;
  actionLabel: string;
  formattedExp: string;
  waveKey: string;
  waveLabel: string;
}

export interface ExpiryWavePoint {
  waveKey: string;
  waveLabel: string;
  count: number;
  powder: number;
  co2: number;
  waterSpray: number;
  isWithin3Months: boolean;
  isExpired: boolean;
  earliestDays: number;
}

export interface AparExpiryHorizonSummary {
  referenceDate: Date;
  cutoff3Months: Date;
  cutoff6Months: Date;
  total: number;
  expiredCount: number;
  critical30Count: number;
  warning90Count: number;
  within3MonthsCount: number;
  within6MonthsCount: number;
  upcoming12mCount: number;
  safeCount: number;
  unknownCount: number;
  evaluations: AparExpiryEvaluation[];
  within3MonthsItems: AparExpiryEvaluation[];
  within6MonthsItems: AparExpiryEvaluation[];
  within12MonthsItems: AparExpiryEvaluation[];
  waveChartData: ExpiryWavePoint[];
  nearestUpcomingWave: {
    waveLabel: string;
    formattedDate: string;
    daysRemaining: number;
    count: number;
    floors: string[];
  } | null;
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 0,
  januari: 0,
  january: 0,
  feb: 1,
  februari: 1,
  february: 1,
  mar: 2,
  maret: 2,
  march: 2,
  apr: 3,
  april: 3,
  mei: 4,
  may: 4,
  jun: 5,
  juni: 5,
  june: 5,
  jul: 6,
  juli: 6,
  july: 6,
  agu: 7,
  ags: 7,
  agustus: 7,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  okt: 9,
  oktober: 9,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  des: 11,
  desember: 11,
  dec: 11,
  december: 11,
};

const INDO_SHORT_MONTHS = [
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

const ENG_SHORT_MONTHS = [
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

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toStartOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function normalizeYear(rawYear: number): number {
  if (rawYear < 100) {
    return rawYear >= 70 ? 1900 + rawYear : 2000 + rawYear;
  }
  return rawYear;
}

/**
 * Parses APAR expiry date formats found in Mayapada Hospital Kuningan spreadsheets & PDFs:
 * - "27-Feb-28", "02-Jun-2027", "15-Mei-26", "10 Agu 2027"
 * - "02/06/2027", "27/02/26", "02-06-2027"
 * - "2027-06-02" (ISO)
 */
export function parseAparExpDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  // 1. ISO YYYY-MM-DD
  const isoMatch = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const dt = new Date(year, month, day);
    if (dt.getFullYear() === year && dt.getMonth() === month && dt.getDate() === day) {
      return dt;
    }
    return null;
  }

  // 2. DD/MM/YYYY or DD/MM/YY or DD-MM-YYYY
  const dmyNumMatch = cleaned.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (dmyNumMatch) {
    const day = Number(dmyNumMatch[1]);
    const month = Number(dmyNumMatch[2]) - 1;
    const year = normalizeYear(Number(dmyNumMatch[3]));
    const dt = new Date(year, month, day);
    if (dt.getFullYear() === year && dt.getMonth() === month && dt.getDate() === day) {
      return dt;
    }
    return null;
  }

  // 3. DD-MMM-YY / DD MMM YYYY / DD-MMMM-YYYY (Indo & English)
  const dmyTextMatch = cleaned.match(/^(\d{1,2})[\s/-]+([A-Za-z]+)[\s/-]+(\d{2,4})$/);
  if (dmyTextMatch) {
    const day = Number(dmyTextMatch[1]);
    const monthKey = dmyTextMatch[2].toLowerCase();
    const month = MONTH_NAME_MAP[monthKey];
    const year = normalizeYear(Number(dmyTextMatch[3]));
    if (month !== undefined) {
      const dt = new Date(year, month, day);
      if (dt.getFullYear() === year && dt.getMonth() === month && dt.getDate() === day) {
        return dt;
      }
    }
    return null;
  }

  return null;
}

export function formatIndoDateShort(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mmm = INDO_SHORT_MONTHS[date.getMonth()] ?? 'Jan';
  return `${dd} ${mmm} ${date.getFullYear()}`;
}

export function formatTodayRefillDates(referenceDate: Date = new Date()): {
  refillDate: string;
  expDate: string;
} {
  const today = toStartOfDay(referenceDate);
  const dd = String(today.getDate()).padStart(2, '0');
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const yyyy = today.getFullYear();
  const refillDate = `${dd}/${mm}/${yyyy}`;

  const exp = new Date(today.getFullYear() + 2, today.getMonth(), today.getDate());
  const expDd = String(exp.getDate()).padStart(2, '0');
  const expMmm = ENG_SHORT_MONTHS[exp.getMonth()] ?? 'Feb';
  const expYy = String(exp.getFullYear()).slice(-2);
  return {
    refillDate,
    expDate: `${expDd}-${expMmm}-${expYy}`,
  };
}

export function formatDaysCountdown(daysRemaining: number): string {
  if (daysRemaining < 0) {
    return `Lewat ${Math.abs(daysRemaining)} hari`;
  }
  if (daysRemaining === 0) {
    return 'Kedaluwarsa hari ini';
  }
  if (daysRemaining <= 90) {
    return `${daysRemaining} hari lagi`;
  }
  const months = Math.round(daysRemaining / 30);
  if (months < 12) {
    return `±${months} bln (${daysRemaining} hr)`;
  }
  const years = (daysRemaining / 365).toFixed(1).replace('.', ',');
  return `±${years} thn (${daysRemaining} hr)`;
}

export function evaluateAparExpiry(
  unit: AparUnit,
  referenceDate: Date = new Date()
): AparExpiryEvaluation {
  const refDay = toStartOfDay(referenceDate);
  const expDateObj = parseAparExpDate(unit.expDate);

  if (!expDateObj) {
    return {
      unit,
      expDateObj: null,
      daysRemaining: null,
      tier: 'UNKNOWN',
      isWithin3Months: false,
      isWithin6Months: false,
      isWithin12Months: false,
      countdownLabel: 'Format tanggal belum terbaca',
      actionLabel: 'Periksa format EXP',
      formattedExp: unit.expDate || '—',
      waveKey: '9999-99',
      waveLabel: 'Lainnya',
    };
  }

  const daysRemaining = Math.round((toStartOfDay(expDateObj).getTime() - refDay.getTime()) / MS_PER_DAY);
  const waveKey = `${expDateObj.getFullYear()}-${String(expDateObj.getMonth() + 1).padStart(2, '0')}`;
  const waveLabel = `${INDO_SHORT_MONTHS[expDateObj.getMonth()]} ${expDateObj.getFullYear()}`;
  const formattedExp = formatIndoDateShort(expDateObj);

  let tier: AparExpiryTier;
  let actionLabel: string;
  if (daysRemaining < 0) {
    tier = 'EXPIRED';
    actionLabel = 'Sudah Kedaluwarsa · Isi Ulang Segera';
  } else if (daysRemaining <= 30) {
    tier = 'KRITIS_30';
    actionLabel = '≤ 30 Hari · Prioritas Isi Ulang';
  } else if (daysRemaining <= 90) {
    tier = 'PERINGATAN_90';
    actionLabel = '1–3 Bulan · Jadwalkan Isi Ulang';
  } else if (daysRemaining <= 365) {
    tier = 'MENDATANG_12M';
    actionLabel = '3–12 Bulan · Pantauan Berkala';
  } else {
    tier = 'SAFE';
    actionLabel = '> 12 Bulan · Masa Berlaku Aman';
  }

  return {
    unit,
    expDateObj,
    daysRemaining,
    tier,
    isWithin3Months: daysRemaining <= 90,
    isWithin6Months: daysRemaining <= 180,
    isWithin12Months: daysRemaining <= 365,
    countdownLabel: formatDaysCountdown(daysRemaining),
    actionLabel,
    formattedExp,
    waveKey,
    waveLabel,
  };
}

export function buildExpiryHorizonSummary(
  units: AparUnit[],
  referenceDate: Date = new Date()
): AparExpiryHorizonSummary {
  const refDay = toStartOfDay(referenceDate);
  const cutoff3Months = new Date(refDay.getTime() + 90 * MS_PER_DAY);
  const cutoff6Months = new Date(refDay.getTime() + 180 * MS_PER_DAY);

  const evaluations = units
    .map((u) => evaluateAparExpiry(u, refDay))
    .sort((a, b) => {
      const da = a.daysRemaining ?? Number.MAX_SAFE_INTEGER;
      const db = b.daysRemaining ?? Number.MAX_SAFE_INTEGER;
      if (da !== db) return da - db;
      return a.unit.no - b.unit.no;
    });

  let expiredCount = 0;
  let critical30Count = 0;
  let warning90Count = 0;
  let upcoming12mCount = 0;
  let safeCount = 0;
  let unknownCount = 0;

  const waveMap = new Map<string, ExpiryWavePoint>();

  for (const ev of evaluations) {
    if (ev.tier === 'EXPIRED') expiredCount++;
    else if (ev.tier === 'CRITICAL_30') critical30Count++;
    else if (ev.tier === 'WARNING_90') warning90Count++;
    else if (ev.tier === 'UPCOMING_12M') upcoming12mCount++;
    else if (ev.tier === 'SAFE') safeCount++;
    else unknownCount++;

    if (ev.expDateObj && ev.daysRemaining !== null) {
      const existing = waveMap.get(ev.waveKey);
      if (existing) {
        existing.count += 1;
        if (ev.unit.jenis === 'POWDER') existing.powder += 1;
        else if (ev.unit.jenis === 'CO2') existing.co2 += 1;
        else existing.waterSpray += 1;
        existing.earliestDays = Math.min(existing.earliestDays, ev.daysRemaining);
        existing.isWithin3Months = existing.isWithin3Months || ev.isWithin3Months;
        existing.isExpired = existing.isExpired || ev.tier === 'EXPIRED';
      } else {
        waveMap.set(ev.waveKey, {
          waveKey: ev.waveKey,
          waveLabel: ev.waveLabel,
          count: 1,
          powder: ev.unit.jenis === 'POWDER' ? 1 : 0,
          co2: ev.unit.jenis === 'CO2' ? 1 : 0,
          waterSpray: ev.unit.jenis === 'WATER SPRAY' ? 1 : 0,
          isWithin3Months: ev.isWithin3Months,
          isExpired: ev.tier === 'EXPIRED',
          earliestDays: ev.daysRemaining,
        });
      }
    }
  }

  const within3MonthsItems = evaluations.filter((e) => e.isWithin3Months);
  const within6MonthsItems = evaluations.filter((e) => e.isWithin6Months);
  const within12MonthsItems = evaluations.filter((e) => e.isWithin12Months);

  const waveChartData = Array.from(waveMap.values()).sort((a, b) =>
    a.waveKey.localeCompare(b.waveKey)
  );

  // Determine the nearest upcoming batch (even if > 90 days away) so HSE always sees the next refill wave
  const validDated = evaluations.filter((e) => e.expDateObj !== null && e.daysRemaining !== null);
  let nearestUpcomingWave: AparExpiryHorizonSummary['nearestUpcomingWave'] = null;
  if (validDated.length > 0) {
    const first = validDated[0];
    const sameWave = validDated.filter((e) => e.waveKey === first.waveKey);
    const floors = Array.from(new Set(sameWave.map((e) => e.unit.lantai)));
    nearestUpcomingWave = {
      waveLabel: first.waveLabel,
      formattedDate: first.formattedExp,
      daysRemaining: first.daysRemaining!,
      count: sameWave.length,
      floors,
    };
  }

  return {
    referenceDate: refDay,
    cutoff3Months,
    cutoff6Months,
    total: units.length,
    expiredCount,
    critical30Count,
    warning90Count,
    within3MonthsCount: within3MonthsItems.length,
    within6MonthsCount: within6MonthsItems.length,
    upcoming12mCount,
    safeCount,
    unknownCount,
    evaluations,
    within3MonthsItems,
    within6MonthsItems,
    within12MonthsItems,
    waveChartData,
    nearestUpcomingWave,
  };
}

export interface AparExpiryNotificationEvaluation {
  unit: AparUnit;
  daysRemaining: number;
  expDateIso: string;
  formattedExp: string;
  stage: AparExpiryNotificationStage;
  stageLabel: string;
  frequencyLabel: string;
  scheduleKey: string;
  severity: RiskLevel;
  title: string;
  message: string;
}

function toIsoDateKey(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Evaluates whether an APAR unit should notify Admin based on the hospital cadence:
 * - > 60 hari: aman, tidak ada notifikasi
 * - 31–60 hari (2 bulan sebelum): 1 notifikasi awal (TWO_MONTHS_BEFORE)
 * - 8–30 hari (1 bulan sebelum & mingguan di bulan kadaluarsa): notifikasi setiap minggu (EXPIRY_MONTH_WEEKLY)
 * - 0–7 hari (minggu kadaluarsa): notifikasi setiap hari (EXPIRY_WEEK_DAILY)
 * - < 0 hari (sudah kadaluarsa): notifikasi harian mendesak sampai APAR diperbarui (EXPIRED_DAILY)
 */
export function evaluateAparExpiryNotification(
  unit: AparUnit,
  referenceDate: Date = new Date()
): AparExpiryNotificationEvaluation | null {
  const refDay = toStartOfDay(referenceDate);
  const expDateObj = parseAparExpDate(unit.expDate);
  if (!expDateObj) return null;

  const expDay = toStartOfDay(expDateObj);
  const daysRemaining = Math.round((expDay.getTime() - refDay.getTime()) / MS_PER_DAY);
  if (daysRemaining > 60) return null;

  const expDateIso = toIsoDateKey(expDay);
  const refDateIso = toIsoDateKey(refDay);
  const formattedExp = formatIndoDateShort(expDay);

  let stage: AparExpiryNotificationStage;
  let stageLabel: string;
  let frequencyLabel: string;
  let scheduleKey: string;
  let severity: RiskLevel;
  let title: string;
  let message: string;

  if (daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining);
    stage = 'EXPIRED_DAILY';
    stageLabel = 'Sudah Kadaluarsa';
    frequencyLabel = 'Harian (Sudah Kadaluarsa)';
    scheduleKey = `${unit.id}|${expDateIso}|kedaluwarsa-${refDateIso}`;
    severity = 'Kritis';
    title = `APAR ${unit.nomor} Sudah Kadaluarsa (${overdueDays} hari lewat)`;
    message = `${unit.posisi} (${unit.lantai}) · ${unit.jenis} ${unit.kapasitasKg} kg kadaluarsa pada ${formattedExp}. Lakukan pengisian ulang & perbarui Tanggal Kedaluwarsa APAR agar notifikasi dihentikan.`;
  } else if (daysRemaining <= 7) {
    stage = 'EXPIRY_WEEK_DAILY';
    stageLabel = daysRemaining === 0 ? 'Kadaluarsa Hari Ini' : 'Minggu Kadaluarsa (Harian)';
    frequencyLabel = 'Harian di Minggu Kadaluarsa';
    scheduleKey = `${unit.id}|${expDateIso}|DAY-${daysRemaining}`;
    severity = 'Kritis';
    title =
      daysRemaining === 0
        ? `APAR ${unit.nomor} Kadaluarsa Hari Ini`
        : `Pengingat Harian APAR ${unit.nomor} (H-${daysRemaining})`;
    message = `${unit.posisi} (${unit.lantai}) · ${unit.jenis} ${unit.kapasitasKg} kg akan kadaluarsa pada ${formattedExp} (${daysRemaining === 0 ? 'hari ini' : `${daysRemaining} hari lagi`}). Segera update data isi ulang/Tanggal Kedaluwarsa APAR untuk menghentikan notifikasi.`;
  } else if (daysRemaining <= 30) {
    const weekSlot = Math.ceil(daysRemaining / 7);
    const isOneMonthMark = daysRemaining >= 28;
    stage = 'EXPIRY_MONTH_WEEKLY';
    stageLabel = isOneMonthMark ? '1 Bulan Sebelum Kadaluarsa' : 'Bulan Kadaluarsa (Mingguan)';
    frequencyLabel = 'Mingguan di Bulan Kadaluarsa';
    scheduleKey = `${unit.id}|${expDateIso}|1M-W${weekSlot}`;
    severity = 'Tinggi';
    title = isOneMonthMark
      ? `APAR ${unit.nomor} Akan Kadaluarsa 1 Bulan Lagi (${daysRemaining} hari)`
      : `Pengingat Mingguan APAR ${unit.nomor} (${daysRemaining} hari lagi)`;
    message = `${unit.posisi} (${unit.lantai}) · ${unit.jenis} ${unit.kapasitasKg} kg kadaluarsa ${formattedExp}. Notifikasi dikirim mingguan sepanjang bulan kadaluarsa hingga Admin melakukan update APAR.`;
  } else {
    stage = 'TWO_MONTHS_BEFORE';
    stageLabel = '2 Bulan Sebelum Kadaluarsa';
    frequencyLabel = 'Pengingat 2 Bulan Sebelum';
    scheduleKey = `${unit.id}|${expDateIso}|2M`;
    severity = 'Sedang';
    title = `Pengingat 2 Bulan: APAR ${unit.nomor} (${daysRemaining} hari lagi)`;
    message = `${unit.posisi} (${unit.lantai}) · ${unit.jenis} ${unit.kapasitasKg} kg akan kadaluarsa pada ${formattedExp}. Jadwalkan pengisian ulang dan update tanggal APAR agar notifikasi berhenti.`;
  }

  return {
    unit,
    daysRemaining,
    expDateIso,
    formattedExp,
    stage,
    stageLabel,
    frequencyLabel,
    scheduleKey,
    severity,
    title,
    message,
  };
}

export interface SyncAparNotificationsResult {
  notifications: RealtimeNotification[];
  added: RealtimeNotification[];
  removedCount: number;
  changed: boolean;
}

/**
 * Synchronizes active APAR expiry notifications against current APAR units and date:
 * - Generates new Admin alerts when a unit enters 2-month, 1-month/weekly, daily-week, or expired windows
 * - Preserves read state within the same cadence window (scheduleKey)
 * - Automatically removes notifications once an APAR is updated (new Exp Date > 60 days) or deleted
 */
export function syncAparExpiryNotificationList(
  units: AparUnit[],
  existingNotifications: RealtimeNotification[],
  referenceDate: Date = new Date()
): SyncAparNotificationsResult {
  const nonApar = existingNotifications.filter((n) => n.type !== 'apar:expiry');
  const existingApar = existingNotifications.filter((n) => n.type === 'apar:expiry');
  const existingByKey = new Map<string, RealtimeNotification>();
  for (const notif of existingApar) {
    if (notif.aparScheduleKey) {
      existingByKey.set(notif.aparScheduleKey, notif);
    }
  }

  const activeAlerts = units
    .map((u) => evaluateAparExpiryNotification(u, referenceDate))
    .filter((ev): ev is AparExpiryNotificationEvaluation => ev !== null)
    .sort((a, b) => a.daysRemaining - b.daysRemaining || a.unit.no - b.unit.no);

  const nextAparNotifications: RealtimeNotification[] = [];
  const added: RealtimeNotification[] = [];
  const nowIso = referenceDate.toISOString();

  for (const alert of activeAlerts) {
    const existing = existingByKey.get(alert.scheduleKey);
    if (existing) {
      nextAparNotifications.push({
        ...existing,
        title: alert.title,
        message: alert.message,
        severity: alert.severity,
        aparNomor: alert.unit.nomor,
        aparExpDate: alert.unit.expDate,
        aparStage: alert.stage,
        aparFrequencyLabel: alert.frequencyLabel,
      });
    } else {
      const fresh: RealtimeNotification = {
        id: `notif-apar-${alert.unit.id}-${alert.stage.toLowerCase()}-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        type: 'apar:expiry',
        title: alert.title,
        message: alert.message,
        severity: alert.severity,
        moduleId: 'k3_proteksi_kebakaran',
        aparUnitId: alert.unit.id,
        aparNomor: alert.unit.nomor,
        aparExpDate: alert.unit.expDate,
        aparStage: alert.stage,
        aparScheduleKey: alert.scheduleKey,
        aparFrequencyLabel: alert.frequencyLabel,
        recipients: ['ADMIN'],
        createdAt: nowIso,
        readBy: [],
      };
      nextAparNotifications.push(fresh);
      added.push(fresh);
    }
  }

  const nextKeys = new Set(nextAparNotifications.map((n) => n.aparScheduleKey));
  let removedCount = 0;
  for (const old of existingApar) {
    if (!old.aparScheduleKey || !nextKeys.has(old.aparScheduleKey)) {
      removedCount++;
    }
  }

  const changed = added.length > 0 || removedCount > 0;
  const merged = [...nextAparNotifications, ...nonApar].slice(0, 120);

  return {
    notifications: merged,
    added,
    removedCount,
    changed,
  };
}
