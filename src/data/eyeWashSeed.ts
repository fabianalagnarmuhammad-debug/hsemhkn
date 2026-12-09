import type { EyeWashUnit, EyeWashWeekMark } from '../types/hse';
import { EYE_WASH_CHECKLIST_ITEMS } from '../utils/eyeWashBarcode';

function buildWeekChecks(issueKey?: string): Record<string, EyeWashWeekMark> {
  const out: Record<string, EyeWashWeekMark> = {};
  for (const item of EYE_WASH_CHECKLIST_ITEMS) {
    out[item.key] = issueKey && item.key === issueKey ? 'X' : 'V';
  }
  return out;
}

export function createInitialEyeWashSeed(): EyeWashUnit[] {
  return [
    {
      id: 'ew-01',
      no: 1,
      nomor: 'EW-B-01',
      equipmentType: 'Eye Wash',
      lantai: 'BASEMENT',
      unitArea: 'Netralisir',
      lokasiDetail: 'Ruang Netralisir IPAL Basement',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {
        Nov: {
          weeks: {
            M1: { tanggal: '2026-11-04', checks: buildWeekChecks(), inspectorName: 'Dedi Handoko' },
            M2: { tanggal: '2026-11-11', checks: buildWeekChecks(), inspectorName: 'Dedi Handoko' },
            M3: { tanggal: '2026-11-18', checks: buildWeekChecks(), inspectorName: 'Dedi Handoko' },
          },
          saranRekomendasi: 'Flushing rutin 3 menit setiap minggu berjalan normal, tekanan air stabil.',
          kepalaUnitRuanganName: 'Koordinator FMSGA',
          unitHeadHseName: 'Dedi Handoko',
          updatedAt: '2026-11-18T08:30:00.000Z',
        },
      },
      updatedAt: '2026-11-18T08:30:00.000Z',
    },
    {
      id: 'bw-01',
      no: 2,
      nomor: 'BW-B-01',
      equipmentType: 'Body Washer',
      lantai: 'BASEMENT',
      unitArea: 'Netralisir',
      lokasiDetail: 'Ruang Netralisir IPAL Basement (Emergency Shower)',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {
        Nov: {
          weeks: {
            M1: { tanggal: '2026-11-04', checks: buildWeekChecks(), inspectorName: 'Dedi Handoko' },
            M2: { tanggal: '2026-11-11', checks: buildWeekChecks(), inspectorName: 'Dedi Handoko' },
            M3: { tanggal: '2026-11-18', checks: buildWeekChecks(), inspectorName: 'Dedi Handoko' },
          },
          saranRekomendasi: 'Tuas tarik emergency shower responsif, drainase lantai lancar.',
          kepalaUnitRuanganName: 'Koordinator FMSGA',
          unitHeadHseName: 'Dedi Handoko',
          updatedAt: '2026-11-18T08:35:00.000Z',
        },
      },
      updatedAt: '2026-11-18T08:35:00.000Z',
    },
    {
      id: 'ew-02',
      no: 3,
      nomor: 'EW-L2-02',
      equipmentType: 'Eye Wash',
      lantai: 'LANTAI 2',
      unitArea: 'Laboratorium Patologi',
      lokasiDetail: 'Area Preparasi Reagen & Mikrobiologi',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {
        Nov: {
          weeks: {
            M1: { tanggal: '2026-11-05', checks: buildWeekChecks(), inspectorName: 'Dedi Handoko' },
            M2: { tanggal: '2026-11-12', checks: buildWeekChecks(), inspectorName: 'Dedi Handoko' },
          },
          saranRekomendasi: 'Tutup pelindung nozzle terpasang baik dan air jernih.',
          kepalaUnitRuanganName: 'Kepala Unit Laboratorium',
          unitHeadHseName: 'Dedi Handoko',
          updatedAt: '2026-11-12T09:15:00.000Z',
        },
      },
      updatedAt: '2026-11-12T09:15:00.000Z',
    },
    {
      id: 'bw-02',
      no: 4,
      nomor: 'BW-B-02',
      equipmentType: 'Body Washer',
      lantai: 'BASEMENT',
      unitArea: 'TPS Limbah B3',
      lokasiDetail: 'Area Dekontaminasi TPS Limbah B3',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {
        Nov: {
          weeks: {
            M1: { tanggal: '2026-11-04', checks: buildWeekChecks('bebasDebuKotoran'), inspectorName: 'Dedi Handoko' },
            M2: { tanggal: '2026-11-11', checks: buildWeekChecks(), inspectorName: 'Dedi Handoko' },
          },
          saranRekomendasi: 'Pembersihan debu sekitar pipa sudah ditindaklanjuti pada minggu ke-2.',
          kepalaUnitRuanganName: 'Koordinator Lingkungan',
          unitHeadHseName: 'Dedi Handoko',
          updatedAt: '2026-11-11T10:00:00.000Z',
        },
      },
      updatedAt: '2026-11-11T10:00:00.000Z',
    },
    {
      id: 'ew-03',
      no: 5,
      nomor: 'EW-L3-03',
      equipmentType: 'Eye Wash',
      lantai: 'LANTAI 3',
      unitArea: 'CSSD',
      lokasiDetail: 'Area Pencucian Instrumen (Dekontaminasi)',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {
        Nov: {
          weeks: {
            M1: { tanggal: '2026-11-06', checks: buildWeekChecks(), inspectorName: 'Dedi Handoko' },
          },
          saranRekomendasi: 'Berfungsi optimal.',
          kepalaUnitRuanganName: 'Kepala Unit CSSD',
          unitHeadHseName: 'Dedi Handoko',
          updatedAt: '2026-11-06T09:00:00.000Z',
        },
      },
      updatedAt: '2026-11-06T09:00:00.000Z',
    },
    {
      id: 'ew-04',
      no: 6,
      nomor: 'EW-L2-04',
      equipmentType: 'Eye Wash',
      lantai: 'LANTAI 2',
      unitArea: 'Farmasi Kemoterapi',
      lokasiDetail: 'Ruang Dispensing Sitostatika',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {},
      updatedAt: '2026-11-01T08:00:00.000Z',
    },
    {
      id: 'bw-03',
      no: 7,
      nomor: 'BW-L1-03',
      equipmentType: 'Body Washer',
      lantai: 'LANTAI 1',
      unitArea: 'IGD Dekontaminasi',
      lokasiDetail: 'Ruang Dekontaminasi Hazmat IGD',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {},
      updatedAt: '2026-11-01T08:00:00.000Z',
    },
  ];
}
