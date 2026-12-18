import type ExcelJS from 'exceljs';
import {
  computeRowDaurUlangTotal,
  computeRowMasukTotal,
  computeRowOlahTotal,
  roundKg,
} from '../data/domesticWasteSeed';
import type { DomesticWasteEntry } from '../types/hse';
import { EMBEDDED_MAYAPADA_LOGO_LIGHT } from './embeddedAssets';
import { hasHseParaf, hseParafSignerLabel } from './hseLogbookParaf';

export type DomesticWasteExportPeriodMode =
  | 'monthly'
  | 'quarterly'
  | 'semiannual'
  | 'yearly';

export interface DomesticWastePeriodSelection {
  mode: DomesticWasteExportPeriodMode;
  year: number;
  month: number; // 1..12 (used when mode === 'monthly')
  quarter: 1 | 2 | 3 | 4; // 1..4 (used when mode === 'quarterly')
  semester: 1 | 2; // 1..2 (used when mode === 'semiannual')
}

export interface DomesticWasteExcelExportOptions {
  selection: DomesticWastePeriodSelection;
  namaPerusahaan: string;
  penanggungJawabTps: string;
  includeSummarySheet?: boolean;
  customLogoUrl?: string | null;
}

export interface MonthSlot {
  year: number;
  month: number; // 1..12
  monthNameUpper: string;
  monthNameTitle: string;
  sheetName: string; // e.g. "DOMESTIK DESEMBER 2026"
  periodLabel: string; // e.g. "DESEMBER 2026"
  ymKey: string; // e.g. "2026-12"
}

export const INDONESIAN_MONTHS_UPPER = [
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
] as const;

export const INDONESIAN_MONTHS_TITLE = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const EXCEL_DATE_MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function getMonthSlotsForSelection(
  selection: DomesticWastePeriodSelection
): MonthSlot[] {
  let months: number[] = [];
  if (selection.mode === 'monthly') {
    months = [selection.month];
  } else if (selection.mode === 'quarterly') {
    const start = (selection.quarter - 1) * 3 + 1;
    months = [start, start + 1, start + 2];
  } else if (selection.mode === 'semiannual') {
    const start = selection.semester === 1 ? 1 : 7;
    months = [start, start + 1, start + 2, start + 3, start + 4, start + 5];
  } else {
    months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  }

  return months.map((m) => {
    const monthNameUpper = INDONESIAN_MONTHS_UPPER[m - 1] ?? 'DESEMBER';
    const monthNameTitle = INDONESIAN_MONTHS_TITLE[m - 1] ?? 'Desember';
    const periodLabel = `${monthNameUpper} ${selection.year}`;
    return {
      year: selection.year,
      month: m,
      monthNameUpper,
      monthNameTitle,
      sheetName: `DOMESTIK ${periodLabel}`,
      periodLabel,
      ymKey: `${selection.year}-${String(m).padStart(2, '0')}`,
    };
  });
}

export function describePeriodSelection(selection: DomesticWastePeriodSelection): {
  titleLabel: string;
  shortSlug: string;
  rangeText: string;
} {
  const { year } = selection;
  if (selection.mode === 'monthly') {
    const mUpper = INDONESIAN_MONTHS_UPPER[selection.month - 1] ?? 'DESEMBER';
    const mTitle = INDONESIAN_MONTHS_TITLE[selection.month - 1] ?? 'Desember';
    return {
      titleLabel: `${mUpper} ${year}`,
      shortSlug: `${mUpper.toLowerCase()}-${year}`,
      rangeText: `Bulan ${mTitle} ${year}`,
    };
  }
  if (selection.mode === 'quarterly') {
    const slots = getMonthSlotsForSelection(selection);
    const first = slots[0]?.monthNameUpper ?? '';
    const last = slots[slots.length - 1]?.monthNameUpper ?? '';
    return {
      titleLabel: `TRIWULAN ${selection.quarter} (${first} - ${last}) ${year}`,
      shortSlug: `triwulan-${selection.quarter}-${year}`,
      rangeText: `Per 3 Bulan · Triwulan ${selection.quarter} (${slots[0]?.monthNameTitle}–${slots[slots.length - 1]?.monthNameTitle} ${year})`,
    };
  }
  if (selection.mode === 'semiannual') {
    const slots = getMonthSlotsForSelection(selection);
    const first = slots[0]?.monthNameUpper ?? '';
    const last = slots[slots.length - 1]?.monthNameUpper ?? '';
    return {
      titleLabel: `SEMESTER ${selection.semester} (${first} - ${last}) ${year}`,
      shortSlug: `semester-${selection.semester}-${year}`,
      rangeText: `Per 6 Bulan · Semester ${selection.semester} (${slots[0]?.monthNameTitle}–${slots[slots.length - 1]?.monthNameTitle} ${year})`,
    };
  }
  return {
    titleLabel: `TAHUN ${year} (JANUARI - DESEMBER ${year})`,
    shortSlug: `tahunan-${year}`,
    rangeText: `Per Tahun · Januari–Desember ${year}`,
  };
}

export function entryMatchesMonthSlot(entry: DomesticWasteEntry, slot: MonthSlot): boolean {
  if (entry.date && entry.date.startsWith(slot.ymKey)) return true;
  if (entry.periodLabel && entry.periodLabel.trim().toUpperCase() === slot.periodLabel) {
    return true;
  }
  return false;
}

export function filterDomesticWasteBySelection(
  entries: DomesticWasteEntry[],
  selection: DomesticWastePeriodSelection
): DomesticWasteEntry[] {
  const slots = getMonthSlotsForSelection(selection);
  return entries
    .filter((entry) => slots.some((slot) => entryMatchesMonthSlot(entry, slot)))
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.no - b.no;
    });
}

export function formatIsoToScreenshotDate(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoDate;
  const yy = m[1].slice(-2);
  const monthIdx = Number(m[2]) - 1;
  const dd = m[3];
  const mon = EXCEL_DATE_MONTHS_EN[monthIdx] ?? 'Dec';
  return `${dd}-${mon}-${yy}`;
}

export function formatScreenshotNumber(value: number | null | undefined, showZero = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return showZero ? '0' : '';
  }
  const rounded = roundKg(value);
  if (rounded === 0) return showZero ? '0' : '';
  return String(rounded).replace('.', ',');
}

async function resolveLogoBase64Png(customLogoUrl?: string | null): Promise<string | null> {
  const src = customLogoUrl || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  if (!src) return null;

  if (src.startsWith('data:image/png;base64,')) {
    return src.slice('data:image/png;base64,'.length);
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = src;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 320;
    canvas.height = img.naturalHeight || 96;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pngDataUrl = canvas.toDataURL('image/png');
    return pngDataUrl.slice('data:image/png;base64,'.length);
  } catch {
    if (EMBEDDED_MAYAPADA_LOGO_LIGHT.startsWith('data:image/png;base64,')) {
      return EMBEDDED_MAYAPADA_LOGO_LIGHT.slice('data:image/png;base64,'.length);
    }
    return null;
  }
}

const THIN_BLACK: ExcelJS.Border = { style: 'thin', color: { argb: 'FF000000' } };
const FULL_THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: THIN_BLACK,
  left: THIN_BLACK,
  bottom: THIN_BLACK,
  right: THIN_BLACK,
};

function buildMonthlyWorksheet(
  workbook: ExcelJS.Workbook,
  logoImageId: number | null,
  slot: MonthSlot,
  monthEntries: DomesticWasteEntry[],
  options: { namaPerusahaan: string; penanggungJawabTps: string }
) {
  const sorted = [...monthEntries].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.no - b.no;
  });

  // Excel worksheet names max 31 chars
  const safeSheetName = slot.sheetName.slice(0, 31);
  const sheet = workbook.addWorksheet(safeSheetName, {
    views: [{ showGridLines: true }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: '9:12',
      margins: {
        left: 0.3,
        right: 0.3,
        top: 0.4,
        bottom: 0.4,
        header: 0.2,
        footer: 0.2,
      },
    },
  });

  // Exact column geometry matching Screenshot (125) & (126) (Cols A..N, with Col K as narrow separator 'S')
  sheet.columns = [
    { key: 'no', width: 5.5 }, // A: No
    { key: 'date', width: 17.5 }, // B: Hari dan Tanggal Masuk Sampah ke TPS
    { key: 'source', width: 20.5 }, // C: Sumber Sampah
    { key: 'kardus', width: 10.5 }, // D: Kardus
    { key: 'botol', width: 10.5 }, // E: Botol
    { key: 'kertas', width: 10.5 }, // F: Kertas
    { key: 'lainnya', width: 13 }, // G: Daur Ulang Lainnya
    { key: 'residu', width: 11.5 }, // H: Residu (Kg)
    { key: 'mudah', width: 12.5 }, // I: Mudah Terurai (Kg)
    { key: 'petugas', width: 15.5 }, // J: Nama & Paraf Petugas Pencatat Sampah
    { key: 'spacer', width: 2.3 }, // K: Narrow spacer 'S'
    { key: 'olahDU', width: 15.5 }, // L: Pengolahan Sampah Daur Ulang (Kg)
    { key: 'olahRes', width: 11.5 }, // M: Pengolahan Residu (Kg)
    { key: 'olahMT', width: 12.5 }, // N: Pengolahan Mudah Terurai (Kg)
    { key: 'hseParaf', width: 26 }, // O: Paraf HSE (Nama — Jabatan)
    { key: 'hseParafDate', width: 15 }, // P: Tanggal Paraf HSE
  ];

  // Rows 1-2: Mayapada Hospital Logo in top-left (A1:B2)
  sheet.getRow(1).height = 24;
  sheet.getRow(2).height = 22;
  if (logoImageId !== null) {
    sheet.addImage(logoImageId, {
      tl: { col: 0.08, row: 0.08 },
      ext: { width: 146, height: 48 },
    });
  }

  // Row 3: Official Centered Title (A3:N3)
  sheet.mergeCells('A3:P3');
  sheet.getRow(3).height = 25;
  const titleCell = sheet.getCell('A3');
  titleCell.value = 'Formulir Pencatatan Harian Pengelolaan Sampah di TPS';
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF000000' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };

  sheet.getRow(4).height = 8;

  // Rows 5-7: Metadata block (matching Screenshot 126 verbatim)
  const metaRows: Array<[number, string, string]> = [
    [5, 'Nama Perusahaan', options.namaPerusahaan.trim()],
    [6, 'Penanggung Jawab TPS', options.penanggungJawabTps.trim()],
    [7, 'Bulan dan Tahun', slot.periodLabel],
  ];

  for (const [r, label, val] of metaRows) {
    sheet.getRow(r).height = 19;
    sheet.mergeCells(r, 1, r, 2); // A:B
    sheet.mergeCells(r, 3, r, 16); // C:P
    const labelCell = sheet.getCell(r, 1);
    labelCell.value = label;
    labelCell.font = { name: 'Calibri', size: 11, color: { argb: 'FF000000' } };
    labelCell.alignment = { vertical: 'middle', horizontal: 'left' };

    const valueCell = sheet.getCell(r, 3);
    valueCell.value = val ? `: ${val}` : ':';
    valueCell.font = { name: 'Calibri', size: 11, color: { argb: 'FF000000' } };
    valueCell.alignment = { vertical: 'middle', horizontal: 'left' };
  }

  sheet.getRow(8).height = 8;

  // Rows 9-12: Exact Multi-Tier Table Header matching Screenshot (126)
  sheet.getRow(9).height = 20;
  sheet.getRow(10).height = 36;
  sheet.getRow(11).height = 42;
  sheet.getRow(12).height = 16;

  // Vertical & horizontal merges for header
  sheet.mergeCells('A9:A11');
  sheet.mergeCells('B9:B11');
  sheet.mergeCells('C9:C11');
  sheet.mergeCells('D9:J9');
  sheet.mergeCells('D10:G10');
  sheet.mergeCells('H10:H11');
  sheet.mergeCells('I10:I11');
  sheet.mergeCells('J10:J11');
  sheet.mergeCells('L9:N9');
  sheet.mergeCells('L10:L11');
  sheet.mergeCells('M10:M11');
  sheet.mergeCells('N10:N11');
  sheet.mergeCells('O9:P9');
  sheet.mergeCells('O10:O11');
  sheet.mergeCells('P10:P11');

  const headerCells: Array<{
    ref: string;
    text: string;
    bold?: boolean;
    size?: number;
    vertical?: 'top' | 'middle';
  }> = [
    { ref: 'A9', text: 'No', size: 11, vertical: 'top' },
    {
      ref: 'B9',
      text: 'Hari dan Tanggal\nMasuk Sampah ke\nTPS',
      size: 11,
      vertical: 'top',
    },
    { ref: 'C9', text: 'Sumber Sampah', size: 11, vertical: 'top' },
    {
      ref: 'D9',
      text: 'Sampah Masuk / di-angkut ke TPS',
      bold: true,
      size: 11,
      vertical: 'middle',
    },
    {
      ref: 'D10',
      text: 'Sampah Daur Ulang / Dapat digunakan Kembali\n(Kg)',
      size: 11,
      vertical: 'middle',
    },
    { ref: 'D11', text: 'Kardus', size: 11, vertical: 'middle' },
    { ref: 'E11', text: 'Botol', size: 11, vertical: 'middle' },
    { ref: 'F11', text: 'Kertas', size: 11, vertical: 'middle' },
    { ref: 'G11', text: 'Daur Ulang\nLainnya', size: 11, vertical: 'middle' },
    { ref: 'H10', text: 'Residu\n(Kg)', size: 11, vertical: 'top' },
    { ref: 'I10', text: 'Mudah\nTerurai (Kg)', size: 11, vertical: 'top' },
    {
      ref: 'J10',
      text: 'Nama &\nParaf\nPetugas\nPencatat\nSampah',
      size: 11,
      vertical: 'top',
    },
    { ref: 'K9', text: 'S', bold: true, size: 10, vertical: 'middle' },
    {
      ref: 'L9',
      text: 'Pengolahan Sampah',
      bold: true,
      size: 11,
      vertical: 'middle',
    },
    {
      ref: 'L10',
      text: 'Sampah Daur\nUlang / Dapat\ndigunakan\nKembali (Kg)',
      size: 11,
      vertical: 'top',
    },
    { ref: 'M10', text: 'Residu (Kg)', size: 11, vertical: 'top' },
    { ref: 'N10', text: 'Mudah\nTerurai (Kg)', size: 11, vertical: 'top' },
    { ref: 'O9', text: 'Paraf HSE', bold: true, size: 11, vertical: 'middle' },
    {
      ref: 'O10',
      text: 'Nama — Jabatan\nPenandatangan HSE',
      size: 11,
      vertical: 'top',
    },
    { ref: 'P10', text: 'Tanggal\nParaf HSE', size: 11, vertical: 'top' },
  ];

  for (const h of headerCells) {
    const cell = sheet.getCell(h.ref);
    cell.value = h.text;
    cell.font = {
      name: 'Calibri',
      size: h.size ?? 11,
      bold: Boolean(h.bold),
      color: { argb: 'FF000000' },
    };
    cell.alignment = {
      vertical: h.vertical ?? 'middle',
      horizontal: 'center',
      wrapText: true,
    };
  }

  // Row 12: Column Letters (A) through (M) (exact labels from Screenshot 126)
  const colMarkers: Record<number, string> = {
    1: '(A)',
    2: '(B)',
    3: '(C)',
    4: '(D)',
    5: '( E )',
    6: '(F)',
    7: '(G)',
    8: '(H)',
    9: '(I)',
    10: '(J)',
    11: '',
    12: '(K)',
    13: '(L)',
    14: '(M)',
    15: '(N)',
    16: '(O)',
  };

  for (let c = 1; c <= 16; c++) {
    const cell = sheet.getCell(12, c);
    cell.value = colMarkers[c] ?? '';
    cell.font = { name: 'Calibri', size: 9, color: { argb: 'FF000000' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  }

  // Apply crisp thin black borders to Header rows 9..12; Col K (11) has ONLY left & right borders (no top/bottom) matching Screenshot 126
  for (let r = 9; r <= 12; r++) {
    for (let c = 1; c <= 16; c++) {
      if (c === 11) {
        sheet.getCell(r, c).border = {
          left: THIN_BLACK,
          right: THIN_BLACK,
        };
      } else {
        sheet.getCell(r, c).border = FULL_THIN_BORDER;
      }
    }
  }

  // Data rows starting at Row 13
  const DATA_START_ROW = 13;
  // Pad at least 15 visible rows (or +5 blank trailing rows when populated) matching Screenshot 125
  const totalGridRows = Math.max(15, sorted.length + 5);

  let sumKardus = 0;
  let sumBotol = 0;
  let sumKertas = 0;
  let sumLainnya = 0;
  let sumResidu = 0;
  let sumMudah = 0;
  let sumOlahDU = 0;
  let sumOlahRes = 0;
  let sumOlahMT = 0;

  for (let i = 0; i < totalGridRows; i++) {
    const rowIdx = DATA_START_ROW + i;
    const row = sheet.getRow(rowIdx);
    row.height = 19;

    const entry = sorted[i];
    if (entry) {
      const kardus = entry.kardusKg && entry.kardusKg > 0 ? roundKg(entry.kardusKg) : null;
      const botol = entry.botolKg && entry.botolKg > 0 ? roundKg(entry.botolKg) : null;
      const kertas = entry.kertasKg && entry.kertasKg > 0 ? roundKg(entry.kertasKg) : null;
      const lainnya =
        entry.daurUlangLainnyaKg && entry.daurUlangLainnyaKg > 0
          ? roundKg(entry.daurUlangLainnyaKg)
          : null;
      const residu = entry.residuKg && entry.residuKg > 0 ? roundKg(entry.residuKg) : null;
      const mudah =
        entry.mudahTeruraiKg && entry.mudahTeruraiKg > 0 ? roundKg(entry.mudahTeruraiKg) : null;
      const olahDU =
        entry.olahDaurUlangKg && entry.olahDaurUlangKg > 0
          ? roundKg(entry.olahDaurUlangKg)
          : null;
      const olahRes =
        entry.olahResiduKg && entry.olahResiduKg > 0 ? roundKg(entry.olahResiduKg) : null;
      const olahMT =
        entry.olahMudahTeruraiKg && entry.olahMudahTeruraiKg > 0
          ? roundKg(entry.olahMudahTeruraiKg)
          : null;

      sumKardus += kardus ?? 0;
      sumBotol += botol ?? 0;
      sumKertas += kertas ?? 0;
      sumLainnya += lainnya ?? 0;
      sumResidu += residu ?? 0;
      sumMudah += mudah ?? 0;
      sumOlahDU += olahDU ?? 0;
      sumOlahRes += olahRes ?? 0;
      sumOlahMT += olahMT ?? 0;

      sheet.getCell(rowIdx, 1).value = i + 1;
      sheet.getCell(rowIdx, 2).value = formatIsoToScreenshotDate(entry.date);
      sheet.getCell(rowIdx, 3).value = entry.sumberSampah;
      if (kardus !== null) sheet.getCell(rowIdx, 4).value = kardus;
      if (botol !== null) sheet.getCell(rowIdx, 5).value = botol;
      if (kertas !== null) sheet.getCell(rowIdx, 6).value = kertas;
      if (lainnya !== null) sheet.getCell(rowIdx, 7).value = lainnya;
      if (residu !== null) sheet.getCell(rowIdx, 8).value = residu;
      if (mudah !== null) sheet.getCell(rowIdx, 9).value = mudah;
      sheet.getCell(rowIdx, 10).value = entry.petugas || '';
      if (olahDU !== null) sheet.getCell(rowIdx, 12).value = olahDU;
      if (olahRes !== null) sheet.getCell(rowIdx, 13).value = olahRes;
      if (olahMT !== null) sheet.getCell(rowIdx, 14).value = olahMT;
      sheet.getCell(rowIdx, 15).value = hasHseParaf(entry)
        ? hseParafSignerLabel(entry)
        : 'Belum diparaf HSE';
      if (hasHseParaf(entry) && entry.hseParafAt) {
        sheet.getCell(rowIdx, 16).value = formatIsoToScreenshotDate(
          entry.hseParafAt.slice(0, 10)
        );
      }
    }

    for (let c = 1; c <= 16; c++) {
      const cell = sheet.getCell(rowIdx, c);
      if (c === 11) {
        cell.border = { left: THIN_BLACK, right: THIN_BLACK };
        continue;
      }
      cell.border = FULL_THIN_BORDER;
      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: c === 10, // Petugas name bold matching Screenshot 126 ("Arif")
        color: { argb: 'FF000000' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      if ((c >= 4 && c <= 9) || (c >= 12 && c <= 14)) {
        cell.numFmt = '0.##';
      }
    }
    sheet.getCell(rowIdx, 15).alignment = {
      vertical: 'middle',
      horizontal: 'center',
      wrapText: true,
    };
  }

  // Total Row (matching Screenshot 125 Row 527: A:C merged "Total Sampah" right-aligned bold)
  const lastDataRow = DATA_START_ROW + totalGridRows - 1;
  const totalRowIdx = lastDataRow + 1;
  sheet.getRow(totalRowIdx).height = 20;
  sheet.mergeCells(totalRowIdx, 1, totalRowIdx, 3);

  const totalLabelCell = sheet.getCell(totalRowIdx, 1);
  totalLabelCell.value = 'Total Sampah';
  totalLabelCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF000000' } };
  totalLabelCell.alignment = { vertical: 'middle', horizontal: 'right' };

  const sumCols: Array<{ col: number; letter: string; val: number; hideZero?: boolean }> = [
    { col: 4, letter: 'D', val: roundKg(sumKardus) },
    { col: 5, letter: 'E', val: roundKg(sumBotol) },
    { col: 6, letter: 'F', val: roundKg(sumKertas) },
    { col: 7, letter: 'G', val: roundKg(sumLainnya) },
    { col: 8, letter: 'H', val: roundKg(sumResidu) },
    { col: 9, letter: 'I', val: roundKg(sumMudah) },
    { col: 12, letter: 'L', val: roundKg(sumOlahDU), hideZero: true },
    { col: 13, letter: 'M', val: roundKg(sumOlahRes), hideZero: true },
    { col: 14, letter: 'N', val: roundKg(sumOlahMT), hideZero: true },
  ];

  for (const sc of sumCols) {
    const cell = sheet.getCell(totalRowIdx, sc.col);
    cell.value = {
      formula: `SUM(${sc.letter}${DATA_START_ROW}:${sc.letter}${lastDataRow})`,
      result: sc.val,
    };
    // Exact match to Screenshot 125: D..I show "0" or "263,19" / "1418,94" (no thousands separator); L..N stay clean blank if 0
    cell.numFmt = sc.hideZero ? '0.##;-0.##;""' : '0.##;-0.##;0';
    cell.font = { name: 'Calibri', size: 11, bold: false, color: { argb: 'FF000000' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  }

  for (let c = 1; c <= 16; c++) {
    const cell = sheet.getCell(totalRowIdx, c);
    if (c === 11) {
      cell.border = { left: THIN_BLACK, right: THIN_BLACK };
    } else {
      cell.border = FULL_THIN_BORDER;
    }
  }

  // Signature Footer matching Screenshot 125 Rows 529-532 (Cols L..N) verbatim
  const sigTopRow = totalRowIdx + 2;
  sheet.getRow(sigTopRow).height = 19;
  sheet.mergeCells(sigTopRow, 12, sigTopRow, 14);
  const mengetahuiCell = sheet.getCell(sigTopRow, 12);
  mengetahuiCell.value = 'Mengetahui,';
  mengetahuiCell.font = { name: 'Calibri', size: 11, color: { argb: 'FF000000' } };
  mengetahuiCell.alignment = { vertical: 'middle', horizontal: 'left' };

  sheet.getRow(sigTopRow + 1).height = 18;
  sheet.getRow(sigTopRow + 2).height = 18;

  const sigBottomRow = sigTopRow + 3;
  sheet.getRow(sigBottomRow).height = 19;
  sheet.mergeCells(sigBottomRow, 12, sigBottomRow, 14);
  const pjCell = sheet.getCell(sigBottomRow, 12);
  pjCell.value = 'Penanggung Jawab TPS';
  pjCell.font = { name: 'Calibri', size: 11, color: { argb: 'FF000000' } };
  pjCell.alignment = { vertical: 'middle', horizontal: 'left' };

  return {
    entryCount: sorted.length,
    kardus: roundKg(sumKardus),
    botol: roundKg(sumBotol),
    kertas: roundKg(sumKertas),
    lainnya: roundKg(sumLainnya),
    daurUlang: roundKg(sumKardus + sumBotol + sumKertas + sumLainnya),
    residu: roundKg(sumResidu),
    mudahTerurai: roundKg(sumMudah),
    totalMasuk: roundKg(sumKardus + sumBotol + sumKertas + sumLainnya + sumResidu + sumMudah),
    olahDaurUlang: roundKg(sumOlahDU),
    olahResidu: roundKg(sumOlahRes),
    olahMudahTerurai: roundKg(sumOlahMT),
    totalOlah: roundKg(sumOlahDU + sumOlahRes + sumOlahMT),
  };
}

function buildPeriodSummarySheet(
  workbook: ExcelJS.Workbook,
  logoImageId: number | null,
  selection: DomesticWastePeriodSelection,
  monthlyStats: Array<{
    slot: MonthSlot;
    entryCount: number;
    kardus: number;
    botol: number;
    kertas: number;
    lainnya: number;
    daurUlang: number;
    residu: number;
    mudahTerurai: number;
    totalMasuk: number;
    olahDaurUlang: number;
    olahResidu: number;
    olahMudahTerurai: number;
    totalOlah: number;
  }>,
  options: { namaPerusahaan: string; penanggungJawabTps: string }
) {
  const desc = describePeriodSelection(selection);
  const sheetTitle =
    selection.mode === 'quarterly'
      ? `REKAP TW${selection.quarter} ${selection.year}`
      : selection.mode === 'semiannual'
        ? `REKAP SEM${selection.semester} ${selection.year}`
        : `REKAP TAHUNAN ${selection.year}`;

  const sheet = workbook.addWorksheet(sheetTitle.slice(0, 31), {
    views: [{ showGridLines: true }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: { left: 0.35, right: 0.35, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  sheet.columns = [
    { width: 6 }, // No
    { width: 22 }, // Bulan
    { width: 11 }, // Jumlah Entri
    { width: 12 }, // Kardus
    { width: 12 }, // Botol
    { width: 12 }, // Kertas
    { width: 13 }, // Daur Ulang Lain
    { width: 13 }, // Total Daur Ulang
    { width: 12 }, // Residu
    { width: 13 }, // Mudah Terurai
    { width: 14 }, // Total Masuk
    { width: 14 }, // Total Pengolahan
  ];

  sheet.getRow(1).height = 24;
  sheet.getRow(2).height = 22;
  if (logoImageId !== null) {
    sheet.addImage(logoImageId, {
      tl: { col: 0.08, row: 0.08 },
      ext: { width: 146, height: 48 },
    });
  }

  sheet.mergeCells('A3:L3');
  sheet.getRow(3).height = 26;
  const titleCell = sheet.getCell('A3');
  titleCell.value = 'Rekapitulasi Pengelolaan Sampah Domestik di TPS';
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF000000' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };

  const metaRows: Array<[number, string, string]> = [
    [5, 'Nama Perusahaan', options.namaPerusahaan || 'Mayapada Hospital Kuningan'],
    [6, 'Penanggung Jawab TPS', options.penanggungJawabTps || ''],
    [7, 'Periode Rekap', desc.titleLabel],
  ];
  for (const [r, label, val] of metaRows) {
    sheet.getRow(r).height = 19;
    sheet.mergeCells(r, 1, r, 2);
    sheet.mergeCells(r, 3, r, 12);
    sheet.getCell(r, 1).value = label;
    sheet.getCell(r, 1).font = { name: 'Calibri', size: 11 };
    sheet.getCell(r, 3).value = val ? `: ${val}` : ':';
    sheet.getCell(r, 3).font = { name: 'Calibri', size: 11, bold: r === 7 };
  }

  const headers = [
    'No',
    'Bulan & Tahun',
    'Entri',
    'Kardus (Kg)',
    'Botol (Kg)',
    'Kertas (Kg)',
    'Daur Ulang Lain (Kg)',
    'Total Daur Ulang (Kg)',
    'Residu (Kg)',
    'Mudah Terurai (Kg)',
    'Total Masuk (Kg)',
    'Pengolahan (Kg)',
  ];
  const headerRow = sheet.getRow(9);
  headerRow.height = 28;
  headers.forEach((h, idx) => {
    const cell = sheet.getCell(9, idx + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF000000' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBF4FB' } };
    cell.border = FULL_THIN_BORDER;
  });

  const START_ROW = 10;
  monthlyStats.forEach((st, idx) => {
    const r = START_ROW + idx;
    sheet.getRow(r).height = 20;
    const vals: Array<string | number> = [
      idx + 1,
      st.slot.periodLabel,
      st.entryCount,
      st.kardus,
      st.botol,
      st.kertas,
      st.lainnya,
      st.daurUlang,
      st.residu,
      st.mudahTerurai,
      st.totalMasuk,
      st.totalOlah,
    ];
    vals.forEach((v, cIdx) => {
      const cell = sheet.getCell(r, cIdx + 1);
      cell.value = v;
      cell.font = {
        name: 'Calibri',
        size: 10.5,
        bold: cIdx === 1 || cIdx === 10,
        color: { argb: 'FF000000' },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: cIdx === 1 ? 'left' : 'center',
      };
      if (cIdx >= 3) {
        cell.numFmt = '#,##0.##;-#,##0.##;0';
      }
      cell.border = FULL_THIN_BORDER;
    });
  });

  const endRow = START_ROW + monthlyStats.length - 1;
  const totalRow = endRow + 1;
  sheet.getRow(totalRow).height = 22;
  sheet.mergeCells(totalRow, 1, totalRow, 2);
  sheet.getCell(totalRow, 1).value = 'Total Sampah';
  sheet.getCell(totalRow, 1).font = { name: 'Calibri', size: 11, bold: true };
  sheet.getCell(totalRow, 1).alignment = { vertical: 'middle', horizontal: 'right' };

  const colLetters = ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
  const totalsVal = [
    monthlyStats.reduce((s, m) => s + m.entryCount, 0),
    roundKg(monthlyStats.reduce((s, m) => s + m.kardus, 0)),
    roundKg(monthlyStats.reduce((s, m) => s + m.botol, 0)),
    roundKg(monthlyStats.reduce((s, m) => s + m.kertas, 0)),
    roundKg(monthlyStats.reduce((s, m) => s + m.lainnya, 0)),
    roundKg(monthlyStats.reduce((s, m) => s + m.daurUlang, 0)),
    roundKg(monthlyStats.reduce((s, m) => s + m.residu, 0)),
    roundKg(monthlyStats.reduce((s, m) => s + m.mudahTerurai, 0)),
    roundKg(monthlyStats.reduce((s, m) => s + m.totalMasuk, 0)),
    roundKg(monthlyStats.reduce((s, m) => s + m.totalOlah, 0)),
  ];

  colLetters.forEach((letter, i) => {
    const cell = sheet.getCell(totalRow, i + 3);
    cell.value = {
      formula: `SUM(${letter}${START_ROW}:${letter}${endRow})`,
      result: totalsVal[i],
    };
    cell.font = { name: 'Calibri', size: 10.5, bold: true };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    if (i >= 1) cell.numFmt = '#,##0.##;-#,##0.##;0';
  });

  for (let c = 1; c <= 12; c++) {
    const cell = sheet.getCell(totalRow, c);
    cell.border = FULL_THIN_BORDER;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F8F4' } };
  }

  const sigRow = totalRow + 2;
  sheet.mergeCells(sigRow, 10, sigRow, 12);
  sheet.getCell(sigRow, 10).value = 'Mengetahui,';
  sheet.getCell(sigRow, 10).font = { name: 'Calibri', size: 11 };

  sheet.mergeCells(sigRow + 3, 10, sigRow + 3, 12);
  sheet.getCell(sigRow + 3, 10).value = 'Penanggung Jawab TPS';
  sheet.getCell(sigRow + 3, 10).font = { name: 'Calibri', size: 11 };
  if (options.penanggungJawabTps?.trim()) {
    sheet.mergeCells(sigRow + 4, 10, sigRow + 4, 12);
    sheet.getCell(sigRow + 4, 10).value = `(${options.penanggungJawabTps.trim()})`;
    sheet.getCell(sigRow + 4, 10).font = { name: 'Calibri', size: 10, italic: true };
  }
}

export async function exportDomesticWasteOfficialExcel(
  allEntries: DomesticWasteEntry[],
  options: DomesticWasteExcelExportOptions
): Promise<{ filename: string; sheetCount: number; rowCount: number }> {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Portal HSE Mayapada Hospital Kuningan (MHKN)';
  workbook.created = new Date();

  const logoBase64 = await resolveLogoBase64Png(options.customLogoUrl);
  const logoImageId = logoBase64
    ? workbook.addImage({
        base64: logoBase64,
        extension: 'png',
      })
    : null;

  const slots = getMonthSlotsForSelection(options.selection);
  const monthlyStats = slots.map((slot) => {
    const monthEntries = allEntries.filter((e) => entryMatchesMonthSlot(e, slot));
    const stats = buildMonthlyWorksheet(workbook, logoImageId, slot, monthEntries, {
      namaPerusahaan: options.namaPerusahaan,
      penanggungJawabTps: options.penanggungJawabTps,
    });
    return { slot, ...stats };
  });

  if (options.selection.mode !== 'monthly' && options.includeSummarySheet === true) {
    buildPeriodSummarySheet(workbook, logoImageId, options.selection, monthlyStats, {
      namaPerusahaan: options.namaPerusahaan,
      penanggungJawabTps: options.penanggungJawabTps,
    });
  }

  const desc = describePeriodSelection(options.selection);
  const filename = `LOG-BOOK-SAMPAH-DOMESTIK-MHKN-${desc.shortSlug.toUpperCase()}.xlsx`;

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  const rowCount = monthlyStats.reduce((acc, m) => acc + m.entryCount, 0);
  return {
    filename,
    sheetCount: workbook.worksheets.length,
    rowCount,
  };
}

export function summarizeDomesticWasteEntries(entries: DomesticWasteEntry[]) {
  let kardus = 0;
  let botol = 0;
  let kertas = 0;
  let lainnya = 0;
  let residu = 0;
  let mudahTerurai = 0;
  let olahDaurUlang = 0;
  let olahResidu = 0;
  let olahMudahTerurai = 0;

  for (const e of entries) {
    kardus += e.kardusKg ?? 0;
    botol += e.botolKg ?? 0;
    kertas += e.kertasKg ?? 0;
    lainnya += e.daurUlangLainnyaKg ?? 0;
    residu += e.residuKg ?? 0;
    mudahTerurai += e.mudahTeruraiKg ?? 0;
    olahDaurUlang += e.olahDaurUlangKg ?? 0;
    olahResidu += e.olahResiduKg ?? 0;
    olahMudahTerurai += e.olahMudahTeruraiKg ?? 0;
  }

  const daurUlang = roundKg(kardus + botol + kertas + lainnya);
  const totalMasuk = roundKg(
    entries.reduce((acc, e) => acc + computeRowMasukTotal(e), 0)
  );
  const totalOlah = roundKg(
    entries.reduce((acc, e) => acc + computeRowOlahTotal(e), 0)
  );
  const daurUlangVerified = roundKg(
    entries.reduce((acc, e) => acc + computeRowDaurUlangTotal(e), 0)
  );

  return {
    kardus: roundKg(kardus),
    botol: roundKg(botol),
    kertas: roundKg(kertas),
    lainnya: roundKg(lainnya),
    daurUlang: daurUlang || daurUlangVerified,
    residu: roundKg(residu),
    mudahTerurai: roundKg(mudahTerurai),
    totalMasuk,
    olahDaurUlang: roundKg(olahDaurUlang),
    olahResidu: roundKg(olahResidu),
    olahMudahTerurai: roundKg(olahMudahTerurai),
    totalOlah,
  };
}
