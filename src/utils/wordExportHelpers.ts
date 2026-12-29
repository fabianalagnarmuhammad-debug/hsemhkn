import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageBreak,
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
} from 'docx';
import type { IncidentReport } from '../types/hse';
import {
  B3_EVENT_KIND_OPTIONS,
  B3_MATERIAL_OPTIONS,
  B3_SPILL_DOC_CODE,
  INCIDENT_TYPE_CATALOG,
  collectBloodCheckLabAttachments,
  evaluateBloodFollowUpStatus,
  isDigitalSignatureImage,
  normalizeBloodCheckRounds,
  resolveB3SpillFormData,
  resolveIncidentType,
  resolveInvestigationPdca,
} from './incidentWorkflow';
import { displayInvestigationUnit } from './unitLabels';
import {
  FIRST_REPORTER_OPTIONS,
  INCIDENT_WORK_SCOPE_OPTIONS,
  KARYAWAN_TETAP_OPTIONS,
  KARYAWAN_TIDAK_TETAP_OPTIONS,
  OFFICER_IMPACT_OPTIONS,
  WORK_ACCIDENT_DOC_CODE,
  formatIndonesianDateShort,
  formatVictimStatusLabel,
  resolveWorkAccidentFormData,
} from './workAccidentForm';
import type {
  PrintableReportData,
  ReportSignatory,
  ReportTemplateStyle,
} from './exportHelpers';
import { buildMcfaFormSections } from './mcfaBeritaAcaraForm';
import {
  DISASTER_DRILL_CONCLUSION_AREAS,
  DISASTER_DRILL_EVALUATION_AREAS,
  DISASTER_DRILL_REPORT_FORM_CODE,
} from './disasterDrillReportForm';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const FONT_SANS = 'Calibri';
const FONT_MONO = 'Consolas';

const COLOR_BLUE = '0054A6';
const COLOR_BLUE_DARK = '003B73';
const COLOR_GREEN = '00A651';
const COLOR_TEXT = '0F172A';
const COLOR_BODY = '1E293B';
const COLOR_MUTED = '475569';
const COLOR_SUBTLE = '64748B';
const COLOR_BORDER = 'CBD5E1';
const COLOR_BORDER_LIGHT = 'E2E8F0';
const COLOR_BORDER_DARK = '1E293B';
const COLOR_TABLE_GRID = '94A3B8';
const COLOR_BG_HEADER = 'EEF5FC';
const COLOR_BG_SLATE = 'F8FAFC';
const COLOR_BG_SECTION = 'E2E8F0';
const COLOR_BG_AMBER = 'FFFBEB';
const COLOR_BORDER_AMBER = 'FCD34D';

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'FFFFFF',
};

const ALL_NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
};

interface ResolvedImageAsset {
  bytes: Uint8Array;
  width: number;
  height: number;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Reads natural pixel dimensions of a PNG data URL so Word embeds logos with
 * exact aspect ratio and zero stretching.
 */
async function resolvePngImageAsset(
  pngDataUrl: string,
  targetHeightPx: number,
  maxWidthPx: number
): Promise<ResolvedImageAsset | null> {
  if (!pngDataUrl || !pngDataUrl.startsWith('data:image/png;base64,')) {
    return null;
  }
  const bytes = dataUrlToBytes(pngDataUrl);
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return { bytes, width: Math.min(maxWidthPx, Math.round(targetHeightPx * 3.6)), height: targetHeightPx };
  }

  return new Promise<ResolvedImageAsset>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const natW = img.naturalWidth || 320;
      const natH = img.naturalHeight || 88;
      const ratio = natW / Math.max(1, natH);
      let width = Math.round(targetHeightPx * ratio);
      let height = targetHeightPx;
      if (width > maxWidthPx) {
        width = maxWidthPx;
        height = Math.max(16, Math.round(maxWidthPx / ratio));
      }
      resolve({ bytes, width, height });
    };
    img.onerror = () => {
      resolve({
        bytes,
        width: Math.min(maxWidthPx, Math.round(targetHeightPx * 3.6)),
        height: targetHeightPx,
      });
    };
    img.src = pngDataUrl;
  });
}

/**
 * Resolves PNG, JPEG, or WebP data URLs into PNG bytes + aspect-preserved dimensions
 * for embedding into native Word (.docx) documents.
 */
async function resolveAnyImageAsset(
  dataUrl: string | undefined | null,
  targetHeightPx: number,
  maxWidthPx: number
): Promise<ResolvedImageAsset | null> {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  if (dataUrl.startsWith('data:image/png;base64,')) {
    return resolvePngImageAsset(dataUrl, targetHeightPx, maxWidthPx);
  }
  if (
    !dataUrl.startsWith('data:image/jpeg;base64,') &&
    !dataUrl.startsWith('data:image/jpg;base64,') &&
    !dataUrl.startsWith('data:image/webp;base64,')
  ) {
    return null;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }
  return new Promise<ResolvedImageAsset | null>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const natW = img.naturalWidth || 640;
        const natH = img.naturalHeight || 420;
        const scale = Math.min(1, 900 / Math.max(natW, natH));
        const cw = Math.max(1, Math.round(natW * scale));
        const ch = Math.max(1, Math.round(natH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        const pngUrl = canvas.toDataURL('image/png');
        const bytes = dataUrlToBytes(pngUrl);
        const ratio = natW / Math.max(1, natH);
        let width = Math.round(targetHeightPx * ratio);
        let height = targetHeightPx;
        if (width > maxWidthPx) {
          width = maxWidthPx;
          height = Math.max(24, Math.round(maxWidthPx / ratio));
        }
        resolve({ bytes, width, height });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

async function resolveSignatureAsset(
  value: string | undefined | null,
  targetHeightPx = 38,
  maxWidthPx = 135
): Promise<ResolvedImageAsset | null> {
  if (!value || !isDigitalSignatureImage(value)) return null;
  return resolvePngImageAsset(value, targetHeightPx, maxWidthPx);
}

/**
 * Loads the uploaded transparent K3 logo PNG (/assets/logo-k3-transparent.png)
 * so Word exports display the exact same K3 logo used across portal previews.
 */
async function renderK3EmblemAsset(sizePx = 42): Promise<ResolvedImageAsset | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }
  try {
    const res = await fetch('/assets/logo-k3-transparent.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        typeof reader.result === 'string'
          ? resolve(reader.result)
          : reject(new Error('Invalid K3 logo PNG'));
      reader.onerror = () => reject(new Error('Failed reading K3 logo blob'));
      reader.readAsDataURL(blob);
    });
    return await resolvePngImageAsset(dataUrl, sizePx, sizePx);
  } catch {
    return null;
  }
}

function makeImageRun(asset: ResolvedImageAsset): ImageRun {
  return new ImageRun({
    data: asset.bytes,
    type: 'png',
    transformation: {
      width: asset.width,
      height: asset.height,
    },
  });
}

function multilineParagraphs(
  text: string,
  options?: {
    size?: number;
    bold?: boolean;
    italics?: boolean;
    color?: string;
    font?: string;
    spacingAfter?: number;
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
  }
): Paragraph[] {
  const lines = String(text ?? '-').split(/\r?\n/);
  return lines.map(
    (line, idx) =>
      new Paragraph({
        alignment: options?.alignment,
        spacing: {
          before: 0,
          after: idx === lines.length - 1 ? (options?.spacingAfter ?? 0) : 30,
          line: 240,
        },
        children: [
          new TextRun({
            text: line || ' ',
            size: options?.size ?? 18,
            bold: options?.bold,
            italics: options?.italics,
            color: options?.color ?? COLOR_BODY,
            font: options?.font ?? FONT_SANS,
          }),
        ],
      })
  );
}

function bulletTextRun(selected: boolean, label: string, size = 17): TextRun[] {
  return [
    new TextRun({
      text: selected ? '● ' : '○ ',
      size,
      bold: selected,
      color: selected ? COLOR_BLUE : COLOR_SUBTLE,
      font: FONT_SANS,
    }),
    new TextRun({
      text: label,
      size,
      bold: selected,
      color: selected ? COLOR_TEXT : COLOR_MUTED,
      font: FONT_SANS,
    }),
  ];
}

function checkboxTextRun(selected: boolean, label: string, size = 18): TextRun[] {
  return [
    new TextRun({
      text: selected ? '☑ ' : '☐ ',
      size: size + 1,
      bold: selected,
      color: selected ? COLOR_TEXT : COLOR_MUTED,
      font: FONT_SANS,
    }),
    new TextRun({
      text: label,
      size,
      bold: selected,
      color: COLOR_TEXT,
      font: FONT_SANS,
    }),
  ];
}

function triggerDocxBlobDownload(blob: Blob, filenameBase: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${filenameBase}.docx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates a native Microsoft Word (.docx) report matching the exact
 * ReportExportModal PDF preview (Mayapada letterhead, green bar, title & meta,
 * clean data table, optional Ringkas / Verifikasi note, signatory approval block —
 * with NO summary metrics box).
 */

const MCFA_BLACK_BORDER = { style: BorderStyle.SINGLE, size: 8, color: '000000' };
const MCFA_ALL_BLACK = {
  top: MCFA_BLACK_BORDER,
  bottom: MCFA_BLACK_BORDER,
  left: MCFA_BLACK_BORDER,
  right: MCFA_BLACK_BORDER,
};

function mcfaPara(
  text: string,
  opts: { bold?: boolean; size?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}
): Paragraph {
  return new Paragraph({
    alignment: opts.align,
    spacing: { before: 0, after: 0, line: 260 },
    children: [
      new TextRun({ text, bold: opts.bold, size: opts.size ?? 20, color: '000000', font: 'Arial' }),
    ],
  });
}

/**
 * Dokumen Word Berita Acara Kejadian Fire Alarm persis formulir
 * MHKN/K3/033/2025-00: kop logo + judul tengah + logo K3, tabel A–D
 * bergaris hitam, kotak pilihan, kode kiri bawah, kotak penandatangan.
 */
async function buildMcfaBeritaAcaraDocxDocument(
  report: PrintableReportData,
  pngLogoDataUrl: string,
  defaultSignatories: ReportSignatory[]
): Promise<Document> {
  const d = report.mcfaBeritaAcara;
  if (!d) throw new Error('Data berita acara MCFA tidak ditemukan.');
  const sigs =
    report.signatories && report.signatories.length > 0 ? report.signatories : defaultSignatories;
  const [logoAsset, k3Asset] = await Promise.all([
    resolvePngImageAsset(pngLogoDataUrl, 26, 120),
    renderK3EmblemAsset(32),
  ]);
  const sigAssets = await Promise.all(
    sigs.map((sig) => resolveSignatureAsset(sig.signatureDataUrl, 44, 150))
  );
  const children: (Paragraph | Table)[] = [];

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: NO_BORDER,
        insideHorizontal: NO_BORDER, insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 18, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              borders: ALL_NO_BORDERS,
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: logoAsset ? [makeImageRun(logoAsset)] : [new TextRun({ text: 'mayapada hospital', size: 16, font: 'Arial' })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 72, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              borders: ALL_NO_BORDERS,
              children: [
                mcfaPara('FORMULIR BERITA ACARA KEJADIAN FIRE ALARM', {
                  bold: true,
                  size: 22,
                  align: AlignmentType.CENTER,
                }),
              ],
            }),
            new TableCell({
              width: { size: 10, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              borders: ALL_NO_BORDERS,
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 0, after: 0 },
                  children: k3Asset ? [makeImageRun(k3Asset)] : [new TextRun({ text: 'K3', size: 16, font: 'Arial' })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  const mcfaSections = buildMcfaFormSections(d);
  mcfaSections.forEach((sec, secIdx) => {
    if (secIdx === 3) {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          layout: TableLayoutType.FIXED,
          borders: {
            top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: NO_BORDER,
            insideHorizontal: NO_BORDER, insideVertical: NO_BORDER,
          },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: ALL_NO_BORDERS,
                  children: [new Paragraph({ pageBreakBefore: true, spacing: { before: 0, after: 0 }, children: logoAsset ? [makeImageRun(logoAsset)] : [new TextRun({ text: 'mayapada hospital', size: 16, font: 'Arial' })] })],
                }),
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: ALL_NO_BORDERS,
                  children: [new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { before: 0, after: 0 }, children: k3Asset ? [makeImageRun(k3Asset)] : [new TextRun({ text: 'K3', size: 16, font: 'Arial' })] })],
                }),
              ],
            }),
          ],
        })
      );
    }
    children.push(
      new Paragraph({
        spacing: { before: 220, after: 40 },
        children: [new TextRun({ text: sec.heading, bold: true, size: 20, color: '000000', font: 'Arial' })],
      })
    );
    const rows: TableRow[] = [
      new TableRow({
        children: [
          new TableCell({ width: { size: 7, type: WidthType.PERCENTAGE }, borders: MCFA_ALL_BLACK, children: [mcfaPara('No', { align: AlignmentType.CENTER })] }),
          new TableCell({ width: { size: 36, type: WidthType.PERCENTAGE }, borders: MCFA_ALL_BLACK, children: [mcfaPara('Uraian', { align: AlignmentType.CENTER })] }),
          new TableCell({ width: { size: 57, type: WidthType.PERCENTAGE }, borders: MCFA_ALL_BLACK, children: [mcfaPara('Detail Isian', { align: AlignmentType.CENTER })] }),
        ],
      }),
    ];
    for (const row of sec.rows) {
      const detailChildren: Paragraph[] = row.options
        ? row.options.map((opt) =>
            mcfaPara(
              `${opt.checked ? '☑' : '☐'} ${opt.label}${opt.label === 'Lainnya' ? `: ${opt.otherText ?? ''}` : ''}`,
              { bold: opt.bold }
            )
          )
        : [mcfaPara(`${row.valuePrefix ? `${row.valuePrefix} ` : ''}${row.value ?? ''}`)];
      rows.push(
        new TableRow({
          height: row.minHeightPx
            ? { value: Math.round(row.minHeightPx * 15), rule: 'atLeast' }
            : undefined,
          children: [
            new TableCell({ width: { size: 7, type: WidthType.PERCENTAGE }, borders: MCFA_ALL_BLACK, verticalAlign: VerticalAlign.CENTER, children: [mcfaPara(row.no, { align: AlignmentType.CENTER })] }),
            new TableCell({ width: { size: 36, type: WidthType.PERCENTAGE }, borders: MCFA_ALL_BLACK, verticalAlign: VerticalAlign.CENTER, children: [mcfaPara(row.label)] }),
            new TableCell({ width: { size: 57, type: WidthType.PERCENTAGE }, borders: MCFA_ALL_BLACK, verticalAlign: VerticalAlign.CENTER, children: detailChildren }),
          ],
        })
      );
    }
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        columnWidths: [600, 3100, 4900],
        layout: TableLayoutType.FIXED,
        borders: {
          ...MCFA_ALL_BLACK,
          insideHorizontal: MCFA_BLACK_BORDER,
          insideVertical: MCFA_BLACK_BORDER,
        },
        rows,
      })
    );
    if (secIdx === 2) children.push(mcfaPara('MHKN/K3/033/2025-00', { size: 16 }));
  });

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: { style: BorderStyle.SINGLE, size: 6, color: '999999' },
        bottom: { style: BorderStyle.SINGLE, size: 6, color: '999999' },
        left: { style: BorderStyle.SINGLE, size: 6, color: '999999' },
        right: { style: BorderStyle.SINGLE, size: 6, color: '999999' },
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          children: sigs.map(
            (sig, idx) =>
              new TableCell({
                width: { size: 33, type: WidthType.PERCENTAGE },
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 6, color: '999999' },
                  bottom: NO_BORDER,
                  left: idx === 0 ? { style: BorderStyle.SINGLE, size: 6, color: '999999' } : NO_BORDER,
                  right: idx === sigs.length - 1 ? { style: BorderStyle.SINGLE, size: 6, color: '999999' } : NO_BORDER,
                },
                margins: { top: 120, bottom: 60, left: 180, right: 180 },
                children: [
                  mcfaPara(sig.heading),
                  new Paragraph({
                    spacing: { before: 60, after: 60 },
                    children: sigAssets[idx]
                      ? [makeImageRun(sigAssets[idx] as ResolvedImageAsset)]
                      : [new TextRun({ text: ' ', size: 20 })],
                  }),
                  mcfaPara(sig.name),
                  mcfaPara(sig.role),
                ],
              })
          ),
        }),
        new TableRow({
          children: [
            new TableCell({
              columnSpan: Math.max(1, sigs.length),
              borders: {
                top: NO_BORDER,
                bottom: { style: BorderStyle.SINGLE, size: 6, color: '999999' },
                left: { style: BorderStyle.SINGLE, size: 6, color: '999999' },
                right: { style: BorderStyle.SINGLE, size: 6, color: '999999' },
              },
              margins: { top: 160, bottom: 220, left: 180, right: 180 },
              children: [
                mcfaPara(`Tanggal   : ${d.tanggalTandaTangan || ''}`),
                mcfaPara(`Jam       : ${d.jamTandaTangan || ''}`),
              ],
            }),
          ],
        }),
      ],
    })
  );
  children.push(mcfaPara('MHKN/K3/033/2025-00', { size: 16 }));

  const exportEntries: { role: string; sig: NonNullable<PrintableReportData['exporterSignature']> }[] = [];
  if (report.exporterSignature) exportEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: report.exporterSignature });
  if (report.verifierSignature) exportEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: report.verifierSignature });
  for (const { role, sig } of exportEntries) {
    const asset = await resolveSignatureAsset(sig.signatureDataUrl, 52, 190);
    children.push(
      new Paragraph({
        spacing: { before: 300, after: 40 },
        children: [new TextRun({ text: 'Tanda Tangan Export', bold: true, size: 20, color: '000000', font: 'Arial' })],
      }),
      mcfaPara(`${role}:`),
      new Paragraph({
        spacing: { before: 40, after: 40 },
        children: asset ? [makeImageRun(asset)] : [new TextRun({ text: ' ', size: 20 })],
      }),
      mcfaPara(sig.name, { bold: true }),
      mcfaPara(`Ditandatangani: ${sig.signedAt}`, { size: 17 })
    );
  }

  return new Document({
    creator: 'Portal HSE Mayapada Hospital Kuningan (MHKN)',
    title: 'FORMULIR BERITA ACARA KEJADIAN FIRE ALARM',
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.PORTRAIT, width: 11906, height: 16838 },
            margin: { top: 680, bottom: 680, left: 1700, right: 1700 },
          },
        },
        children,
      },
    ],
  });
}

const DRILL_OLIVE_FILL = 'C3BD96';

function drillPara(
  text: string,
  opts: {
    bold?: boolean;
    size?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    font?: string;
  } = {}
): Paragraph {
  return new Paragraph({
    alignment: opts.align,
    spacing: { before: 0, after: 0, line: 260 },
    children: [
      new TextRun({
        text,
        bold: opts.bold,
        size: opts.size ?? 20,
        color: '000000',
        font: opts.font ?? 'Arial',
      }),
    ],
  });
}

/** Paragraf per baris agar isian multi-baris tampil utuh di sel Word. */
function drillParas(
  text: string,
  opts: { bold?: boolean; size?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}
): Paragraph[] {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((line) => drillPara(line || ' ', opts));
}

/** Pilihan formulir drill dengan tanda ✓ pada pilihan terpilih. */
function drillChoiceText(value: string, first: string, second: string): string {
  return `${first}${value === first ? ' ✓' : ''} / ${second}${value === second ? ' ✓' : ''}`;
}

function drillCell(
  widthPct: number,
  children: Paragraph[],
  opts: { columnSpan?: number; olive?: boolean } = {}
): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    columnSpan: opts.columnSpan,
    borders: MCFA_ALL_BLACK,
    verticalAlign: VerticalAlign.CENTER,
    shading: opts.olive ? { type: ShadingType.CLEAR, fill: DRILL_OLIVE_FILL } : undefined,
    margins: { top: 40, bottom: 40, left: 90, right: 90 },
    children,
  });
}

function drillTable(columnWidths: number[], rows: TableRow[]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths,
    layout: TableLayoutType.FIXED,
    borders: {
      ...MCFA_ALL_BLACK,
      insideHorizontal: MCFA_BLACK_BORDER,
      insideVertical: MCFA_BLACK_BORDER,
    },
    rows,
  });
}

/**
 * Dokumen Word Laporan Drill Emergency Bencana persis formulir
 * MHKN/K3/034/2025-00: kop logo Mayapada kiri + logo K3 kanan, judul
 * serif tebal tengah, tabel Informasi Latar Belakang, tabel Evaluasi
 * Simulasi (pita area hijau zaitun, ✓ pada kolom terpilih, kepala
 * tabel berulang di tiap halaman), tabel SIMPULAN DAN PERENCANAAN
 * AKSI, penandatangan Pembuat Laporan/Mengetahui (K3L, Kadept
 * FMS-GA, Hospital Director), kode formulir kiri bawah, lalu tanda
 * tangan pengekspor/verifikator.
 */
async function buildDisasterDrillReportDocxDocument(
  report: PrintableReportData,
  pngLogoDataUrl: string,
  // Penandatangan formulir berasal dari payload (namaK3l dst.), bukan
  // penandatangan generik; parameter dipertahankan sejajar pola MCFA.
  _defaultSignatories: ReportSignatory[]
): Promise<Document> {
  const d = report.disasterDrillReport;
  if (!d) throw new Error('Data laporan drill emergency bencana tidak ditemukan.');
  const [logoAsset, k3Asset] = await Promise.all([
    resolvePngImageAsset(pngLogoDataUrl, 36, 170),
    renderK3EmblemAsset(44),
  ]);
  const children: (Paragraph | Table)[] = [];

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: NO_BORDER,
        insideHorizontal: NO_BORDER, insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              borders: ALL_NO_BORDERS,
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: logoAsset ? [makeImageRun(logoAsset)] : [new TextRun({ text: 'mayapada hospital', size: 16, font: 'Arial' })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              borders: ALL_NO_BORDERS,
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 0, after: 0 },
                  children: k3Asset ? [makeImageRun(k3Asset)] : [new TextRun({ text: 'K3', size: 16, font: 'Arial' })],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    drillPara('Laporan Drill Emergency Bencana', {
      bold: true,
      size: 32,
      align: AlignmentType.CENTER,
      font: 'Times New Roman',
    })
  );

  const backgroundRows: { label: string; value: string; minHeightPx?: number }[] = [
    { label: 'Tanggal simulasi', value: d.tanggalSimulasi },
    { label: 'Koordinator simulasi', value: d.koordinatorSimulasi },
    {
      label: 'Tipe dan deskripsi simulasi',
      value: [
        drillChoiceText(d.tipeSimulasi, 'Aktual', 'Simulasi'),
        ...(d.deskripsiSimulasi ? [d.deskripsiSimulasi] : []),
      ].join('\n'),
    },
    { label: '', value: 'Melibatkan.....' },
    {
      label: '',
      value: `Melibatkan komunitas secara luas : ${drillChoiceText(d.melibatkanKomunitas, 'Ya', 'Tidak')}`,
    },
    {
      label: '',
      value: `Melibatkan pimpinan-pimpinan tertinggi : ${drillChoiceText(d.melibatkanPimpinan, 'Ya', 'Tidak')}`,
    },
    { label: 'Lokasi', value: d.lokasi },
    { label: 'Unit kerja yang terlibat', value: d.unitKerjaTerlibat },
    {
      label: 'Estimasi waktu mulai simulasi',
      value: `${d.estimasiMulai ? `Estimasi: ${d.estimasiMulai} — ` : ''}Simulasi dimulai pukul : ${d.pukulMulai}`,
    },
    {
      label: 'Estimasi waktu selesai simulasi',
      value: `${d.estimasiSelesai ? `Estimasi: ${d.estimasiSelesai} — ` : ''}Simulasi selesai pukul : ${d.pukulSelesai}`,
    },
    { label: 'Tujuan umum simulasi', value: d.tujuanUmum, minHeightPx: 34 },
    { label: 'Nama petugas pencatat', value: d.namaPetugasPencatat },
    { label: 'Catatan-catatan penting', value: d.catatanPenting, minHeightPx: 34 },
  ];
  children.push(
    drillTable(
      [3375, 5125],
      [
        new TableRow({
          tableHeader: true,
          children: [
            drillCell(100, [drillPara('Informasi Latar Belakang', { align: AlignmentType.CENTER })], {
              columnSpan: 2,
            }),
          ],
        }),
        ...backgroundRows.map(
          (row) =>
            new TableRow({
              cantSplit: true,
              height: row.minHeightPx
                ? { value: Math.round(row.minHeightPx * 15), rule: 'atLeast' }
                : undefined,
              children: [
                drillCell(39.7, drillParas(row.label)),
                drillCell(60.3, drillParas(row.value)),
              ],
            })
        ),
      ]
    )
  );

  const checkCols = ['Ya, Lengkap', 'Sebagian', 'Tidak', 'N/A'] as const;
  const evalRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        drillCell(100, [drillPara('Evaluasi Simulasi', { bold: true, align: AlignmentType.CENTER })], {
          columnSpan: 6,
        }),
      ],
    }),
    new TableRow({
      tableHeader: true,
      children: [
        drillCell(39.7, [drillPara('Area Inti', { bold: true })]),
        drillCell(11.6, [drillPara('Ya, Lengkap', { bold: true })]),
        drillCell(10.7, [drillPara('Sebagian', { bold: true })]),
        drillCell(6.6, [drillPara('Tidak', { bold: true })]),
        drillCell(6.8, [drillPara('N/A', { bold: true })]),
        drillCell(24.6, [drillPara('Keterangan', { bold: true })]),
      ],
    }),
  ];
  for (const area of DISASTER_DRILL_EVALUATION_AREAS) {
    evalRows.push(
      new TableRow({
        cantSplit: true,
        children: [
          drillCell(100, [drillPara(area.label, { bold: true })], { columnSpan: 6, olive: true }),
        ],
      })
    );
    for (const item of area.items) {
      const entry = d.evaluasi[item.id];
      evalRows.push(
        new TableRow({
          cantSplit: true,
          children: [
            drillCell(39.7, drillParas(item.label)),
            ...checkCols.map((col, colIdx) =>
              drillCell(
                [11.6, 10.7, 6.6, 6.8][colIdx],
                [drillPara(entry?.value === col ? '✓' : ' ', { bold: true, size: 24, align: AlignmentType.CENTER })]
              )
            ),
            drillCell(24.6, drillParas(entry?.keterangan ?? '')),
          ],
        })
      );
    }
  }
  children.push(
    new Paragraph({ spacing: { before: 220, after: 0 }, children: [new TextRun({ text: ' ', size: 10 })] }),
    drillTable([3375, 986, 910, 561, 578, 2090], evalRows)
  );

  const actionRows: TableRow[] = [
    new TableRow({
      children: [
        drillCell(100, [drillPara('SIMPULAN DAN PERENCANAAN AKSI', { bold: true, align: AlignmentType.CENTER })], {
          columnSpan: 5,
        }),
      ],
    }),
    new TableRow({
      height: { value: 1140, rule: 'atLeast' },
      children: [
        drillCell(
          100,
          drillParas(
            `Simpulan singkat dari simulasi kedaruratan:${d.simpulanSingkat ? `\n${d.simpulanSingkat}` : ''}`
          ),
          { columnSpan: 5 }
        ),
      ],
    }),
    new TableRow({
      cantSplit: true,
      children: [
        drillCell(31, [drillPara('Isu / Konklusi')]),
        drillCell(23.5, [drillPara('Rencana Tindak Lanjut')]),
        drillCell(14.3, [drillPara('PIC')]),
        drillCell(12.8, [drillPara('Deadline')]),
        drillCell(18.4, [drillPara('Keterangan')]),
      ],
    }),
  ];
  for (const area of DISASTER_DRILL_CONCLUSION_AREAS) {
    const action = d.rencanaAksi[area.id];
    actionRows.push(
      new TableRow({
        cantSplit: true,
        children: [
          drillCell(100, [drillPara(area.label, { bold: true })], { columnSpan: 5, olive: true }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        height: { value: 360, rule: 'atLeast' },
        children: [
          drillCell(31, drillParas(action?.isu ?? '')),
          drillCell(23.5, drillParas(action?.rencana ?? '')),
          drillCell(14.3, drillParas(action?.pic ?? '')),
          drillCell(12.8, drillParas(action?.deadline ?? '')),
          drillCell(18.4, drillParas(action?.keterangan ?? '')),
        ],
      })
    );
  }
  children.push(
    new Paragraph({ spacing: { before: 220, after: 0 }, children: [new TextRun({ text: ' ', size: 10 })] }),
    drillTable([2635, 1998, 1216, 1088, 1563], actionRows)
  );

  const formSignatories = [
    { name: d.namaK3l ?? '', role: 'K3L' },
    { name: d.namaKadeptFmsga ?? '', role: 'Kadept FMS-GA' },
    { name: d.namaHospitalDirector ?? '', role: 'Hospital Director' },
  ];
  const sigCell = (childrenCell: Paragraph[], bottomLine = false): TableCell =>
    new TableCell({
      width: { size: 33, type: WidthType.PERCENTAGE },
      borders: {
        top: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        bottom: bottomLine ? MCFA_BLACK_BORDER : NO_BORDER,
      },
      margins: { top: 40, bottom: 40, left: 360, right: 360 },
      children: childrenCell,
    });
  children.push(
    new Paragraph({ spacing: { before: 360, after: 0 }, children: [new TextRun({ text: ' ', size: 10 })] }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      columnWidths: [2833, 2833, 2834],
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: NO_BORDER,
        insideHorizontal: NO_BORDER, insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          children: [
            sigCell([drillPara('Pembuat Laporan')]),
            sigCell([drillPara('Mengetahui')]),
            sigCell([drillPara(' ')]),
          ],
        }),
        new TableRow({
          height: { value: 1080, rule: 'atLeast' },
          children: formSignatories.map((sig) =>
            sigCell(drillParas(sig.name, { align: AlignmentType.CENTER }), true)
          ),
        }),
        new TableRow({
          children: formSignatories.map((sig) =>
            sigCell([drillPara(sig.role, { align: AlignmentType.CENTER })])
          ),
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 600, after: 0 },
      children: [
        new TextRun({ text: DISASTER_DRILL_REPORT_FORM_CODE, size: 16, color: '000000', font: 'Arial' }),
      ],
    })
  );

  const exportEntries: {
    heading: string;
    role: string;
    sig: NonNullable<PrintableReportData['exporterSignature']>;
  }[] = [];
  if (report.exporterSignature)
    exportEntries.push({ heading: 'Tanda Tangan Export', role: 'Di-export dan ditandatangani oleh', sig: report.exporterSignature });
  if (report.verifierSignature)
    exportEntries.push({ heading: 'Tanda Tangan Verifikator', role: 'Diverifikasi dan ditandatangani oleh', sig: report.verifierSignature });
  for (const { heading, role, sig } of exportEntries) {
    const asset = await resolveSignatureAsset(sig.signatureDataUrl, 52, 190);
    children.push(
      new Paragraph({
        spacing: { before: 300, after: 40 },
        children: [new TextRun({ text: heading, bold: true, size: 20, color: '000000', font: 'Arial' })],
      }),
      drillPara(`${role}:`),
      new Paragraph({
        spacing: { before: 40, after: 40 },
        children: asset ? [makeImageRun(asset)] : [new TextRun({ text: ' ', size: 20 })],
      }),
      drillPara(sig.name, { bold: true }),
      drillPara(`Ditandatangani: ${sig.signedAt}`, { size: 17 })
    );
  }

  return new Document({
    creator: 'Portal HSE Mayapada Hospital Kuningan (MHKN)',
    title: 'Laporan Drill Emergency Bencana',
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.PORTRAIT, width: 11906, height: 16838 },
            margin: { top: 680, bottom: 680, left: 1700, right: 1700 },
          },
        },
        children,
      },
    ],
  });
}

export async function buildGeneralReportDocxDocument(
  report: PrintableReportData,
  pngLogoDataUrl: string,
  options: {
    customTitle?: string;
    templateStyle?: ReportTemplateStyle;
    totalRowCount?: number;
    defaultSignatories: ReportSignatory[];
    verificationTitle: string;
    verificationBody: string;
  }
): Promise<Document> {
  if (report.disasterDrillReport) {
    return buildDisasterDrillReportDocxDocument(report, pngLogoDataUrl, options.defaultSignatories);
  }
  if (report.mcfaBeritaAcara) {
    return buildMcfaBeritaAcaraDocxDocument(report, pngLogoDataUrl, options.defaultSignatories);
  }
  const finalTitle = options.customTitle?.trim() || report.title;
  const templateStyle: ReportTemplateStyle = options.templateStyle ?? 'lengkap';
  const totalRowCount = options.totalRowCount ?? report.rows.length;
  const sigs = report.hideSignatories
    ? []
    : report.signatories && report.signatories.length > 0
      ? report.signatories
      : options.defaultSignatories;

  const isWide = report.headers.length > 7;
  const isVeryWide = report.headers.length > 9;
  const logoAsset = await resolvePngImageAsset(pngLogoDataUrl, 34, 140);

  // Compute balanced column widths proportional to header + cell content length
  const rawWeights = report.headers.map((header, colIdx) => {
    const hLen = header.length;
    const maxCell = report.rows.reduce((max, row) => {
      const longestLine = String(row[colIdx] ?? '')
        .split('\n')
        .reduce((m, s) => Math.max(m, s.length), 0);
      return Math.max(max, Math.min(longestLine, 36));
    }, 0);
    const minW = colIdx === 0 ? 7 : 6;
    return Math.max(minW, Math.min(34, Math.max(hLen + 2, maxCell)));
  });
  const totalWeight = rawWeights.reduce((a, b) => a + b, 0) || 1;
  const colPercents = rawWeights.map((w) => Math.max(5, Math.round((w / totalWeight) * 100)));
  const percentSum = colPercents.reduce((a, b) => a + b, 0);
  if (colPercents.length > 0 && percentSum !== 100) {
    colPercents[colPercents.length - 1] = Math.max(
      5,
      colPercents[colPercents.length - 1] + (100 - percentSum)
    );
  }

  const children: (Paragraph | Table)[] = [];

  // 1. Official Mayapada Hospital Kop Surat (horizontal logo + divider + hospital identity + blue bottom border)
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
        bottom: { style: BorderStyle.SINGLE, size: 16, color: COLOR_BLUE },
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: isWide ? 18 : 26, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 0, bottom: 100, left: 0, right: 120 },
              borders: ALL_NO_BORDERS,
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: logoAsset
                    ? [makeImageRun(logoAsset)]
                    : [
                        new TextRun({
                          text: 'MAYAPADA HOSPITAL',
                          bold: true,
                          size: 20,
                          color: COLOR_BLUE,
                          font: FONT_SANS,
                        }),
                      ],
                }),
              ],
            }),
            new TableCell({
              width: { size: isWide ? 82 : 74, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 0, bottom: 100, left: 160, right: 0 },
              borders: {
                top: NO_BORDER,
                bottom: NO_BORDER,
                right: NO_BORDER,
                left: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER_LIGHT },
              },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 20 },
                  children: [
                    new TextRun({
                      text: 'MAYAPADA HOSPITAL KUNINGAN (MHKN)',
                      bold: true,
                      size: 20,
                      color: COLOR_BLUE,
                      font: FONT_SANS,
                    }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 15 },
                  children: [
                    new TextRun({
                      text: 'Unit Health Safety Environment (HSE)',
                      size: 17,
                      color: COLOR_MUTED,
                      font: FONT_SANS,
                    }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: 'Jl. H.R. Rasuna Said Kav. C-17, Karet Kuningan, Jakarta Selatan',
                      size: 15,
                      color: COLOR_SUBTLE,
                      font: FONT_SANS,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  // 2. Compact Mayapada Green Accent Bar
  children.push(
    new Table({
      width: { size: isWide ? 10 : 14, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        bottom: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          height: { value: 45, rule: 'exact' },
          children: [
            new TableCell({
              shading: { fill: COLOR_GREEN, type: ShadingType.CLEAR, color: 'auto' },
              borders: ALL_NO_BORDERS,
              margins: { top: 0, bottom: 0, left: 0, right: 0 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0, line: 40 },
                  children: [new TextRun({ text: ' ', size: 2 })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  // 3. Report Title & Meta Lines
  children.push(
    new Paragraph({
      spacing: { before: 120, after: report.metaLines && report.metaLines.length > 0 ? 40 : 120 },
      children: [
        new TextRun({
          text: finalTitle,
          bold: true,
          size: 24,
          color: COLOR_TEXT,
          font: FONT_SANS,
        }),
      ],
    })
  );

  if (report.metaLines && report.metaLines.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 0, after: 120 },
        children: report.metaLines.flatMap((line, idx) => [
          ...(idx > 0
            ? [
                new TextRun({
                  text: '    ·    ',
                  size: 17,
                  color: COLOR_SUBTLE,
                  font: FONT_SANS,
                }),
              ]
            : []),
          new TextRun({
            text: line,
            size: 17,
            color: '334155',
            font: FONT_SANS,
          }),
        ]),
      })
    );
  }

  // 4. Data Table (#EEF5FC header, #003B73 text, repeating header row on every page, full grid borders)
  const cellFontSize = isVeryWide ? 15 : 17;
  const headerFontSize = isVeryWide ? 15 : 17;

  const headerTopBottomBorder = { style: BorderStyle.SINGLE, size: 10, color: COLOR_BLUE };
  const headerSideBorder = { style: BorderStyle.SINGLE, size: 6, color: COLOR_TABLE_GRID };
  const bodyCellBorder = { style: BorderStyle.SINGLE, size: 4, color: COLOR_TABLE_GRID };

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: report.headers.map(
      (header, idx) =>
        new TableCell({
          width: { size: colPercents[idx], type: WidthType.PERCENTAGE },
          shading: { fill: COLOR_BG_HEADER, type: ShadingType.CLEAR, color: 'auto' },
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 80, bottom: 80, left: 80, right: 80 },
          borders: {
            top: headerTopBottomBorder,
            bottom: headerTopBottomBorder,
            left: headerSideBorder,
            right: headerSideBorder,
          },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({
                  text: header,
                  bold: true,
                  size: headerFontSize,
                  color: COLOR_BLUE_DARK,
                  font: FONT_SANS,
                }),
              ],
            }),
          ],
        })
    ),
  });

  const bodyRows = report.rows.map(
    (row) =>
      new TableRow({
        cantSplit: true,
        children: row.map((cell, cIdx) => {
          const isCompactDate = /^\d{2,4}[-/]\d{2}[-/]\d{2}$/.test(String(cell ?? '').trim());
          return new TableCell({
            width: { size: colPercents[cIdx], type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.TOP,
            margins: { top: 70, bottom: 70, left: 80, right: 80 },
            borders: {
              top: bodyCellBorder,
              bottom: bodyCellBorder,
              left: bodyCellBorder,
              right: bodyCellBorder,
            },
            children: multilineParagraphs(String(cell ?? ''), {
              size: cellFontSize,
              bold: cIdx === 0,
              font: cIdx === 0 || isCompactDate ? FONT_MONO : FONT_SANS,
              color: COLOR_BODY,
            }),
          });
        }),
      })
  );

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_TABLE_GRID },
        bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_TABLE_GRID },
        left: { style: BorderStyle.SINGLE, size: 6, color: COLOR_TABLE_GRID },
        right: { style: BorderStyle.SINGLE, size: 6, color: COLOR_TABLE_GRID },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLOR_TABLE_GRID },
        insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLOR_TABLE_GRID },
      },
      rows: [headerRow, ...bodyRows],
    })
  );

  // 5. Optional Ringkas Note
  if (templateStyle === 'ringkas' && totalRowCount > report.rows.length) {
    children.push(
      new Paragraph({
        spacing: { before: 90, after: 40 },
        children: [
          new TextRun({
            text: `Menampilkan ${report.rows.length} baris teratas dari ${totalRowCount} total data (pilih template Lengkap untuk seluruh baris).`,
            italics: true,
            size: 16,
            color: COLOR_SUBTLE,
            font: FONT_SANS,
          }),
        ],
      })
    );
  }

  // 6. Optional Lampiran Verifikasi Box
  if (templateStyle === 'lampiran' && !report.hidePengesahan) {
    children.push(
      new Paragraph({ spacing: { before: 100, after: 0 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                shading: { fill: COLOR_BG_SLATE, type: ShadingType.CLEAR, color: 'auto' },
                margins: { top: 100, bottom: 100, left: 140, right: 140 },
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_LIGHT },
                  bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_LIGHT },
                  left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_LIGHT },
                  right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_LIGHT },
                },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 40 },
                    children: [
                      new TextRun({
                        text: options.verificationTitle,
                        bold: true,
                        size: 18,
                        color: COLOR_BLUE,
                        font: FONT_SANS,
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({
                        text: options.verificationBody,
                        size: 17,
                        color: '334155',
                        font: FONT_SANS,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  // 7. Signature Approval Block (2 or 3 centered columns matching preview, with digital PNG signatures)
  const sigAssets = await Promise.all(
    sigs.map((sig) => resolveSignatureAsset(sig.signatureDataUrl, 40, 140))
  );
  const sigColWidth = Math.floor(100 / Math.max(1, sigs.length));
  children.push(
    new Paragraph({ spacing: { before: 220, after: 0 }, children: [] }),
    new Table({
      width: { size: sigs.length === 2 ? 76 : 100, type: WidthType.PERCENTAGE },
      alignment: AlignmentType.CENTER,
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER,
        bottom: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: sigs.map((sig, idx) => {
            const asset = sigAssets[idx];
            return new TableCell({
              width: { size: sigColWidth, type: WidthType.PERCENTAGE },
              borders: ALL_NO_BORDERS,
              // Margin kiri-kanan diperlebar agar garis tanda tangan tiap
              // orang terpisah jelas dan tidak menyatu dengan sebelahnya.
              margins: { top: 40, bottom: 40, left: 340, right: 340 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: asset ? 80 : 520 },
                  children: [
                    new TextRun({
                      text: sig.heading,
                      size: 17,
                      color: COLOR_MUTED,
                      font: FONT_SANS,
                    }),
                  ],
                }),
                ...(asset
                  ? [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 20, after: 80 },
                        children: [makeImageRun(asset)],
                      }),
                    ]
                  : []),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 30 },
                  border: {
                    top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
                  },
                  children: [
                    new TextRun({
                      text: sig.name,
                      bold: true,
                      size: 18,
                      color: COLOR_TEXT,
                      font: FONT_SANS,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: sig.role,
                      size: 16,
                      color: COLOR_SUBTLE,
                      font: FONT_SANS,
                    }),
                  ],
                }),
              ],
            });
          }),
        }),
      ],
    })
  );

  // Tanda tangan pengekspor & verifikator (bila ditandatangani digital)
  const exportSignatureEntries: { role: string; sig: NonNullable<PrintableReportData['exporterSignature']> }[] = [];
  if (report.exporterSignature) {
    exportSignatureEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: report.exporterSignature });
  }
  if (report.verifierSignature) {
    exportSignatureEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: report.verifierSignature });
  }
  if (exportSignatureEntries.length > 0) {
    const { formatSignatureDateTime } = await import('./exportSignature');
    children.push(
      new Paragraph({
        spacing: { before: 320, after: 80 },
        children: [
          new TextRun({
            text: 'Tanda Tangan Export',
            bold: true,
            size: 22,
            color: COLOR_BLUE,
            font: FONT_SANS,
          }),
        ],
      })
    );
    for (const { role, sig } of exportSignatureEntries) {
      const asset = await resolveSignatureAsset(sig.signatureDataUrl, 60, 190);
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 40 },
          children: [
            new TextRun({ text: `${role}:`, size: 18, color: COLOR_SUBTLE, font: FONT_SANS }),
          ],
        })
      );
      if (asset) {
        children.push(
          new Paragraph({
            spacing: { before: 0, after: 40 },
            children: [makeImageRun(asset)],
          })
        );
      }
      children.push(
        new Paragraph({
          spacing: { before: 0, after: 20 },
          border: { top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER } },
          children: [
            new TextRun({ text: sig.name, bold: true, size: 19, color: COLOR_TEXT, font: FONT_SANS }),
          ],
        })
      );
      if (sig.title) {
        children.push(
          new Paragraph({
            spacing: { before: 0, after: 20 },
            children: [
              new TextRun({ text: sig.title, size: 16, color: COLOR_SUBTLE, font: FONT_SANS }),
            ],
          })
        );
      }
      children.push(
        new Paragraph({
          spacing: { before: 0, after: 120 },
          children: [
            new TextRun({
              text: `Ditandatangani: ${formatSignatureDateTime(sig.signedAt)} WIB`,
              size: 16,
              color: COLOR_SUBTLE,
              font: FONT_SANS,
            }),
          ],
        })
      );
    }
  }

  // Halaman DOKUMENTASI foto checklist sesudah lembar checklist.
  const docPhotos = (report.documentationPhotos ?? []).filter((ph) => ph.dataUrl);
  if (docPhotos.length > 0) {
    children.push(
      new Paragraph({
        pageBreakBefore: true,
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 60 },
        children: [
          new TextRun({ text: 'DOKUMENTASI', bold: true, size: 25, color: COLOR_TEXT, font: FONT_SANS }),
        ],
      })
    );
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 160 },
        children: [
          new TextRun({
            text: `Foto dokumentasi pengisian checklist — ${finalTitle}`,
            size: 18,
            color: COLOR_SUBTLE,
            font: FONT_SANS,
          }),
        ],
      })
    );
    for (let idx = 0; idx < docPhotos.length; idx++) {
      const ph = docPhotos[idx];
      const asset = await resolveAnyImageAsset(ph.dataUrl, 300, 560);
      if (asset) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 80, after: 40 },
            children: [makeImageRun(asset)],
          })
        );
      }
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 160 },
          children: [
            new TextRun({
              text: `${idx + 1}. ${ph.caption || ph.fileName || 'Foto dokumentasi'}`,
              size: 17,
              color: COLOR_SUBTLE,
              font: FONT_SANS,
            }),
          ],
        })
      );
    }
  }

  const doc = new Document({
    creator: 'Portal HSE Mayapada Hospital Kuningan (MHKN)',
    title: finalTitle,
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: isWide ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
              width: 11906, // A4 width in twips (210mm) — docx swaps automatically for LANDSCAPE
              height: 16838, // A4 height in twips (297mm)
            },
            margin: {
              top: 680,
              bottom: 680,
              left: 680,
              right: 680,
            },
          },
        },
        children,
      },
    ],
  });

  return doc;
}

export async function downloadGeneralReportDocx(
  report: PrintableReportData,
  pngLogoDataUrl: string,
  options: {
    customTitle?: string;
    templateStyle?: ReportTemplateStyle;
    totalRowCount?: number;
    defaultSignatories: ReportSignatory[];
    verificationTitle: string;
    verificationBody: string;
  }
): Promise<void> {
  const doc = await buildGeneralReportDocxDocument(report, pngLogoDataUrl, options);
  const blob = await Packer.toBlob(doc);
  triggerDocxBlobDownload(blob, report.filenameBase);
}

/**
 * Reusable 3-column Letterhead matching IncidentFormPreviewModal & InvestigationReportPreviewModal:
 * Mayapada logo left | centered title + subtitle | K3 green emblem right | Mayapada blue bottom rule.
 */
function buildThreeColumnLetterhead(
  logoAsset: ResolvedImageAsset | null,
  k3Asset: ResolvedImageAsset | null,
  title: string,
  subtitle: string,
  compact = false
): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
      bottom: {
        style: BorderStyle.SINGLE,
        size: compact ? 8 : 16,
        color: compact ? COLOR_BORDER_LIGHT : COLOR_BLUE,
      },
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 22, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            borders: ALL_NO_BORDERS,
            margins: { top: 0, bottom: compact ? 70 : 100, left: 0, right: 60 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: logoAsset
                  ? [makeImageRun(logoAsset)]
                  : [
                      new TextRun({
                        text: 'MAYAPADA HOSPITAL',
                        bold: true,
                        size: 18,
                        color: COLOR_BLUE,
                        font: FONT_SANS,
                      }),
                    ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 64, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            borders: ALL_NO_BORDERS,
            margins: { top: 0, bottom: compact ? 70 : 100, left: 60, right: 60 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: subtitle ? 30 : 0 },
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    size: compact ? 20 : 24,
                    color: COLOR_TEXT,
                    font: FONT_SANS,
                  }),
                ],
              }),
              ...(subtitle
                ? [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({
                          text: subtitle,
                          size: 17,
                          color: COLOR_MUTED,
                          font: FONT_SANS,
                        }),
                      ],
                    }),
                  ]
                : []),
            ],
          }),
          new TableCell({
            width: { size: 14, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            borders: ALL_NO_BORDERS,
            margins: { top: 0, bottom: compact ? 70 : 100, left: 60, right: 0 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 0, after: 0 },
                children: k3Asset
                  ? [makeImageRun(k3Asset)]
                  : [
                      new TextRun({
                        text: 'K3',
                        bold: true,
                        size: 20,
                        color: '4D7C35',
                        font: FONT_SANS,
                      }),
                    ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function buildDottedFieldRow(label: string, value: string, labelPct = 42): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: NO_BORDER,
      bottom: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: labelPct, type: WidthType.PERCENTAGE },
            borders: ALL_NO_BORDERS,
            margins: { top: 25, bottom: 25, left: 0, right: 60 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({ text: label, size: 17, color: '334155', font: FONT_SANS }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 100 - labelPct, type: WidthType.PERCENTAGE },
            borders: {
              top: NO_BORDER,
              left: NO_BORDER,
              right: NO_BORDER,
              bottom: { style: BorderStyle.DOTTED, size: 4, color: '94A3B8' },
            },
            margins: { top: 25, bottom: 25, left: 20, right: 0 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: `: ${value || '-'}`,
                    size: 17,
                    bold: true,
                    color: COLOR_TEXT,
                    font: FONT_SANS,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

/**
 * Generates native Word (.docx) matching the exact 2-page official hospital form
 * MHKN/K3/026/2024/01 rendered in IncidentFormPreviewModal & PDF.
 */
export async function downloadWorkAccidentWordDocx(
  incident: IncidentReport,
  pngLogoDataUrl: string,
  filenameBase: string
): Promise<void> {
  const incType = resolveIncidentType(incident);
  const form = resolveWorkAccidentFormData(incident);
  const docCode = form.docCode || WORK_ACCIDENT_DOC_CODE;
  const [logoAsset, logoSmall, k3Asset, k3Small] = await Promise.all([
    resolvePngImageAsset(pngLogoDataUrl, 34, 135),
    resolvePngImageAsset(pngLogoDataUrl, 28, 115),
    renderK3EmblemAsset(40),
    renderK3EmblemAsset(34),
  ]);

  const page1LeftChildren: (Paragraph | Table)[] = [
    new Paragraph({
      spacing: { before: 0, after: 80 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER } },
      children: [
        new TextRun({ text: 'I. DATA UMUM', bold: true, size: 19, color: COLOR_TEXT, font: FONT_SANS }),
      ],
    }),
    buildDottedFieldRow('1. Nama', form.nama),
    buildDottedFieldRow('2. Tempat & Tanggal Lahir', form.tempatTanggalLahir),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER,
        bottom: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 42, type: WidthType.PERCENTAGE },
              borders: ALL_NO_BORDERS,
              margins: { top: 35, bottom: 35, left: 0, right: 60 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ text: '3. Jenis Kelamin', size: 17, color: '334155', font: FONT_SANS }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 57, type: WidthType.PERCENTAGE },
              borders: ALL_NO_BORDERS,
              margins: { top: 35, bottom: 35, left: 20, right: 0 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    ...bulletTextRun(form.jenisKelamin === 'Laki-Laki', 'Laki-Laki'),
                    new TextRun({ text: '      ', size: 17 }),
                    ...bulletTextRun(form.jenisKelamin === 'Perempuan', 'Perempuan'),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    buildDottedFieldRow('4. Umur', form.umur),
    buildDottedFieldRow('5. Lama Kerja', form.lamaKerja),
    buildDottedFieldRow('6. Unit Kerja/Bagian', form.unitKerjaBagian),
    new Paragraph({
      spacing: { before: 80, after: 40 },
      children: [
        new TextRun({ text: '7. Status Korban :', bold: true, size: 17, color: '334155', font: FONT_SANS }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER,
        bottom: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: ALL_NO_BORDERS,
              margins: { top: 0, bottom: 40, left: 140, right: 60 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 30 },
                  children: [
                    new TextRun({
                      text: 'a. Karyawan tetap RS',
                      bold: true,
                      size: 17,
                      color: COLOR_BODY,
                      font: FONT_SANS,
                    }),
                  ],
                }),
                ...KARYAWAN_TETAP_OPTIONS.map((opt) => {
                  const active =
                    form.statusKorbanGroup === 'karyawan_tetap' && form.statusKorbanDetail === opt;
                  const extra =
                    opt === 'Lain-lain' && active && form.statusKorbanLainnya
                      ? ` (${form.statusKorbanLainnya})`
                      : '';
                  return new Paragraph({
                    spacing: { before: 0, after: 25 },
                    children: bulletTextRun(active, `${opt}${extra}`),
                  });
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: ALL_NO_BORDERS,
              margins: { top: 0, bottom: 40, left: 60, right: 0 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 30 },
                  children: [
                    new TextRun({
                      text: 'b. Karyawan Tidak Tetap RS',
                      bold: true,
                      size: 17,
                      color: COLOR_BODY,
                      font: FONT_SANS,
                    }),
                  ],
                }),
                ...KARYAWAN_TIDAK_TETAP_OPTIONS.map((opt) => {
                  const active =
                    form.statusKorbanGroup === 'karyawan_tidak_tetap' &&
                    form.statusKorbanDetail === opt;
                  return new Paragraph({
                    spacing: { before: 0, after: 25 },
                    children: bulletTextRun(active, opt),
                  });
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 60, after: 0 },
      border: { top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_LIGHT } },
      children: [
        new TextRun({ text: 'Pembiayaan :      ', bold: true, size: 17, color: '334155', font: FONT_SANS }),
        ...bulletTextRun(form.pembiayaan === 'Asuransi', 'Asuransi'),
        new TextRun({ text: '      ', size: 17 }),
        ...bulletTextRun(form.pembiayaan === 'Umum', 'Umum'),
      ],
    }),
  ];

  const page1RightChildren: (Paragraph | Table)[] = [
    new Paragraph({
      spacing: { before: 0, after: 80 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER } },
      children: [
        new TextRun({
          text: 'RINCIAN KEJADIAN KECELAKAAN',
          bold: true,
          size: 19,
          color: COLOR_TEXT,
          font: FONT_SANS,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 25 },
      children: [
        new TextRun({
          text: '1. a. Tanggal dan waktu lapor',
          bold: true,
          size: 17,
          color: COLOR_BODY,
          font: FONT_SANS,
        }),
      ],
    }),
    new Paragraph({
      indent: { left: 260 },
      spacing: { before: 0, after: 40 },
      children: [
        new TextRun({ text: 'Tanggal : ', size: 17, color: '334155', font: FONT_MONO }),
        new TextRun({
          text: formatIndonesianDateShort(form.tanggalLapor),
          bold: true,
          size: 17,
          color: COLOR_TEXT,
          font: FONT_MONO,
        }),
        new TextRun({ text: '   ·   Jam : ', size: 17, color: '334155', font: FONT_MONO }),
        new TextRun({
          text: form.jamLapor || '-',
          bold: true,
          size: 17,
          color: COLOR_TEXT,
          font: FONT_MONO,
        }),
      ],
    }),
    new Paragraph({
      indent: { left: 160 },
      spacing: { before: 0, after: 25 },
      children: [
        new TextRun({
          text: 'b. Tanggal dan waktu kejadian',
          bold: true,
          size: 17,
          color: COLOR_BODY,
          font: FONT_SANS,
        }),
      ],
    }),
    new Paragraph({
      indent: { left: 260 },
      spacing: { before: 0, after: 60 },
      children: [
        new TextRun({ text: 'Tanggal : ', size: 17, color: '334155', font: FONT_MONO }),
        new TextRun({
          text: formatIndonesianDateShort(form.tanggalKejadian),
          bold: true,
          size: 17,
          color: COLOR_TEXT,
          font: FONT_MONO,
        }),
        new TextRun({ text: '   ·   Jam : ', size: 17, color: '334155', font: FONT_MONO }),
        new TextRun({
          text: form.jamKejadian || '-',
          bold: true,
          size: 17,
          color: COLOR_TEXT,
          font: FONT_MONO,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 20, after: 60 },
      children: [
        new TextRun({
          text: '2. Lokasi kejadian kecelakaan : ',
          bold: true,
          size: 17,
          color: '334155',
          font: FONT_SANS,
        }),
        new TextRun({
          text: form.lokasiKejadian || '-',
          bold: true,
          size: 17,
          color: COLOR_TEXT,
          font: FONT_SANS,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 20, after: 30 },
      children: [
        new TextRun({
          text: '3. Jenis insiden/kecelakaan kerja :',
          bold: true,
          size: 17,
          color: '334155',
          font: FONT_SANS,
        }),
      ],
    }),
    ...INCIDENT_WORK_SCOPE_OPTIONS.map(
      (scope) =>
        new Paragraph({
          indent: { left: 200 },
          spacing: { before: 0, after: 25 },
          children: bulletTextRun(form.jenisInsidenLingkup === scope, scope),
        })
    ),
    new Paragraph({
      spacing: { before: 60, after: 30 },
      children: [
        new TextRun({
          text: '4. Jenis pekerjaan yang menyebabkan terjadinya kecelakaan kerja :',
          bold: true,
          size: 17,
          color: '334155',
          font: FONT_SANS,
        }),
      ],
    }),
    ...[
      {
        title: 'I. Kecelakaan Kerja',
        hint: '(Misalnya : Menyuntik, memasang infus, mengangkat pasien, dorong roda, dll)',
        val: form.jenisPekerjaanKecelakaan || '-',
      },
      {
        title: 'II. Bahan Paparan',
        hint: '(misalnya: darah, urin, feses, dll)',
        val: form.bahanPaparan || '-',
      },
      {
        title: 'III. Sumber Paparan memiliki infeksi di bawah ini',
        hint: '(misalnya: HIV, Hepatitis B, Hepatitis C, dll)',
        val: form.sumberPaparanInfeksi || '-',
      },
    ].flatMap((blk) => [
      new Paragraph({
        indent: { left: 200 },
        spacing: { before: 30, after: 10 },
        children: [
          new TextRun({ text: blk.title, bold: true, size: 17, color: COLOR_BODY, font: FONT_SANS }),
          new TextRun({ text: `  ${blk.hint}`, size: 15, color: COLOR_SUBTLE, font: FONT_SANS }),
        ],
      }),
      new Paragraph({
        indent: { left: 200 },
        spacing: { before: 0, after: 40 },
        border: { bottom: { style: BorderStyle.DOTTED, size: 4, color: '94A3B8' } },
        children: [
          new TextRun({ text: blk.val, size: 17, color: COLOR_TEXT, font: FONT_SANS }),
        ],
      }),
    ]),
  ];

  // PAGE 2 columns
  const page2LeftChildren: (Paragraph | Table)[] = [
    new Paragraph({
      spacing: { before: 0, after: 15 },
      children: [
        new TextRun({
          text: '5. Kronologis insiden/kecelakaan kerja',
          bold: true,
          size: 17,
          color: COLOR_TEXT,
          font: FONT_SANS,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 40 },
      children: [
        new TextRun({
          text: '(Jelaskan bagian tubuh yang terpapar & pemakaian APD)',
          size: 15,
          color: COLOR_SUBTLE,
          font: FONT_SANS,
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              shading: { fill: COLOR_BG_SLATE, type: ShadingType.CLEAR, color: 'auto' },
              margins: { top: 80, bottom: 80, left: 100, right: 100 },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
                bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
                left: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
                right: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
              },
              children: multilineParagraphs(form.kronologis || '-', { size: 17, color: COLOR_TEXT }),
            }),
          ],
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 90, after: 30 },
      children: [
        new TextRun({
          text: '6. Orang pertama yang melaporkan insiden',
          bold: true,
          size: 17,
          color: COLOR_TEXT,
          font: FONT_SANS,
        }),
      ],
    }),
    ...FIRST_REPORTER_OPTIONS.map(
      (opt) =>
        new Paragraph({
          indent: { left: 180 },
          spacing: { before: 0, after: 25 },
          children: bulletTextRun(
            form.pelaporPertamaKategori === opt.value,
            `${opt.code}. ${opt.value}`
          ),
        })
    ),
    ...(form.pelaporPertamaKeterangan
      ? [
          new Paragraph({
            indent: { left: 260 },
            spacing: { before: 20, after: 40 },
            children: [
              new TextRun({ text: 'Keterangan: ', size: 16, color: '334155', font: FONT_SANS }),
              new TextRun({
                text: form.pelaporPertamaKeterangan,
                bold: true,
                size: 16,
                color: COLOR_TEXT,
                font: FONT_SANS,
              }),
            ],
          }),
        ]
      : []),
    new Paragraph({
      spacing: { before: 70, after: 30 },
      children: [
        new TextRun({
          text: '7. Akibat terjadinya insiden/kecelakaan kerja',
          bold: true,
          size: 17,
          color: COLOR_TEXT,
          font: FONT_SANS,
        }),
      ],
    }),
    new Paragraph({
      indent: { left: 180 },
      spacing: { before: 0, after: 30 },
      children: [
        new TextRun({ text: 'a. Petugas :  ', bold: true, size: 17, color: COLOR_BODY, font: FONT_SANS }),
        ...OFFICER_IMPACT_OPTIONS.flatMap((impact, idx) => [
          ...(idx > 0 ? [new TextRun({ text: '   ', size: 16 })] : []),
          ...bulletTextRun(form.akibatPetugas === impact, impact, 16),
        ]),
      ],
    }),
    new Paragraph({
      indent: { left: 180 },
      spacing: { before: 20, after: 30 },
      children: [
        new TextRun({
          text: 'b. Kerusakan asset (Gedung, peralatan, sarana prasarana) : ',
          bold: true,
          size: 17,
          color: COLOR_BODY,
          font: FONT_SANS,
        }),
        new TextRun({ text: form.kerusakanAsset || '-', size: 17, color: COLOR_TEXT, font: FONT_SANS }),
      ],
    }),
    new Paragraph({
      indent: { left: 180 },
      spacing: { before: 0, after: 60 },
      children: [
        new TextRun({
          text: 'c. Kerusakan lingkungan rumah sakit : ',
          bold: true,
          size: 17,
          color: COLOR_BODY,
          font: FONT_SANS,
        }),
        new TextRun({
          text: form.kerusakanLingkungan || '-',
          size: 17,
          color: COLOR_TEXT,
          font: FONT_SANS,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 30, after: 25 },
      children: [
        new TextRun({
          text: '8. Tindakan yang dilakukan setelah insiden/kecelakaan dan hasilnya :',
          bold: true,
          size: 17,
          color: COLOR_TEXT,
          font: FONT_SANS,
        }),
      ],
    }),
    new Paragraph({
      indent: { left: 180 },
      spacing: { before: 0, after: 0 },
      children: [
        new TextRun({
          text: 'a. Pertolongan pertama pada korban : ',
          bold: true,
          size: 17,
          color: COLOR_BODY,
          font: FONT_SANS,
        }),
        new TextRun({
          text: form.pertolonganPertama || '-',
          size: 17,
          color: COLOR_TEXT,
          font: FONT_SANS,
        }),
      ],
    }),
  ];

  const page2RightChildren: (Paragraph | Table)[] = [
    new Paragraph({
      spacing: { before: 0, after: 35 },
      children: [
        new TextRun({
          text: 'b. Tindakan dilakukan oleh : ',
          bold: true,
          size: 17,
          color: COLOR_BODY,
          font: FONT_SANS,
        }),
        new TextRun({ text: form.tindakanOleh || '-', size: 17, color: COLOR_TEXT, font: FONT_SANS }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 70 },
      children: [
        new TextRun({
          text: 'c. Hasil Tindakan yang dilakukan : ',
          bold: true,
          size: 17,
          color: COLOR_BODY,
          font: FONT_SANS,
        }),
        new TextRun({ text: form.hasilTindakan || '-', size: 17, color: COLOR_TEXT, font: FONT_SANS }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 30 },
      children: [
        new TextRun({
          text: '9. Apakah insiden/kecelakaan kerja yang sama sering terjadi di unit kerja lain',
          bold: true,
          size: 17,
          color: COLOR_TEXT,
          font: FONT_SANS,
        }),
      ],
    }),
    new Paragraph({
      indent: { left: 180 },
      spacing: { before: 0, after: 70 },
      children: [
        ...bulletTextRun(form.seringTerjadiDiUnitLain === 'Ya', 'a. Ya'),
        new TextRun({ text: '        ', size: 17 }),
        ...bulletTextRun(form.seringTerjadiDiUnitLain === 'Tidak', 'b. Tidak'),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 20 },
      children: [
        new TextRun({ text: '10. Next Follow Up :', bold: true, size: 17, color: COLOR_TEXT, font: FONT_SANS }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 90 },
      border: { bottom: { style: BorderStyle.DOTTED, size: 4, color: '94A3B8' } },
      children: [
        new TextRun({ text: form.nextFollowUp || '-', size: 17, color: COLOR_TEXT, font: FONT_SANS }),
      ],
    }),
  ];

  if (incType === 'tertusuk_jarum' && incident.bloodCheck) {
    const bc = incident.bloodCheck;
    const rounds = normalizeBloodCheckRounds(bc);
    const bloodEval = evaluateBloodFollowUpStatus(bc);
    page2RightChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                shading: { fill: COLOR_BG_AMBER, type: ShadingType.CLEAR, color: 'auto' },
                margins: { top: 70, bottom: 70, left: 100, right: 100 },
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER_AMBER },
                  bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER_AMBER },
                  left: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER_AMBER },
                  right: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER_AMBER },
                },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 30 },
                    children: [
                      new TextRun({
                        text: 'Pemantauan Pengecekan Darah Berkala (3x / 3 Bulan — Insiden Tertusuk Jarum)',
                        bold: true,
                        size: 16,
                        color: '78350F',
                        font: FONT_SANS,
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({
                        text: `• Cek Awal (Hari H): ${bc.initialCheckDone ? 'Selesai' : 'Belum'} (${formatIndonesianDateShort(bc.initialCheckDate)})${bc.initialCheckResult ? ` — ${bc.initialCheckResult}` : ''}`,
                        size: 15,
                        color: COLOR_BODY,
                        font: FONT_SANS,
                      }),
                    ],
                  }),
                  ...rounds.map(
                    (r) =>
                      new Paragraph({
                        spacing: { before: 0, after: 18 },
                        children: [
                          new TextRun({
                            text: `• ${r.label} (Jadwal ${formatIndonesianDateShort(r.dueDate)}): ${r.resultStatus}${r.checkDate ? ` · Cek ${formatIndonesianDateShort(r.checkDate)}` : ''}${r.resultNote ? ` — ${r.resultNote}` : ''}`,
                            size: 15,
                            color: COLOR_BODY,
                            font: FONT_SANS,
                          }),
                        ],
                      })
                  ),
                  new Paragraph({
                    spacing: { before: 15, after: 0 },
                    children: [
                      new TextRun({
                        text: `Status Pemantauan: ${bloodEval.label}${bc.k3NegativeVerified ? ` · Diverifikasi HSE (${bc.k3NegativeVerifiedBy || 'Unit HSE'})` : ''}`,
                        bold: true,
                        size: 15,
                        color: '78350F',
                        font: FONT_SANS,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { before: 80, after: 0 }, children: [] })
    );
  }

  // Official bordered Pembuat / Penerima / Diketahui signature table with digital PNG signatures
  const [pembuatSigAsset, penerimaSigAsset, diketahuiSigAsset, ppiSigAsset, qrmSigAsset] =
    await Promise.all([
      resolveSignatureAsset(form.pembuatLaporanTtd, 36, 130),
      resolveSignatureAsset(form.penerimaLaporanTtd, 36, 130),
      resolveSignatureAsset(form.diketahuiOlehTtd, 36, 130),
      resolveSignatureAsset(form.ppiTtd, 36, 130),
      resolveSignatureAsset(form.qrmTtd, 36, 130),
    ]);

  // Baris Diketahui Oleh: Unit HSE selalu; PPI & QRM hanya untuk
  // Pelaporan Insiden Tertusuk Jarum (insiden umum tanpa PPI/QRM).
  const diketahuiRows: Array<{
    label: string;
    nama?: string;
    ttd?: string;
    asset: typeof diketahuiSigAsset;
  }> = [
    {
      label: 'Diketahui oleh (Unit HSE)',
      nama: form.diketahuiOlehNama,
      ttd: form.diketahuiOlehTtd,
      asset: diketahuiSigAsset,
    },
    ...(incType === 'tertusuk_jarum'
      ? [
          {
            label: 'Diketahui oleh (Unit PPI)',
            nama: form.ppiNama,
            ttd: form.ppiTtd,
            asset: ppiSigAsset,
          },
          {
            label: 'Diketahui oleh (Unit QRM)',
            nama: form.qrmNama,
            ttd: form.qrmTtd,
            asset: qrmSigAsset,
          },
        ]
      : []),
  ].filter((row) => row.nama || row.ttd);

  const sigCellBorder = { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' };
  const sigBoxBorders = {
    top: sigCellBorder,
    bottom: sigCellBorder,
    left: sigCellBorder,
    right: sigCellBorder,
  };
  page2RightChildren.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: sigBoxBorders,
              margins: { top: 60, bottom: 60, left: 90, right: 90 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 20 },
                  children: [
                    new TextRun({ text: 'Pembuat laporan', bold: true, size: 16, font: FONT_SANS }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: form.pembuatLaporanNama || '............................',
                      size: 16,
                      color: COLOR_BODY,
                      font: FONT_SANS,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: sigBoxBorders,
              margins: { top: 60, bottom: 60, left: 90, right: 90 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 20 },
                  children: [
                    new TextRun({ text: 'Penerima laporan', bold: true, size: 16, font: FONT_SANS }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: form.penerimaLaporanNama || '............................',
                      size: 16,
                      color: COLOR_BODY,
                      font: FONT_SANS,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          cantSplit: true,
          height: { value: 780, rule: 'atLeast' },
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: sigBoxBorders,
              margins: { top: 60, bottom: 60, left: 90, right: 90 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: pembuatSigAsset ? 40 : 140 },
                  children: [
                    new TextRun({ text: 'Tanda tangan', size: 16, color: COLOR_MUTED, font: FONT_SANS }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: pembuatSigAsset
                    ? [makeImageRun(pembuatSigAsset)]
                    : [
                        new TextRun({
                          text: isDigitalSignatureImage(form.pembuatLaporanTtd)
                            ? ''
                            : form.pembuatLaporanTtd || '',
                          bold: true,
                          italics: true,
                          size: 17,
                          color: COLOR_TEXT,
                          font: FONT_SANS,
                        }),
                      ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: sigBoxBorders,
              margins: { top: 60, bottom: 60, left: 90, right: 90 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: penerimaSigAsset ? 40 : 140 },
                  children: [
                    new TextRun({ text: 'Tanda tangan', size: 16, color: COLOR_MUTED, font: FONT_SANS }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: penerimaSigAsset
                    ? [makeImageRun(penerimaSigAsset)]
                    : [
                        new TextRun({
                          text: isDigitalSignatureImage(form.penerimaLaporanTtd)
                            ? ''
                            : form.penerimaLaporanTtd || '',
                          bold: true,
                          italics: true,
                          size: 17,
                          color: COLOR_TEXT,
                          font: FONT_SANS,
                        }),
                      ],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: sigBoxBorders,
              margins: { top: 60, bottom: 60, left: 90, right: 90 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ text: 'Tanggal lapor : ', size: 16, color: COLOR_MUTED, font: FONT_SANS }),
                    new TextRun({
                      text: formatIndonesianDateShort(form.pembuatLaporanTanggal),
                      size: 16,
                      color: COLOR_TEXT,
                      font: FONT_MONO,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: sigBoxBorders,
              margins: { top: 60, bottom: 60, left: 90, right: 90 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ text: 'Tanggal terima : ', size: 16, color: COLOR_MUTED, font: FONT_SANS }),
                    new TextRun({
                      text: formatIndonesianDateShort(form.penerimaLaporanTanggal),
                      size: 16,
                      color: COLOR_TEXT,
                      font: FONT_MONO,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        ...diketahuiRows.map(
          (row) =>
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  columnSpan: 2,
                  borders: sigBoxBorders,
                  margins: { top: 60, bottom: 60, left: 90, right: 90 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 30 },
                      children: [
                        new TextRun({
                          text: `${row.label} : ${row.nama || '............................'}`,
                          bold: true,
                          size: 16,
                          color: COLOR_TEXT,
                          font: FONT_SANS,
                        }),
                      ],
                    }),
                    new Paragraph({
                      spacing: { before: 20, after: 0 },
                      children: row.asset
                        ? [makeImageRun(row.asset)]
                        : [
                            new TextRun({
                              text: isDigitalSignatureImage(row.ttd)
                                ? ''
                                : row.ttd || 'Tanda tangan : ............................',
                              size: 16,
                              italics: true,
                              color: COLOR_MUTED,
                              font: FONT_SANS,
                            }),
                          ],
                    }),
                  ],
                }),
              ],
            })
        ),
      ],
    })
  );

  const buildFooterStrip = (pageLabel: string) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_LIGHT },
        bottom: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 60, type: WidthType.PERCENTAGE },
              borders: ALL_NO_BORDERS,
              margins: { top: 60, bottom: 0, left: 0, right: 0 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ text: docCode, size: 15, color: COLOR_SUBTLE, font: FONT_MONO }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 40, type: WidthType.PERCENTAGE },
              borders: ALL_NO_BORDERS,
              margins: { top: 60, bottom: 0, left: 0, right: 0 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ text: pageLabel, size: 15, color: COLOR_SUBTLE, font: FONT_MONO }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    });

  const makeTwoColTable = (left: (Paragraph | Table)[], right: (Paragraph | Table)[]) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER,
        bottom: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_LIGHT },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.TOP,
              borders: ALL_NO_BORDERS,
              margins: { top: 100, bottom: 80, left: 0, right: 200 },
              children: left,
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.TOP,
              borders: ALL_NO_BORDERS,
              margins: { top: 100, bottom: 80, left: 200, right: 0 },
              children: right,
            }),
          ],
        }),
      ],
    });

  const doc = new Document({
    creator: 'Portal HSE Mayapada Hospital Kuningan (MHKN)',
    title: `Formulir Pelaporan Kecelakaan Kerja — ${incident.code}`,
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: PageOrientation.LANDSCAPE,
              width: 11906,
              height: 16838,
            },
            margin: { top: 560, bottom: 520, left: 620, right: 620 },
          },
        },
        children: [
          buildThreeColumnLetterhead(
            logoAsset,
            k3Asset,
            'FORMULIR PELAPORAN KECELAKAAN KERJA',
            `${incident.code} · ${docCode}${incType === 'tertusuk_jarum' ? ' · INSIDEN TERTUSUK JARUM' : ''}`
          ),
          makeTwoColTable(page1LeftChildren, page1RightChildren),
          buildFooterStrip('Halaman 1 / 2'),
          new Paragraph({ children: [new PageBreak()] }),
          buildThreeColumnLetterhead(
            logoSmall,
            k3Small,
            'FORMULIR PELAPORAN KECELAKAAN KERJA — HALAMAN 2',
            '',
            true
          ),
          makeTwoColTable(page2LeftChildren, page2RightChildren),
          buildFooterStrip('Halaman 2 / 2'),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDocxBlobDownload(blob, filenameBase);
}

/**
 * Generates native Word (.docx) matching the exact official MH/2470/05/2021-00
 * B3 Spill Form rendered in IncidentFormPreviewModal & PDF.
 */
export async function downloadB3SpillWordDocx(
  incident: IncidentReport,
  pngLogoDataUrl: string,
  filenameBase: string
): Promise<void> {
  const b3 = resolveB3SpillFormData(incident);
  const logoAsset = await resolvePngImageAsset(pngLogoDataUrl, 36, 150);
  const darkBorder = { style: BorderStyle.SINGLE, size: 8, color: COLOR_BORDER_DARK };
  const allDarkBorders = {
    top: darkBorder,
    bottom: darkBorder,
    left: darkBorder,
    right: darkBorder,
  };

  const makeSectionHeaderRow = (heading: string) =>
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          shading: { fill: COLOR_BG_SECTION, type: ShadingType.CLEAR, color: 'auto' },
          borders: allDarkBorders,
          margins: { top: 70, bottom: 70, left: 120, right: 120 },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({ text: heading, bold: true, size: 18, color: COLOR_TEXT, font: FONT_SANS }),
              ],
            }),
          ],
        }),
      ],
    });

  const makeInlineField = (label: string, value: string, extra?: string) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER,
        bottom: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 28, type: WidthType.PERCENTAGE },
              borders: ALL_NO_BORDERS,
              margins: { top: 30, bottom: 30, left: 0, right: 60 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [new TextRun({ text: label, size: 18, color: COLOR_BODY, font: FONT_SANS })],
                }),
              ],
            }),
            new TableCell({
              width: { size: extra ? 42 : 72, type: WidthType.PERCENTAGE },
              borders: {
                top: NO_BORDER,
                left: NO_BORDER,
                right: NO_BORDER,
                bottom: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
              },
              margins: { top: 30, bottom: 30, left: 20, right: 60 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: `: ${value || '-'}`,
                      bold: true,
                      size: 18,
                      color: COLOR_TEXT,
                      font: FONT_SANS,
                    }),
                  ],
                }),
              ],
            }),
            ...(extra
              ? [
                  new TableCell({
                    width: { size: 30, type: WidthType.PERCENTAGE },
                    borders: {
                      top: NO_BORDER,
                      left: NO_BORDER,
                      right: NO_BORDER,
                      bottom: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
                    },
                    margins: { top: 30, bottom: 30, left: 80, right: 0 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 0 },
                        children: [
                          new TextRun({
                            text: extra,
                            bold: true,
                            size: 18,
                            color: COLOR_TEXT,
                            font: FONT_MONO,
                          }),
                        ],
                      }),
                    ],
                  }),
                ]
              : []),
          ],
        }),
      ],
    });

  // 2-column checkbox grid for Jenis Kejadian
  type B3EventOption = (typeof B3_EVENT_KIND_OPTIONS)[number];
  const eventPairs: [B3EventOption, B3EventOption | undefined][] = [];
  for (let i = 0; i < B3_EVENT_KIND_OPTIONS.length; i += 2) {
    eventPairs.push([B3_EVENT_KIND_OPTIONS[i], B3_EVENT_KIND_OPTIONS[i + 1]]);
  }

  const jenisKejadianTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: NO_BORDER,
      bottom: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 28, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.TOP,
            borders: ALL_NO_BORDERS,
            margins: { top: 45, bottom: 45, left: 0, right: 60 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({ text: 'Jenis Kejadian', size: 18, color: COLOR_BODY, font: FONT_SANS }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 72, type: WidthType.PERCENTAGE },
            borders: ALL_NO_BORDERS,
            margins: { top: 45, bottom: 45, left: 20, right: 0 },
            children: eventPairs.map(([leftOpt, rightOpt]) => {
              const leftLabel =
                leftOpt === 'Lain-Lain' && b3.jenisKejadianLainnya
                  ? `${leftOpt} (${b3.jenisKejadianLainnya})`
                  : leftOpt;
              const rightLabel =
                rightOpt && rightOpt === 'Lain-Lain' && b3.jenisKejadianLainnya
                  ? `${rightOpt} (${b3.jenisKejadianLainnya})`
                  : rightOpt;
              return new Paragraph({
                spacing: { before: 0, after: 30 },
                children: [
                  ...checkboxTextRun(b3.jenisKejadian.includes(leftOpt), leftLabel, 17),
                  ...(rightLabel && rightOpt
                    ? [
                        new TextRun({ text: '          ', size: 17 }),
                        ...checkboxTextRun(b3.jenisKejadian.includes(rightOpt), rightLabel, 17),
                      ]
                    : []),
                ],
              });
            }),
          }),
        ],
      }),
    ],
  });

  const makeInlineCheckboxRow = <T extends string>(
    label: string,
    optionsList: readonly T[],
    isChecked: (opt: T) => boolean
  ) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER,
        bottom: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 28, type: WidthType.PERCENTAGE },
              borders: ALL_NO_BORDERS,
              margins: { top: 40, bottom: 40, left: 0, right: 60 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [new TextRun({ text: label, size: 18, color: COLOR_BODY, font: FONT_SANS })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 72, type: WidthType.PERCENTAGE },
              borders: ALL_NO_BORDERS,
              margins: { top: 40, bottom: 40, left: 20, right: 0 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ text: ':   ', size: 18, font: FONT_SANS }),
                    ...optionsList.flatMap((opt, idx) => [
                      ...(idx > 0 ? [new TextRun({ text: '          ', size: 18 })] : []),
                      ...checkboxTextRun(isChecked(opt), opt, 17),
                    ]),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    });

  const sigColumns = [
    {
      role: 'Pembuat Laporan,',
      tanggal: b3.pembuatTanggal,
      ttd: b3.pembuatTtd,
      nama: b3.pembuatNama || '(Nama & Tanda Tangan)',
    },
    {
      role: 'Atasan Pelapor,',
      tanggal: b3.atasanTanggal,
      ttd: b3.atasanTtd,
      nama: b3.atasanNama || '(Nama & Tanda Tangan)',
    },
    {
      role: 'Penerima Laporan,',
      tanggal: b3.penerimaTanggal,
      ttd: b3.penerimaTtd,
      nama: b3.penerimaNama || '(Nama & Tanda Tangan)',
    },
  ];

  const b3SigAssets = await Promise.all(
    sigColumns.map((col) => resolveSignatureAsset(col.ttd, 38, 125))
  );

  // Mengetahui laporan tumpahan/paparan B3: Kepala Unit HSE &
  // Kepala Unit QRM (bukan PPI).
  const mengetahuiColumns = [
    {
      role: 'Mengetahui — Kepala Unit HSE,',
      ttd: b3.kepalaUnitHseTtd,
      nama: b3.kepalaUnitHseNama || 'Kepala Unit HSE',
    },
    {
      role: 'Mengetahui — Kepala Unit QRM,',
      ttd: b3.kepalaUnitQrmTtd,
      nama: b3.kepalaUnitQrmNama || 'Kepala Unit QRM',
    },
  ];
  const mengetahuiSigAssets = await Promise.all(
    mengetahuiColumns.map((col) => resolveSignatureAsset(col.ttd, 38, 125))
  );

  const mainBoxTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      makeSectionHeaderRow('DATA PELAPOR'),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            borders: allDarkBorders,
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [
              makeInlineField('Nama', b3.namaPelapor),
              makeInlineField('Departemen/Unit', b3.departemenUnit),
            ],
          }),
        ],
      }),
      makeSectionHeaderRow('RINCIAN KEJADIAN'),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            borders: allDarkBorders,
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [
              makeInlineField('Tanggal', formatIndonesianDateShort(b3.tanggal), `Jam : ${b3.jam || '-'}`),
              makeInlineField('Lokasi', b3.lokasi),
              makeInlineField('Nama B3/Limbah B3', b3.namaB3Limbah),
              makeInlineCheckboxRow('Jenis B3/Limbah B3', B3_MATERIAL_OPTIONS, (m) =>
                b3.jenisB3.includes(m)
              ),
              jenisKejadianTable,
              makeInlineCheckboxRow(
                'Apakah tumpahan mengenai seseorang',
                ['Ya', 'Tidak'],
                (opt) => b3.mengenaiSeseorang === opt
              ),
              makeInlineCheckboxRow(
                'Apakah kejadian pernah terjadi sebelumnya',
                ['Ya', 'Tidak'],
                (opt) => b3.pernahTerjadiSebelumnya === opt
              ),
            ],
          }),
        ],
      }),
      makeSectionHeaderRow('KRONOLOGIS'),
      new TableRow({
        cantSplit: true,
        height: { value: 980, rule: 'atLeast' },
        children: [
          new TableCell({
            borders: allDarkBorders,
            margins: { top: 90, bottom: 90, left: 120, right: 120 },
            children: multilineParagraphs(b3.kronologis || '-', { size: 18, color: COLOR_TEXT }),
          }),
        ],
      }),
      makeSectionHeaderRow('PENANGANAN KEJADIAN'),
      new TableRow({
        cantSplit: true,
        height: { value: 860, rule: 'atLeast' },
        children: [
          new TableCell({
            borders: allDarkBorders,
            margins: { top: 90, bottom: 90, left: 120, right: 120 },
            children: multilineParagraphs(b3.penangananKejadian || '-', { size: 18, color: COLOR_TEXT }),
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            borders: allDarkBorders,
            margins: { top: 100, bottom: 100, left: 100, right: 100 },
            children: [
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                layout: TableLayoutType.FIXED,
                borders: {
                  top: NO_BORDER,
                  bottom: NO_BORDER,
                  left: NO_BORDER,
                  right: NO_BORDER,
                  insideHorizontal: NO_BORDER,
                  insideVertical: NO_BORDER,
                },
                rows: [
                  new TableRow({
                    children: sigColumns.map((col, idx) => {
                      const sigAsset = b3SigAssets[idx];
                      return new TableCell({
                        width: { size: 33, type: WidthType.PERCENTAGE },
                        borders: ALL_NO_BORDERS,
                        // Margin kiri-kanan diperlebar agar garis tanda tangan tiap
                        // orang terpisah jelas dan tidak menyatu dengan sebelahnya.
                        margins: { top: 20, bottom: 20, left: 300, right: 300 },
                        children: [
                          new Paragraph({
                            spacing: { before: 0, after: 40 },
                            children: [
                              new TextRun({
                                text: `Tanggal : ${formatIndonesianDateShort(col.tanggal)}`,
                                size: 16,
                                color: COLOR_BODY,
                                font: FONT_MONO,
                              }),
                            ],
                          }),
                          new Paragraph({
                            alignment: AlignmentType.CENTER,
                            spacing: { before: 0, after: sigAsset ? 80 : 320 },
                            children: [
                              new TextRun({
                                text: col.role,
                                bold: true,
                                size: 17,
                                color: COLOR_TEXT,
                                font: FONT_SANS,
                              }),
                            ],
                          }),
                          new Paragraph({
                            alignment: AlignmentType.CENTER,
                            spacing: { before: 0, after: 100 },
                            children: sigAsset
                              ? [makeImageRun(sigAsset)]
                              : [
                                  new TextRun({
                                    text: isDigitalSignatureImage(col.ttd) ? ' ' : col.ttd || ' ',
                                    bold: true,
                                    italics: true,
                                    size: 17,
                                    color: COLOR_BODY,
                                    font: FONT_SANS,
                                  }),
                                ],
                          }),
                          new Paragraph({
                            alignment: AlignmentType.CENTER,
                            spacing: { before: 0, after: 0 },
                            border: { top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' } },
                            children: [
                              new TextRun({
                                text: col.nama,
                                bold: true,
                                size: 16,
                                color: COLOR_TEXT,
                                font: FONT_SANS,
                              }),
                            ],
                          }),
                        ],
                      });
                    }),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              borders: allDarkBorders,
              margins: { top: 100, bottom: 100, left: 100, right: 100 },
              children: [
                new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  layout: TableLayoutType.FIXED,
                  borders: {
                    top: NO_BORDER,
                    bottom: NO_BORDER,
                    left: NO_BORDER,
                    right: NO_BORDER,
                    insideHorizontal: NO_BORDER,
                    insideVertical: NO_BORDER,
                  },
                  rows: [
                    new TableRow({
                      children: mengetahuiColumns.map((col, idx) => {
                        const sigAsset = mengetahuiSigAssets[idx];
                        return new TableCell({
                          width: { size: 50, type: WidthType.PERCENTAGE },
                          borders: ALL_NO_BORDERS,
                          margins: { top: 20, bottom: 20, left: 300, right: 300 },
                          children: [
                            new Paragraph({
                              alignment: AlignmentType.CENTER,
                              spacing: { before: 0, after: sigAsset ? 80 : 320 },
                              children: [
                                new TextRun({
                                  text: col.role,
                                  bold: true,
                                  size: 17,
                                  color: COLOR_TEXT,
                                  font: FONT_SANS,
                                }),
                              ],
                            }),
                            new Paragraph({
                              alignment: AlignmentType.CENTER,
                              spacing: { before: 0, after: 100 },
                              children: sigAsset
                                ? [makeImageRun(sigAsset)]
                                : [
                                    new TextRun({
                                      text: isDigitalSignatureImage(col.ttd)
                                        ? ' '
                                        : col.ttd || ' ',
                                      bold: true,
                                      italics: true,
                                      size: 17,
                                      color: COLOR_BODY,
                                      font: FONT_SANS,
                                    }),
                                  ],
                            }),
                            new Paragraph({
                              alignment: AlignmentType.CENTER,
                              spacing: { before: 0, after: 0 },
                              border: {
                                top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
                              },
                              children: [
                                new TextRun({
                                  text: col.nama,
                                  bold: true,
                                  size: 16,
                                  color: COLOR_TEXT,
                                  font: FONT_SANS,
                                }),
                              ],
                            }),
                          ],
                        });
                      }),
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
    ],
  });

  const doc = new Document({
    creator: 'Portal HSE Mayapada Hospital Kuningan (MHKN)',
    title: `Formulir Laporan Tumpahan B3 — ${incident.code}`,
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.PORTRAIT, width: 11906, height: 16838 },
            margin: { top: 680, bottom: 680, left: 720, right: 720 },
          },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 80 },
            children: logoAsset
              ? [makeImageRun(logoAsset)]
              : [
                  new TextRun({
                    text: 'MAYAPADA HOSPITAL',
                    bold: true,
                    size: 22,
                    color: COLOR_BLUE,
                    font: FONT_SANS,
                  }),
                ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 140 },
            children: [
              new TextRun({
                text: 'FORMULIR LAPORAN INVESTIGASI KEJADIAN TUMPAHAN B3 DAN LIMBAH B3',
                bold: true,
                size: 22,
                color: COLOR_TEXT,
                font: FONT_SANS,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 120 },
            children: [
              new TextRun({ text: 'Laporan Insiden Umum No. : ', size: 18, color: COLOR_BODY, font: FONT_SANS }),
              new TextRun({
                text: `  ${b3.nomorInsidenUmum || incident.code}  `,
                bold: true,
                underline: {},
                size: 18,
                color: COLOR_TEXT,
                font: FONT_MONO,
              }),
              new TextRun({
                text: '  (diisi oleh sub komite keselamatan pasien)',
                size: 17,
                color: COLOR_MUTED,
                font: FONT_SANS,
              }),
            ],
          }),
          mainBoxTable,
          new Paragraph({
            spacing: { before: 120, after: 20 },
            children: [
              new TextRun({
                text: '*Berikan tanda "✓" pada kotak yang tersedia',
                size: 16,
                color: '334155',
                font: FONT_SANS,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 20 },
            children: [
              new TextRun({
                text: 'Lembar asli : disimpan oleh sub komite keselamatan pasien',
                size: 16,
                color: '334155',
                font: FONT_SANS,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 40 },
            children: [
              new TextRun({
                text: 'Lembar copy : disimpan oleh P2K3 (Komite K3)',
                size: 16,
                color: '334155',
                font: FONT_SANS,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 20, after: 0 },
            children: [
              new TextRun({
                text: `${b3.docCode || B3_SPILL_DOC_CODE} · Mayapada Hospital Kuningan (MHKN)`,
                size: 16,
                color: COLOR_MUTED,
                font: FONT_MONO,
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDocxBlobDownload(blob, filenameBase);
}

/**
 * Generates native Word (.docx) matching the exact InvestigationReportPreviewModal
 * PDF layout (3-col letterhead with Mayapada & K3 logos, NO summary box,
 * Section A bordered table, optional Blood-Check cards, Unit Findings cards,
 * Root Cause / CAPA / Conclusion cards, and Unit HSE & HC signatures).
 */
export async function downloadInvestigationWordDocx(
  incident: IncidentReport,
  pngLogoDataUrl: string,
  filenameBase: string
): Promise<void> {
  const inv = incident.investigationReport;
  if (!inv) return;

  const incType = resolveIncidentType(incident);
  const typeMeta = INCIDENT_TYPE_CATALOG[incType];
  const workForm = resolveWorkAccidentFormData(incident);
  const b3Form = resolveB3SpillFormData(incident);

  const labAttachments =
    incType === 'tertusuk_jarum' && incident.bloodCheck
      ? collectBloodCheckLabAttachments(incident.bloodCheck)
      : [];
  const evidenceItems = inv.evidenceAttachments ?? [];

  const [
    logoAsset,
    k3Asset,
    k3SigAsset,
    hcSigAsset,
    ppiSigAsset,
    qrmSigAsset,
    labImgAssets,
    evidenceImgAssets,
  ] = await Promise.all([
      resolvePngImageAsset(pngLogoDataUrl, 34, 135),
      renderK3EmblemAsset(40),
      resolveSignatureAsset(inv.k3SignatureDataUrl, 40, 140),
      resolveSignatureAsset(inv.hcSignatureDataUrl, 40, 140),
      resolveSignatureAsset(inv.ppiSignatureDataUrl, 40, 140),
      resolveSignatureAsset(inv.qrmSignatureDataUrl, 40, 140),
      Promise.all(
        labAttachments.map((item) =>
          item.attachment.mimeType.startsWith('image/')
            ? resolveAnyImageAsset(item.attachment.dataUrl, 120, 210)
            : Promise.resolve(null)
        )
      ),
      Promise.all(
        evidenceItems.map((ev) =>
          ev.mimeType.startsWith('image/')
            ? resolveAnyImageAsset(ev.dataUrl, 135, 220)
            : Promise.resolve(null)
        )
      ),
    ]);

  const cardBorder = { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER };
  const allCardBorders = {
    top: cardBorder,
    bottom: cardBorder,
    left: cardBorder,
    right: cardBorder,
  };

  const makeSectionTitle = (text: string) =>
    new Paragraph({
      spacing: { before: 160, after: 80 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER } },
      children: [
        new TextRun({ text, bold: true, size: 19, color: COLOR_TEXT, font: FONT_SANS }),
      ],
    });

  // Section A rows (identical to InvestigationReportPreviewModal)
  const sectionARows: [string, string][] = [
    ['Judul / Ringkasan Insiden', incident.reportTitle || incident.title],
    [
      'Waktu & Lokasi Kejadian',
      `${new Date(incident.occurredAt).toLocaleString('id-ID', {
        dateStyle: 'long',
        timeStyle: 'short',
      })} · ${incident.location}`,
    ],
    ...(incType === 'tumpahan_b3'
      ? ([
          ['Pelapor & Unit', `${b3Form.namaPelapor} (${b3Form.departemenUnit})`],
          [
            'Bahan B3 / Jenis Kejadian',
            `${b3Form.namaB3Limbah || '-'} (${b3Form.jenisB3.join(', ') || '-'}) · ${b3Form.jenisKejadian.join(', ') || '-'} · Mengenai seseorang: ${b3Form.mengenaiSeseorang || '-'}`,
          ],
        ] as [string, string][])
      : ([
          [
            'Korban / Status & Unit Kerja',
            `${workForm.nama || incident.affectedPerson || '-'} · ${formatVictimStatusLabel(workForm)} · ${workForm.unitKerjaBagian || incident.unitPelapor}`,
          ],
          [
            'Akibat pada Petugas / Paparan',
            `${workForm.akibatPetugas || '-'}${workForm.bahanPaparan ? ` · Bahan Paparan: ${workForm.bahanPaparan}` : ''}${workForm.sumberPaparanInfeksi ? ` · Sumber Infeksi: ${workForm.sumberPaparanInfeksi}` : ''}`,
          ],
        ] as [string, string][])),
    ['Kronologis Kejadian', incident.description || '-'],
    ['Penanganan Awal di Lapangan', incident.immediateAction || '-'],
  ];

  const children: (Paragraph | Table)[] = [
    buildThreeColumnLetterhead(
      logoAsset,
      k3Asset,
      'LAPORAN HASIL INVESTIGASI INSIDEN',
      `${typeMeta.label} · Mayapada Hospital Kuningan (MHKN)`
    ),
    makeSectionTitle(`A. RINGKASAN LAPORAN INSIDEN AWAL (${typeMeta.docCode})`),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: cardBorder,
        bottom: cardBorder,
        left: cardBorder,
        right: cardBorder,
        insideHorizontal: cardBorder,
        insideVertical: cardBorder,
      },
      rows: sectionARows.map(
        ([label, value]) =>
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 33, type: WidthType.PERCENTAGE },
                shading: { fill: COLOR_BG_SLATE, type: ShadingType.CLEAR, color: 'auto' },
                borders: allCardBorders,
                margins: { top: 65, bottom: 65, left: 100, right: 100 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ text: label, bold: true, size: 18, color: COLOR_TEXT, font: FONT_SANS }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 67, type: WidthType.PERCENTAGE },
                borders: allCardBorders,
                margins: { top: 65, bottom: 65, left: 100, right: 100 },
                children: multilineParagraphs(value, { size: 18, color: COLOR_BODY }),
              }),
            ],
          })
      ),
    }),
  ];

  // Section B (needlestick only): 3-Round Blood Check Monitoring + HSE Evaluation + Lab Attachments
  if (incType === 'tertusuk_jarum' && incident.bloodCheck) {
    const bc = incident.bloodCheck;
    const rounds = normalizeBloodCheckRounds(bc);
    const bloodEval = evaluateBloodFollowUpStatus(bc);

    const bloodTableRows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: ['Tahap Pengecekan', 'Jadwal / Tanggal Cek', 'Hasil Lab', 'Catatan & Lampiran'].map(
          (heading, idx) =>
            new TableCell({
              width: { size: idx === 0 ? 24 : idx === 1 ? 22 : idx === 2 ? 18 : 36, type: WidthType.PERCENTAGE },
              shading: { fill: COLOR_BG_HEADER, type: ShadingType.CLEAR, color: 'auto' },
              borders: allCardBorders,
              margins: { top: 60, bottom: 60, left: 85, right: 85 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({ text: heading, bold: true, size: 16, color: COLOR_BLUE_DARK, font: FONT_SANS }),
                  ],
                }),
              ],
            })
        ),
      }),
      new TableRow({
        cantSplit: true,
        children: [
          'Cek Awal (Hari H)',
          bc.initialCheckDone
            ? `Selesai · ${formatIndonesianDateShort(bc.initialCheckDate)}`
            : 'Belum Tercatat',
          bc.initialCheckDone ? 'Selesai' : 'Belum',
          `${bc.initialCheckResult || '-'}${bc.initialLabAttachment ? ` · Lampiran: ${bc.initialLabAttachment.fileName}` : ''}`,
        ].map(
          (val, idx) =>
            new TableCell({
              width: { size: idx === 0 ? 24 : idx === 1 ? 22 : idx === 2 ? 18 : 36, type: WidthType.PERCENTAGE },
              borders: allCardBorders,
              margins: { top: 55, bottom: 55, left: 85, right: 85 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: val,
                      bold: idx === 0 || idx === 2,
                      size: 16,
                      color: COLOR_BODY,
                      font: FONT_SANS,
                    }),
                  ],
                }),
              ],
            })
        ),
      }),
      ...rounds.map(
        (r) =>
          new TableRow({
            cantSplit: true,
            children: [
              r.label,
              `Jadwal: ${formatIndonesianDateShort(r.dueDate)}${r.checkDate ? `\nCek: ${formatIndonesianDateShort(r.checkDate)}` : ''}`,
              r.resultStatus,
              `${r.resultNote || '-'}${r.labAttachment ? `\nLampiran Lab: ${r.labAttachment.fileName}` : ''}`,
            ].map(
              (val, idx) =>
                new TableCell({
                  width: { size: idx === 0 ? 24 : idx === 1 ? 22 : idx === 2 ? 18 : 36, type: WidthType.PERCENTAGE },
                  shading:
                    r.resultStatus === 'Negatif'
                      ? { fill: 'ECFDF5', type: ShadingType.CLEAR, color: 'auto' }
                      : r.resultStatus === 'Tidak Diperlukan'
                        ? { fill: COLOR_BG_SLATE, type: ShadingType.CLEAR, color: 'auto' }
                        : undefined,
                  borders: allCardBorders,
                  margins: { top: 55, bottom: 55, left: 85, right: 85 },
                  children: multilineParagraphs(val, {
                    size: 16,
                    bold: idx === 0 || idx === 2,
                    color:
                      idx === 2 && r.resultStatus === 'Negatif'
                        ? '047857'
                        : idx === 2 && r.resultStatus === 'Reaktif'
                          ? 'B91C1C'
                          : COLOR_BODY,
                  }),
                })
            ),
          })
      ),
    ];

    children.push(
      makeSectionTitle('B. PEMANTAUAN PENGECEKAN DARAH BERKALA (3 BULAN SEKALI · MAKS. 3X CEK)'),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        layout: TableLayoutType.FIXED,
        rows: bloodTableRows,
      }),
      new Paragraph({ spacing: { before: 60, after: 40 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                shading: {
                  fill: bc.k3NegativeVerified ? 'ECFDF5' : COLOR_BG_SLATE,
                  type: ShadingType.CLEAR,
                  color: 'auto',
                },
                borders: allCardBorders,
                margins: { top: 75, bottom: 75, left: 110, right: 110 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 30 },
                    children: [
                      new TextRun({
                        text: `Status Pemantauan & Verifikasi HSE: `,
                        bold: true,
                        size: 17,
                        color: COLOR_TEXT,
                        font: FONT_SANS,
                      }),
                      new TextRun({
                        text: bloodEval.label,
                        bold: true,
                        size: 17,
                        color: bc.k3NegativeVerified ? '047857' : COLOR_BLUE_DARK,
                        font: FONT_SANS,
                      }),
                    ],
                  }),
                  ...(bc.k3NegativeVerified
                    ? [
                        new Paragraph({
                          spacing: { before: 0, after: 25 },
                          children: [
                            new TextRun({
                              text: `Verifikasi Hasil Negatif oleh HSE: ${bc.k3NegativeVerifiedBy || 'Unit HSE'}${bc.k3NegativeVerifiedAt ? ` (${new Date(bc.k3NegativeVerifiedAt).toLocaleDateString('id-ID')})` : ''} — Pengecekan lanjutan 3 bulan berikutnya dihentikan.`,
                              size: 16,
                              color: '065F46',
                              font: FONT_SANS,
                            }),
                          ],
                        }),
                      ]
                    : []),
                  ...(bc.k3EvaluationNote
                    ? [
                        new Paragraph({
                          spacing: { before: 0, after: 0 },
                          children: [
                            new TextRun({
                              text: 'Evaluasi Unit HSE: ',
                              bold: true,
                              size: 16,
                              color: COLOR_TEXT,
                              font: FONT_SANS,
                            }),
                            new TextRun({
                              text: bc.k3EvaluationNote,
                              size: 16,
                              color: COLOR_BODY,
                              font: FONT_SANS,
                            }),
                          ],
                        }),
                      ]
                    : []),
                ],
              }),
            ],
          }),
        ],
      })
    );

    if (labAttachments.length > 0) {
      children.push(
        new Paragraph({
          spacing: { before: 90, after: 40 },
          children: [
            new TextRun({
              text: `Lampiran Hasil Laboratorium Darah (${labAttachments.length} berkas):`,
              bold: true,
              size: 17,
              color: COLOR_TEXT,
              font: FONT_SANS,
            }),
          ],
        })
      );
      labAttachments.forEach((item, idx) => {
        const asset = labImgAssets[idx];
        children.push(
          new Paragraph({
            spacing: { before: 20, after: asset ? 30 : 35 },
            children: [
              new TextRun({
                text: `• ${item.roundLabel}: ${item.attachment.fileName}`,
                bold: true,
                size: 16,
                color: COLOR_BODY,
                font: FONT_SANS,
              }),
            ],
          })
        );
        if (asset) {
          children.push(
            new Paragraph({
              spacing: { before: 0, after: 60 },
              children: [makeImageRun(asset)],
            })
          );
        }
      });
    }
  }

  // Section B/C: Unit Findings
  if (inv.unitFindings.length > 0) {
    children.push(
      makeSectionTitle(
        `${incType === 'tertusuk_jarum' ? 'C.' : 'B.'} TEMUAN INVESTIGASI PER UNIT (${typeMeta.investigatorsLabel})`
      )
    );
    for (const uf of inv.unitFindings) {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  shading: { fill: COLOR_BG_SLATE, type: ShadingType.CLEAR, color: 'auto' },
                  borders: allCardBorders,
                  margins: { top: 80, bottom: 80, left: 110, right: 110 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 40 },
                      children: [
                        new TextRun({
                          text: `Unit ${displayInvestigationUnit(uf.unit)}`,
                          bold: true,
                          size: 18,
                          color: COLOR_BLUE,
                          font: FONT_SANS,
                        }),
                        new TextRun({
                          text: `   —   ${uf.investigatorName} · ${new Date(uf.submittedAt).toLocaleDateString('id-ID')}`,
                          size: 16,
                          color: COLOR_SUBTLE,
                          font: FONT_MONO,
                        }),
                      ],
                    }),
                    new Paragraph({
                      spacing: { before: 0, after: uf.recommendation ? 30 : 0 },
                      children: [
                        new TextRun({ text: 'Temuan: ', bold: true, size: 18, color: COLOR_TEXT, font: FONT_SANS }),
                        new TextRun({ text: uf.findings || '-', size: 18, color: COLOR_BODY, font: FONT_SANS }),
                      ],
                    }),
                    ...(uf.recommendation
                      ? [
                          new Paragraph({
                            spacing: { before: 0, after: 0 },
                            children: [
                              new TextRun({
                                text: 'Rekomendasi: ',
                                bold: true,
                                size: 18,
                                color: COLOR_TEXT,
                                font: FONT_SANS,
                              }),
                              new TextRun({
                                text: uf.recommendation,
                                size: 18,
                                color: '334155',
                                font: FONT_SANS,
                              }),
                            ],
                          }),
                        ]
                      : []),
                  ],
                }),
              ],
            }),
          ],
        }),
        new Paragraph({ spacing: { before: 0, after: 60 }, children: [] })
      );
    }
  }

  // Section D: Plan - Do - Check - Action (PDCA)
  const pdca = resolveInvestigationPdca(inv);
  children.push(makeSectionTitle('ANALISIS & TINDAK LANJUT INVESTIGASI — PLAN · DO · CHECK · ACTION (PDCA)'));
  const pdcaBlocks = [
    { heading: '1. PLAN (Perencanaan & Identifikasi Masalah)', body: pdca.plan || '-' },
    { heading: '2. DO (Pelaksanaan Tindakan Perbaikan)', body: pdca.doAction || '-' },
    { heading: '3. CHECK (Pemeriksaan & Evaluasi Efektivitas)', body: pdca.checkEvaluation || '-' },
    { heading: '4. ACTION (Tindak Lanjut & Standardisasi)', body: pdca.actionFollowUp || '-' },
  ];

  for (const blk of pdcaBlocks) {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                borders: allCardBorders,
                margins: { top: 80, bottom: 80, left: 110, right: 110 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 40 },
                    children: [
                      new TextRun({
                        text: blk.heading,
                        bold: true,
                        size: 18,
                        color: COLOR_BLUE_DARK,
                        font: FONT_SANS,
                      }),
                    ],
                  }),
                  ...multilineParagraphs(blk.body, { size: 18, color: COLOR_BODY }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { before: 0, after: 70 }, children: [] })
    );
  }

  // Section E: Bukti Foto & Dokumentasi Investigasi
  if (evidenceItems.length > 0) {
    children.push(
      makeSectionTitle(`BUKTI FOTO & DOKUMENTASI INVESTIGASI (${evidenceItems.length} BERKAS)`)
    );
    evidenceItems.forEach((ev, idx) => {
      const asset = evidenceImgAssets[idx];
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  borders: allCardBorders,
                  shading: { fill: COLOR_BG_SLATE, type: ShadingType.CLEAR, color: 'auto' },
                  margins: { top: 75, bottom: 75, left: 110, right: 110 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 35 },
                      children: [
                        new TextRun({
                          text: `${idx + 1}. ${ev.caption || ev.fileName}`,
                          bold: true,
                          size: 17,
                          color: COLOR_TEXT,
                          font: FONT_SANS,
                        }),
                        new TextRun({
                          text: `  (${ev.fileName})`,
                          size: 15,
                          color: COLOR_SUBTLE,
                          font: FONT_MONO,
                        }),
                      ],
                    }),
                    ...(asset
                      ? [
                          new Paragraph({
                            alignment: AlignmentType.LEFT,
                            spacing: { before: 20, after: 20 },
                            children: [makeImageRun(asset)],
                          }),
                        ]
                      : [
                          new Paragraph({
                            spacing: { before: 0, after: 0 },
                            children: [
                              new TextRun({
                                text: `Lampiran dokumen (${ev.mimeType}) — diunggah ${new Date(ev.uploadedAt).toLocaleDateString('id-ID')}`,
                                size: 16,
                                italics: true,
                                color: COLOR_MUTED,
                                font: FONT_SANS,
                              }),
                            ],
                          }),
                        ]),
                  ],
                }),
              ],
            }),
          ],
        }),
        new Paragraph({ spacing: { before: 0, after: 65 }, children: [] })
      );
    });
  }

  // Tanda tangan: Unit HSE & HC selalu; PPI/QRM hanya tertusuk
  // jarum, Kepala Unit QRM juga pada tumpahan/paparan B3.
  const invSigColumns: Array<{
    heading: string;
    role: string;
    asset: typeof k3SigAsset;
    fallbackText: string;
    fallbackBold?: boolean;
    fallbackItalic?: boolean;
    fallbackColor?: string;
    name: string;
    dateText: string;
  }> = [
    {
      heading: 'Disusun & Diterbitkan Oleh,',
      role: 'Unit Head HSE',
      asset: k3SigAsset,
      fallbackText: inv.createdBy,
      fallbackBold: true,
      fallbackItalic: true,
      name: inv.createdBy,
      dateText: inv.createdAt ? new Date(inv.createdAt).toLocaleDateString('id-ID') : '-',
    },
    ...(incType === 'tertusuk_jarum'
      ? [
          {
            heading: 'Mengetahui / Tim,',
            role: 'Unit PPI',
            asset: ppiSigAsset,
            fallbackText: inv.ppiSignedBy || '(Belum TTD)',
            fallbackItalic: true,
            name: inv.ppiSignedBy || '....................................',
            dateText: inv.ppiSignedAt
              ? new Date(inv.ppiSignedAt).toLocaleDateString('id-ID')
              : 'Unit PPI',
          },
        ]
      : []),
    ...(incType === 'tertusuk_jarum' || incType === 'tumpahan_b3'
      ? [
          {
            heading: 'Mengetahui / Tim,',
            role: incType === 'tumpahan_b3' ? 'Kepala Unit QRM' : 'Unit QRM',
            asset: qrmSigAsset,
            fallbackText: inv.qrmSignedBy || '(Belum TTD)',
            fallbackItalic: true,
            name: inv.qrmSignedBy || '....................................',
            dateText: inv.qrmSignedAt
              ? new Date(inv.qrmSignedAt).toLocaleDateString('id-ID')
              : incType === 'tumpahan_b3'
                ? 'Kepala Unit QRM'
                : 'Unit QRM',
          },
        ]
      : []),
    {
      heading: 'Diverifikasi Oleh,',
      role: 'Human Capital (HC)',
      asset: hcSigAsset,
      fallbackText:
        inv.hcVerificationStatus === 'Terverifikasi'
          ? `Terverifikasi — ${inv.hcVerifiedBy}`
          : `(${inv.hcVerificationStatus})`,
      fallbackBold: inv.hcVerificationStatus === 'Terverifikasi',
      fallbackItalic: inv.hcVerificationStatus === 'Terverifikasi',
      fallbackColor: inv.hcVerificationStatus === 'Terverifikasi' ? '047857' : '94A3B8',
      name: inv.hcVerifiedBy || '....................................',
      dateText: inv.hcVerifiedAt
        ? new Date(inv.hcVerifiedAt).toLocaleDateString('id-ID')
        : 'Menunggu Verifikasi HC',
    },
  ];

  children.push(
    new Paragraph({
      spacing: { before: 120, after: 0 },
      border: { top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER } },
      children: [],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDER,
        bottom: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: invSigColumns.map(
            (col) =>
              new TableCell({
                width: {
                  size: Math.floor(100 / invSigColumns.length),
                  type: WidthType.PERCENTAGE,
                },
                borders: ALL_NO_BORDERS,
                // Margin kiri-kanan diperlebar agar garis tanda tangan tiap
                // orang terpisah jelas dan tidak menyatu dengan sebelahnya.
                margins: { top: 80, bottom: 40, left: 340, right: 340 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 20 },
                    children: [
                      new TextRun({
                        text: col.heading,
                        size: 17,
                        color: COLOR_MUTED,
                        font: FONT_SANS,
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: col.asset ? 80 : 280 },
                    children: [
                      new TextRun({
                        text: col.role,
                        bold: true,
                        size: 18,
                        color: COLOR_TEXT,
                        font: FONT_SANS,
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: col.asset ? 80 : 180 },
                    children: col.asset
                      ? [makeImageRun(col.asset)]
                      : [
                          new TextRun({
                            text: col.fallbackText,
                            bold: col.fallbackBold,
                            italics: col.fallbackItalic,
                            size: 17,
                            color: col.fallbackColor || COLOR_BODY,
                            font: FONT_SANS,
                          }),
                        ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 20 },
                    border: { top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' } },
                    children: [
                      new TextRun({
                        text: col.name,
                        bold: true,
                        size: 18,
                        color: COLOR_TEXT,
                        font: FONT_SANS,
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({
                        text: col.dateText,
                        size: 16,
                        color: COLOR_SUBTLE,
                        font: FONT_MONO,
                      }),
                    ],
                  }),
                ],
              })
          ),
        }),
      ],
    })
  );

  const doc = new Document({
    creator: 'Portal HSE Mayapada Hospital Kuningan (MHKN)',
    title: `Laporan Hasil Investigasi Insiden — ${inv.reportNumber}`,
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.PORTRAIT, width: 11906, height: 16838 },
            margin: { top: 680, bottom: 680, left: 680, right: 680 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDocxBlobDownload(blob, filenameBase);
}

export { DOCX_MIME };
