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
  loadMayapadaLogoPng,
  triggerDownload,
  type ExportSheetData,
  type ExportWorkbookOptions,
} from './exportAllData';
import { formatSignatureDateTime } from './exportSignature';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const COLOR_BLUE = '0054A6';
const COLOR_BLUE_DARK = '003B73';
const COLOR_TEXT = '1E293B';
const COLOR_MUTED = '475569';
const COLOR_SUBTLE = '64748B';
const COLOR_GRID = 'CBD5E1';
const COLOR_ZEBRA = 'F4F8FC';
const COLOR_HEADER_BG = 'DCE9F5';
const COLOR_GREEN = '00A651';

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
  const logo = await loadMayapadaLogoPng();

  const border = { style: BorderStyle.SINGLE, size: 4, color: COLOR_GRID };
  const cellBorders = { top: border, bottom: border, left: border, right: border };

  const bodySize = (colCount: number) => (colCount > 20 ? 13 : colCount > 14 ? 14 : 16); // half-points: 6,5pt / 7pt / 8pt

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
            shading: { type: ShadingType.CLEAR, fill: COLOR_HEADER_BG },
            borders: {
              ...cellBorders,
              bottom: { style: BorderStyle.SINGLE, size: 12, color: COLOR_BLUE },
            },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 40, bottom: 40, left: colCount > 14 ? 40 : 70, right: colCount > 14 ? 40 : 70 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 0, before: 0 },
                children: [
                  new TextRun({
                    text: header,
                    size,
                    bold: true,
                    color: COLOR_BLUE_DARK,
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
              margins: { top: 30, bottom: 30, left: colCount > 14 ? 40 : 70, right: colCount > 14 ? 40 : 70 },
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
        // docx menukar width/height sendiri untuk LANDSCAPE; selalu kirim
        // dimensi potret A4 agar halaman lebar benar-benar landscape dan
        // tabel lebar tidak terpotong kanan.
        width: A4_W,
        height: A4_H,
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

  /** Kop surat format Pratinjau & Export: logo + nama RS + unit + alamat + garis aksen + judul + metadata. */
  const letterheadChildren = (landscape: boolean): DocChild[] => {
    const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
    const totalW = contentWidthTwips(landscape);
    const logoW = logo ? 2600 : 0;
    const textW = totalW - logoW;
    const kopCells = [
      ...(logo
        ? [
            new TableCell({
              width: { size: logoW, type: WidthType.DXA },
              borders: noBorders,
              verticalAlign: VerticalAlign.CENTER,
              children: [
                new Paragraph({
                  spacing: { after: 0, before: 0 },
                  children: [
                    new ImageRun({
                      type: 'png',
                      data: logo.bytes,
                      transformation: { width: 150, height: 45 },
                    }),
                  ],
                }),
              ],
            }),
          ]
        : []),
      new TableCell({
        width: { size: textW, type: WidthType.DXA },
        borders: {
          ...noBorders,
          left: logo
            ? { style: BorderStyle.SINGLE, size: 4, color: COLOR_GRID }
            : noBorder,
        },
        verticalAlign: VerticalAlign.CENTER,
        margins: { left: 160 },
        children: [
          textParagraph(meta.hospitalName, { size: 24, bold: true, color: COLOR_BLUE, spacingAfter: 10 }),
          textParagraph(meta.unitLine, { size: 18, color: COLOR_TEXT, spacingAfter: 10 }),
          textParagraph(meta.addressLine, { size: 15, color: COLOR_SUBTLE, spacingAfter: 0 }),
        ],
      }),
    ];
    return [
      new Table({
        width: { size: totalW, type: WidthType.DXA },
        columnWidths: logo ? [logoW, textW] : [textW],
        layout: TableLayoutType.FIXED,
        borders: { ...noBorders, insideHorizontal: noBorder, insideVertical: noBorder },
        rows: [new TableRow({ children: kopCells })],
      }),
      new Paragraph({
        spacing: { after: 140, before: 60 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 12, color: COLOR_BLUE, space: 1 },
        },
        children: [
          new TextRun({
            text: '─'.repeat(10),
            size: 8,
            color: COLOR_GREEN,
            font: 'Calibri',
          }),
        ],
      }),
      textParagraph(options.title, { size: 30, bold: true, color: '0F172A', spacingAfter: 40 }),
      textParagraph(
        `Periode: ${meta.yearDisplay} · Di-export: ${meta.generatedAt}${options.preparedBy ? ` · Oleh: ${options.preparedBy}` : ''}`,
        { size: 17, color: COLOR_MUTED, spacingAfter: 160 }
      ),
    ];
  };

  const makeSheetSection = (sheet: ExportSheetData, withDocHeader: boolean) => {
    const landscape = sheet.headers.length > 7;
    const children: DocChild[] = [];

    if (withDocHeader) {
      children.push(...letterheadChildren(landscape));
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

  const docHeaderChildren = (): DocChild[] => letterheadChildren(false);

  const sections: ReturnType<typeof makeSheetSection>[] = [];
  recapSheets.forEach((sheet, i) => sections.push(makeSheetSection(sheet, i === 0)));

  const grafikChildren: DocChild[] = [];
  if (recapSheets.length === 0) grafikChildren.push(...docHeaderChildren());
  grafikChildren.push(
    textParagraph('Grafik', { size: 23, bold: true, color: COLOR_BLUE_DARK, spacingAfter: 40 }),
    textParagraph(
      'Grafik dibangun dari data export yang sama dengan tabel rekapitulasi dan data pada dokumen ini.',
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
      // Keterangan di bawah grafik (mis. total persentase kasus).
      if (img.caption) {
        grafikChildren.push(
          textParagraph(img.caption, {
            size: 17,
            bold: true,
            color: COLOR_BLUE_DARK,
            align: AlignmentType.CENTER,
            spacingAfter: 200,
          })
        );
      }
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

  // Blok tanda tangan (format Pratinjau & Export) di akhir dokumen.
  // Margin sel kiri-kanan diperlebar agar garis tanda tangan tiap orang
  // (border atas paragraf nama, selebar isi sel) terpisah jelas dari garis
  // penandatangan sebelahnya dan tidak menyatu/menempel.
  const SIG_CELL_MARGIN = 300;
  // Perkiraan baris nama terpanjang agar jabatan keempat penandatangan
  // sejajar: nama yang lebih pendek diberi baris kosong penyeimbang.
  const sigNameLines = (name: string) => Math.max(1, Math.ceil(name.length / 24));
  const sigMaxNameLines = Math.max(...meta.signatories.map((s) => sigNameLines(s.name)));
  const signatoryCell = (sig: (typeof meta.signatories)[number], width: number) => {
    const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const namePadLines = sigMaxNameLines - sigNameLines(sig.name);
    return new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
      margins: { left: SIG_CELL_MARGIN, right: SIG_CELL_MARGIN },
      children: [
        textParagraph(`${sig.role}:`, {
          size: 17,
          color: COLOR_MUTED,
          align: AlignmentType.CENTER,
          spacingAfter: 0,
        }),
        textParagraph('', { size: 17, spacingAfter: 0 }),
        textParagraph('', { size: 17, spacingAfter: 0 }),
        textParagraph('', { size: 17, spacingAfter: 0 }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 20, before: 0 },
          border: {
            top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8', space: 4 },
          },
          children: [
            new TextRun({ text: sig.name, size: 17, bold: true, color: '0F172A', font: 'Calibri' }),
          ],
        }),
        ...Array.from({ length: namePadLines }, () =>
          textParagraph('', { size: 17, spacingAfter: 0 })
        ),
        textParagraph(sig.title, {
          size: 15,
          color: COLOR_SUBTLE,
          align: AlignmentType.CENTER,
          spacingAfter: 0,
        }),
      ],
    });
  };
  // Para penandatangan berjajar menyamping horizontal dalam satu baris
  // (umumnya empat; ekspor Inspeksi Tenant dua orang).
  const sigCount = Math.max(meta.signatories.length, 1);
  const sigColW = Math.floor(contentWidthTwips(false) / sigCount);
  if (!options.hidePengesahan) sections.push({
    properties: pageProps(false),
    footers: { default: footer },
    children: [
      textParagraph('Pengesahan Dokumen', {
        size: 23,
        bold: true,
        color: COLOR_BLUE_DARK,
        spacingAfter: 40,
      }),
      new Paragraph({
        spacing: { after: 240, before: 0 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 12, color: COLOR_BLUE, space: 1 },
        },
        children: [new TextRun({ text: '', size: 8, font: 'Calibri' })],
      }),
      new Table({
        width: { size: contentWidthTwips(false), type: WidthType.DXA },
        columnWidths: meta.signatories.map(() => sigColW),
        layout: TableLayoutType.FIXED,
        borders: {
          top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        },
        rows: [
          new TableRow({
            children: meta.signatories.map((sig) => signatoryCell(sig, sigColW)),
          }),
        ],
      }),
    ],
  });

  // Tanda tangan pengekspor & verifikator (bila ditandatangani digital)
  const exportSignatureEntries: { role: string; sig: NonNullable<typeof options.exporterSignature> }[] = [];
  if (options.exporterSignature) {
    exportSignatureEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: options.exporterSignature });
  }
  if (options.verifierSignature) {
    exportSignatureEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: options.verifierSignature });
  }
  if (exportSignatureEntries.length > 0) {
    const children: Paragraph[] = [
      textParagraph('Tanda Tangan Export', {
        size: 23,
        bold: true,
        color: COLOR_BLUE_DARK,
        spacingAfter: 40,
      }),
    ];
    for (const { role, sig } of exportSignatureEntries) {
      children.push(
        textParagraph(`${role}:`, { size: 18, color: '475569', spacingAfter: 60 })
      );
      if (sig.signatureDataUrl) {
        const base64 = sig.signatureDataUrl.split(',')[1] ?? '';
        if (base64) {
          const binary = atob(base64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [
                new ImageRun({ type: 'png', data: bytes, transformation: { width: 190, height: 60 } }),
              ],
            })
          );
        }
      }
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8', space: 1 } },
          children: [new TextRun({ text: '', size: 8, font: 'Calibri' })],
        }),
        textParagraph(sig.name, { size: 20, bold: true, color: '0F172A', spacingAfter: 20 })
      );
      if (sig.title) {
        children.push(textParagraph(sig.title, { size: 17, color: '64748B', spacingAfter: 20 }));
      }
      children.push(
        textParagraph(`Ditandatangani: ${formatSignatureDateTime(sig.signedAt)} WIB`, {
          size: 17,
          color: '64748B',
          spacingAfter: 320,
        })
      );
    }
    sections.push({ properties: pageProps(false), footers: { default: footer }, children });
  }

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
