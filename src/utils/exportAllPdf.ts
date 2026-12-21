/**
 * Penulis PDF untuk "Export Semua Data".
 *
 * Dataset yang sama dengan Excel (ExportWorkbookOptions) ditulis sebagai
 * dokumen PDF terstruktur: kop dokumen, bagian Rekapitulasi, lalu tabel
 * data per sheet/subbagian. Tabel lebar memakai orientasi landscape dan
 * font kecil; header kolom berulang di setiap halaman lanjutan.
 *
 * Modul ini dimuat dinamis dari exportAllData.ts; jspdf masuk chunk
 * vendor-pdf (lihat vite.config.ts) sehingga muat awal tetap ringan.
 */
import {
  buildExportFileName,
  cellToText,
  documentSheets,
  exportDocumentMeta,
  loadMayapadaLogoPng,
  triggerDownload,
  type ExportSheetData,
  type ExportWorkbookOptions,
} from './exportAllData';
import { formatSignatureDateTime } from './exportSignature';

const PAGE_W = 595.28; // A4 (pt)
const PAGE_H = 841.89;
const MARGIN = 36;
const FOOTER_H = 22;

const BLUE: [number, number, number] = [0, 84, 166];
const BLUE_DARK: [number, number, number] = [0, 59, 115];
const BLUE_LIGHT: [number, number, number] = [220, 233, 245];
const GREEN: [number, number, number] = [0, 166, 81];
const TEXT: [number, number, number] = [30, 41, 59];
const MUTED: [number, number, number] = [71, 85, 105];
const SUBTLE: [number, number, number] = [100, 116, 139];
const ZEBRA: [number, number, number] = [244, 248, 252];
const GRID: [number, number, number] = [203, 213, 225];

/** Samakan karakter di luar WinAnsi agar font standar jsPDF tampil benar. */
function pdfText(value: string): string {
  return value
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/•/g, '-')
    .replace(/…/g, '...')
    .replace(/→/g, '>')
    .replace(/←/g, '<')
    .replace(/✓/g, 'v')
    .replace(/✗/g, 'x')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '?');
}

function fontSizeFor(colCount: number): number {
  if (colCount <= 6) return 8.5;
  if (colCount <= 10) return 8;
  if (colCount <= 16) return 7;
  return 6.5;
}

/** Lebar kolom (pt) proporsional terhadap isi, diskalakan ke lebar halaman. */
function columnWidths(sheet: ExportSheetData, available: number): number[] {
  const colCount = Math.max(sheet.headers.length, 1);
  const sample = sheet.rows.slice(0, 200);
  const weights = Array.from({ length: colCount }, (_, i) => {
    const explicit = sheet.columnWidths?.[i];
    if (explicit) return explicit;
    const headerLen = String(sheet.headers[i] ?? '').length;
    const maxCellLen = sample.reduce((max, row) => {
      const longest = cellToText(row[i])
        .split('\n')
        .reduce((m, s) => Math.max(m, s.length), 0);
      return Math.max(max, Math.min(longest, 42));
    }, 0);
    return Math.max(10, Math.min(46, Math.max(headerLen + 4, maxCellLen + 3)));
  });
  const total = weights.reduce((s, w) => s + w, 0);
  const minW = 22;
  const widths = weights.map((w) => Math.max(minW, (w / total) * available));
  const sum = widths.reduce((s, w) => s + w, 0);
  const scale = available / sum;
  return widths.map((w) => w * scale);
}

export async function buildExportPdfBlob(
  options: ExportWorkbookOptions
): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const meta = exportDocumentMeta(options);
  const sheets = documentSheets(options);
  const logo = await loadMayapadaLogoPng();

  const orientationOf = (sheet: ExportSheetData) =>
    sheet.headers.length > 7 ? 'landscape' : 'portrait';
  const doc = new jsPDF({
    orientation: orientationOf(sheets[0]),
    unit: 'pt',
    format: 'a4',
    compress: true,
  });
  doc.setProperties({
    title: pdfText(options.title),
    creator: 'Portal HSE Mayapada Hospital Kuningan (MHKN)',
  });

  const pageDims = () => {
    const landscape = doc.internal.pageSize.getWidth() > doc.internal.pageSize.getHeight();
    return {
      w: landscape ? PAGE_H : PAGE_W,
      h: landscape ? PAGE_W : PAGE_H,
    };
  };

  const drawFooter = () => {
    const { w, h } = pageDims();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...SUBTLE);
    doc.text(pdfText(options.title), MARGIN, h - 12, { maxWidth: w - MARGIN * 2 - 90 });
    doc.text(`Halaman ${doc.getCurrentPageInfo().pageNumber} dari {total_pages}`, w - MARGIN, h - 12, {
      align: 'right',
    });
  };

  /** Kop surat format Pratinjau & Export: logo + nama RS + unit + alamat + garis aksen. Mengembalikan y berikutnya. */
  const drawLetterhead = (startY: number): number => {
    const { w } = pageDims();
    const available = w - MARGIN * 2;
    let textX = MARGIN;
    const kopH = 40;
    if (logo) {
      const logoW = 118;
      const logoH = (logoW * 191) / 640;
      doc.addImage(logo.bytes, 'PNG', MARGIN, startY, logoW, logoH);
      textX = MARGIN + logoW + 14;
      doc.setDrawColor(...GRID);
      doc.setLineWidth(0.6);
      doc.line(textX - 7, startY + 2, textX - 7, startY + kopH - 2);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...BLUE);
    doc.text(pdfText(meta.hospitalName), textX, startY + 12, { maxWidth: available });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...TEXT);
    doc.text(pdfText(meta.unitLine), textX, startY + 25);
    doc.setFontSize(7.5);
    doc.setTextColor(...SUBTLE);
    doc.text(pdfText(meta.addressLine), textX, startY + 36);
    let y = startY + kopH + 6;
    // Garis aksen: segmen hijau pendek + garis biru selebar halaman
    doc.setFillColor(...GREEN);
    doc.rect(MARGIN, y, 64, 2.4, 'F');
    doc.setDrawColor(...BLUE);
    doc.setLineWidth(1.1);
    doc.line(MARGIN, y + 5, w - MARGIN, y + 5);
    y += 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14.5);
    doc.setTextColor(15, 23, 42);
    const titleLines = doc.splitTextToSize(pdfText(options.title), available) as string[];
    doc.text(titleLines, MARGIN, y);
    y += titleLines.length * 17 + 3;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    const metaLine = `Periode: ${meta.yearDisplay} · Di-export: ${meta.generatedAt}${options.preparedBy ? ` · Oleh: ${options.preparedBy}` : ''}`;
    const metaLines = doc.splitTextToSize(pdfText(metaLine), available) as string[];
    doc.text(metaLines, MARGIN, y);
    y += metaLines.length * 11 + 8;
    return y;
  };

  let firstPage = true;
  const newSheetPage = (sheet: ExportSheetData) => {
    if (!firstPage) {
      doc.addPage('a4', orientationOf(sheet));
    }
    firstPage = false;
  };

  const renderSheet = (sheet: ExportSheetData, withDocHeader: boolean) => {
    newSheetPage(sheet);
    const { w, h } = pageDims();
    const available = w - MARGIN * 2;
    const bottomLimit = h - MARGIN - FOOTER_H;
    let y = MARGIN;

    if (withDocHeader) {
      y = drawLetterhead(y);
    }

    // Judul bagian (sheet)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...BLUE_DARK);
    const headingLines = doc.splitTextToSize(
      pdfText(`${sheet.name} (${sheet.rows.length} baris)`),
      available
    ) as string[];
    doc.text(headingLines, MARGIN, y);
    y += headingLines.length * 14 + 2;

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(...SUBTLE);
    const noteLines = doc.splitTextToSize(
      pdfText(sheet.note ?? meta.defaultNote),
      available
    ) as string[];
    doc.text(noteLines, MARGIN, y);
    y += noteLines.length * 9.5 + 6;

    if (sheet.rows.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(...SUBTLE);
      doc.text('Tidak ada data pada periode ini.', MARGIN, y + 4);
      drawFooter();
      return;
    }

    const colCount = Math.max(sheet.headers.length, 1);
    const widths = columnWidths(sheet, available);
    const fontSize = fontSizeFor(colCount);
    const lineH = fontSize * 1.28;
    const padX = 3;
    const padY = 2.5;

    const wrapCell = (value: string, colIdx: number): string[] =>
      doc.splitTextToSize(pdfText(value), Math.max(widths[colIdx] - padX * 2, 8)) as string[];

    const drawHeader = (top: number): number => {
      const headerLines = sheet.headers.map((header, i) => wrapCell(header, i));
      const lines = Math.max(...headerLines.map((l) => l.length), 1);
      const height = lines * lineH + padY * 2;
      doc.setFillColor(...BLUE_LIGHT);
      doc.rect(MARGIN, top, available, height, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fontSize);
      doc.setTextColor(...BLUE_DARK);
      let x = MARGIN;
      headerLines.forEach((linesForCol, i) => {
        doc.text(linesForCol, x + widths[i] / 2, top + padY + fontSize, {
          align: 'center',
        });
        x += widths[i];
      });
      doc.setDrawColor(...GRID);
      doc.setLineWidth(0.4);
      doc.rect(MARGIN, top, available, height, 'S');
      doc.setDrawColor(...BLUE);
      doc.setLineWidth(1.1);
      doc.line(MARGIN, top + height, MARGIN + available, top + height);
      return height;
    };

    let headerH = drawHeader(y);
    y += headerH;

    const startNewPage = () => {
      drawFooter();
      doc.addPage('a4', orientationOf(sheet));
      y = MARGIN;
      headerH = drawHeader(y);
      y += headerH;
    };

    sheet.rows.forEach((row, rowIdx) => {
      const cellLines = Array.from({ length: colCount }, (_, i) =>
        wrapCell(cellToText(row[i]), i)
      );
      const totalLines = Math.max(...cellLines.map((l) => l.length), 1);
      let drawn = 0;
      let firstChunk = true;
      while (drawn < totalLines) {
        const remainingLines = totalLines - drawn;
        const spaceLeft = bottomLimit - y;
        const fitLines = Math.floor((spaceLeft - padY * 2) / lineH);
        if (fitLines < 1) {
          startNewPage();
          continue;
        }
        const take = Math.min(remainingLines, fitLines);
        const chunkH = take * lineH + padY * 2;
        if (rowIdx % 2 === 1 && firstChunk) {
          doc.setFillColor(...ZEBRA);
          doc.rect(MARGIN, y, available, chunkH, 'F');
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(fontSize);
        doc.setTextColor(...TEXT);
        let x = MARGIN;
        cellLines.forEach((linesForCol, i) => {
          const slice = linesForCol.slice(drawn, drawn + take);
          if (slice.length > 0) {
            doc.text(slice, x + padX, y + padY + fontSize);
          }
          x += widths[i];
        });
        doc.setDrawColor(...GRID);
        doc.setLineWidth(0.4);
        doc.line(MARGIN, y + chunkH, w - MARGIN, y + chunkH);
        // Garis vertikal antar kolom
        let vx = MARGIN;
        for (let i = 0; i < colCount - 1; i += 1) {
          vx += widths[i];
          doc.line(vx, y, vx, y + chunkH);
        }
        y += chunkH;
        drawn += take;
        firstChunk = false;
        if (drawn < totalLines) startNewPage();
      }
    });

    drawFooter();
  };

  // Urutan dokumen: Rekapitulasi → Grafik → Alur Proses → data per subbagian.
  const { prepareExportImages } = await import('./exportCharts');
  const images = await prepareExportImages(options);
  const recapSheets = sheets.filter((s) => /rekap/i.test(s.name));
  const otherSheets = sheets.filter((s) => !/rekap/i.test(s.name));

  const sectionHeading = (text: string) => {
    const { w } = pageDims();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...BLUE_DARK);
    const lines = doc.splitTextToSize(pdfText(text), w - MARGIN * 2) as string[];
    doc.text(lines, MARGIN, MARGIN);
    return MARGIN + lines.length * 14 + 8;
  };

  const renderImageSection = (
    heading: string,
    imgs: {
      title: string;
      pngBytes: Uint8Array;
      width: number;
      height: number;
      caption?: string;
    }[],
    emptyText: string
  ) => {
    const isFirstContent = firstPage;
    if (!firstPage) doc.addPage('a4', 'portrait');
    firstPage = false;
    const { w, h } = pageDims();
    const available = w - MARGIN * 2;
    const bottomLimit = h - MARGIN - FOOTER_H;
    let y = MARGIN;
    if (isFirstContent) {
      y = drawLetterhead(y);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(...BLUE_DARK);
      doc.text(pdfText(heading), MARGIN, y);
      y += 22;
    } else {
      y = sectionHeading(heading);
    }
    if (imgs.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(...SUBTLE);
      doc.text(pdfText(emptyText), MARGIN, y + 4);
      drawFooter();
      return;
    }
    for (const img of imgs) {
      const maxH = bottomLimit - MARGIN;
      const scale = Math.min(available / img.width, maxH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      // Keterangan di bawah grafik (mis. total persentase kasus) ikut
      // diperhitungkan pada pemecahan halaman agar tidak terpisah gambarnya.
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      const captionLines = img.caption
        ? (doc.splitTextToSize(pdfText(img.caption), available) as string[])
        : [];
      const captionH = captionLines.length > 0 ? captionLines.length * 12 + 8 : 0;
      if (y + drawH + captionH > bottomLimit && y > MARGIN + 30) {
        drawFooter();
        doc.addPage('a4', 'portrait');
        y = MARGIN;
      }
      doc.addImage(img.pngBytes, 'PNG', MARGIN + (available - drawW) / 2, y, drawW, drawH);
      y += drawH;
      if (captionLines.length > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(...BLUE_DARK);
        doc.text(captionLines, w / 2, y + 14, { align: 'center' });
        y += captionH;
      }
      y += 14;
    }
    drawFooter();
  };

  recapSheets.forEach((sheet, i) => renderSheet(sheet, i === 0));
  renderImageSection('Grafik', images.charts, 'Belum ada data untuk grafik pada periode ini.');
  if ((options.flows ?? []).length > 0) {
    renderImageSection('Alur Proses', images.flowImages, 'Tidak ada alur proses terdefinisi untuk bagian ini.');
    const { buildFlowStepsSheet } = await import('./exportAllData');
    renderSheet(buildFlowStepsSheet(options.flows ?? []), false);
  }
  otherSheets.forEach((sheet) => renderSheet(sheet, false));

  // Blok tanda tangan (format Pratinjau & Export) di akhir dokumen
  const renderSignatures = () => {
    doc.addPage('a4', 'portrait');
    const { w, h } = pageDims();
    const available = w - MARGIN * 2;
    let y = MARGIN + 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...BLUE_DARK);
    doc.text('Pengesahan Dokumen', MARGIN, y);
    y += 10;
    doc.setDrawColor(...BLUE);
    doc.setLineWidth(1.1);
    doc.line(MARGIN, y, w - MARGIN, y);
    y += 26;

    // Para penandatangan berjajar menyamping horizontal dalam satu baris
    // (umumnya empat; ekspor Inspeksi Tenant dua orang). Jarak antar
    // kolom diperlebar dan garis tiap orang hanya selebar kolomnya
    // dikurangi padding kiri-kanan, sehingga garis tanda tangan
    // terpisah jelas dan tidak menyatu/menempel. Bila penandatangannya
    // lebih sedikit, bloknya dipusatkan dengan lebar kolom terbatas.
    const sigCount = Math.max(meta.signatories.length, 1);
    const colGap = 26;
    const colW = Math.min((available - colGap * (sigCount - 1)) / sigCount, 200);
    const sigStartX = MARGIN + (available - (colW * sigCount + colGap * (sigCount - 1))) / 2;
    const lineInset = 10;
    // Nama terpanjang menentukan tinggi blok nama agar jabatan keempat
    // penandatangan sejajar pada garis dasar yang sama.
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    const nameLinesAll = meta.signatories.map(
      (sig) => doc.splitTextToSize(pdfText(sig.name), colW - lineInset * 2) as string[]
    );
    const maxNameLines = Math.max(...nameLinesAll.map((l) => l.length), 1);
    const drawSignatory = (
      sig: (typeof meta.signatories)[number],
      nameLines: string[],
      x: number,
      top: number
    ) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      const roleLines = doc.splitTextToSize(
        pdfText(`${sig.role}:`),
        colW - lineInset * 2
      ) as string[];
      doc.text(roleLines, x + colW / 2, top, { align: 'center' });
      const lineY = top + 58;
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.7);
      doc.line(x + lineInset, lineY, x + colW - lineInset, lineY);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(nameLines, x + colW / 2, lineY + 13, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...SUBTLE);
      const titleLines = doc.splitTextToSize(
        pdfText(sig.title),
        colW - lineInset * 2
      ) as string[];
      doc.text(titleLines, x + colW / 2, lineY + 13 + maxNameLines * 10 + 3, {
        align: 'center',
      });
      return lineY + 13 + maxNameLines * 10 + 3 + titleLines.length * 10;
    };

    meta.signatories.forEach((sig, i) => {
      drawSignatory(sig, nameLinesAll[i], sigStartX + (colW + colGap) * i, y);
    });
    void h;
    drawFooter();
  };
  if (!options.hidePengesahan) renderSignatures();

  // Tanda tangan pengekspor & verifikator (bila ditandatangani digital)
  const exportSignatureEntries: { role: string; sig: NonNullable<typeof options.exporterSignature> }[] = [];
  if (options.exporterSignature) {
    exportSignatureEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: options.exporterSignature });
  }
  if (options.verifierSignature) {
    exportSignatureEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: options.verifierSignature });
  }
  if (exportSignatureEntries.length > 0) {
    doc.addPage('a4', 'portrait');
    const { w } = pageDims();
    let y = MARGIN + 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...BLUE_DARK);
    doc.text('Tanda Tangan Export', MARGIN, y);
    y += 10;
    doc.setDrawColor(...BLUE);
    doc.setLineWidth(1.1);
    doc.line(MARGIN, y, w - MARGIN, y);
    y += 30;
    for (const { role, sig } of exportSignatureEntries) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      doc.text(pdfText(`${role}:`), MARGIN, y);
      y += 8;
      if (sig.signatureDataUrl) {
        try {
          doc.addImage(sig.signatureDataUrl, 'PNG', MARGIN, y, 150, 48);
        } catch {
          /* gambar tanda tangan tidak valid: garis kosong tetap tampil */
        }
      }
      y += 52;
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.7);
      doc.line(MARGIN, y, MARGIN + 190, y);
      y += 14;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(pdfText(sig.name), MARGIN, y);
      y += 12;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...SUBTLE);
      if (sig.title) {
        doc.text(pdfText(sig.title), MARGIN, y);
        y += 11;
      }
      doc.text(pdfText(`Ditandatangani: ${formatSignatureDateTime(sig.signedAt)} WIB`), MARGIN, y);
      y += 30;
    }
    drawFooter();
  }

  doc.putTotalPages('{total_pages}');
  return doc.output('blob');
}

export async function downloadExportPdf(
  options: ExportWorkbookOptions
): Promise<void> {
  const blob = await buildExportPdfBlob(options);
  triggerDownload(blob, buildExportFileName(options.slug, options.yearLabel, 'pdf'));
}
