import type {
  ChecklistItem,
  HseRecord,
  LimbahB3ActivityStage,
  LimbahB3RecordPayload,
  LimbahB3StorageCondition,
  LimbahB3WasteCategory,
} from '../types/hse';

export type LimbahB3ChecklistGroup =
  | 'Pemilahan Wadah / Kantong Kuning / Kotak Pengaman Benda Tajam'
  | 'Pelabelan Simbol B3'
  | 'Kondisi Ruang TPS Limbah B3'
  | 'Kelengkapan Dokumen Manifes / Buku Catatan';

export const LIMBAH_B3_CHECKLIST_GROUPS: LimbahB3ChecklistGroup[] = [
  'Pemilahan Wadah / Kantong Kuning / Kotak Pengaman Benda Tajam',
  'Pelabelan Simbol B3',
  'Kondisi Ruang TPS Limbah B3',
  'Kelengkapan Dokumen Manifes / Buku Catatan',
];

export interface LimbahB3ChecklistTemplateItem {
  id: string;
  group: LimbahB3ChecklistGroup;
  shortLabel: string;
  label: string;
  criterion: string;
}

export const LIMBAH_B3_CHECKLIST_TEMPLATE: LimbahB3ChecklistTemplateItem[] = [
  {
    id: 'lb3-1',
    group: 'Pemilahan Wadah / Kantong Kuning / Kotak Pengaman Benda Tajam',
    shortLabel: 'Kantong Kuning Infeksius',
    label:
      'Pemilahan limbah infeksius ke dalam kantong plastik kuning kuat, anti bocor, dan terikat rapat (maks. 3/4 penuh)',
    criterion: 'Tidak tercampur dengan sampah domestik/plastik hitam',
  },
  {
    id: 'lb3-2',
    group: 'Pemilahan Wadah / Kantong Kuning / Kotak Pengaman Benda Tajam',
    shortLabel: 'Kotak Pengaman Benda Tajam Benda Tajam',
    label:
      'Limbah benda tajam (jarum, spuit, ampul, bisturi) dibuang ke Kotak Pengaman Benda Tajam tahan tusuk dan tidak melebihi garis batas 3/4',
    criterion: 'Kotak Pengaman Benda Tajam tertutup aman, tidak ada jarum menonjol atau menutup kembali',
  },
  {
    id: 'lb3-3',
    group: 'Pemilahan Wadah / Kantong Kuning / Kotak Pengaman Benda Tajam',
    shortLabel: 'Wadah & Pedal Tertutup',
    label:
      'Wadah/tempat sampah Limbah B3 di unit berpenutup rapat, menggunakan pedal injak, bersih, dan terpisah dari non-B3',
    criterion: 'Kondisi wadah utuh, tidak retak, dan mudah didesinfeksi',
  },
  {
    id: 'lb3-4',
    group: 'Pelabelan Simbol B3',
    shortLabel: 'Simbol B3 Terpasang Jelas',
    label:
      'Simbol B3 sesuai karakteristik limbah (Infeksius, Beracun, Korosif, Mudah Menyala) terpasang jelas pada wadah dan kemasan',
    criterion: 'Simbol PermenLH 14/2013 terbaca jelas dan tidak pudar',
  },
  {
    id: 'lb3-5',
    group: 'Pelabelan Simbol B3',
    shortLabel: 'Label Identitas Kemasan',
    label:
      'Label identitas kemasan memuat nama unit penghasil, jenis & kode limbah B3, tanggal timbulan, dan berat hasil penimbangan',
    criterion: 'Setiap kemasan masuk TPS memiliki label penelusuran lengkap',
  },
  {
    id: 'lb3-6',
    group: 'Kondisi Ruang TPS Limbah B3',
    shortLabel: 'Kebersihan & Keamanan TPS',
    label:
      'Ruang TPS Limbah B3 bersih, kedap air, berventilasi baik, terkunci aman, berpenerangan cukup, dan bebas vektor/hama',
    criterion: 'Akses terbatas petugas berwenang dan saluran ceceran terkendali',
  },
  {
    id: 'lb3-7',
    group: 'Kondisi Ruang TPS Limbah B3',
    shortLabel: 'Suhu Penyimpanan Dingin & K3 TPS',
    label:
      'Suhu Penyimpanan Dingin / ruang simpan TPS terjaga sesuai standar serta tersedia Kit Penanganan Tumpahan B3, APAR aktif, dan APD petugas lengkap',
    criterion: 'Thermometer terkalibrasi, penyimpanan dingin ≤ 4°C, alat tanggap darurat siap pakai',
  },
  {
    id: 'lb3-8',
    group: 'Kondisi Ruang TPS Limbah B3',
    shortLabel: 'Penataan & Masa Simpan TPS',
    label:
      'Penataan kemasan Limbah B3 rapi di atas palet/rak berdasarkan jenis limbah dan seluruh batch mematuhi batas masa simpan maksimal',
    criterion: 'Sistem FIFO berjalan dan tidak ada limbah melewati masa simpan PermenLHK P.56/2015',
  },
  {
    id: 'lb3-9',
    group: 'Kelengkapan Dokumen Manifes / Buku Catatan',
    shortLabel: 'Buku Catatan & Neraca Limbah B3',
    label:
      'Buku Catatan harian pencatatan timbulan masuk/keluar TPS serta Neraca Limbah B3 terisi lengkap, akurat, dan mutakhir',
    criterion: 'Berat masuk, saldo TPS, dan berat keluar selaras dengan hasil timbangan',
  },
  {
    id: 'lb3-10',
    group: 'Kelengkapan Dokumen Manifes / Buku Catatan',
    shortLabel: 'Manifest Festronik & Izin Vendor',
    label:
      'Dokumen Manifest Elektronik (Festronik KLHK), Berita Acara Pengangkutan, dan salinan izin pihak ketiga berizin terarsip lengkap',
    criterion: 'Manifest Festronik terverifikasi sesuai tanggal & volume pengangkutan',
  },
];

export const LIMBAH_B3_WASTE_CATEGORIES: Array<{
  category: LimbahB3WasteCategory;
  code: string;
  defaultMaxDaysCold: number;
  defaultMaxDaysRoom: number;
}> = [
  {
    category: 'Infeksius (A337-1)',
    code: 'A337-1',
    defaultMaxDaysCold: 90,
    defaultMaxDaysRoom: 2,
  },
  {
    category: 'Benda Tajam / Kotak Pengaman Benda Tajam (337-1)',
    code: 'A337-1',
    defaultMaxDaysCold: 90,
    defaultMaxDaysRoom: 2,
  },
  {
    category: 'Farmasi Kadaluarsa (A337-2)',
    code: 'A337-2',
    defaultMaxDaysCold: 90,
    defaultMaxDaysRoom: 90,
  },
  {
    category: 'Bahan Kimia / Reagen Lab (A337-3)',
    code: 'A337-3',
    defaultMaxDaysCold: 90,
    defaultMaxDaysRoom: 90,
  },
  {
    category: 'Sitotoksik (A337-1)',
    code: 'A337-1',
    defaultMaxDaysCold: 90,
    defaultMaxDaysRoom: 2,
  },
  {
    category: 'Oli Bekas / Aki / Lampu TL (B105d / B107d)',
    code: 'B105d / B107d',
    defaultMaxDaysCold: 180,
    defaultMaxDaysRoom: 180,
  },
];

export const LIMBAH_B3_STORAGE_CONDITIONS: LimbahB3StorageCondition[] = [
  'Penyimpanan Dingin (≤ 0°C / 2–8°C)',
  'Ruang TPS Suhu Ruang (< 25°C)',
  'TPS B3 Non-Medis / Tertutup',
];

export const LIMBAH_B3_ACTIVITY_STAGES: LimbahB3ActivityStage[] = [
  'Tersimpan di TPS B3',
  'Siap Diangkut',
  'Sudah Diangkut Pihak Ketiga',
];

export const LIMBAH_B3_SOURCE_UNITS: string[] = [
  'IGD',
  'Kamar Operasi (OK)',
  'ICU / NICU / PICU',
  'Laboratorium Patologi Klinik',
  'Hemodialisa (HD)',
  'Rawat Inap Lt. 5–8',
  'Poliklinik Rawat Jalan Lt. 2–3',
  'Farmasi Sentral',
  'Radiologi & Cathlab',
  'TPS Limbah B3 Area Belakang',
  'Engineering / Genset & Utility',
];

export const LIMBAH_B3_TRANSPORTERS: Array<{
  name: string;
  permitNo: string;
}> = [
  {
    name: 'PT Jasa Medivest',
    permitNo: 'SK.823/Menlhk/Setjen/PLB.3/10/2023',
  },
  {
    name: 'PT Wastec International',
    permitNo: 'SK.412/Menlhk/Setjen/PLB.3/06/2023',
  },
  {
    name: 'PT Arah Environmental Indonesia',
    permitNo: 'SK.519/Menlhk/Setjen/PLB.3/08/2023',
  },
];

export const LIMBAH_B3_SHIFTS = [
  'Shift Pagi (07.00–14.00)',
  'Shift Siang (14.00–21.00)',
  'Shift Malam (21.00–07.00)',
] as const;

export function getWasteCodeForCategory(category?: LimbahB3WasteCategory): string {
  const found = LIMBAH_B3_WASTE_CATEGORIES.find((c) => c.category === category);
  return found?.code ?? 'A337-1';
}

export function getRecommendedMaxStorageDays(
  category: LimbahB3WasteCategory,
  condition: LimbahB3StorageCondition
): number {
  const found = LIMBAH_B3_WASTE_CATEGORIES.find((c) => c.category === category);
  if (!found) return condition.startsWith('Cold Storage') ? 90 : 2;
  return condition.startsWith('Cold Storage')
    ? found.defaultMaxDaysCold
    : found.defaultMaxDaysRoom;
}

export function createDefaultLimbahB3Checklist(): ChecklistItem[] {
  return LIMBAH_B3_CHECKLIST_TEMPLATE.map((item) => ({
    id: item.id,
    label: item.label,
    checked: true,
    note: '',
  }));
}

export function isLimbahB3ChecklistRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_limbah_b3') return false;
  if (record.b3WasteData?.kind === 'lb3_checklist') return true;
  if (record.subCategory === 'lb3_checklist') return true;
  return false;
}

export function isLimbahB3MonitoringRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_limbah_b3') return false;
  return !isLimbahB3ChecklistRecord(record);
}

export function resolveLimbahB3Data(record: HseRecord): LimbahB3RecordPayload {
  if (record.b3WasteData) return record.b3WasteData;
  if (isLimbahB3ChecklistRecord(record)) {
    return {
      kind: 'lb3_checklist',
      inspectionArea: record.location,
      checklistShift: record.documentRef || LIMBAH_B3_SHIFTS[0],
    };
  }
  const volume = typeof record.numericValue === 'number' ? record.numericValue : 0;
  return {
    kind: 'lb3_monitoring',
    sourceUnit: record.location,
    wasteCategory: 'Infeksius (A337-1)',
    wasteCode: 'A337-1',
    generationKg: volume,
    storedInTpsKg: 0,
    storageDate: record.date,
    maxStorageDays: 90,
    storageCondition: 'Penyimpanan Dingin (≤ 0°C / 2–8°C)',
    tpsTempC: 4,
    activityStage: 'Sudah Diangkut Pihak Ketiga',
    transportedKg: volume,
    transportDate: record.date,
    transporterName: 'PT Jasa Medivest',
    manifestNumber: record.documentRef || record.code,
  };
}

export type StorageLimitState =
  | 'Aman'
  | 'Mendekati Batas'
  | 'Melewati Batas'
  | 'Sudah Diangkut';

export interface StorageLimitEvaluation {
  state: StorageLimitState;
  daysStored: number;
  maxStorageDays: number;
  remainingDays: number;
  label: string;
}

function diffDaysIso(startIso: string, endIso: string): number {
  const start = new Date(`${startIso}T00:00:00Z`).getTime();
  const end = new Date(`${endIso}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, Math.floor((end - start) / 86_400_000));
}

export function evaluateLimbahB3StorageLimit(
  record: HseRecord,
  referenceDateIso: string = new Date().toISOString().slice(0, 10)
): StorageLimitEvaluation {
  const data = resolveLimbahB3Data(record);
  const maxDays = Math.max(1, data.maxStorageDays ?? 2);
  const startIso = data.storageDate || record.date;

  if (data.activityStage === 'Sudah Diangkut Pihak Ketiga') {
    const daysStored = data.transportDate
      ? diffDaysIso(startIso, data.transportDate)
      : 0;
    return {
      state: 'Sudah Diangkut',
      daysStored,
      maxStorageDays: maxDays,
      remainingDays: Math.max(0, maxDays - daysStored),
      label: `Terangkut (${daysStored}/${maxDays} hr)`,
    };
  }

  const daysStored = diffDaysIso(startIso, referenceDateIso);
  const remainingDays = maxDays - daysStored;

  if (remainingDays < 0) {
    return {
      state: 'Melewati Batas',
      daysStored,
      maxStorageDays: maxDays,
      remainingDays,
      label: `Lewat ${Math.abs(remainingDays)} hari (${daysStored}/${maxDays} hr)`,
    };
  }

  const warningThreshold = maxDays <= 7 ? 1 : Math.min(10, Math.ceil(maxDays * 0.2));
  if (remainingDays <= warningThreshold) {
    return {
      state: 'Mendekati Batas',
      daysStored,
      maxStorageDays: maxDays,
      remainingDays,
      label: `Sisa ${remainingDays} hari (${daysStored}/${maxDays} hr)`,
    };
  }

  return {
    state: 'Aman',
    daysStored,
    maxStorageDays: maxDays,
    remainingDays,
    label: `Aman · Sisa ${remainingDays} hr (${daysStored}/${maxDays} hr)`,
  };
}

export function computeLimbahB3ChecklistCompliance(checklist?: ChecklistItem[]): {
  passed: number;
  total: number;
  percent: number;
  findings: ChecklistItem[];
  groupScores: Array<{
    group: LimbahB3ChecklistGroup;
    passed: number;
    total: number;
    percent: number;
  }>;
} {
  const items = checklist && checklist.length > 0 ? checklist : [];
  const total = items.length;
  const passed = items.filter((i) => i.checked).length;
  const percent = total > 0 ? Math.round((passed / total) * 100) : 0;
  const findings = items.filter((i) => !i.checked);

  const templateGroupById = new Map(
    LIMBAH_B3_CHECKLIST_TEMPLATE.map((t) => [t.id, t.group])
  );

  const groupScores = LIMBAH_B3_CHECKLIST_GROUPS.map((group) => {
    const groupItems = items.filter(
      (item) => templateGroupById.get(item.id) === group
    );
    const gTotal = groupItems.length;
    const gPassed = groupItems.filter((i) => i.checked).length;
    return {
      group,
      passed: gPassed,
      total: gTotal,
      percent: gTotal > 0 ? Math.round((gPassed / gTotal) * 100) : 100,
    };
  });

  return { passed, total, percent, findings, groupScores };
}

export interface LimbahB3TransporterSummary {
  transporterName: string;
  permitNo: string;
  tripCount: number;
  totalTransportedKg: number;
  latestTransportDate: string;
  manifestNumbers: string[];
}

export interface LimbahB3Summary {
  monitoringCount: number;
  checklistCount: number;
  totalGenerationKg: number;
  currentStoredTpsKg: number;
  totalTransportedKg: number;
  manifestCount: number;
  uniqueSourceUnits: number;
  avgTpsTempC: number | null;
  safeStorageCount: number;
  nearLimitStorageCount: number;
  overdueStorageCount: number;
  avgChecklistCompliancePct: number;
  checklistFindingsCount: number;
  categoryBreakdown: Array<{
    category: string;
    shortName: string;
    timbulanKg: number;
    terangkutKg: number;
    tersimpanKg: number;
  }>;
  transporterSummaries: LimbahB3TransporterSummary[];
}

export function computeLimbahB3Summary(
  records: HseRecord[],
  referenceDateIso: string = new Date().toISOString().slice(0, 10)
): LimbahB3Summary {
  const moduleRecords = records.filter((r) => r.moduleId === 'ling_limbah_b3');
  const monitoringRecords = moduleRecords.filter(isLimbahB3MonitoringRecord);
  const checklistRecords = moduleRecords.filter(isLimbahB3ChecklistRecord);

  let totalGenerationKg = 0;
  let currentStoredTpsKg = 0;
  let totalTransportedKg = 0;
  let manifestCount = 0;
  const sourceUnits = new Set<string>();
  const temps: number[] = [];
  let safeStorageCount = 0;
  let nearLimitStorageCount = 0;
  let overdueStorageCount = 0;

  const categoryMap = new Map<
    string,
    { timbulanKg: number; terangkutKg: number; tersimpanKg: number }
  >();
  const transporterMap = new Map<string, LimbahB3TransporterSummary>();

  for (const rec of monitoringRecords) {
    const data = resolveLimbahB3Data(rec);
    const gen = Number(data.generationKg) || 0;
    const stored =
      data.activityStage === 'Sudah Diangkut Pihak Ketiga'
        ? 0
        : Number(data.storedInTpsKg ?? gen) || 0;
    const transported =
      data.activityStage === 'Sudah Diangkut Pihak Ketiga'
        ? Number(data.transportedKg ?? gen) || 0
        : Number(data.transportedKg) || 0;

    totalGenerationKg += gen;
    currentStoredTpsKg += stored;
    totalTransportedKg += transported;

    if (data.sourceUnit) sourceUnits.add(data.sourceUnit);
    if (typeof data.tpsTempC === 'number' && Number.isFinite(data.tpsTempC)) {
      temps.push(data.tpsTempC);
    }

    const storageEval = evaluateLimbahB3StorageLimit(rec, referenceDateIso);
    if (storageEval.state === 'Aman') safeStorageCount += 1;
    else if (storageEval.state === 'Mendekati Batas') nearLimitStorageCount += 1;
    else if (storageEval.state === 'Melewati Batas') overdueStorageCount += 1;

    const catKey = data.wasteCategory || 'Infeksius (A337-1)';
    const catAcc = categoryMap.get(catKey) ?? {
      timbulanKg: 0,
      terangkutKg: 0,
      tersimpanKg: 0,
    };
    catAcc.timbulanKg += gen;
    catAcc.terangkutKg += transported;
    catAcc.tersimpanKg += stored;
    categoryMap.set(catKey, catAcc);

    if (data.manifestNumber?.trim()) {
      manifestCount += 1;
    }

    if (data.transporterName?.trim() && transported > 0) {
      const tName = data.transporterName.trim();
      const tDate = data.transportDate || rec.date;
      const existing = transporterMap.get(tName);
      if (existing) {
        existing.tripCount += 1;
        existing.totalTransportedKg =
          Math.round((existing.totalTransportedKg + transported) * 10) / 10;
        if (tDate > existing.latestTransportDate) {
          existing.latestTransportDate = tDate;
        }
        if (
          data.manifestNumber?.trim() &&
          !existing.manifestNumbers.includes(data.manifestNumber.trim())
        ) {
          existing.manifestNumbers.push(data.manifestNumber.trim());
        }
      } else {
        transporterMap.set(tName, {
          transporterName: tName,
          permitNo:
            data.transporterPermitNo?.trim() ||
            LIMBAH_B3_TRANSPORTERS.find((t) => t.name === tName)?.permitNo ||
            'Izin Pengangkut & Pengolah KLHK',
          tripCount: 1,
          totalTransportedKg: Math.round(transported * 10) / 10,
          latestTransportDate: tDate,
          manifestNumbers: data.manifestNumber?.trim()
            ? [data.manifestNumber.trim()]
            : [],
        });
      }
    }
  }

  const checklistScores = checklistRecords.map((r) => {
    const comp = computeLimbahB3ChecklistCompliance(r.checklist);
    return comp.total > 0
      ? comp.percent
      : typeof r.numericValue === 'number'
        ? r.numericValue
        : 100;
  });
  const avgChecklistCompliancePct =
    checklistScores.length > 0
      ? Math.round(
          checklistScores.reduce((acc, v) => acc + v, 0) / checklistScores.length
        )
      : 0;

  const checklistFindingsCount = checklistRecords.reduce(
    (acc, r) =>
      acc + (r.checklist ? r.checklist.filter((c) => !c.checked).length : 0),
    0
  );

  const categoryBreakdown = Array.from(categoryMap.entries()).map(
    ([category, vals]) => ({
      category,
      shortName: category.split(' (')[0],
      timbulanKg: Math.round(vals.timbulanKg * 10) / 10,
      terangkutKg: Math.round(vals.terangkutKg * 10) / 10,
      tersimpanKg: Math.round(vals.tersimpanKg * 10) / 10,
    })
  );

  return {
    monitoringCount: monitoringRecords.length,
    checklistCount: checklistRecords.length,
    totalGenerationKg: Math.round(totalGenerationKg * 10) / 10,
    currentStoredTpsKg: Math.round(currentStoredTpsKg * 10) / 10,
    totalTransportedKg: Math.round(totalTransportedKg * 10) / 10,
    manifestCount,
    uniqueSourceUnits: sourceUnits.size,
    avgTpsTempC:
      temps.length > 0
        ? Math.round((temps.reduce((a, b) => a + b, 0) / temps.length) * 10) / 10
        : null,
    safeStorageCount,
    nearLimitStorageCount,
    overdueStorageCount,
    avgChecklistCompliancePct,
    checklistFindingsCount,
    categoryBreakdown,
    transporterSummaries: Array.from(transporterMap.values()).sort(
      (a, b) => b.totalTransportedKg - a.totalTransportedKg
    ),
  };
}

export function createInitialLimbahB3SeedRecords(): HseRecord[] {
  return [
    {
      id: 'rec-lb3-01',
      code: 'LB3-2026-11',
      moduleId: 'ling_limbah_b3',
      branch: 'LINGKUNGAN',
      subCategory: 'lb3_pemantauan',
      flowDetail: 'Lingkungan → Limbah B3 → Pemantauan',
      title: 'Pengangkutan Limbah B3 Medis & Manifest Festronik — TPS Limbah B3',
      reportTitle: 'Rekap Neraca TPS Limbah B3 & Festronik November 2026',
      location: 'TPS Limbah B3 Area Belakang',
      date: '2026-11-25',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Rudi Hartono',
      assigneeUnit: 'FMSGA',
      numericValue: 1840,
      numericUnit: 'Kg',
      documentRef: 'FEST-2026-MHKN-1125',
      b3WasteData: {
        kind: 'lb3_monitoring',
        sourceUnit: 'TPS Limbah B3 Area Belakang',
        wasteCategory: 'Infeksius (A337-1)',
        wasteCode: 'A337-1',
        generationKg: 1840,
        storedInTpsKg: 0,
        storageDate: '2026-11-18',
        maxStorageDays: 90,
        storageCondition: 'Penyimpanan Dingin (≤ 0°C / 2–8°C)',
        tpsTempC: 3.5,
        activityStage: 'Sudah Diangkut Pihak Ketiga',
        transportedKg: 1840,
        transportDate: '2026-11-25',
        transporterName: 'PT Jasa Medivest',
        transporterPermitNo: 'SK.823/Menlhk/Setjen/PLB.3/10/2023',
        manifestNumber: 'FEST-2026-MHKN-1125',
      },
      notes:
        'Suhu penyimpanan dingin TPS terjaga 3,5°C, pengangkutan rutin ke PT Jasa Medivest selesai dan seluruh manifest Festronik terverifikasi.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-11-25T17:15:00.000Z',
      verificationNote: 'Manifest Festronik sesuai timbangan TPS.',
      createdAt: '2026-11-25T16:00:00.000Z',
      createdBy: 'Rudi Hartono',
    },
    {
      id: 'rec-lb3-02',
      code: 'LB3-2026-12A',
      moduleId: 'ling_limbah_b3',
      branch: 'LINGKUNGAN',
      subCategory: 'lb3_pemantauan',
      flowDetail: 'Lingkungan → Limbah B3 → Pemantauan',
      title: 'Timbulan Harian & Penyimpanan TPS — IGD & Kamar Operasi (OK)',
      reportTitle: 'Pemantauan Timbulan Limbah Infeksius IGD & OK',
      location: 'TPS Limbah B3 — Penyimpanan Dingin #1',
      date: '2026-12-03',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'FMSGA',
      numericValue: 68.5,
      numericUnit: 'Kg',
      b3WasteData: {
        kind: 'lb3_monitoring',
        sourceUnit: 'Kamar Operasi (OK)',
        wasteCategory: 'Infeksius (A337-1)',
        wasteCode: 'A337-1',
        generationKg: 68.5,
        storedInTpsKg: 68.5,
        storageDate: '2026-12-03',
        maxStorageDays: 90,
        storageCondition: 'Penyimpanan Dingin (≤ 0°C / 2–8°C)',
        tpsTempC: 2.8,
        activityStage: 'Tersimpan di TPS B3',
        transportedKg: 0,
      },
      notes:
        'Timbulan harian limbah infeksius OK & IGD sudah ditimbang, terlabel lengkap, dan disimpan di Penyimpanan Dingin #1 pada suhu 2,8°C.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-12-03T18:00:00.000Z',
      verificationNote: 'Masa simpan aman dalam penyimpanan dingin.',
      createdAt: '2026-12-03T16:30:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-lb3-03',
      code: 'LB3-2026-12B',
      moduleId: 'ling_limbah_b3',
      branch: 'LINGKUNGAN',
      subCategory: 'lb3_pemantauan',
      flowDetail: 'Lingkungan → Limbah B3 → Pemantauan',
      title: 'Penyimpanan Kotak Pengaman Benda Tajam Benda Tajam — IGD & Hemodialisa',
      reportTitle: 'Pemantauan Masa Simpan Kotak Pengaman Benda Tajam Benda Tajam',
      location: 'TPS Limbah B3 — Rak Benda Tajam',
      date: '2026-12-04',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Rudi Hartono',
      assigneeUnit: 'FMSGA',
      numericValue: 34.2,
      numericUnit: 'Kg',
      b3WasteData: {
        kind: 'lb3_monitoring',
        sourceUnit: 'Hemodialisa (HD)',
        wasteCategory: 'Benda Tajam / Kotak Pengaman Benda Tajam (337-1)',
        wasteCode: 'A337-1',
        generationKg: 34.2,
        storedInTpsKg: 34.2,
        storageDate: '2026-12-04',
        maxStorageDays: 2,
        storageCondition: 'Ruang TPS Suhu Ruang (< 25°C)',
        tpsTempC: 22.0,
        activityStage: 'Siap Diangkut',
        transportedKg: 0,
        transporterName: 'PT Jasa Medivest',
        transporterPermitNo: 'SK.823/Menlhk/Setjen/PLB.3/10/2023',
      },
      notes:
        'Disimpan pada ruang TPS suhu ruang (batas maksimal 2 hari). Jadwal penjemputan PT Jasa Medivest dikonfirmasi besok pagi.',
      createdAt: '2026-12-04T14:20:00.000Z',
      createdBy: 'Rudi Hartono',
    },
    {
      id: 'rec-lb3-04',
      code: 'LB3-2026-12C',
      moduleId: 'ling_limbah_b3',
      branch: 'LINGKUNGAN',
      subCategory: 'lb3_pemantauan',
      flowDetail: 'Lingkungan → Limbah B3 → Pemantauan',
      title: 'Penyimpanan Limbah Farmasi & Reagen — Farmasi Sentral & Lab',
      reportTitle: 'Pemantauan Penyimpanan Limbah Farmasi & Kimia TPS B3',
      location: 'TPS Limbah B3 — Zona Farmasi & Kimia',
      date: '2026-11-29',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'FMSGA',
      numericValue: 21.6,
      numericUnit: 'Kg',
      b3WasteData: {
        kind: 'lb3_monitoring',
        sourceUnit: 'Farmasi Sentral',
        wasteCategory: 'Farmasi Kadaluarsa (A337-2)',
        wasteCode: 'A337-2',
        generationKg: 21.6,
        storedInTpsKg: 21.6,
        storageDate: '2026-11-29',
        maxStorageDays: 90,
        storageCondition: 'TPS B3 Non-Medis / Tertutup',
        tpsTempC: 21.5,
        activityStage: 'Tersimpan di TPS B3',
        transportedKg: 0,
      },
      notes:
        'Obat kadaluarsa dan kemasan reagen dikemas dalam drum tertutup berlabel simbol beracun di atas palet sekunder.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-11-30T09:00:00.000Z',
      verificationNote: 'Tercatat dalam neraca TPS B3.',
      createdAt: '2026-11-29T15:10:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-lb3-05',
      code: 'LB3-2026-11B',
      moduleId: 'ling_limbah_b3',
      branch: 'LINGKUNGAN',
      subCategory: 'lb3_pemantauan',
      flowDetail: 'Lingkungan → Limbah B3 → Pemantauan',
      title: 'Pengangkutan Limbah Kimia Lab & Oli Bekas — PT Wastec International',
      reportTitle: 'Rekap Pengangkutan Limbah B3 Non-Infeksius & Festronik',
      location: 'TPS Limbah B3 Area Belakang',
      date: '2026-11-20',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Rudi Hartono',
      assigneeUnit: 'FMSGA',
      numericValue: 118.4,
      numericUnit: 'Kg',
      documentRef: 'FEST-2026-MHKN-1120',
      b3WasteData: {
        kind: 'lb3_monitoring',
        sourceUnit: 'Laboratorium Patologi Klinik',
        wasteCategory: 'Bahan Kimia / Reagen Lab (A337-3)',
        wasteCode: 'A337-3',
        generationKg: 118.4,
        storedInTpsKg: 0,
        storageDate: '2026-11-05',
        maxStorageDays: 90,
        storageCondition: 'TPS B3 Non-Medis / Tertutup',
        tpsTempC: 23.0,
        activityStage: 'Sudah Diangkut Pihak Ketiga',
        transportedKg: 118.4,
        transportDate: '2026-11-20',
        transporterName: 'PT Wastec International',
        transporterPermitNo: 'SK.412/Menlhk/Setjen/PLB.3/06/2023',
        manifestNumber: 'FEST-2026-MHKN-1120',
      },
      notes:
        'Pengangkutan reagen laboratorium bekas oleh PT Wastec International selesai sesuai Manifest Festronik & Berita Acara Serah Terima.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-11-21T10:15:00.000Z',
      verificationNote: 'Arsip Festronik dan BAST lengkap.',
      createdAt: '2026-11-20T14:00:00.000Z',
      createdBy: 'Rudi Hartono',
    },
    {
      id: 'rec-lb3-chk-01',
      code: 'CHK-LB3-2026-01',
      moduleId: 'ling_limbah_b3',
      branch: 'LINGKUNGAN',
      subCategory: 'lb3_checklist',
      flowDetail: 'Lingkungan → Limbah B3 → Daftar Periksa',
      title: 'Daftar Periksa Pengelolaan Limbah B3 — TPS Limbah B3 Area Belakang',
      reportTitle: 'Daftar Periksa Inspeksi Rutin TPS Limbah B3 MHKN',
      location: 'TPS Limbah B3 Area Belakang',
      date: '2026-12-03',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Shift Pagi (07.00–14.00)',
      checklist: LIMBAH_B3_CHECKLIST_TEMPLATE.map((t) => ({
        id: t.id,
        label: t.label,
        checked: true,
      })),
      b3WasteData: {
        kind: 'lb3_checklist',
        inspectionArea: 'TPS Limbah B3 Area Belakang',
        checklistShift: 'Shift Pagi (07.00–14.00)',
        tpsTempC: 3.1,
      },
      notes:
        'Seluruh 10 indikator pemilahan, pelabelan simbol B3, kondisi ruang TPS (suhu 3,1°C), dan kelengkapan buku catatan/Festronik terpenuhi 100%.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-12-03T13:00:00.000Z',
      verificationNote: 'Kondisi TPS Limbah B3 sangat baik dan patuh regulasi.',
      createdAt: '2026-12-03T10:20:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-lb3-chk-02',
      code: 'CHK-LB3-2026-02',
      moduleId: 'ling_limbah_b3',
      branch: 'LINGKUNGAN',
      subCategory: 'lb3_checklist',
      flowDetail: 'Lingkungan → Limbah B3 → Daftar Periksa',
      title: 'Daftar Periksa Pengelolaan Limbah B3 — IGD & Rawat Inap Lt. 5–8',
      reportTitle: 'Daftar Periksa Inspeksi Pemilahan & Label Limbah B3 Unit Perawatan',
      location: 'IGD & Rawat Inap Lt. 5–8',
      date: '2026-12-04',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Rudi Hartono',
      assigneeUnit: 'FMSGA',
      numericValue: 80,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Shift Siang (14.00–21.00)',
      checklist: LIMBAH_B3_CHECKLIST_TEMPLATE.map((t) => {
        if (t.id === 'lb3-2') {
          return {
            id: t.id,
            label: t.label,
            checked: false,
            note: '1 Kotak Pengaman Benda Tajam di ruang tindakan IGD mendekati batas 3/4 dan perlu segera diganti.',
          };
        }
        if (t.id === 'lb3-5') {
          return {
            id: t.id,
            label: t.label,
            checked: false,
            note: '2 kantong kuning dari Nurse Stasiun Lt. 6 belum mencantumkan tanggal timbulan pada label.',
          };
        }
        return {
          id: t.id,
          label: t.label,
          checked: true,
        };
      }),
      b3WasteData: {
        kind: 'lb3_checklist',
        inspectionArea: 'IGD & Rawat Inap Lt. 5–8',
        checklistShift: 'Shift Siang (14.00–21.00)',
        followUpAction:
          'Kotak Pengaman Benda Tajam IGD segera ditutup & diganti baru oleh petugas CS medis; edukasi ulang pengisian label identitas tanggal/berat pada Nurse Stasiun Lt. 6.',
        followUpPic: 'Koordinator Cleaning Service & Kepala Ruang Lt. 6',
        followUpTargetDate: '2026-12-06',
      },
      notes:
        'Ditemukan 2 poin ketidaksesuaian minor pada batas isi Kotak Pengaman Benda Tajam dan kelengkapan tanggal label kantong kuning; telah dikoordinasikan untuk penggantian segera.',
      createdAt: '2026-12-04T15:30:00.000Z',
      createdBy: 'Rudi Hartono',
    },
  ];
}
