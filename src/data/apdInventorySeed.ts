import type {
  ApdCondition,
  ApdInventoryItem,
  ApdUnitType,
  ApdUsageRecord,
} from '../types/hse';

export const APD_POSITIONS_ORDER: readonly string[] = [
  'POSKO SECURITY',
  'Ruang Admin FMSGA',
  'RUANG POMPA HIDRAN BASEMEN',
];

export const APD_CONDITIONS: readonly ApdCondition[] = [
  'LAYAK PAKAI',
  'PERLU PERBAIKAN',
  'TIDAK LAYAK',
];

export const APD_UNITS: readonly ApdUnitType[] = [
  'PCS',
  'PCK',
  'PASANG',
  'SET',
  'BOX',
];

/**
 * Official DATA INVENTARIS APD — MAYAPADA HOSPITAL KUNINGAN
 * Transcribed verbatim from uploaded MHKN official inventory sheet.
 * 13 lines across 3 positions (No. 1–12; No. 12 has 2 items in RUANG POMPA HYDRANT BASEMEN).
 * Total: 23 units (18 PCS + 5 PCK [ISI 60 PASANG]).
 */
export function createInitialApdInventorySeed(): ApdInventoryItem[] {
  const updatedAt = '2026-12-03T08:00:00.000Z';
  const rows: Omit<ApdInventoryItem, 'pic' | 'updatedAt'>[] = [
    {
      id: 'apd-mhkn-01',
      no: 1,
      displayNo: '1',
      posisi: 'POSKO SECURITY',
      jenis: 'HELM KESELAMATAN MERAH',
      jumlah: 1,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-02',
      no: 2,
      displayNo: '2',
      posisi: 'Ruang Admin FMSGA',
      jenis: 'HELM KESELAMATAN BIRU',
      jumlah: 1,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-03',
      no: 3,
      displayNo: '3',
      posisi: 'Ruang Admin FMSGA',
      jenis: 'HELM KESELAMATAN KUNING',
      jumlah: 1,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-04',
      no: 4,
      displayNo: '4',
      posisi: 'Ruang Admin FMSGA',
      jenis: 'HELM KESELAMATAN ORANYE',
      jumlah: 1,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-05',
      no: 5,
      displayNo: '5',
      posisi: 'Ruang Admin FMSGA',
      jenis: 'MASKER RESPIRATOR NP306',
      jumlah: 1,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-06',
      no: 6,
      displayNo: '6',
      posisi: 'Ruang Admin FMSGA',
      jenis: 'KACAMATA LAS',
      jumlah: 2,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-07',
      no: 7,
      displayNo: '7',
      posisi: 'Ruang Admin FMSGA',
      jenis: 'KACAMATA KESELAMATAN',
      jumlah: 5,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-08',
      no: 8,
      displayNo: '8',
      posisi: 'Ruang Admin FMSGA',
      jenis: 'SARUNG TANGAN ANTI LISTRIK',
      jumlah: 1,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-09',
      no: 9,
      displayNo: '9',
      posisi: 'Ruang Admin FMSGA',
      jenis: 'SARUNG TANGAN BINTIK BIASA',
      jumlah: 5,
      satuan: 'PCK',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'ISI 60 PASANG',
    },
    {
      id: 'apd-mhkn-10',
      no: 10,
      displayNo: '10',
      posisi: 'Ruang Admin FMSGA',
      jenis: 'MEGAPHONE TOA',
      jumlah: 1,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-11',
      no: 11,
      displayNo: '11',
      posisi: 'Ruang Admin FMSGA',
      jenis: 'Tali Pengaman Seluruh Tubuh',
      jumlah: 2,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-12',
      no: 12,
      displayNo: '12',
      posisi: 'RUANG POMPA HIDRAN BASEMEN',
      jenis: 'HELM KESELAMATAN PUTIH',
      jumlah: 1,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-13',
      no: 13,
      displayNo: '12',
      posisi: 'RUANG POMPA HIDRAN BASEMEN',
      jenis: 'EAR MUFF',
      jumlah: 1,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
  ];

  return rows.map((row) => ({
    ...row,
    pic: 'Dedi Handoko',
    updatedAt,
  }));
}

export interface ApdInventorySummary {
  itemTypes: number;
  totalPcs: number;
  totalPck: number;
  totalAllQty: number;
  layakItems: number;
  issueItems: number;
  positionCount: number;
  activeBorrowedQty: number;
  activeBorrowedRecords: number;
  totalUsageRecords: number;
  inUseByItemId: Record<string, number>;
}

export function summarizeApdInventory(
  items: ApdInventoryItem[],
  usages: ApdUsageRecord[] = []
): ApdInventorySummary {
  let totalPcs = 0;
  let totalPck = 0;
  let totalAllQty = 0;
  let layakItems = 0;
  let issueItems = 0;
  const positions = new Set<string>();

  for (const item of items) {
    const qty = Math.max(0, Number(item.jumlah) || 0);
    totalAllQty += qty;
    if (item.satuan === 'PCK') totalPck += qty;
    else totalPcs += qty;
    if (item.kondisi === 'LAYAK PAKAI') layakItems += 1;
    else issueItems += 1;
    positions.add(item.posisi);
  }

  const inUseByItemId: Record<string, number> = {};
  let activeBorrowedQty = 0;
  let activeBorrowedRecords = 0;

  for (const usage of usages) {
    if (usage.status === 'Sedang Dipakai') {
      const q = Math.max(0, Number(usage.jumlah) || 0);
      activeBorrowedQty += q;
      activeBorrowedRecords += 1;
      inUseByItemId[usage.apdItemId] = (inUseByItemId[usage.apdItemId] ?? 0) + q;
    }
  }

  return {
    itemTypes: items.length,
    totalPcs,
    totalPck,
    totalAllQty,
    layakItems,
    issueItems,
    positionCount: positions.size,
    activeBorrowedQty,
    activeBorrowedRecords,
    totalUsageRecords: usages.length,
    inUseByItemId,
  };
}
