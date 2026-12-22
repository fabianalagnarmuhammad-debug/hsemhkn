/**
 * "Export Semua Data" — membangun dokumen ekspor (Excel .xlsx, PDF .pdf,
 * atau Word .docx) dari dataset sebuah bagian/subbagian hsemhkn, lalu
 * mengunduhnya. Satu dataset (daftar sheet) dipakai untuk ketiga format.
 *
 * Pola mengikuti exportHelpers.ts (PR #3): library format (exceljs, jspdf,
 * docx) dimuat dengan dynamic import agar muat awal aplikasi tetap ringan.
 * Jangan ubah menjadi import statis.
 *
 * Nama berkas: hsemhkn-<slug-bagian>-<tahun|semua>-<YYYY-MM-DD>.<ext>
 */
import type { HseRecord } from '../types/hse';
import { extractYear, recordYear } from './yearOptions';
import {
  buildDataVerificationSheet,
  verificationExportFields,
} from './dataVerifications';
import {
  enqueueExport,
  formatSignatureDateTime,
  requestExportSignatureStep,
  type ExportSignature,
} from './exportSignature';

export type { ExportSignature };

export type ExportCellValue = string | number | null | undefined;

/** Format berkas Export Semua Data. */
export type ExportFormat = 'xlsx' | 'pdf' | 'docx';

export const EXPORT_FORMAT_LABELS: Record<ExportFormat, string> = {
  xlsx: 'Excel',
  pdf: 'PDF',
  docx: 'Word',
};

export interface ExportSheetData {
  /** Nama sheet (maks 31 karakter, disanitasi otomatis). */
  name: string;
  headers: string[];
  rows: ExportCellValue[][];
  /** Keterangan singkat di bawah judul sheet (opsional). */
  note?: string;
  /** Lebar kolom eksplisit per indeks (opsional; bawaan dihitung otomatis). */
  columnWidths?: number[];
}

export interface ExportWorkbookOptions {
  /** Judul workbook, mis. "Export Semua Data — Proteksi Kebakaran". */
  title: string;
  /** Slug bagian untuk nama berkas, mis. "proteksi-kebakaran". */
  slug: string;
  /** Label tahun terpilih: "2026" atau "semua". */
  yearLabel: string;
  preparedBy?: string;
  sheets: ExportSheetData[];
  /** Alur proses bagian ini (diagram + tabel langkah ikut diekspor). */
  flows?: ExportFlowData[];
  /**
   * Sembunyikan halaman/bagian Pengesahan Dokumen (blok 4
   * penandatangan) di semua format. Dipakai ekspor Ronde Fasilitas:
   * tanda tangannya berada di dalam formulir contoh, bukan halaman
   * pengesahan terpisah.
   */
  hidePengesahan?: boolean;
  /**
   * Penandatangan dokumen khusus bagian ini. Bila tidak diisi, memakai
   * empat penandatangan resmi umum (EXPORT_SIGNATORIES). Dipakai ekspor
   * Inspeksi Tenant: penandatangannya Unit Head HSE dan Kadept FMSGA.
   */
  signatories?: ExportSignatory[];
  /** Tanda tangan digital pengekspor (opsional, dari langkah ekspor). */
  exporterSignature?: ExportSignature | null;
  /** Tanda tangan verifikator (diisi saat unduh final dari antrean). */
  verifierSignature?: ExportSignature | null;
  /** Lewati langkah tanda tangan (unduh final dari antrean). */
  skipSignatureStep?: boolean;
}

/** Satu langkah pada alur proses yang diekspor. */
export interface ExportFlowStep {
  label: string;
  description?: string;
  owner?: string;
}

/**
 * Alur proses sebuah bagian: langkah berurutan (steps) dan/atau cabang
 * sub-alur (branches, mis. subFlow pada katalog modul).
 */
export interface ExportFlowData {
  title: string;
  steps: ExportFlowStep[];
  branches?: ExportFlowStep[];
}

/** Sheet tabel langkah alur (dipakai ketiga format). */
export function buildFlowStepsSheet(flows: ExportFlowData[]): ExportSheetData {
  const rows: ExportCellValue[][] = [];
  for (const flow of flows) {
    flow.steps.forEach((step, i) => {
      rows.push([i + 1, flow.title, step.label, step.owner ?? '', step.description ?? '']);
    });
    (flow.branches ?? []).forEach((branch, i) => {
      rows.push([
        `C${i + 1}`,
        flow.title,
        branch.label,
        branch.owner ?? '',
        branch.description ?? '',
      ]);
    });
  }
  return {
    name: 'Alur Proses',
    headers: ['No', 'Alur', 'Langkah', 'Penanggung Jawab', 'Keterangan'],
    rows,
    columnWidths: [8, 30, 44, 24, 64],
    note: 'Langkah-langkah alur proses bagian ini sesuai data alur pada aplikasi Portal HSE MHKN.',
  };
}

const MONTH_NAMES_ID = [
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
];

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'data'
  );
}

export function buildExportFileName(
  slug: string,
  yearLabel: string,
  format: ExportFormat = 'xlsx'
): string {
  const date = new Date().toISOString().slice(0, 10);
  return `hsemhkn-${slugify(slug)}-${slugify(yearLabel)}-${date}.${format}`;
}

/** Teks sel untuk dokumen PDF/Word (angka diformat id-ID). */
export function cellToText(value: ExportCellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value)
      ? value.toLocaleString('id-ID', { maximumFractionDigits: 2 })
      : '';
  }
  return value;
}

export interface ExportSignatory {
  role: string;
  name: string;
  title: string;
}

export interface ExportDocumentMeta {
  generatedAt: string;
  yearDisplay: string;
  brandLine: string;
  hospitalName: string;
  unitLine: string;
  addressLine: string;
  signatories: ExportSignatory[];
  defaultNote: string;
}

/**
 * Penandatangan dokumen ekspor, mengikuti format "Pratinjau & Export"
 * Portal HSE MHKN.
 */
export const EXPORT_SIGNATORIES: ExportSignatory[] = [
  { role: 'Dibuat Oleh', name: 'Dedi Handoko', title: 'Unit Head HSE' },
  { role: 'Diketahui Oleh', name: 'Suwari', title: 'Kadept FMS-GA' },
  {
    role: 'DiReview Oleh',
    name: 'Dwi Novrita Maulidia',
    title: 'Kadept PSQRM',
  },
  {
    role: 'Disetujui Oleh',
    name: 'dr. Deasy Sugesty Muktiyani, MARS',
    title: 'Hospital Director',
  },
];

/**
 * Penandatangan dokumen hasil inspeksi tenant (keputusan pengguna
 * 2026-12-21): Unit Head HSE dan Kadept FMSGA.
 */
export const TENANT_EXPORT_SIGNATORIES: ExportSignatory[] = [
  { role: 'Dibuat Oleh', name: 'Dedi Handoko', title: 'Unit Head HSE' },
  { role: 'Diketahui Oleh', name: 'Suwari', title: 'Kadept FMSGA' },
];

/** Metadata kop dokumen yang sama untuk ketiga format. */
export function exportDocumentMeta(options: ExportWorkbookOptions): ExportDocumentMeta {
  return {
    generatedAt: new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }),
    yearDisplay:
      options.yearLabel === 'semua' ? 'Semua Tahun' : `Tahun ${options.yearLabel}`,
    brandLine: 'MAYAPADA HOSPITAL KUNINGAN (MHKN) — Unit Health Safety Environment (HSE)',
    hospitalName: 'MAYAPADA HOSPITAL KUNINGAN (MHKN)',
    unitLine: 'Unit Health Safety Environment (HSE)',
    addressLine: 'Jl. H.R. Rasuna Said Kav. C-17, Karet Kuningan, Jakarta Selatan',
    signatories:
      options.signatories && options.signatories.length > 0
        ? options.signatories
        : EXPORT_SIGNATORIES,
    defaultNote:
      'Data di-export apa adanya dari Portal HSE MHKN. Lampiran foto/tanda tangan digital tidak disertakan sebagai berkas di dalam dokumen export (hanya nama dan ukuran berkas bila tercatat).',
  };
}

let logoCache: { base64: string; bytes: Uint8Array } | null | undefined;

/**
 * Logo Mayapada (PNG) untuk kop dokumen ekspor. Berkas sumbernya
 * public/logo-mayapada.svg (SVG berisi data-URI PNG) agar dapat dikirim
 * sebagai berkas teks; base64 PNG-nya diekstrak saat runtime.
 * Mengembalikan null bila logo gagal dimuat (kop tetap tampil tanpa logo).
 */
export async function loadMayapadaLogoPng(): Promise<{
  base64: string;
  bytes: Uint8Array;
} | null> {
  if (logoCache !== undefined) return logoCache;
  try {
    const response = await fetch('/logo-mayapada.svg');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const svgText = await response.text();
    const match = svgText.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/);
    if (!match) throw new Error('data-URI PNG tidak ditemukan');
    const base64 = match[1];
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    logoCache = { base64, bytes };
  } catch {
    logoCache = null;
  }
  return logoCache;
}

let k3LogoCache: { base64: string; bytes: Uint8Array; width: number; height: number } | null | undefined;

/**
 * Logo K3 (roda gigi) untuk kop formulir ceklis Ronde Fasilitas,
 * mengikuti contoh formulir Agustus 2026. Berkas sumbernya
 * public/assets/logo-k3-transparent.png. Mengembalikan null bila
 * logo gagal dimuat (kop tetap tampil tanpa logo K3).
 */
export async function loadK3LogoPng(): Promise<{
  base64: string;
  bytes: Uint8Array;
  width: number;
  height: number;
} | null> {
  if (k3LogoCache !== undefined) return k3LogoCache;
  try {
    const response = await fetch('/assets/logo-k3-transparent.png');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    const base64 = btoa(binary);
    const size = await new Promise<{ width: number; height: number }>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth || 1, height: img.naturalHeight || 1 });
      img.onerror = () => resolve({ width: 1, height: 1 });
      img.src = `data:image/png;base64,${base64}`;
    });
    k3LogoCache = { base64, bytes, width: size.width, height: size.height };
  } catch {
    k3LogoCache = null;
  }
  return k3LogoCache;
}

/**
 * Urutan sheet untuk dokumen PDF/Word: Rekapitulasi lebih dulu, lalu sheet
 * data dan per subbagian (Excel mempertahankan urutan aslinya).
 */
export function documentSheets(options: ExportWorkbookOptions): ExportSheetData[] {
  const sheets =
    options.sheets.length > 0
      ? options.sheets
      : [{ name: 'Data', headers: ['Keterangan'], rows: [] }];
  const recap = sheets.filter((s) => /^rekapitulasi/i.test(s.name.trim()));
  const rest = sheets.filter((s) => !/^rekapitulasi/i.test(s.name.trim()));
  return [...recap, ...rest];
}

function sanitizeSheetName(name: string, used: Set<string>): string {
  const base =
    name
      .replace(/[\\/?*[\]:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 31) || 'Data';
  let candidate = base;
  let n = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` (${n})`;
    candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    n += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

/** Netralkan potensi formula injection pada sel teks (pola exportHelpers). */
function sanitizeCell(value: ExportCellValue): string | number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : '';
  const text = String(value ?? '');
  if (/^[\s]*[=+\-@\t\r]/.test(text)) return `'${text}`;
  return text;
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Unduh Export Semua Data dalam format terpilih. Excel ditulis di berkas
 * ini; PDF dan Word ditulis modul terpisah yang dimuat dinamis agar chunk
 * vendor-pdf/vendor-docx hanya termuat saat format itu dipilih.
 */
export async function downloadExportWorkbook(
  options: ExportWorkbookOptions,
  format: ExportFormat = 'xlsx'
): Promise<void> {
  if (!options.skipSignatureStep) {
    // Penandatangan dapat dipilih saat ekspor dari daftar pilihan
    // yang diatur Admin di Kontrol Pengguna; susunan resmi dokumen
    // ini (options.signatories atau EXPORT_SIGNATORIES) menjadi
    // bawaannya. Ekspor tanpa blok pengesahan (Ronde) tidak memilih.
    const defaultSignatories =
      options.signatories && options.signatories.length > 0
        ? options.signatories
        : EXPORT_SIGNATORIES;
    const step = await requestExportSignatureStep({
      title: options.title,
      formatLabel: EXPORT_FORMAT_LABELS[format],
      signatorySlots: options.hidePengesahan
        ? undefined
        : defaultSignatories.map((s) => ({
            roleLabel: s.role,
            defaultName: s.name,
            defaultTitle: s.title,
          })),
    });
    if (step.cancelled) return;
    options = {
      ...options,
      exporterSignature: step.exporterSignature,
      ...(step.signatories && step.signatories.length > 0
        ? {
            signatories: step.signatories.map((s) => ({
              role: s.roleLabel,
              name: s.name,
              title: s.title,
            })),
          }
        : {}),
    };
    if (step.recipient && step.exporterSignature) {
      enqueueExport({
        title: options.title,
        formatLabel: EXPORT_FORMAT_LABELS[format],
        exportedAt: new Date().toISOString(),
        exporter: step.exporterSignature,
        recipientId: step.recipient.id,
        recipientName: step.recipient.name,
        recipientTitle: step.recipient.title,
        recipientEmail: step.recipient.email,
        payload: {
          kind: 'workbook',
          options: { ...options, skipSignatureStep: true },
          format,
        },
      });
    }
  }
  if (format === 'pdf') {
    const { downloadExportPdf } = await import('./exportAllPdf');
    await downloadExportPdf(options);
    return;
  }
  if (format === 'docx') {
    const { downloadExportWord } = await import('./exportAllWord');
    await downloadExportWord(options);
    return;
  }
  await downloadExportExcel(options);
}

/**
 * Unduh workbook Excel dari daftar sheet. Setiap sheet berisi kop singkat
 * (nama RS, judul, tanggal ekspor, tahun), baris header berfilter, dan
 * baris data. Sheet kosong tetap dibuat dengan keterangan "tidak ada data".
 */
async function downloadExportExcel(options: ExportWorkbookOptions): Promise<void> {
  const { default: ExcelJS } = await import('exceljs');

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Portal HSE Mayapada Hospital Kuningan (MHKN)';
  workbook.created = new Date();

  const meta = exportDocumentMeta(options);
  const { generatedAt, yearDisplay, brandLine, defaultNote } = meta;
  const logo = await loadMayapadaLogoPng();

  const usedNames = new Set<string>();
  const sheets =
    options.sheets.length > 0
      ? options.sheets
      : [{ name: 'Data', headers: ['Keterangan'], rows: [] }];

  for (const sheetData of sheets) {
    const colCount = Math.max(sheetData.headers.length, 1);
    const sheet = workbook.addWorksheet(sanitizeSheetName(sheetData.name, usedNames), {
      views: [{ showGridLines: false, state: 'frozen', ySplit: 8 }],
      pageSetup: {
        paperSize: 9,
        orientation: colCount > 7 ? 'landscape' : 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
      },
    });

    const widths = Array.from({ length: colCount }, (_, i) => {
      const explicit = sheetData.columnWidths?.[i];
      if (explicit) return explicit;
      const headerLen = String(sheetData.headers[i] ?? '').length;
      const maxCellLen = sheetData.rows.reduce((max, row) => {
        const longest = String(row[i] ?? '')
          .split('\n')
          .reduce((m, s) => Math.max(m, s.length), 0);
        return Math.max(max, Math.min(longest, 42));
      }, 0);
      return Math.max(12, Math.min(46, Math.max(headerLen + 4, maxCellLen + 3)));
    });
    sheet.columns = widths.map((w) => ({ width: w }));

    // Kop surat (format Pratinjau & Export): logo + nama RS + unit + alamat
    const kopTextCol = logo && colCount > 2 ? 3 : 1;
    if (logo) {
      const logoId = workbook.addImage({ base64: logo.base64, extension: 'png' });
      sheet.addImage(logoId, {
        tl: { col: 0, row: 0 },
        ext: { width: 150, height: 45 },
      });
    }
    sheet.mergeCells(1, kopTextCol, 1, colCount);
    const brand = sheet.getCell(1, kopTextCol);
    brand.value = meta.hospitalName;
    brand.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FF0054A6' } };
    brand.alignment = { vertical: 'middle', horizontal: 'left' };
    sheet.getRow(1).height = 18;

    sheet.mergeCells(2, kopTextCol, 2, colCount);
    const unitCell = sheet.getCell(2, kopTextCol);
    unitCell.value = meta.unitLine;
    unitCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
    unitCell.alignment = { vertical: 'middle', horizontal: 'left' };
    sheet.getRow(2).height = 15;

    sheet.mergeCells(3, kopTextCol, 3, colCount);
    const addressCell = sheet.getCell(3, kopTextCol);
    addressCell.value = meta.addressLine;
    addressCell.font = { name: 'Calibri', size: 8.5, color: { argb: 'FF64748B' } };
    addressCell.alignment = { vertical: 'middle', horizontal: 'left' };
    sheet.getRow(3).height = 13;

    // Garis aksen hijau-biru di bawah kop
    sheet.mergeCells(4, 1, 4, colCount);
    const accentCell = sheet.getCell(4, 1);
    accentCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0054A6' } };
    sheet.getRow(4).height = 3;

    sheet.mergeCells(5, 1, 5, colCount);
    const titleCell = sheet.getCell(5, 1);
    titleCell.value = sanitizeCell(`${options.title} — ${sheetData.name}`);
    titleCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FF0F172A' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    sheet.getRow(5).height = 20;

    sheet.mergeCells(6, 1, 6, colCount);
    const metaCell = sheet.getCell(6, 1);
    metaCell.value = sanitizeCell(
      `Periode: ${yearDisplay} · Di-export: ${generatedAt}${options.preparedBy ? ` · Oleh: ${options.preparedBy}` : ''} · Jumlah baris: ${sheetData.rows.length}`
    );
    metaCell.font = { name: 'Calibri', size: 8.5, color: { argb: 'FF475569' } };
    metaCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    sheet.getRow(6).height = 14;

    sheet.mergeCells(7, 1, 7, colCount);
    const noteCell = sheet.getCell(7, 1);
    noteCell.value = sanitizeCell(sheetData.note ?? defaultNote);
    noteCell.font = { name: 'Calibri', size: 8.5, italic: true, color: { argb: 'FF64748B' } };
    noteCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    sheet.getRow(7).height = 26;

    // Header tabel (baris 8)
    const headerRow = sheet.getRow(8);
    headerRow.height = 22;
    sheetData.headers.forEach((header, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = sanitizeCell(header);
      cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF003B73' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCE9F5' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFB9CFE8' } },
        left: { style: 'thin', color: { argb: 'FFB9CFE8' } },
        bottom: { style: 'medium', color: { argb: 'FF0054A6' } },
        right: { style: 'thin', color: { argb: 'FFB9CFE8' } },
      };
    });
    if (sheetData.rows.length > 0 && colCount > 0) {
      sheet.autoFilter = {
        from: { row: 8, column: 1 },
        to: { row: 8 + sheetData.rows.length, column: colCount },
      };
    }

    if (sheetData.rows.length === 0) {
      sheet.mergeCells(9, 1, 9, colCount);
      const empty = sheet.getCell(9, 1);
      empty.value = 'Tidak ada data pada periode ini.';
      empty.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF64748B' } };
      empty.alignment = { vertical: 'middle', horizontal: 'left' };
      sheet.getRow(9).height = 18;
    } else {
      sheetData.rows.forEach((row, rowIdx) => {
        const excelRow = sheet.getRow(9 + rowIdx);
        const isAlt = rowIdx % 2 === 1;
        for (let c = 0; c < colCount; c += 1) {
          const cell = excelRow.getCell(c + 1);
          cell.value = sanitizeCell(row[c]);
          cell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF1E293B' } };
          cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
          if (isAlt) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4F8FC' } };
          }
          cell.border = {
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          };
        }
        const longest = row.reduce<number>(
          (m, v) => Math.max(m, String(v ?? '').length),
          0
        );
        excelRow.height = longest > 90 ? 30 : 17;
      });
    }

    // Blok tanda tangan di akhir sheet Rekapitulasi (format Pratinjau & Export)
    if (!options.hidePengesahan && /^rekapitulasi/i.test(sheetData.name.trim())) {
      const sigStart = 9 + Math.max(sheetData.rows.length, 1) + 2;
      const sigCols = Math.max(colCount, 8);
      // Lebar kolom di luar tabel data agar rentang tanda tangan cukup lebar.
      for (let c = colCount + 1; c <= sigCols; c += 1) {
        sheet.getColumn(c).width = 14;
      }
      const spanChars = (colStart: number, colEnd: number) => {
        let sum = 0;
        for (let c = colStart; c <= colEnd; c += 1) sum += widths[c - 1] ?? 14;
        return sum;
      };
      const writeSignatory = (sig: ExportSignatory, row: number, colStart: number, colEnd: number) => {
        sheet.mergeCells(row, colStart, row, colEnd);
        const roleCell = sheet.getCell(row, colStart);
        roleCell.value = `${sig.role}:`;
        roleCell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF475569' } };
        roleCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        // Garis tanda tangan tiap orang terpisah jelas: garis digambar sebagai
        // deretan garis bawah terpusat selebar ±72% rentang kolomnya, sehingga
        // ada jarak kosong di kiri-kanan garis dan garis antarpenandatangan
        // tidak menyatu (border sel selebar rentang membuat garis menempel).
        const lineRow = row + 4;
        sheet.mergeCells(lineRow, colStart, lineRow, colEnd);
        const lineCell = sheet.getCell(lineRow, colStart);
        const lineChars = Math.max(10, Math.min(42, Math.round(spanChars(colStart, colEnd) * 0.72)));
        lineCell.value = '_'.repeat(lineChars);
        lineCell.font = { name: 'Calibri', size: 9, color: { argb: 'FF94A3B8' } };
        lineCell.alignment = { horizontal: 'center', vertical: 'middle' };
        sheet.getRow(lineRow).height = 10;
        // Nama dan jabatan di bawah garis masing-masing, terpusat dan sejajar.
        sheet.mergeCells(lineRow + 1, colStart, lineRow + 1, colEnd);
        const nameCell = sheet.getCell(lineRow + 1, colStart);
        nameCell.value = sig.name;
        nameCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
        nameCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        sheet.getRow(lineRow + 1).height = 28;
        sheet.mergeCells(lineRow + 2, colStart, lineRow + 2, colEnd);
        const titleSigCell = sheet.getCell(lineRow + 2, colStart);
        titleSigCell.value = sig.title;
        titleSigCell.font = { name: 'Calibri', size: 8.5, color: { argb: 'FF64748B' } };
        titleSigCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        sheet.getRow(lineRow + 2).height = 24;
      };
      // Para penandatangan berjajar menyamping horizontal dalam satu baris
      // (umumnya empat; ekspor Inspeksi Tenant dua orang). Rentang kolom
      // dipilih berdasarkan lebar kumulatif kolom (bukan jumlah kolom)
      // agar blok tanda tangan selebar mungkin seimbang, meskipun lebar
      // kolom tabel data di atasnya tidak seragam.
      const sigCount = Math.max(meta.signatories.length, 1);
      const sigColWidths = Array.from({ length: sigCols }, (_, i) => widths[i] ?? 14);
      const totalSigChars = sigColWidths.reduce((s, w) => s + w, 0);
      const cumChars = (endCol: number) =>
        sigColWidths.slice(0, endCol).reduce((s, w) => s + w, 0);
      const spans: [number, number][] = [];
      let nextCol = 1;
      for (let i = 0; i < sigCount - 1; i += 1) {
        const target = (totalSigChars * (i + 1)) / sigCount;
        let bestEnd = nextCol;
        let bestDiff = Number.POSITIVE_INFINITY;
        for (let end = nextCol; end <= sigCols - (sigCount - 1 - i); end += 1) {
          const diff = Math.abs(cumChars(end) - target);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestEnd = end;
          }
        }
        spans.push([nextCol, bestEnd]);
        nextCol = bestEnd + 1;
      }
      spans.push([nextCol, sigCols]);
      meta.signatories.forEach((sig, i) => {
        writeSignatory(sig, sigStart, spans[i][0], spans[i][1]);
      });
    }
  }

  // Sheet Grafik & Alur Proses: gambar yang sama dengan PDF/Word.
  const { prepareExportImages } = await import('./exportCharts');
  const images = await prepareExportImages(options);
  const IMG_DISPLAY_W = 760;
  const rowsForImage = (imgH: number) =>
    Math.ceil(((imgH * IMG_DISPLAY_W) / 1200) / 20) + 2;

  const addImageSheet = (
    name: string,
    heading: string,
    note: string,
    imgs: { title: string; pngBase64: string; height: number; caption?: string }[],
    emptyText: string
  ) => {
    const sheet = workbook.addWorksheet(sanitizeSheetName(name, usedNames), {
      views: [{ showGridLines: false }],
      pageSetup: {
        paperSize: 9,
        orientation: 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
      },
    });
    sheet.columns = [{ width: 110 }];
    sheet.mergeCells(1, 1, 1, 1);
    const brand = sheet.getCell(1, 1);
    brand.value = brandLine;
    brand.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0054A6' } };
    sheet.mergeCells(2, 1, 2, 1);
    const titleCell = sheet.getCell(2, 1);
    titleCell.value = sanitizeCell(`${options.title} — ${heading}`);
    titleCell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FF0F172A' } };
    sheet.mergeCells(3, 1, 3, 1);
    const metaCell = sheet.getCell(3, 1);
    metaCell.value = sanitizeCell(
      `Periode: ${yearDisplay} · Di-export: ${generatedAt}${options.preparedBy ? ` · Oleh: ${options.preparedBy}` : ''}`
    );
    metaCell.font = { name: 'Calibri', size: 8.5, color: { argb: 'FF475569' } };
    sheet.mergeCells(4, 1, 4, 1);
    const noteCell = sheet.getCell(4, 1);
    noteCell.value = sanitizeCell(note);
    noteCell.font = { name: 'Calibri', size: 8.5, italic: true, color: { argb: 'FF64748B' } };
    noteCell.alignment = { wrapText: true, vertical: 'middle' };
    sheet.getRow(4).height = 28;

    let row = 6;
    if (imgs.length === 0) {
      const empty = sheet.getCell(row, 1);
      empty.value = emptyText;
      empty.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF64748B' } };
      return sheet;
    }
    for (const img of imgs) {
      const titleRow = sheet.getCell(row, 1);
      titleRow.value = sanitizeCell(img.title);
      titleRow.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF003B73' } };
      row += 1;
      const imageId = workbook.addImage({ base64: img.pngBase64, extension: 'png' });
      const displayH = Math.round((img.height * IMG_DISPLAY_W) / 1200);
      sheet.addImage(imageId, {
        tl: { col: 0, row: row - 1 },
        ext: { width: IMG_DISPLAY_W, height: displayH },
      });
      row += rowsForImage(img.height);
      // Keterangan di bawah grafik (mis. total persentase kasus). Teks
      // dipenggal manual per ±62 karakter agar tampil utuh terpusat pada
      // lebar kolom sheet Grafik di Excel maupun LibreOffice.
      if (img.caption) {
        const words = img.caption.split(/\s+/);
        const captionLines: string[] = [];
        let current = '';
        for (const word of words) {
          const candidate = current ? `${current} ${word}` : word;
          if (candidate.length <= 62 || current === '') current = candidate;
          else {
            captionLines.push(current);
            current = word;
          }
        }
        if (current) captionLines.push(current);
        const captionCell = sheet.getCell(row, 1);
        captionCell.value = sanitizeCell(captionLines.join('\n'));
        captionCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF003B73' } };
        captionCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        sheet.getRow(row).height = captionLines.length * 16 + 10;
        row += 1;
      }
      row += 1;
    }
    return sheet;
  };

  addImageSheet(
    'Grafik',
    'Grafik',
    'Grafik dibangun dari data export yang sama dengan sheet data dan rekapitulasi pada berkas ini.',
    images.charts,
    'Belum ada data untuk grafik pada periode ini.'
  );

  if ((options.flows ?? []).length > 0) {
    const flowSheet = addImageSheet(
      'Alur Proses',
      'Alur Proses',
      'Diagram alur proses bagian ini beserta tabel langkah-langkahnya di bawah diagram.',
      images.flowImages,
      'Tidak ada alur proses terdefinisi untuk bagian ini.'
    );
    // Tabel langkah di bawah diagram
    const stepsSheet = buildFlowStepsSheet(options.flows ?? []);
    let row = 6;
    if (images.flowImages.length > 0) {
      for (const img of images.flowImages) {
        row += 1 + rowsForImage(img.height) + 1;
      }
      row += 1;
    }
    flowSheet.columns = (stepsSheet.columnWidths ?? [8, 30, 44, 24, 64]).map((w) => ({
      width: w,
    }));
    const headerRow = flowSheet.getRow(row);
    headerRow.height = 22;
    stepsSheet.headers.forEach((header, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = sanitizeCell(header);
      cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF003B73' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCE9F5' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = { bottom: { style: 'medium', color: { argb: 'FF0054A6' } } };
    });
    stepsSheet.rows.forEach((stepRow, rowIdx) => {
      const excelRow = flowSheet.getRow(row + 1 + rowIdx);
      stepRow.forEach((value, c) => {
        const cell = excelRow.getCell(c + 1);
        cell.value = sanitizeCell(value);
        cell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF1E293B' } };
        cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
        if (rowIdx % 2 === 1) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4F8FC' } };
        }
        cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
      });
      const longest = stepRow.reduce<number>(
        (m, v) => Math.max(m, String(v ?? '').length),
        0
      );
      excelRow.height = longest > 90 ? 42 : 20;
    });
  }

  // Sheet tanda tangan pengekspor & verifikator (bila ditandatangani)
  const signatureEntries: { role: string; sig: ExportSignature }[] = [];
  if (options.exporterSignature) {
    signatureEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: options.exporterSignature });
  }
  if (options.verifierSignature) {
    signatureEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: options.verifierSignature });
  }
  if (signatureEntries.length > 0) {
    const sheet = workbook.addWorksheet('Tanda Tangan Export');
    sheet.columns = [{ width: 34 }, { width: 30 }, { width: 30 }, { width: 34 }];
    sheet.mergeCells('A1:D1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'Tanda Tangan Export';
    titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF003B73' } };
    let row = 3;
    for (const { role, sig } of signatureEntries) {
      sheet.getCell(row, 1).value = role;
      sheet.getCell(row, 1).font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } };
      row += 1;
      if (sig.signatureDataUrl) {
        const base64 = sig.signatureDataUrl.split(',')[1] ?? '';
        if (base64) {
          const imageId = workbook.addImage({ base64, extension: 'png' });
          sheet.addImage(imageId, {
            tl: { col: 0, row: row - 1 },
            ext: { width: 220, height: 70 },
          });
        }
      }
      row += 4;
      sheet.getCell(row, 1).value = sig.name;
      sheet.getCell(row, 1).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF0F172A' } };
      row += 1;
      if (sig.title) {
        sheet.getCell(row, 1).value = sig.title;
        sheet.getCell(row, 1).font = { name: 'Calibri', size: 10, color: { argb: 'FF64748B' } };
        row += 1;
      }
      sheet.getCell(row, 1).value = `Ditandatangani: ${formatSignatureDateTime(sig.signedAt)} WIB`;
      sheet.getCell(row, 1).font = { name: 'Calibri', size: 10, color: { argb: 'FF64748B' } };
      row += 2;
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    buildExportFileName(options.slug, options.yearLabel)
  );
}

/* ------------------------------------------------------------------ */
/* Pembantu membangun sheet dari dataset                               */
/* ------------------------------------------------------------------ */

const EXCLUDED_KEY_PATTERN =
  /dataurl|signature|photo|paraf|foto|ttd|base64/i;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function summarizeScalar(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') {
    if (v.startsWith('data:')) return '[berkas digital]';
    return v;
  }
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) {
    if (v.length === 0) return '';
    if (v.every((x) => typeof x === 'string' || typeof x === 'number')) {
      return v.join(', ');
    }
    return `${v.length} item`;
  }
  if (isPlainObject(v)) {
    const parts: string[] = [];
    for (const [k, val] of Object.entries(v)) {
      if (EXCLUDED_KEY_PATTERN.test(k)) continue;
      if (val === null || val === undefined || val === '') continue;
      if (typeof val === 'string' && val.startsWith('data:')) continue;
      if (isPlainObject(val)) continue;
      parts.push(`${k}: ${summarizeScalar(val)}`);
      if (parts.length >= 12) break;
    }
    return parts.join(' | ');
  }
  return String(v);
}

function humanizeKey(key: string): string {
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export interface ObjectSheetColumn<T> {
  header: string;
  value: (item: T) => ExportCellValue;
  width?: number;
}

/**
 * Bangun sheet dari daftar objek. Bila `columns` tidak diberikan, kolom
 * diambil dari gabungan field skalar seluruh objek (field berkas digital
 * seperti dataUrl/tanda tangan/paraf dilewati).
 */
export function objectsToSheet<T extends Record<string, unknown>>(
  name: string,
  items: T[],
  columns?: ObjectSheetColumn<T>[],
  note?: string
): ExportSheetData {
  if (columns && columns.length > 0) {
    return {
      name,
      headers: columns.map((c) => c.header),
      rows: items.map((item) => columns.map((c) => c.value(item))),
      columnWidths: columns.map((c) => c.width ?? 18),
      note,
    };
  }
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    for (const key of Object.keys(item)) {
      if (EXCLUDED_KEY_PATTERN.test(key) || seen.has(key)) continue;
      const v = item[key];
      if (typeof v === 'string' && v.startsWith('data:')) continue;
      seen.add(key);
      keys.push(key);
    }
  }
  if (keys.length === 0) keys.push('id');
  return {
    name,
    headers: keys.map(humanizeKey),
    rows: items.map((item) =>
      keys.map((k) => {
        const v = item[k];
        return typeof v === 'number' ? v : summarizeScalar(v);
      })
    ),
    note,
  };
}

function countBy<T>(items: T[], keyFn: (item: T) => string): [string, number][] {
  const map = new Map<string, number>();
  for (const item of items) {
    const key = keyFn(item) || '(kosong)';
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
}

function monthLabelFromDate(dateText: string | undefined): string {
  if (!dateText) return '(tanpa tanggal)';
  const m = dateText.match(/\b(20\d{2})-(\d{2})-\d{2}/);
  if (m) {
    const monthIdx = Number(m[2]) - 1;
    return `${MONTH_NAMES_ID[monthIdx] ?? m[2]} ${m[1]}`;
  }
  const year = extractYear(dateText);
  return year ? `Tahun ${year}` : '(tanpa tanggal)';
}

export interface RecapGroup {
  label: string;
  entries: [string, number | string][];
}

/** Sheet rekapitulasi generik: metrik ringkas + hitungan per kelompok. */
export function buildRecapSheet(
  name: string,
  metrics: [string, string | number][],
  groups: RecapGroup[],
  note?: string
): ExportSheetData {
  const rows: ExportCellValue[][] = [];
  for (const [label, value] of metrics) rows.push(['Ringkasan', label, value, '']);
  for (const group of groups) {
    const total = group.entries.reduce(
      (sum, [, v]) => sum + (typeof v === 'number' ? v : 0),
      0
    );
    for (const [key, value] of group.entries) {
      const pct =
        typeof value === 'number' && total > 0
          ? `${Math.round((value / total) * 100)}%`
          : '';
      rows.push([group.label, key, value, pct]);
    }
  }
  return {
    name,
    headers: ['Kelompok', 'Uraian', 'Jumlah', 'Persentase'],
    rows,
    columnWidths: [26, 44, 14, 14],
    note,
  };
}

const RECORD_HEADERS = [
  'Kode',
  'Modul',
  'Subbagian / Sub-Alur',
  'Judul Laporan',
  'Judul Kegiatan',
  'Lokasi / Unit',
  'Tanggal',
  'Tahun',
  'Batas Waktu',
  'Status',
  'Tingkat Risiko',
  'Nilai / Pengukuran',
  'Target',
  'Nilai Kedua',
  'PIC',
  'Unit Verifikator',
  'Diverifikasi Oleh',
  'Tanggal Verifikasi',
  'Catatan Verifikasi',
  'Verifikasi Unit Head HSE',
  'Diverifikasi Unit Head Oleh',
  'Tanggal Verifikasi Unit Head',
  'Catatan Unit Head HSE',
  'No. Dokumen',
  'Lampiran',
  'Ringkasan RCA',
  'Checklist',
  'Rincian Formulir',
  'Catatan',
  'Dibuat Oleh',
  'Dibuat Pada',
  'ID',
];

function recordRow(rec: HseRecord): ExportCellValue[] {
  const payloads = [
    rec.facilityTourData,
    rec.tenantAuditData,
    rec.pcraData,
    rec.inventoryData,
    rec.pestData,
    rec.waterData,
    rec.workEnvData,
    rec.kdmData,
    rec.b3WasteData,
    rec.envReportData,
    rec.hydrantTestData,
  ]
    .filter((p) => p !== undefined && p !== null)
    .map((p) => summarizeScalar(p))
    .filter(Boolean)
    .join(' || ');
  const checklist = rec.checklist?.length
    ? `${rec.checklist.filter((c) => c.checked).length}/${rec.checklist.length} tercentang: ${rec.checklist
        .map((c) => `${c.checked ? '[v]' : '[ ]'} ${c.label}`)
        .join('; ')}`
    : '';
  return [
    rec.code,
    rec.moduleId,
    rec.subCategory,
    rec.reportTitle ?? '',
    rec.title,
    rec.location,
    rec.date,
    recordYear(rec) ?? '',
    rec.dueDate ?? '',
    rec.status,
    rec.riskLevel ?? '',
    rec.numericValue !== undefined
      ? `${rec.numericValue} ${rec.numericUnit ?? ''}`.trim()
      : '',
    rec.numericTarget !== undefined
      ? `${rec.numericTarget} ${rec.numericUnit ?? ''}`.trim()
      : '',
    rec.secondaryValue !== undefined
      ? `${rec.secondaryLabel ?? 'Nilai kedua'}: ${rec.secondaryValue}`
      : '',
    rec.pic,
    rec.assigneeUnit ?? '',
    rec.verifiedBy ?? '',
    rec.verifiedAt ?? '',
    rec.verificationNote ?? '',
    ...(() => {
      const uh = verificationExportFields('record', rec.id);
      return [
        uh.verifikasiUnitHeadHse,
        uh.diverifikasiUnitHeadOleh,
        uh.tanggalVerifikasiUnitHead,
        uh.catatanUnitHeadHse,
      ];
    })(),
    rec.documentRef ?? '',
    rec.attachment ? `${rec.attachment.fileName} (${rec.attachment.sizeBytes} byte)` : '',
    rec.rcaSummary ?? '',
    checklist,
    payloads,
    rec.notes ?? '',
    rec.createdBy,
    rec.createdAt,
    rec.id,
  ];
}

export interface RecordSheetsOptions {
  /** Label subbagian per id subCategory (untuk nama sheet & rekap). */
  subflowLabels?: Record<string, string>;
  /** Sertakan sheet per subbagian (bawaan: ya, bila ada >1 subbagian). */
  perSubflowSheets?: boolean;
  /** Nama sheet data utama (bawaan "Data"). */
  dataSheetName?: string;
}

/**
 * Sheet standar untuk dataset record HSE: Data lengkap, satu sheet per
 * subbagian, dan Rekapitulasi (total, per status, per subbagian, per bulan,
 * per tahun, % kepatuhan).
 */
/** Penanggung jawab tahap alur Laporan Komite K3 berdasarkan status. */
function komiteK3ResponsibleLabel(status: string): string {
  switch (status) {
    case 'Menunggu Verifikasi':
      return 'HC — menunggu verifikasi';
    case 'Sesuai':
    case 'Selesai':
      return 'HC — terverifikasi';
    case 'Perlu Tindak Lanjut':
      return 'HSE — tindak lanjut';
    default:
      return 'HSE — penyusunan & input Disnaker';
  }
}

export function buildRecordSheets(
  records: HseRecord[],
  options: RecordSheetsOptions = {}
): ExportSheetData[] {
  const labelOf = (sub: string) => options.subflowLabels?.[sub] ?? sub;
  // Laporan Komite K3: tanpa Tingkat Risiko, Pengukuran/Nilai, Unit
  // Verifikator, dan Checklist; kolom Status mencantumkan penanggung jawab.
  const isKomiteK3 =
    records.length > 0 && records.every((r) => r.moduleId === 'k3_laporan_p2k3');
  const komiteDropHeaders = new Set([
    'Tingkat Risiko',
    'Nilai / Pengukuran',
    'Target',
    'Nilai Kedua',
    'Unit Verifikator',
    'Checklist',
    // Laporan Komite K3 memakai alur verifikasi HC sendiri.
    'Verifikasi Unit Head HSE',
    'Diverifikasi Unit Head Oleh',
    'Tanggal Verifikasi Unit Head',
    'Catatan Unit Head HSE',
  ]);
  const headers = isKomiteK3
    ? RECORD_HEADERS.filter((h) => !komiteDropHeaders.has(h))
    : RECORD_HEADERS;
  const rows = records.map((rec) => {
    const row = recordRow(rec);
    if (!isKomiteK3) return row;
    const statusIdx = RECORD_HEADERS.indexOf('Status');
    row[statusIdx] = `${rec.status} — PJ: ${komiteK3ResponsibleLabel(rec.status)}`;
    return RECORD_HEADERS.map((h, i) => ({ h, v: row[i] }))
      .filter(({ h }) => !komiteDropHeaders.has(h))
      .map(({ v }) => v);
  });
  const sheets: ExportSheetData[] = [
    {
      name: options.dataSheetName ?? 'Data',
      headers,
      rows,
    },
  ];

  const distinctSubs = Array.from(new Set(records.map((r) => r.subCategory))).filter(
    Boolean
  );
  if ((options.perSubflowSheets ?? true) && distinctSubs.length > 1) {
    for (const sub of distinctSubs) {
      const subRecords = records.filter((r) => r.subCategory === sub);
      sheets.push({
        name: labelOf(sub),
        headers,
        rows: subRecords.map((rec) => rows[records.indexOf(rec)]),
        note: `Subbagian: ${labelOf(sub)} (${subRecords.length} data).`,
      });
    }
  }

  const compliant = records.filter(
    (r) => r.status === 'Sesuai' || r.status === 'Selesai'
  ).length;
  const compliancePct =
    records.length > 0 ? Math.round((compliant / records.length) * 100) : 0;
  const byMonth = countBy(records, (r) => monthLabelFromDate(r.date)).sort((a, b) =>
    a[0].localeCompare(b[0])
  );
  if (!isKomiteK3) {
    const uhSheet = buildDataVerificationSheet('record', (id) => {
      const found = records.find((r) => r.id === id);
      return found ? `${found.code} · ${found.reportTitle || found.title}` : id;
    });
    if (uhSheet) sheets.push(uhSheet);
  }
  sheets.push(
    buildRecapSheet(
      'Rekapitulasi',
      [
        ['Total data', records.length],
        ['Status Sesuai / Selesai', compliant],
        ['Tingkat kepatuhan', `${compliancePct}%`],
        [
          'Perlu tindak lanjut / verifikasi',
          records.filter(
            (r) =>
              r.status === 'Menunggu Verifikasi' ||
              r.status === 'Perlu Tindak Lanjut' ||
              r.status === 'Terlambat'
          ).length,
        ],
      ],
      [
        { label: 'Per Status', entries: countBy(records, (r) => r.status) },
        {
          label: 'Per Subbagian',
          entries: countBy(records, (r) => labelOf(r.subCategory)),
        },
        { label: 'Per Bulan', entries: byMonth },
        {
          label: 'Per Tahun',
          entries: countBy(records, (r) => {
            const y = recordYear(r);
            return y ? String(y) : '(tanpa tahun)';
          }).sort((a, b) => a[0].localeCompare(b[0])),
        },
        { label: 'Per Lokasi / Unit', entries: countBy(records, (r) => r.location) },
      ]
    )
  );
  return sheets;
}

/** Sheet rekap hitungan untuk dataset non-record (unit, entri logbook, dll.). */
export function buildCountRecapSheet<T>(
  name: string,
  items: T[],
  groupings: { label: string; keyFn: (item: T) => string }[],
  extraMetrics: [string, string | number][] = []
): ExportSheetData {
  return buildRecapSheet(
    name,
    [['Total data', items.length], ...extraMetrics],
    groupings.map((g) => ({ label: g.label, entries: countBy(items, g.keyFn) }))
  );
}

export { MONTH_NAMES_ID, monthLabelFromDate };
