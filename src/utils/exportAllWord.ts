/**
 * Penulis Word (.docx) untuk "Export Semua Data".
 *
 * Dataset yang sama dengan Excel (ExportWorkbookOptions) ditulis sebagai
 * dokumen Word terstruktur: kop dokumen, bagian Rekapitulasi, lalu tabel
 * data per sheet/subbagian dengan header kolom berulang di setiap halaman.
 * Tabel lebar memakai orientasi landscape pada section-nya.
 *
 * Modul ini dimuat dinamis dari exportAllData.ts; docx masuk chunk
 * vendor-docx (lihat vite.config.ts) sehingga muat awal tetap ringan.
 * Gaya mengikuti wordExportHelpers.ts (Calibri, biru 0054A6).
 */
import {
  buildExportFileName,
  cellToText,
  documentSheets,
  exportDocumentMeta,
  triggerDownload,
  type ExportSheetData,
  type ExportWorkbookOptions,
} from './exportAllData';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const COLOR_BLUE = '0054A6';
const COLOR_BLUE_DARK = '003B73';
const COLOR_TEXT = '1E293B';
const COLOR_MUTED = '475569';
const COLOR_SUBTLE = '64748B';
const COLOR_GRID = 'CBD5E1';
const COLOR_ZEBRA = 'F4F8FC';

// A4 dalam twips (1/1440 inci)
const A4_W = 11906;
const A4_H = 16838;
const MARGIN_TWIPS = 720; // 0,5 inci

function contentWidthTwips(landscape: boolean): number {
  return (landscape ? A4_H : A4_W) - MARGIN_TWIPS * 2;
}

/** Lebar kolom (twips) proporsional terhadap isi, diskalakan ke lebar isi. */
function columnWidthsTwips(sheet: ExportSheetData, landscape: boolean): number[] {
  const colCount = Math.max(sheet.headers.length, 1);
  const available = contentWidthTwips(landscape);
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
  const minW = 320;
  const widths = weights.map((w) => Math.max(minW, Math.round((w / total) * available)));
  const sum = widths.reduce((s, w) => s + w, 0);
  const scale = available / sum;
  return widths.map((w) => Math.max(240, Math.round(w * scale)));
}

export async function buildExportWordBlob(
  options: ExportWorkbookOptions
): Promise<Blob> {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    Footer,
    ImageRun,
    Packer,
    PageNumber,
    PageOrientation,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableLayoutType,
    TableRow,
    TextRun,
    VerticalAlign,
    WidthType,
  } = await import('docx');

  const meta = exportDocumentMeta(options);
  const sheets = documentSheets(options);

  const border = { style: BorderStyle.SINGLE, size: 4, color: COLOR_GRID };
  const cellBorders = { top: border, bottom: border, left: border, right: border };

  const bodySize = (colCount: number) => (colCount > 14 ? 14 : 16); // half-points: 7pt / 8pt

  const textParagraph = (
    text: string,
    opts: {
      size?: number;
      bold?: boolean;
      italic?: boolean;
      color?: string;
      align?: (typeof AlignmentType)[keyof typeof AlignmentType];
      spacingAfter?: number;
      spacingBefore?: number;
    } = {}
  ) =>
    new Paragraph({
      alignment: opts.align ?? AlignmentType.LEFT,
      spacing: {
        after: opts.spacingAfter ?? 60,
        before: opts.spacingBefore ?? 0,
      },
      children: [
        new TextRun({
          text,
          size: opts.size ?? 17,
          bold: opts.bold ?? false,
          italics: opts.italic ?? false,
          color: opts.color ?? COLOR_TEXT,
          font: 'Calibri',
        }),
      ],
    });

  const cellParagraph = (text: string, size: number, bold = false, color = COLOR_TEXT) =>
    new Paragraph({
      spacing: { after: 0, before: 0 },
      children: text.split('\n').flatMap((part, i) => [
        ...(i > 0 ? [new TextRun({ break: 1 })] : []),
        new TextRun({ text: part, size, bold, color, font: 'Calibri' }),
      ]),
    });

  const buildTable = (sheet: ExportSheetData, landscape: boolean) => {
    const colCount = Math.max(sheet.headers.length, 1);
    const widths = columnWidthsTwips(sheet, landscape);
    const size = bodySize(colCount);

    const headerRow = new TableRow({
      tableHeader: true,
      children: sheet.headers.map(
        (header, i) =>
          new TableCell({
            width: { size: widths[i], type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: COLOR_BLUE },
            borders: cellBorders,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 40, bottom: 40, left: 70, right: 70 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 0, before: 0 },
                children: [
                  new TextRun({
                    text: header,
                    size,
                    bold: true,
                    color: 'FFFFFF',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          })
      ),
    });

    const bodyRows = sheet.rows.map(
      (row, rowIdx) =>
        new TableRow({
          children: Array.from({ length: colCount }, (_, i) => {
            const numeric = typeof row[i] === 'number';
            return new TableCell({
              width: { size: widths[i], type: WidthType.DXA },
              shading:
                rowIdx % 2 === 1
                  ? { type: ShadingType.CLEAR, fill: COLOR_ZEBRA }
                  : undefined,
              borders: cellBorders,
              verticalAlign: VerticalAlign.TOP,
              margins: { top: 30, bottom: 30, left: 70, right: 70 },
              children: [
                new Paragraph({
                  alignment: numeric ? AlignmentType.RIGHT : AlignmentType.LEFT,
                  spacing: { after: 0, before: 0 },
                  children: cellToText(row[i])
                    .split('\n')
                    .flatMap((part, j) => [
                      ...(j > 0 ? [new TextRun({ break: 1 })] : []),
                      new TextRun({ text: part, size, color: COLOR_TEXT, font: 'Calibri' }),
                    ]),
                }),
              ],
            });
          }),
        })
    );

    return new Table({
      width: { size: contentWidthTwips(landscape), type: WidthType.DXA },
      columnWidths: widths,
      layout: TableLayoutType.FIXED,
      rows: [headerRow, ...bodyRows],
    });
  };

  const footer = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: `${options.title} · Halaman `,
            size: 14,
            color: COLOR_SUBTLE,
            font: 'Calibri',
          }),
          new TextRun({ children: [PageNumber.CURRENT], size: 14, color: COLOR_SUBTLE, font: 'Calibri' }),
          new TextRun({ text: ' dari ', size: 14, color: COLOR_SUBTLE, font: 'Calibri' }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 14, color: COLOR_SUBTLE, font: 'Calibri' }),
        ],
      }),
    ],
  });

  type DocChild = InstanceType<typeof Paragraph> | InstanceType<typeof Table>;

  const pageProps = (landscape: boolean) => ({
    page: {
      size: {
        width: landscape ? A4_H : A4_W,
        height: landscape ? A4_W : A4_H,
        orientation: landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
      },
      margin: {
        top: MARGIN_TWIPS,
        bottom: MARGIN_TWIPS,
        left: MARGIN_TWIPS,
        right: MARGIN_TWIPS,
      },
    },
  });

  const imageParagraph = (img: { pngBytes: Uint8Array; width: number; height: number }) => {
    const maxW = 680;
    const maxH = 920;
    const scale = Math.min(maxW / img.width, maxH / img.height);
    return new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 160, before: 60 },
      children: [
        new ImageRun({
          type: 'png',
          data: img.pngBytes,
          transformation: {
            width: Math.round(img.width * scale),
            height: Math.round(img.height * scale),
          },
        }),
      ],
    });
  };

  const makeSheetSection = (sheet: ExportSheetData, withDocHeader: boolean) => {
    const landscape = sheet.headers.length > 7;
    const children: DocChild[] = [];

    if (withDocHeader) {
      children.push(
        textParagraph(meta.brandLine, { size: 18, bold: true, color: COLOR_BLUE, spacingAfter: 40 }),
        textParagraph(options.title, { size: 28, bold: true, color: COLOR_BLUE_DARK, spacingAfter: 40 }),
        textParagraph(
          `Periode: ${meta.yearDisplay} · Diekspor: ${meta.generatedAt}${options.preparedBy ? ` · Oleh: ${options.preparedBy}` : ''}`,
          { size: 17, color: COLOR_MUTED, spacingAfter: 160 }
        )
      );
    }

    children.push(
      textParagraph(`${sheet.name} (${sheet.rows.length} baris)`, {
        size: 23,
        bold: true,
        color: COLOR_BLUE_DARK,
        spacingBefore: withDocHeader ? 0 : 120,
        spacingAfter: 40,
      }),
      textParagraph(sheet.note ?? meta.defaultNote, {
        size: 15,
        italic: true,
        color: COLOR_SUBTLE,
        spacingAfter: 100,
      })
    );

    if (sheet.rows.length === 0) {
      children.push(
        textParagraph('Tidak ada data pada periode ini.', {
          size: 17,
          italic: true,
          color: COLOR_SUBTLE,
        })
      );
    } else {
      children.push(buildTable(sheet, landscape));
    }

    return {
      properties: pageProps(landscape),
      footers: { default: footer },
      children,
    };
  };

  // Urutan dokumen: Rekapitulasi → Grafik → Alur Proses → data per subbagian.
  const { prepareExportImages } = await import('./exportCharts');
  const images = await prepareExportImages(options);
  const recapSheets = sheets.filter((s) => /rekap/i.test(s.name));
  const otherSheets = sheets.filter((s) => !/rekap/i.test(s.name));

  const docHeaderChildren = (): DocChild[] => [
    textParagraph(meta.brandLine, { size: 18, bold: true, color: COLOR_BLUE, spacingAfter: 40 }),
    textParagraph(options.title, { size: 28, bold: true, color: COLOR_BLUE_DARK, spacingAfter: 40 }),
    textParagraph(
      `Periode: ${meta.yearDisplay} · Diekspor: ${meta.generatedAt}${options.preparedBy ? ` · Oleh: ${options.preparedBy}` : ''}`,
      { size: 17, color: COLOR_MUTED, spacingAfter: 160 }
    ),
  ];

  const sections: ReturnType<typeof makeSheetSection>[] = [];
  recapSheets.forEach((sheet, i) => sections.push(makeSheetSection(sheet, i === 0)));

  const grafikChildren: DocChild[] = [];
  if (recapSheets.length === 0) grafikChildren.push(...docHeaderChildren());
  grafikChildren.push(
    textParagraph('Grafik', { size: 23, bold: true, color: COLOR_BLUE_DARK, spacingAfter: 40 }),
    textParagraph(
      'Grafik dibangun dari data ekspor yang sama dengan tabel rekapitulasi dan data pada dokumen ini.',
      { size: 15, italic: true, color: COLOR_SUBTLE, spacingAfter: 100 }
    )
  );
  if (images.charts.length === 0) {
    grafikChildren.push(
      textParagraph('Belum ada data untuk grafik pada periode ini.', {
        size: 17,
        italic: true,
        color: COLOR_SUBTLE,
      })
    );
  } else {
    for (const img of images.charts) {
      grafikChildren.push(
        textParagraph(img.title, { size: 19, bold: true, color: COLOR_BLUE_DARK, spacingAfter: 20 }),
        imageParagraph(img)
      );
    }
  }
  sections.push({
    properties: pageProps(false),
    footers: { default: footer },
    children: grafikChildren,
  });

  if ((options.flows ?? []).length > 0) {
    const { buildFlowStepsSheet } = await import('./exportAllData');
    const stepsSheet = buildFlowStepsSheet(options.flows ?? []);
    const alurChildren: DocChild[] = [
      textParagraph('Alur Proses', { size: 23, bold: true, color: COLOR_BLUE_DARK, spacingAfter: 40 }),
      textParagraph(
        'Diagram alur proses bagian ini beserta tabel langkah-langkahnya di bawah diagram.',
        { size: 15, italic: true, color: COLOR_SUBTLE, spacingAfter: 100 }
      ),
    ];
    for (const img of images.flowImages) {
      alurChildren.push(
        textParagraph(img.title, { size: 19, bold: true, color: COLOR_BLUE_DARK, spacingAfter: 20 }),
        imageParagraph(img)
      );
    }
    alurChildren.push(buildTable(stepsSheet, false));
    sections.push({
      properties: pageProps(false),
      footers: { default: footer },
      children: alurChildren,
    });
  }

  otherSheets.forEach((sheet) => sections.push(makeSheetSection(sheet, false)));

  const doc = new Document({
    creator: 'Portal HSE Mayapada Hospital Kuningan (MHKN)',
    title: options.title,
    sections,
  });

  const blob = await Packer.toBlob(doc);
  return blob.type ? blob : new Blob([blob], { type: DOCX_MIME });
}

export async function downloadExportWord(
  options: ExportWorkbookOptions
): Promise<void> {
  const blob = await buildExportWordBlob(options);
  triggerDownload(blob, buildExportFileName(options.slug, options.yearLabel, 'docx'));
}
