import type {
  DisasterDrillActionPlan,
  DisasterDrillEvaluationEntry,
  DisasterDrillEvaluationValue,
  DisasterDrillReportPayload,
} from '../types/hse';

/**
 * Struktur Formulir Laporan Drill Emergency Bencana mengikuti persis
 * formulir unggahan pengguna MHKN/K3/034/2025-00: Informasi Latar
 * Belakang, Evaluasi Simulasi 10 area inti (kolom Ya, Lengkap /
 * Sebagian / Tidak / N/A / Keterangan), SIMPULAN DAN PERENCANAAN AKSI
 * untuk 7 area, dan penandatangan K3L / Kadept FMS-GA / Hospital
 * Director. Label butir disalin apa adanya dari formulir, termasuk
 * baris "Hal-hal penting lainnya:" di tiap area, sub-butir a–d
 * Evakuasi, "Apakah sistem akan memadai untuk 96 jam?", dan
 * "Deskripsikan perbaikan dari yang sebelumnya".
 *
 * Contoh isian yang tercetak pada baris "Hal-hal penting lainnya:"
 * formulir unggahan (mis. "Alur komunikasi code evakuasi belum tepat")
 * adalah isi contoh, bukan label butir, jadi tidak dijadikan label;
 * isian seperti itu ditampung kolom Keterangan butir tersebut.
 */

export const DISASTER_DRILL_REPORT_FORM_CODE = 'MHKN/K3/034/2025-00';
export const DISASTER_DRILL_REPORT_SUBCATEGORY = 'Laporan Drill Emergency Bencana';

export const DISASTER_DRILL_EVALUATION_VALUES: Array<
  Exclude<DisasterDrillEvaluationValue, ''>
> = ['Ya, Lengkap', 'Sebagian', 'Tidak', 'N/A'];

export interface DisasterDrillEvaluationItem {
  /** Id stabil kebab-case, kunci pada payload.evaluasi. */
  id: string;
  label: string;
}

export interface DisasterDrillEvaluationArea {
  id: string;
  label: string;
  items: DisasterDrillEvaluationItem[];
}

export const DISASTER_DRILL_EVALUATION_AREAS: DisasterDrillEvaluationArea[] = [
  {
    id: 'pemberitahuan-kejadian',
    label: 'Pemberitahuan Kejadian',
    items: [
      {
        id: 'aktivasi-manajemen-disaster',
        label:
          'Aktivasi manajemen disaster untuk semua potensi ancaman sesuai dengan struktur komando',
      },
      { id: 'pemberitahuan-semua-staff', label: 'Pemberitahuan kepada semua staff' },
      {
        id: 'pemberitahuan-autoritas-eksternal',
        label: 'Pemberitahuan kepada autoritas eksternal',
      },
      { id: 'pemberitahuan-hal-penting-lainnya', label: 'Hal-hal penting lainnya:' },
    ],
  },
  {
    id: 'komunikasi',
    label: 'Komunikasi',
    items: [
      { id: 'komunikasi-internal', label: 'Didalam rumah sakit (internal)' },
      {
        id: 'komunikasi-autoritas-luar-rs',
        label:
          'Dengan autoritas terkait diluar RS (pimpinan pemerintah, kepolisian, damkar, kesehatan masyarakat dan organisasi lainnya di komunitas)',
      },
      {
        id: 'komunikasi-terus-menerus-staff',
        label: 'Sistem komunikasi yang terus menerus kepada staff',
      },
      {
        id: 'komunikasi-pasien-keluarga-pengunjung',
        label: 'Dengan pasien/keluarga/pengunjung',
      },
      { id: 'komunikasi-hal-penting-lainnya', label: 'Hal-hal penting lainnya:' },
    ],
  },
  {
    id: 'mobilisasi-dan-alokasi-sumber-daya',
    label: 'Mobilisasi dan alokasi sumber daya',
    items: [
      { id: 'mobilisasi-responder', label: 'Responder' },
      {
        id: 'mobilisasi-penyedia-layanan-personel',
        label: 'Penyedia layanan dan personel lain',
      },
      { id: 'mobilisasi-teridentifikasi-perannya', label: 'Teridentifikasi perannya' },
      {
        id: 'mobilisasi-staff-fungsi-esensial',
        label: 'Staff telah ditunjuk untuk fungsi esensial yang harus dikerjakan',
      },
      { id: 'mobilisasi-peralatan', label: 'Peralatan' },
      {
        id: 'mobilisasi-penyedia-bmhp-obat-supplies',
        label: 'Penyedia BMHP, obat dan supplies lainnya',
      },
      { id: 'mobilisasi-alat-pelindung-diri', label: 'Alat pelindung diri' },
      { id: 'mobilisasi-transportasi', label: 'Transportasi' },
      { id: 'mobilisasi-security', label: 'Security' },
      { id: 'mobilisasi-hal-penting-lainnya', label: 'Hal-hal penting lainnya:' },
    ],
  },
  {
    id: 'keamanan-dan-keselamatan',
    label: 'Keamanan dan Keselamatan',
    items: [
      { id: 'keamanan-akses', label: 'Akses' },
      { id: 'keamanan-kontrol-kerusuhan', label: 'Kontrol kerusuhan' },
      { id: 'keamanan-kontrol-lalu-lintas', label: 'Kontrol lalu lintas' },
      { id: 'keamanan-kontrol-media-massa', label: 'Kontrol media massa' },
      { id: 'keamanan-hal-penting-lainnya', label: 'Hal-hal penting lainnya:' },
    ],
  },
  {
    id: 'tanggung-jawab-staff',
    label: 'Tanggung Jawab Staff',
    items: [
      { id: 'tanggung-jawab-komando-tim-bencana', label: 'Komando/tim bencana' },
      {
        id: 'tanggung-jawab-aktivitas-perawatan-layanan',
        label:
          'Aktivitas yang berhubungan dengan perawatan, penatalaksanaan dan layanan (contoh: penjadwalan, modifikasi, atau pemberhentian layanan, pengontrolan informasi terkait pasien, rujukan, dan transportasi pasien)',
      },
      {
        id: 'tanggung-jawab-peran-staff-alternatif',
        label:
          'Peran dan tanggung jawab staff alternatif (pasca mobilisasi) – termasuk sistem pengaturan sistem pelaporan',
      },
      { id: 'tanggung-jawab-penggunaan-apd', label: 'Penggunaan APD' },
      { id: 'tanggung-jawab-rotasi-staff-shift', label: 'Rotasi staff/perubahan shift' },
      {
        id: 'tanggung-jawab-metode-pembaharuan-data-staff',
        label: 'Metode pembaharuan data terbaru staff (termasuk staff yang dimobilisasi)',
      },
      {
        id: 'tanggung-jawab-aktivitas-mendukung-staff',
        label:
          'Aktivitas yang mendukung staff (tempat tinggal, transportasi, debriefing kejadian stress) – terutama bila staff juga menjadi korban dari bencana',
      },
      {
        id: 'tanggung-jawab-aktivitas-mendukung-keluarga-staff',
        label:
          'Aktivitas yang mendukung keluarga staff – terutama bila staff juga menjadi korban dari bencana',
      },
      { id: 'tanggung-jawab-hal-penting-lainnya', label: 'Hal-hal penting lainnya:' },
    ],
  },
  {
    id: 'manajemen-utilitas',
    label: 'Manajemen Utilitas',
    items: [
      {
        id: 'utilitas-rencana-alternatif',
        label:
          'Berbagai rencana alternatif untuk memenuhi kebutuhan utilitas gedung-gedung esensial dan kritikal',
      },
      { id: 'utilitas-hal-penting-lainnya', label: 'Hal-hal penting lainnya:' },
    ],
  },
  {
    id: 'manajemen-pasien',
    label: 'Manajemen Pasien',
    items: [
      { id: 'pasien-layanan-klinis', label: 'Penyediaan aktivitas layanan klinis' },
      {
        id: 'pasien-layanan-pendukung',
        label: 'Penyediaan aktivitas layanan pendukung (linen, BMHP, obat, dll)',
      },
      {
        id: 'pasien-triase',
        label: 'Proses yang berhubungan dengan aktivitas triase',
      },
      {
        id: 'pasien-identifikasi-penelusuran',
        label: 'Identifikasi pasien dan proses penelusuran',
      },
      { id: 'pasien-hal-penting-lainnya', label: 'Hal-hal penting lainnya:' },
    ],
  },
  {
    id: 'lain-lain',
    label: 'Lain –lain',
    items: [
      {
        id: 'lain-lain-isolasi-dekontaminasi',
        label: 'Isolasi dan dekontaminasi radioaktif, biologi, dan kimia',
      },
      {
        id: 'lain-lain-rencana-operasi-bencana',
        label:
          'Rencana operasi bencana terkait simulasi tersedia, komprehensif dan bermanfaat',
      },
      {
        id: 'lain-lain-sistem-memadai-96-jam',
        label: 'Apakah sistem akan memadai untuk 96 jam?',
      },
      { id: 'lain-lain-hal-penting-lainnya', label: 'Hal-hal penting lainnya:' },
    ],
  },
  {
    id: 'evakuasi',
    label: 'Evakuasi',
    items: [
      {
        id: 'evakuasi-seluruh-bangunan',
        label:
          'Evakuasi diseluruh bangunan (horizontal, dan bila sesuai termasuk vertikal)',
      },
      {
        id: 'evakuasi-alternatif-ruang-perawatan',
        label: 'Alternatif ruang perawatan:',
      },
      {
        id: 'evakuasi-a-transportasi-perpindahan',
        label: 'a. Sistem transportasi perpindahan pasien, staff, dan peralatan',
      },
      {
        id: 'evakuasi-b-transfer-layanan-alternatif',
        label:
          'b. Transfer ke dan dari layanan alternatif, kebutuhan pasien (medikasi, rekam medis)',
      },
      { id: 'evakuasi-c-telusur-pasien', label: 'c. Telusur pasien' },
      {
        id: 'evakuasi-d-komunikasi-antar-fasilitas',
        label: 'd. Komunikasi antar fasilitas – RS dan anternatif rawatan',
      },
      { id: 'evakuasi-hal-penting-lainnya', label: 'Hal-hal penting lainnya:' },
    ],
  },
  {
    id: 'evaluasi-efektivitas-perbaikan',
    label:
      'Evaluasi efektivitas perbaikan sebagai respons dari hasil evaluasi simulasi sebelumnya',
    items: [
      {
        id: 'evaluasi-efektivitas-deskripsi-perbaikan',
        label: 'Deskripsikan perbaikan dari yang sebelumnya',
      },
    ],
  },
];

/** Semua butir evaluasi rata (52 butir), urutan mengikuti formulir. */
export const DISASTER_DRILL_EVALUATION_ITEMS: DisasterDrillEvaluationItem[] =
  DISASTER_DRILL_EVALUATION_AREAS.flatMap((area) => area.items);

export const DISASTER_DRILL_EVALUATION_TOTAL = DISASTER_DRILL_EVALUATION_ITEMS.length;

export interface DisasterDrillConclusionArea {
  /** Id stabil kebab-case, kunci pada payload.rencanaAksi. */
  id: string;
  label: string;
}

/**
 * Tujuh area pada tabel SIMPULAN DAN PERENCANAAN AKSI formulir.
 * Id-nya memakai id area inti yang sama agar rencana aksi mudah
 * dipasangkan dengan area evaluasinya.
 */
export const DISASTER_DRILL_CONCLUSION_AREAS: DisasterDrillConclusionArea[] = [
  { id: 'pemberitahuan-kejadian', label: 'Pemberitahuan Kejadian' },
  { id: 'komunikasi', label: 'Komunikasi' },
  { id: 'keamanan-dan-keselamatan', label: 'Keamanan dan Keselamatan' },
  { id: 'tanggung-jawab-staff', label: 'Tanggung Jawab Staff' },
  { id: 'manajemen-utilitas', label: 'Manajemen Utilitas' },
  { id: 'manajemen-pasien', label: 'Manajemen Pasien' },
  { id: 'evakuasi', label: 'Evakuasi' },
];

function emptyEvaluation(): Record<string, DisasterDrillEvaluationEntry> {
  return Object.fromEntries(
    DISASTER_DRILL_EVALUATION_ITEMS.map((item) => [item.id, { value: '', keterangan: '' }])
  );
}

function emptyActionPlans(): Record<string, DisasterDrillActionPlan> {
  return Object.fromEntries(
    DISASTER_DRILL_CONCLUSION_AREAS.map((area) => [
      area.id,
      { isu: '', rencana: '', pic: '', deadline: '', keterangan: '' },
    ])
  );
}

/** Tanggal hari ini Asia/Jakarta dalam format YYYY-MM-DD. */
function todayJakarta(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

export function emptyDisasterDrillReportPayload(
  userName: string
): DisasterDrillReportPayload {
  return {
    tanggalSimulasi: todayJakarta(),
    koordinatorSimulasi: '',
    tipeSimulasi: '',
    deskripsiSimulasi: '',
    melibatkanKomunitas: '',
    melibatkanPimpinan: '',
    lokasi: '',
    unitKerjaTerlibat: '',
    estimasiMulai: '',
    pukulMulai: '',
    estimasiSelesai: '',
    pukulSelesai: '',
    tujuanUmum: '',
    namaPetugasPencatat: '',
    catatanPenting: '',
    evaluasi: emptyEvaluation(),
    simpulanSingkat: '',
    rencanaAksi: emptyActionPlans(),
    namaK3l: userName,
    namaKadeptFmsga: 'Suwari',
    namaHospitalDirector: 'dr. Deasy Sugesty Muktiyani, MARS',
  };
}

/**
 * Lengkapi payload tersimpan/draf lama dengan bawaan kosong agar semua
 * id butir evaluasi dan area rencana aksi selalu ada saat diedit.
 */
export function normalizeDisasterDrillReportPayload(
  data: Partial<DisasterDrillReportPayload> | null | undefined,
  userName: string
): DisasterDrillReportPayload {
  const base = emptyDisasterDrillReportPayload(userName);
  if (!data) return base;
  const evaluasi = emptyEvaluation();
  for (const item of DISASTER_DRILL_EVALUATION_ITEMS) {
    const entry = data.evaluasi?.[item.id];
    if (entry) {
      evaluasi[item.id] = {
        value: entry.value ?? '',
        keterangan: entry.keterangan ?? '',
      };
    }
  }
  const rencanaAksi = emptyActionPlans();
  for (const area of DISASTER_DRILL_CONCLUSION_AREAS) {
    const plan = data.rencanaAksi?.[area.id];
    if (plan) {
      rencanaAksi[area.id] = {
        isu: plan.isu ?? '',
        rencana: plan.rencana ?? '',
        pic: plan.pic ?? '',
        deadline: plan.deadline ?? '',
        keterangan: plan.keterangan ?? '',
      };
    }
  }
  return { ...base, ...data, evaluasi, rencanaAksi };
}

export interface DisasterDrillEvaluationCounts {
  yaLengkap: number;
  sebagian: number;
  tidak: number;
  na: number;
  belumDiisi: number;
  /** Total butir evaluasi pada formulir (52). */
  total: number;
}

/** Hitung pilihan evaluasi dari total butir formulir. */
export function countDisasterDrillEvaluation(
  evaluasi: Record<string, DisasterDrillEvaluationEntry> | null | undefined
): DisasterDrillEvaluationCounts {
  const counts: DisasterDrillEvaluationCounts = {
    yaLengkap: 0,
    sebagian: 0,
    tidak: 0,
    na: 0,
    belumDiisi: 0,
    total: DISASTER_DRILL_EVALUATION_TOTAL,
  };
  for (const item of DISASTER_DRILL_EVALUATION_ITEMS) {
    const value = evaluasi?.[item.id]?.value ?? '';
    if (value === 'Ya, Lengkap') counts.yaLengkap += 1;
    else if (value === 'Sebagian') counts.sebagian += 1;
    else if (value === 'Tidak') counts.tidak += 1;
    else if (value === 'N/A') counts.na += 1;
    else counts.belumDiisi += 1;
  }
  return counts;
}

/** True bila satu rencana aksi area simpulan ada isinya. */
export function isDisasterDrillActionPlanFilled(
  plan: DisasterDrillActionPlan | null | undefined
): boolean {
  if (!plan) return false;
  return [plan.isu, plan.rencana, plan.pic, plan.deadline, plan.keterangan].some(
    (v) => (v ?? '').trim() !== ''
  );
}

/**
 * Laporan perlu tindak lanjut bila ada butir evaluasi Sebagian/Tidak
 * atau ada rencana aksi simpulan yang terisi.
 */
export function disasterDrillReportNeedsFollowUp(
  payload: DisasterDrillReportPayload
): boolean {
  const counts = countDisasterDrillEvaluation(payload.evaluasi);
  if (counts.sebagian > 0 || counts.tidak > 0) return true;
  return DISASTER_DRILL_CONCLUSION_AREAS.some((area) =>
    isDisasterDrillActionPlanFilled(payload.rencanaAksi?.[area.id])
  );
}
