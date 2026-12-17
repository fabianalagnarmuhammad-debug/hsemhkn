import type {
  ChecklistItem,
  HseRecord,
  KdmFollowUpStatus,
  KdmInspectionPayload,
  KdmSignageCondition,
} from '../types/hse';

export interface KdmChecklistTemplateItem {
  id: string;
  shortLabel: string;
  label: string;
  criterion: string;
}

export const KDM_CHECKLIST_TEMPLATE: KdmChecklistTemplateItem[] = [
  {
    id: 'kdm-1',
    shortLabel: 'Tidak Ada Aktivitas Merokok / Vape',
    label:
      'Tidak ditemukan orang yang merokok atau menggunakan rokok elektrik (vape) di area rumah sakit',
    criterion: 'Bebas perokok aktif & vape di seluruh zona RS',
  },
  {
    id: 'kdm-2',
    shortLabel: 'Bebas Bau Asap Rokok',
    label:
      'Tidak tercium bau asap rokok di ruangan, koridor, tangga darurat, maupun toilet',
    criterion: 'Udara dalam ruangan dan akses publik bebas asap',
  },
  {
    id: 'kdm-3',
    shortLabel: 'Tidak Ada Puntung / Abu Rokok',
    label:
      'Tidak ditemukan puntung rokok, abu rokok, korek api, atau bungkus rokok di area pemantauan',
    criterion:
      'Lantai, taman, saluran air, dan tempat sampah bersih dari sisa rokok',
  },
  {
    id: 'kdm-4',
    shortLabel: 'Tidak Ada Asbak',
    label:
      'Tidak terdapat asbak atau tempat khusus membuang puntung rokok di dalam kawasan RS',
    criterion: 'Zero asbak di seluruh ruangan dan halaman RS',
  },
  {
    id: 'kdm-5',
    shortLabel: 'Rambu / Poster KDM Terpasang',
    label:
      'Rambu atau poster "Kawasan Dilarang Merokok" terpasang jelas, mudah terlihat, dan kondisi baik',
    criterion:
      'Signage & poster KDM terbaca jelas pada pintu masuk, koridor, dan toilet',
  },
  {
    id: 'kdm-6',
    shortLabel: 'Bebas Iklan & Penjualan Rokok',
    label:
      'Tidak ditemukan iklan, promosi, sponsor, atau penjualan produk rokok di lingkungan RS',
    criterion:
      'Kantin, tenant, dan area publik bebas promosi/penjualan rokok',
  },
];

export const KDM_FLOOR_ZONES = [
  'Basement & Parkir',
  'Lower Ground & Area Luar',
  'Lantai 1',
  'Lantai 2–3',
  'Lantai 5–8',
  'Area Kritis (ICU/OK)',
  'Tangga Darurat & Jalur Servis',
] as const;

export type KdmFloorZone = (typeof KDM_FLOOR_ZONES)[number];

export interface KdmAreaDefinition {
  location: string;
  floorZone: KdmFloorZone;
  recommendedSignage: number;
}

export const KDM_HOSPITAL_AREAS: KdmAreaDefinition[] = [
  {
    location: 'Lobby Utama & Koridor Rawat Jalan Lt. 1',
    floorZone: 'Lantai 1',
    recommendedSignage: 6,
  },
  {
    location: 'Area IGD, Selasar & Drop-Off Depan',
    floorZone: 'Lantai 1',
    recommendedSignage: 5,
  },
  {
    location: 'Poliklinik Rawat Jalan Lt. 2–3',
    floorZone: 'Lantai 2–3',
    recommendedSignage: 10,
  },
  {
    location: 'Koridor Rawat Inap Lt. 5–8',
    floorZone: 'Lantai 5–8',
    recommendedSignage: 12,
  },
  {
    location: 'Area ICU, NICU/PICU & Kamar Operasi',
    floorZone: 'Area Kritis (ICU/OK)',
    recommendedSignage: 6,
  },
  {
    location: 'Tangga Darurat & Koridor Belakang',
    floorZone: 'Tangga Darurat & Jalur Servis',
    recommendedSignage: 6,
  },
  {
    location: 'Area Parkir, Pos Security & Basement',
    floorZone: 'Basement & Parkir',
    recommendedSignage: 8,
  },
  {
    location: 'Area Taman, Kantin & Tenant Lower Ground',
    floorZone: 'Lower Ground & Area Luar',
    recommendedSignage: 5,
  },
];

export const KDM_PATROL_AREAS: string[] = KDM_HOSPITAL_AREAS.map(
  (area) => area.location
);

export const KDM_SHIFTS = [
  'Shift Pagi (07.00–14.00)',
  'Shift Siang (14.00–21.00)',
  'Shift Malam (21.00–07.00)',
] as const;

export type KdmShift = (typeof KDM_SHIFTS)[number];

export const KDM_SIGNAGE_CONDITIONS: KdmSignageCondition[] = [
  'Terpasang & Baik',
  'Perlu Perbaikan / Pudar',
  'Tidak Ada / Hilang',
];

export const KDM_FOLLOW_UP_STATUSES: KdmFollowUpStatus[] = [
  'Tidak Diperlukan',
  'Menunggu Tindak Lanjut',
  'Dalam Penanganan',
  'Selesai Ditindaklanjuti',
];

export function inferKdmFloorZone(location: string): string {
  const matched = KDM_HOSPITAL_AREAS.find(
    (area) => area.location.toLowerCase() === location.trim().toLowerCase()
  );
  if (matched) return matched.floorZone;
  const lower = location.toLowerCase();
  if (/basement|parkir|security/.test(lower)) return 'Basement & Parkir';
  if (/taman|kantin|tenant|lower ground|lg/.test(lower))
    return 'Lower Ground & Area Luar';
  if (/igd|lobby|lt\.?\s*1|lantai\s*1/.test(lower)) return 'Lantai 1';
  if (/poli|lt\.?\s*[23]|lantai\s*[23]/.test(lower)) return 'Lantai 2–3';
  if (/rawat inap|lt\.?\s*[5-9]|lantai\s*[5-9]/.test(lower)) return 'Lantai 5–8';
  if (/icu|nicu|picu|ok|operasi/.test(lower)) return 'Area Kritis (ICU/OK)';
  if (/tangga|belakang|servis/.test(lower)) return 'Tangga Darurat & Jalur Servis';
  return 'Lantai 1';
}

export function createDefaultKdmChecklist(): ChecklistItem[] {
  return KDM_CHECKLIST_TEMPLATE.map((item) => ({
    id: item.id,
    label: item.label,
    checked: true,
    note: '',
  }));
}

export function computeKdmCompliance(checklist?: ChecklistItem[]): {
  passed: number;
  total: number;
  percent: number;
  findings: ChecklistItem[];
} {
  const items = checklist && checklist.length > 0 ? checklist : [];
  const total = items.length;
  const passed = items.filter((item) => item.checked).length;
  const percent = total > 0 ? Math.round((passed / total) * 100) : 0;
  const findings = items.filter((item) => !item.checked);
  return { passed, total, percent, findings };
}

export function resolveKdmData(record: HseRecord): KdmInspectionPayload {
  if (record.kdmData) {
    return record.kdmData;
  }
  const items = record.checklist ?? [];
  const signageItem = items.find((i) => i.id === 'kdm-5');
  const buttItem = items.find((i) => i.id === 'kdm-3');
  const violationItems = items.filter(
    (i) => !i.checked && i.id !== 'kdm-5' && i.id !== 'kdm-3'
  );
  const findings = items.filter((i) => !i.checked);
  const signageStatus: KdmSignageCondition =
    signageItem && !signageItem.checked
      ? 'Perlu Perbaikan / Pudar'
      : 'Terpasang & Baik';

  const buttNote = buttItem?.note ?? '';
  const buttNumberMatch = buttNote.match(/(\d+)\s*puntung/i);
  const cigaretteButtCount =
    buttItem && !buttItem.checked
      ? buttNumberMatch
        ? Math.max(1, Number(buttNumberMatch[1]))
        : 1
      : 0;

  const violationNotes = findings
    .map((f) => f.note?.trim() || f.label)
    .filter(Boolean)
    .join('; ');

  const followUpStatus: KdmFollowUpStatus =
    findings.length === 0
      ? 'Tidak Diperlukan'
      : record.status === 'Selesai' || record.status === 'Sesuai'
        ? 'Selesai Ditindaklanjuti'
        : 'Menunggu Tindak Lanjut';

  return {
    floorZone: inferKdmFloorZone(record.location),
    signageStatus,
    violationCount: violationItems.length,
    cigaretteButtCount,
    violationNotes: violationNotes || undefined,
    followUpAction: findings.length > 0 ? record.notes : undefined,
    followUpPic: findings.length > 0 ? record.pic : undefined,
    followUpStatus,
  };
}

export type KdmAreaComplianceState =
  | 'Patuh'
  | 'Perlu Tindak Lanjut'
  | 'Belum Diinspeksi';

export interface KdmAreaRecap {
  location: string;
  floorZone: string;
  recommendedSignage: number;
  inspectionCount: number;
  latestRecord: HseRecord | null;
  latestDate: string | null;
  latestCompliancePct: number | null;
  avgCompliancePct: number | null;
  signageStatus: KdmSignageCondition | 'Belum Diperiksa';
  signageCount: number | null;
  totalViolations: number;
  totalCigaretteButts: number;
  latestViolationNote: string;
  followUpStatus: KdmFollowUpStatus | 'Belum Diinspeksi';
  latestFollowUpAction: string;
  complianceState: KdmAreaComplianceState;
}

export function computeKdmAreaRecaps(records: HseRecord[]): KdmAreaRecap[] {
  const kdmRecords = records
    .filter((r) => r.moduleId === 'ling_kdm')
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
    );

  const grouped = new Map<string, HseRecord[]>();
  for (const rec of kdmRecords) {
    const key = rec.location.trim().toLowerCase();
    const list = grouped.get(key) ?? [];
    list.push(rec);
    grouped.set(key, list);
  }

  const catalogKeys = new Set<string>();
  const results: KdmAreaRecap[] = [];

  const buildRecap = (
    location: string,
    floorZone: string,
    recommendedSignage: number,
    areaRecords: HseRecord[]
  ): KdmAreaRecap => {
    if (areaRecords.length === 0) {
      return {
        location,
        floorZone,
        recommendedSignage,
        inspectionCount: 0,
        latestRecord: null,
        latestDate: null,
        latestCompliancePct: null,
        avgCompliancePct: null,
        signageStatus: 'Belum Diperiksa',
        signageCount: null,
        totalViolations: 0,
        totalCigaretteButts: 0,
        latestViolationNote: '',
        followUpStatus: 'Belum Diinspeksi',
        latestFollowUpAction: '',
        complianceState: 'Belum Diinspeksi',
      };
    }

    const latest = areaRecords[0];
    const latestKdm = resolveKdmData(latest);
    const pcts = areaRecords.map((r) => {
      const comp = computeKdmCompliance(r.checklist);
      if (comp.total > 0) return comp.percent;
      return typeof r.numericValue === 'number' ? r.numericValue : 100;
    });
    const latestPct = pcts[0];
    const avgPct = Math.round(
      pcts.reduce((acc, v) => acc + v, 0) / pcts.length
    );

    let totalViolations = 0;
    let totalCigaretteButts = 0;
    for (const r of areaRecords) {
      const kd = resolveKdmData(r);
      totalViolations += kd.violationCount;
      totalCigaretteButts += kd.cigaretteButtCount;
    }

    const latestNeedsAttention =
      latest.status === 'Perlu Tindak Lanjut' ||
      latest.status === 'Terlambat' ||
      latestPct < 100 ||
      latestKdm.signageStatus !== 'Terpasang & Baik' ||
      latestKdm.followUpStatus === 'Menunggu Tindak Lanjut' ||
      latestKdm.followUpStatus === 'Dalam Penanganan';

    return {
      location,
      floorZone: latestKdm.floorZone || floorZone,
      recommendedSignage,
      inspectionCount: areaRecords.length,
      latestRecord: latest,
      latestDate: latest.date,
      latestCompliancePct: latestPct,
      avgCompliancePct: avgPct,
      signageStatus: latestKdm.signageStatus,
      signageCount:
        typeof latestKdm.signageCount === 'number'
          ? latestKdm.signageCount
          : null,
      totalViolations,
      totalCigaretteButts,
      latestViolationNote: latestKdm.violationNotes ?? '',
      followUpStatus: latestKdm.followUpStatus,
      latestFollowUpAction: latestKdm.followUpAction ?? '',
      complianceState:
        latest.status === 'Selesai' ||
        (latest.status === 'Sesuai' && !latestNeedsAttention)
          ? 'Patuh'
          : latestNeedsAttention
            ? 'Perlu Tindak Lanjut'
            : 'Patuh',
    };
  };

  for (const area of KDM_HOSPITAL_AREAS) {
    const key = area.location.toLowerCase();
    catalogKeys.add(key);
    results.push(
      buildRecap(
        area.location,
        area.floorZone,
        area.recommendedSignage,
        grouped.get(key) ?? []
      )
    );
  }

  for (const [key, areaRecords] of grouped.entries()) {
    if (catalogKeys.has(key)) continue;
    const latest = areaRecords[0];
    const latestKdm = resolveKdmData(latest);
    results.push(
      buildRecap(
        latest.location,
        latestKdm.floorZone || inferKdmFloorZone(latest.location),
        4,
        areaRecords
      )
    );
  }

  return results;
}

export interface KdmOverviewSummary {
  totalInspections: number;
  totalCatalogAreas: number;
  monitoredAreas: number;
  compliantAreas: number;
  attentionAreas: number;
  avgCompliancePct: number;
  signageGoodAreas: number;
  signageIssueAreas: number;
  totalViolations: number;
  totalCigaretteButts: number;
  openFollowUpCount: number;
}

export function computeKdmOverview(records: HseRecord[]): KdmOverviewSummary {
  const kdmRecords = records.filter((r) => r.moduleId === 'ling_kdm');
  const recaps = computeKdmAreaRecaps(kdmRecords);
  const monitored = recaps.filter((a) => a.inspectionCount > 0);
  const compliantAreas = monitored.filter(
    (a) => a.complianceState === 'Patuh'
  ).length;
  const attentionAreas = monitored.filter(
    (a) => a.complianceState === 'Perlu Tindak Lanjut'
  ).length;

  const avgCompliancePct =
    monitored.length > 0
      ? Math.round(
          monitored.reduce(
            (acc, a) => acc + (a.latestCompliancePct ?? 0),
            0
          ) / monitored.length
        )
      : 0;

  const signageGoodAreas = monitored.filter(
    (a) => a.signageStatus === 'Terpasang & Baik'
  ).length;
  const signageIssueAreas = monitored.filter(
    (a) =>
      a.signageStatus === 'Perlu Perbaikan / Pudar' ||
      a.signageStatus === 'Tidak Ada / Hilang'
  ).length;

  let totalViolations = 0;
  let totalCigaretteButts = 0;
  let openFollowUpCount = 0;
  for (const rec of kdmRecords) {
    const kd = resolveKdmData(rec);
    totalViolations += kd.violationCount;
    totalCigaretteButts += kd.cigaretteButtCount;
    if (
      kd.followUpStatus === 'Menunggu Tindak Lanjut' ||
      kd.followUpStatus === 'Dalam Penanganan' ||
      rec.status === 'Perlu Tindak Lanjut'
    ) {
      openFollowUpCount += 1;
    }
  }

  return {
    totalInspections: kdmRecords.length,
    totalCatalogAreas: recaps.length,
    monitoredAreas: monitored.length,
    compliantAreas,
    attentionAreas,
    avgCompliancePct,
    signageGoodAreas,
    signageIssueAreas,
    totalViolations,
    totalCigaretteButts,
    openFollowUpCount,
  };
}

export function createInitialKdmSeedRecords(): HseRecord[] {
  return [
    {
      id: 'rec-kdm-01',
      code: 'KDM-2026-11A',
      moduleId: 'ling_kdm',
      branch: 'LINGKUNGAN',
      subCategory: 'kdm_checklist',
      flowDetail: 'Lingkungan → Kawasan Dilarang Merokok → Daftar Periksa',
      title: 'Daftar Periksa KDM — Lobby Utama & Koridor Rawat Jalan Lt. 1',
      reportTitle:
        'Daftar Periksa Kawasan Dilarang Merokok (KDM) — Lobby Utama & Rawat Jalan',
      location: 'Lobby Utama & Koridor Rawat Jalan Lt. 1',
      date: '2026-11-26',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Shift Pagi (07.00–14.00)',
      checklist: [
        { id: 'kdm-1', label: KDM_CHECKLIST_TEMPLATE[0].label, checked: true },
        { id: 'kdm-2', label: KDM_CHECKLIST_TEMPLATE[1].label, checked: true },
        { id: 'kdm-3', label: KDM_CHECKLIST_TEMPLATE[2].label, checked: true },
        { id: 'kdm-4', label: KDM_CHECKLIST_TEMPLATE[3].label, checked: true },
        { id: 'kdm-5', label: KDM_CHECKLIST_TEMPLATE[4].label, checked: true },
        { id: 'kdm-6', label: KDM_CHECKLIST_TEMPLATE[5].label, checked: true },
      ],
      kdmData: {
        floorZone: 'Lantai 1',
        signageStatus: 'Terpasang & Baik',
        signageCount: 6,
        violationCount: 0,
        cigaretteButtCount: 0,
        followUpStatus: 'Tidak Diperlukan',
      },
      notes:
        'Seluruh 6 indikator Kawasan Dilarang Merokok terpenuhi 100%. Enam rambu & poster KDM di pintu masuk utama, resepsionis, dan koridor rawat jalan terpasang jelas.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-11-26T10:30:00.000Z',
      verificationNote: 'Sesuai standar KDM RS (Permenkes & Akreditasi RS).',
      createdAt: '2026-11-26T09:15:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-kdm-02',
      code: 'KDM-2026-11B',
      moduleId: 'ling_kdm',
      branch: 'LINGKUNGAN',
      subCategory: 'kdm_checklist',
      flowDetail: 'Lingkungan → Kawasan Dilarang Merokok → Daftar Periksa',
      title: 'Daftar Periksa KDM — Area Parkir, Pos Keamanan & Basemen',
      reportTitle:
        'Daftar Periksa Kawasan Dilarang Merokok (KDM) — Area Parkir & Basemen',
      location: 'Area Parkir, Pos Security & Basement',
      date: '2026-11-28',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Sedang',
      pic: 'Rudi Hartono',
      assigneeUnit: 'FMSGA',
      numericValue: 83,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Shift Siang (14.00–21.00)',
      checklist: [
        { id: 'kdm-1', label: KDM_CHECKLIST_TEMPLATE[0].label, checked: true },
        { id: 'kdm-2', label: KDM_CHECKLIST_TEMPLATE[1].label, checked: true },
        {
          id: 'kdm-3',
          label: KDM_CHECKLIST_TEMPLATE[2].label,
          checked: false,
          note: 'Ditemukan 3 puntung rokok di dekat sudut jalur keluar parkir motor basement.',
        },
        { id: 'kdm-4', label: KDM_CHECKLIST_TEMPLATE[3].label, checked: true },
        { id: 'kdm-5', label: KDM_CHECKLIST_TEMPLATE[4].label, checked: true },
        { id: 'kdm-6', label: KDM_CHECKLIST_TEMPLATE[5].label, checked: true },
      ],
      kdmData: {
        floorZone: 'Basement & Parkir',
        signageStatus: 'Terpasang & Baik',
        signageCount: 8,
        violationCount: 0,
        cigaretteButtCount: 3,
        violationNotes:
          'Ditemukan 3 puntung rokok di sudut jalur keluar parkir motor B1 dekat tiang C4.',
        followUpAction:
          'Pembersihan segera oleh Housekeeping dan peningkatan patroli Security saat jam pergantian shift & pengunjung.',
        followUpPic: 'Koordinator Security & Housekeeping',
        followUpTargetDate: '2026-12-03',
        followUpStatus: 'Dalam Penanganan',
      },
      notes:
        'Tim housekeeping telah membersihkan puntung rokok dan security meningkatkan patroli pada jam pergantian shift di area parkir basement.',
      createdAt: '2026-11-28T15:20:00.000Z',
      createdBy: 'Rudi Hartono',
    },
    {
      id: 'rec-kdm-03',
      code: 'KDM-2026-11C',
      moduleId: 'ling_kdm',
      branch: 'LINGKUNGAN',
      subCategory: 'kdm_checklist',
      flowDetail: 'Lingkungan → Kawasan Dilarang Merokok → Daftar Periksa',
      title: 'Daftar Periksa KDM — Area IGD, Selasar & Letakkan-Off Depan',
      reportTitle:
        'Daftar Periksa Kawasan Dilarang Merokok (KDM) — Area IGD & Letakkan-Off',
      location: 'Area IGD, Selasar & Drop-Off Depan',
      date: '2026-11-27',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Shift Pagi (07.00–14.00)',
      checklist: [
        { id: 'kdm-1', label: KDM_CHECKLIST_TEMPLATE[0].label, checked: true },
        { id: 'kdm-2', label: KDM_CHECKLIST_TEMPLATE[1].label, checked: true },
        { id: 'kdm-3', label: KDM_CHECKLIST_TEMPLATE[2].label, checked: true },
        { id: 'kdm-4', label: KDM_CHECKLIST_TEMPLATE[3].label, checked: true },
        { id: 'kdm-5', label: KDM_CHECKLIST_TEMPLATE[4].label, checked: true },
        { id: 'kdm-6', label: KDM_CHECKLIST_TEMPLATE[5].label, checked: true },
      ],
      kdmData: {
        floorZone: 'Lantai 1',
        signageStatus: 'Terpasang & Baik',
        signageCount: 5,
        violationCount: 0,
        cigaretteButtCount: 0,
        followUpStatus: 'Tidak Diperlukan',
      },
      notes:
        'Area IGD dan drop-off ambulans steril dari asap dan puntung rokok. Standing sign & stiker KDM kondisi sangat baik.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-11-27T11:10:00.000Z',
      verificationNote: 'Terverifikasi patuh 100%.',
      createdAt: '2026-11-27T08:40:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-kdm-04',
      code: 'KDM-2026-11D',
      moduleId: 'ling_kdm',
      branch: 'LINGKUNGAN',
      subCategory: 'kdm_checklist',
      flowDetail: 'Lingkungan → Kawasan Dilarang Merokok → Daftar Periksa',
      title: 'Daftar Periksa KDM — Tangga Darurat & Koridor Belakang',
      reportTitle:
        'Daftar Periksa Kawasan Dilarang Merokok (KDM) — Tangga Darurat & Koridor Belakang',
      location: 'Tangga Darurat & Koridor Belakang',
      date: '2026-11-29',
      status: 'Perlu Tindak Lanjut',
      riskLevel: 'Tinggi',
      pic: 'Rudi Hartono',
      assigneeUnit: 'FMSGA',
      numericValue: 50,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Shift Siang (14.00–21.00)',
      checklist: [
        { id: 'kdm-1', label: KDM_CHECKLIST_TEMPLATE[0].label, checked: true },
        {
          id: 'kdm-2',
          label: KDM_CHECKLIST_TEMPLATE[1].label,
          checked: false,
          note: 'Tercium bau asap rokok di bordes tangga darurat Timur Lt. 3.',
        },
        {
          id: 'kdm-3',
          label: KDM_CHECKLIST_TEMPLATE[2].label,
          checked: false,
          note: 'Ditemukan 5 puntung rokok di pojok bordes tangga darurat Lt. 3.',
        },
        { id: 'kdm-4', label: KDM_CHECKLIST_TEMPLATE[3].label, checked: true },
        {
          id: 'kdm-5',
          label: KDM_CHECKLIST_TEMPLATE[4].label,
          checked: false,
          note: 'Stiker rambu KDM pada pintu tangga darurat Lt. 3 terkelupas dan pudar.',
        },
        { id: 'kdm-6', label: KDM_CHECKLIST_TEMPLATE[5].label, checked: true },
      ],
      kdmData: {
        floorZone: 'Tangga Darurat & Jalur Servis',
        signageStatus: 'Perlu Perbaikan / Pudar',
        signageCount: 4,
        violationCount: 1,
        cigaretteButtCount: 5,
        violationNotes:
          'Bau asap rokok + 5 puntung ditemukan di bordes tangga darurat Timur Lt. 3; 2 stiker larangan merokok pudar/terkelupas.',
        followUpAction:
          'Penggantian stiker/poster KDM baru berbahan akrilik di pintu tangga darurat Lt. 1–5 dan sosialisasi ulang kepada pekerja kontraktor/vendor.',
        followUpPic: 'FMSGA & Tim HSE',
        followUpTargetDate: '2026-12-05',
        followUpStatus: 'Menunggu Tindak Lanjut',
      },
      notes:
        'Perlu penggantian segera rambu KDM tangga darurat Lt. 3 serta inspeksi mendadak oleh petugas keamanan pada jam istirahat.',
      createdAt: '2026-11-29T16:10:00.000Z',
      createdBy: 'Rudi Hartono',
    },
    {
      id: 'rec-kdm-05',
      code: 'KDM-2026-11E',
      moduleId: 'ling_kdm',
      branch: 'LINGKUNGAN',
      subCategory: 'kdm_checklist',
      flowDetail: 'Lingkungan → Kawasan Dilarang Merokok → Daftar Periksa',
      title: 'Daftar Periksa KDM — Poliklinik Rawat Jalan Lt. 2–3',
      reportTitle:
        'Daftar Periksa Kawasan Dilarang Merokok (KDM) — Poliklinik Rawat Jalan Lt. 2–3',
      location: 'Poliklinik Rawat Jalan Lt. 2–3',
      date: '2026-11-25',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Shift Pagi (07.00–14.00)',
      checklist: [
        { id: 'kdm-1', label: KDM_CHECKLIST_TEMPLATE[0].label, checked: true },
        { id: 'kdm-2', label: KDM_CHECKLIST_TEMPLATE[1].label, checked: true },
        { id: 'kdm-3', label: KDM_CHECKLIST_TEMPLATE[2].label, checked: true },
        { id: 'kdm-4', label: KDM_CHECKLIST_TEMPLATE[3].label, checked: true },
        { id: 'kdm-5', label: KDM_CHECKLIST_TEMPLATE[4].label, checked: true },
        { id: 'kdm-6', label: KDM_CHECKLIST_TEMPLATE[5].label, checked: true },
      ],
      kdmData: {
        floorZone: 'Lantai 2–3',
        signageStatus: 'Terpasang & Baik',
        signageCount: 10,
        violationCount: 0,
        cigaretteButtCount: 0,
        followUpStatus: 'Tidak Diperlukan',
      },
      notes:
        'Seluruh ruang tunggu poliklinik, koridor lift, dan toilet pasien Lt. 2–3 bersih, bebas asap, serta rambu KDM terpasang lengkap.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-11-25T13:00:00.000Z',
      verificationNote: 'Kepatuhan KDM Poliklinik terjaga dengan baik.',
      createdAt: '2026-11-25T10:05:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-kdm-06',
      code: 'KDM-2026-11F',
      moduleId: 'ling_kdm',
      branch: 'LINGKUNGAN',
      subCategory: 'kdm_checklist',
      flowDetail: 'Lingkungan → Kawasan Dilarang Merokok → Daftar Periksa',
      title: 'Daftar Periksa KDM — Area Taman, Kantin & Tenant Lower Ground',
      reportTitle:
        'Daftar Periksa Kawasan Dilarang Merokok (KDM) — Taman, Kantin & Tenant LG',
      location: 'Area Taman, Kantin & Tenant Lower Ground',
      date: '2026-11-24',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'FMSGA',
      numericValue: 100,
      numericTarget: 100,
      numericUnit: '%',
      documentRef: 'Shift Siang (14.00–21.00)',
      checklist: [
        { id: 'kdm-1', label: KDM_CHECKLIST_TEMPLATE[0].label, checked: true },
        { id: 'kdm-2', label: KDM_CHECKLIST_TEMPLATE[1].label, checked: true },
        { id: 'kdm-3', label: KDM_CHECKLIST_TEMPLATE[2].label, checked: true },
        { id: 'kdm-4', label: KDM_CHECKLIST_TEMPLATE[3].label, checked: true },
        { id: 'kdm-5', label: KDM_CHECKLIST_TEMPLATE[4].label, checked: true },
        { id: 'kdm-6', label: KDM_CHECKLIST_TEMPLATE[5].label, checked: true },
      ],
      kdmData: {
        floorZone: 'Lower Ground & Area Luar',
        signageStatus: 'Terpasang & Baik',
        signageCount: 5,
        violationCount: 0,
        cigaretteButtCount: 0,
        followUpAction:
          'Poster KDM baru di area taman belakang & kantin LG sudah terpasang dan tenant telah menandatangani komitmen bebas rokok.',
        followUpPic: 'Tim HSE & Pengelola Tenant',
        followUpStatus: 'Selesai Ditindaklanjuti',
      },
      notes:
        'Verifikasi pasca tindak lanjut pemasangan poster KDM baru di kantin dan taman Lower Ground: tidak ditemukan penjualan/promosi rokok maupun puntung.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-11-24T16:45:00.000Z',
      verificationNote: 'Tindak lanjut tuntas, seluruh indikator KDM sesuai.',
      createdAt: '2026-11-24T15:00:00.000Z',
      createdBy: 'Siti Rahayu',
    },
  ];
}
