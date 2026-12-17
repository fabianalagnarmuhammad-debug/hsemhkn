import type {
  EvacuationEquipmentCategory,
  EvacuationEquipmentCondition,
  EvacuationEquipmentFloor,
  EvacuationEquipmentItem,
} from '../types/hse';

export const EVACUATION_CATEGORIES_ORDER: EvacuationEquipmentCategory[] = [
  'TANDU',
  'BABEVAC',
  'SKI_SHEET',
];

export const EVACUATION_FLOORS_ORDER: EvacuationEquipmentFloor[] = [
  'BASEMENT',
  'LANTAI 1',
  'LANTAI 2',
  'LANTAI 3',
  'LANTAI 5',
  'LANTAI 6',
  'LANTAI 7',
  'LANTAI 8',
  'LANTAI 9',
  'BINAKARSA',
];

export const EVACUATION_CONDITIONS: EvacuationEquipmentCondition[] = [
  'LAYAK PAKAI',
  'PERLU PERBAIKAN',
  'TIDAK LAYAK',
];

export const EVACUATION_CATEGORY_META: Record<
  EvacuationEquipmentCategory,
  {
    id: EvacuationEquipmentCategory;
    shortLabel: string;
    documentTitle: string;
    subtitle: string;
    defaultJenisOptions: string[];
  }
> = {
  TANDU: {
    id: 'TANDU',
    shortLabel: 'Alat Evakuasi (Tandu)',
    documentTitle: 'DATA INVENTARIS ALAT EVAKUASI (TANDU)',
    subtitle: '',
    defaultJenisOptions: [
      'DOUBLE FOLDED STRETCHER',
      'FOLDING SCOOP STRECHER',
      'SPINAL BOARD',
    ],
  },
  BABEVAC: {
    id: 'BABEVAC',
    shortLabel: 'Evakuasi Bayi (Babevac)',
    documentTitle: 'DATA INVENTARIS ALAT EVAKUASI BAYI (BABEVAC)',
    subtitle: '',
    defaultJenisOptions: ['BUSCOT BABEVACCOT'],
  },
  SKI_SHEET: {
    id: 'SKI_SHEET',
    shortLabel: 'Lembar Evakuasi Ski',
    documentTitle: 'DATA INVENTARIS ALAT EVAKUASI (LEMBAR EVAKUASI SKI)',
    subtitle: '',
    defaultJenisOptions: ['LEMBAR EVAKUASI'],
  },
};

/**
 * Data resmi inventaris peralatan evakuasi darurat Mayapada Hospital Kuningan (MHKN)
 * Sumber:
 * 1. DATA INVENTARIS ALAT EVAKUASI (TANDU) — 17 baris, total 31 unit (26 Double Folded Stretcher, 4 Folding Scoop Strecher, 1 Spinal Board)
 * 2. DATA INVENTARIS ALAT EVAKUASI BAYI (BABEVAC) — 3 baris, total 4 unit (4 Buscot Babevaccot)
 * 3. DATA INVENTARIS ALAT EVAKUASI (SKI SHEET) — 5 baris, total 14 unit (14 Evacuation Sheet)
 */
export function createInitialEvacuationEquipmentSeed(): EvacuationEquipmentItem[] {
  const updatedAt = '2026-12-03T08:00:00.000Z';

  const tanduSeed: Omit<EvacuationEquipmentItem, 'category' | 'pic' | 'updatedAt'>[] = [
    { id: 'evac-tandu-01', no: 1, lantai: 'LANTAI 1', posisi: 'IGD', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 2, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-02', no: 2, lantai: 'LANTAI 1', posisi: 'IGD', jenis: 'SPINAL BOARD', jumlah: 1, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-03', no: 3, lantai: 'LANTAI 1', posisi: 'IGD', jenis: 'FOLDING SCOOP STRECHER', jumlah: 3, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-04', no: 4, lantai: 'LANTAI 1', posisi: 'OT', jenis: 'FOLDING SCOOP STRECHER', jumlah: 1, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-05', no: 5, lantai: 'LANTAI 1', posisi: 'OT', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 2, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-06', no: 6, lantai: 'LANTAI 9', posisi: 'OPD LANTAI 9', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 1, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-07', no: 7, lantai: 'LANTAI 8', posisi: 'IPD LANTAI 8', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 3, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-08', no: 8, lantai: 'LANTAI 7', posisi: 'IPD LANTAI 7', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 4, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-09', no: 9, lantai: 'LANTAI 6', posisi: 'KEMO LANTAI 6', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 3, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-10', no: 10, lantai: 'LANTAI 6', posisi: 'ICU', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 2, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-11', no: 11, lantai: 'LANTAI 5', posisi: 'IPD LANTAI 5', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 3, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-12', no: 12, lantai: 'LANTAI 3', posisi: 'OPD LANTAI 3', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 1, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-13', no: 13, lantai: 'LANTAI 3', posisi: 'FISIOTERAPI', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 1, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-14', no: 14, lantai: 'LANTAI 2', posisi: 'OPD LANTAI 2', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 1, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-15', no: 15, lantai: 'BASEMENT', posisi: 'POSKO SECURITY', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 1, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-16', no: 16, lantai: 'BINAKARSA', posisi: 'LANTAI 6', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 1, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-tandu-17', no: 17, lantai: 'BINAKARSA', posisi: 'LANTAI 15', jenis: 'DOUBLE FOLDED STRETCHER', jumlah: 1, keterangan: 'LAYAK PAKAI' },
  ];

  const babevacSeed: Omit<EvacuationEquipmentItem, 'category' | 'pic' | 'updatedAt'>[] = [
    { id: 'evac-babevac-01', no: 1, lantai: 'LANTAI 6', posisi: 'NICU/PICU', jenis: 'BUSCOT BABEVACCOT', jumlah: 1, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-babevac-02', no: 2, lantai: 'LANTAI 7', posisi: 'LDR', jenis: 'BUSCOT BABEVACCOT', jumlah: 2, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-babevac-03', no: 3, lantai: 'LANTAI 1', posisi: 'OT', jenis: 'BUSCOT BABEVACCOT', jumlah: 1, keterangan: 'LAYAK PAKAI' },
  ];

  const skiSheetSeed: Omit<EvacuationEquipmentItem, 'category' | 'pic' | 'updatedAt'>[] = [
    { id: 'evac-ski-01', no: 1, lantai: 'LANTAI 6', posisi: 'ICU', jenis: 'LEMBAR EVAKUASI', jumlah: 6, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-ski-02', no: 2, lantai: 'LANTAI 7', posisi: 'ISOLASI IPD 7', jenis: 'LEMBAR EVAKUASI', jumlah: 2, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-ski-03', no: 3, lantai: 'LANTAI 5', posisi: 'ISOLASI IPD 5', jenis: 'LEMBAR EVAKUASI', jumlah: 2, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-ski-04', no: 4, lantai: 'LANTAI 6', posisi: 'CATHLAB', jenis: 'LEMBAR EVAKUASI', jumlah: 2, keterangan: 'LAYAK PAKAI' },
    { id: 'evac-ski-05', no: 5, lantai: 'LANTAI 8', posisi: 'IPD', jenis: 'LEMBAR EVAKUASI', jumlah: 2, keterangan: 'LAYAK PAKAI' },
  ];

  return [
    ...tanduSeed.map((row) => ({ ...row, category: 'TANDU' as const, pic: 'Dedi Handoko', updatedAt })),
    ...babevacSeed.map((row) => ({ ...row, category: 'BABEVAC' as const, pic: 'Dedi Handoko', updatedAt })),
    ...skiSheetSeed.map((row) => ({ ...row, category: 'SKI_SHEET' as const, pic: 'Dedi Handoko', updatedAt })),
  ];
}

export interface EvacuationTypeSummaryRow {
  jenis: string;
  totalJumlah: number;
  layakJumlah: number;
  issueRows: number;
  locationCount: number;
}

export interface EvacuationCategorySummary {
  totalUnits: number;
  layakUnits: number;
  issueRows: number;
  rowCount: number;
  floorCount: number;
  byType: EvacuationTypeSummaryRow[];
}

export function summarizeEvacuationEquipment(
  items: EvacuationEquipmentItem[]
): EvacuationCategorySummary {
  let totalUnits = 0;
  let layakUnits = 0;
  let issueRows = 0;
  const floors = new Set<string>();
  const typeMap = new Map<
    string,
    { totalJumlah: number; layakJumlah: number; issueRows: number; locations: Set<string> }
  >();

  for (const item of items) {
    const qty = Math.max(0, Number(item.jumlah) || 0);
    totalUnits += qty;
    if (item.keterangan === 'LAYAK PAKAI') {
      layakUnits += qty;
    } else {
      issueRows += 1;
    }
    floors.add(item.lantai);

    const key = item.jenis.trim().toUpperCase();
    const entry = typeMap.get(key) ?? {
      totalJumlah: 0,
      layakJumlah: 0,
      issueRows: 0,
      locations: new Set<string>(),
    };
    entry.totalJumlah += qty;
    if (item.keterangan === 'LAYAK PAKAI') {
      entry.layakJumlah += qty;
    } else {
      entry.issueRows += 1;
    }
    entry.locations.add(`${item.lantai}::${item.posisi}`);
    typeMap.set(key, entry);
  }

  const byType: EvacuationTypeSummaryRow[] = Array.from(typeMap.entries())
    .map(([jenis, data]) => ({
      jenis,
      totalJumlah: data.totalJumlah,
      layakJumlah: data.layakJumlah,
      issueRows: data.issueRows,
      locationCount: data.locations.size,
    }))
    .sort((a, b) => b.totalJumlah - a.totalJumlah || a.jenis.localeCompare(b.jenis, 'id'));

  return {
    totalUnits,
    layakUnits,
    issueRows,
    rowCount: items.length,
    floorCount: floors.size,
    byType,
  };
}
