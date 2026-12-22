import type { HseRecord, PeminjamanApdPayload, PeminjamanApdStage } from '../types/hse';
import type { PrintableReportData } from './exportHelpers';

export const PEMINJAMAN_APD_SUBCATEGORY = 'Peminjaman APD';
export const PEMINJAMAN_TOA_SUBCATEGORY = 'Peminjaman TOA';

export function isPeminjamanRecord(rec: Pick<HseRecord, 'subCategory' | 'peminjamanApdData'>): boolean {
  return Boolean(rec.peminjamanApdData) ||
    rec.subCategory === PEMINJAMAN_APD_SUBCATEGORY ||
    rec.subCategory === PEMINJAMAN_TOA_SUBCATEGORY;
}

export const PEMINJAMAN_FLOW_STEPS: Array<{
  stage: PeminjamanApdStage;
  label: string;
  desc: string;
  classes: string;
}> = [
  { stage: 'diajukan', label: 'Pengajuan', desc: 'Petugas mengisi form peminjaman', classes: 'from-sky-500 to-blue-600' },
  { stage: 'disetujui', label: 'Disetujui Unit HSE', desc: 'Pengajuan wajib disetujui Unit HSE', classes: 'from-violet-500 to-purple-600' },
  { stage: 'diambil', label: 'Diambil', desc: 'Petugas mengambil APD/TOA ke Unit HSE', classes: 'from-amber-500 to-orange-600' },
  { stage: 'dikembalikan', label: 'Dikembalikan', desc: 'Dikembalikan sesuai waktu pengembalian', classes: 'from-emerald-500 to-green-600' },
];

export function peminjamanReturnDeadline(d: PeminjamanApdPayload): Date | null {
  if (!d.tanggalPengembalian) return null;
  const time = /^\d{2}:\d{2}/.test(d.jamPengembalian || '') ? d.jamPengembalian : '23:59';
  const parsed = new Date(`${d.tanggalPengembalian}T${time}:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function isPeminjamanOverdue(d: PeminjamanApdPayload, now = new Date()): boolean {
  if (d.stage !== 'diambil') return false;
  const deadline = peminjamanReturnDeadline(d);
  return Boolean(deadline && now.getTime() > deadline.getTime());
}

export function peminjamanStageLabel(d: PeminjamanApdPayload, now = new Date()): string {
  if (isPeminjamanOverdue(d, now)) return 'Terlambat Dikembalikan';
  switch (d.stage) {
    case 'diajukan': return 'Diajukan — Menunggu Persetujuan Unit HSE';
    case 'disetujui': return 'Disetujui — Siap Diambil';
    case 'diambil': return 'Sedang Dipinjam';
    case 'dikembalikan': return 'Sudah Dikembalikan';
    case 'ditolak': return 'Ditolak Unit HSE';
  }
}

export function buildPeminjamanReport(
  records: HseRecord[],
  kind: 'APD' | 'TOA',
  preparedBy: string
): PrintableReportData {
  const rows = records
    .filter((r) => r.peminjamanApdData?.kind === kind)
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((r, i) => {
      const d = r.peminjamanApdData as PeminjamanApdPayload;
      const base = [
        String(i + 1),
        r.code,
      ];
      const tail = [
        d.jamPakai || '-',
        d.jamSelesai || '-',
        d.tanggal || '-',
        `${d.tanggalPengembalian || '-'} ${d.jamPengembalian || ''}`.trim(),
        d.tandaTanganDataUrl ? 'Tanda tangan digital terlampir' : '-',
      ];
      return kind === 'APD'
        ? [...base, d.teknisi || '-', d.peminjam || '-', d.jenisApd || '-', ...tail, d.pekerjaan || '-', peminjamanStageLabel(d)]
        : [...base, d.unit || '-', d.peminjam || '-', ...tail, d.keterangan || '-', peminjamanStageLabel(d)];
    });
  return {
    title: kind === 'APD' ? 'DATA PEMAKAIAN APD MHKN' : 'DATA PEMAKAIAN TOA MHKN',
    subtitle: `Peminjaman ${kind} — Keselamatan Kerja · Mayapada Hospital Kuningan (MHKN)`,
    generatedAt: new Date().toISOString(),
    preparedBy,
    summaryMetrics: [
      { label: `Total Peminjaman ${kind}`, value: String(rows.length) },
      { label: 'Terlambat', value: String(records.filter((r) => r.peminjamanApdData?.kind === kind && isPeminjamanOverdue(r.peminjamanApdData)).length) },
    ],
    headers: kind === 'APD'
      ? ['NO', 'NOMOR DOKUMEN', 'TEKNISI', 'PEMINJAM', 'JENIS APD', 'JAM PAKAI', 'JAM SELESAI', 'TANGGAL', 'PENGEMBALIAN', 'TANDA TANGAN', 'PEKERJAAN', 'STATUS']
      : ['NO', 'NOMOR DOKUMEN', 'UNIT', 'PEMINJAM', 'JAM PAKAI', 'JAM SELESAI', 'TANGGAL', 'PENGEMBALIAN', 'TANDA TANGAN', 'KETERANGAN', 'STATUS'],
    rows,
    filenameBase: kind === 'APD' ? 'data-pemakaian-apd-mhkn' : 'data-pemakaian-toa-mhkn',
  };
}
