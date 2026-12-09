import type { AparMediaType, AparSpareCondition, AparSpareEntry } from '../types/hse';

export const APAR_SPARE_CONDITIONS: AparSpareCondition[] = ['ISI', 'RUSAK'];

type AparSpareTuple = [
  no: number,
  posisi: string,
  jenis: AparMediaType,
  kapasitasKg: number,
  expDate: string,
  jumlah: number,
  keterangan: AparSpareCondition,
];

// Official inventory from DATA INVENTARIS APAR GRACIA — MAYAPADA HOSPITAL KUNINGAN (APAR Cadangan)
// Total: 57 units in GWT BASEMEN (50 ISI + 7 RUSAK; 54 POWDER + 3 CO2)
const OFFICIAL_APAR_SPARE_ROWS: AparSpareTuple[] = [
  [1, 'GWT BASEMEN', 'CO2', 6, '27-Feb-28', 1, 'ISI'],
  [2, 'GWT BASEMEN', 'POWDER', 3, '27-Feb-28', 33, 'ISI'],
  [3, 'GWT BASEMEN', 'POWDER', 3.5, '27-Feb-28', 16, 'ISI'],
  [4, 'GWT BASEMEN', 'POWDER', 3, '27-Feb-28', 5, 'RUSAK'],
  [5, 'GWT BASEMEN', 'CO2', 6, '27-Feb-28', 2, 'RUSAK'],
];

export function createInitialAparSpareSeed(): AparSpareEntry[] {
  return OFFICIAL_APAR_SPARE_ROWS.map(
    ([no, posisi, jenis, kapasitasKg, expDate, jumlah, keterangan]) => ({
      id: `apar-spare-${String(no).padStart(2, '0')}`,
      no,
      posisi,
      jenis,
      kapasitasKg,
      expDate,
      jumlah,
      keterangan,
      updatedAt: '2026-11-16T08:00:00.000Z',
    })
  );
}
