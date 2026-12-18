import type ExcelJS from 'exceljs';
import {
  DEFAULT_B3_SIGNATORY_NAME,
  DEFAULT_B3_SIGNATORY_ROLE,
  DEFAULT_B3_TRANSPORTER,
  addDaysIso,
  formatB3KgId,
  formatIsoToB3ShortDate,
  formatIsoToJakartaDate,
  roundB3Kg,
  roundTon,
  tonToKg,
} from '../data/b3WasteLogbookSeed';
import type { B3WasteLogbookEntry } from '../types/hse';
import { hasHseParaf, hseParafSignerLabel } from './hseLogbookParaf';

export type B3WasteExportPeriodMode = 'monthly' | 'quarterly' | 'semiannual' | 'yearly';

export interface B3WastePeriodSelection {
  mode: B3WasteExportPeriodMode;
  year: number;
  month: number; // 1..12
  quarter: 1 | 2 | 3 | 4;
  semester: 1 | 2;
}

export interface B3MonthSlot {
  year: number;
  month: number; // 1..12
  monthUpper: string;
  monthTitle: string;
  periodLabel: string; // e.g. "AGUSTUS 2026"
  sheetName: string; // e.g. "Agustus 2026"
  headerPeriodText: string; // e.g. "Agustus 2026"
}

export interface B3WasteExcelExportOptions {
  selection: B3WastePeriodSelection;
  transporter?: string;
  signDateIso?: string;
  signatoryName?: string;
  signatoryRole?: string;
  includeSummarySheet?: boolean;
}

export const B3_INDONESIAN_MONTHS_UPPER = [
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

export const B3_INDONESIAN_MONTHS_TITLE = [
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

export function getB3MonthSlotsForSelection(selection: B3WastePeriodSelection): B3MonthSlot[] {
  let months: number[] = [];
  if (selection.mode === 'monthly') {
    months = [selection.month];
  } else if (selection.mode === 'quarterly') {
    const start = (selection.quarter - 1) * 3 + 1;
    months = [start, start + 1, start + 2];
  } else if (selection.mode === 'semiannual') {
    months = selection.semester === 1 ? [1, 2, 3, 4, 5, 6] : [7, 8, 9, 10, 11, 12];
  } else {
    months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  }

  return months.map((m) => {
    const monthUpper = B3_INDONESIAN_MONTHS_UPPER[m - 1] ?? 'DESEMBER';
    const monthTitle = B3_INDONESIAN_MONTHS_TITLE[m - 1] ?? 'Desember';
    return {
      year: selection.year,
      month: m,
      monthUpper,
      monthTitle,
      periodLabel: `${monthUpper} ${selection.year}`,
      sheetName: `${monthTitle} ${selection.year}`.slice(0, 31),
      headerPeriodText: `${monthTitle} ${selection.year}`,
    };
  });
}

export function describeB3PeriodSelection(selection: B3WastePeriodSelection): {
  title: string;
  fileSlug: string;
  shortLabel: string;
} {
  if (selection.mode === 'monthly') {
    const mTitle = B3_INDONESIAN_MONTHS_TITLE[selection.month - 1] ?? 'Desember';
    const mUpper = B3_INDONESIAN_MONTHS_UPPER[selection.month - 1] ?? 'DESEMBER';
    return {
      title: `Bulan ${mTitle} ${selection.year}`,
      fileSlug: `BULANAN_${mUpper}_${selection.year}`,
      shortLabel: `${mTitle} ${selection.year}`,
    };
  }
  if (selection.mode === 'quarterly') {
    const labels: Record<1 | 2 | 3 | 4, string> = {
      1: 'Januari – Maret',
      2: 'April – Juni',
      3: 'Juli – September',
      4: 'Oktober – Desember',
    };
    return {
      title: `Triwulan ${selection.quarter} (${labels[selection.quarter]}) ${selection.year}`,
      fileSlug: `TRIWULAN_${selection.quarter}_${selection.year}`,
      shortLabel: `Q${selection.quarter} ${selection.year}`,
    };
  }
  if (selection.mode === 'semiannual') {
    const range = selection.semester === 1 ? 'Januari – Juni' : 'Juli – Desember';
    return {
      title: `Semester ${selection.semester} (${range}) ${selection.year}`,
      fileSlug: `SEMESTER_${selection.semester}_${selection.year}`,
      shortLabel: `Semester ${selection.semester} ${selection.year}`,
    };
  }
  return {
    title: `Tahun ${selection.year} (Januari – Desember)`,
    fileSlug: `TAHUNAN_${selection.year}`,
    shortLabel: `Tahun ${selection.year}`,
  };
}

export function b3EntryMatchesMonthSlot(entry: B3WasteLogbookEntry, slot: B3MonthSlot): boolean {
  if (entry.tanggalMasuk && /^\d{4}-\d{2}-\d{2}/.test(entry.tanggalMasuk)) {
    const y = Number(entry.tanggalMasuk.slice(0, 4));
    const m = Number(entry.tanggalMasuk.slice(5, 7));
    return y === slot.year && m === slot.month;
  }
  return entry.periodLabel.trim().toUpperCase() === slot.periodLabel;
}

export function filterB3WasteBySelection(
  entries: B3WasteLogbookEntry[],
  selection: B3WastePeriodSelection
): B3WasteLogbookEntry[] {
  const slots = getB3MonthSlotsForSelection(selection);
  return entries.filter((e) => slots.some((slot) => b3EntryMatchesMonthSlot(e, slot)));
}

export interface B3WasteSummary {
  totalMasukTon: number;
  totalMasukKg: number;
  totalKeluarTon: number;
  totalKeluarKg: number;
  totalSisaTpsKg: number;
  totalSisaTpsTon: number;
  rowCount: number;
  hauledRowCount: number;
  pendingRowCount: number;
  pickupBatchCount: number;
  byJenis: Record<string, { ton: number; kg: number; count: number }>;
}

export function summarizeB3WasteEntries(entries: B3WasteLogbookEntry[]): B3WasteSummary {
  let totalMasukTon = 0;
  let totalKeluarTon = 0;
  let totalSisaTpsKg = 0;
  let hauledRowCount = 0;
  let pendingRowCount = 0;
  const batches = new Set<string>();
  const byJenis: Record<string, { ton: number; kg: number; count: number }> = {};

  for (const e of entries) {
    const ton = e.jumlahTon || 0;
    const kg = e.jumlahKg || tonToKg(ton);
    totalMasukTon += ton;

    if (e.tanggalKeluar) {
      totalKeluarTon += ton;
      hauledRowCount += 1;
      batches.add(e.pickupBatchId || e.tanggalKeluar);
    } else {
      totalSisaTpsKg += kg;
      pendingRowCount += 1;
    }

    const bucket = byJenis[e.jenisLimbah] ?? { ton: 0, kg: 0, count: 0 };
    bucket.ton = roundTon(bucket.ton + ton);
    bucket.kg = roundB3Kg(bucket.kg + kg);
    bucket.count += 1;
    byJenis[e.jenisLimbah] = bucket;
  }

  return {
    totalMasukTon: roundTon(totalMasukTon),
    totalMasukKg: roundB3Kg(tonToKg(totalMasukTon)),
    totalKeluarTon: roundTon(totalKeluarTon),
    totalKeluarKg: roundB3Kg(tonToKg(totalKeluarTon)),
    totalSisaTpsKg: roundB3Kg(totalSisaTpsKg),
    totalSisaTpsTon: roundTon(totalSisaTpsKg / 1000),
    rowCount: entries.length,
    hauledRowCount,
    pendingRowCount,
    pickupBatchCount: batches.size,
    byJenis,
  };
}

/**
 * Computed row layout matching the exact cell merging structure in the official MHKN
 * "LOGBOOK NERACA LIMBAH BAHAN BERBAHAYA DAN BERACUN" Excel template (Screenshots 127-129).
 */
export interface B3SheetRowLayout {
  seqNo: number;
  entry: B3WasteLogbookEntry;
  /** Date & Max Storage column merge (Col D & H): >0 on start row, 0 on spanned continuation rows */
  dateStorageSpan: number;
  /** Total Masuk per (date + jenis) column merge (Col G): >0 on start row, 0 on spanned rows */
  jenisGroupSpan: number;
  jenisGroupTotalTon: number;
  /** Pickup / Keluar block merge (Col J..O): >0 on start row, 0 on spanned rows */
  pickupSpan: number;
  pickupTotalTon: number;
  pickupTanggalKeluar: string;
  pickupTujuan: string;
  pickupManifest: string;
  pickupSisaLabel: string;
  pickupKeterangan: string;
  isPendingPickup: boolean;
}

const JENIS_ORDER: Record<string, number> = {
  Sitotoksik: 1,
  'Medis Tajam': 2,
  'Medis Padat': 3,
  'Limbah Lab (B3)': 4,
  Drygen: 5,
};

function jenisRank(jenis: string): number {
  return JENIS_ORDER[jenis] ?? 50;
}

export function buildB3SheetLayout(entries: B3WasteLogbookEntry[]): B3SheetRowLayout[] {
  if (entries.length === 0) return [];

  // 1. Group into pickup batches (or '__PENDING__' for entries still stored in TPS)
  const batchMap = new Map<
    string,
    {
      key: string;
      isPending: boolean;
      sortDate: string;
      tanggalKeluar: string;
      tujuan: string;
      manifest: string;
      sisaOverrideKg: number | null;
      keterangan: string;
      items: B3WasteLogbookEntry[];
    }
  >();

  for (const e of entries) {
    const isPending = !e.tanggalKeluar;
    const key = isPending ? '__PENDING__' : e.pickupBatchId || `keluar-${e.tanggalKeluar}`;
    const existing = batchMap.get(key);
    if (existing) {
      existing.items.push(e);
      if (!existing.tujuan && e.tujuanPenyerahan) existing.tujuan = e.tujuanPenyerahan;
      if (!existing.manifest && e.nomorManifest) existing.manifest = e.nomorManifest;
      if (!existing.keterangan && e.keterangan) existing.keterangan = e.keterangan;
    } else {
      batchMap.set(key, {
        key,
        isPending,
        sortDate: isPending ? '9999-12-31' : e.tanggalKeluar || '9999-12-30',
        tanggalKeluar: e.tanggalKeluar || '',
        tujuan: e.tujuanPenyerahan || (isPending ? '' : DEFAULT_B3_TRANSPORTER),
        manifest: e.nomorManifest || '',
        sisaOverrideKg: isPending ? null : e.sisaTpsKg ?? 0,
        keterangan: e.keterangan || '',
        items: [e],
      });
    }
  }

  // Order pickup batches chronologically (hauled first, pending TPS at the end)
  const sortedBatches = Array.from(batchMap.values()).sort((a, b) => {
    if (a.isPending !== b.isPending) return a.isPending ? 1 : -1;
    const dateCmp = a.sortDate.localeCompare(b.sortDate);
    if (dateCmp !== 0) return dateCmp;
    const minNoA = Math.min(...a.items.map((x) => x.no || 0));
    const minNoB = Math.min(...b.items.map((x) => x.no || 0));
    return minNoA - minNoB;
  });

  const rows: B3SheetRowLayout[] = [];
  let seqNo = 1;

  for (const batch of sortedBatches) {
    // Within a pickup batch, group by (tanggalMasuk, maksSimpanHari) cleanly while keeping
    // same-day same-jenis rows contiguous so Col G (=SUM) and Col D/H (=D+days) merge cleanly.
    // Check if the batch already has an intentional non-chronological Limbah Lab insert (like Sep 23);
    // sorting by (storageGroup -> tanggalMasuk -> jenisRank -> no) keeps +2 hari and +90 hari distinct
    // and guarantees contiguous merging.
    const sortedItems = [...batch.items].sort((a, b) => {
      const dateCmp = a.tanggalMasuk.localeCompare(b.tanggalMasuk);
      if (dateCmp !== 0) return dateCmp;
      if (a.maksSimpanHari !== b.maksSimpanHari) return a.maksSimpanHari - b.maksSimpanHari;
      const jCmp = jenisRank(a.jenisLimbah) - jenisRank(b.jenisLimbah);
      if (jCmp !== 0) return jCmp;
      if (a.jenisLimbah !== b.jenisLimbah) return a.jenisLimbah.localeCompare(b.jenisLimbah);
      return (a.no || 0) - (b.no || 0);
    });

    const pickupTotalTon = roundTon(
      sortedItems.reduce((sum, item) => sum + (item.jumlahTon || 0), 0)
    );
    const pendingKg = roundB3Kg(
      sortedItems.reduce((sum, item) => sum + (item.jumlahKg || tonToKg(item.jumlahTon || 0)), 0)
    );
    const sisaLabel = batch.isPending
      ? `${formatB3KgId(pendingKg, true)} Kg`
      : `${formatB3KgId(batch.sisaOverrideKg ?? 0, true)} Kg`;

    const blockStartIdx = rows.length;
    for (const entry of sortedItems) {
      rows.push({
        seqNo: seqNo++,
        entry,
        dateStorageSpan: 1,
        jenisGroupSpan: 1,
        jenisGroupTotalTon: entry.jumlahTon || 0,
        pickupSpan: 0,
        pickupTotalTon,
        pickupTanggalKeluar: batch.tanggalKeluar,
        pickupTujuan: batch.tujuan,
        pickupManifest: batch.manifest,
        pickupSisaLabel: sisaLabel,
        pickupKeterangan: batch.keterangan,
        isPendingPickup: batch.isPending,
      });
    }
    const blockEndIdx = rows.length - 1;

    // Assign pickup block span (Cols J..O)
    rows[blockStartIdx].pickupSpan = blockEndIdx - blockStartIdx + 1;

    // Compute contiguous spans for Col D & H (same tanggalMasuk + same maksSimpanHari within pickup block)
    let i = blockStartIdx;
    while (i <= blockEndIdx) {
      let j = i + 1;
      while (
        j <= blockEndIdx &&
        rows[j].entry.tanggalMasuk === rows[i].entry.tanggalMasuk &&
        rows[j].entry.maksSimpanHari === rows[i].entry.maksSimpanHari
      ) {
        j += 1;
      }
      const span = j - i;
      rows[i].dateStorageSpan = span;
      for (let k = i + 1; k < j; k += 1) {
        rows[k].dateStorageSpan = 0;
      }

      // Within [i..j-1], compute contiguous spans for Col G (same jenisLimbah)
      let g = i;
      while (g < j) {
        let gEnd = g + 1;
        while (gEnd < j && rows[gEnd].entry.jenisLimbah === rows[g].entry.jenisLimbah) {
          gEnd += 1;
        }
        const gSpan = gEnd - g;
        let groupSum = 0;
        for (let m = g; m < gEnd; m += 1) {
          groupSum += rows[m].entry.jumlahTon || 0;
        }
        const roundedGroupSum = roundTon(groupSum);
        rows[g].jenisGroupSpan = gSpan;
        rows[g].jenisGroupTotalTon = roundedGroupSum;
        for (let m = g + 1; m < gEnd; m += 1) {
          rows[m].jenisGroupSpan = 0;
          rows[m].jenisGroupTotalTon = roundedGroupSum;
        }
        g = gEnd;
      }

      i = j;
    }
  }

  return rows;
}

const THIN_BLACK: ExcelJS.Border = { style: 'thin', color: { argb: 'FF000000' } };
const ALL_THIN_BORDERS: Partial<ExcelJS.Borders> = {
  top: THIN_BLACK,
  left: THIN_BLACK,
  bottom: THIN_BLACK,
  right: THIN_BLACK,
};

function isoToExcelDate(isoDate: string): Date | string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoDate;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

function applyB3MonthlySheet(
  ws: ExcelJS.Worksheet,
  slot: B3MonthSlot,
  entries: B3WasteLogbookEntry[],
  options: {
    transporter: string;
    signDateIso: string;
    signatoryName: string;
    signatoryRole: string;
  }
) {
  ws.views = [{ state: 'normal', showGridLines: true }];
  ws.pageSetup = {
    orientation: 'landscape',
    paperSize: 9, // A4
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: {
      left: 0.25,
      right: 0.25,
      top: 0.35,
      bottom: 0.35,
      header: 0.2,
      footer: 0.2,
    },
  };

  // Exact column widths matching Screenshots 127-129 (Col A spacer, Col I narrow white gap)
  ws.columns = [
    { width: 2.5 }, // A: Left margin spacer
    { width: 6.5 }, // B: No
    { width: 20 }, // C: Jenis Limbah B3 Masuk
    { width: 15.5 }, // D: Tanggal Masuk Limbah B3
    { width: 22 }, // E: Sumber Limbah B3
    { width: 17.5 }, // F: Jumlah Limbah B3 Masuk (Ton)
    { width: 17 }, // G: Total Limbah B3 Masuk (Ton)
    { width: 27 }, // H: Maksimal Penyimpanan s/d tanggal :(t = 0 + 90 hari)
    { width: 2.2 }, // I: Narrow white separator column between Masuk & Keluar
    { width: 16 }, // J: Tanggal Keluar Limbah
    { width: 16.5 }, // K: Jumlah Limbah B3 Keluar (Ton)
    { width: 20 }, // L: Tujuan Penyerahan
    { width: 19 }, // M: Nomor Manifest
    { width: 15.5 }, // N: Sisa Limbah B3 yang ada di TPS
    { width: 15 }, // O: KETERANGAN
    { width: 26 }, // P: Paraf HSE (Nama — Jabatan)
    { width: 16 }, // Q: Tanggal Paraf HSE
  ];

  ws.getRow(1).height = 8;

  // Row 2: Main Title
  ws.mergeCells('B2:Q2');
  const titleCell = ws.getCell('B2');
  titleCell.value = 'LOGBOOK NERACA LIMBAH BAHAN BERBAHAYA DAN BERACUN';
  titleCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF000000' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 19;

  // Row 3: Hospital Name
  ws.mergeCells('B3:Q3');
  const hospCell = ws.getCell('B3');
  hospCell.value = 'MAYAPADA HOSPITAL KUNINGAN';
  hospCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF000000' } };
  hospCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(3).height = 19;

  ws.getRow(4).height = 10;

  // Row 5: Bulan / Tahun
  ws.mergeCells('B5:C5');
  const b5 = ws.getCell('B5');
  b5.value = 'Bulan / Tahun';
  b5.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF000000' } };
  b5.alignment = { horizontal: 'left', vertical: 'middle' };

  ws.mergeCells('D5:F5');
  const d5 = ws.getCell('D5');
  d5.value = `: ${slot.headerPeriodText}`;
  d5.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF000000' } };
  d5.alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(5).height = 17;

  // Row 6: Transporter
  ws.mergeCells('B6:C6');
  const b6 = ws.getCell('B6');
  b6.value = 'Transporter';
  b6.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF000000' } };
  b6.alignment = { horizontal: 'left', vertical: 'middle' };

  ws.mergeCells('D6:F6');
  const d6 = ws.getCell('D6');
  d6.value = `: ${options.transporter}`;
  d6.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF000000' } };
  d6.alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(6).height = 17;

  ws.getRow(7).height = 10;

  // Row 8: Group Banner Header
  ws.getRow(8).height = 24;
  ws.mergeCells('B8:H8');
  const masukBanner = ws.getCell('B8');
  masukBanner.value = 'MASUKNYA LIMBAH B3 KE TPS';
  masukBanner.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF000000' } };
  masukBanner.alignment = { horizontal: 'center', vertical: 'middle' };
  masukBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
  for (let c = 2; c <= 8; c += 1) {
    const cell = ws.getRow(8).getCell(c);
    cell.border = ALL_THIN_BORDERS;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
  }

  // Column I (col 9) intentionally left blank with NO fill and NO border!

  ws.mergeCells('J8:M8');
  const keluarBanner = ws.getCell('J8');
  keluarBanner.value = 'KELUARNYA LIMBAH B3 DARI TPS';
  keluarBanner.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF000000' } };
  keluarBanner.alignment = { horizontal: 'center', vertical: 'middle' };

  const sisaBanner = ws.getCell('N8');
  sisaBanner.value = 'SISA';
  sisaBanner.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF000000' } };
  sisaBanner.alignment = { horizontal: 'center', vertical: 'middle' };

  const ketBanner = ws.getCell('O8');
  ketBanner.value = 'KETERANGAN';
  ketBanner.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF000000' } };
  ketBanner.alignment = { horizontal: 'center', vertical: 'middle' };

  for (let c = 10; c <= 15; c += 1) {
    const cell = ws.getRow(8).getCell(c);
    cell.border = ALL_THIN_BORDERS;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC6E0B4' } };
  }

  ws.mergeCells('P8:Q8');
  const parafBanner = ws.getCell('P8');
  parafBanner.value = 'PARAF HSE';
  parafBanner.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF000000' } };
  parafBanner.alignment = { horizontal: 'center', vertical: 'middle' };
  for (let c = 16; c <= 17; c += 1) {
    const cell = ws.getRow(8).getCell(c);
    cell.border = ALL_THIN_BORDERS;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDEBF7' } };
  }

  // Row 9: Column Sub-Headers
  ws.getRow(9).height = 46;
  const subHeaders: Array<{ col: number; text: string }> = [
    { col: 2, text: 'No' },
    { col: 3, text: 'Jenis Limbah B3 Masuk' },
    { col: 4, text: 'Tanggal Masuk Limbah B3' },
    { col: 5, text: 'Sumber Limbah B3' },
    { col: 6, text: 'Jumlah Limbah B3 Masuk (Ton)' },
    { col: 7, text: 'Total Limbah B3 Masuk (Ton)' },
    { col: 8, text: 'Maksimal Penyimpanan s/d tanggal :(t = 0 + 90 hari)' },
    { col: 10, text: 'Tanggal Keluar Limbah' },
    { col: 11, text: 'Jumlah Limbah B3 Keluar (Ton)' },
    { col: 12, text: 'Tujuan Penyerahan' },
    { col: 13, text: 'Nomor Manifest' },
    { col: 14, text: 'Sisa Limbah B3 yang ada di TPS' },
    { col: 15, text: '' },
    { col: 16, text: 'Paraf HSE (Nama — Jabatan)' },
    { col: 17, text: 'Tanggal Paraf HSE' },
  ];

  for (const h of subHeaders) {
    const cell = ws.getRow(9).getCell(h.col);
    cell.value = h.text;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF000000' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = ALL_THIN_BORDERS;
  }

  // Data Rows (starting at Row 10)
  const layoutRows = buildB3SheetLayout(entries);
  const startRow = 10;

  if (layoutRows.length === 0) {
    // Provide 10 clean empty grid rows if the month has no entries yet
    for (let idx = 0; idx < 10; idx += 1) {
      const rNum = startRow + idx;
      const row = ws.getRow(rNum);
      row.height = 18;
      for (const c of [2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17]) {
        const cell = row.getCell(c);
        cell.border = ALL_THIN_BORDERS;
        if (c === 10) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2EFDA' } };
        }
      }
    }
  } else {
    layoutRows.forEach((lr, idx) => {
      const rNum = startRow + idx;
      const row = ws.getRow(rNum);
      row.height = 17.5;

      // Apply borders to all data columns (skipping spacer col 9)
      for (const c of [2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17]) {
        const cell = row.getCell(c);
        cell.border = ALL_THIN_BORDERS;
        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF000000' } };
      }

      // Col B: No
      const cellB = row.getCell(2);
      cellB.value = lr.seqNo;
      cellB.alignment = { horizontal: 'center', vertical: 'middle' };

      // Col C: Jenis Limbah B3 Masuk
      const cellC = row.getCell(3);
      cellC.value = lr.entry.jenisLimbah;
      cellC.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

      // Cols P/Q: Paraf HSE (nama — jabatan penandatangan + tanggal paraf)
      const cellP = row.getCell(16);
      cellP.value = hasHseParaf(lr.entry)
        ? hseParafSignerLabel(lr.entry)
        : 'Belum diparaf HSE';
      cellP.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

      const cellQ = row.getCell(17);
      if (hasHseParaf(lr.entry) && lr.entry.hseParafAt) {
        cellQ.value = isoToExcelDate(lr.entry.hseParafAt);
        cellQ.numFmt = 'd-mmm-yy';
      } else {
        cellQ.value = '';
      }
      cellQ.alignment = { horizontal: 'center', vertical: 'middle' };

      // Col E: Sumber Limbah B3
      const cellE = row.getCell(5);
      cellE.value = lr.entry.sumberLimbah;
      cellE.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

      // Col F: Jumlah Limbah B3 Masuk (Ton)
      const cellF = row.getCell(6);
      cellF.value = roundTon(lr.entry.jumlahTon || 0);
      cellF.numFmt = '0.#####';
      cellF.alignment = { horizontal: 'right', vertical: 'middle' };

      // Col D (Tanggal Masuk) & Col H (Maksimal Penyimpanan =D{r}+{days})
      if (lr.dateStorageSpan > 0) {
        const endRow = rNum + lr.dateStorageSpan - 1;
        if (lr.dateStorageSpan > 1) {
          ws.mergeCells(rNum, 4, endRow, 4);
          ws.mergeCells(rNum, 8, endRow, 8);
        }
        const cellD = row.getCell(4);
        cellD.value = isoToExcelDate(lr.entry.tanggalMasuk);
        cellD.numFmt = 'd-mmm-yy';
        cellD.alignment = { horizontal: 'center', vertical: 'middle' };

        const cellH = row.getCell(8);
        const days = lr.entry.maksSimpanHari > 0 ? lr.entry.maksSimpanHari : 2;
        const maxIso = lr.entry.maksSimpanTanggal || addDaysIso(lr.entry.tanggalMasuk, days);
        cellH.value = {
          formula: `D${rNum}+${days}`,
          result: isoToExcelDate(maxIso),
        };
        cellH.numFmt = 'd-mmm-yy';
        cellH.alignment = { horizontal: 'center', vertical: 'middle' };
      }

      // Col G: Total Limbah B3 Masuk (Ton) — formula =SUM(F{start}:F{end})
      if (lr.jenisGroupSpan > 0) {
        const endRow = rNum + lr.jenisGroupSpan - 1;
        if (lr.jenisGroupSpan > 1) {
          ws.mergeCells(rNum, 7, endRow, 7);
        }
        const cellG = row.getCell(7);
        cellG.value = {
          formula: lr.jenisGroupSpan === 1 ? `F${rNum}` : `SUM(F${rNum}:F${endRow})`,
          result: lr.jenisGroupTotalTon,
        };
        cellG.numFmt = '0.#####';
        cellG.alignment = { horizontal: 'center', vertical: 'middle' };
      }

      // Cols J..O: Keluar / Transporter / Manifest / Sisa / Keterangan
      if (lr.pickupSpan > 0) {
        const endRow = rNum + lr.pickupSpan - 1;
        if (lr.pickupSpan > 1) {
          for (let colIdx = 10; colIdx <= 15; colIdx += 1) {
            ws.mergeCells(rNum, colIdx, endRow, colIdx);
          }
        }

        // Fill soft pale green (#E2EFDA) on Col J across the entire merged block
        for (let rFill = rNum; rFill <= endRow; rFill += 1) {
          ws.getRow(rFill).getCell(10).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFE2EFDA' },
          };
        }

        const cellJ = row.getCell(10);
        if (lr.pickupTanggalKeluar) {
          cellJ.value = isoToExcelDate(lr.pickupTanggalKeluar);
          cellJ.numFmt = 'd-mmm-yy';
        } else {
          cellJ.value = '';
        }
        cellJ.alignment = { horizontal: 'center', vertical: 'middle' };

        const cellK = row.getCell(11);
        if (!lr.isPendingPickup) {
          cellK.value = {
            formula: `SUM(F${rNum}:F${endRow})`,
            result: lr.pickupTotalTon,
          };
          cellK.numFmt = '0.#####';
        } else {
          cellK.value = '';
        }
        cellK.alignment = { horizontal: 'center', vertical: 'middle' };

        const cellL = row.getCell(12);
        cellL.value = lr.pickupTujuan || '';
        cellL.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

        const cellM = row.getCell(13);
        cellM.value = lr.pickupManifest || '';
        cellM.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

        const cellN = row.getCell(14);
        cellN.value = lr.pickupSisaLabel;
        cellN.alignment = { horizontal: 'center', vertical: 'middle' };

        const cellO = row.getCell(15);
        cellO.value = lr.pickupKeterangan || (lr.isPendingPickup ? 'Di TPS B3' : '');
        cellO.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      }
    });
  }

  // Signature Block matching Screenshot 129 (Jakarta date + underlined signatory + Staf Kesling under Cols L:M)
  const lastDataRow = startRow + Math.max(layoutRows.length, 10) - 1;
  const sigDateRow = lastDataRow + 5;
  const sigNameRow = sigDateRow + 4;
  const sigRoleRow = sigNameRow + 1;

  ws.mergeCells(sigDateRow, 12, sigDateRow, 13);
  const sigDateCell = ws.getRow(sigDateRow).getCell(12);
  sigDateCell.value = formatIsoToJakartaDate(options.signDateIso);
  sigDateCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF000000' } };
  sigDateCell.alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells(sigNameRow, 12, sigNameRow, 13);
  const sigNameCell = ws.getRow(sigNameRow).getCell(12);
  sigNameCell.value = options.signatoryName;
  sigNameCell.font = {
    name: 'Calibri',
    size: 10,
    underline: true,
    color: { argb: 'FF000000' },
  };
  sigNameCell.alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells(sigRoleRow, 12, sigRoleRow, 13);
  const sigRoleCell = ws.getRow(sigRoleRow).getCell(12);
  sigRoleCell.value = options.signatoryRole;
  sigRoleCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF000000' } };
  sigRoleCell.alignment = { horizontal: 'center', vertical: 'middle' };
}

function addB3SummarySheet(
  wb: ExcelJS.Workbook,
  selection: B3WastePeriodSelection,
  slots: B3MonthSlot[],
  allEntries: B3WasteLogbookEntry[],
  transporter: string
) {
  const ws = wb.addWorksheet('REKAP NERACA B3');
  ws.views = [{ state: 'normal', showGridLines: true }];
  ws.pageSetup = { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 };

  ws.columns = [
    { width: 2.5 },
    { width: 6 },
    { width: 22 },
    { width: 15 },
    { width: 17 },
    { width: 17 },
    { width: 17 },
    { width: 17 },
    { width: 16 },
  ];

  const desc = describeB3PeriodSelection(selection);
  ws.mergeCells('B2:I2');
  ws.getCell('B2').value = 'REKAPITULASI LOGBOOK NERACA LIMBAH B3';
  ws.getCell('B2').font = { name: 'Calibri', size: 12, bold: true };
  ws.getCell('B2').alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells('B3:I3');
  ws.getCell('B3').value = `MAYAPADA HOSPITAL KUNINGAN · ${desc.title.toUpperCase()}`;
  ws.getCell('B3').font = { name: 'Calibri', size: 11, bold: true };
  ws.getCell('B3').alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells('B4:I4');
  ws.getCell('B4').value = `Transporter: ${transporter}`;
  ws.getCell('B4').font = { name: 'Calibri', size: 10, italic: true };
  ws.getCell('B4').alignment = { horizontal: 'center', vertical: 'middle' };

  const headers = [
    'No',
    'Bulan / Periode',
    'Jumlah Input',
    'Total Masuk (Ton)',
    'Total Masuk (Kg)',
    'Total Keluar (Ton)',
    'Total Keluar (Kg)',
    'Sisa di TPS (Kg)',
  ];
  const headerRow = ws.getRow(6);
  headerRow.height = 28;
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 2);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = ALL_THIN_BORDERS;
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: i < 5 ? 'FFFFFF00' : 'FFC6E0B4' },
    };
  });

  let grandRows = 0;
  let grandMasukTon = 0;
  let grandKeluarTon = 0;
  let grandSisaKg = 0;

  slots.forEach((slot, idx) => {
    const monthEntries = allEntries.filter((e) => b3EntryMatchesMonthSlot(e, slot));
    const sum = summarizeB3WasteEntries(monthEntries);
    grandRows += sum.rowCount;
    grandMasukTon += sum.totalMasukTon;
    grandKeluarTon += sum.totalKeluarTon;
    grandSisaKg += sum.totalSisaTpsKg;

    const r = ws.getRow(7 + idx);
    r.height = 20;
    const vals: Array<number | string> = [
      idx + 1,
      slot.headerPeriodText,
      sum.rowCount,
      sum.totalMasukTon,
      sum.totalMasukKg,
      sum.totalKeluarTon,
      sum.totalKeluarKg,
      sum.totalSisaTpsKg,
    ];
    vals.forEach((v, ci) => {
      const cell = r.getCell(ci + 2);
      cell.value = v;
      cell.font = { name: 'Calibri', size: 10 };
      cell.border = ALL_THIN_BORDERS;
      cell.alignment = {
        horizontal: ci === 0 ? 'center' : ci === 1 ? 'left' : 'right',
        vertical: 'middle',
      };
      if (ci === 3 || ci === 5) cell.numFmt = '0.#####';
      if (ci === 4 || ci === 6 || ci === 7) cell.numFmt = '#,##0.###';
    });
  });

  const totRowNum = 7 + slots.length;
  const totRow = ws.getRow(totRowNum);
  totRow.height = 22;
  const totals: Array<number | string> = [
    '',
    'TOTAL PERIODE',
    grandRows,
    roundTon(grandMasukTon),
    roundB3Kg(tonToKg(grandMasukTon)),
    roundTon(grandKeluarTon),
    roundB3Kg(tonToKg(grandKeluarTon)),
    roundB3Kg(grandSisaKg),
  ];
  totals.forEach((v, ci) => {
    const cell = totRow.getCell(ci + 2);
    cell.value = v;
    cell.font = { name: 'Calibri', size: 10, bold: true };
    cell.border = ALL_THIN_BORDERS;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2EFDA' } };
    cell.alignment = {
      horizontal: ci === 1 ? 'left' : 'right',
      vertical: 'middle',
    };
    if (ci === 3 || ci === 5) cell.numFmt = '0.#####';
    if (ci === 4 || ci === 6 || ci === 7) cell.numFmt = '#,##0.###';
  });
}

export async function exportB3WasteOfficialExcel(
  allEntries: B3WasteLogbookEntry[],
  options: B3WasteExcelExportOptions
): Promise<{ fileName: string; exportedRows: number; sheetCount: number }> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'HSE Portal Mayapada Hospital Kuningan';
  wb.created = new Date();

  const slots = getB3MonthSlotsForSelection(options.selection);
  const transporter = options.transporter?.trim() || DEFAULT_B3_TRANSPORTER;
  const signDateIso = options.signDateIso || new Date().toISOString().slice(0, 10);
  const signatoryName = options.signatoryName?.trim() || DEFAULT_B3_SIGNATORY_NAME;
  const signatoryRole = options.signatoryRole?.trim() || DEFAULT_B3_SIGNATORY_ROLE;

  if (options.includeSummarySheet && slots.length > 1) {
    addB3SummarySheet(wb, options.selection, slots, allEntries, transporter);
  }

  let exportedRows = 0;
  for (const slot of slots) {
    const monthEntries = allEntries.filter((e) => b3EntryMatchesMonthSlot(e, slot));
    exportedRows += monthEntries.length;
    const ws = wb.addWorksheet(slot.sheetName);
    applyB3MonthlySheet(ws, slot, monthEntries, {
      transporter,
      signDateIso,
      signatoryName,
      signatoryRole,
    });
  }

  const desc = describeB3PeriodSelection(options.selection);
  const fileName = `LOGBOOK_NERACA_LIMBAH_B3_MHKN_${desc.fileSlug}.xlsx`;

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return {
    fileName,
    exportedRows,
    sheetCount: wb.worksheets.length,
  };
}

export { formatIsoToB3ShortDate };
