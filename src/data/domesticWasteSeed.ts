import type { DomesticWasteEntry } from '../types/hse';

export const DOMESTIC_WASTE_SOURCES: string[] = [
  'Lantai 9',
  'Lantai 8',
  'Lantai 7',
  'Lantai 6',
  'Lantai 5',
  'Lantai 4',
  'Lantai 3',
  'Lantai 2',
  'Lantai 1',
  'B1',
  'Basement',
  'Kafetaria & Dapur Gizi',
  'Area Tenant Lower Ground',
  'Rooftop',
  'All Area',
];

export const DAILY_LOGBOOK_FLOOR_PRESETS: string[] = [
  'Lantai 9',
  'Lantai 8',
  'Lantai 7',
  'Lantai 6',
  'Lantai 5',
  'Lantai 3',
  'Lantai 2',
  'Lantai 1',
  'B1',
  'Basement',
];

export const DOMESTIC_WASTE_OFFICERS: string[] = [
  'Haikal',
  'Arif',
  'Firdaus',
  'Iqbal',
  'Rudi Hartono',
  'Hendra Wijaya',
  'Agus Prasetyo',
  'Dedi Handoko',
];

const INDONESIAN_MONTHS_UPPER = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
];

const SHORT_MONTHS_EXCEL = [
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

export function roundKg(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatKgId(value: number | null | undefined, blankWhenZero = true): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return blankWhenZero ? '' : '0';
  }
  if (blankWhenZero && value === 0) return '';
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  });
}

export function derivePeriodLabelFromIso(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-\d{2}/);
  if (!m) return 'NOVEMBER 2026';
  const year = m[1];
  const monthIdx = Number(m[2]) - 1;
  const monthName = INDONESIAN_MONTHS_UPPER[monthIdx] ?? 'NOVEMBER';
  return `${monthName} ${year}`;
}

export function formatIsoToExcelDate(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoDate;
  const yy = m[1].slice(-2);
  const monthIdx = Number(m[2]) - 1;
  const dd = m[3];
  const mon = SHORT_MONTHS_EXCEL[monthIdx] ?? 'Nov';
  return `${dd}-${mon}-${yy}`;
}

export function sortPeriodLabelsChronologically(labels: string[]): string[] {
  const toScore = (label: string): number => {
    const parts = label.trim().toUpperCase().split(/\s+/);
    const monthIdx = INDONESIAN_MONTHS_UPPER.indexOf(parts[0] ?? '');
    const year = Number(parts[1]) || 0;
    return year * 100 + (monthIdx >= 0 ? monthIdx + 1 : 0);
  };
  return [...labels].sort((a, b) => toScore(a) - toScore(b));
}

export function computeRowDaurUlangTotal(entry: DomesticWasteEntry): number {
  return roundKg(
    (entry.kardusKg ?? 0) +
      (entry.botolKg ?? 0) +
      (entry.kertasKg ?? 0) +
      (entry.daurUlangLainnyaKg ?? 0)
  );
}

export function computeRowMasukTotal(entry: DomesticWasteEntry): number {
  return roundKg(
    computeRowDaurUlangTotal(entry) + (entry.residuKg ?? 0) + (entry.mudahTeruraiKg ?? 0)
  );
}

export function computeRowOlahTotal(entry: DomesticWasteEntry): number {
  return roundKg(
    (entry.olahDaurUlangKg ?? 0) + (entry.olahResiduKg ?? 0) + (entry.olahMudahTeruraiKg ?? 0)
  );
}

export function createHistoricalDomesticWasteSeed(): DomesticWasteEntry[] {
  return [
    // SEPTEMBER 2026 — Total 56.8 kg (Daur Ulang 6.4 kg, Residu 50.4 kg)
    {
      id: 'dw-sep-01',
      no: 1,
      periodLabel: 'SEPTEMBER 2026',
      date: '2026-09-05',
      dateLabel: '05-Sep-26',
      sumberSampah: 'All Area',
      kardusKg: 1.8,
      botolKg: 0.9,
      kertasKg: 0.7,
      daurUlangLainnyaKg: null,
      residuKg: 17.2,
      mudahTeruraiKg: null,
      petugas: 'Rudi Hartono',
      olahDaurUlangKg: 3.4,
      olahResiduKg: 17.2,
      olahMudahTeruraiKg: null,
      namaPerusahaan: 'Mayapada Hospital Kuningan (MHKN)',
      penanggungJawabTps: 'Unit Lingkungan (HSE)',
      updatedAt: '2026-09-05T16:00:00.000Z',
    },
    {
      id: 'dw-sep-02',
      no: 2,
      periodLabel: 'SEPTEMBER 2026',
      date: '2026-09-15',
      dateLabel: '15-Sep-26',
      sumberSampah: 'All Area',
      kardusKg: 1.2,
      botolKg: 0.6,
      kertasKg: null,
      daurUlangLainnyaKg: null,
      residuKg: 16.8,
      mudahTeruraiKg: null,
      petugas: 'Hendra Wijaya',
      olahDaurUlangKg: 1.8,
      olahResiduKg: 16.8,
      olahMudahTeruraiKg: null,
      namaPerusahaan: 'Mayapada Hospital Kuningan (MHKN)',
      penanggungJawabTps: 'Unit Lingkungan (HSE)',
      updatedAt: '2026-09-15T16:00:00.000Z',
    },
    {
      id: 'dw-sep-03',
      no: 3,
      periodLabel: 'SEPTEMBER 2026',
      date: '2026-09-26',
      dateLabel: '26-Sep-26',
      sumberSampah: 'All Area',
      kardusKg: 0.8,
      botolKg: 0.4,
      kertasKg: null,
      daurUlangLainnyaKg: null,
      residuKg: 16.4,
      mudahTeruraiKg: null,
      petugas: 'Rudi Hartono',
      olahDaurUlangKg: 1.2,
      olahResiduKg: 16.4,
      olahMudahTeruraiKg: null,
      namaPerusahaan: 'Mayapada Hospital Kuningan (MHKN)',
      penanggungJawabTps: 'Unit Lingkungan (HSE)',
      updatedAt: '2026-09-26T16:00:00.000Z',
    },
    // OKTOBER 2026 — Total 52.1 kg (Daur Ulang 5.2 kg, Residu 46.9 kg)
    {
      id: 'dw-okt-01',
      no: 1,
      periodLabel: 'OKTOBER 2026',
      date: '2026-10-06',
      dateLabel: '06-Okt-26',
      sumberSampah: 'All Area',
      kardusKg: 1.4,
      botolKg: 0.8,
      kertasKg: 0.5,
      daurUlangLainnyaKg: null,
      residuKg: 16.1,
      mudahTeruraiKg: null,
      petugas: 'Rudi Hartono',
      olahDaurUlangKg: 2.7,
      olahResiduKg: 16.1,
      olahMudahTeruraiKg: null,
      namaPerusahaan: 'Mayapada Hospital Kuningan (MHKN)',
      penanggungJawabTps: 'Unit Lingkungan (HSE)',
      updatedAt: '2026-10-06T16:00:00.000Z',
    },
    {
      id: 'dw-okt-02',
      no: 2,
      periodLabel: 'OKTOBER 2026',
      date: '2026-10-16',
      dateLabel: '16-Okt-26',
      sumberSampah: 'All Area',
      kardusKg: 1.0,
      botolKg: 0.5,
      kertasKg: null,
      daurUlangLainnyaKg: null,
      residuKg: 15.6,
      mudahTeruraiKg: null,
      petugas: 'Hendra Wijaya',
      olahDaurUlangKg: 1.5,
      olahResiduKg: 15.6,
      olahMudahTeruraiKg: null,
      namaPerusahaan: 'Mayapada Hospital Kuningan (MHKN)',
      penanggungJawabTps: 'Unit Lingkungan (HSE)',
      updatedAt: '2026-10-16T16:00:00.000Z',
    },
    {
      id: 'dw-okt-03',
      no: 3,
      periodLabel: 'OKTOBER 2026',
      date: '2026-10-27',
      dateLabel: '27-Okt-26',
      sumberSampah: 'All Area',
      kardusKg: 0.6,
      botolKg: 0.4,
      kertasKg: null,
      daurUlangLainnyaKg: null,
      residuKg: 15.2,
      mudahTeruraiKg: null,
      petugas: 'Rudi Hartono',
      olahDaurUlangKg: 1.0,
      olahResiduKg: 15.2,
      olahMudahTeruraiKg: null,
      namaPerusahaan: 'Mayapada Hospital Kuningan (MHKN)',
      penanggungJawabTps: 'Unit Lingkungan (HSE)',
      updatedAt: '2026-10-27T16:00:00.000Z',
    },
  ];
}

export function createInitialDomesticWasteSeed(): DomesticWasteEntry[] {
  // NOVEMBER 2026 — 13 entries, Total 46.44 kg (Daur Ulang 1.83 kg, Residu 44.61 kg)
  const novRows: Array<
    [
      no: number,
      date: string,
      sumber: string,
      kardus: number | null,
      botol: number | null,
      kertas: number | null,
      residu: number | null,
      petugas: string,
    ]
  > = [
    [1, '2026-11-01', 'All Area', 0.45, 0.28, null, 3.6, 'Rudi Hartono'],
    [2, '2026-11-03', 'Lantai 1', null, null, null, 3.45, 'Hendra Wijaya'],
    [3, '2026-11-05', 'Lantai 2', 0.35, null, null, 3.2, 'Rudi Hartono'],
    [4, '2026-11-07', 'Lantai 3', null, 0.2, null, 3.55, 'Agus Prasetyo'],
    [5, '2026-11-09', 'Lantai 5', null, null, null, 3.3, 'Rudi Hartono'],
    [6, '2026-11-11', 'Lantai 6', null, null, 0.25, 3.8, 'Hendra Wijaya'],
    [7, '2026-11-13', 'Lantai 7', null, null, null, 3.4, 'Rudi Hartono'],
    [8, '2026-11-15', 'Lantai 8', 0.3, null, null, 3.5, 'Agus Prasetyo'],
    [9, '2026-11-17', 'Lantai 9', null, null, null, 3.25, 'Rudi Hartono'],
    [10, '2026-11-19', 'Basement', null, null, null, 3.42, 'Hendra Wijaya'],
    [11, '2026-11-21', 'Kafetaria & Dapur Gizi', null, null, null, 3.64, 'Rudi Hartono'],
    [12, '2026-11-23', 'Area Tenant Lower Ground', null, null, null, 3.35, 'Agus Prasetyo'],
    [13, '2026-11-25', 'All Area', null, null, null, 3.15, 'Rudi Hartono'],
  ];

  const novemberEntries: DomesticWasteEntry[] = novRows.map(
    ([no, date, sumberSampah, kardusKg, botolKg, kertasKg, residuKg, petugas]) => {
      const daurUlang = roundKg((kardusKg ?? 0) + (botolKg ?? 0) + (kertasKg ?? 0));
      return {
        id: `dw-nov-${String(no).padStart(2, '0')}`,
        no,
        periodLabel: 'NOVEMBER 2026',
        date,
        dateLabel: formatIsoToExcelDate(date),
        sumberSampah,
        kardusKg,
        botolKg,
        kertasKg,
        daurUlangLainnyaKg: null,
        residuKg,
        mudahTeruraiKg: null,
        petugas,
        olahDaurUlangKg: daurUlang > 0 ? daurUlang : null,
        olahResiduKg: residuKg,
        olahMudahTeruraiKg: null,
        namaPerusahaan: 'Mayapada Hospital Kuningan (MHKN)',
        penanggungJawabTps: 'Unit Lingkungan (HSE)',
        updatedAt: `${date}T16:00:00.000Z`,
      };
    }
  );

  return [...createHistoricalDomesticWasteSeed(), ...novemberEntries];
}
