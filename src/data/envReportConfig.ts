import type {
  EnvReportDocumentType,
  EnvReportPeriodType,
  EnvReportPlatform,
  EnvReportRecordPayload,
  HseRecord,
} from '../types/hse';

export const ENV_REPORT_PLATFORMS: EnvReportPlatform[] = ['SKL', 'SIMPEL'];

export const ENV_REPORT_PERIOD_TYPES: EnvReportPeriodType[] = [
  'Semester (6 Bulanan)',
  'Triwulan (3 Bulanan)',
  'Bulanan',
  'Tahunan',
  'Insidentil / Pembaruan Izin',
];

export const ENV_REPORT_DOC_TYPES_BY_PLATFORM: Record<
  EnvReportPlatform,
  EnvReportDocumentType[]
> = {
  SKL: [
    'Dokumen SKL (Surat Kelayakan Lingkungan)',
    'Tanda Terima Pelaporan SKL',
    'Laporan Pemantauan & Rekomendasi SKL',
  ],
  SIMPEL: [
    'Laporan RKL-RPL (SIMPEL KLHK)',
    'Laporan UKL-UPL (SIMPEL KLHK)',
    'Laporan SIRAJA / Limbah B3 (SIMPEL KLHK)',
    'Swapantau Air Limbah / IPAL (SIMPEL KLHK)',
    'Swapantau Emisi / Udara Ambien (SIMPEL KLHK)',
  ],
};

export const ALL_ENV_REPORT_DOC_TYPES: EnvReportDocumentType[] = [
  ...ENV_REPORT_DOC_TYPES_BY_PLATFORM.SKL,
  ...ENV_REPORT_DOC_TYPES_BY_PLATFORM.SIMPEL,
];

export const ENV_REPORT_AGENCIES_BY_PLATFORM: Record<
  EnvReportPlatform,
  string[]
> = {
  SKL: [
    'Dinas Lingkungan Hidup Provinsi DKI Jakarta',
    'Suku Dinas Lingkungan Hidup Jakarta Selatan',
    'DPMPTSP Provinsi DKI Jakarta',
  ],
  SIMPEL: [
    'Kementerian Lingkungan Hidup dan Kehutanan (SIMPEL KLHK)',
    'Direktorat Jenderal PPKL — KLHK',
    'Dinas Lingkungan Hidup Provinsi DKI Jakarta (Integrasi SIMPEL)',
  ],
};

export function isEnvReportSklRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_laporan_lingkungan') return false;
  if (record.envReportData?.platform === 'SKL') return true;
  if (record.subCategory === 'lap_skl') return true;
  return /\bskl\b/i.test(`${record.code} ${record.title} ${record.subCategory}`);
}

export function isEnvReportSimpelRecord(record: HseRecord): boolean {
  if (record.moduleId !== 'ling_laporan_lingkungan') return false;
  return !isEnvReportSklRecord(record);
}

export function resolveEnvReportData(record: HseRecord): EnvReportRecordPayload {
  if (record.envReportData) return record.envReportData;
  const platform: EnvReportPlatform = isEnvReportSklRecord(record)
    ? 'SKL'
    : 'SIMPEL';
  const year = Number(record.date.slice(0, 4)) || 2026;
  return {
    platform,
    documentType:
      platform === 'SKL'
        ? 'Dokumen SKL (Surat Kelayakan Lingkungan)'
        : 'Laporan UKL-UPL (SIMPEL KLHK)',
    reportingPeriod: `Periode ${year}`,
    periodType: 'Semester (6 Bulanan)',
    reportingYear: year,
    agencyName: ENV_REPORT_AGENCIES_BY_PLATFORM[platform][0],
    receiptNumber: record.documentRef,
    submittedDate:
      record.status === 'Selesai' || record.status === 'Sesuai'
        ? record.date
        : undefined,
    dueDate: record.dueDate || record.date,
    complianceNotes: record.notes,
    reminderEnabled: true,
    reminderDaysBefore: 21,
  };
}

export type EnvReportReminderState =
  | 'Sudah di-Submit'
  | 'Terlambat Submit'
  | 'Segera Jatuh Tempo'
  | 'Terjadwal';

export interface EnvReportReminderItem {
  id: string;
  code: string;
  platform: EnvReportPlatform;
  title: string;
  reportingPeriod: string;
  dueDate: string;
  submittedDate?: string;
  receiptNumber?: string;
  status: HseRecord['status'];
  reminderState: EnvReportReminderState;
  daysDelta: number;
}

export function evaluateEnvReportReminder(
  record: HseRecord,
  referenceDateIso: string = new Date().toISOString().slice(0, 10)
): EnvReportReminderItem {
  const data = resolveEnvReportData(record);
  const dueStr = data.dueDate || record.dueDate || record.date;
  const refMs = Date.parse(`${referenceDateIso}T00:00:00Z`);
  const dueMs = Date.parse(`${dueStr}T00:00:00Z`);
  const daysDelta =
    Number.isNaN(refMs) || Number.isNaN(dueMs)
      ? 0
      : Math.round((dueMs - refMs) / 86_400_000);
  const threshold = data.reminderDaysBefore ?? 21;

  let reminderState: EnvReportReminderState;
  if (record.status === 'Selesai' || record.status === 'Sesuai') {
    reminderState = 'Sudah di-Submit';
  } else if (record.status === 'Terlambat' || daysDelta < 0) {
    reminderState = 'Terlambat Submit';
  } else if (daysDelta <= threshold) {
    reminderState = 'Segera Jatuh Tempo';
  } else {
    reminderState = 'Terjadwal';
  }

  return {
    id: record.id,
    code: record.code,
    platform: data.platform,
    title: record.title,
    reportingPeriod: data.reportingPeriod,
    dueDate: dueStr,
    submittedDate: data.submittedDate,
    receiptNumber: data.receiptNumber || record.documentRef,
    status: record.status,
    reminderState,
    daysDelta,
  };
}

export interface EnvReportPlatformSummary {
  total: number;
  submittedCount: number;
  overdueCount: number;
  upcomingCount: number;
  scheduledCount: number;
  withAttachmentCount: number;
  withReceiptCount: number;
  compliancePct: number;
  reminders: EnvReportReminderItem[];
}

export function computeEnvReportPlatformSummary(
  records: HseRecord[],
  platform: EnvReportPlatform,
  referenceDateIso: string = new Date().toISOString().slice(0, 10)
): EnvReportPlatformSummary {
  const platformRecords = records.filter(
    (r) =>
      r.moduleId === 'ling_laporan_lingkungan' &&
      resolveEnvReportData(r).platform === platform
  );

  const reminders = platformRecords
    .map((r) => evaluateEnvReportReminder(r, referenceDateIso))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const submittedCount = reminders.filter(
    (r) => r.reminderState === 'Sudah di-Submit'
  ).length;
  const overdueCount = reminders.filter(
    (r) => r.reminderState === 'Terlambat Submit'
  ).length;
  const upcomingCount = reminders.filter(
    (r) => r.reminderState === 'Segera Jatuh Tempo'
  ).length;
  const scheduledCount = reminders.filter(
    (r) => r.reminderState === 'Terjadwal'
  ).length;

  const withAttachmentCount = platformRecords.filter((r) =>
    Boolean(r.attachment)
  ).length;
  const withReceiptCount = platformRecords.filter((r) => {
    const d = resolveEnvReportData(r);
    return Boolean(d.receiptNumber?.trim() || r.documentRef?.trim());
  }).length;

  const compliancePct =
    platformRecords.length > 0
      ? Math.round((submittedCount / platformRecords.length) * 100)
      : 0;

  return {
    total: platformRecords.length,
    submittedCount,
    overdueCount,
    upcomingCount,
    scheduledCount,
    withAttachmentCount,
    withReceiptCount,
    compliancePct,
    reminders,
  };
}

export function computeEnvReportAlertCount(
  records: HseRecord[],
  referenceDateIso: string = new Date().toISOString().slice(0, 10)
): number {
  return records
    .filter((r) => r.moduleId === 'ling_laporan_lingkungan')
    .map((r) => evaluateEnvReportReminder(r, referenceDateIso))
    .filter(
      (rem) =>
        rem.reminderState === 'Terlambat Submit' ||
        rem.reminderState === 'Segera Jatuh Tempo'
    ).length;
}

export function createInitialEnvReportSeedRecords(): HseRecord[] {
  return [
    {
      id: 'rec-lap-01',
      code: 'SIMPEL-2026-S1',
      moduleId: 'ling_laporan_lingkungan',
      branch: 'LINGKUNGAN',
      subCategory: 'lap_simpel',
      flowDetail: 'Lingkungan → Laporan Lingkungan → Bukti Dokumen → SIMPEL',
      title: 'Pelaporan Semester I UKL-UPL & SIRAJA Limbah B3 via SIMPEL KLHK',
      reportTitle: 'Arsip Tanda Terima Elektronik (TTE) SIMPEL KLHK Semester I 2026',
      location: 'Mayapada Hospital Kuningan — HSE / Lingkungan',
      date: '2026-10-20',
      dueDate: '2026-10-31',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      documentRef: 'TTE-SIMPEL-KLHK-2026-08421',
      envReportData: {
        platform: 'SIMPEL',
        documentType: 'Laporan UKL-UPL (SIMPEL KLHK)',
        reportingPeriod: 'Semester I 2026 (Jan–Jun 2026)',
        periodType: 'Semester (6 Bulanan)',
        reportingYear: 2026,
        agencyName: 'Kementerian Lingkungan Hidup dan Kehutanan (SIMPEL KLHK)',
        receiptNumber: 'TTE-SIMPEL-KLHK-2026-08421',
        submittedDate: '2026-10-20',
        dueDate: '2026-10-31',
        portalAccountRef: 'MHKN-SIMPEL-317402',
        complianceNotes:
          'Seluruh lampiran hasil uji air limbah (IPAL), udara ambien, kebisingan, serta neraca SIRAJA Limbah B3 telah terverifikasi dan TTE terbit.',
        reminderEnabled: true,
        reminderDaysBefore: 21,
      },
      notes: 'TTE SIMPEL KLHK dan SIRAJA Limbah B3 Semester I 2026 telah terbit.',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-10-21T09:00:00.000Z',
      verificationNote: 'TTE SIMPEL KLHK lengkap dan terarsip.',
      createdAt: '2026-10-20T11:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-lap-simpel-02',
      code: 'SIMPEL-2026-Q3',
      moduleId: 'ling_laporan_lingkungan',
      branch: 'LINGKUNGAN',
      subCategory: 'lap_simpel',
      flowDetail: 'Lingkungan → Laporan Lingkungan → Bukti Dokumen → SIMPEL',
      title: 'Swapantau Air Limbah IPAL & SIRAJA Triwulan III 2026 (SIMPEL KLHK)',
      reportTitle: 'Bukti TTE Swapantau IPAL & SIRAJA Triwulan III 2026',
      location: 'IPAL & TPS Limbah B3 MHKN',
      date: '2026-11-10',
      dueDate: '2026-11-15',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Siti Rahayu',
      assigneeUnit: 'FMSGA',
      documentRef: 'TTE-SIMPEL-KLHK-2026-09115',
      envReportData: {
        platform: 'SIMPEL',
        documentType: 'Swapantau Air Limbah / IPAL (SIMPEL KLHK)',
        reportingPeriod: 'Triwulan III 2026 (Jul–Sep 2026)',
        periodType: 'Triwulan (3 Bulanan)',
        reportingYear: 2026,
        agencyName: 'Kementerian Lingkungan Hidup dan Kehutanan (SIMPEL KLHK)',
        receiptNumber: 'TTE-SIMPEL-KLHK-2026-09115',
        submittedDate: '2026-11-10',
        dueDate: '2026-11-15',
        portalAccountRef: 'MHKN-SIMPEL-317402',
        complianceNotes:
          'Data debit harian IPAL, hasil uji lab outlet bulanan (PermenLHK P.68/2016), dan neraca B3 Q3 terunggah tepat waktu.',
        reminderEnabled: true,
        reminderDaysBefore: 14,
      },
      notes: 'TTE Swapantau IPAL dan SIRAJA Q3 2026 berhasil diunduh dari portal SIMPEL KLHK.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-11-11T08:30:00.000Z',
      verificationNote: 'Tepat waktu sebelum tenggat.',
      createdAt: '2026-11-10T14:25:00.000Z',
      createdBy: 'Siti Rahayu',
    },
    {
      id: 'rec-lap-simpel-03',
      code: 'SIMPEL-2026-S2',
      moduleId: 'ling_laporan_lingkungan',
      branch: 'LINGKUNGAN',
      subCategory: 'lap_simpel',
      flowDetail: 'Lingkungan → Laporan Lingkungan → Bukti Dokumen → SIMPEL',
      title: 'Pelaporan Semester II RKL-RPL / UKL-UPL 2026 via SIMPEL KLHK',
      reportTitle: 'Persiapan Submit & Unggah TTE SIMPEL KLHK Semester II 2026',
      location: 'Mayapada Hospital Kuningan — HSE / Lingkungan',
      date: '2026-12-01',
      dueDate: '2026-12-20',
      status: 'Dalam Proses',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      envReportData: {
        platform: 'SIMPEL',
        documentType: 'Laporan RKL-RPL (SIMPEL KLHK)',
        reportingPeriod: 'Semester II 2026 (Jul–Des 2026)',
        periodType: 'Semester (6 Bulanan)',
        reportingYear: 2026,
        agencyName: 'Kementerian Lingkungan Hidup dan Kehutanan (SIMPEL KLHK)',
        dueDate: '2026-12-20',
        portalAccountRef: 'MHKN-SIMPEL-317402',
        complianceNotes:
          'Kompilasi LHU IPAL, pengujian kualitas udara/kebisingan lingkungan kerja, serta neraca Limbah B3 untuk unggah SIMPEL & penerbitan TTE.',
        reminderEnabled: true,
        reminderDaysBefore: 21,
      },
      notes: 'Pengingat aktif: segera unggah laporan RKL-RPL / UKL-UPL Semester II 2026 dan arsipkan TTE sebelum batas waktu 20 Des 2026.',
      createdAt: '2026-12-01T09:00:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-lap-skl-01',
      code: 'SKL-2026-S1',
      moduleId: 'ling_laporan_lingkungan',
      branch: 'LINGKUNGAN',
      subCategory: 'lap_skl',
      flowDetail: 'Lingkungan → Laporan Lingkungan → Bukti Dokumen → SKL',
      title: 'Pelaporan & Arsip Tanda Terima Dokumen SKL Semester I 2026',
      reportTitle: 'Bukti Tanda Terima Pelaporan SKL Semester I 2026',
      location: 'Mayapada Hospital Kuningan — HSE / Lingkungan',
      date: '2026-07-14',
      dueDate: '2026-07-31',
      status: 'Selesai',
      riskLevel: 'Rendah',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      documentRef: 'TT-SKL-DLH-DKI-2026-0412',
      envReportData: {
        platform: 'SKL',
        documentType: 'Tanda Terima Pelaporan SKL',
        reportingPeriod: 'Semester I 2026 (Jan–Jun 2026)',
        periodType: 'Semester (6 Bulanan)',
        reportingYear: 2026,
        agencyName: 'Dinas Lingkungan Hidup Provinsi DKI Jakarta',
        receiptNumber: 'TT-SKL-DLH-DKI-2026-0412',
        submittedDate: '2026-07-14',
        dueDate: '2026-07-31',
        portalAccountRef: 'SKL-MHKN-JKS-019',
        complianceNotes:
          'Laporan kepatuhan pengelolaan lingkungan SKL Semester I 2026 telah diterima Dinas LH DKI Jakarta beserta tanda terima resmi.',
        reminderEnabled: true,
        reminderDaysBefore: 21,
      },
      notes: 'Tanda terima resmi pelaporan SKL Semester I 2026 sudah terarsip.',
      verifiedBy: 'Suwari',
      verifiedAt: '2026-07-15T10:00:00.000Z',
      verificationNote: 'Dokumen SKL lengkap dan sesuai jadwal.',
      createdAt: '2026-07-14T15:10:00.000Z',
      createdBy: 'Dedi Handoko',
    },
    {
      id: 'rec-lap-skl-02',
      code: 'SKL-2026-Q3',
      moduleId: 'ling_laporan_lingkungan',
      branch: 'LINGKUNGAN',
      subCategory: 'lap_skl',
      flowDetail: 'Lingkungan → Laporan Lingkungan → Bukti Dokumen → SKL',
      title: 'Laporan Pemantauan & Rekomendasi SKL Triwulan III 2026',
      reportTitle: 'Arsip Pelaporan Pemantauan SKL Triwulan III 2026',
      location: 'Mayapada Hospital Kuningan — HSE / Lingkungan',
      date: '2026-10-12',
      dueDate: '2026-10-20',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic: 'Rudi Hartono',
      assigneeUnit: 'FMSGA',
      documentRef: 'TT-SKL-DLH-DKI-2026-0788',
      envReportData: {
        platform: 'SKL',
        documentType: 'Laporan Pemantauan & Rekomendasi SKL',
        reportingPeriod: 'Triwulan III 2026 (Jul–Sep 2026)',
        periodType: 'Triwulan (3 Bulanan)',
        reportingYear: 2026,
        agencyName: 'Suku Dinas Lingkungan Hidup Jakarta Selatan',
        receiptNumber: 'TT-SKL-DLH-DKI-2026-0788',
        submittedDate: '2026-10-12',
        dueDate: '2026-10-20',
        portalAccountRef: 'SKL-MHKN-JKS-019',
        complianceNotes:
          'Pemantauan kewajiban teknis SKL (air limbah, limbah B3, ruang terbuka hijau, dan pengelolaan sampah domestik) terpenuhi 100%.',
        reminderEnabled: true,
        reminderDaysBefore: 14,
      },
      notes: 'Tanda terima pelaporan pemantauan SKL Q3 2026 telah diterima dari Sudin LH Jakarta Selatan.',
      verifiedBy: 'Dedi Handoko',
      verifiedAt: '2026-10-13T09:15:00.000Z',
      verificationNote: 'Terverifikasi patuh.',
      createdAt: '2026-10-12T13:45:00.000Z',
      createdBy: 'Rudi Hartono',
    },
    {
      id: 'rec-lap-skl-03',
      code: 'SKL-2026-S2',
      moduleId: 'ling_laporan_lingkungan',
      branch: 'LINGKUNGAN',
      subCategory: 'lap_skl',
      flowDetail: 'Lingkungan → Laporan Lingkungan → Bukti Dokumen → SKL',
      title: 'Pelaporan Berkala Dokumen SKL Semester II 2026',
      reportTitle: 'Jadwal & Pengingat Unggah Tanda Terima SKL Semester II 2026',
      location: 'Mayapada Hospital Kuningan — HSE / Lingkungan',
      date: '2026-12-01',
      dueDate: '2026-12-18',
      status: 'Dalam Proses',
      riskLevel: 'Sedang',
      pic: 'Dedi Handoko',
      assigneeUnit: 'FMSGA',
      envReportData: {
        platform: 'SKL',
        documentType: 'Dokumen SKL (Surat Kelayakan Lingkungan)',
        reportingPeriod: 'Semester II 2026 (Jul–Des 2026)',
        periodType: 'Semester (6 Bulanan)',
        reportingYear: 2026,
        agencyName: 'Dinas Lingkungan Hidup Provinsi DKI Jakarta',
        dueDate: '2026-12-18',
        portalAccountRef: 'SKL-MHKN-JKS-019',
        complianceNotes:
          'Menyiapkan berkas kompilasi pemantauan lingkungan Semester II untuk disampaikan melalui sistem SKL dan mengunggah tanda terima.',
        reminderEnabled: true,
        reminderDaysBefore: 21,
      },
      notes: 'Pengingat aktif: segera lengkapi unggahan dokumen & tanda terima SKL Semester II 2026 sebelum 18 Des 2026.',
      createdAt: '2026-12-01T09:15:00.000Z',
      createdBy: 'Dedi Handoko',
    },
  ];
}
