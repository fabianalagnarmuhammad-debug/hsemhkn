import type { HseRecord, PeminjamanApdPayload, PeminjamanApdStage } from '../types/hse';
import type { PrintableReportData } from './exportHelpers';

export const PEMINJAMAN_APD_SUBCATEGORY = 'Peminjaman APD';
export const PEMINJAMAN_TOA_SUBCATEGORY = 'Peminjaman TOA';

export function isPeminjamanRecord(rec: Pick<HseRecord, 'subCategory' | 'peminjamanApdData'>): boolean {
  return Boolean(rec.peminjamanApdData) ||
    rec.subCategory === PEMINJAMAN_APD_SUBCATEGORY ||
    rec.subCategory === PEMINJAMAN_TOA_SUBCATEGORY;
}

/**
 * Alur peminjaman mengikuti style dan warna alur pelaporan insiden
 * (IncidentReportingFlowchart): banner gradasi biru-hijau, jalur tahap
 * bernomor, kartu gradasi muda dengan bilah atas berwarna dan ubin ikon
 * gradasi. Warna tahap mengikuti urutan alur insiden: biru langit
 * (pengajuan) → kuning-oranye (persetujuan) → hijau zamrud (diambil /
 * sedang dipinjam) → indigo (dikembalikan / tuntas).
 */
export const PEMINJAMAN_FLOW_STEPS: Array<{
  stage: PeminjamanApdStage;
  label: string;
  desc: string;
  classes: string;
  cardClasses: string;
  barClasses: string;
  iconClasses: string;
  textClasses: string;
  trackClasses: string;
}> = [
  {
    stage: 'diajukan',
    label: 'Pengajuan',
    desc: 'Petugas mengisi form peminjaman',
    classes: 'from-[#0054A6] to-[#0EA5E9]',
    cardClasses: 'border-sky-200/90 dark:border-sky-800/70 bg-gradient-to-b from-sky-50/95 via-white to-sky-50/40 dark:from-sky-950/55 dark:via-[#122238] dark:to-[#111C2E]',
    barClasses: 'bg-gradient-to-r from-[#0054A6] via-[#0284C7] to-[#38BDF8]',
    iconClasses: 'bg-gradient-to-br from-[#0054A6] to-[#0EA5E9]',
    textClasses: 'text-[#0054A6] dark:text-sky-300',
    trackClasses: 'bg-gradient-to-r from-[#0EA5E9]/70 to-amber-400/50',
  },
  {
    stage: 'disetujui',
    label: 'Disetujui Unit HSE',
    desc: 'Pengajuan wajib disetujui Unit HSE',
    classes: 'from-amber-500 to-orange-500',
    cardClasses: 'border-amber-200/90 dark:border-amber-800/65 bg-gradient-to-b from-amber-50/95 via-white to-orange-50/35 dark:from-amber-950/45 dark:via-[#1F1C18] dark:to-[#111C2E]',
    barClasses: 'bg-gradient-to-r from-amber-500 via-orange-500 to-amber-400',
    iconClasses: 'bg-gradient-to-br from-amber-500 to-orange-500',
    textClasses: 'text-amber-700 dark:text-amber-300',
    trackClasses: 'bg-gradient-to-r from-amber-400/75 to-emerald-500/60',
  },
  {
    stage: 'diambil',
    label: 'Diambil',
    desc: 'Petugas mengambil APD/TOA ke Unit HSE',
    classes: 'from-emerald-500 to-teal-600',
    cardClasses: 'border-emerald-200/90 dark:border-emerald-800/70 bg-gradient-to-b from-emerald-50/90 via-white to-teal-50/45 dark:from-emerald-950/45 dark:via-[#0F2422] dark:to-[#111C2E]',
    barClasses: 'bg-gradient-to-r from-[#00A651] via-emerald-500 to-teal-400',
    iconClasses: 'bg-gradient-to-br from-emerald-500 to-teal-600',
    textClasses: 'text-emerald-700 dark:text-emerald-300',
    trackClasses: 'bg-gradient-to-r from-emerald-500/70 to-indigo-500/60',
  },
  {
    stage: 'dikembalikan',
    label: 'Dikembalikan',
    desc: 'Dikembalikan sesuai waktu pengembalian',
    classes: 'from-indigo-600 to-[#003B73]',
    cardClasses: 'border-indigo-200/90 dark:border-indigo-800/70 bg-gradient-to-b from-indigo-50/95 via-white to-blue-50/45 dark:from-indigo-950/50 dark:via-[#161D38] dark:to-[#111C2E]',
    barClasses: 'bg-gradient-to-r from-indigo-600 via-[#0054A6] to-[#00A651]',
    iconClasses: 'bg-gradient-to-br from-indigo-600 to-[#003B73]',
    textClasses: 'text-indigo-700 dark:text-indigo-300',
    trackClasses: 'bg-gradient-to-r from-indigo-500/60 to-[#00A651]/60',
  },
];

/** Peminjaman APD aktif: sudah disetujui/diambil dan belum dikembalikan. */
export function isPeminjamanApdAktif(d: PeminjamanApdPayload): boolean {
  return d.kind === 'APD' && (d.stage === 'disetujui' || d.stage === 'diambil');
}

/**
 * APD diketik manual karena belum tercatat di Data Inventaris APD
 * (2026-12-29): ditandai di luar inventaris dan tidak mengurangi
 * stok / mengubah status inventaris.
 */
export function isApdDiLuarInventaris(d: PeminjamanApdPayload): boolean {
  return d.kind === 'APD' && d.jenisApdDiLuarInventaris === true;
}

/** Label jenis APD untuk daftar/export, termasuk tanda di luar inventaris. */
export function jenisApdLabel(d: PeminjamanApdPayload): string {
  const nama = d.jenisApd?.trim() || '-';
  return isApdDiLuarInventaris(d) ? `${nama} (di luar inventaris)` : nama;
}

/**
 * Peta jenis APD (huruf kecil) → daftar peminjaman aktifnya, untuk status
 * "Sedang Dipinjam" pada Data Inventaris APD. Status hilang sendiri
 * sesudah peminjaman ditandai dikembalikan/ditolak.
 */
export function activeApdLoansByJenis(
  records: Array<Pick<HseRecord, 'code' | 'peminjamanApdData'>>
): Map<string, Array<{ code: string; peminjam: string; stage: PeminjamanApdStage }>> {
  const map = new Map<string, Array<{ code: string; peminjam: string; stage: PeminjamanApdStage }>>();
  for (const rec of records) {
    const d = rec.peminjamanApdData;
    // APD manual di luar inventaris tidak mengubah status inventaris.
    if (!d || !isPeminjamanApdAktif(d) || !d.jenisApd?.trim() || isApdDiLuarInventaris(d)) continue;
    const key = d.jenisApd.trim().toLowerCase();
    const list = map.get(key) ?? [];
    list.push({ code: rec.code, peminjam: d.peminjam || '-', stage: d.stage });
    map.set(key, list);
  }
  return map;
}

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
        ? [...base, d.teknisi || '-', d.peminjam || '-', jenisApdLabel(d), ...tail, d.pekerjaan || '-', peminjamanStageLabel(d)]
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
