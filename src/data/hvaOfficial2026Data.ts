// Official Hazard Vulnerability Assessment (HVA) 2026 — Mayapada Hospital Kuningan
// Adopted from Kaiser Permanente HVA Tool aligned with JCI 7th Edition (FMS 5 – FMS 12)

import { normalizeSignatoryTitles } from '../utils/signerTitles';
import { getCurrentAccessRole, isFullAccess } from '../utils/authAccess';
import { queuePenilaianSync } from '../utils/penilaianSheets';

export type BuiltinHvaFmsId =
  | 'fms5'
  | 'fms6'
  | 'fms7'
  | 'fms8'
  | 'fms9'
  | 'fms10'
  | 'fms11'
  | 'fms12';

// FMS tambahan buatan pengguna memakai id 'custom-<nomor>-<acak>' sehingga
// tipe id dibuka untuk string lain di luar delapan FMS bawaan.
export type HvaFmsId = BuiltinHvaFmsId | (string & {});

export type HvaScoreValue = 0 | 1 | 2 | 3;

export interface HvaEventRow {
  id: string;
  event: string;
  probability: HvaScoreValue;
  humanImpact: HvaScoreValue;
  propertyImpact: HvaScoreValue;
  businessImpact: HvaScoreValue;
  preparedness: HvaScoreValue;
  internalResponse: HvaScoreValue;
  externalResponse: HvaScoreValue;
  notes?: string;
}

export interface HvaFmsCategoryMeta {
  id: HvaFmsId;
  code: string;
  shortName: string;
  indonesianTitle: string;
  englishTitle: string;
  sheetSubtitle: string;
  chartColor: string;
  badgeColor: string;
  probabilitySource: string;
  preparedness0: string[];
  preparedness1: string;
  preparedness2: string;
  preparedness3: string;
  internal0: string[];
  internal1: string;
  internal2: string;
  internal3: string;
  external0: string[];
  external1: string;
  external2: string;
  external3: string;
}

export interface HvaSignatory {
  roleLabel: string;
  name: string;
  title: string;
}

export interface HvaYearWorkbook {
  year: number;
  updatedAt: string;
  categories: Record<HvaFmsId, HvaEventRow[]>;
  signatories: HvaSignatory[];
  /** Pemetaan standar JCI 6th/SNARS 1.1 -> JCI 7th (dapat diedit pengguna). */
  jciMapping?: JciMappingData;
}

export interface JciMappingItem {
  id: string;
  code: string;
  label: string;
  /** Tautan ke tabel penilaian HVA (hanya item sisi JCI 7th FMS 5-12). */
  fmsId?: HvaFmsId;
  isNew?: boolean;
}

export interface JciMappingArrow {
  fromId: string;
  toId: string;
  accent?: string;
}

export interface JciMappingData {
  leftTitle: string;
  rightTitle: string;
  leftItems: JciMappingItem[];
  rightItems: JciMappingItem[];
  arrows: JciMappingArrow[];
}

/** Pemetaan bawaan halaman 13 dokumen HVA resmi MHKN. */
export const DEFAULT_JCI_MAPPING: JciMappingData = {
  leftTitle: 'JCI 6th Edition / SNARS 1.1',
  rightTitle: 'JCI 7th Edition (FMS 1 – 13)',
  leftItems: [
    { id: 'jci6-fms1', code: 'FMS 1', label: 'Laws & Regulasi' },
    { id: 'jci6-fms2', code: 'FMS 2', label: 'Fasilitas Keselamatan Rencana' },
    { id: 'jci6-fms3', code: 'FMS 3', label: 'Qualified Individual' },
    { id: 'jci6-fms4', code: 'FMS 4', label: 'Keselamatan & Keamanan' },
    { id: 'jci6-fms5', code: 'FMS 5', label: 'Bahan Berbahaya & Limbah' },
    { id: 'jci6-fms6', code: 'FMS 6', label: 'Disaster Preparedness' },
    { id: 'jci6-fms7', code: 'FMS 7', label: 'Keselamatan Kebakaran' },
    { id: 'jci6-fms8', code: 'FMS 8', label: 'Peralatan Medis' },
    { id: 'jci6-fms9', code: 'FMS 9', label: 'Utility Systems' },
    { id: 'jci6-fms10', code: 'FMS 10', label: 'Monitoring Data' },
    { id: 'jci6-fms11', code: 'FMS 11', label: 'Education & Pelatihan' },
  ],
  rightItems: [
    { id: 'jci7-fms1', code: 'FMS 1', label: 'Leadership & Planning' },
    { id: 'jci7-fms2', code: 'FMS 2', label: 'Laws, Regulasi & Inspeksi' },
    { id: 'jci7-fms3', code: 'FMS 3', label: 'Qualified Individual & Risiko Rencana' },
    { id: 'jci7-fms4', code: 'FMS 4', label: 'Staf Education & Pelatihan' },
    { id: 'jci7-fms5', code: 'FMS 5', label: 'Keselamatan', fmsId: 'fms5' },
    { id: 'jci7-fms6', code: 'FMS 6', label: 'Security', fmsId: 'fms6' },
    { id: 'jci7-fms7', code: 'FMS 7', label: 'Bahan Berbahaya & Limbah', fmsId: 'fms7' },
    { id: 'jci7-fms8', code: 'FMS 8', label: 'Keselamatan Kebakaran', fmsId: 'fms8' },
    { id: 'jci7-fms9', code: 'FMS 9', label: 'Peralatan Medis', fmsId: 'fms9' },
    { id: 'jci7-fms10', code: 'FMS 10', label: 'Utility Systems', fmsId: 'fms10' },
    { id: 'jci7-fms11', code: 'FMS 11', label: 'Disaster Preparedness', fmsId: 'fms11' },
    { id: 'jci7-fms12', code: 'FMS 12', label: 'Construction & Renovation', fmsId: 'fms12', isNew: true },
    { id: 'jci7-fms13', code: 'FMS 13', label: 'FMS Monitoring & Improvement' },
  ],
  arrows: [
    { fromId: 'jci6-fms1', toId: 'jci7-fms2' },
    { fromId: 'jci6-fms2', toId: 'jci7-fms1' },
    { fromId: 'jci6-fms3', toId: 'jci7-fms3' },
    { fromId: 'jci6-fms4', toId: 'jci7-fms5', accent: '#F59E0B' },
    { fromId: 'jci6-fms4', toId: 'jci7-fms6', accent: '#9333EA' },
    { fromId: 'jci6-fms5', toId: 'jci7-fms7', accent: '#10B981' },
    { fromId: 'jci6-fms6', toId: 'jci7-fms11', accent: '#DC2626' },
    { fromId: 'jci6-fms7', toId: 'jci7-fms8', accent: '#2563EB' },
    { fromId: 'jci6-fms8', toId: 'jci7-fms9', accent: '#6366F1' },
    { fromId: 'jci6-fms9', toId: 'jci7-fms10', accent: '#0054A6' },
    { fromId: 'jci6-fms10', toId: 'jci7-fms13' },
    { fromId: 'jci6-fms11', toId: 'jci7-fms4' },
  ],
};

export function cloneJciMapping(mapping: JciMappingData): JciMappingData {
  return {
    leftTitle: mapping.leftTitle,
    rightTitle: mapping.rightTitle,
    leftItems: mapping.leftItems.map((item) => ({ ...item })),
    rightItems: mapping.rightItems.map((item) => ({ ...item })),
    arrows: mapping.arrows.map((arrow) => ({ ...arrow })),
  };
}

export function isValidJciMapping(value: unknown): value is JciMappingData {
  if (!value || typeof value !== 'object') return false;
  const m = value as Partial<JciMappingData>;
  const itemsOk = (items: unknown): items is JciMappingItem[] =>
    Array.isArray(items) &&
    items.length > 0 &&
    items.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof (item as JciMappingItem).id === 'string' &&
        typeof (item as JciMappingItem).code === 'string' &&
        typeof (item as JciMappingItem).label === 'string'
    );
  return (
    typeof m.leftTitle === 'string' &&
    typeof m.rightTitle === 'string' &&
    itemsOk(m.leftItems) &&
    itemsOk(m.rightItems) &&
    Array.isArray(m.arrows)
  );
}

/**
 * Normalisasi pemetaan JCI dari sumber mana pun (workbook lama, draf,
 * data tersimpan). Data yang tidak lengkap/tidak valid diganti pemetaan
 * bawaan; item dan panah yang rusak dibuang agar render tidak berhenti.
 */
export function sanitizeJciMapping(value: unknown): JciMappingData {
  if (!isValidJciMapping(value)) return cloneJciMapping(DEFAULT_JCI_MAPPING);
  const cleanItems = (items: JciMappingItem[]): JciMappingItem[] =>
    items
      .filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          typeof item.code === 'string' &&
          typeof item.label === 'string'
      )
      .map((item) => ({
        id: item.id,
        code: item.code,
        label: item.label,
        fmsId:
          item.fmsId && HVA_FMS_META[item.fmsId as BuiltinHvaFmsId]
            ? item.fmsId
            : undefined,
        isNew: item.isNew ? true : undefined,
      }));
  const leftItems = cleanItems(value.leftItems);
  const rightItems = cleanItems(value.rightItems);
  if (leftItems.length === 0 || rightItems.length === 0) {
    return cloneJciMapping(DEFAULT_JCI_MAPPING);
  }
  const leftIds = new Set(leftItems.map((i) => i.id));
  const rightIds = new Set(rightItems.map((i) => i.id));
  const arrows = (Array.isArray(value.arrows) ? value.arrows : [])
    .filter(
      (a) =>
        a &&
        typeof a.fromId === 'string' &&
        typeof a.toId === 'string' &&
        leftIds.has(a.fromId) &&
        rightIds.has(a.toId)
    )
    .map((a) => ({
      fromId: a.fromId,
      toId: a.toId,
      accent: typeof a.accent === 'string' ? a.accent : undefined,
    }));
  return {
    leftTitle: value.leftTitle,
    rightTitle: value.rightTitle,
    leftItems,
    rightItems,
    arrows,
  };
}

export const HVA_FMS_ORDER: BuiltinHvaFmsId[] = [
  'fms5',
  'fms6',
  'fms7',
  'fms8',
  'fms9',
  'fms10',
  'fms11',
  'fms12',
];

export const HVA_PROBABILITY_RUBRIC: Array<{ score: HvaScoreValue; label: string; description: string }> = [
  { score: 0, label: '0 = Tidak Terdata', description: 'Peristiwa tidak pernah terjadi' },
  {
    score: 1,
    label: '1 = Rendah',
    description: 'Peristiwa pernah terjadi di RS lebih dari 10 tahun yang lalu / tidak mungkin terjadi',
  },
  {
    score: 2,
    label: '2 = Sedang',
    description: 'Peristiwa pernah terjadi di RS pada waktu 3 - 10 tahun yang lalu',
  },
  {
    score: 3,
    label: '3 = Tinggi',
    description: 'Peristiwa terjadi dalam kurun 3 tahun terakhir',
  },
];

export const HVA_SEVERITY_RUBRIC: Array<{ score: HvaScoreValue; label: string; description: string }> = [
  {
    score: 0,
    label: '0 = Tidak Terdata',
    description: 'Tidak mungkin ada dampak karena peristiwa tidak mungkin terjadi',
  },
  {
    score: 1,
    label: '1 = Rendah',
    description:
      'Dampak kecil/rendah terhadap manusia, peralatan dan perusahaan. Dampak terhadap manusia berupa cidera ringan',
  },
  {
    score: 2,
    label: '2 = Sedang',
    description:
      'Dampak sedang/menengah terhadap manusia, peralatan dan perusahaan. Dampak terhadap manusia berupa cidera berat',
  },
  {
    score: 3,
    label: '3 = Tinggi',
    description:
      'Dampak besar/tinggi terhadap manusia, peralatan dan perusahaan. Dampak terhadap manusia berupa kematian. Dampak terhadap perusahaan berupa penutupan pelayanan rumah sakit',
  },
];

export const HVA_MITIGATION_SCALE_LABELS: Array<{ score: HvaScoreValue; label: string }> = [
  { score: 0, label: '0 = Tinggi (Optimal)' },
  { score: 1, label: '1 = Sedang' },
  { score: 2, label: '2 = Rendah' },
  { score: 3, label: '3 = Tidak Pernah' },
];

export const HVA_FMS_META: Record<BuiltinHvaFmsId, HvaFmsCategoryMeta> = {
  fms5: {
    id: 'fms5',
    code: 'FMS 5',
    shortName: 'Keselamatan',
    indonesianTitle: 'FMS 5 (Keselamatan)',
    englishTitle: 'FMS 5 - Keselamatan',
    sheetSubtitle: 'PENILAIAN KERENTANAN TERKAIT KESELAMATAN (SAFETY)',
    chartColor: '#F59E0B',
    badgeColor: '#EA580C',
    probabilitySource:
      'Terjadinya peristiwa insiden dan nyaris celaka di RS, sumber data dari data Laporan Insiden.',
    preparedness0: [
      'Hirarki pengendalian bahaya K3 minimal 4 sudah dilakukan:',
      'Eliminasi: menghilangkan sumber bahaya.',
      'Substitusi: mengganti alat/mesin/bahan yang memiliki risiko lebih kecil.',
      'Rekayasa engineering/perancangan: modifikasi/perancangan alat/mesin/tempat kerja yang lebih aman.',
      'Administrasi: SPO, pelatihan, durasi kerja, tanda bahaya, rambu, poster, label.',
      'Alat Pelindung Diri atau alat proteksi tenaga kerja.',
    ],
    preparedness1: 'Sudah dilakukan 3 pengendalian bahaya K3',
    preparedness2: 'Sudah dilakukan 2 pengendalian bahaya K3',
    preparedness3: 'Sudah dilakukan 1 atau tidak ada pengendalian bahaya K3',
    internal0: [
      'Tanggap internal sudah efektif, respon cepat dan sesuai target:',
      'Penunjukan unit kerja yang merespon ketika peristiwa terjadi tercantum dalam SPO;',
      'Prosedur penanganan korban;',
      'Sistem pelaporan dan investigasi kejadian;',
      'Pengamanan area kejadian.',
    ],
    internal1: 'Sudah dilakukan 3 penanganan internal',
    internal2: 'Sudah dilakukan 2 penanganan internal',
    internal3: 'Sudah dilakukan 1 penanganan internal',
    external0: [
      'Memiliki prosedur/kontak komunikasi serta kerjasama dengan instansi terkait (Disnaker, Damkar, BPJS TK, RS Rekanan, Kepolisian dll);',
      'Komunikasi eksternal kontraktor, pemasok, pengunjung, tamu, masyarakat sekitar & pihak ketiga;',
      'Mekanisme pelaporan eksternal dari adanya kejadian;',
      'Mekanisme penginformasian serta kompensasi terhadap keluarga korban.',
    ],
    external1: 'Sudah dilakukan 3 penanganan external',
    external2: 'Sudah dilakukan 2 penanganan external',
    external3: 'Sudah dilakukan 1 penanganan external',
  },
  fms6: {
    id: 'fms6',
    code: 'FMS 6',
    shortName: 'Security',
    indonesianTitle: 'FMS 6 (Keamanan)',
    englishTitle: 'FMS 6 - Security',
    sheetSubtitle: 'PENILAIAN KERENTANAN TERKAIT KEAMANAN (SECURITY)',
    chartColor: '#9333EA',
    badgeColor: '#00A651',
    probabilitySource:
      'Terjadinya peristiwa di area RS, sumber data dari data Laporan Insiden, laporan keamanan, laporan kejadian Kode Hitam dan Kode Abu-abu.',
    preparedness0: [
      'SPO penanganan kejadian;',
      'Sudah dilakukan sosialisasi dan pelatihan ke unit kerja terkait;',
      'Prosedur mekanisme komunikasi darurat;',
      'Ketersediaan peralatan penanganan kejadian dan pengecekan rutin.',
    ],
    preparedness1: 'Sudah dilakukan 3 penanganan keamanan',
    preparedness2: 'Sudah dilakukan 2 penanganan keamanan',
    preparedness3: 'Sudah dilakukan 1 penanganan keamanan',
    internal0: [
      'Penunjukan personil atau tim security dan unit kerja terkait yang merespon ketika peristiwa terjadi;',
      'Prosedur penanganan pelaku dan korban;',
      'Sistem pelaporan dan investigasi kejadian;',
      'Pengamanan area kejadian.',
    ],
    internal1: 'Sudah dilakukan 3 penanganan internal',
    internal2: 'Sudah dilakukan 2 penanganan internal',
    internal3: 'Sudah dilakukan 1 penanganan internal',
    external0: [
      'Memiliki prosedur/kontak komunikasi serta kerjasama dengan instansi terkait (Kepolisian dll);',
      'Komunikasi eksternal kontraktor, pemasok, pengunjung, tamu, masyarakat sekitar & pihak ketiga;',
      'Mekanisme pelaporan eksternal dari adanya kejadian;',
      'Mekanisme penginformasian serta kompensasi terhadap keluarga korban.',
    ],
    external1: 'Sudah dilakukan 3 penanganan external',
    external2: 'Sudah dilakukan 2 penanganan external',
    external3: 'Sudah dilakukan 1 penanganan external',
  },
  fms7: {
    id: 'fms7',
    code: 'FMS 7',
    shortName: 'Bahan Berbahaya & Limbah',
    indonesianTitle: 'FMS 7 (Bahan Berbahaya)',
    englishTitle: 'FMS 7 - Bahan Berbahaya & Limbah',
    sheetSubtitle: 'PENILAIAN KERENTANAN KARENA BAHAN BERBAHAYA',
    chartColor: '#10B981',
    badgeColor: '#0284C7',
    probabilitySource:
      'Terjadinya peristiwa di area RS, sumber data dari data Laporan Insiden, data kejadian tumpahan/paparan, data penggunaan Kit Penanganan Tumpahan.',
    preparedness0: [
      'SPO penanganan kejadian;',
      'Ketersediaan peralatan penanganan peristiwa: Kit Penanganan Tumpahan, eyewash, pancuran keselamatan, kotak P3K dll dan pemeriksaan rutin;',
      'Pemenuhan administrasi seperti pelatihan, tanda bahaya, rambu, poster, label, perijinan dll;',
      'Alat Pelindung Diri atau alat proteksi alat dan ruangan.',
    ],
    preparedness1: 'Sudah dilakukan 3 penanganan bahaya',
    preparedness2: 'Sudah dilakukan 2 penanganan bahaya',
    preparedness3: 'Sudah dilakukan 1 penanganan bahaya',
    internal0: [
      'Mekanisme sistem pelaporan dan investigasi kejadian;',
      'Unit kerja terkait memiliki dan menjalankan prosedur penanganan yang diberlakukan di unit tersebut;',
      'Prosedur penanganan material B3 dan limbah B3 yang mengkontaminasi atau mengalami kebocoran;',
      'Prosedur penanganan korban;',
      'Pengamanan area kejadian dan area terpapar.',
    ],
    internal1: 'Sudah dilakukan 3-4 penanganan internal',
    internal2: 'Sudah dilakukan 2 penanganan internal',
    internal3: 'Sudah dilakukan 1 penanganan internal',
    external0: [
      'Memiliki prosedur/kontak komunikasi serta kerjasama dengan instansi terkait (KLH, Bapeten, Batan dll);',
      'Komunikasi eksternal kontraktor, pemasok, pengunjung, tamu, masyarakat sekitar & pihak ketiga;',
      'Mekanisme pelaporan eksternal dari adanya kejadian;',
      'Mekanisme penginformasian serta kompensasi terhadap keluarga korban atau masyarakat terdampak.',
    ],
    external1: 'Sudah dilakukan 3 penanganan external',
    external2: 'Sudah dilakukan 2 penanganan external',
    external3: 'Sudah dilakukan 1 penanganan external',
  },
  fms8: {
    id: 'fms8',
    code: 'FMS 8',
    shortName: 'Keselamatan Kebakaran',
    indonesianTitle: 'FMS 8 (Kebakaran)',
    englishTitle: 'FMS 8 - Keselamatan Kebakaran',
    sheetSubtitle: 'PENILAIAN KERENTANAN KARENA KEBAKARAN',
    chartColor: '#2563EB',
    badgeColor: '#DC2626',
    probabilitySource:
      'Terjadinya peristiwa di area RS, sumber data dari data Laporan Insiden, laporan kejadian Kode Merah.',
    preparedness0: [
      'SPO penanganan kejadian;',
      'Proteksi kebakaran aktif dan pasif area tersebut serta perijinan;',
      'Sosialisasi dan simulasi penanganan kejadian;',
      'Perawatan dan pemeriksaan rutin.',
    ],
    preparedness1: 'Sudah dilakukan 3 penanganan bahaya',
    preparedness2: 'Sudah dilakukan 2 penanganan bahaya',
    preparedness3: 'Sudah dilakukan 1 penanganan bahaya',
    internal0: [
      'Unit kerja terkait memiliki dan menjalankan prosedur penanganan yang diberlakukan di unit tersebut;',
      'Prosedur komunikasi darurat internal;',
      'Sistem pelaporan dan investigasi kejadian;',
      'Pengamanan area kejadian.',
    ],
    internal1: 'Sudah dilakukan 3 penanganan internal',
    internal2: 'Sudah dilakukan 2 penanganan internal',
    internal3: 'Sudah dilakukan 1 penanganan internal',
    external0: [
      'Memiliki prosedur/kontak komunikasi serta kerjasama dengan instansi terkait (Damkar, Disnaker, Kepolisian, kawasan dll);',
      'Komunikasi eksternal kontraktor, pemasok, pengunjung, tamu, masyarakat sekitar & pihak ketiga;',
      'Melibatkan pihak eksternal dalam melaksanakan simulasi;',
      'Mekanisme penginformasian serta kompensasi terhadap keluarga korban atau masyarakat terdampak.',
    ],
    external1: 'Sudah dilakukan 3 penanganan external',
    external2: 'Sudah dilakukan 2 penanganan external',
    external3: 'Sudah dilakukan 1 penanganan external',
  },
  fms9: {
    id: 'fms9',
    code: 'FMS 9',
    shortName: 'Peralatan Medis',
    indonesianTitle: 'FMS 9 (Peralatan Medis)',
    englishTitle: 'FMS 9 - Peralatan Medis',
    sheetSubtitle: 'PENILAIAN KERENTANAN KARENA PERALATAN MEDIS',
    chartColor: '#6366F1',
    badgeColor: '#CA8A04',
    probabilitySource:
      'Terjadinya kerusakan peralatan medis RS, sumber data dari data AMS, laporan kerusakan alat/work order.',
    preparedness0: [
      'Tersedia alternatif suplai cadangan atau prosedur trouble shooting;',
      'Bekerja sama dengan vendor yang dapat mensuplai kekurangan sumberdaya atau penanganan kejadian;',
      'Terdapat SOP dalam penanganan kejadian.',
    ],
    preparedness1: 'Sudah dilakukan 2 penanganan bahaya',
    preparedness2: 'Sudah dilakukan 1 penanganan bahaya',
    preparedness3: 'Tidak ada upaya penanganan',
    internal0: [
      'Telah dibentuk tim penanganan kejadian khusus;',
      'Sistem penyuplai cadangan terkoneksi langsung pada sistem;',
      'Ditetapkan penanggungjawab khusus bila kejadian terjadi.',
    ],
    internal1: 'Sudah dilakukan 2 penanganan internal',
    internal2: 'Sudah dilakukan 1 penanganan internal',
    internal3: 'Tidak ada upaya penanganan',
    external0: [
      'Memiliki prosedur/kontak komunikasi dengan instansi terkait pada saat kejadian;',
      'Bekerjasama dengan instansi terkait atau perusahaan sekitar dalam penanganan kejadian;',
      'Memiliki prosedur tertulis kerjasama dengan instansi terkait atau perusahaan sekitar.',
    ],
    external1: 'Sudah dilakukan 2 penanganan external',
    external2: 'Sudah dilakukan 1 penanganan external',
    external3: 'Tidak ada upaya penanganan',
  },
  fms10: {
    id: 'fms10',
    code: 'FMS 10',
    shortName: 'Utility Systems',
    indonesianTitle: 'FMS 10 (Utilitas)',
    englishTitle: 'FMS 10 - Utility Systems',
    sheetSubtitle: 'PENILAIAN KERENTANAN KARENA UTILITAS',
    chartColor: '#0054A6',
    badgeColor: '#EAB308',
    probabilitySource:
      'Terjadinya gangguan utilitas RS, sumber data dari data AMS, laporan kerusakan alat/work order.',
    preparedness0: [
      'Tersedia alternatif suplai cadangan atau prosedur trouble shooting;',
      'Bekerja sama dengan vendor yang dapat mensuplai kekurangan sumberdaya atau penanganan kejadian;',
      'Terdapat SOP dalam penanganan kejadian.',
    ],
    preparedness1: 'Sudah dilakukan 2 penanganan bahaya',
    preparedness2: 'Sudah dilakukan 1 penanganan bahaya',
    preparedness3: 'Tidak ada upaya penanganan',
    internal0: [
      'Telah dibentuk tim penanganan kejadian khusus;',
      'Sistem penyuplai cadangan terkoneksi langsung pada sistem;',
      'Ditetapkan penanggungjawab khusus bila kejadian terjadi.',
    ],
    internal1: 'Sudah dilakukan 2 penanganan internal',
    internal2: 'Sudah dilakukan 1 penanganan internal',
    internal3: 'Tidak ada upaya penanganan',
    external0: [
      'Memiliki prosedur/kontak komunikasi dengan instansi terkait pada saat kejadian;',
      'Bekerjasama dengan instansi terkait atau perusahaan sekitar dalam penanganan kejadian;',
      'Memiliki prosedur tertulis kerjasama dengan instansi terkait atau perusahaan sekitar.',
    ],
    external1: 'Sudah dilakukan 2 penanganan external',
    external2: 'Sudah dilakukan 1 penanganan external',
    external3: 'Tidak ada upaya penanganan',
  },
  fms11: {
    id: 'fms11',
    code: 'FMS 11',
    shortName: 'Disaster Preparedness',
    indonesianTitle: 'FMS 11 (Bencana Alam)',
    englishTitle: 'FMS 11 - Disaster Preparedness',
    sheetSubtitle: 'PENILAIAN KERENTANAN KARENA BENCANA ALAM',
    chartColor: '#DC2626',
    badgeColor: '#EA580C',
    probabilitySource:
      'Terjadinya peristiwa bencana alam di wilayah RS berada, sumber data dari https://inarisk.bnpb.go.id/.',
    preparedness0: [
      'Dilakukan pengecekan berkala peralatan penanggulangan bencana (jalur evakuasi, alat evakuasi pasien, kotak K3 dll);',
      'Dilakukan sosialisasi keadaan darurat atau drill melibatkan unit kerja terkait;',
      'Telah tersedia SOP penanggulangan bencana/mitigasi bencana pada unit kerja terkait;',
      'Telah dibentuk tim Tanggap Darurat atau Bencana.',
    ],
    preparedness1: 'Sudah dilakukan 3 penanganan bahaya',
    preparedness2: 'Sudah dilakukan 2 penanganan bahaya',
    preparedness3: 'Sudah dilakukan 1 penanganan bahaya',
    internal0: [
      'Telah dibentuk Tim Tanggap Darurat setiap unit kerja yang selalu terupdate setiap pergantian shift;',
      'Telah ditetapkan tanggungjawab masing-masing unit kerja/dept. pada saat terjadi keadaan darurat atau bencana;',
      'Sistem pelaporan dan investigasi kejadian;',
      'Prosedur penanganan korban dari eksternal.',
    ],
    internal1: 'Sudah dilakukan 3 penanganan internal',
    internal2: 'Sudah dilakukan 2 penanganan internal',
    internal3: 'Sudah dilakukan 1 penanganan internal',
    external0: [
      'Memiliki prosedur/kontak komunikasi dengan instansi terkait pada saat bencana terjadi;',
      'Menjalin kerjasama dengan instansi terkait setempat (Damkar, Polres setempat, PMI, RS sekitar, BNPB);',
      'Melibatkan instansi terkait pada saat pelaksanaan drill;',
      'Mekanisme penginformasian serta kompensasi terhadap keluarga korban atau masyarakat terdampak.',
    ],
    external1: 'Sudah dilakukan 3 penanganan external',
    external2: 'Sudah dilakukan 2 penanganan external',
    external3: 'Sudah dilakukan 1 penanganan external',
  },
  fms12: {
    id: 'fms12',
    code: 'FMS 12',
    shortName: 'Construction & Renovation',
    indonesianTitle: 'FMS 12 (Konstruksi & Renovasi)',
    englishTitle: 'FMS 12 - Construction & Renovation',
    sheetSubtitle: 'PENILAIAN KERENTANAN KARENA KONSTRUKSI DAN RENOVASI',
    chartColor: '#0EA5E9',
    badgeColor: '#F97316',
    probabilitySource:
      'Terjadinya peristiwa di area RS, sumber data dari data formulir PCRA dan ICRA.',
    preparedness0: [
      'Prosedur mekanisme pengisian PCRA dan monitoring PCRA;',
      'Induksi keselamatan terhadap kontraktor;',
      'Prosedur mekanisme komunikasi darurat oleh kontraktor;',
      'Alat pelindung diri tenaga kerja dan peralatan proteksi terhadap bahaya.',
    ],
    preparedness1: 'Sudah dilakukan 3 penanganan bahaya',
    preparedness2: 'Sudah dilakukan 2 penanganan bahaya',
    preparedness3: 'Sudah dilakukan 1 penanganan bahaya',
    internal0: [
      'Menentukan unit kerja yang memberikan pelaporan dampak adanya kegiatan;',
      'Ditetapkan penanggungjawab khusus bila kejadian terjadi;',
      'Pengamanan area kejadian;',
      'Prosedur penanganan korban.',
    ],
    internal1: 'Sudah dilakukan 3 penanganan internal',
    internal2: 'Sudah dilakukan 2 penanganan internal',
    internal3: 'Sudah dilakukan 1 penanganan internal',
    external0: [
      'Memiliki prosedur/kontak komunikasi serta kerjasama dengan instansi terkait (Disnaker, Damkar, BPJS TK, RS Rekanan, Kepolisian dll);',
      'Komunikasi eksternal kontraktor, pemasok, pengunjung, tamu, masyarakat sekitar & pihak ketiga;',
      'Mekanisme pelaporan eksternal dari adanya kejadian;',
      'Mekanisme kompensasi dari kontraktor kepada RS.',
    ],
    external1: 'Sudah dilakukan 3 penanganan external',
    external2: 'Sudah dilakukan 2 penanganan external',
    external3: 'Sudah dilakukan 1 penanganan external',
  },
};

export const OFFICIAL_HVA_2026_SIGNATORIES: HvaSignatory[] = [
  { roleLabel: 'Dibuat Oleh', name: 'Dedi Handoko', title: 'Unit Head HSE' },
  { roleLabel: 'Diketahui Oleh', name: 'Suwari', title: 'Kadept FMSGA' },
  {
    roleLabel: 'DiReview Oleh',
    name: 'Dwi Novrita Maulidia',
    title: 'Kadept PSQRM',
  },
  {
    roleLabel: 'Disetujui Oleh',
    name: 'dr. Deasy Sugesty Muktiyani, MARS',
    title: 'Hospital Director',
  },
];

function row(
  id: string,
  event: string,
  probability: HvaScoreValue,
  humanImpact: HvaScoreValue,
  propertyImpact: HvaScoreValue,
  businessImpact: HvaScoreValue,
  preparedness: HvaScoreValue,
  internalResponse: HvaScoreValue,
  externalResponse: HvaScoreValue
): HvaEventRow {
  return {
    id,
    event,
    probability,
    humanImpact,
    propertyImpact,
    businessImpact,
    preparedness,
    internalResponse,
    externalResponse,
  };
}

export function createOfficialHva2026Workbook(year = 2026): HvaYearWorkbook {
  return {
    year,
    updatedAt: `${year}-01-15`,
    signatories: OFFICIAL_HVA_2026_SIGNATORIES.map((s) => ({ ...s })),
    jciMapping: cloneJciMapping(DEFAULT_JCI_MAPPING),
    categories: {
      // Page 3: FMS 5 - Safety (21 Peristiwa)
      fms5: [
        row('f5-01', 'Barang/benda besar terjatuh dari ketinggian', 1, 3, 2, 2, 0, 0, 0),
        row('f5-02', 'Gangguan hewan pengerat dan hama', 3, 0, 1, 0, 0, 0, 0),
        row('f5-03', 'Gondola jatuh', 2, 3, 3, 3, 0, 0, 0),
        row('f5-04', 'Insiden Kecelakaan lalu lintas Driver ambulans, beranda perawatan & delivery', 1, 3, 1, 1, 0, 0, 0),
        row('f5-05', 'Jatuh karena bekerja diketinggian', 2, 3, 2, 2, 0, 0, 0),
        row('f5-06', 'Keracunan makanan dari dapur RS', 2, 2, 1, 1, 0, 0, 0),
        row('f5-07', 'Kerusakan/ malfungsi eskalator', 0, 0, 0, 0, 0, 0, 0),
        row('f5-08', 'Kontak aliran listrik tegangan tinggi', 1, 3, 3, 3, 0, 0, 0),
        row('f5-09', 'Kontak dengan benda tajam', 3, 2, 1, 1, 0, 0, 0),
        row('f5-10', 'Kontak dengan permukaan atau benda panas', 1, 1, 1, 1, 0, 0, 0),
        row('f5-11', 'Ledakan Boiler/Autoklaf/penghasil uap lainnya', 1, 3, 3, 3, 0, 0, 0),
        row('f5-12', 'Ledakan dari ruang genset', 1, 3, 3, 3, 0, 0, 0),
        row('f5-13', 'Ledakan Gas/bahan bakar', 1, 3, 3, 3, 0, 0, 0),
        row('f5-14', 'Ledakan Hyperbaric', 0, 3, 3, 3, 0, 0, 0),
        row('f5-15', 'Lift jatuh/lift anjlok', 1, 3, 3, 3, 0, 0, 0),
        row('f5-16', 'Oxygen deficiency (kekurangan oksigen) bekerja diruang terbatas', 2, 3, 1, 1, 0, 0, 0),
        row('f5-17', 'Risiko tertarik benda logam akibat medan magnet di MRI', 3, 3, 3, 3, 0, 0, 0),
        row('f5-18', 'Roboh/ambruk konstruksi gedung karena beban berlebih atau usia bangunan', 1, 3, 3, 3, 0, 0, 0),
        row('f5-19', 'Tercebur pada IPAL/Tangki air', 1, 3, 1, 1, 0, 0, 0),
        row('f5-20', 'Terhimpit benda atau barang', 1, 3, 2, 1, 0, 0, 0),
        row('f5-21', 'Terjatuh akibat permukaan licin', 2, 2, 1, 1, 0, 0, 0),
      ],
      // Page 4: FMS 6 - Security (12 Peristiwa)
      fms6: [
        row('f6-01', 'Pencurian', 3, 1, 1, 2, 0, 0, 0),
        row('f6-02', 'Perkelahian', 3, 1, 1, 2, 0, 0, 0),
        row('f6-03', 'Sabotase', 2, 1, 1, 1, 0, 0, 0),
        row('f6-04', 'Huruhara/kerusuhan', 3, 2, 2, 2, 0, 0, 0),
        row('f6-05', 'Demo/Unjuk rasa', 1, 2, 2, 2, 0, 0, 0),
        row('f6-06', 'Penyaderaan', 1, 2, 1, 2, 0, 0, 0),
        row('f6-07', 'Penculikan bayi', 1, 1, 1, 3, 0, 0, 0),
        row('f6-08', 'Ancaman Bom', 1, 3, 3, 3, 0, 0, 0),
        row('f6-09', 'Ancaman Personal', 3, 2, 2, 2, 0, 0, 0),
        row('f6-10', 'Barang Hilang', 3, 1, 1, 2, 1, 1, 1),
        row('f6-11', 'Terorisme', 1, 3, 2, 2, 0, 0, 0),
        row('f6-12', 'Situasi VIP', 1, 1, 1, 1, 0, 0, 0),
      ],
      // Page 5: FMS 7 - Hazardous Materials & Waste (13 Peristiwa)
      fms7: [
        row('f7-01', 'Kecelakaan massal paparan bahan kimia berbahaya', 1, 2, 1, 3, 0, 0, 0),
        row('f7-02', 'Tumpahan bahan kimia kritikal (berpotensi massif)', 0, 2, 2, 2, 0, 0, 0),
        row('f7-03', 'Tumpahan sitotoksik (kemoterapi)', 1, 2, 1, 2, 0, 0, 0),
        row('f7-04', 'Kebocoran/paparan radioaktif Pengion', 1, 2, 2, 2, 0, 0, 0),
        row('f7-05', 'Kebocoran/paparan nuklir', 0, 2, 2, 2, 0, 0, 0),
        row('f7-06', 'Kegagalan fungsi/kebocoran sistem pengolahan air limbah', 3, 1, 2, 1, 0, 0, 0),
        row('f7-07', 'Terorisme, Kimia', 0, 2, 2, 2, 0, 0, 0),
        row('f7-08', 'Tumpahan logam berat (merkuri)', 1, 2, 1, 2, 0, 0, 0),
        row('f7-09', 'Tumpahan bahan kimia korosif pada mata', 1, 2, 1, 2, 0, 0, 0),
        row('f7-10', 'Tumpahan limbah B3 selama penanganan di internal RS', 1, 2, 1, 2, 0, 0, 0),
        row('f7-11', 'Ledakan akibat bahan kimia', 0, 3, 2, 3, 0, 0, 0),
        row('f7-12', 'Kebakaran akibat bahan kimia', 1, 3, 2, 3, 0, 0, 0),
        row('f7-13', 'Keracunan makanan akibat bahan kimia', 1, 1, 1, 3, 0, 0, 0),
      ],
      // Page 6: FMS 8 - Fire Safety (11 Peristiwa)
      fms8: [
        row('f8-01', 'Nyala api dari minyak masak di dapur', 3, 3, 3, 2, 1, 1, 1),
        row('f8-02', 'Api dari penyalahgunaan pengunaan peralatan panas dan oksigen', 1, 3, 2, 2, 0, 0, 0),
        row('f8-03', 'Api dari suhu tinggi UPS dan panel listrik', 1, 3, 2, 2, 0, 0, 0),
        row('f8-04', 'Api dari konsleting listrik', 1, 3, 2, 2, 0, 0, 0),
        row('f8-05', 'Ledakan gas LPG', 1, 3, 2, 3, 0, 0, 0),
        row('f8-06', 'Ledakan gas oksigen dan tangki vakum gas lainnya', 1, 3, 2, 3, 0, 0, 0),
        row('f8-07', 'Api dari penyimpanan bahan kimia mudah menyala (Alcohol, solar, spiritus)', 1, 3, 3, 2, 0, 0, 0),
        row('f8-08', 'Ledakan Boiler/Autoklaf/penghasil uap lainnya', 1, 3, 2, 3, 0, 0, 0),
        row('f8-09', 'Ledakan dari ruang genset', 1, 3, 2, 3, 0, 0, 0),
        row('f8-10', 'Ledakan tangki penyimpanan bahan bakar', 1, 3, 3, 3, 0, 0, 0),
        row('f8-11', 'Ledakan Hyperbaric', 0, 3, 2, 3, 0, 0, 0),
      ],
      // Page 7: FMS 9 - Medical Equipment (10 Peristiwa)
      fms9: [
        row('f9-01', 'Kegagalan fungsi alat therapy', 2, 2, 1, 2, 0, 0, 0),
        row('f9-02', 'Kegagalan fungsi alat diagnostic', 2, 2, 1, 2, 0, 0, 0),
        row('f9-03', 'Kegagalan fungsi alat Analitik', 0, 2, 2, 2, 0, 0, 0),
        row('f9-04', 'Meledak/terbakar', 3, 3, 3, 3, 0, 0, 0),
        row('f9-05', 'Tertarik medan magnit MRI', 3, 3, 3, 3, 0, 0, 0),
        row('f9-06', 'Kebocoran radiasi', 1, 3, 1, 2, 0, 0, 0),
        row('f9-07', 'Kebocoran zat radioaktif pengion', 0, 2, 2, 2, 0, 0, 0),
        row('f9-08', 'Setting/ pengaturan alat therapy tidak sesuai', 1, 2, 1, 2, 0, 0, 0),
        row('f9-09', 'Setting alat radioaktif tidak sesuai prosedur', 0, 2, 1, 2, 0, 0, 0),
        row('f9-10', 'Kegagalan supply penunjang alat (gas medis/ air RO)', 3, 2, 2, 2, 0, 0, 0),
      ],
      // Page 8: FMS 10 - Utility Systems (17 Peristiwa)
      fms10: [
        row('f10-01', 'Kegagalan Listrik (PLN)', 3, 1, 3, 2, 0, 0, 0),
        row('f10-02', 'Kegagalan Generator', 3, 1, 2, 2, 0, 0, 0),
        row('f10-03', 'Kegagalan Moda Transportasi', 1, 1, 2, 2, 0, 0, 0),
        row('f10-04', 'Kekurangan Bahan Bakar', 0, 1, 1, 2, 0, 0, 0),
        row('f10-05', 'Kegagalan Gas Alam', 0, 1, 1, 1, 0, 0, 0),
        row('f10-06', 'Kegagalan Sistem Air', 3, 2, 2, 2, 0, 0, 0),
        row('f10-07', 'Kegagalan Sewer/Pembuangan', 0, 1, 1, 2, 0, 0, 0),
        row('f10-08', 'Kegagalan Uap', 0, 3, 2, 2, 0, 0, 0),
        row('f10-09', 'Kegagalan Fire Alarm', 3, 3, 3, 2, 1, 0, 0),
        row('f10-10', 'Kegagalan Sistem Komunikasi (Telepon)', 2, 1, 2, 1, 0, 0, 0),
        row('f10-11', 'Kegagalan Sistem Gas Medis', 3, 3, 2, 2, 0, 0, 0),
        row('f10-12', 'Kegagalan Sistem Vacuum Medis', 3, 3, 1, 2, 0, 0, 0),
        row('f10-13', 'Kegagalan HVAC (Heating, Ventilation, Air Conditioner) / Pemanas, Ventilasi, AC', 3, 1, 1, 2, 1, 1, 1),
        row('f10-14', 'Kegagalan Sistem Informasi', 0, 1, 1, 1, 0, 0, 0),
        row('f10-15', 'Banjir yang berasal dari Internal', 0, 1, 2, 1, 1, 1, 1),
        row('f10-16', 'Kekurangan Pasokan (Solar)', 0, 1, 2, 2, 0, 0, 0),
        row('f10-17', 'Kerusakan Struktural', 3, 2, 2, 2, 1, 2, 2),
      ],
      // Page 9: FMS 11 - Disaster Preparedness (13 Peristiwa)
      fms11: [
        row('f11-01', 'Angin Puting Beliung', 3, 2, 2, 2, 1, 0, 0),
        row('f11-02', 'Angin topan', 3, 2, 2, 2, 1, 0, 0),
        row('f11-03', 'Gelombang ekstrim dan abrasi', 0, 0, 2, 2, 1, 0, 0),
        row('f11-04', 'Gempa Bumi', 3, 3, 3, 3, 0, 3, 3),
        row('f11-05', 'Tsunami', 0, 3, 3, 2, 1, 1, 0),
        row('f11-06', 'Kekeringan', 0, 1, 1, 1, 1, 1, 0),
        row('f11-07', 'Banjir', 0, 2, 2, 2, 0, 0, 0),
        row('f11-08', 'Banjir bandang', 0, 2, 2, 2, 0, 0, 0),
        row('f11-09', 'Likuifaksi', 0, 1, 1, 1, 0, 1, 0),
        row('f11-10', 'Kebakaran lahan dan hutan', 0, 1, 1, 1, 0, 0, 0),
        row('f11-11', 'Tanah Longsor', 0, 3, 1, 2, 0, 1, 0),
        row('f11-12', 'Penyakit Infeksi Emerging (PIE)', 3, 3, 2, 2, 0, 1, 0),
        row('f11-13', 'Erupsi dan letusan gunung berapi', 0, 2, 1, 1, 1, 1, 0),
      ],
      // Page 10: FMS 12 - Construction & Renovation (17 Peristiwa)
      fms12: [
        row('f12-01', 'Aktivitas menghasilkan suara bising (kebisingan)', 2, 1, 0, 1, 0, 0, 0),
        row('f12-02', 'Aktivitas menghasilkan getaran', 2, 1, 1, 1, 0, 0, 0),
        row('f12-03', 'Aktivitas menghasilkan bau', 2, 3, 0, 1, 0, 0, 0),
        row('f12-04', 'Aktivitas menghasilkan debu atau mengubah kualitas udara', 2, 1, 1, 1, 0, 0, 0),
        row('f12-05', 'Aktivitas menghambat/ mengganggu akses di area RS', 2, 2, 2, 2, 0, 0, 0),
        row('f12-06', 'Aktivitas mengunakan bahan berbahaya dan beracun (B3)', 2, 2, 1, 2, 0, 0, 0),
        row('f12-07', 'Aktivitas menghasilkan sampah bangunan/puing', 3, 1, 1, 1, 0, 0, 0),
        row('f12-08', 'Aktivitas menghasilkan limbah cair/air limbah', 2, 2, 1, 2, 0, 0, 0),
        row('f12-09', 'Aktivitas menghasilkan limbah B3', 3, 2, 1, 2, 0, 0, 0),
        row('f12-10', 'Aktivitas mengganggu sistem HVAC', 3, 2, 2, 2, 0, 0, 0),
        row('f12-11', 'Aktivitas mengganggu sistem kelistrikan RS', 3, 2, 2, 2, 0, 0, 0),
        row('f12-12', 'Aktivitas mengunakan bahan yang mudah terbakar', 1, 2, 2, 1, 0, 0, 0),
        row('f12-13', 'Aktifitas menghasilkan percikan/bunga api', 2, 2, 2, 2, 0, 0, 0),
        row('f12-14', 'Aktivitas mengganggu sistem proteksi kebakaran', 3, 2, 2, 2, 0, 0, 0),
        row('f12-15', 'Aktivitas mengganggu sistem komunikasi', 3, 1, 1, 1, 0, 0, 0),
        row('f12-16', 'Aktivitas menutup atau menghambat jalur evakuasi', 1, 2, 1, 2, 0, 1, 0),
        row('f12-17', 'Aktivitas mengganggu sistem utilitas', 1, 2, 2, 2, 0, 1, 0),
      ],
    },
  };
}

// ============================================================================
// KAISER PERMANENTE / MHKN HVA FORMULA COMPUTATION ENGINE
// ============================================================================

export function computeHvaEventRiskDecimal(r: HvaEventRow): number {
  const severitySum =
    r.humanImpact +
    r.propertyImpact +
    r.businessImpact +
    r.preparedness +
    r.internalResponse +
    r.externalResponse;
  return (r.probability / 3) * (severitySum / 18);
}

export function computeHvaEventRiskPct(r: HvaEventRow): number {
  return Math.round(computeHvaEventRiskDecimal(r) * 100);
}

export interface HvaCategoryStats {
  fmsId: HvaFmsId;
  eventCount: number;
  activeProbCount: number;
  avgProbability: number; // 0..1
  avgHumanImpact: number;
  avgPropertyImpact: number;
  avgBusinessImpact: number;
  avgPreparedness: number;
  avgInternalResponse: number;
  avgExternalResponse: number;
  avgSeverity: number; // 0..1
  relativeRisk: number; // avgProbability * avgSeverity (0..1)
  relativeRiskPct: number; // rounded 0..100
  top3: Array<{ id: string; event: string; riskDecimal: number; riskPct: number }>;
}

export function computeHvaCategoryStats(
  fmsId: HvaFmsId,
  rows: HvaEventRow[]
): HvaCategoryStats {
  const n = rows.length;
  if (n === 0) {
    return {
      fmsId,
      eventCount: 0,
      activeProbCount: 0,
      avgProbability: 0,
      avgHumanImpact: 0,
      avgPropertyImpact: 0,
      avgBusinessImpact: 0,
      avgPreparedness: 0,
      avgInternalResponse: 0,
      avgExternalResponse: 0,
      avgSeverity: 0,
      relativeRisk: 0,
      relativeRiskPct: 0,
      top3: [],
    };
  }

  let probSum = 0;
  let activeProbCount = 0;
  let sumHuman = 0;
  let sumProp = 0;
  let sumBiz = 0;
  let sumPrep = 0;
  let sumInt = 0;
  let sumExt = 0;

  for (const r of rows) {
    probSum += r.probability;
    if (r.probability > 0) activeProbCount += 1;
    sumHuman += r.humanImpact;
    sumProp += r.propertyImpact;
    sumBiz += r.businessImpact;
    sumPrep += r.preparedness;
    sumInt += r.internalResponse;
    sumExt += r.externalResponse;
  }

  const avgProbability = activeProbCount > 0 ? probSum / (activeProbCount * 3) : 0;
  const avgHumanImpact = sumHuman / (n * 3);
  const avgPropertyImpact = sumProp / (n * 3);
  const avgBusinessImpact = sumBiz / (n * 3);
  const avgPreparedness = sumPrep / (n * 3);
  const avgInternalResponse = sumInt / (n * 3);
  const avgExternalResponse = sumExt / (n * 3);
  const totalSevSum = sumHuman + sumProp + sumBiz + sumPrep + sumInt + sumExt;
  const avgSeverity = totalSevSum / (n * 18);
  const relativeRisk = avgProbability * avgSeverity;

  const top3 = rows
    .map((r) => {
      const riskDecimal = computeHvaEventRiskDecimal(r);
      return {
        id: r.id,
        event: r.event,
        riskDecimal,
        riskPct: Math.round(riskDecimal * 100),
      };
    })
    .sort((a, b) => b.riskDecimal - a.riskDecimal)
    .slice(0, 3);

  return {
    fmsId,
    eventCount: n,
    activeProbCount,
    avgProbability,
    avgHumanImpact,
    avgPropertyImpact,
    avgBusinessImpact,
    avgPreparedness,
    avgInternalResponse,
    avgExternalResponse,
    avgSeverity,
    relativeRisk,
    relativeRiskPct: Math.round(relativeRisk * 100),
    top3,
  };
}

export interface HvaOverallSummary {
  byCategory: Record<HvaFmsId, HvaCategoryStats>;
  totalEvents: number;
  totalProbability: number;
  totalSeverity: number;
  totalRelativeRisk: number;
  totalRelativeRiskPct: number;
  highestCategory: HvaCategoryStats;
  highestEvent: { fmsId: HvaFmsId; event: string; riskPct: number; riskDecimal: number } | null;
}

export function computeHvaOverallSummary(
  workbook: HvaYearWorkbook,
  order: HvaFmsId[] = HVA_FMS_ORDER
): HvaOverallSummary {
  const byCategory = {} as Record<HvaFmsId, HvaCategoryStats>;
  let probAcc = 0;
  let sevAcc = 0;
  let totalEvents = 0;
  let highestEvent: HvaOverallSummary['highestEvent'] = null;

  for (const id of order) {
    const stat = computeHvaCategoryStats(id, workbook.categories[id] ?? []);
    byCategory[id] = stat;
    probAcc += stat.avgProbability;
    sevAcc += stat.avgSeverity;
    totalEvents += stat.eventCount;
    const top1 = stat.top3[0];
    if (top1 && (!highestEvent || top1.riskDecimal > highestEvent.riskDecimal)) {
      highestEvent = {
        fmsId: id,
        event: top1.event,
        riskPct: top1.riskPct,
        riskDecimal: top1.riskDecimal,
      };
    }
  }

  const count = Math.max(order.length, 1);
  const totalProbability = probAcc / count;
  const totalSeverity = sevAcc / count;
  const totalRelativeRisk = totalProbability * totalSeverity;

  const highestCategory = order.map((id) => byCategory[id]).sort(
    (a, b) => b.relativeRisk - a.relativeRisk
  )[0];

  return {
    byCategory,
    totalEvents,
    totalProbability,
    totalSeverity,
    totalRelativeRisk,
    totalRelativeRiskPct: Math.round(totalRelativeRisk * 100),
    highestCategory,
    highestEvent,
  };
}

// LocalStorage multi-year persistence
const HVA_WORKBOOKS_STORAGE_KEY = 'mhkn_hva_workbooks_v1';

export function loadHvaWorkbooks(): Record<number, HvaYearWorkbook> {
  const fallback: Record<number, HvaYearWorkbook> = {
    2026: createOfficialHva2026Workbook(2026),
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(HVA_WORKBOOKS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, HvaYearWorkbook>;
    const normalized: Record<number, HvaYearWorkbook> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const yr = Number(k);
      if (Number.isFinite(yr) && v && v.categories) {
        // Workbook lama dapat menyimpan jabatan "Kadept Manajemen Risiko
        // Mutu"; petakan ke jabatan resmi "Kadept PSQRM" saat dibaca agar
        // teks lama tidak tampil lagi (data tersimpan tidak dihapus).
        normalized[yr] = {
          ...v,
          signatories: normalizeSignatoryTitles(v.signatories ?? []),
          jciMapping: isValidJciMapping(v.jciMapping)
            ? v.jciMapping
            : undefined,
        };
      }
    }
    if (!normalized[2026]) {
      normalized[2026] = createOfficialHva2026Workbook(2026);
    }
    return normalized;
  } catch {
    return fallback;
  }
}

export function saveHvaWorkbooks(workbooks: Record<number, HvaYearWorkbook>): void {
  if (typeof window === 'undefined') return;
  if (!isFullAccess(getCurrentAccessRole())) return;
  try {
    window.localStorage.setItem(HVA_WORKBOOKS_STORAGE_KEY, JSON.stringify(workbooks));
  } catch {
    // ignore quota errors
  }
  queuePenilaianSync();
}

// ---------------------------------------------------------------------------
// FMS tambahan buatan pengguna (di luar delapan FMS bawaan FMS 5–12).
// Daftar meta FMS tambahan disimpan terpisah di localStorage agar berlaku
// untuk semua tahun buku kerja; baris peristiwanya tetap disimpan di
// workbook.categories[id] seperti FMS bawaan.
// ---------------------------------------------------------------------------

const HVA_CUSTOM_FMS_STORAGE_KEY = 'mhkn_hva_custom_fms_v1';

const HVA_CUSTOM_FMS_COLORS: Array<{ chartColor: string; badgeColor: string }> = [
  { chartColor: '#0EA5E9', badgeColor: '#0369A1' },
  { chartColor: '#F97316', badgeColor: '#C2410C' },
  { chartColor: '#84CC16', badgeColor: '#4D7C0F' },
  { chartColor: '#EC4899', badgeColor: '#BE185D' },
  { chartColor: '#6366F1', badgeColor: '#4338CA' },
  { chartColor: '#14B8A6', badgeColor: '#0F766E' },
  { chartColor: '#EAB308', badgeColor: '#A16207' },
  { chartColor: '#A855F7', badgeColor: '#7E22CE' },
];

export function loadHvaCustomFms(): HvaFmsCategoryMeta[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HVA_CUSTOM_FMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HvaFmsCategoryMeta[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m) => m && typeof m.id === 'string' && typeof m.code === 'string'
    );
  } catch {
    return [];
  }
}

export function saveHvaCustomFms(list: HvaFmsCategoryMeta[]): void {
  if (typeof window === 'undefined') return;
  if (!isFullAccess(getCurrentAccessRole())) return;
  try {
    window.localStorage.setItem(HVA_CUSTOM_FMS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
  queuePenilaianSync();
}

export function createHvaCustomFmsMeta(
  fmsNumber: number,
  name: string,
  colorIndex: number
): HvaFmsCategoryMeta {
  const cleanName = name.trim();
  const colors =
    HVA_CUSTOM_FMS_COLORS[colorIndex % HVA_CUSTOM_FMS_COLORS.length];
  const suffix = Math.random().toString(36).slice(2, 8);
  return {
    id: `custom-fms${fmsNumber}-${suffix}`,
    code: `FMS ${fmsNumber}`,
    shortName: cleanName,
    indonesianTitle: `FMS ${fmsNumber} (${cleanName})`,
    englishTitle: `FMS ${fmsNumber} - ${cleanName}`,
    sheetSubtitle: `PENILAIAN KERENTANAN TERKAIT ${cleanName.toUpperCase()}`,
    chartColor: colors.chartColor,
    badgeColor: colors.badgeColor,
    probabilitySource:
      'Terjadinya peristiwa di area RS, sumber data dari data Laporan Insiden dan laporan unit terkait.',
    preparedness0: [
      'SPO penanganan kejadian;',
      'Sudah dilakukan sosialisasi dan pelatihan ke unit kerja terkait;',
      'Prosedur mekanisme komunikasi darurat;',
      'Ketersediaan peralatan penanganan kejadian dan pengecekan rutin.',
    ],
    preparedness1: 'Sudah dilakukan 3 penanganan kesiapan',
    preparedness2: 'Sudah dilakukan 2 penanganan kesiapan',
    preparedness3: 'Sudah dilakukan 1 penanganan kesiapan',
    internal0: [
      'Penunjukan unit kerja yang merespon ketika peristiwa terjadi tercantum dalam SPO;',
      'Prosedur penanganan korban;',
      'Sistem pelaporan dan investigasi kejadian;',
      'Pengamanan area kejadian.',
    ],
    internal1: 'Sudah dilakukan 3 penanganan internal',
    internal2: 'Sudah dilakukan 2 penanganan internal',
    internal3: 'Sudah dilakukan 1 penanganan internal',
    external0: [
      'Memiliki prosedur/kontak komunikasi serta kerjasama dengan instansi terkait;',
      'Komunikasi eksternal kontraktor, pemasok, pengunjung, tamu, masyarakat sekitar & pihak ketiga;',
      'Mekanisme pelaporan eksternal dari adanya kejadian;',
      'Mekanisme penginformasian serta kompensasi terhadap keluarga korban.',
    ],
    external1: 'Sudah dilakukan 3 penanganan external',
    external2: 'Sudah dilakukan 2 penanganan external',
    external3: 'Sudah dilakukan 1 penanganan external',
  };
}

export function renameHvaCustomFmsMeta(
  meta: HvaFmsCategoryMeta,
  fmsNumber: number,
  name: string
): HvaFmsCategoryMeta {
  const cleanName = name.trim();
  return {
    ...meta,
    code: `FMS ${fmsNumber}`,
    shortName: cleanName,
    indonesianTitle: `FMS ${fmsNumber} (${cleanName})`,
    englishTitle: `FMS ${fmsNumber} - ${cleanName}`,
    sheetSubtitle: `PENILAIAN KERENTANAN TERKAIT ${cleanName.toUpperCase()}`,
  };
}

export function nextHvaFmsNumber(order: HvaFmsId[], meta: Record<string, HvaFmsCategoryMeta>): number {
  let max = 12;
  for (const id of order) {
    const m = meta[id]?.code.match(/\d+/);
    if (m) max = Math.max(max, Number(m[0]));
  }
  return max + 1;
}

export function getHvaRiskTier(riskPct: number): {
  label: string;
  rowBg: string;
  textClass: string;
  barColor: string;
} {
  if (riskPct >= 60) {
    return {
      label: 'Kritis',
      rowBg: 'bg-red-50/90 dark:bg-red-950/40',
      textClass: 'text-red-700 dark:text-red-300 font-bold',
      barColor: '#DC2626',
    };
  }
  if (riskPct >= 30) {
    return {
      label: 'Tinggi',
      rowBg: 'bg-amber-50/70 dark:bg-amber-950/25',
      textClass: 'text-amber-800 dark:text-amber-300 font-bold',
      barColor: '#D97706',
    };
  }
  if (riskPct >= 15) {
    return {
      label: 'Sedang',
      rowBg: '',
      textClass: 'text-[#0054A6] dark:text-sky-300 font-semibold',
      barColor: '#0054A6',
    };
  }
  return {
    label: 'Rendah',
    rowBg: '',
    textClass: 'text-slate-600 dark:text-slate-400 font-medium',
    barColor: '#64748B',
  };
}
