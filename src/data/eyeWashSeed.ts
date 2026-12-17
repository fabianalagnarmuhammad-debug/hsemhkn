import type { EyeWashUnit, EyeWashWeekMark } from '../types/hse';
import { EYE_WASH_CHECKLIST_ITEMS } from '../utils/eyeWashBarcode';

function buildWeekChecks(issueKey?: string): Record<string, EyeWashWeekMark> {
  const out: Record<string, EyeWashWeekMark> = {};
  for (const item of EYE_WASH_CHECKLIST_ITEMS) {
    out[item.key] = issueKey && item.key === issueKey ? 'X' : 'V';
  }
  return out;
}

/**
 * Official Inventory of Emergency Shower & Eye Washer — Mayapada Hospital Kuningan
 * Source: "INVENTARIS ALAT EMERGENCY SHOWER DAN EYE WASHER" (Updated Per Juni 2026)
 * Prepared by: Dhea Rosana M.Y (Sanitarian) | Approved by: Dedi Handoko (Unit Head HSE)
 * Total: 6 units (3 Set Eye & Shower Emergency + 3 Eye Washer).
 */
export function createInitialEyeWashSeed(): EyeWashUnit[] {
  return [
    {
      id: 'ew-01',
      no: 1,
      nomor: 'EW-SH-01',
      equipmentType: 'Set Eye & Shower Emergency',
      lantai: 'BASEMENT',
      unitArea: 'TPS B3',
      lokasiDetail: 'Basemen - TPS B3 (Set Pencuci Mata & Pancuran Darurat)',
      pic: 'Dhea Rosana M.Y',
      year: 2026,
      keterangan: 'Set Pencuci Mata dan Pancuran Darurat (1 Unit) — Perbarui Juni 2026',
      inspections: {
        Jun: {
          weeks: {
            M1: { tanggal: '2026-06-03', checks: buildWeekChecks(), inspectorName: 'Dhea Rosana M.Y' },
            M2: { tanggal: '2026-06-10', checks: buildWeekChecks(), inspectorName: 'Dhea Rosana M.Y' },
          },
          saranRekomendasi: 'Flushing rutin mingguan berjalan normal, aliran eye wash dan shower stabil.',
          kepalaUnitRuanganName: 'Dhea Rosana M.Y',
          unitHeadHseName: 'Dedi Handoko',
          updatedAt: '2026-06-10T08:30:00.000Z',
        },
      },
      updatedAt: '2026-06-10T08:30:00.000Z',
    },
    {
      id: 'ew-02',
      no: 2,
      nomor: 'EW-SH-02',
      equipmentType: 'Set Eye & Shower Emergency',
      lantai: 'BASEMENT',
      unitArea: 'Tangki Netralisir',
      lokasiDetail: 'Basemen - Tangki Netralisir (Set Pencuci Mata & Pancuran Darurat)',
      pic: 'Dhea Rosana M.Y',
      year: 2026,
      keterangan: 'Set Pencuci Mata dan Pancuran Darurat (1 Unit) — Perbarui Juni 2026',
      inspections: {
        Jun: {
          weeks: {
            M1: { tanggal: '2026-06-03', checks: buildWeekChecks(), inspectorName: 'Dhea Rosana M.Y' },
            M2: { tanggal: '2026-06-10', checks: buildWeekChecks(), inspectorName: 'Dhea Rosana M.Y' },
          },
          saranRekomendasi: 'Tuas tarik darurat pancuran dan nozzle mata washer responsif, udara jernih.',
          kepalaUnitRuanganName: 'Dhea Rosana M.Y',
          unitHeadHseName: 'Dedi Handoko',
          updatedAt: '2026-06-10T08:35:00.000Z',
        },
      },
      updatedAt: '2026-06-10T08:35:00.000Z',
    },
    {
      id: 'ew-03',
      no: 3,
      nomor: 'EW-B-03',
      equipmentType: 'Eye Wash',
      lantai: 'BASEMENT',
      unitArea: 'Gudang Farmasi',
      lokasiDetail: 'Basement - Gudang Farmasi (Pencuci Mataer)',
      pic: 'Dhea Rosana M.Y',
      year: 2026,
      keterangan: 'Pencuci Mataer (1 Unit) — Update Juni 2026',
      inspections: {
        Jun: {
          weeks: {
            M1: { tanggal: '2026-06-03', checks: buildWeekChecks(), inspectorName: 'Dhea Rosana M.Y' },
            M2: { tanggal: '2026-06-10', checks: buildWeekChecks(), inspectorName: 'Dhea Rosana M.Y' },
          },
          saranRekomendasi: 'Nozzle bersih, penutup debu terpasang baik, tombol PUSH berfungsi optimal.',
          kepalaUnitRuanganName: 'Kepala Gudang Farmasi',
          unitHeadHseName: 'Dedi Handoko',
          updatedAt: '2026-06-10T08:45:00.000Z',
        },
      },
      updatedAt: '2026-06-10T08:45:00.000Z',
    },
    {
      id: 'ew-04',
      no: 4,
      nomor: 'EW-SH-04',
      equipmentType: 'Set Eye & Shower Emergency',
      lantai: 'LANTAI 3',
      unitArea: 'Laboratorium',
      lokasiDetail: 'Lantai 3 - Laboratorium (Set Pencuci Mata & Pancuran Darurat)',
      pic: 'Dhea Rosana M.Y',
      year: 2026,
      keterangan: 'Set Pencuci Mata dan Pancuran Darurat (1 Unit) — Perbarui Juni 2026',
      inspections: {
        Jun: {
          weeks: {
            M1: { tanggal: '2026-06-04', checks: buildWeekChecks(), inspectorName: 'Dhea Rosana M.Y' },
            M2: { tanggal: '2026-06-11', checks: buildWeekChecks(), inspectorName: 'Dhea Rosana M.Y' },
          },
          saranRekomendasi: 'Unit set pencuci mata dan darurat pancuran Laboratorium bersih & bebas hambatan.',
          kepalaUnitRuanganName: 'Kepala Unit Laboratorium',
          unitHeadHseName: 'Dedi Handoko',
          updatedAt: '2026-06-11T09:00:00.000Z',
        },
      },
      updatedAt: '2026-06-11T09:00:00.000Z',
    },
    {
      id: 'ew-05',
      no: 5,
      nomor: 'EW-L6-05',
      equipmentType: 'Eye Wash',
      lantai: 'LANTAI 6',
      unitArea: 'Kemoterapi',
      lokasiDetail: 'Lantai 6 - Kemoterapi (Pencuci Mataer)',
      pic: 'Dhea Rosana M.Y',
      year: 2026,
      keterangan: 'Pencuci Mataer (1 Unit) — Update Juni 2026',
      inspections: {
        Jun: {
          weeks: {
            M1: { tanggal: '2026-06-04', checks: buildWeekChecks(), inspectorName: 'Dhea Rosana M.Y' },
          },
          saranRekomendasi: 'Aliran air lancar, jernih, rambu petunjuk terpasang.',
          kepalaUnitRuanganName: 'Kepala Unit Kemoterapi',
          unitHeadHseName: 'Dedi Handoko',
          updatedAt: '2026-06-04T09:30:00.000Z',
        },
      },
      updatedAt: '2026-06-04T09:30:00.000Z',
    },
    {
      id: 'ew-06',
      no: 6,
      nomor: 'EW-L8-06',
      equipmentType: 'Eye Wash',
      lantai: 'LANTAI 8',
      unitArea: 'LAF Farmasi',
      lokasiDetail: 'Lantai 8 - LAF Farmasi (Pencuci Mataer)',
      pic: 'Dhea Rosana M.Y',
      year: 2026,
      keterangan: 'Pencuci Mataer (1 Unit) — Update Juni 2026',
      inspections: {
        Jun: {
          weeks: {
            M1: { tanggal: '2026-06-04', checks: buildWeekChecks(), inspectorName: 'Dhea Rosana M.Y' },
          },
          saranRekomendasi: 'Kondisi eye washer di ruang LAF Farmasi baik dan siap pakai.',
          kepalaUnitRuanganName: 'Kepala Unit Farmasi',
          unitHeadHseName: 'Dedi Handoko',
          updatedAt: '2026-06-04T09:45:00.000Z',
        },
      },
      updatedAt: '2026-06-04T09:45:00.000Z',
    },
  ];
}
