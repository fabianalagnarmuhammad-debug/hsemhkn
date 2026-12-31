/**
 * Export Tabel jadwal (Pelatihan & Pengujian) sebagai Excel .xlsx
 * berformat rapi mengikuti tabel contoh pengguna: judul tebal di
 * baris pertama, header tebal rata tengah, garis tabel tipis,
 * Nama rata kiri membungkus, kolom lain rata tengah, Waktu dua
 * sesi menjadi dua baris, dan Keterangan berwarna status
 * (Selesai hijau muda, Belum Selesai kuning pucat).
 * Siap cetak mendatar A4, muat selebar halaman.
 *
 * ExcelJS dimuat dengan dynamic import agar muat awal ringan,
 * pola yang sama dengan exportAllData.ts.
 */

export interface JadwalTabelExportOptions {
  /** Judul tabel, mis. "LIST TRAINING HSE & FMSGA MHKN 2026". */
  title: string;
  /** Nama berkas unduhan, mis. "list-training-2026.xlsx". */
  filename: string;
  /** Nama sheet (maks 31 karakter). */
  sheetName: string;
  headers: string[];
  rows: string[][];
  /** Lebar kolom per indeks. */
  columnWidths: number[];
  /** Indeks kolom nama (rata kiri); kolom lain rata tengah. */
  nameColumnIndex?: number;
  /** Indeks kolom Keterangan untuk warna status. */
  statusColumnIndex?: number;
}

/** Penyebutan lama K3L pada data tersimpan ditampilkan HSE. */
function displayText(value: string): string {
  return String(value ?? '').replace(/\bK3L\b/g, 'HSE');
}

/** Waktu dua sesi "09.00 -12.00 14.00 - 16.00" menjadi dua baris. */
function formatWaktu(value: string): string {
  return displayText(value).replace(
    /(\d{1,2}[.:]\d{2}\s*-\s*\d{1,2}[.:]\d{2})\s+(?=\d{1,2}[.:]\d{2})/g,
    '$1\n'
  );
}

function statusFill(keterangan: string): string | null {
  if (keterangan === 'Selesai') return 'FFD9EAD3';
  if (keterangan === 'Reschedule') return 'FFF4CCCC';
  if (keterangan) return 'FFFFF2CC';
  return null;
}

export async function downloadJadwalTabelExcel(
  options: JadwalTabelExportOptions
): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(options.sheetName.slice(0, 31));
  const colCount = options.headers.length;
  const nameIdx = options.nameColumnIndex ?? 1;
  const statusIdx = options.statusColumnIndex ?? colCount - 1;
  const thin = { style: 'thin' as const, color: { argb: 'FF000000' } };
  const border = { top: thin, left: thin, bottom: thin, right: thin };

  sheet.columns = options.columnWidths.map((width) => ({ width }));

  // Judul mengikuti contoh: tebal, rata kiri, menyatu selebar tabel.
  sheet.mergeCells(1, 1, 1, colCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = displayText(options.title);
  titleCell.font = { name: 'Calibri', size: 14, bold: true };
  titleCell.alignment = { horizontal: 'left', vertical: 'middle' };
  sheet.getRow(1).height = 24;

  // Header tebal rata tengah bergaris.
  const headerRow = sheet.getRow(2);
  options.headers.forEach((header, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = displayText(header);
    cell.font = { name: 'Calibri', size: 11, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = border;
  });
  headerRow.height = 30;

  options.rows.forEach((row, rowIdx) => {
    const excelRow = sheet.getRow(rowIdx + 3);
    let maxLines = 1;
    row.forEach((raw, colIdx) => {
      const cell = excelRow.getCell(colIdx + 1);
      const value =
        options.headers[colIdx] === 'Waktu' ? formatWaktu(raw) : displayText(raw);
      cell.value = value;
      cell.font = { name: 'Calibri', size: 11 };
      cell.alignment = {
        horizontal: colIdx === nameIdx ? 'left' : 'center',
        vertical: 'middle',
        wrapText: true,
      };
      cell.border = border;
      if (colIdx === statusIdx) {
        const fill = statusFill(value);
        if (fill) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fill } };
        }
      }
      const width = options.columnWidths[colIdx] ?? 14;
      const lines = value
        .split('\n')
        .reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / Math.max(6, width - 1))), 0);
      maxLines = Math.max(maxLines, lines);
    });
    excelRow.height = Math.min(90, Math.max(18, maxLines * 15));
  });

  sheet.freezePane = 'A3';
  sheet.pageSetup = {
    orientation: 'landscape',
    paperSize: 9, // A4
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
  };
  sheet.pageMargins = {
    left: 0.35,
    right: 0.35,
    top: 0.45,
    bottom: 0.45,
    header: 0.2,
    footer: 0.2,
  };
  sheet.printTitlesRow = '1:2';
  // Jangan sentuh sheet.sheetProperties: pada ExcelJS nilainya
  // undefined dan penugasan pageSetUpPr melempar TypeError
  // sebelum berkas dibuat (Export Tabel gagal mengunduh,
  // dilaporkan pengguna 2026-12-31). fitToPage di pageSetup
  // di atas sudah cukup untuk cetak muat selebar halaman.

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = options.filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
