import type {
  KotakK3BoxType,
  KotakK3EquipmentItem,
  KotakK3FloorGroup,
  KotakK3ItemCondition,
  KotakK3Unit,
} from '../types/hse';

export const KOTAK_K3_FLOORS_ORDER: KotakK3FloorGroup[] = [
  'BASEMENT',
  'LANTAI 1',
  'LANTAI 2',
  'LANTAI 3',
  'LANTAI 5',
  'LANTAI 6',
  'LANTAI 7',
  'LANTAI 8',
  'LANTAI 9',
  'LANTAI 10',
  'BINAKARSA LT 6',
  'BINAKARSA LT 15',
];

export const KOTAK_K3_BOX_TYPES: KotakK3BoxType[] = ['BOX K3', 'BOX K3 CENTRAL'];

export const KOTAK_K3_ITEM_CONDITIONS: KotakK3ItemCondition[] = ['BAIK', 'RUSAK', 'KOSONG'];

type RawItem = [jenisAlat: string, keterangan: KotakK3ItemCondition, jumlah: number];

type RawKotakK3 = [
  no: number,
  nomor: string,
  lantai: KotakK3FloorGroup,
  posisi: string,
  jenisBox: KotakK3BoxType,
  items: readonly RawItem[],
];

/**
 * Standar 5 item dasar (total 10 pcs) untuk BOX K3 koridor standar sesuai
 * dokumen resmi "DATA INVENTARIS KOTAK K3 — MAYAPADA HOSPITAL KUNINGAN".
 */
export const STANDARD_KOTAK_K3_ITEMS: readonly RawItem[] = [
  ['MASKER RESPIRATOR', 'BAIK', 1],
  ['HELM KESELAMATAN', 'BAIK', 6],
  ['KAMPAK', 'BAIK', 1],
  ['SENTER BESAR', 'BAIK', 1],
  ['SELIMUT API', 'BAIK', 1],
] as const;

const CORRIDOR_4_ITEMS: readonly RawItem[] = [
  ['MASKER RESPIRATOR', 'BAIK', 1],
  ['HELM KESELAMATAN', 'BAIK', 6],
  ['KAMPAK', 'BAIK', 1],
  ['SENTER BESAR', 'BAIK', 1],
] as const;

export function createStandardKotakK3Items(boxId: string): KotakK3EquipmentItem[] {
  return STANDARD_KOTAK_K3_ITEMS.map(([jenisAlat, keterangan, jumlah], idx) => ({
    id: `${boxId}-item-${idx + 1}`,
    jenisAlat,
    keterangan,
    jumlah,
  }));
}

/**
 * Exact 17-unit inventory from official PDF:
 * "DATA INVENTARIS KOTAK K3 — MAYAPADA HOSPITAL KUNINGAN"
 * (Dibuat Oleh: Dedi Handoko / Unit Head HSE · Diketahui Oleh: Suwari / Kadept FMSGA)
 */
const OFFICIAL_KOTAK_K3_ROWS: RawKotakK3[] = [
  [1, 'KK3-B-02', 'BASEMENT', 'KORIDOR BARAT', 'BOX K3', STANDARD_KOTAK_K3_ITEMS],
  [
    2,
    'KK3-B-01',
    'BASEMENT',
    'POSKO SECURITY',
    'BOX K3 CENTRAL',
    [
      ['BAJU TAHAN API MERAH', 'BAIK', 2],
      ['AXIAL FAN', 'BAIK', 1],
      ['SEPATU BOOTH PEMADAM', 'BAIK', 1],
      ['SELIMUT API', 'BAIK', 1],
      ['SENTER BESAR', 'BAIK', 3],
      ['FLEXIBLE HOSE EXHAUST', 'BAIK', 1],
      ['KAMPAK', 'BAIK', 1],
      ['MASKER RESPIRATOR', 'BAIK', 1],
      ['BREATHING APPARATUS SET', 'BAIK', 2],
      ['HELM PEMADAM', 'BAIK', 3],
      ['BAJU KESELAMATAN K3', 'BAIK', 1],
      ['BAJU TAHAN API ORANGE', 'BAIK', 2],
      ['SARUNG TANGAN PEMADAM', 'BAIK', 2],
    ],
  ],
  [3, 'KK3-L1-03', 'LANTAI 1', 'KORIDOR TIMUR KASIR', 'BOX K3', CORRIDOR_4_ITEMS],
  [4, 'KK3-L2-04', 'LANTAI 2', 'KORIDOR BARAT', 'BOX K3', STANDARD_KOTAK_K3_ITEMS],
  [5, 'KK3-L3-05', 'LANTAI 3', 'KORIDOR BARAT', 'BOX K3', STANDARD_KOTAK_K3_ITEMS],
  [6, 'KK3-L5-06', 'LANTAI 5', 'KORIDOR BARAT', 'BOX K3', STANDARD_KOTAK_K3_ITEMS],
  [7, 'KK3-L6-07', 'LANTAI 6', 'KORIDOR BARAT', 'BOX K3', STANDARD_KOTAK_K3_ITEMS],
  [8, 'KK3-L7-08', 'LANTAI 7', 'KORIDOR BARAT', 'BOX K3', STANDARD_KOTAK_K3_ITEMS],
  [9, 'KK3-L7-09', 'LANTAI 8', 'KORIDOR BARAT', 'BOX K3', STANDARD_KOTAK_K3_ITEMS],
  [10, 'KK3-L9-10', 'LANTAI 9', 'KORIDOR BARAT', 'BOX K3', STANDARD_KOTAK_K3_ITEMS],
  [11, 'KK3-BK-11', 'BINAKARSA LT 6', 'MANAJEMEN OFFICE BINAKARSA LT 6', 'BOX K3', CORRIDOR_4_ITEMS],
  [
    12,
    'KK3-B-12',
    'BASEMENT',
    'LVMDV',
    'BOX K3',
    [
      ['HELM KESELAMATAN', 'BAIK', 2],
      ['EAR MUFF', 'BAIK', 1],
      ['MASKER RESPIRATOR', 'BAIK', 1],
    ],
  ],
  [
    13,
    'KK3-L1-13',
    'LANTAI 1',
    'GENSET',
    'BOX K3',
    [
      ['HELM KESELAMATAN', 'BAIK', 2],
      ['EAR MUFF', 'BAIK', 2],
      ['MASKER RESPIRATOR', 'BAIK', 1],
    ],
  ],
  [
    14,
    'KK3-BK-14',
    'BINAKARSA LT 15',
    'LANTAI 15',
    'BOX K3',
    [
      ['MASKER RESPIRATOR', 'BAIK', 1],
      ['HELM KESELAMATAN', 'BAIK', 5],
      ['KAMPAK', 'BAIK', 1],
      ['SENTER BESAR', 'BAIK', 1],
      ['SELIMUT API', 'KOSONG', 0],
    ],
  ],
  [
    15,
    'KK3-B-15',
    'BASEMENT',
    'NETRALISIR',
    'BOX K3',
    [
      ['MASKER RESPIRATOR', 'BAIK', 2],
      ['APRON KULIT', 'BAIK', 1],
      ['SARUNG TANGAN LATEX', 'BAIK', 2],
    ],
  ],
  [
    16,
    'KK3-B-16',
    'BASEMENT',
    'RUANG POMPA HYDRANT',
    'BOX K3',
    [
      ['EAR MUFF', 'BAIK', 1],
      ['HELM KESELAMATAN', 'BAIK', 1],
    ],
  ],
  [
    17,
    'KK3-L10-17',
    'LANTAI 10',
    'AREA KOMPOSTER',
    'BOX K3',
    [
      ['APRON PLASTIK', 'BAIK', 3],
      ['SARUNG HANDGLOVE', 'BAIK', 3],
      ['SARUNG TANGAN LATEX', 'BAIK', 3],
      ['MASKER', 'BAIK', 3],
    ],
  ],
];

const STANDARD_INSPECTION_KEYS = [
  'helmMerah',
  'helmPutih',
  'helmKuning',
  'helmOrange',
  'helmBiru',
  'fireBlanket',
  'headLamp',
  'kampak',
  'maskerRespirator',
] as const;

function buildKotakK3Checks(): Record<string, 'B' | 'R' | 'T/A' | ''> {
  const out: Record<string, 'B' | 'R' | 'T/A' | ''> = {};
  for (const key of STANDARD_INSPECTION_KEYS) {
    out[key] = 'B';
  }
  return out;
}

export function createInitialKotakK3Seed(): KotakK3Unit[] {
  return OFFICIAL_KOTAK_K3_ROWS.map(([no, nomor, lantai, posisi, jenisBox, rawItems]) => {
    const boxId = `kk3-${String(no).padStart(2, '0')}`;
    const items: KotakK3EquipmentItem[] = rawItems.map(([jenisAlat, keterangan, jumlah], idx) => ({
      id: `${boxId}-item-${idx + 1}`,
      jenisAlat,
      keterangan,
      jumlah,
    }));
    const preInspected = no <= 12;
    return {
      id: boxId,
      no,
      nomor,
      lantai,
      posisi,
      jenisBox,
      items,
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: preInspected
        ? {
            Okt: {
              tanggalInspeksi: '2026-10-12',
              itemChecks: buildKotakK3Checks(),
              paraf: 'DH',
              inspectorName: 'Dedi Handoko',
              catatan: 'Pemeriksaan rutin bulanan sesuai data inventaris Kotak K3.',
              updatedAt: '2026-10-12T08:30:00.000Z',
            },
            Nov: {
              tanggalInspeksi: '2026-11-16',
              itemChecks: buildKotakK3Checks(),
              paraf: 'DH',
              inspectorName: 'Dedi Handoko',
              catatan: 'Pemeriksaan rutin bulanan selesai; seluruh perlengkapan tercatat dalam kondisi baik.',
              updatedAt: '2026-11-16T08:00:00.000Z',
            },
          }
        : {},
      updatedAt: '2026-11-16T08:00:00.000Z',
    };
  });
}

export interface KotakK3EquipmentSummaryRow {
  jenisAlat: string;
  totalJumlah: number;
  boxCount: number;
  baikJumlah: number;
  issueCount: number;
}

const PDF_REKAP_ORDER: readonly string[] = [
  'MASKER RESPIRATOR',
  'HELM KESELAMATAN',
  'KAMPAK',
  'SENTER BESAR',
  'SELIMUT API',
  'AXIAL FAN',
  'FLEXIBLE HOSE EXHAUST',
  'BREATHING APPARATUS SET',
  'EAR MUFF',
  'SARUNG TANGAN LATEX',
  'APRON PLASTIK',
  'MASKER',
  'SARUNG HANDGLOVE',
  'HELM PEMADAM',
  'BAJU TAHAN API MERAH',
  'BAJU TAHAN API ORANGE',
  'SARUNG TANGAN PEMADAM',
  'SEPATU BOOTH PEMADAM',
  'BAJU KESELAMATAN K3',
  'APRON KULIT',
];

const REKAP_ORDER_INDEX = new Map<string, number>(
  PDF_REKAP_ORDER.map((name, idx) => [name, idx])
);

export function summarizeKotakK3Equipment(units: KotakK3Unit[]): KotakK3EquipmentSummaryRow[] {
  const map = new Map<string, KotakK3EquipmentSummaryRow>();
  for (const unit of units) {
    for (const item of unit.items) {
      const key = item.jenisAlat.trim().toUpperCase();
      if (!key) continue;
      const existing = map.get(key) ?? {
        jenisAlat: key,
        totalJumlah: 0,
        boxCount: 0,
        baikJumlah: 0,
        issueCount: 0,
      };
      existing.totalJumlah += item.jumlah;
      existing.boxCount += 1;
      if (item.keterangan === 'BAIK' && item.jumlah > 0) {
        existing.baikJumlah += item.jumlah;
      } else {
        existing.issueCount += 1;
      }
      map.set(key, existing);
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    const idxA = REKAP_ORDER_INDEX.get(a.jenisAlat);
    const idxB = REKAP_ORDER_INDEX.get(b.jenisAlat);
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;
    return b.totalJumlah - a.totalJumlah || a.jenisAlat.localeCompare(b.jenisAlat);
  });
}
