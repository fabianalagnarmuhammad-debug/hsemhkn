import type {
  ChecklistItem,
  FacilityTourAnswer,
  FacilityTourCheckEntry,
  FacilityTourFormData,
  FacilityTourMinutesRow,
  HseRecord,
} from '../types/hse';

export const FACILITY_TOUR_DOC_CODE = 'MHKN/K3/032/2025-00';
export const FACILITY_TOUR_ATTENDANCE_DOC_CODE = 'FRM/MHG/HCT/021-00';
export const FACILITY_TOUR_MINUTES_DOC_CODE = 'FRM/MHG/QRM/003-00';
export const FACILITY_TOUR_REFERENCE_PDF_URL =
  '/assets/aistudio/Ceklist_ronde_fasilitas_bulan_agustus_2026_23d330c6.pdf';

export type FacilityTourSectionId = 'A' | 'B' | 'C' | 'D';

export interface FacilityTourSectionMeta {
  id: FacilityTourSectionId;
  title: string;
  shortTitle: string;
}

export interface FacilityTourTemplateItem {
  id: string;
  section: FacilityTourSectionId;
  groupNo: string;
  groupTitle: string;
  subCode?: string;
  conditionLabel: string;
  /** Answer that represents a compliant / safe condition ('Tidak' for negative-framed items like Rusak/Licin/Retak/Bocor) */
  safeAnswer: 'Ya' | 'Tidak';
}

export const FACILITY_TOUR_SECTIONS: FacilityTourSectionMeta[] = [
  {
    id: 'A',
    title: 'A. KONDISI FISIK GEDUNG, SARANA DAN PRASARANA / RUANGAN / INSTALASI',
    shortTitle: 'A. Kondisi Fisik & Prasarana',
  },
  {
    id: 'B',
    title: 'B. SARANA PROTEKSI KEBAKARAN DAN KEDARURATAN',
    shortTitle: 'B. Proteksi Kebakaran',
  },
  {
    id: 'C',
    title: 'C. SARANA PENUNJANG LAIN',
    shortTitle: 'C. Sarana Penunjang',
  },
  {
    id: 'D',
    title: 'D. MATERIAL B3',
    shortTitle: 'D. Material B3',
  },
];

export const FACILITY_TOUR_TEMPLATE_ITEMS: FacilityTourTemplateItem[] = [
  // =========================================================================
  // A. KONDISI FISIK GEDUNG, SARANA DAN PRASARANA / RUANGAN / INSTALASI (20)
  // =========================================================================
  {
    id: 'ft-a-1a',
    section: 'A',
    groupNo: '1',
    groupTitle: 'Lantai',
    subCode: 'a.',
    conditionLabel: 'Rusak / berlubang',
    safeAnswer: 'Tidak',
  },
  {
    id: 'ft-a-1b',
    section: 'A',
    groupNo: '1',
    groupTitle: 'Lantai',
    subCode: 'b.',
    conditionLabel: 'Licin',
    safeAnswer: 'Tidak',
  },
  {
    id: 'ft-a-2a',
    section: 'A',
    groupNo: '2',
    groupTitle: 'Dinding',
    subCode: 'a.',
    conditionLabel: 'Retak',
    safeAnswer: 'Tidak',
  },
  {
    id: 'ft-a-2b',
    section: 'A',
    groupNo: '2',
    groupTitle: 'Dinding',
    subCode: 'b.',
    conditionLabel: 'Berjamur',
    safeAnswer: 'Tidak',
  },
  {
    id: 'ft-a-2c',
    section: 'A',
    groupNo: '2',
    groupTitle: 'Dinding',
    subCode: 'c.',
    conditionLabel: 'Ada kebocoran / Rembesan',
    safeAnswer: 'Tidak',
  },
  {
    id: 'ft-a-3a',
    section: 'A',
    groupNo: '3',
    groupTitle: 'Plafon',
    subCode: 'a.',
    conditionLabel: 'Rusak / Bolong',
    safeAnswer: 'Tidak',
  },
  {
    id: 'ft-a-3b',
    section: 'A',
    groupNo: '3',
    groupTitle: 'Plafon',
    subCode: 'b.',
    conditionLabel: 'Ada kebocoran',
    safeAnswer: 'Tidak',
  },
  {
    id: 'ft-a-4a',
    section: 'A',
    groupNo: '4',
    groupTitle: 'Peralatan Kerja (Komputer dll)',
    subCode: 'a.',
    conditionLabel: 'Menggunakan listrik tidak rusak',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-a-4b',
    section: 'A',
    groupNo: '4',
    groupTitle: 'Peralatan Kerja (Komputer dll)',
    subCode: 'b.',
    conditionLabel: 'Kursi, meja, tidak rusak',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-a-4c',
    section: 'A',
    groupNo: '4',
    groupTitle: 'Peralatan Kerja (Komputer dll)',
    subCode: 'c.',
    conditionLabel: 'Peralatan kerja sudah sesuai dengan prinsip Ergonomi',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-a-5a',
    section: 'A',
    groupNo: '5',
    groupTitle: 'Listrik / Kabel / Konektor / Saklar',
    subCode: 'a.',
    conditionLabel: 'Kabel rapih (Sambungan Kabel)',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-a-5b',
    section: 'A',
    groupNo: '5',
    groupTitle: 'Listrik / Kabel / Konektor / Saklar',
    subCode: 'b.',
    conditionLabel: 'Saklar / Stop Kontak baik / sesuai',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-a-5c',
    section: 'A',
    groupNo: '5',
    groupTitle: 'Listrik / Kabel / Konektor / Saklar',
    subCode: 'c.',
    conditionLabel: 'Beban pada stop kontak tidak berlebih',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-a-5d',
    section: 'A',
    groupNo: '5',
    groupTitle: 'Listrik / Kabel / Konektor / Saklar',
    subCode: 'd.',
    conditionLabel: 'Peralatan yang tidak digunakan dalam kondisi listrik dimatikan',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-a-6a',
    section: 'A',
    groupNo: '6',
    groupTitle: 'Air Conditioning (AC)',
    subCode: 'a.',
    conditionLabel: 'Bocor / Menetes',
    safeAnswer: 'Tidak',
  },
  {
    id: 'ft-a-6b',
    section: 'A',
    groupNo: '6',
    groupTitle: 'Air Conditioning (AC)',
    subCode: 'b.',
    conditionLabel: 'Kabel disambung langsung (tidak ada stop kontaknya)',
    safeAnswer: 'Tidak',
  },
  {
    id: 'ft-a-7a',
    section: 'A',
    groupNo: '7',
    groupTitle: 'Ventilasi / Jendela',
    subCode: 'a.',
    conditionLabel: 'Tidak rusak',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-a-7b',
    section: 'A',
    groupNo: '7',
    groupTitle: 'Ventilasi / Jendela',
    subCode: 'b.',
    conditionLabel: 'Rapat dan Dapat dikunci',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-a-8a',
    section: 'A',
    groupNo: '8',
    groupTitle: 'Lingkungan Tempat Kerja',
    subCode: 'a.',
    conditionLabel: 'Bersih',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-a-8b',
    section: 'A',
    groupNo: '8',
    groupTitle: 'Lingkungan Tempat Kerja',
    subCode: 'b.',
    conditionLabel: 'Ringkas, Rapih, Resik, Rawat, Rajin (5R diterapkan)',
    safeAnswer: 'Ya',
  },

  // =========================================================================
  // B. SARANA PROTEKSI KEBAKARAN DAN KEDARURATAN (18)
  // =========================================================================
  {
    id: 'ft-b-1a',
    section: 'B',
    groupNo: '1',
    groupTitle: 'APAR',
    subCode: 'a.',
    conditionLabel: 'Tersedia Jumlahnya sesuai',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-1b1',
    section: 'B',
    groupNo: '1',
    groupTitle: 'APAR — b. Kondisi Fisik Tabung',
    subCode: '1).',
    conditionLabel: 'Tabung, Selang dan Nozel tidak berkarat / tidak rusak',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-1b2',
    section: 'B',
    groupNo: '1',
    groupTitle: 'APAR — b. Kondisi Fisik Tabung',
    subCode: '2).',
    conditionLabel: 'Tekanan Normal',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-1b3',
    section: 'B',
    groupNo: '1',
    groupTitle: 'APAR — b. Kondisi Fisik Tabung',
    subCode: '3).',
    conditionLabel: 'Tidak terhalang benda',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-1b4',
    section: 'B',
    groupNo: '1',
    groupTitle: 'APAR — b. Kondisi Fisik Tabung',
    subCode: '4).',
    conditionLabel: 'Kartu Pencatatan / label ada',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-2a',
    section: 'B',
    groupNo: '2',
    groupTitle: 'Hidrant (Baik Box, maupun Halaman)',
    subCode: 'a.',
    conditionLabel: 'Selang ada',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-2b',
    section: 'B',
    groupNo: '2',
    groupTitle: 'Hidrant (Baik Box, maupun Halaman)',
    subCode: 'b.',
    conditionLabel: 'Nozel ada',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-2c',
    section: 'B',
    groupNo: '2',
    groupTitle: 'Hidrant (Baik Box, maupun Halaman)',
    subCode: 'c.',
    conditionLabel: 'Petunjuk & Kartu Pemantauan ada',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-3',
    section: 'B',
    groupNo: '3',
    groupTitle: 'Sprinkler',
    conditionLabel: 'Sprinkler ada',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-4',
    section: 'B',
    groupNo: '4',
    groupTitle: 'Detektor Kebakaran',
    conditionLabel: 'Heat / smoke detector ada',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-5a',
    section: 'B',
    groupNo: '5',
    groupTitle: 'Alarm Kebakaran',
    subCode: 'a.',
    conditionLabel: 'Alarm Kebakaran ada',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-5b',
    section: 'B',
    groupNo: '5',
    groupTitle: 'Alarm Kebakaran',
    subCode: 'b.',
    conditionLabel: 'Alarm kebakaran berfungsi',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-6',
    section: 'B',
    groupNo: '6',
    groupTitle: 'Rambu Evakuasi',
    conditionLabel: 'Rambu arah evakuasi ada, jumlah cukup dan tidak terhalang',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-7',
    section: 'B',
    groupNo: '7',
    groupTitle: 'Rambu Keselamatan Lain',
    conditionLabel: 'Rambu Keselamatan lain (Awas jatuh, Dilarang merokok, hemat energy, dll)',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-8a',
    section: 'B',
    groupNo: '8',
    groupTitle: 'Sarana Evakuasi',
    subCode: 'a.',
    conditionLabel: 'Ada 2 akses pintu (Pintu masuk dan Pintu Darurat / Exit)',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-8b',
    section: 'B',
    groupNo: '8',
    groupTitle: 'Sarana Evakuasi',
    subCode: 'b.',
    conditionLabel: 'Tangga Darurat ada dan tidak terhalang',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-8c',
    section: 'B',
    groupNo: '8',
    groupTitle: 'Sarana Evakuasi',
    subCode: 'c.',
    conditionLabel: 'Akses Pintu darurat tidak terkunci / Tidak rusak',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-b-9',
    section: 'B',
    groupNo: '9',
    groupTitle: 'Regu Keselamatan',
    conditionLabel: 'Ada daftar Regu Keselamatan dan update',
    safeAnswer: 'Ya',
  },

  // =========================================================================
  // C. SARANA PENUNJANG LAIN (12)
  // =========================================================================
  {
    id: 'ft-c-1a',
    section: 'C',
    groupNo: '1',
    groupTitle: 'Tabung Oksigen',
    subCode: 'a.',
    conditionLabel: 'Dirantai (aman)',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-c-1b',
    section: 'C',
    groupNo: '1',
    groupTitle: 'Tabung Oksigen',
    subCode: 'b.',
    conditionLabel: 'Dipisah antara yang isi dan kosong',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-c-2a',
    section: 'C',
    groupNo: '2',
    groupTitle: 'Toilet',
    subCode: 'a.',
    conditionLabel: 'Bel Kamar mandi pasien ada dan berfungsi',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-c-2b',
    section: 'C',
    groupNo: '2',
    groupTitle: 'Toilet',
    subCode: 'b.',
    conditionLabel: 'Ada Pegangan pada kamar mandi (handrail)',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-c-2c',
    section: 'C',
    groupNo: '2',
    groupTitle: 'Toilet',
    subCode: 'c.',
    conditionLabel: 'Kran / Jet Shower berfungsi',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-c-2d',
    section: 'C',
    groupNo: '2',
    groupTitle: 'Toilet',
    subCode: 'd.',
    conditionLabel: 'Wastafel berfungsi',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-c-3a',
    section: 'C',
    groupNo: '3',
    groupTitle: 'Alat Pelindung Diri (APD)',
    subCode: 'a.',
    conditionLabel: 'Selalu tersedia',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-c-3b',
    section: 'C',
    groupNo: '3',
    groupTitle: 'Alat Pelindung Diri (APD)',
    subCode: 'b.',
    conditionLabel: 'Jumlah cukup',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-c-3c',
    section: 'C',
    groupNo: '3',
    groupTitle: 'Alat Pelindung Diri (APD)',
    subCode: 'c.',
    conditionLabel: 'Penggunaan APD sesuai indikasi',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-c-4',
    section: 'C',
    groupNo: '4',
    groupTitle: 'Kotak P3K',
    conditionLabel: 'Tersedia Kotak P3K (Selain Ruang Rawat / Penunjang Medis)',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-c-5a',
    section: 'C',
    groupNo: '5',
    groupTitle: 'Tempat Sampah',
    subCode: 'a.',
    conditionLabel: 'Tersedia sesuai jenis sampah',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-c-5b',
    section: 'C',
    groupNo: '5',
    groupTitle: 'Tempat Sampah',
    subCode: 'b.',
    conditionLabel: 'Pembuangan sampah sesuai jenisnya',
    safeAnswer: 'Ya',
  },

  // =========================================================================
  // D. MATERIAL B3 (5)
  // =========================================================================
  {
    id: 'ft-d-1',
    section: 'D',
    groupNo: '1',
    groupTitle: 'Lemari Khusus B3',
    conditionLabel: 'Tersedia lemari khusus B3',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-d-2',
    section: 'D',
    groupNo: '2',
    groupTitle: 'Label, Simbol & MSDS',
    conditionLabel: 'Tersedia Label, Simbol dan MSDS',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-d-3',
    section: 'D',
    groupNo: '3',
    groupTitle: 'Penanganan Tumpahan B3',
    conditionLabel: 'Tersedia fasilitas penanganan tumpahan B3 (Spill Kit) dan lengkap',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-d-4',
    section: 'D',
    groupNo: '4',
    groupTitle: 'Safety Shower / Eye Washer',
    conditionLabel:
      'Tersedia safety Shower dan atau eye washer (khusus penggunaan B3 di Lab, IFPJ, Farmasi & Khemoterapi)',
    safeAnswer: 'Ya',
  },
  {
    id: 'ft-d-5',
    section: 'D',
    groupNo: '5',
    groupTitle: 'Fungsi Safety Shower / Eye Washer',
    conditionLabel: 'Safety Shower dan atau eye washer berfungsi baik',
    safeAnswer: 'Ya',
  },
];

export const FACILITY_TOUR_TEMPLATE_MAP: Record<string, FacilityTourTemplateItem> =
  Object.fromEntries(FACILITY_TOUR_TEMPLATE_ITEMS.map((item) => [item.id, item]));

export const MFK_MINUTES_DEFAULT_TOPICS: Array<{ no: number; topikIssue: string }> = [
  {
    no: 1,
    topikIssue:
      'a) Pengembangan rencana dan memberikan rekomendasi untuk ruangan, peralatan medis, teknologi, dan sumber daya',
  },
  {
    no: 2,
    topikIssue:
      'b) Pengawasan pelaksanaan program secara konsisten dan berkesinambungan',
  },
  {
    no: 3,
    topikIssue: 'c) Pelaksanaan edukasi staf',
  },
  {
    no: 4,
    topikIssue:
      'd) Pengawasan pelaksanaan pengujian/testing dan pemantauan program',
  },
  {
    no: 5,
    topikIssue:
      'e) Penilaian ulang secara berkala dan merevisi program manajemen risiko fasilitas dan lingkungan jika dibutuhkan',
  },
];

export function formatFacilityTourItemFullLabel(tpl: FacilityTourTemplateItem): string {
  const prefix = `${tpl.section}.${tpl.groupNo}${tpl.subCode ? ` ${tpl.subCode}` : ''}`;
  if (tpl.subCode) {
    return `${prefix} ${tpl.groupTitle} — ${tpl.conditionLabel}`;
  }
  return `${prefix} ${tpl.conditionLabel}`;
}

export function isFacilityTourAnswerCompliant(
  tpl: FacilityTourTemplateItem,
  answer: FacilityTourAnswer
): boolean {
  if (answer === 'NA') return true;
  return answer === tpl.safeAnswer;
}

export interface FacilityTourSectionStat {
  section: FacilityTourSectionId;
  compliant: number;
  nonCompliant: number;
  naCount: number;
  applicable: number;
  total: number;
  pct: number;
}

export interface FacilityTourComplianceSummary {
  compliant: number;
  nonCompliant: number;
  naCount: number;
  applicable: number;
  total: number;
  pct: number;
  nonCompliantItems: Array<{
    template: FacilityTourTemplateItem;
    entry: FacilityTourCheckEntry;
  }>;
  sectionStats: Record<FacilityTourSectionId, FacilityTourSectionStat>;
}

export function computeFacilityTourCompliance(
  entries: FacilityTourCheckEntry[]
): FacilityTourComplianceSummary {
  const entryMap = new Map(entries.map((e) => [e.id, e]));
  const sectionStats: Record<FacilityTourSectionId, FacilityTourSectionStat> = {
    A: { section: 'A', compliant: 0, nonCompliant: 0, naCount: 0, applicable: 0, total: 0, pct: 100 },
    B: { section: 'B', compliant: 0, nonCompliant: 0, naCount: 0, applicable: 0, total: 0, pct: 100 },
    C: { section: 'C', compliant: 0, nonCompliant: 0, naCount: 0, applicable: 0, total: 0, pct: 100 },
    D: { section: 'D', compliant: 0, nonCompliant: 0, naCount: 0, applicable: 0, total: 0, pct: 100 },
  };

  let compliant = 0;
  let nonCompliant = 0;
  let naCount = 0;
  const nonCompliantItems: FacilityTourComplianceSummary['nonCompliantItems'] = [];

  for (const tpl of FACILITY_TOUR_TEMPLATE_ITEMS) {
    const entry: FacilityTourCheckEntry = entryMap.get(tpl.id) ?? {
      id: tpl.id,
      section: tpl.section,
      answer: tpl.safeAnswer,
      lokasiArea: '',
      keterangan: '',
    };
    const sec = sectionStats[tpl.section];
    sec.total += 1;

    if (entry.answer === 'NA') {
      naCount += 1;
      sec.naCount += 1;
    } else if (isFacilityTourAnswerCompliant(tpl, entry.answer)) {
      compliant += 1;
      sec.compliant += 1;
      sec.applicable += 1;
    } else {
      nonCompliant += 1;
      sec.nonCompliant += 1;
      sec.applicable += 1;
      nonCompliantItems.push({ template: tpl, entry });
    }
  }

  for (const id of ['A', 'B', 'C', 'D'] as FacilityTourSectionId[]) {
    const sec = sectionStats[id];
    sec.pct = sec.applicable > 0 ? Math.round((sec.compliant / sec.applicable) * 100) : 100;
  }

  const applicable = compliant + nonCompliant;
  const total = FACILITY_TOUR_TEMPLATE_ITEMS.length;
  const pct = applicable > 0 ? Math.round((compliant / applicable) * 100) : 100;

  return {
    compliant,
    nonCompliant,
    naCount,
    applicable,
    total,
    pct,
    nonCompliantItems,
    sectionStats,
  };
}

export function buildChecklistItemsFromFacilityTour(
  data: FacilityTourFormData
): ChecklistItem[] {
  const entryMap = new Map(data.items.map((e) => [e.id, e]));
  return FACILITY_TOUR_TEMPLATE_ITEMS.map((tpl) => {
    const entry = entryMap.get(tpl.id);
    const answer: FacilityTourAnswer = entry?.answer ?? tpl.safeAnswer;
    const compliant = isFacilityTourAnswerCompliant(tpl, answer);
    const noteParts: string[] = [];
    if (entry?.keterangan?.trim()) noteParts.push(entry.keterangan.trim());
    return {
      id: tpl.id,
      label: formatFacilityTourItemFullLabel(tpl),
      checked: compliant,
      answer,
      locationArea: entry?.lokasiArea?.trim() || data.gambaranUmum.namaSatkerRuangan || undefined,
      note: noteParts.length > 0 ? noteParts.join(' · ') : undefined,
    };
  });
}

export function createDefaultMinutesRows(defaultPic = '1. Selamet Efendi\n2. Dedi Handoko\n3. Uli Puspita Sari'): FacilityTourMinutesRow[] {
  return MFK_MINUTES_DEFAULT_TOPICS.map((t) => ({
    id: `min-${t.no}`,
    no: t.no,
    topikIssue: t.topikIssue,
    keteranganActionPlan: '',
    pic: defaultPic,
    ket: 'On Progress Perbaikan',
  }));
}

export function createDefaultFacilityTourData(
  namaSatkerRuangan = 'Lantai Basement',
  tanggalInspeksi = new Date().toISOString().slice(0, 10),
  pelaksanaInspeksi = 'Dhea Rosana'
): FacilityTourFormData {
  return {
    docCode: FACILITY_TOUR_DOC_CODE,
    gambaranUmum: {
      namaSatkerRuangan,
      jenisPelayanan: 'Penunjang & Utilitas Rumah Sakit',
      jumlahPetugasMedis: '',
      jumlahPetugasNonMedis: '',
      kapasitasPasien: '',
      tanggalInspeksi,
      pelaksanaInspeksi,
      perwakilanUnit: 'Uli Puspita Sari',
    },
    items: FACILITY_TOUR_TEMPLATE_ITEMS.map((tpl) => ({
      id: tpl.id,
      section: tpl.section,
      answer: tpl.safeAnswer,
      lokasiArea: namaSatkerRuangan,
      keterangan: '',
    })),
    temuanLainnya: [],
    documentationDate: tanggalInspeksi,
    documentationPhotos: [],
    daftarHadir: {
      docCode: FACILITY_TOUR_ATTENDANCE_DOC_CODE,
      topik: 'Facility Tour',
      deptUnit: 'FMSGA',
      pembicara: '',
      tanggal: tanggalInspeksi,
      tempat: namaSatkerRuangan,
      attendees: [
        {
          id: 'att-1',
          nik: '',
          namaLengkap: 'Dedi Handoko',
          posisiJabatan: 'HSE',
          divisiDepartemen: 'FMSGA',
          jamHadir: '14.00',
        },
        {
          id: 'att-2',
          nik: '',
          namaLengkap: 'M Fabian A',
          posisiJabatan: 'K3',
          divisiDepartemen: 'FMSGA',
          jamHadir: '14.00',
        },
        {
          id: 'att-3',
          nik: '',
          namaLengkap: pelaksanaInspeksi || 'Dhea Rosana',
          posisiJabatan: 'Sanitarian',
          divisiDepartemen: 'FMSGA',
          jamHadir: '14.00',
        },
      ],
    },
    notulen: {
      docCode: FACILITY_TOUR_MINUTES_DOC_CODE,
      hariTanggal: tanggalInspeksi,
      jam: '14.00 s/d Selesai',
      tempat: namaSatkerRuangan,
      agenda: `Inspeksi Keselamatan di Ruangan/Instalasi ${namaSatkerRuangan} (Pengawasan Program MFK)`,
      pimpinan: 'Dedi Handoko',
      notulen: pelaksanaInspeksi || 'Dhea Rosana',
      // Bawaan: notulen bebas terisi otomatis dari temuan; topik MFK 1–5
      // hanya ditambahkan bila HSE memilih opsi "Tambah Topik MFK".
      isiNotulen: '',
      useMfkTopics: false,
      rows: [],
    },
  };
}

/**
 * Ensures any Ronde Fasilitas record (even legacy 8-item ones) resolves cleanly to a full FacilityTourFormData object.
 */
export function resolveFacilityTourData(record: HseRecord): FacilityTourFormData {
  if (record.facilityTourData && record.facilityTourData.items.length > 0) {
    return record.facilityTourData;
  }
  const fallback = createDefaultFacilityTourData(record.location, record.date, record.pic);
  if (record.notes) {
    fallback.temuanLainnya = [record.notes];
  }
  return fallback;
}

/**
 * Authentic seed record transcribed directly from the uploaded MHKN August 2026 Facility Tour PDF:
 * Formulir Inspeksi Keselamatan di Ruangan/Instalasi (MHKN/K3/032/2025-00),
 * Daftar Hadir (FRM/MHG/HCT/021-00), and Formulir Notulen (FRM/MHG/QRM/003-00) — Lantai Basement, 27/08/2026.
 */
export function createSeedFacilityTourBasementAug2026(): FacilityTourFormData {
  const answerOverrides: Record<string, { answer: FacilityTourAnswer; keterangan?: string }> = {
    'ft-a-1a': { answer: 'Ya', keterangan: 'Terdapat area lantai rusak / berlubang di Lantai Basement' },
    'ft-a-3a': { answer: 'Ya', keterangan: 'Plafon rusak / bolong di beberapa titik (Control Room, RM, Lift Bed)' },
    'ft-a-3b': { answer: 'Ya', keterangan: 'Plafon bekas bocor / bocor di ruang Control Room & depan RM' },
    'ft-a-5a': { answer: 'Tidak', keterangan: 'Sambungan kabel berantakan perlu perapian' },
    'ft-c-1a': { answer: 'NA', keterangan: 'Tidak ada penyimpanan tabung oksigen di Lantai Basement' },
    'ft-c-1b': { answer: 'NA', keterangan: 'Tidak ada penyimpanan tabung oksigen di Lantai Basement' },
  };

  const items: FacilityTourCheckEntry[] = FACILITY_TOUR_TEMPLATE_ITEMS.map((tpl) => {
    const ov = answerOverrides[tpl.id];
    return {
      id: tpl.id,
      section: tpl.section,
      answer: ov ? ov.answer : tpl.safeAnswer,
      lokasiArea: 'Lantai Basement',
      keterangan: ov?.keterangan ?? '',
    };
  });

  return {
    docCode: FACILITY_TOUR_DOC_CODE,
    gambaranUmum: {
      namaSatkerRuangan: 'Lantai Basement',
      jenisPelayanan: 'Penunjang, Utilitas, Rekam Medis, Gudang Umum & Parkir',
      jumlahPetugasMedis: '0',
      jumlahPetugasNonMedis: '18',
      kapasitasPasien: '0',
      tanggalInspeksi: '2026-08-27',
      pelaksanaInspeksi: 'Dhea Rosana',
      perwakilanUnit: 'Uli Puspita Sari',
    },
    items,
    temuanLainnya: [
      'Plafon bekas bocor di ruang Control Room',
      'Dinding bolong',
      'Koridor depan kurang lampu di depan ruang admin',
      'List B3 di ruang General Storage perlu diperbarui',
      'Petugas (Mas Yuda) tidak hafal kode kedaruratan',
      'Tembok di depan Gudang Umum 1 rusak/kotor',
      'Debu di kolong lemari Gudang Umum 1',
      'Tidak ada penutup meteran air',
      'Terdapat sarang laba-laba di basement ujung dekat Rekam Medis',
      'BUD handsoap di wastafel ruangan Rekam Medis kedaluwarsa',
      'Plafon berjamur di ruang Rekam Medis',
      'Kabel berantakan',
      'Dinding dekat pintu lift bed retak',
      'Checklist pemantauan tidak update di ruang Rekam Medis',
      'Belum ada penutup MCB / sign tegangan tinggi pada MCB',
      'Tembok retak di ruang Rekam Medis',
      'Plafon berjamur di ruang lift bed',
      'AC mati dan berdebu di ruang lift bed',
      'Tumpukan barang di ruang lift bed',
      'Plafon bocor di depan RM (Rekam Medis)',
      'Ruang Sekuriti: sampah berserakan dan lepas',
      'Plafon berjamur di depan B1 (14-15)',
      'Sign (rambu) dilarang merokok miring',
      'Tembok samping Linen hancur',
      'Karpet / keset mushola kotor',
      'Keran bocor di mushola (sulit ditutup)',
      'Dinding terkelupas',
      'Plafon berjamur di mushola & depan mushola (ada serangga) dinding',
      'Checklist suhu dan kelembapan belum diisi di ruang PKG',
      'Tidak ada sign tegangan listrik di Hydrant Pump & LVMDP',
      'Checklist suhu dan kelembapan belum diisi di ruang LVMDP',
      'Box APP LVMDP berdebu/kotor',
      'Tembok pembatas loading dock mau runtuh',
      'Dinding dan plafon berjamur di ruang pompa/utilitas (SGS)',
    ],
    documentationDate: '2026-09-04',
    documentationPhotos: [],
    daftarHadir: {
      docCode: FACILITY_TOUR_ATTENDANCE_DOC_CODE,
      topik: 'Facility Tour',
      deptUnit: 'FMSGA',
      pembicara: 'Dedi Handoko',
      tanggal: '2026-08-27',
      tempat: 'Lantai Basement',
      attendees: [
        {
          id: 'att-b-1',
          nik: '',
          namaLengkap: 'Dedi Handoko',
          posisiJabatan: 'HSE',
          divisiDepartemen: 'FMSGA',
          jamHadir: '14.00',
        },
        {
          id: 'att-b-2',
          nik: '',
          namaLengkap: 'M Fabian A',
          posisiJabatan: 'K3',
          divisiDepartemen: 'FMSGA',
          jamHadir: '14.00',
        },
        {
          id: 'att-b-3',
          nik: '',
          namaLengkap: 'Uli Puspita Sari',
          posisiJabatan: 'Kanit GA',
          divisiDepartemen: 'FMSGA',
          jamHadir: '14.00',
        },
        {
          id: 'att-b-4',
          nik: '',
          namaLengkap: 'Dhea Rosana',
          posisiJabatan: 'Sanitarian',
          divisiDepartemen: 'FMSGA',
          jamHadir: '14.00',
        },
        {
          id: 'att-b-5',
          nik: '',
          namaLengkap: 'Selamet Efendi',
          posisiJabatan: 'Kanit FMS',
          divisiDepartemen: 'FMSGA',
          jamHadir: '14.00',
        },
        {
          id: 'att-b-6',
          nik: '',
          namaLengkap: 'Jimmy Juan',
          posisiJabatan: 'FMS',
          divisiDepartemen: 'FMSGA',
          jamHadir: '14.00',
        },
        {
          id: 'att-b-7',
          nik: '',
          namaLengkap: 'Kadek Suci',
          posisiJabatan: 'FMSGA',
          divisiDepartemen: 'FMSGA',
          jamHadir: '14.00',
        },
        {
          id: 'att-b-8',
          nik: '',
          namaLengkap: 'Helen Distiana',
          posisiJabatan: 'Biomedis',
          divisiDepartemen: 'FMSGA',
          jamHadir: '14.00',
        },
      ],
    },
    notulen: {
      docCode: FACILITY_TOUR_MINUTES_DOC_CODE,
      hariTanggal: '2026-08-27',
      jam: '14.00 s/d Selesai',
      tempat: 'Lantai Basement',
      agenda: 'Inspeksi Keselamatan di Ruangan/Instalasi Lantai Basement (Pengawasan Program MFK)',
      pimpinan: 'Dedi Handoko',
      notulen: 'Dhea Rosana',
      rows: [
        {
          id: 'min-1',
          no: 1,
          topikIssue: MFK_MINUTES_DEFAULT_TOPICS[0].topikIssue,
          keteranganActionPlan:
            'Berdasarkan Formulir Inspeksi Keselamatan di Ruangan/Instalasi Lantai Basement tanggal 27/08/2026, dicatat 28 temuan fisik sarana, prasarana, dan fasilitas ruangan yang memerlukan tindak lanjut perbaikan (plafon bekas bocor/berjamur di Control Room, Rekam Medis, lift bed, mushola, ruang pompa; dinding retak/bolong/hancur di samping Linen & pembatas loading dock; penerangan koridor depan ruang admin; AC mati ruang lift bed; penutup MCB & meteran air; sign tegangan listrik Hydrant Pump & LVMDP; keran bocor mushola).',
          pic: '1. Selamet Efendi\n2. Dedi Handoko\n3. Uli Puspita Sari',
          ket: 'On Progress Perbaikan',
        },
        {
          id: 'min-2',
          no: 2,
          topikIssue: MFK_MINUTES_DEFAULT_TOPICS[1].topikIssue,
          keteranganActionPlan:
            '1. Kondisi fisik & kelistrikan Lantai Basement: peralatan kerja, saklar/stop kontak, AC, ventilasi/jendela, serta 5R terpenuhi.\n2. Catatan ketidaksesuaian pada tabel ceklis fisik: lantai rusak/berlubang; plafon rusak/bolong & ada kebocoran; kabel tidak rapi.\n3. Pemantauan administrasi B3: List B3 di ruang General Storage perlu diperbarui.\n4. Sarana proteksi kebakaran & kedaruratan (APAR, hidran, sprinkler, detektor, alarm, rambu, sarana evakuasi, daftar regu keselamatan) lengkap & berfungsi.\n5. Sarana penunjang & B3 (toilet, APD, kotak P3K, Spill Kit, safety shower/eye washer) tersedia.',
          pic: '1. Selamet Efendi\n2. Dedi Handoko\n3. Uli Puspita Sari',
          ket: 'On Progress Perbaikan',
        },
        {
          id: 'min-3',
          no: 3,
          topikIssue: MFK_MINUTES_DEFAULT_TOPICS[2].topikIssue,
          keteranganActionPlan:
            'Berdasarkan hasil temuan wawancara/observasi lapangan pada saat inspeksi di Lantai Basement, ditemukan petugas (Mas Yuda) tidak hafal kode kedaruratan, sehingga diperlukan sosialisasi dan edukasi kembali kepada staf terkait kode kedaruratan rumah sakit.',
          pic: '1. Selamet Efendi\n2. Dedi Handoko\n3. Uli Puspita Sari',
          ket: 'On Progress Perbaikan',
        },
        {
          id: 'min-4',
          no: 4,
          topikIssue: MFK_MINUTES_DEFAULT_TOPICS[3].topikIssue,
          keteranganActionPlan:
            '1. BUD handsoap di wastafel ruangan Rekam Medis kedaluwarsa.\n2. Checklist pemantauan tidak update di ruang Rekam Medis (ada bagian terlewat/belum terisi).\n3. Checklist suhu dan kelembapan belum diisi di ruang PKG.\n4. Checklist suhu dan kelembapan belum diisi di ruang LVMDP.\n5. Pengujian fungsi sarana proteksi kebakaran (alarm kebakaran, tekanan APAR, kelengkapan hidran, sprinkler, detector) menunjukkan kondisi berfungsi baik.',
          pic: '1. Selamet Efendi\n2. Dedi Handoko\n3. Uli Puspita Sari',
          ket: 'On Progress Perbaikan',
        },
        {
          id: 'min-5',
          no: 5,
          topikIssue: MFK_MINUTES_DEFAULT_TOPICS[4].topikIssue,
          keteranganActionPlan:
            '1. Ditemukan risiko keselamatan struktur dan kelistrikan di Lantai Basement: tembok pembatas loading dock mau runtuh, tembok samping Linen hancur, belum ada penutup MCB, serta tidak ada sign bahaya tegangan listrik di ruang Hydrant Pump & LVMDP.\n2. Ditemukan masalah kelembapan, kebocoran, dan vektor lingkungan (plafon bocor/berjamur, AC mati ruang lift bed, sarang laba-laba & serangga) yang memerlukan evaluasi pengendalian risiko lingkungan dan pemeliharaan fasilitas.',
          pic: '1. Selamet Efendi\n2. Dedi Handoko\n3. Uli Puspita Sari',
          ket: 'On Progress Perbaikan',
        },
      ],
    },
  };
}

export function createSeedFacilityTourLobbyCompliant(): FacilityTourFormData {
  const base = createDefaultFacilityTourData(
    'Lobi Utama, IGD & Poliklinik Lantai 1–3',
    '2026-11-26',
    'Dedi Handoko'
  );
  base.gambaranUmum.jenisPelayanan = 'Pelayanan Rawat Jalan, Gawat Darurat & Area Publik';
  base.gambaranUmum.jumlahPetugasMedis = '24';
  base.gambaranUmum.jumlahPetugasNonMedis = '16';
  base.gambaranUmum.kapasitasPasien = '32';
  base.gambaranUmum.perwakilanUnit = 'Suwari';
  // Safety shower / eye washer only applies to Lab/IFPJ/Farmasi/Khemoterapi
  base.items = base.items.map((entry) =>
    entry.id === 'ft-d-4' || entry.id === 'ft-d-5'
      ? { ...entry, answer: 'NA', keterangan: 'Khusus area Lab, IFPJ, Farmasi & Khemoterapi' }
      : entry
  );
  base.notulen!.rows = base.notulen!.rows.map((row) => ({
    ...row,
    keteranganActionPlan:
      row.no === 1
        ? 'Seluruh kondisi fisik gedung, proteksi kebakaran, sarana penunjang, dan material B3 area Lobi Utama, IGD & Poliklinik Lantai 1–3 dalam kondisi baik dan memenuhi standar MFK.'
        : row.no === 2
          ? 'Pelaksanaan program keselamatan fasilitas berjalan konsisten; seluruh 53 indikator yang berlaku sesuai standar (100%).'
          : row.no === 3
            ? 'Staf jaga IGD dan pendaftaran memahami prosedur kode kedaruratan rumah sakit (Code Red, Code Blue, Code Grey).'
            : row.no === 4
              ? 'Kartu pemantauan APAR, Hidran, Kotak P3K, dan log suhu ruangan terisi rutin dan ter-update.'
              : 'Tidak diperlukan revisi program manajemen risiko fasilitas; pemantauan dilanjutkan sesuai jadwal bulanan.',
    ket: 'Selesai / Sesuai',
  }));
  return base;
}
