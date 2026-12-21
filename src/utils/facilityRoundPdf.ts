/**
 * Dokumen gabungan Ronde Fasilitas dalam satu berkas PDF. Format tiap
 * bagian disamakan dengan contoh dokumen ronde Agustus 2026
 * (Ceklist ronde fasilitas bulan Agustus 2026): formulir hitam-putih
 * bergaris penuh, kop logo, judul formulir di tengah, kaki halaman
 * berisi kode formulir. Urutan bagian mengikuti revisi pengguna:
 *   1. Formulir Inspeksi Keselamatan di Ruangan/Instalasi
 *      (MHKN/K3/032/2025-00) — A. Gambaran Umum, tabel A–D
 *      (NO | KONDISI | JAWABAN Ya/Tidak/NA | Lokasi/Area /Ruang |
 *      KETERANGAN), kotak Hasil Temuan / Kondisi lainnya,
 *      Keterangan Kolom, tanda tangan Unit Head FMS/GA/HSE.
 *   2. Formulir Notulen (FRM/MHG/QRM/003-00) — tabel kepala formulir,
 *      tabel No | Topik/Issue | Keterangan/Action Plan | PIC | Ket,
 *      tanda tangan Pembuat Ceklis dan Unit Head FMS/GA/HSE.
 *   3. Daftar Hadir (FRM/MHG/HCT/021-00) — 25 baris, kolom tanda
 *      tangan kosong untuk absensi basah.
 *   4. Dokumentasi Facility Tour (kolase foto 3 per baris tanpa caption).
 *
 * Modul dimuat dinamis dari komponen ronde agar jspdf tetap di chunk
 * terpisah.
 */
import {
  FACILITY_TOUR_SECTIONS,
  FACILITY_TOUR_TEMPLATE_ITEMS,
  computeFacilityTourCompliance,
  isFacilityTourAnswerCompliant,
} from '../data/facilityTourConfig';
import {
  buildAutoNotulenRows,
  buildAutoNotulenText,
  deriveFindingsFromLegacy,
} from '../data/facilityRoundAuto';
import { loadK3LogoPng, loadMayapadaLogoPng, triggerDownload } from './exportAllData';
import {
  enqueueExport,
  formatSignatureDateTime,
  requestExportSignatureStep,
  type ExportSignature,
} from './exportSignature';
import type { FacilityTourFormData } from '../types/hse';

export interface FacilityRoundPdfMeta {
  code?: string;
  preparedBy: string;
  status?: string;
  exporterSignature?: ExportSignature | null;
  verifierSignature?: ExportSignature | null;
  skipSignatureStep?: boolean;
}

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 34; // ±12 mm, mengikuti formulir contoh
const FOOTER_H = 22;

const BLACK: [number, number, number] = [0, 0, 0];
const TEXT: [number, number, number] = [17, 24, 39];
const GRID: [number, number, number] = [0, 0, 0];

/** Judul grup ceklis persis formulir contoh. */
const SECTION_TITLES: Record<string, string> = {
  A: 'A. KONDISI FISIK GEDUNG,SARANA DAN PRASARANA /RUANGAN/INSTALASI',
  B: 'B. SARANA PROTEKSI KEBAKARAN DAN KEDARURATAN',
  C: 'C. SARANA PENUNJANG LAIN',
  D: 'D. MATERIAL B3',
};

function pdfText(value: string): string {
  return value
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/•/g, '-')
    .replace(/…/g, '...')
    .replace(/→/g, '>')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '?');
}

function parseIso(iso?: string): Date | null {
  if (!iso) return null;
  const parsed = new Date(`${iso}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** "20 Desember 2026" (tanpa nama hari, seperti kepala notulen contoh). */
function formatDateShortId(iso?: string): string {
  const parsed = parseIso(iso);
  if (!parsed) return iso || '-';
  return parsed.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** "20/12/2026" (kepala daftar hadir & gambaran umum contoh). */
function formatDateNumeric(iso?: string): string {
  const parsed = parseIso(iso);
  if (!parsed) return iso || '-';
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${parsed.getFullYear()}`;
}

/** "9/04/2026" (tanggal dokumentasi contoh: bulan/hari/tahun). */
function formatDateNumericShort(iso?: string): string {
  const parsed = parseIso(iso);
  if (!parsed) return iso || '-';
  const dd = String(parsed.getDate()).padStart(2, '0');
  return `${parsed.getMonth() + 1}/${dd}/${parsed.getFullYear()}`;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'ronde-fasilitas';
}

export async function buildFacilityRoundPdfBlob(
  data: FacilityTourFormData,
  meta: FacilityRoundPdfMeta
): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const logo = await loadMayapadaLogoPng();
  const k3Logo = await loadK3LogoPng();
  const findings = deriveFindingsFromLegacy(data);
  const comp = computeFacilityTourCompliance(data.items);
  const entryMap = new Map(data.items.map((e) => [e.id, e]));
  const photoById = new Map((data.documentationPhotos ?? []).map((p) => [p.id, p]));
  const floor = data.gambaranUmum.namaSatkerRuangan || '-';
  const docTitle = `Dokumen Ronde Fasilitas - ${floor}`;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4', compress: true });
  doc.setProperties({
    title: pdfText(docTitle),
    creator: 'Portal HSE Mayapada Hospital Kuningan (MHKN)',
  });

  const AVAILABLE = PAGE_W - MARGIN * 2;
  const BOTTOM = PAGE_H - MARGIN - FOOTER_H;
  let y = MARGIN;
  // Kaki halaman per bagian: kode formulir saja di kiri bawah,
  // seperti contoh. Dokumentasi tanpa kaki.
  let footerCode = '';

  const drawFooter = () => {
    if (!footerCode) return;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...BLACK);
    doc.text(pdfText(footerCode), MARGIN, PAGE_H - 14);
  };

  // Kop logo yang diulang pada halaman lanjutan bagian aktif
  // (halaman ceklis 2–3 contoh tetap berkop logo).
  let pageTopHeader: (() => void) | null = null;

  const newPage = () => {
    drawFooter();
    doc.addPage('a4', 'portrait');
    y = MARGIN;
    if (pageTopHeader) pageTopHeader();
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > BOTTOM) newPage();
  };

  /** Logo Mayapada kiri atas + logo K3 kanan atas seperti contoh. */
  const drawLogos = (top: number) => {
    if (logo) {
      const logoW = 118;
      const logoH = (logoW * 191) / 640;
      doc.addImage(logo.bytes, 'PNG', MARGIN, top, logoW, logoH);
    }
    if (k3Logo) {
      const k3H = 44;
      const k3W = k3H * (k3Logo.width / k3Logo.height || 1);
      doc.addImage(k3Logo.bytes, 'PNG', PAGE_W - MARGIN - k3W, top, k3W, k3H);
    }
  };

  /** Kop formulir: logo Mayapada + logo K3, judul formulir kapital
   *  tebal di tengah. Contoh: formulir ceklis memakai kedua logo,
   *  notulen & daftar hadir hanya logo Mayapada, dokumentasi tanpa
   *  logo. */
  const drawFormHeader = (
    titleLines: string[],
    opts: { logos?: boolean; k3Logo?: boolean } = {}
  ) => {
    const top = y;
    if (opts.logos !== false) {
      if (logo) {
        const logoW = 118;
        const logoH = (logoW * 191) / 640;
        doc.addImage(logo.bytes, 'PNG', MARGIN, top, logoW, logoH);
      }
      if (opts.k3Logo !== false && k3Logo) {
        const k3H = 44;
        const k3W = k3H * (k3Logo.width / k3Logo.height || 1);
        doc.addImage(k3Logo.bytes, 'PNG', PAGE_W - MARGIN - k3W, top, k3W, k3H);
      }
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14.5);
    doc.setTextColor(...BLACK);
    titleLines.forEach((line, i) => {
      doc.text(pdfText(line), PAGE_W / 2, top + 16 + i * 18, { align: 'center' });
    });
    y = top + Math.max(48, titleLines.length * 18 + 18);
  };

  /** Kop logo saja untuk halaman lanjutan ceklis. */
  const drawLogosOnlyHeader = () => {
    drawLogos(y);
    y += 48;
  };

  interface TableRow {
    cells: string[];
    /** Indensi teks kolom KONDISI (pt). */
    indent?: number;
    section?: boolean;
  }

  interface TableSpec {
    headers: string[];
    widths: number[];
    rows: TableRow[];
    fontSize?: number;
    font?: 'helvetica' | 'times';
    /** Kolom yang teksnya tebal (mis. Topik/Issue notulen). */
    boldCols?: number[];
    rowMinHeight?: number;
    padY?: number;
    lineFactor?: number;
    align?: Array<'left' | 'center'>;
    headerGroup?: { label: string; from: number; to: number };
  }

  /** Tabel formulir hitam-putih: header putih, grid hitam penuh. */
  const drawTable = (spec: TableSpec) => {
    const fontSize = spec.fontSize ?? 8.5;
    const font = spec.font ?? 'helvetica';
    const lineH = fontSize * (spec.lineFactor ?? 1.3);
    const padX = 3;
    const padY = spec.padY ?? 3;
    const widths = spec.widths;
    const wrapCell = (value: string, colIdx: number, indent = 0): string[] => {
      if (value === '✓') return ['✓'];
      doc.setFont(font, spec.boldCols?.includes(colIdx) ? 'bold' : 'normal');
      doc.setFontSize(fontSize);
      return doc.splitTextToSize(pdfText(value), Math.max(widths[colIdx] - padX * 2 - indent, 8)) as string[];
    };

    const drawHeader = (top: number): number => {
      doc.setFont(font, 'bold');
      doc.setFontSize(fontSize);
      const headerLines = spec.headers.map(
        (header, i) =>
          doc.splitTextToSize(pdfText(header), Math.max(widths[i] - padX * 2, 8)) as string[]
      );
      const lines = Math.max(...headerLines.map((l) => l.length), 1);
      const mainHeight = lines * lineH + padY * 2;
      const groupHeight = spec.headerGroup ? lineH + padY * 2 : 0;
      const height = groupHeight + mainHeight;
      doc.setTextColor(...BLACK);
      if (spec.headerGroup) {
        const gx = MARGIN + widths.slice(0, spec.headerGroup.from).reduce((s, w) => s + w, 0);
        const gw = widths.slice(spec.headerGroup.from, spec.headerGroup.to + 1).reduce((s, w) => s + w, 0);
        doc.text(pdfText(spec.headerGroup.label), gx + gw / 2, top + padY + fontSize, { align: 'center' });
      }
      let x = MARGIN;
      headerLines.forEach((linesForCol, i) => {
        doc.text(linesForCol, x + widths[i] / 2, top + groupHeight + padY + fontSize, { align: 'center' });
        x += widths[i];
      });
      doc.setDrawColor(...GRID);
      doc.setLineWidth(0.5);
      doc.rect(MARGIN, top, AVAILABLE, height, 'S');
      let vx = MARGIN;
      for (let i = 0; i < widths.length - 1; i += 1) {
        vx += widths[i];
        const pos = i + 1;
        const internalToGroup =
          spec.headerGroup && pos > spec.headerGroup.from && pos <= spec.headerGroup.to;
        doc.line(vx, internalToGroup ? top + groupHeight : top, vx, top + height);
      }
      if (spec.headerGroup) {
        const gx = MARGIN + widths.slice(0, spec.headerGroup.from).reduce((s, w) => s + w, 0);
        const gw = widths.slice(spec.headerGroup.from, spec.headerGroup.to + 1).reduce((s, w) => s + w, 0);
        doc.line(gx, top + groupHeight, gx + gw, top + groupHeight);
      }
      return height;
    };

    const drawCheck = (cx: number, cy: number) => {
      // Tanda centang digambar vektor seperti centang tulisan tangan
      // pada formulir contoh (font helvetica jsPDF tidak memuat ✓).
      doc.setDrawColor(...BLACK);
      doc.setLineWidth(1.15);
      doc.line(cx - 4.2, cy - 2.6, cx - 1.4, cy + 0.6);
      doc.line(cx - 1.4, cy + 0.6, cx + 4.6, cy - 4.8);
      doc.setLineWidth(0.5);
    };

    ensureSpace(40);
    y += drawHeader(y);

    spec.rows.forEach((row) => {
      if (row.section) {
        const lines = doc.splitTextToSize(pdfText(row.cells[0] ?? ''), AVAILABLE - padX * 2) as string[];
        const height = lines.length * lineH + padY * 2;
        if (y + height > BOTTOM) {
          newPage();
          y += drawHeader(y);
        }
        doc.setFont(font, 'bold');
        doc.setFontSize(fontSize);
        doc.setTextColor(...BLACK);
        doc.text(lines, MARGIN + padX, y + padY + fontSize);
        doc.setDrawColor(...GRID);
        doc.setLineWidth(0.5);
        doc.line(MARGIN, y + height, PAGE_W - MARGIN, y + height);
        doc.line(MARGIN, y, MARGIN, y + height);
        doc.line(PAGE_W - MARGIN, y, PAGE_W - MARGIN, y + height);
        y += height;
        return;
      }
      const indent = row.indent ?? 0;
      const cellLines = spec.headers.map((_, i) => wrapCell(row.cells[i] ?? '', i, i === 1 ? indent : 0));
      const totalLines = Math.max(...cellLines.map((l) => l.length), 1);
      let drawn = 0;
      let firstChunk = true;
      while (drawn < totalLines) {
        const remaining = totalLines - drawn;
        const fitLines = Math.floor((BOTTOM - y - padY * 2) / lineH);
        if (fitLines < 1 || (firstChunk && (spec.rowMinHeight ?? 0) > BOTTOM - y)) {
          newPage();
          y += drawHeader(y);
          continue;
        }
        const take = Math.min(remaining, fitLines);
        const chunkH = Math.max(
          take * lineH + padY * 2,
          firstChunk && take === remaining ? (spec.rowMinHeight ?? 0) : 0
        );
        doc.setFontSize(fontSize);
        doc.setTextColor(...TEXT);
        let x = MARGIN;
        cellLines.forEach((linesForCol, i) => {
          const slice = linesForCol.slice(drawn, drawn + take);
          if (slice.length > 0) {
            if (slice.length === 1 && slice[0] === '✓') {
              drawCheck(x + widths[i] / 2, y + padY + fontSize);
            } else {
              doc.setFont(font, spec.boldCols?.includes(i) ? 'bold' : 'normal');
              if (spec.align?.[i] === 'center') {
                doc.text(slice, x + widths[i] / 2, y + padY + fontSize, { align: 'center' });
              } else {
                doc.text(slice, x + padX + (i === 1 ? indent : 0), y + padY + fontSize);
              }
            }
          }
          x += widths[i];
        });
        doc.setDrawColor(...GRID);
        doc.setLineWidth(0.5);
        doc.line(MARGIN, y + chunkH, PAGE_W - MARGIN, y + chunkH);
        let vx = MARGIN;
        doc.line(vx, y, vx, y + chunkH);
        for (let i = 0; i < widths.length - 1; i += 1) {
          vx += widths[i];
          doc.line(vx, y, vx, y + chunkH);
        }
        doc.line(PAGE_W - MARGIN, y, PAGE_W - MARGIN, y + chunkH);
        y += chunkH;
        drawn += take;
        firstChunk = false;
        if (drawn < totalLines) {
          newPage();
          y += drawHeader(y);
        }
      }
    });
    y += 8;
  };

  /** Baris label–titik dua sejajar–isian seperti kepala formulir contoh. */
  const colonFields = (
    fields: Array<{ label: string; value: string; indent?: number; boldLabel?: boolean; noColon?: boolean }>,
    labelW: number,
    fontSize = 9.5
  ) => {
    const lineH = fontSize * 1.35;
    doc.setFontSize(fontSize);
    for (const field of fields) {
      const indent = field.indent ?? 0;
      const labelLines = doc.splitTextToSize(pdfText(field.label), labelW - indent - 6) as string[];
      const valueLines = field.value
        ? (doc.splitTextToSize(pdfText(field.value), AVAILABLE - labelW - 10) as string[])
        : [];
      const rows = Math.max(labelLines.length, valueLines.length, 1);
      ensureSpace(rows * lineH + 2);
      doc.setFont('helvetica', field.boldLabel ? 'bold' : 'normal');
      doc.setTextColor(...BLACK);
      doc.text(labelLines, MARGIN + indent, y);
      doc.setFont('helvetica', 'normal');
      if (!field.noColon) doc.text(':', MARGIN + labelW, y);
      if (valueLines.length > 0) {
        doc.text(valueLines, MARGIN + labelW + 8, y);
      }
      y += rows * lineH;
    }
  };

  // ===== 1. Formulir Inspeksi Keselamatan (MHKN/K3/032/2025-00) =====
  footerCode = data.docCode || 'MHKN/K3/032/2025-00';
  drawFormHeader(['FORMULIR INSPEKSI KESELAMATAN', 'DI RUANGAN/INSTALASI']);

  // A. Gambaran Umum sesuai formulir contoh.
  ensureSpace(110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...BLACK);
  doc.text('A. GAMBARAN UMUM', MARGIN, y);
  y += 16;
  const petugas = (v?: string) => (v?.trim() ? v.trim() : '');
  colonFields(
    [
      { label: '1. Nama Satker / Ruangan', value: floor, indent: 14 },
      { label: '2. Jenis Pelayanan', value: data.gambaranUmum.jenisPelayanan || '', indent: 14 },
      { label: '3. Jumlah Petugas', value: '', indent: 14, noColon: true },
      { label: 'a. Medis', value: petugas(data.gambaranUmum.jumlahPetugasMedis), indent: 34 },
      { label: 'b. Non Medis', value: petugas(data.gambaranUmum.jumlahPetugasNonMedis), indent: 34 },
      {
        label: '4. Kapasitas Jumlah Pasien\n(Khusus R. Perawatan)',
        value: petugas(data.gambaranUmum.kapasitasPasien),
        indent: 14,
      },
      { label: '5. Tanggal Inspeksi', value: formatDateNumeric(data.gambaranUmum.tanggalInspeksi), indent: 14 },
    ],
    250
  );
  y += 8;

  // Tabel ceklis per grup A–D, judul grup di atas tabelnya. Halaman
  // mengikuti contoh: halaman 1 grup A, halaman 2 grup B–C, halaman 3
  // grup D + Hasil Temuan + Keterangan Kolom + tanda tangan; halaman
  // lanjutan ceklis tetap berkop logo.
  pageTopHeader = drawLogosOnlyHeader;
  // Kolom Lokasi/Area/Ruang: isinya nama ruangan/area pada lantai
  // yang dironde (mis. "Ruang Meeting"), bukan nama lantai. Baris
  // bertemuan menampilkan lokasi spesifik temuannya (digabung bila
  // beberapa temuan menempel pada satu butir); baris tanpa temuan
  // dan temuan tanpa lokasi spesifik dikosongkan.
  const findingLocationsByItem = new Map<string, string[]>();
  for (const f of findings) {
    if (!f.checklistItemId) continue;
    let loc = f.location.trim();
    if (!loc || loc === floor) {
      // Temuan lama kadang menyimpan lokasi di akhir caption
      // dalam tanda kurung, mis. "Lantai retak (nurse station)".
      const paren = f.caption.trim().match(/\(([^)]+)\)\s*$/);
      if (paren) loc = paren[1].trim();
    }
    if (!loc || loc === floor) continue;
    const list = findingLocationsByItem.get(f.checklistItemId) ?? [];
    if (!list.includes(loc)) list.push(loc);
    findingLocationsByItem.set(f.checklistItemId, list);
  }
  // Penomoran persis formulir contoh, termasuk nomor ganda 7 dan 8.
  const displayGroupNo = (groupTitle: string, groupNo: string): string => {
    if (groupTitle === 'Lingkungan Tempat kerja') return '7';
    if (groupTitle === 'Regu Keselamatan') return '8';
    return groupNo;
  };
  for (const sec of FACILITY_TOUR_SECTIONS) {
    const rows: TableRow[] = [];
    let lastGroupKey = '';
    for (const tpl of FACILITY_TOUR_TEMPLATE_ITEMS.filter((t) => t.section === sec.id)) {
      const entry = entryMap.get(tpl.id);
      const ans = entry?.answer ?? tpl.safeAnswer;
      const isAlarm = tpl.groupTitle === 'Alarm Kebakaran';
      if (tpl.subCode && !isAlarm) {
        const groupKey = `${tpl.groupNo}|${tpl.groupTitle}`;
        if (groupKey !== lastGroupKey) {
          lastGroupKey = groupKey;
          const isSubGroup = tpl.groupTitle.includes(' — ');
          const groupLabel = isSubGroup
            ? `${tpl.groupTitle.split(' — ').slice(1).join(' — ')} :`
            : tpl.groupTitle;
          rows.push({
            cells: [isSubGroup ? '' : displayGroupNo(tpl.groupTitle, tpl.groupNo), groupLabel, '', '', '', '', ''],
            indent: isSubGroup ? 14 : 0,
          });
        }
      } else if (!tpl.subCode) {
        lastGroupKey = '';
      }
      const isSubSub = Boolean(tpl.subCode && /\d/.test(tpl.subCode));
      // Alarm Kebakaran pada contoh tanpa huruf a/b.
      const noCell = isAlarm
        ? tpl.subCode === 'a.'
          ? '5'
          : ''
        : tpl.subCode
          ? ''
          : displayGroupNo(tpl.groupTitle, tpl.groupNo);
      const kondisiCell = isAlarm
        ? tpl.conditionLabel
        : tpl.subCode
          ? `${tpl.subCode} ${tpl.conditionLabel}`
          : tpl.conditionLabel;
      rows.push({
        cells: [
          noCell,
          kondisiCell,
          ans === 'Ya' ? '✓' : '',
          ans === 'Tidak' ? '✓' : '',
          ans === 'NA' ? '✓' : '',
          findingLocationsByItem.get(tpl.id)?.join(', ') ||
            (entry?.lokasiArea && entry.lokasiArea !== floor ? entry.lokasiArea : ''),
          // Kolom KETERANGAN dikosongkan seperti formulir contoh:
          // temuan ditandai lewat jawaban Ya/Tidak dan dirinci pada
          // kotak Hasil Temuan / Kondisilainnya.
          '',
        ],
        indent: isAlarm ? (tpl.subCode === 'a.' ? 0 : 14) : isSubSub ? 28 : tpl.subCode ? 14 : 0,
      });
    }
    // Pemotongan halaman mengikuti contoh: grup B mulai halaman 2,
    // grup D mulai halaman 3 (berkop logo).
    if (sec.id === 'B' || sec.id === 'D') newPage();
    else if (sec.id === 'C') y += 6;
    // Judul grup tidak boleh yatim di dasar halaman.
    ensureSpace(70);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...BLACK);
    const titleLines = doc.splitTextToSize(pdfText(SECTION_TITLES[sec.id] ?? sec.title), AVAILABLE) as string[];
    doc.text(titleLines, MARGIN, y);
    y += titleLines.length * 13 + 4;
    drawTable({
      headers: ['NO', 'KONDISI', 'Ya', 'Tidak', 'NA', 'Lokasi/Area\n/Ruang', 'KETERANGAN'],
      widths: [30, 205, 34, 40, 30, 95, 120].map((w, i, arr) => (w / arr.reduce((s, v) => s + v, 0)) * AVAILABLE),
      rows,
      fontSize: 8.5,
      padY: 1.0,
      lineFactor: 1.1,
      align: ['center', 'left', 'center', 'center', 'center', 'left', 'left'],
      headerGroup: { label: 'JAWABAN', from: 2, to: 4 },
    });
  }

  // Kotak Hasil Temuan / Kondisi lainnya (daftar bernomor, dua kolom
  // bila temuan banyak) seperti contoh.
  {
    const findingText = (f: (typeof findings)[number], i: number): string => {
      const caption = f.caption.trim();
      const loc = f.location.trim();
      // Lokasi spesifik ditambahkan seperti contoh; nama lantai ronde
      // sendiri tidak diulang di tiap temuan.
      const withLoc =
        loc && loc !== floor && !caption.toLowerCase().includes(loc.toLowerCase())
          ? `${caption} di ${loc}`
          : caption;
      return `${i + 1}. ${withLoc}`;
    };
    const twoCols = findings.length >= 7;
    const colW = twoCols ? (AVAILABLE - 16) / 2 : AVAILABLE - 12;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const wrapFinding = (f: (typeof findings)[number], i: number, w = colW): string[] =>
      doc.splitTextToSize(pdfText(findingText(f, i)), w) as string[];
    const half = Math.ceil(findings.length / 2);
    const leftItems = twoCols ? findings.slice(0, half) : findings;
    const rightItems = twoCols ? findings.slice(half) : [];
    const leftLines = leftItems.flatMap((f, i) => wrapFinding(f, i));
    // Kolom kanan digeser 10pt dari kolom kiri: lebar bungkusnya
    // dikurangi agar teks tidak menyentuh garis kotak.
    const rightLines = rightItems.flatMap((f, i) => wrapFinding(f, half + i, colW - 10));
    const lineH = 11;
    const titleH = 16;
    let li = 0;
    let ri = 0;
    let firstBox = true;
    if (findings.length === 0) {
      ensureSpace(titleH + lineH + 12);
      const boxH = titleH + lineH + 10;
      doc.setDrawColor(...GRID);
      doc.setLineWidth(0.5);
      doc.rect(MARGIN, y, AVAILABLE, boxH, 'S');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...BLACK);
      doc.text('Hasil Temuan / Kondisilainnya :', MARGIN + 6, y + 13);
      doc.setFontSize(9);
      doc.text('Tidak ada temuan pada ronde ini.', MARGIN + 6, y + titleH + 11);
      y += boxH + 10;
    } else {
      while (li < leftLines.length || ri < rightLines.length) {
        const headH = firstBox ? titleH : 6;
        const fit = Math.floor((BOTTOM - y - headH - 8) / lineH);
        if (fit < 1) {
          newPage();
          continue;
        }
        const takeL = Math.min(leftLines.length - li, fit);
        const takeR = Math.min(rightLines.length - ri, fit);
        const take = Math.max(takeL, takeR);
        const boxH = headH + take * lineH + 8;
        doc.setDrawColor(...GRID);
        doc.setLineWidth(0.5);
        doc.rect(MARGIN, y, AVAILABLE, boxH, 'S');
        doc.setTextColor(...BLACK);
        if (firstBox) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9.5);
          doc.text('Hasil Temuan / Kondisilainnya :', MARGIN + 6, y + 13);
        }
        doc.setFontSize(9);
        if (takeL > 0) doc.text(leftLines.slice(li, li + takeL), MARGIN + 6, y + headH + 10);
        if (takeR > 0) doc.text(rightLines.slice(ri, ri + takeR), MARGIN + 6 + colW + 10, y + headH + 10);
        li += takeL;
        ri += takeR;
        y += boxH + 10;
        firstBox = false;
        if (li < leftLines.length || ri < rightLines.length) newPage();
      }
    }
  }

  // Keterangan Kolom sesuai formulir contoh.
  ensureSpace(90);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...BLACK);
  doc.text('Keterangan Kolom :', MARGIN, y);
  y += 14;
  colonFields(
    [
      { label: 'Kondisi', value: 'Adalah keadaan yang ada di lapangan baik itu di area kerja maupun ruangan' },
      {
        label: 'Jawaban',
        value:
          'Adalah hasil observasi yang dilakukan pada area tersebut baik itu ya atau tidak atau NA (Not Acceptable) tidak dapat diterapkan.',
      },
      {
        label: 'Lokasi/Area/Ruang',
        value: 'Adalah tempat yang dilakukan observasi dan didapati temuan ketidaksesuaian',
      },
      {
        label: 'Keterangan',
        value: 'Adalah hal-hal yang perlu dijelaskan lebih lanjut terhadap kondisi temuan ketidaksesuaian',
      },
    ],
    118,
    9
  );
  y += 10;

  // Tanda tangan ceklis: 3 penandatangan menyamping horizontal —
  // Unit Head FMS, Unit Head GA, Unit Head HSE. Tanggal inspeksi
  // tetap tampil di atas blok tanda tangan.
  ensureSpace(96);
  {
    const signers: Array<{ role: string; name: string }> = [
      { role: 'Unit Head FMS', name: 'Selamet Efendi' },
      { role: 'Unit Head GA', name: 'Uly Puspita Sari' },
      { role: 'Unit Head HSE', name: 'Dedi Handoko' },
    ];
    const colW = AVAILABLE / signers.length;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...BLACK);
    doc.text(pdfText(formatDateNumeric(data.gambaranUmum.tanggalInspeksi)), MARGIN + AVAILABLE, y, {
      align: 'right',
    });
    y += 18;
    signers.forEach((s, i) => {
      const cx = MARGIN + colW * i + colW / 2;
      doc.text(s.role, cx, y, { align: 'center' });
      doc.text(`( ${pdfText(s.name)} )`, cx, y + 56, { align: 'center' });
    });
    y += 74;
  }
  pageTopHeader = null;

  // ===== 2. Formulir Notulen (FRM/MHG/QRM/003-00) =====
  newPage();
  footerCode = data.notulen?.docCode ?? 'FRM/MHG/QRM/003-00';
  drawFormHeader(['FORMULIR NOTULEN'], { k3Logo: false });
  {
    const labelW = AVAILABLE * 0.25;
    const headRows: Array<[string, string]> = [
      ['Hari/Tanggal', formatDateShortId(data.notulen?.hariTanggal || data.gambaranUmum.tanggalInspeksi)],
      ['Jam', data.notulen?.jam || '-'],
      ['Tempat', data.notulen?.tempat || floor],
      ['Agenda', data.notulen?.agenda || `Inspeksi Keselamatan di Ruangan/Instalasi ${floor} (Pengawasan Program MFK)`],
      ['Pimpinan', data.notulen?.pimpinan || '-'],
      ['Notulen', data.notulen?.notulen || '-'],
    ];
    doc.setFontSize(9.5);
    for (const [label, value] of headRows) {
      const valueLines = doc.splitTextToSize(pdfText(value), AVAILABLE - labelW - 10) as string[];
      const rowH = Math.max(valueLines.length * 11 + 5, 17);
      ensureSpace(rowH + 2);
      doc.setDrawColor(...GRID);
      doc.setLineWidth(0.5);
      doc.rect(MARGIN, y, AVAILABLE, rowH, 'S');
      doc.line(MARGIN + labelW, y, MARGIN + labelW, y + rowH);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...BLACK);
      doc.text(pdfText(label), MARGIN + 5, y + 13);
      doc.setFont('helvetica', 'normal');
      doc.text(valueLines, MARGIN + labelW + 5, y + 13);
      y += rowH;
    }
    ensureSpace(21);
    doc.setDrawColor(...GRID);
    doc.setLineWidth(0.5);
    doc.rect(MARGIN, y, AVAILABLE, 19, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BLACK);
    doc.text('Peserta/Hadir : (Absen Terlampir)', MARGIN + 5, y + 13);
    y += 19 + 6;
  }
  // Tabel isi notulen seperti contoh: 5 topik a–e pengawasan program
  // MFK. Isi tersusun otomatis dari temuan dan dapat diedit HSE;
  // notulen lama yang diedit bebas dipertahankan pada topik a.
  const defaultPicList = '1. Selamet Efendi\n2. Dedi Handoko\n3. Uli Puspita Sari';
  const storedRows = data.notulen?.rows ?? [];
  let topicRows =
    storedRows.length > 0 ? storedRows : buildAutoNotulenRows(findings, data, defaultPicList);
  const manualFreeText = data.notulenEditedManually ? data.notulen?.isiNotulen?.trim() : '';
  if (storedRows.length === 0 && manualFreeText) {
    topicRows = topicRows.map((row, i) =>
      i === 0 ? { ...row, keteranganActionPlan: manualFreeText } : row
    );
  }
  const notulenRows: TableRow[] = topicRows.map((row) => ({
    cells: [String(row.no), row.topikIssue, row.keteranganActionPlan || '-', row.pic || '-', row.ket || '-'],
  }));
  drawTable({
    headers: ['No', 'Topik/Issue', 'Keterangan/Action Plan', 'PIC', 'Ket'],
    widths: [27, 91, 294, 64, 59].map((w, i, arr) => (w / arr.reduce((s, v) => s + v, 0)) * AVAILABLE),
    rows: notulenRows,
    fontSize: 9.5,
    font: 'times',
    padY: 1.5,
    lineFactor: 1.12,
    boldCols: [1],
    align: ['center', 'left', 'left', 'left', 'left'],
  });
  // Tanda tangan notulen menempel sesudah tabel seperti contoh:
  // hanya pindah halaman bila ruang tersisa benar-benar tidak cukup
  // untuk blok tanda tangan (±70pt).
  ensureSpace(84);
  y += 6;
  {
    // Tanda tangan notulen: 4 penandatangan menyamping horizontal —
    // Pembuat Ceklis (nama diinput saat submit; tanda tangan digital
    // tampil bila sudah ditandatangani, selain itu garis kosong),
    // Unit Head FMS, Unit Head GA, Unit Head HSE.
    const pembuatName = (data.pembuatCeklis || '').trim();
    const signers: Array<{ role: string; name: string; signature?: string }> = [
      { role: 'Pembuat Ceklis', name: pembuatName, signature: data.pembuatCeklisSignature },
      { role: 'Unit Head FMS', name: 'Selamet Efendi' },
      { role: 'Unit Head GA', name: 'Uly Puspita Sari' },
      { role: 'Unit Head HSE', name: 'Dedi Handoko' },
    ];
    const colW = AVAILABLE / signers.length;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...BLACK);
    signers.forEach((s, i) => {
      const cx = MARGIN + colW * i + colW / 2;
      doc.text(s.role, cx, y, { align: 'center' });
      if (s.signature && s.signature.startsWith('data:image')) {
        try {
          const sigW = Math.min(colW - 14, 110);
          const sigH = sigW * 0.34;
          doc.addImage(s.signature, 'PNG', cx - sigW / 2, y + 8, sigW, sigH);
        } catch {
          // Abaikan gambar tanda tangan yang tidak terbaca; slot tetap garis kosong.
        }
      }
      doc.text(s.name ? `( ${pdfText(s.name)} )` : '( ........................ )', cx, y + 56, {
        align: 'center',
      });
    });
    y += 74;
  }

  // ===== 3. Daftar Hadir (FRM/MHG/HCT/021-00) =====
  newPage();
  footerCode = data.daftarHadir?.docCode ?? 'FRM/MHG/HCT/021-00';
  drawFormHeader(['DAFTAR HADIR'], { k3Logo: false });
  colonFields(
    [
      { label: 'Topik', value: data.daftarHadir?.topik || 'Facility Tour', boldLabel: true },
      { label: 'Dept/Unit', value: data.daftarHadir?.deptUnit || 'FMSGA', boldLabel: true },
      { label: 'Pembicara', value: data.daftarHadir?.pembicara || '', boldLabel: true },
      {
        label: 'Tanggal',
        value: formatDateNumeric(data.daftarHadir?.tanggal || data.gambaranUmum.tanggalInspeksi),
        boldLabel: true,
      },
      { label: 'Tempat', value: data.daftarHadir?.tempat || floor, boldLabel: true },
    ],
    90
  );
  y += 8;
  const typedAttendees = (data.daftarHadir?.attendees ?? []).filter((a) => a.namaLengkap.trim());
  const ATTENDANCE_MIN_ROWS = 25;
  const attendanceRowCount = Math.max(ATTENDANCE_MIN_ROWS, typedAttendees.length + 5);
  drawTable({
    headers: ['No.', 'NIK', 'Nama Lengkap', 'Posisi Jabatan', 'Divisi/Departemen', 'Jam Hadir', 'Tanda Tangan'],
    widths: [32, 48, 112, 91, 101, 59, 91].map((w, i, arr) => (w / arr.reduce((s, v) => s + v, 0)) * AVAILABLE),
    rows: Array.from({ length: attendanceRowCount }, (_, i) => {
      const a = typedAttendees[i];
      return {
        cells: [
          String(i + 1),
          a ? a.nik || '' : '',
          a ? a.namaLengkap : '',
          a ? a.posisiJabatan || '' : '',
          a ? a.divisiDepartemen || '' : '',
          a ? a.jamHadir || '' : '',
          '',
        ],
      };
    }),
    fontSize: 8.5,
    rowMinHeight: 24,
    align: ['center', 'left', 'left', 'left', 'left', 'center', 'left'],
  });

  // ===== 4. Dokumentasi Facility Tour =====
  newPage();
  footerCode = '';
  drawFormHeader(['DOKUMENTASI FACILITY TOUR'], { logos: false });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...BLACK);
  doc.text(formatDateNumericShort(data.documentationDate || data.gambaranUmum.tanggalInspeksi), MARGIN, y);
  y += 16;
  const docPhotos = findings
    .map((f, i) => ({ finding: f, index: i, photo: f.photoId ? photoById.get(f.photoId) : undefined }))
    .filter((entry) => entry.photo?.dataUrl);
  const orphanPhotos = (data.documentationPhotos ?? []).filter(
    (p) => p.dataUrl && !docPhotos.some((d) => d.photo?.id === p.id)
  );
  if (docPhotos.length === 0 && orphanPhotos.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...BLACK);
    doc.text('Tidak ada foto dokumentasi pada ronde ini.', MARGIN, y + 4);
    y += 20;
  } else {
    // Kolase seperti contoh: foto 3 per baris tanpa caption; foto
    // dokumentasi umum (tanpa temuan, mis. foto kelompok) lebar penuh
    // di bawahnya.
    const gap = 8;
    const cellW = (AVAILABLE - gap * 2) / 3;
    const maxImgH = 165;
    const drawPhoto = (dataUrl: string, x: number, top: number, w: number, maxH: number): number => {
      let imgH = maxH;
      try {
        const props = doc.getImageProperties(dataUrl);
        if (props.width > 0 && props.height > 0) {
          imgH = Math.min(maxH, (w * props.height) / props.width);
        }
        const format = props.fileType === 'PNG' ? 'PNG' : 'JPEG';
        doc.addImage(dataUrl, format, x, top, w, imgH);
      } catch {
        doc.setDrawColor(...GRID);
        doc.setLineWidth(0.5);
        doc.rect(x, top, w, imgH, 'S');
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.setTextColor(...BLACK);
        doc.text('Foto tidak dapat ditampilkan', x + w / 2, top + imgH / 2, { align: 'center' });
      }
      return imgH;
    };
    const gridPhotos = docPhotos.map(({ photo }) => photo!.dataUrl);
    for (let i = 0; i < gridPhotos.length; i += 3) {
      const rowPhotos = gridPhotos.slice(i, i + 3);
      const heights = rowPhotos.map((dataUrl) => {
        try {
          const props = doc.getImageProperties(dataUrl);
          return props.width > 0 && props.height > 0
            ? Math.min(maxImgH, (cellW * props.height) / props.width)
            : maxImgH;
        } catch {
          return maxImgH;
        }
      });
      const rowH = Math.max(...heights);
      if (y + rowH > BOTTOM) newPage();
      rowPhotos.forEach((dataUrl, colIdx) => {
        drawPhoto(dataUrl, MARGIN + colIdx * (cellW + gap), y, cellW, maxImgH);
      });
      y += rowH + 8;
    }
    for (const photo of orphanPhotos) {
      const wideW = AVAILABLE * 0.92;
      let wideH = 240;
      try {
        const props = doc.getImageProperties(photo.dataUrl);
        if (props.width > 0 && props.height > 0) {
          wideH = Math.min(260, (wideW * props.height) / props.width);
        }
      } catch {
        wideH = 240;
      }
      if (y + wideH > BOTTOM) newPage();
      drawPhoto(photo.dataUrl, MARGIN + (AVAILABLE - wideW) / 2, y, wideW, 260);
      y += wideH + 8;
    }
  }

  // Halaman tanda tangan pengekspor & verifikator (bila ditandatangani)
  const exportSignatureEntries: { role: string; sig: ExportSignature }[] = [];
  if (meta.exporterSignature) {
    exportSignatureEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: meta.exporterSignature });
  }
  if (meta.verifierSignature) {
    exportSignatureEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: meta.verifierSignature });
  }
  if (exportSignatureEntries.length > 0) {
    doc.addPage('a4', 'portrait');
    let y = MARGIN + 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...TEXT);
    doc.text('TANDA TANGAN EXPORT', PAGE_W / 2, y, { align: 'center' });
    y += 16;
    doc.setLineWidth(0.8);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);
    y += 34;
    for (const { role, sig } of exportSignatureEntries) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(pdfText(`${role}:`), MARGIN, y);
      y += 8;
      if (sig.signatureDataUrl) {
        try {
          doc.addImage(sig.signatureDataUrl, 'PNG', MARGIN, y, 150, 48);
        } catch {
          /* gambar tidak valid: garis kosong tetap tampil */
        }
      }
      y += 54;
      doc.setLineWidth(0.6);
      doc.line(MARGIN, y, MARGIN + 200, y);
      y += 15;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(pdfText(sig.name), MARGIN, y);
      y += 13;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      if (sig.title) {
        doc.text(pdfText(sig.title), MARGIN, y);
        y += 12;
      }
      doc.text(pdfText(`Ditandatangani: ${formatSignatureDateTime(sig.signedAt)} WIB`), MARGIN, y);
      y += 36;
    }
  }

  drawFooter();
  return doc.output('blob');
}

export async function downloadFacilityRoundPdf(
  data: FacilityTourFormData,
  meta: FacilityRoundPdfMeta
): Promise<void> {
  if (!meta.skipSignatureStep) {
    const step = await requestExportSignatureStep({
      title: `Dokumen Ronde Fasilitas - ${data.gambaranUmum.namaSatkerRuangan || '-'}`,
      formatLabel: 'PDF',
    });
    if (step.cancelled) return;
    meta = { ...meta, exporterSignature: step.exporterSignature };
    if (step.recipient && step.exporterSignature) {
      enqueueExport({
        title: `Dokumen Ronde Fasilitas - ${data.gambaranUmum.namaSatkerRuangan || '-'}`,
        formatLabel: 'PDF',
        exportedAt: new Date().toISOString(),
        exporter: step.exporterSignature,
        recipientId: step.recipient.id,
        recipientName: step.recipient.name,
        recipientTitle: step.recipient.title,
        recipientEmail: step.recipient.email,
        payload: {
          kind: 'ronde',
          roundCode: meta.code,
          floor: data.gambaranUmum.namaSatkerRuangan,
          dataSnapshot: meta.code ? undefined : data,
          preparedBy: meta.preparedBy,
          status: meta.status,
        },
      });
    }
  }
  const blob = await buildFacilityRoundPdfBlob(data, meta);
  const filename = `ronde-fasilitas-${slugify(data.gambaranUmum.namaSatkerRuangan)}-${data.gambaranUmum.tanggalInspeksi || new Date().toISOString().slice(0, 10)}.pdf`;
  triggerDownload(blob, filename);
}
