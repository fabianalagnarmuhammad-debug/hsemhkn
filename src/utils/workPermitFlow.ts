import type {
  HseRecord,
  RecordStatus,
  WorkPermitFlow,
  WorkPermitFormPayload,
  WorkPermitStage,
} from '../types/hse';
import type { PrintableReportData } from './exportHelpers';

/**
 * Alur izin kerja berurutan (permintaan pengguna 2026-12-29,
 * menggantikan alur satu persetujuan Unit HSE 2026-12-23):
 * kontraktor tamu mengisi formulir → Mengetahui Security (tanda
 * tangan) → Unit HSE menyetujui → FMS menyetujui → sesudah ketiganya
 * kontraktor baru boleh bekerja. Unit HSE dan FMS dua-duanya wajib.
 * Akun FMS belum dibuat (ditunda pengguna): tahap FMS dapat
 * disetujui akun fmsga (Kadept FMSGA) yang sudah ada, atau
 * Fabian/Unit HSE sebagai pelaksana sementara yang tercatat apa
 * adanya pada persetujuannya, agar alur tidak terkunci.
 * Penandatanganan Hospital Director bila perlu ditentukan Unit HSE
 * saat menyetujui (pilihan centang).
 * Masa berlaku hanya 3 hari; pekerjaan yang belum selesai dalam
 * 3 hari wajib perpanjangan izin kerja (maks 3 hari per
 * perpanjangan, alur persetujuan yang sama lagi). Izin yang selesai
 * dalam masa berlaku / lewat masa berlaku / diperpanjang
 * menotifikasi Unit HSE, FMS, dan Security lewat email bila
 * penerima punya alamat email.
 * Izin lama: tahap 'diajukan' dibaca sebagai menunggu Unit HSE
 * (tahap Security tidak tercatat pada izin lama) dan 'disetujui'
 * lama tetap berlaku, sehingga izin yang sedang berjalan tidak
 * rusak/mundur.
 */

export const WORK_PERMIT_MAX_DAYS = 3;
const MAX_MS = WORK_PERMIT_MAX_DAYS * 24 * 60 * 60 * 1000;
/** Peringatan mendekati habis: 12 jam sebelum masa berlaku berakhir. */
const NEAR_EXPIRY_MS = 12 * 60 * 60 * 1000;

export const KELENGKAPAN_DOKUMEN: Array<{
  key: 'suratTugas' | 'jsa' | 'suratIzinKerja' | 'formInOutBarang' | 'msdsB3';
  label: string;
}> = [
  { key: 'suratTugas', label: 'Surat Tugas' },
  { key: 'jsa', label: 'JSA' },
  { key: 'suratIzinKerja', label: 'Surat Izin Kerja' },
  { key: 'formInOutBarang', label: 'Form In/Out Barang' },
  { key: 'msdsB3', label: 'MSDS B3' },
];

export function workPermitDateTime(tanggal?: string, jam?: string): Date | null {
  if (!tanggal) return null;
  const time = /^\d{2}:\d{2}/.test(jam || '') ? (jam as string).slice(0, 5) : '00:00';
  const parsed = new Date(`${tanggal}T${time}:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Validasi masa berlaku: wajib lengkap, selesai sesudah mulai, maks 3 hari. */
export function validateWorkPermitPeriod(
  mulaiTanggal?: string,
  mulaiJam?: string,
  selesaiTanggal?: string,
  selesaiJam?: string
): string | null {
  if (!mulaiTanggal || !mulaiJam) return 'Tanggal dan jam mulai pekerjaan wajib diisi.';
  if (!selesaiTanggal || !selesaiJam) return 'Tanggal dan jam selesai pekerjaan wajib diisi.';
  const mulai = workPermitDateTime(mulaiTanggal, mulaiJam);
  const selesai = workPermitDateTime(selesaiTanggal, selesaiJam);
  if (!mulai || !selesai) return 'Tanggal/jam mulai atau selesai tidak valid.';
  if (selesai.getTime() <= mulai.getTime()) {
    return 'Tanggal dan jam selesai harus sesudah tanggal dan jam mulai.';
  }
  if (selesai.getTime() - mulai.getTime() > MAX_MS) {
    return `Masa berlaku izin kerja hanya ${WORK_PERMIT_MAX_DAYS} hari. Pekerjaan lebih dari ${WORK_PERMIT_MAX_DAYS} hari wajib mengajukan perpanjangan izin kerja.`;
  }
  return null;
}

/**
 * Masa berlaku awal dari isian formulir resmi, supaya data lama yang
 * sudah mengisi tanggal berlaku formulir tetap terbaca alurnya.
 */
export function periodFromFormValues(payload?: WorkPermitFormPayload): {
  mulaiTanggal: string;
  mulaiJam: string;
  selesaiTanggal: string;
  selesaiJam: string;
} {
  const v = payload?.values ?? {};
  const flow = payload?.flow;
  return {
    mulaiTanggal:
      flow?.mulaiTanggal || v.mulaiTanggal || v.berlakuDariTanggal || v.tanggal || '',
    mulaiJam: flow?.mulaiJam || v.mulaiWaktu || v.berlakuDariJam || '',
    selesaiTanggal:
      flow?.selesaiTanggal || v.selesaiTanggal || v.berlakuSampaiTanggal || '',
    selesaiJam:
      flow?.selesaiJam || v.selesaiWaktu || v.berlakuSampaiJam || v.berlakuPukul || '',
  };
}

/** Salin masa berlaku alur ke field tanggal formulir resmi tiap jenis izin. */
export function syncPeriodToFormValues(
  payload: WorkPermitFormPayload,
  period: { mulaiTanggal: string; mulaiJam: string; selesaiTanggal: string; selesaiJam: string }
): Record<string, string> {
  const values = { ...payload.values };
  if (payload.kind === 'hot') {
    values.mulaiTanggal = period.mulaiTanggal;
    values.mulaiWaktu = period.mulaiJam;
    values.selesaiTanggal = period.selesaiTanggal;
    values.selesaiWaktu = period.selesaiJam;
    if (!values.tanggal) values.tanggal = period.mulaiTanggal;
  } else if (payload.kind === 'umum') {
    values.berlakuDariTanggal = period.mulaiTanggal;
    values.berlakuDariJam = period.mulaiJam;
    values.berlakuSampaiTanggal = period.selesaiTanggal;
    values.berlakuSampaiJam = period.selesaiJam;
    if (!values.tanggal) values.tanggal = period.mulaiTanggal;
  } else {
    values.berlakuDariTanggal = period.mulaiTanggal;
    values.berlakuSampaiTanggal = period.selesaiTanggal;
    values.berlakuPukul = period.selesaiJam;
  }
  return values;
}

/** Tahap tersimpan; data lama dipetakan dari status record. */
export function workPermitStage(rec: Pick<HseRecord, 'status' | 'workPermitFormData'>): WorkPermitStage {
  const stage = rec.workPermitFormData?.flow?.stage;
  if (stage) return stage;
  if (rec.status === 'Selesai') return 'selesai';
  if (rec.status === 'Sesuai') return 'disetujui';
  if (rec.status === 'Perlu Tindak Lanjut') return 'ditolak';
  return 'diajukan';
}

/** Tahap persetujuan yang sedang ditunggu, atau null bila tidak menunggu. */
export type WorkPermitApprovalStage = 'security' | 'hse' | 'fms';

export function workPermitApprovalStage(
  rec: Pick<HseRecord, 'status' | 'workPermitFormData'>
): WorkPermitApprovalStage | null {
  switch (workPermitStage(rec)) {
    case 'menunggu-security': return 'security';
    // Izin lama 'diajukan' sudah menunggu Unit HSE pada alur lama.
    case 'diajukan':
    case 'menunggu-hse': return 'hse';
    case 'menunggu-fms': return 'fms';
    default: return null;
  }
}

export function workPermitApprovalStageLabel(stage: WorkPermitApprovalStage): string {
  switch (stage) {
    case 'security': return 'Security';
    case 'hse': return 'Unit HSE';
    case 'fms': return 'FMS';
  }
}

/**
 * Nama tahap untuk tampilan penandatanganan: tahap Security adalah
 * "Mengetahui Security" (permintaan pengguna 2026-12-30), sedangkan
 * Unit HSE dan FMS tetap persetujuan. Nilai tahap tersimpan tidak
 * berubah ('menunggu-security' dsb.).
 */
export function workPermitApprovalActionLabel(stage: WorkPermitApprovalStage): string {
  switch (stage) {
    case 'security': return 'Mengetahui Security';
    case 'hse': return 'Persetujuan Unit HSE';
    case 'fms': return 'Persetujuan FMS';
  }
}

/** Kata kerja tombol tahap: Security mengetahui, HSE/FMS menyetujui. */
export function workPermitApprovalVerb(stage: WorkPermitApprovalStage): string {
  return stage === 'security' ? 'Mengetahui' : 'Setujui';
}

/** Tahap berikutnya sesudah satu persetujuan diberikan. */
export function nextWorkPermitStage(stage: WorkPermitApprovalStage): WorkPermitStage {
  switch (stage) {
    case 'security': return 'menunggu-hse';
    case 'hse': return 'menunggu-fms';
    case 'fms': return 'disetujui';
  }
}

/**
 * Siapa yang boleh menyetujui tahap ini, berdasarkan accessRole akun.
 * Tahap FMS: akun fmsga (Kadept FMSGA) yang sudah ada, atau
 * Fabian/Unit HSE sebagai pelaksana sementara selama akun FMS
 * belum dibuat.
 */
export function canApproveWorkPermitStage(
  accessRole: string | null | undefined,
  stage: WorkPermitApprovalStage
): boolean {
  switch (stage) {
    case 'security': return accessRole === 'security' || accessRole === 'fabian' || accessRole === 'hse';
    case 'hse': return accessRole === 'fabian' || accessRole === 'hse';
    case 'fms': return accessRole === 'fmsga' || accessRole === 'fabian' || accessRole === 'hse';
  }
}

/** Tahap persetujuan perpanjangan yang ditunggu (lama = menunggu HSE). */
export function workPermitExtensionApprovalStage(
  ext: { stage?: string } | undefined | null
): WorkPermitApprovalStage | null {
  if (!ext) return null;
  switch (ext.stage) {
    case 'menunggu-security': return 'security';
    case 'menunggu-fms': return 'fms';
    case 'disetujui':
    case 'ditolak': return null;
    default: return 'hse';
  }
}

export type WorkPermitDisplayState =
  | 'diajukan'
  | 'menunggu-security'
  | 'menunggu-hse'
  | 'menunggu-fms'
  | 'disetujui-belum-mulai'
  | 'berlangsung'
  | 'mendekati-habis'
  | 'lewat-3-hari'
  | 'selesai'
  | 'ditolak';

export function workPermitDisplayState(
  rec: Pick<HseRecord, 'status' | 'workPermitFormData'>,
  now = new Date()
): WorkPermitDisplayState {
  const stage = workPermitStage(rec);
  if (stage === 'menunggu-security') return 'menunggu-security';
  if (stage === 'diajukan' || stage === 'menunggu-hse') return 'menunggu-hse';
  if (stage === 'menunggu-fms') return 'menunggu-fms';
  if (stage === 'ditolak') return 'ditolak';
  if (stage === 'selesai') return 'selesai';
  const period = periodFromFormValues(rec.workPermitFormData);
  const mulai = workPermitDateTime(period.mulaiTanggal, period.mulaiJam || '00:00');
  const selesai = workPermitDateTime(period.selesaiTanggal, period.selesaiJam || '23:59');
  if (selesai && now.getTime() > selesai.getTime()) return 'lewat-3-hari';
  if (mulai && now.getTime() < mulai.getTime()) return 'disetujui-belum-mulai';
  if (selesai && selesai.getTime() - now.getTime() <= NEAR_EXPIRY_MS) return 'mendekati-habis';
  return 'berlangsung';
}

export function workPermitStageLabel(
  rec: Pick<HseRecord, 'status' | 'workPermitFormData'>,
  now = new Date()
): string {
  switch (workPermitDisplayState(rec, now)) {
    case 'diajukan':
    case 'menunggu-hse':
      return 'Diajukan — Menunggu Persetujuan Unit HSE';
    case 'menunggu-security':
      return 'Diajukan — Menunggu Tanda Tangan Mengetahui Security';
    case 'menunggu-fms':
      return 'Mengetahui Security & Disetujui Unit HSE — Menunggu Persetujuan FMS';
    case 'disetujui-belum-mulai':
      return 'Mengetahui Security, Disetujui Unit HSE & FMS — Belum Mulai';
    case 'berlangsung':
      return 'Pekerjaan Berlangsung';
    case 'mendekati-habis':
      return 'Berlangsung — Mendekati Habis Masa Berlaku';
    case 'lewat-3-hari':
      return 'Lewat Masa Berlaku — Wajib Perpanjangan';
    case 'selesai':
      return 'Selesai';
    case 'ditolak': {
      const oleh = rec.workPermitFormData?.flow?.ditolakOleh;
      return oleh ? `Ditolak — ${oleh}` : 'Ditolak';
    }
  }
}

/** Status record mengikuti tahap alur, supaya filter/rekap lama tetap masuk akal. */
export function recordStatusForStage(stage: WorkPermitStage): RecordStatus {
  switch (stage) {
    case 'diajukan':
    case 'menunggu-security':
    case 'menunggu-hse':
    case 'menunggu-fms':
      return 'Menunggu Verifikasi';
    case 'disetujui':
      return 'Dalam Proses';
    case 'selesai':
      return 'Selesai';
    case 'ditolak':
      return 'Perlu Tindak Lanjut';
  }
}

export function workPermitContractor(rec: HseRecord): string {
  const flow = rec.workPermitFormData?.flow;
  const v = rec.workPermitFormData?.values ?? {};
  return (
    flow?.namaKontraktorVendor?.trim() ||
    v.namaKontraktor?.trim() ||
    v.melakukanPekerjaan?.trim() ||
    rec.rcaSummary?.trim() ||
    rec.pic ||
    '-'
  );
}

export function workPermitJobType(rec: HseRecord): string {
  const v = rec.workPermitFormData?.values ?? {};
  const selected = rec.workPermitFormData?.selected?.jenisPekerjaan ?? [];
  const parts = [...selected, v.jenisPekerjaanLainnya?.trim() || ''].filter(Boolean);
  if (parts.length > 0) return parts.join(', ');
  return rec.title || '-';
}

function formatHariTanggal(tanggal?: string, jam?: string): string {
  if (!tanggal) return '-';
  const parsed = new Date(`${tanggal}T00:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) return tanggal;
  const label = parsed.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
  return jam ? `${label} · ${jam.slice(0, 5)} WIB` : label;
}

const BULAN_ID = [
  'JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI',
  'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER',
];

/**
 * Export tabel DATA IJIN KERJA MHKN mengikuti tangkapan layar
 * pengguna (2026-12-23): NO | NO SURAT IZIN KERJA | HARI, TANGGAL
 * MULAI | HARI, TANGGAL SELESAI | NAMA KONTRAKTOR/VENDOR | JENIS
 * PEKERJAAN | KELENGKAPAN DOKUMEN (ADA/TIDAK): Surat Tugas, JSA,
 * Surat Izin Kerja, Form In/Out Barang, MSDS B3 | STATUS PEKERJAAN
 * | KETERANGAN. Baris mengikuti filter tahun/bulan yang aktif
 * (tab bulan pada contoh).
 */
export function buildWorkPermitDataReport(
  records: HseRecord[],
  preparedBy: string,
  period: { year: string; month: string }
): PrintableReportData {
  const sorted = [...records].sort(
    (a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code)
  );
  const rows = sorted.map((rec, idx) => {
    const flow: WorkPermitFlow | undefined = rec.workPermitFormData?.flow;
    const p = periodFromFormValues(rec.workPermitFormData);
    const kelengkapan = KELENGKAPAN_DOKUMEN.map(({ key }) => {
      const value = flow?.kelengkapan?.[key]?.trim();
      return value === 'Ada' || value === 'Tidak' ? value : '-';
    });
    const perpanjangan = flow?.riwayatPerpanjangan?.length
      ? `Perpanjangan ${flow.riwayatPerpanjangan.length}×`
      : '';
    const persetujuan = [
      flow?.persetujuanSecurity ? `Mengetahui Security: ${flow.persetujuanSecurity.oleh}` : '',
      flow?.persetujuanHse ? `Unit HSE: ${flow.persetujuanHse.oleh}` : '',
      flow?.persetujuanFms
        ? `FMS: ${flow.persetujuanFms.oleh}${flow.persetujuanFms.sebagaiPelaksanaSementara ? ' (pelaksana sementara)' : ''}`
        : '',
      flow?.hospitalDirectorDiperlukan
        ? `Hospital Director: ${flow.hospitalDirectorOleh || 'menunggu tanda tangan'}`
        : '',
    ].filter(Boolean).join(' · ');
    const keterangan = [flow?.keterangan?.trim() || '', perpanjangan, persetujuan]
      .filter(Boolean)
      .join(' · ');
    return [
      String(idx + 1),
      rec.code,
      formatHariTanggal(p.mulaiTanggal || rec.date, p.mulaiJam),
      formatHariTanggal(p.selesaiTanggal || rec.dueDate, p.selesaiJam),
      workPermitContractor(rec),
      workPermitJobType(rec),
      ...kelengkapan,
      workPermitStageLabel(rec),
      keterangan || '-',
    ];
  });
  if (rows.length === 0) {
    rows.push(['-', '-', '-', '-', 'Belum ada data izin kerja pada periode ini.', '-', '-', '-', '-', '-', '-', '-', '-']);
  }
  const monthNumber = Number(period.month);
  const monthLabel =
    period.month === 'SEMUA' || !monthNumber
      ? 'SEMUA BULAN'
      : BULAN_ID[monthNumber - 1] ?? '';
  const yearLabel = period.year === 'SEMUA' ? '' : ` ${period.year}`;
  return {
    title: `DATA IJIN KERJA MHKN${yearLabel}`,
    subtitle: `Periode ${monthLabel}${yearLabel} · Keselamatan Kerja · Mayapada Hospital Kuningan (MHKN)`,
    generatedAt: new Date().toISOString(),
    preparedBy,
    summaryMetrics: [
      { label: 'Total Izin Kerja', value: String(sorted.length) },
      {
        label: 'Menunggu Mengetahui Security / Persetujuan Unit HSE & FMS',
        value: String(sorted.filter((r) => workPermitApprovalStage(r) !== null).length),
      },
      {
        label: 'Berlangsung',
        value: String(
          sorted.filter((r) =>
            ['berlangsung', 'mendekati-habis', 'disetujui-belum-mulai'].includes(
              workPermitDisplayState(r)
            )
          ).length
        ),
      },
      {
        label: 'Lewat Masa Berlaku',
        value: String(sorted.filter((r) => workPermitDisplayState(r) === 'lewat-3-hari').length),
      },
    ],
    headers: [
      'NO',
      'NO SURAT IZIN KERJA',
      'HARI, TANGGAL MULAI',
      'HARI, TANGGAL SELESAI',
      'NAMA KONTRAKTOR/VENDOR',
      'JENIS PEKERJAAN',
      'KELENGKAPAN DOKUMEN — Surat Tugas',
      'KELENGKAPAN DOKUMEN — JSA',
      'KELENGKAPAN DOKUMEN — Surat Izin Kerja',
      'KELENGKAPAN DOKUMEN — Form In/Out Barang',
      'KELENGKAPAN DOKUMEN — MSDS B3',
      'STATUS PEKERJAAN',
      'KETERANGAN',
    ],
    rows,
    filenameBase: `data-ijin-kerja-mhkn-${period.year === 'SEMUA' ? 'semua-tahun' : period.year}-${
      period.month === 'SEMUA' ? 'semua-bulan' : period.month
    }`,
  };
}
