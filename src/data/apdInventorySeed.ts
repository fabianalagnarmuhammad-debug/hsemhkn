import type {
  ApdCondition,
  ApdInventoryItem,
  ApdUnitType,
  ApdUsageRecord,
} from '../types/hse';

export const APD_POSITIONS_ORDER: readonly string[] = [
  'POSKO SECURITY',
  'Ruang Admin FMSGA',
  'RUANG POMPA HYDRANT BASEMEN',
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
 * DATA INVENTARIS APD — MAYAPADA HOSPITAL KUNINGAN
 * Data awal 12 baris (No. 1–12) dari berkas Excel inventaris APD pengguna,
 * tersebar di 3 posisi. Jumlah disimpan juga sebagai teks (jumlahText) agar
 * tampil apa adanya, mis. '5 PCK ISI 60 PASANG' dengan keterangan kosong.
 * Seed ini hanya dipakai bila store APD kosong (lihat localHseApi).
 */
export function createInitialApdInventorySeed(): ApdInventoryItem[] {
  const updatedAt = '2026-12-03T08:00:00.000Z';
  const rows: Omit<ApdInventoryItem, 'pic' | 'updatedAt'>[] = [
    {
      id: 'apd-mhkn-01',
      no: 1,
      displayNo: '1',
      posisi: 'POSKO SECURITY',
      jenis: 'HELM SAFETY MERAH',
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
      jenis: 'HELM SAFETY BIRU',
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
      jenis: 'HELM SAFETY KUNING',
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
      jenis: 'HELM SAFETY ORANGE',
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
      jenis: 'KACAMATA SAFETY',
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
      jumlahText: '5 PCK ISI 60 PASANG',
      kondisi: 'LAYAK PAKAI',
      keterangan: '',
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
      jenis: 'Full Body Harness',
      jumlah: 2,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-12',
      no: 12,
      displayNo: '12',
      posisi: 'RUANG POMPA HYDRANT BASEMEN',
      jenis: 'HELM SAFETY PUTIH',
      jumlah: 1,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
    {
      id: 'apd-mhkn-13',
      no: 13,
      displayNo: '',
      posisi: 'RUANG POMPA HYDRANT BASEMEN',
      jenis: 'EAR MUFF',
      jumlah: 1,
      satuan: 'PCS',
      kondisi: 'LAYAK PAKAI',
      keterangan: 'LAYAK PAKAI',
    },
  ];

  return rows.map((row) => ({
    ...row,
    jumlahText: row.jumlahText ?? `${row.jumlah} ${row.satuan}`,
    pic: 'Dedi Handoko',
    updatedAt,
  }));
}

const ISI_PASANG_PATTERN = /^ISI\s+\d+\s+PASANG$/i;

/**
 * Teks jumlah untuk tampilan & ekspor. Memakai jumlahText bila ada agar
 * tampil apa adanya (mis. '5 PCK ISI 60 PASANG'). Data lama yang menyimpan
 * 'ISI .. PASANG' di keterangan digabung ke jumlah agar tetap utuh.
 */
export function formatApdJumlah(item: ApdInventoryItem): string {
  const text = item.jumlahText?.trim();
  if (text) return text;
  const keterangan = item.keterangan?.trim() ?? '';
  if (ISI_PASANG_PATTERN.test(keterangan)) {
    return `${item.jumlah} ${item.satuan} ${keterangan.toUpperCase()}`;
  }
  return `${item.jumlah} ${item.satuan}`;
}

/**
 * Keterangan untuk tampilan & ekspor. Catatan 'ISI .. PASANG' pada data lama
 * sudah digabung ke jumlah oleh formatApdJumlah, jadi tidak diulang di sini.
 */
export function formatApdKeterangan(item: ApdInventoryItem): string {
  const keterangan = item.keterangan?.trim() ?? '';
  if (!item.jumlahText && ISI_PASANG_PATTERN.test(keterangan)) return '';
  return keterangan;
}

/**
 * Mengurai teks jumlah bebas (mis. '5 PCK ISI 60 PASANG') menjadi angka +
 * satuan untuk rekap, sambil mempertahankan teks aslinya sebagai jumlahText.
 * Mengembalikan null bila teks tidak diawali angka.
 */
export function parseApdJumlahText(
  raw: string
): { jumlah: number; satuan: ApdUnitType; jumlahText: string } | null {
  const jumlahText = raw.trim().replace(/\s+/g, ' ');
  const match = jumlahText.match(/^(\d+(?:[.,]\d+)?)\s*([A-Za-z]+)?/);
  if (!match) return null;
  const jumlah = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(jumlah) || jumlah <= 0) return null;
  const unitToken = (match[2] ?? '').toUpperCase();
  const satuan = (APD_UNITS as readonly string[]).includes(unitToken)
    ? (unitToken as ApdUnitType)
    : 'PCS';
  return { jumlah, satuan, jumlahText };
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
