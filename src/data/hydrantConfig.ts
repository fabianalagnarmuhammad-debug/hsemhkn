import type {
  AparCheckStatus,
  HydrantBoxType,
  HydrantFloorGroup,
  HydrantMonthlyInspection,
  HydrantUnit,
} from '../types/hse';

export const HYDRANT_DOCUMENT_CODE = 'MHKN/K3/024/2024/00';
export const HYDRANT_DEFAULT_DEPARTMENT = 'FMSGA';

export const HYDRANT_BOX_TYPES: HydrantBoxType[] = ['HYDRANT INDOOR', 'HYDRANT OUTDOOR'];

export const HYDRANT_FLOORS_ORDER: HydrantFloorGroup[] = [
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
];

export type HydrantCheckKey =
  | 'itemNormal'
  | 'lampuIndikator'
  | 'pullPushButton'
  | 'phoneJack'
  | 'hornSirene'
  | 'hoseSelang'
  | 'nozzle'
  | 'valve';

export interface HydrantCheckItemDefinition {
  no: number;
  key: HydrantCheckKey;
  label: string;
  standard: string;
}

export const HYDRANT_CHECK_ITEMS: HydrantCheckItemDefinition[] = [
  { no: 1, key: 'itemNormal', label: 'Kondisi Umum / Item Normal', standard: 'Bersih & tidak terhalang' },
  { no: 2, key: 'lampuIndikator', label: 'Lampu Indikator', standard: 'Menyala normal' },
  { no: 3, key: 'pullPushButton', label: 'Tarik / Tekan Tombol (MCP)', standard: 'Utuh & siap fungsi' },
  { no: 4, key: 'phoneJack', label: 'Telepon Jack', standard: 'Bersih & terpasang baik' },
  { no: 5, key: 'hornSirene', label: 'Horn / Sirene', standard: 'Tidak rusak & siap bunyi' },
  { no: 6, key: 'hoseSelang', label: 'Hose / Selang', standard: 'Terlipat rapi, tidak bocor' },
  { no: 7, key: 'nozzle', label: 'Nozzle', standard: 'Terpasang baik & tidak retak' },
  { no: 8, key: 'valve', label: 'Valve / Katup', standard: 'Tidak macet & bebas bocor' },
];

export function formatHydrantCheckSymbol(val?: AparCheckStatus): string {
  if (val === 'B') return '✓';
  if (val === 'R') return 'X';
  if (val === 'T/A') return 'T/A';
  return '';
}

type HydrantRawTuple = [
  no: number,
  lantai: HydrantFloorGroup,
  lokasi: string,
  tipeBox: HydrantBoxType,
  nomor: string,
  keterangan: string,
];

// Official MHKN Hydrant Indoor & Outdoor inventory (22 units: 20 Indoor + 2 Outdoor)
const OFFICIAL_HYDRANT_ROWS: HydrantRawTuple[] = [
  // BASEMENT — 2 unit
  [1, 'BASEMENT', 'KORIDOR BARAT', 'HYDRANT INDOOR', 'H.B-01', 'LAYAK PAKAI'],
  [2, 'BASEMENT', 'KORIDOR TIMUR', 'HYDRANT INDOOR', 'H.B-02', 'LAYAK PAKAI'],
  // LANTAI 1 — 4 unit (2 Indoor + 2 Outdoor)
  [3, 'LANTAI 1', 'KORIDOR TIMUR', 'HYDRANT INDOOR', 'H.L1-03', 'LAYAK PAKAI'],
  [4, 'LANTAI 1', 'KORIDOR BARAT', 'HYDRANT INDOOR', 'H.L1-04', 'LAYAK PAKAI'],
  [5, 'LANTAI 1', 'HALAMAN SAMPING GEDUNG MHKN', 'HYDRANT OUTDOOR', 'H.L1-05', 'LAYAK PAKAI'],
  [6, 'LANTAI 1', 'HALAMAN SAMPING GEDUNG MHKN (GENSET)', 'HYDRANT OUTDOOR', 'H.L1-06', 'LAYAK PAKAI'],
  // LANTAI 2 — 2 unit
  [7, 'LANTAI 2', 'KORIDOR TIMUR', 'HYDRANT INDOOR', 'H.L2-07', 'LAYAK PAKAI'],
  [8, 'LANTAI 2', 'KORIDOR BARAT', 'HYDRANT INDOOR', 'H.L2-08', 'LAYAK PAKAI'],
  // LANTAI 3 — 2 unit
  [9, 'LANTAI 3', 'KORIDOR TIMUR', 'HYDRANT INDOOR', 'H.L3-09', 'LAYAK PAKAI'],
  [10, 'LANTAI 3', 'KORIDOR BARAT', 'HYDRANT INDOOR', 'H.L3-10', 'LAYAK PAKAI'],
  // LANTAI 5 — 2 unit
  [11, 'LANTAI 5', 'KORIDOR TIMUR', 'HYDRANT INDOOR', 'H.L5-11', 'LAYAK PAKAI'],
  [12, 'LANTAI 5', 'KORIDOR BARAT', 'HYDRANT INDOOR', 'H.L5-12', 'LAYAK PAKAI'],
  // LANTAI 6 — 2 unit
  [13, 'LANTAI 6', 'KORIDOR TIMUR', 'HYDRANT INDOOR', 'H.L6-13', 'LAYAK PAKAI'],
  [14, 'LANTAI 6', 'KORIDOR BARAT', 'HYDRANT INDOOR', 'H.L6-14', 'LAYAK PAKAI'],
  // LANTAI 7 — 2 unit
  [15, 'LANTAI 7', 'KORIDOR TIMUR', 'HYDRANT INDOOR', 'H.L7-15', 'LAYAK PAKAI'],
  [16, 'LANTAI 7', 'KORIDOR BARAT', 'HYDRANT INDOOR', 'H.L7-16', 'LAYAK PAKAI'],
  // LANTAI 8 — 2 unit
  [17, 'LANTAI 8', 'KORIDOR TIMUR', 'HYDRANT INDOOR', 'H.L8-17', 'LAYAK PAKAI'],
  [18, 'LANTAI 8', 'KORIDOR BARAT', 'HYDRANT INDOOR', 'H.L8-18', 'LAYAK PAKAI'],
  // LANTAI 9 — 2 unit
  [19, 'LANTAI 9', 'KORIDOR TIMUR', 'HYDRANT INDOOR', 'H.L9-19', 'LAYAK PAKAI'],
  [20, 'LANTAI 9', 'KORIDOR BARAT', 'HYDRANT INDOOR', 'H.L9-20', 'LAYAK PAKAI'],
  // ROOFTOP — 2 unit
  [21, 'ROOFTOP', 'KORIDOR TIMUR', 'HYDRANT INDOOR', 'H.R-21', 'LAYAK PAKAI'],
  [22, 'ROOFTOP', 'KORIDOR BARAT', 'HYDRANT INDOOR', 'H.R-22', 'LAYAK PAKAI'],
];

const BASELINE_DATES: Array<[keyof HydrantUnit['inspections'], string]> = [
  ['Jan', '15/01/26'],
  ['Feb', '16/02/26'],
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

function buildBaselineHydrantInspections(
  tipeBox: HydrantBoxType
): HydrantUnit['inspections'] {
  const isOutdoor = tipeBox === 'HYDRANT OUTDOOR';
  const result: HydrantUnit['inspections'] = {};
  for (const [month, dateStr] of BASELINE_DATES) {
    const rec: HydrantMonthlyInspection = {
      tanggalInspeksi: dateStr,
      itemNormal: 'B',
      lampuIndikator: isOutdoor ? 'T/A' : 'B',
      pullPushButton: isOutdoor ? 'T/A' : 'B',
      phoneJack: isOutdoor ? 'T/A' : 'B',
      hornSirene: isOutdoor ? 'T/A' : 'B',
      hoseSelang: 'B',
      nozzle: 'B',
      valve: 'B',
      paraf: 'Dedi Handoko',
      inspectorName: 'Dedi Handoko',
      catatan: '',
    };
    result[month] = rec;
  }
  return result;
}

export function createInitialHydrantSeed(): HydrantUnit[] {
  return OFFICIAL_HYDRANT_ROWS.map(([no, lantai, lokasi, tipeBox, nomor, keterangan]) => ({
    id: `hyd-${String(no).padStart(2, '0')}`,
    no,
    nomor,
    lantai,
    lokasi,
    departemen: HYDRANT_DEFAULT_DEPARTMENT,
    tipeBox,
    pic: 'Dedi Handoko',
    documentCode: HYDRANT_DOCUMENT_CODE,
    keterangan,
    year: 2026,
    inspections: buildBaselineHydrantInspections(tipeBox),
    updatedAt: '2026-11-16T08:00:00.000Z',
  }));
}
