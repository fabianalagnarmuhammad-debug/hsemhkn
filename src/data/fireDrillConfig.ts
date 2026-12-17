import type {
  FireDrillReport,
  FireDrillScenario,
  FireDrillStatus,
} from '../types/hse';

export const FIRE_DRILL_SCENARIOS: readonly FireDrillScenario[] = [
  'Laporan Latihan Penanggulangan Kebakaran',
  'Simulasi Kode Merah',
  'Simulasi Kode Ungu',
  'Simulasi Evakuasi Kebakaran',
  'Praktik Penggunaan APAR',
  'Uji Hidran Dalam Ruangan & Tim Damkar Internal',
  'Uji Hidran Luar Ruangan & Tim Damkar Internal',
  'Simulasi Gabungan (Joint Drill Damkar)',
];

export const FIRE_DRILL_STATUSES: readonly FireDrillStatus[] = [
  'Menunggu Verifikasi',
  'Terverifikasi',
  'Perlu Tindak Lanjut',
];

export const FIRE_DRILL_MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const FIRE_DRILL_ALLOWED_MIMES: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

export function formatDocumentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface FireDrillSummary {
  totalReports: number;
  withDocuments: number;
  verifiedCount: number;
  pendingCount: number;
  totalParticipants: number;
}

export function summarizeFireDrillReports(reports: FireDrillReport[]): FireDrillSummary {
  let withDocuments = 0;
  let verifiedCount = 0;
  let pendingCount = 0;
  let totalParticipants = 0;

  for (const r of reports) {
    if (r.document) withDocuments += 1;
    if (r.status === 'Terverifikasi') verifiedCount += 1;
    if (r.status === 'Menunggu Verifikasi') pendingCount += 1;
    totalParticipants += Math.max(0, Number(r.jumlahPeserta) || 0);
  }

  return {
    totalReports: reports.length,
    withDocuments,
    verifiedCount,
    pendingCount,
    totalParticipants,
  };
}
