import type {
  IncidentFirstReporterType,
  IncidentOfficerImpact,
  IncidentReport,
  IncidentWorkScope,
  RiskLevel,
  SessionUser,
  WorkAccidentFormData,
} from '../types/hse';

export const WORK_ACCIDENT_DOC_CODE = 'MHKN/K3/026/2024/01';

export const KARYAWAN_TETAP_OPTIONS = [
  'Dokter',
  'Perawat',
  'Bidan',
  'Analis',
  'Sanitarian',
  'Teknisi',
  'Lain-lain',
] as const;

export const KARYAWAN_TIDAK_TETAP_OPTIONS = [
  'Unit Independent',
  'Pasien',
  'Pengunjung',
  'Pendamping Pasien',
  'Keluarga Pasien',
] as const;

export const INCIDENT_WORK_SCOPE_OPTIONS: IncidentWorkScope[] = [
  'Di dalam (Lingkungan kerja & Waktu kerja)',
  'Di Luar (Tugas Luar / Lalu Lintas)',
];

export const FIRST_REPORTER_OPTIONS: { code: 'a' | 'b' | 'c'; value: IncidentFirstReporterType }[] = [
  { code: 'a', value: 'Karyawan : Dokter/Perawat/Petugas lainnya' },
  { code: 'b', value: 'Pasien/Keluarga/pendamping pasien/Pengunjung' },
  { code: 'c', value: 'Lain-lain' },
];

export const OFFICER_IMPACT_OPTIONS: IncidentOfficerImpact[] = [
  'Tidak ada cedera',
  'Cedera ringan',
  'Cedera sedang',
  'Cedera berat',
  'Kematian',
];

export function mapOfficerImpactToSeverity(impact: IncidentOfficerImpact | ''): RiskLevel {
  switch (impact) {
    case 'Kematian':
      return 'Kritis';
    case 'Cedera berat':
      return 'Tinggi';
    case 'Cedera sedang':
      return 'Sedang';
    case 'Cedera ringan':
    case 'Tidak ada cedera':
    default:
      return 'Rendah';
  }
}

export function createEmptyWorkAccidentForm(user?: SessionUser): WorkAccidentFormData {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const currentTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

  return {
    docCode: WORK_ACCIDENT_DOC_CODE,
    nama: '',
    tempatTanggalLahir: '',
    jenisKelamin: '',
    umur: '',
    lamaKerja: '',
    // Tamu tanpa login wajib mengisi nama + unit sendiri; bawaan
    // "Tamu"/"Tamu (tanpa login)" tampak terisi tetapi ditolak
    // saat kirim (jebakan tampilan) — kosongkan untuk tamu.
    unitKerjaBagian: user?.accessRole === 'tamu' ? '' : user?.department || '',
    statusKorbanGroup: 'karyawan_tetap',
    statusKorbanDetail: '',
    statusKorbanLainnya: '',
    pembiayaan: '',
    tanggalLapor: todayIso,
    jamLapor: currentTime,
    tanggalKejadian: todayIso,
    jamKejadian: currentTime,
    lokasiKejadian: '',
    jenisInsidenLingkup: 'Di dalam (Lingkungan kerja & Waktu kerja)',
    jenisPekerjaanKecelakaan: '',
    bahanPaparan: '',
    sumberPaparanInfeksi: '',
    kronologis: '',
    pelaporPertamaKategori: 'Karyawan : Dokter/Perawat/Petugas lainnya',
    pelaporPertamaKeterangan: '',
    akibatPetugas: 'Cedera ringan',
    kerusakanAsset: '',
    kerusakanLingkungan: '',
    pertolonganPertama: '',
    tindakanOleh: '',
    hasilTindakan: '',
    seringTerjadiDiUnitLain: 'Tidak',
    nextFollowUp: '',
    pembuatLaporanNama: user?.accessRole === 'tamu' ? '' : user?.name || '',
    pembuatLaporanTtd: user?.accessRole === 'tamu' ? '' : user?.name || '',
    pembuatLaporanTanggal: todayIso,
    penerimaLaporanNama: '',
    penerimaLaporanTtd: '',
    penerimaLaporanTanggal: '',
    kotaPengesahan: 'Jakarta',
    tanggalPengesahan: todayIso,
    diketahuiOlehJabatan: 'Unit Head HSE',
    diketahuiOlehNama: '',
  };
}

export function formatIndonesianDateShort(isoDate?: string): string {
  if (!isoDate) return '-';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate;
  const [, year, month, day] = match;
  const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const mIdx = Number(month) - 1;
  if (mIdx < 0 || mIdx > 11) return isoDate;
  return `${Number(day)} ${months[mIdx]} ${year}`;
}

export function buildIncidentSummaryTitle(form: WorkAccidentFormData): string {
  const jobSnippet = form.jenisPekerjaanKecelakaan.trim().split('\n')[0]?.slice(0, 64);
  if (jobSnippet && form.nama.trim()) {
    return `${jobSnippet} — ${form.nama.trim()}`;
  }
  if (form.nama.trim() && form.lokasiKejadian.trim()) {
    return `Kecelakaan Kerja — ${form.nama.trim()} (${form.lokasiKejadian.trim()})`;
  }
  if (jobSnippet) return jobSnippet;
  if (form.nama.trim()) return `Pelaporan Kecelakaan Kerja — ${form.nama.trim()}`;
  return `Pelaporan Kecelakaan Kerja — ${form.lokasiKejadian.trim() || 'MHKN'}`;
}

export function formatVictimStatusLabel(form: WorkAccidentFormData): string {
  if (!form.statusKorbanDetail && !form.statusKorbanGroup) return '-';
  const groupLabel =
    form.statusKorbanGroup === 'karyawan_tetap'
      ? 'Karyawan tetap RS'
      : form.statusKorbanGroup === 'karyawan_tidak_tetap'
        ? 'Karyawan Tidak Tetap RS'
        : '';
  const detail =
    form.statusKorbanDetail === 'Lain-lain' && form.statusKorbanLainnya?.trim()
      ? `Lain-lain (${form.statusKorbanLainnya.trim()})`
      : form.statusKorbanDetail;
  return [groupLabel, detail].filter(Boolean).join(' — ') || '-';
}

/**
 * Ensures any IncidentReport (even seeded legacy incidents without formData)
 * can be rendered cleanly inside the official MHKN/K3/026/2024/01 preview & export sheet.
 */
export function resolveWorkAccidentFormData(incident: IncidentReport): WorkAccidentFormData {
  if (incident.formData) {
    return {
      ...incident.formData,
      docCode: incident.formData.docCode || WORK_ACCIDENT_DOC_CODE,
    };
  }
  const occurred = new Date(incident.occurredAt);
  const created = new Date(incident.createdAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  const toIsoDate = (d: Date) =>
    Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toTime = (d: Date) =>
    Number.isNaN(d.getTime()) ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  const mappedImpact: IncidentOfficerImpact =
    incident.severity === 'Kritis'
      ? 'Cedera berat'
      : incident.severity === 'Tinggi'
        ? 'Cedera sedang'
        : incident.severity === 'Sedang'
          ? 'Cedera ringan'
          : 'Tidak ada cedera';

  return {
    docCode: WORK_ACCIDENT_DOC_CODE,
    nama: incident.affectedPerson || incident.reporterName,
    tempatTanggalLahir: '',
    jenisKelamin: '',
    umur: '',
    lamaKerja: '',
    unitKerjaBagian: incident.unitPelapor,
    statusKorbanGroup: 'karyawan_tetap',
    statusKorbanDetail: '',
    pembiayaan: '',
    tanggalLapor: toIsoDate(created),
    jamLapor: toTime(created),
    tanggalKejadian: toIsoDate(occurred),
    jamKejadian: toTime(occurred),
    lokasiKejadian: incident.location,
    jenisInsidenLingkup: 'Di dalam (Lingkungan kerja & Waktu kerja)',
    jenisPekerjaanKecelakaan: incident.title,
    bahanPaparan: '',
    sumberPaparanInfeksi: '',
    kronologis: incident.description,
    pelaporPertamaKategori: 'Karyawan : Dokter/Perawat/Petugas lainnya',
    pelaporPertamaKeterangan: incident.reporterName,
    akibatPetugas: mappedImpact,
    kerusakanAsset: '-',
    kerusakanLingkungan: '-',
    pertolonganPertama: incident.immediateAction,
    tindakanOleh: incident.reporterName,
    hasilTindakan: incident.overallStatus,
    seringTerjadiDiUnitLain: 'Tidak',
    nextFollowUp: '',
    pembuatLaporanNama: incident.reporterName,
    pembuatLaporanTtd: incident.reporterName,
    pembuatLaporanTanggal: toIsoDate(created),
    penerimaLaporanNama: '',
    penerimaLaporanTtd: '',
    penerimaLaporanTanggal: '',
    kotaPengesahan: 'Jakarta',
    tanggalPengesahan: toIsoDate(created),
    diketahuiOlehJabatan: 'Unit Head HSE',
    diketahuiOlehNama: '',
  };
}
