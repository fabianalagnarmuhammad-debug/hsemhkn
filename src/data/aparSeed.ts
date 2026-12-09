import type {
  AparFloorGroup,
  AparMediaType,
  AparMonthKey,
  AparMonthlyInspection,
  AparUnit,
} from '../types/hse';

export const APAR_MONTHS: AparMonthKey[] = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export const APAR_MEDIA_TYPES: AparMediaType[] = ['POWDER', 'CO2', 'WATER SPRAY'];

export const APAR_FLOORS_ORDER: AparFloorGroup[] = [
  'BASEMENT',
  'LANTAI 1',
  'LANTAI 2',
  'LANTAI 3',
  'LANTAI 5',
  'LANTAI 6',
  'LANTAI 7',
  'LANTAI 8',
  'LANTAI 9',
  'ROOFTOP',
  'BINAKARSA LT 6',
  'AMBULANCE DAN SHUTTLE',
  'BINAKARSA LT 15',
];

export type AparCheckKey =
  | 'pinPengaman'
  | 'valve'
  | 'handle'
  | 'pressure'
  | 'tabung'
  | 'hose'
  | 'nozzle'
  | 'roda';

export interface AparCheckItemDefinition {
  key: AparCheckKey;
  label: string;
}

export const APAR_CHECK_ITEMS: AparCheckItemDefinition[] = [
  { key: 'pinPengaman', label: 'Pin Pengaman' },
  { key: 'valve', label: 'Valve' },
  { key: 'handle', label: 'Handle / Tuas' },
  { key: 'pressure', label: 'Pressure / Tekanan' },
  { key: 'tabung', label: 'Tabung' },
  { key: 'hose', label: 'Hose / Selang' },
  { key: 'nozzle', label: 'Nozzle / Corong' },
  { key: 'roda', label: 'Roda (Jika Ada)' },
];

type AparRawTuple = [
  no: number,
  lantai: AparFloorGroup,
  posisi: string,
  jenis: AparMediaType,
  kapasitasKg: number,
  expDate: string,
  nomor: string,
];

const OFFICIAL_APAR_ROWS: AparRawTuple[] = [
  // BASEMENT — 22 APAR (12 POWDER, 10 CO2)
  [1, 'BASEMENT', 'LVMDP 1', 'CO2', 5, '27-Feb-28', 'AB-01'],
  [2, 'BASEMENT', 'LVMDP 2', 'CO2', 5, '27-Feb-28', 'AB-02'],
  [3, 'BASEMENT', 'PANEL PKG', 'CO2', 5, '27-Feb-28', 'AB-03'],
  [4, 'BASEMENT', 'TPS', 'POWDER', 3, '27-Feb-28', 'AB-04'],
  [5, 'BASEMENT', 'MORTUARY', 'POWDER', 3, '27-Feb-28', 'AB-05'],
  [6, 'BASEMENT', 'KORIDOR BARAT', 'POWDER', 3, '27-Feb-28', 'AB-06'],
  [7, 'BASEMENT', 'SUBSERVER', 'CO2', 3, '27-Feb-28', 'AB-07'],
  [8, 'BASEMENT', 'PANEL', 'CO2', 3, '27-Feb-28', 'AB-08'],
  [9, 'BASEMENT', 'KORIDOR TIMUR', 'POWDER', 5, '27-Feb-28', 'AB-09'],
  [10, 'BASEMENT', 'MUSHOLLAH', 'POWDER', 3, '27-Feb-28', 'AB-10'],
  [11, 'BASEMENT', 'PARKIR MOBIL B1-06', 'POWDER', 3, '27-Feb-28', 'AB-11'],
  [12, 'BASEMENT', 'AKSES KARYAWAN', 'POWDER', 3, '27-Feb-28', 'AB-12'],
  [13, 'BASEMENT', 'POSKO', 'POWDER', 3, '27-Feb-28', 'AB-13'],
  [14, 'BASEMENT', 'LOBBY BASEMENT', 'POWDER', 3, '27-Feb-28', 'AB-14'],
  [15, 'BASEMENT', 'DEPAN SOLAR', 'POWDER', 3, '27-Feb-28', 'AB-15'],
  [16, 'BASEMENT', 'POMPA HYDRANT', 'POWDER', 3, '27-Feb-28', 'AB-16'],
  [17, 'BASEMENT', 'GWT', 'CO2', 5, '27-Feb-28', 'AB-17'],
  [18, 'BASEMENT', 'PARKIR MOBIL B1-07', 'CO2', 5, '27-Feb-28', 'AB-18'],
  [19, 'BASEMENT', 'REKAM MEDIS 01', 'POWDER', 5, '27-Feb-28', 'AB-19'],
  [20, 'BASEMENT', 'REKAM MEDIS 02', 'CO2', 5, '27-Feb-28', 'AB-20'],
  [21, 'BASEMENT', 'REKAM MEDIS 03', 'CO2', 5, '27-Feb-28', 'AB-21'],
  [22, 'BASEMENT', 'CSSD', 'CO2', 5, '27-Feb-28', 'AB-22'],
  // LANTAI 1 — 21 APAR (11 POWDER, 10 CO2)
  [23, 'LANTAI 1', 'IMPERIAL', 'POWDER', 3, '27-Feb-28', 'A.L1-23'],
  [24, 'LANTAI 1', 'KORIDOR BARAT', 'POWDER', 3, '27-Feb-28', 'A.L1-24'],
  [25, 'LANTAI 1', 'SUBSERVER', 'CO2', 3, '27-Feb-28', 'A.L1-25'],
  [26, 'LANTAI 1', 'KORIDOR TIMUR', 'POWDER', 3, '27-Feb-28', 'A.L1-26'],
  [27, 'LANTAI 1', 'KORIDOR IGD', 'POWDER', 3, '27-Feb-28', 'A.L1-27'],
  [28, 'LANTAI 1', 'PINTU MASUK IGD', 'POWDER', 3, '27-Feb-28', 'A.L1-28'],
  [29, 'LANTAI 1', 'ICCU', 'CO2', 5, '27-Feb-28', 'A.L1-29'],
  [30, 'LANTAI 1', 'R TUNGGU OT', 'POWDER', 3, '27-Feb-28', 'A.L1-30'],
  [31, 'LANTAI 1', 'NS OT', 'CO2', 3, '27-Feb-28', 'A.L1-31'],
  [32, 'LANTAI 1', 'KORIDOR KOTOR OT', 'POWDER', 3, '27-Feb-28', 'A.L1-32'],
  [33, 'LANTAI 1', 'R OT', 'CO2', 5, '27-Feb-28', 'A.L1-33'],
  [34, 'LANTAI 1', 'GAS MEDIS', 'CO2', 5, '27-Feb-28', 'A.L1-34'],
  [35, 'LANTAI 1', 'GENSET 01', 'CO2', 3, '27-Feb-28', 'A.L1-35'],
  [36, 'LANTAI 1', 'GANSET 02', 'CO2', 3, '27-Feb-28', 'A.L1-36'],
  [37, 'LANTAI 1', 'KASIR', 'POWDER', 5, '27-Feb-28', 'A.L1-37'],
  [38, 'LANTAI 1', 'PANEL', 'CO2', 5, '27-Feb-28', 'A.L1-38'],
  [39, 'LANTAI 1', 'FCC', 'CO2', 5, '27-Feb-28', 'A.L1-39'],
  [40, 'LANTAI 1', 'POLI TNC', 'POWDER', 5, '27-Feb-28', 'A.L1-40'],
  [41, 'LANTAI 1', 'R. KOMPLAIN', 'POWDER', 5, '27-Feb-28', 'A.L1-41'],
  [42, 'LANTAI 1', 'UPS OT LANTAI 1', 'CO2', 3, '27-Feb-28', 'A.L1-42'],
  [43, 'LANTAI 1', 'POS 1 SECURITY', 'POWDER', 3, '27-Feb-28', 'A.L1-43'],
  // LANTAI 2 — 11 APAR (8 POWDER, 2 CO2, 1 WATER SPRAY)
  [44, 'LANTAI 2', 'KONSULTASI GIGI', 'POWDER', 3, '27-Feb-28', 'A.L2-44'],
  [45, 'LANTAI 2', 'KORIDOR BARAT', 'POWDER', 3, '27-Feb-28', 'A.L2-45'],
  [46, 'LANTAI 2', 'SUBSERVER', 'CO2', 3, '27-Feb-28', 'A.L2-46'],
  [47, 'LANTAI 2', 'R TUNGGU MCU', 'POWDER', 3, '27-Feb-28', 'A.L2-47'],
  [48, 'LANTAI 2', 'KORIDOR TIMUR', 'POWDER', 3, '27-Feb-28', 'A.L2-48'],
  [49, 'LANTAI 2', 'PINTU MRI', 'POWDER', 3, '27-Feb-28', 'A.L2-49'],
  [50, 'LANTAI 2', 'PANEL', 'CO2', 3, '27-Feb-28', 'A.L2-50'],
  [51, 'LANTAI 2', 'R TUNGGU RADIOLOGI', 'POWDER', 3, '27-Feb-28', 'A.L2-51'],
  [52, 'LANTAI 2', 'MRI', 'WATER SPRAY', 6, '27-Feb-28', 'A.L2-52'],
  [53, 'LANTAI 2', 'AHU', 'POWDER', 3, '27-Feb-28', 'A.L2-53'],
  [54, 'LANTAI 2', 'KONSULTASI POLI', 'POWDER', 3, '27-Feb-28', 'A.L2-54'],
  // LANTAI 3 — 10 APAR (6 POWDER, 4 CO2)
  [55, 'LANTAI 3', 'PANTRY POLI', 'POWDER', 3, '27-Feb-28', 'A.L3-55'],
  [56, 'LANTAI 3', 'KONSULTASI POLI ROOM 10', 'POWDER', 3, '27-Feb-28', 'A.L3-56'],
  [57, 'LANTAI 3', 'KORIDOR BARAT', 'POWDER', 3, '27-Feb-28', 'A.L3-57'],
  [58, 'LANTAI 3', 'SUBSERVER', 'CO2', 3, '27-Feb-28', 'A.L3-58'],
  [59, 'LANTAI 3', 'KORIDOR TIMUR', 'POWDER', 3, '27-Feb-28', 'A.L3-59'],
  [60, 'LANTAI 3', 'PANEL', 'CO2', 3, '27-Feb-28', 'A.L3-60'],
  [61, 'LANTAI 3', 'KORIDOR BEDLIFT', 'POWDER', 3, '27-Feb-28', 'A.L3-61'],
  [62, 'LANTAI 3', 'FARMASI', 'POWDER', 3, '27-Feb-28', 'A.L3-62'],
  [63, 'LANTAI 3', 'LAB 1', 'CO2', 5, '27-Feb-28', 'A.L3-63'],
  [64, 'LANTAI 3', 'LAB 2', 'CO2', 5, '27-Feb-28', 'A.L3-64'],
  // LANTAI 5 — 6 APAR (4 POWDER, 2 CO2)
  [65, 'LANTAI 5', 'KORIDOR BARAT DEPAN 5001', 'POWDER', 3, '27-Feb-28', 'A.L5-65'],
  [66, 'LANTAI 5', 'SUBSERVER', 'CO2', 3, '27-Feb-28', 'A.L5-66'],
  [67, 'LANTAI 5', 'EXIT TIMUR', 'POWDER', 3, '27-Feb-28', 'A.L5-67'],
  [68, 'LANTAI 5', 'EXIT BARAT', 'POWDER', 3, '27-Feb-28', 'A.L5-68'],
  [69, 'LANTAI 5', 'PANEL', 'CO2', 3, '27-Feb-28', 'A.L5-69'],
  [70, 'LANTAI 5', 'DEPAN LIFTBED', 'POWDER', 3, '27-Feb-28', 'A.L5-70'],
  // LANTAI 6 — 11 APAR (4 POWDER, 7 CO2)
  [71, 'LANTAI 6', 'R HD', 'POWDER', 3, '27-Feb-28', 'A.L6-71'],
  [72, 'LANTAI 6', 'RO HD', 'CO2', 3, '27-Feb-28', 'A.L6-72'],
  [73, 'LANTAI 6', 'KORIDOR BARAT', 'POWDER', 3, '27-Feb-28', 'A.L6-73'],
  [74, 'LANTAI 6', 'R KEMOTERAPI', 'CO2', 5, '27-Feb-28', 'A.L6-74'],
  [75, 'LANTAI 6', 'SUBSERVER', 'CO2', 3, '27-Feb-28', 'A.L6-75'],
  [76, 'LANTAI 6', 'KORIDOR TIMUR', 'POWDER', 3, '27-Feb-28', 'A.L6-76'],
  [77, 'LANTAI 6', 'CATHLAB', 'CO2', 5, '27-Feb-28', 'A.L6-77'],
  [78, 'LANTAI 6', 'PANEL', 'CO2', 3, '27-Feb-28', 'A.L6-78'],
  [79, 'LANTAI 6', 'ICU', 'CO2', 5, '27-Feb-28', 'A.L6-79'],
  [80, 'LANTAI 6', 'NICU', 'CO2', 5, '27-Feb-28', 'A.L6-80'],
  [81, 'LANTAI 6', 'LDR', 'POWDER', 3, '27-Feb-28', 'A.L6-81'],
  // LANTAI 7 — 8 APAR (6 POWDER, 2 CO2)
  [82, 'LANTAI 7', 'DEPAN KAMAR 7002 RANAP', 'POWDER', 3, '27-Feb-28', 'A.L7-82'],
  [83, 'LANTAI 7', 'PINTU KACA', 'POWDER', 3, '27-Feb-28', 'A.L7-83'],
  [84, 'LANTAI 7', 'SUBSERVER', 'CO2', 3, '27-Feb-28', 'A.L7-84'],
  [85, 'LANTAI 7', 'KORIDOR BARAT', 'POWDER', 3, '27-Feb-28', 'A.L7-85'],
  [86, 'LANTAI 7', 'KORIDOR TIMUR', 'POWDER', 3, '27-Feb-28', 'A.L7-86'],
  [87, 'LANTAI 7', 'PANEL', 'CO2', 3, '27-Feb-28', 'A.L7-87'],
  [88, 'LANTAI 7', 'DEPAN LIFTBED', 'POWDER', 3, '27-Feb-28', 'A.L7-88'],
  [89, 'LANTAI 7', 'AHU', 'POWDER', 3, '27-Feb-28', 'A.L7-89'],
  // LANTAI 8 — 7 APAR (5 POWDER, 2 CO2)
  [90, 'LANTAI 8', 'DEPAN KAMAR 8001 RANAP', 'POWDER', 3, '27-Feb-28', 'A.L8-90'],
  [91, 'LANTAI 8', 'PINTU KACA', 'POWDER', 3, '27-Feb-28', 'A.L8-91'],
  [92, 'LANTAI 8', 'SUBSERVER', 'CO2', 3, '27-Feb-28', 'A.L8-92'],
  [93, 'LANTAI 8', 'KORIDOR BARAT', 'POWDER', 3, '27-Feb-28', 'A.L8-93'],
  [94, 'LANTAI 8', 'KORIDOR TIMUR', 'POWDER', 3, '27-Feb-28', 'A.L8-94'],
  [95, 'LANTAI 8', 'PANEL', 'CO2', 3, '27-Feb-28', 'A.L8-95'],
  [96, 'LANTAI 8', 'LIFTBED DEPAN 8016', 'POWDER', 3, '27-Feb-28', 'A.L8-96'],
  // LANTAI 9 — 9 APAR (5 POWDER, 4 CO2)
  [97, 'LANTAI 9', 'POLI KLINIK', 'POWDER', 3, '27-Feb-28', 'A.L9-97'],
  [98, 'LANTAI 9', 'EXIT BARAT', 'POWDER', 3, '27-Feb-28', 'A.L9-98'],
  [99, 'LANTAI 9', 'SUBSERVER', 'CO2', 5, '27-Feb-28', 'A.L9-99'],
  [100, 'LANTAI 9', 'KORIDOR MO', 'POWDER', 3, '27-Feb-28', 'A.L9-100'],
  [101, 'LANTAI 9', 'EXIT TIMUR', 'POWDER', 3, '27-Feb-28', 'A.L9-101'],
  [102, 'LANTAI 9', 'R HOSDIR', 'POWDER', 3, '27-Feb-28', 'A.L9-102'],
  [103, 'LANTAI 9', 'KITCHEN', 'CO2', 5, '27-Feb-28', 'A.L9-103'],
  [104, 'LANTAI 9', 'PANEL KITCHEN', 'CO2', 5, '27-Feb-28', 'A.L9-104'],
  [105, 'LANTAI 9', 'RUMAH LIFT BED', 'CO2', 5, '27-Feb-28', 'A.L9-105'],
  // ROOFTOP — 7 APAR (3 POWDER, 4 CO2)
  [106, 'ROOFTOP', 'RUMAH LIFT BARAT', 'CO2', 5, '27-Feb-28', 'AR-106'],
  [107, 'ROOFTOP', 'PANEL', 'CO2', 5, '27-Feb-28', 'AR.107'],
  [108, 'ROOFTOP', 'RO ROOFTOP', 'POWDER', 3.5, '27-Feb-28', 'AR.108'],
  [109, 'ROOFTOP', 'RUANG GAS', 'POWDER', 3.5, '27-Feb-28', 'AR.109'],
  [110, 'ROOFTOP', 'R. POMPA TRANSFER', 'POWDER', 3.5, '27-Feb-28', 'AR.110'],
  [111, 'ROOFTOP', 'RUMAH LIFT TIMUR', 'CO2', 5, '27-Feb-28', 'AR.111'],
  [112, 'ROOFTOP', 'RUMAH LIFT PASSANGER', 'CO2', 5, '27-Feb-28', 'AR.112'],
  // BINAKARSA LT 6 — 3 APAR (2 POWDER, 1 CO2)
  [113, 'BINAKARSA LT 6', 'RUANG TUNGGU', 'POWDER', 3, '27-Feb-28', 'A.BK-113'],
  [114, 'BINAKARSA LT 6', 'RUANG TENGAH (MO)', 'POWDER', 3, '27-Feb-28', 'A.BK-114'],
  [115, 'BINAKARSA LT 6', 'SUBSERVER', 'CO2', 3, '27-Feb-28', 'A.BK-115'],
  // AMBULANCE DAN SHUTTLE — 4 APAR (4 POWDER)
  [116, 'AMBULANCE DAN SHUTTLE', 'HIACE', 'POWDER', 1, '27-Feb-28', 'A.AL-116'],
  [117, 'AMBULANCE DAN SHUTTLE', 'LUXIO', 'POWDER', 1, '27-Feb-28', 'A.AH-117'],
  [118, 'AMBULANCE DAN SHUTTLE', 'SHUTTLE HIACE', 'POWDER', 3, '27-Feb-28', 'A.AL-118'],
  [119, 'AMBULANCE DAN SHUTTLE', 'SHUTTLE HIACE', 'POWDER', 3, '27-Feb-28', 'A.AL-119'],
  // BINAKARSA LT 15 — 5 APAR (4 POWDER, 1 CO2)
  [120, 'BINAKARSA LT 15', 'REGISTRASI SITPAC', 'POWDER', 3, '02/06/2027', 'A.BK-120'],
  [121, 'BINAKARSA LT 15', 'NS SITPAC', 'POWDER', 3, '02/06/2027', 'A.BK-121'],
  [122, 'BINAKARSA LT 15', 'RUANG TUNGGU DENTAL', 'POWDER', 3, '02/06/2027', 'A.BK-122'],
  [123, 'BINAKARSA LT 15', 'RUANG PANEL DENTAL', 'CO2', 3, '02/06/2027', 'A.BK-123'],
  [124, 'BINAKARSA LT 15', 'DEPAN RUANG PSIKIATRI', 'POWDER', 3, '02/06/2027', 'A.BK-124'],
];

const BASELINE_APAR_DATES: Array<[AparMonthKey, string]> = [
  ['Jan', '15/01/26'],
  ['Feb', '27/02/26'],
  ['Mar', '16/03/26'],
  ['Apr', '15/04/26'],
  ['Mei', '15/05/26'],
  ['Jun', '15/06/26'],
  ['Jul', '15/07/26'],
  ['Agu', '17/08/26'],
  ['Sep', '15/09/26'],
  ['Okt', '15/10/26'],
  ['Nov', '16/11/26'],
];

function buildBaselineInspections(kapasitasKg: number): AparUnit['inspections'] {
  const inspections: AparUnit['inspections'] = {};
  for (const [month, tanggalInspeksi] of BASELINE_APAR_DATES) {
    const rec: AparMonthlyInspection = {
      tanggalInspeksi,
      pinPengaman: 'B',
      valve: 'B',
      handle: 'B',
      pressure: 'B',
      tabung: 'B',
      hose: 'B',
      nozzle: 'B',
      roda: kapasitasKg <= 6 ? 'T/A' : 'B',
      paraf: 'Dedi Handoko',
      inspectorName: 'Dedi Handoko',
      catatan: '',
    };
    inspections[month] = rec;
  }
  return inspections;
}

export function createInitialAparSeed(): AparUnit[] {
  return OFFICIAL_APAR_ROWS.map(([no, lantai, posisi, jenis, kapasitasKg, expDate, nomor]) => ({
    id: `apar-${String(no).padStart(3, '0')}`,
    no,
    nomor,
    lantai,
    posisi,
    jenis,
    kapasitasKg,
    refillDate: expDate === '02/06/2027' ? '02/06/2025' : '27/02/2026',
    expDate,
    pic: 'Dedi Handoko',
    keterangan: '',
    year: 2026,
    inspections: buildBaselineInspections(kapasitasKg),
    updatedAt: '2026-11-16T08:00:00.000Z',
  }));
}
