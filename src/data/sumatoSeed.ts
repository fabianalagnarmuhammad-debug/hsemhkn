import type { SumatoFloorGroup, SumatoUnit } from '../types/hse';

export const SUMATO_FLOORS_ORDER: SumatoFloorGroup[] = [
  'BASEMENT',
  'LANTAI 10',
  'LANTAI 1',
  'LANTAI 2',
  'LANTAI 3',
  'LANTAI 5',
  'LANTAI 6',
  'LANTAI 7',
  'LANTAI 8',
  'LANTAI 9',
  'ROOFTOP',
];

export const SUMATO_DEFAULT_MODEL = 'SM-05';
export const SUMATO_DEFAULT_TYPE = 'POWDER';
export const SUMATO_DEFAULT_CAPACITY_KG = 0.5;
export const SUMATO_DEFAULT_EXP_DATE = '2/12/2029';

type SumatoRawTuple = [
  no: number,
  lantai: SumatoFloorGroup,
  posisi: string,
  nomor: string,
];

// Verbatim official inventory from Data_Inventaris_APAR_Sumato_MHKN.pdf (48 units: 34 BASEMENT + 14 LANTAI 10)
const OFFICIAL_SUMATO_ROWS: SumatoRawTuple[] = [
  // BASEMENT — Jumlah: 34 SUMATO
  [1, 'BASEMENT', 'R. LVMDP — CAPACITOR BANK-1 (1/5)', 'SB-01'],
  [2, 'BASEMENT', 'R. LVMDP — CAPACITOR BANK-1 (2/5)', 'SB-02'],
  [3, 'BASEMENT', 'R. LVMDP — CAPACITOR BANK-1 (3/5)', 'SB-03'],
  [4, 'BASEMENT', 'R. LVMDP — CAPACITOR BANK-1 (4/5)', 'SB-04'],
  [5, 'BASEMENT', 'R. LVMDP — CAPACITOR BANK-1 (5/5)', 'SB-05'],
  [6, 'BASEMENT', 'R. LVMDP — CAPACITOR BANK-2 (1/5)', 'SB-06'],
  [7, 'BASEMENT', 'R. LVMDP — CAPACITOR BANK-2 (2/5)', 'SB-07'],
  [8, 'BASEMENT', 'R. LVMDP — CAPACITOR BANK-2 (3/5)', 'SB-08'],
  [9, 'BASEMENT', 'R. LVMDP — CAPACITOR BANK-2 (4/5)', 'SB-09'],
  [10, 'BASEMENT', 'R. LVMDP — CAPACITOR BANK-2 (5/5)', 'SB-10'],
  [11, 'BASEMENT', 'R. GWT — PD-POMPA (1/4)', 'SB-11'],
  [12, 'BASEMENT', 'R. GWT — PD-POMPA (2/4)', 'SB-12'],
  [13, 'BASEMENT', 'R. GWT — PD-POMPA (3/4)', 'SB-13'],
  [14, 'BASEMENT', 'R. GWT — PD-POMPA (4/4)', 'SB-14'],
  [15, 'BASEMENT', 'R. GWT — P. TRANSFER PUMP', 'SB-15'],
  [16, 'BASEMENT', 'R. GWT — P. SUMPIT GWT', 'SB-16'],
  [17, 'BASEMENT', 'R. HYDRANT PUMP — PP ELECTRIC PUMP (1/2)', 'SB-17'],
  [18, 'BASEMENT', 'R. HYDRANT PUMP — PP ELECTRIC PUMP (2/2)', 'SB-18'],
  [19, 'BASEMENT', 'R. HYDRANT PUMP — PP HYDRANT (1/2)', 'SB-19'],
  [20, 'BASEMENT', 'R. HYDRANT PUMP — PP HYDRANT (2/2)', 'SB-20'],
  [21, 'BASEMENT', 'R. HYDRANT PUMP — P. SUMPIT 5', 'SB-21'],
  [22, 'BASEMENT', 'R. HYDRANT PUMP — PP SOLAR DIESEL PUMP', 'SB-22'],
  [23, 'BASEMENT', 'R. HYDRANT PUMP — PP DIESEL PUMP', 'SB-23'],
  [24, 'BASEMENT', 'R. HYDRANT PUMP — PP JOCKEY PUMP', 'SB-24'],
  [25, 'BASEMENT', 'R. SOLAR — P. POMPA SOLAR', 'SB-25'],
  [26, 'BASEMENT', 'P. SUMPIT UTAMA', 'SB-26'],
  [27, 'BASEMENT', 'P. SUMPIT SECURITY', 'SB-27'],
  [28, 'BASEMENT', 'PP SUMPIT GREASE TRAP', 'SB-28'],
  [29, 'BASEMENT', 'PP NEUTRALIZER', 'SB-29'],
  [30, 'BASEMENT', 'PP SUMPIT NEUTRALISER', 'SB-30'],
  [31, 'BASEMENT', 'PP SUMPIT-2', 'SB-31'],
  [32, 'BASEMENT', 'SUMPIT 4 TPS', 'SB-32'],
  [33, 'BASEMENT', 'P. SUMPIT 6 CSSD', 'SB-33'],
  [34, 'BASEMENT', 'P. SUMPIT 7 MUSHOLLA', 'SB-34'],
  // LANTAI 10 — Jumlah: 14 SUMATO
  [35, 'LANTAI 10', 'P. PSU LOGO (1/2)', 'SL10-35'],
  [36, 'LANTAI 10', 'P. PSU LOGO (2/2)', 'SL10-36'],
  [37, 'LANTAI 10', 'PP. WATER HEATER', 'SL10-37'],
  [38, 'LANTAI 10', 'P. CHILLER.2 (1/2)', 'SL10-38'],
  [39, 'LANTAI 10', 'P. CHILLER.2 (2/2)', 'SL10-39'],
  [40, 'LANTAI 10', 'P. CHILLER.1 (1/2)', 'SL10-40'],
  [41, 'LANTAI 10', 'P. CHILLER.1 (2/2)', 'SL10-41'],
  [42, 'LANTAI 10', 'P. CHILLER.3', 'SL10-42'],
  [43, 'LANTAI 10', 'R. PANEL CHILLER LT 10 — DB CHILLER (1/2)', 'SL10-43'],
  [44, 'LANTAI 10', 'R. PANEL CHILLER LT 10 — DB CHILLER (2/2)', 'SL10-44'],
  [45, 'LANTAI 10', 'R. PANEL CHILLER LT 10 — CUBICLE-3', 'SL10-45'],
  [46, 'LANTAI 10', 'R. RO LT. 10 — PP-RO.1', 'SL10-46'],
  [47, 'LANTAI 10', 'R. RO LT. 10 — PP.RO.2', 'SL10-47'],
  [48, 'LANTAI 10', 'R. POMPA LT. 10 — P. POMPA AIR BERSIH', 'SL10-48'],
];

export function createInitialSumatoSeed(): SumatoUnit[] {
  return OFFICIAL_SUMATO_ROWS.map(([no, lantai, posisi, nomor]) => ({
    id: `sumato-${String(no).padStart(2, '0')}`,
    no,
    nomor,
    lantai,
    posisi,
    namaApar: SUMATO_DEFAULT_MODEL,
    jenis: SUMATO_DEFAULT_TYPE,
    kapasitasKg: SUMATO_DEFAULT_CAPACITY_KG,
    expDate: SUMATO_DEFAULT_EXP_DATE,
    pic: 'Dedi Handoko',
    keterangan: '',
    updatedAt: '2026-11-16T08:00:00.000Z',
  }));
}
