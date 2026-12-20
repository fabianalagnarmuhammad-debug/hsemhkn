/**
 * Dokumen gabungan Ronde Fasilitas dalam satu berkas PDF, mengikuti
 * contoh dokumen ronde Agustus 2026 (Ceklist ronde fasilitas bulan
 * Agustus 2026) dan format kop "Pratinjau & Export":
 *   1. Ceklis Inspeksi Keselamatan (MHKN/K3/032/2025-00) — Gambaran
 *      Umum, tabel A–D (NO | KONDISI | JAWABAN Ya/Tidak/NA |
 *      Lokasi/Area /Ruang | KETERANGAN), Hasil Temuan / Kondisi
 *      lainnya, Keterangan Kolom, tanda tangan pelaksana.
 *   2. Notulen (FRM/MHG/QRM/003-00) — tabel kepala formulir, isi
 *      notulen, topik MFK a)–e) bila dipakai, tanda tangan Notulen
 *      dan Mengetahui.
 *   3. Daftar Hadir (FRM/MHG/HCT/021-00) — halaman siap cetak untuk
 *      absensi basah: 25 baris, kolom tanda tangan kosong.
 *   4. Dokumentasi Facility Tour (kolase foto 3 per baris + caption).
 *   5. Pengesahan dokumen (tanda tangan horizontal).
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
  buildAutoNotulenText,
  checklistItemLabel,
  deriveFindingsFromLegacy,
  notulenUsesMfkTopics,
} from '../data/facilityRoundAuto';
import { loadMayapadaLogoPng, triggerDownload } from './exportAllData';
import type { FacilityTourFormData } from '../types/hse';

export interface FacilityRoundPdfMeta {
  code?: string;
  preparedBy: string;
  status?: string;
}

const PAGE_W = 595.28;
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
const AMBER_BG: [number, number, number] = [254, 243, 199];
const SECTION_BG: [number, number, number] = [239, 246, 252];

function pdfText(value: string): string {
  return value
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/•/g, '-')
    .replace(/…/g, '...')
    .replace(/→/g, '>')
    .replace(/✓/g, 'v')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '?');
}

function formatDateId(iso?: string): string {
  if (!iso) return '-';
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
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

  const drawFooter = () => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...SUBTLE);
    doc.text(pdfText(docTitle), MARGIN, PAGE_H - 12, { maxWidth: AVAILABLE - 100 });
    doc.text(`Halaman ${doc.getCurrentPageInfo().pageNumber} dari {total_pages}`, PAGE_W - MARGIN, PAGE_H - 12, {
      align: 'right',
    });
  };

  const newPage = () => {
    drawFooter();
    doc.addPage('a4', 'portrait');
    y = MARGIN;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > BOTTOM) newPage();
  };

  const drawLetterhead = () => {
    let textX = MARGIN;
    const kopH = 40;
    if (logo) {
      const logoW = 118;
      const logoH = (logoW * 191) / 640;
      doc.addImage(logo.bytes, 'PNG', MARGIN, y, logoW, logoH);
      textX = MARGIN + logoW + 14;
      doc.setDrawColor(...GRID);
      doc.setLineWidth(0.6);
      doc.line(textX - 7, y + 2, textX - 7, y + kopH - 2);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...BLUE);
    doc.text('MAYAPADA HOSPITAL KUNINGAN (MHKN)', textX, y + 12, { maxWidth: AVAILABLE });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...TEXT);
    doc.text('Unit Health Safety Environment (HSE)', textX, y + 25);
    doc.setFontSize(7.5);
    doc.setTextColor(...SUBTLE);
    doc.text('Jl. H.R. Rasuna Said Kav. C-17, Karet Kuningan, Jakarta Selatan', textX, y + 36);
    y += kopH + 6;
    doc.setFillColor(...GREEN);
    doc.rect(MARGIN, y, 64, 2.4, 'F');
    doc.setDrawColor(...BLUE);
    doc.setLineWidth(1.1);
    doc.line(MARGIN, y + 5, PAGE_W - MARGIN, y + 5);
    y += 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14.5);
    doc.setTextColor(15, 23, 42);
    const titleLines = doc.splitTextToSize(pdfText(docTitle.toUpperCase()), AVAILABLE) as string[];
    doc.text(titleLines, MARGIN, y);
    y += titleLines.length * 17 + 3;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    const generated = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
    const metaLine = `Tanggal Ronde: ${formatDateId(data.gambaranUmum.tanggalInspeksi)} · Diekspor: ${generated} · Oleh: ${meta.preparedBy}`;
    const metaLines = doc.splitTextToSize(pdfText(metaLine), AVAILABLE) as string[];
    doc.text(metaLines, MARGIN, y);
    y += metaLines.length * 11 + 10;
  };

  const sectionHeading = (text: string) => {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...BLUE_DARK);
    const lines = doc.splitTextToSize(pdfText(text), AVAILABLE) as string[];
    doc.text(lines, MARGIN, y);
    y += lines.length * 14 + 2;
    doc.setDrawColor(...BLUE);
    doc.setLineWidth(1.1);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);
    y += 10;
  };

  interface TableSpec {
    headers: string[];
    widths: number[];
    rows: Array<{ cells: string[]; highlight?: boolean; section?: boolean; group?: boolean }>;
    fontSize?: number;
    /** Tinggi minimum baris (pt), mis. ruang tanda tangan basah. */
    rowMinHeight?: number;
    /** Perataan teks per kolom (bawaan kiri). */
    align?: Array<'left' | 'center'>;
    /** Baris judul grup di atas header, mis. JAWABAN di atas Ya/Tidak/NA. */
    headerGroup?: { label: string; from: number; to: number };
  }

  const drawTable = (spec: TableSpec) => {
    const fontSize = spec.fontSize ?? 8;
    const lineH = fontSize * 1.28;
    const padX = 3;
    const padY = 2.5;
    const widths = spec.widths;
    const wrapCell = (value: string, colIdx: number): string[] =>
      doc.splitTextToSize(pdfText(value), Math.max(widths[colIdx] - padX * 2, 8)) as string[];

    const drawHeader = (top: number): number => {
      const headerLines = spec.headers.map((header, i) => wrapCell(header, i));
      const lines = Math.max(...headerLines.map((l) => l.length), 1);
      const mainHeight = lines * lineH + padY * 2;
      const groupHeight = spec.headerGroup ? lineH + padY * 2 : 0;
      const height = groupHeight + mainHeight;
      doc.setFillColor(...BLUE_LIGHT);
      doc.rect(MARGIN, top, AVAILABLE, height, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fontSize);
      doc.setTextColor(...BLUE_DARK);
      if (spec.headerGroup) {
        const gx = MARGIN + widths.slice(0, spec.headerGroup.from).reduce((s, w) => s + w, 0);
        const gw = widths.slice(spec.headerGroup.from, spec.headerGroup.to + 1).reduce((s, w) => s + w, 0);
        doc.text(pdfText(spec.headerGroup.label), gx + gw / 2, top + padY + fontSize, { align: 'center' });
        doc.setDrawColor(...GRID);
        doc.setLineWidth(0.4);
        doc.line(gx, top + groupHeight, gx + gw, top + groupHeight);
        doc.line(gx, top, gx, top + groupHeight);
        doc.line(gx + gw, top, gx + gw, top + groupHeight);
      }
      let x = MARGIN;
      headerLines.forEach((linesForCol, i) => {
        doc.text(linesForCol, x + widths[i] / 2, top + groupHeight + padY + fontSize, { align: 'center' });
        x += widths[i];
      });
      doc.setDrawColor(...GRID);
      doc.setLineWidth(0.4);
      doc.rect(MARGIN, top, AVAILABLE, height, 'S');
      // Garis vertikal antar kolom pada header.
      let vx = MARGIN;
      for (let i = 0; i < widths.length - 1; i += 1) {
        vx += widths[i];
        doc.line(vx, top + groupHeight, vx, top + height);
      }
      doc.setDrawColor(...BLUE);
      doc.setLineWidth(1.1);
      doc.line(MARGIN, top + height, MARGIN + AVAILABLE, top + height);
      return height;
    };

    ensureSpace(40);
    y += drawHeader(y);

    spec.rows.forEach((row, rowIdx) => {
      if (row.section) {
        const lines = doc.splitTextToSize(pdfText(row.cells[0] ?? ''), AVAILABLE - padX * 2) as string[];
        const height = lines.length * lineH + padY * 2;
        if (y + height > BOTTOM) {
          newPage();
          y += drawHeader(y);
        }
        doc.setFillColor(...SECTION_BG);
        doc.rect(MARGIN, y, AVAILABLE, height, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(fontSize);
        doc.setTextColor(...BLUE_DARK);
        doc.text(lines, MARGIN + padX, y + padY + fontSize);
        doc.setDrawColor(...GRID);
        doc.setLineWidth(0.4);
        doc.line(MARGIN, y + height, PAGE_W - MARGIN, y + height);
        y += height;
        return;
      }
      const cellLines = spec.headers.map((_, i) => wrapCell(row.cells[i] ?? '', i));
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
        if (row.highlight) {
          doc.setFillColor(...AMBER_BG);
          doc.rect(MARGIN, y, AVAILABLE, chunkH, 'F');
        } else if (!row.group && rowIdx % 2 === 1 && firstChunk) {
          doc.setFillColor(...ZEBRA);
          doc.rect(MARGIN, y, AVAILABLE, chunkH, 'F');
        }
        doc.setFont('helvetica', row.group ? 'bold' : 'normal');
        doc.setFontSize(fontSize);
        doc.setTextColor(...TEXT);
        let x = MARGIN;
        cellLines.forEach((linesForCol, i) => {
          const slice = linesForCol.slice(drawn, drawn + take);
          if (slice.length > 0) {
            if (spec.align?.[i] === 'center') {
              doc.text(slice, x + widths[i] / 2, y + padY + fontSize, { align: 'center' });
            } else {
              doc.text(slice, x + padX, y + padY + fontSize);
            }
          }
          x += widths[i];
        });
        doc.setDrawColor(...GRID);
        doc.setLineWidth(0.4);
        doc.line(MARGIN, y + chunkH, PAGE_W - MARGIN, y + chunkH);
        let vx = MARGIN;
        for (let i = 0; i < widths.length - 1; i += 1) {
          vx += widths[i];
          doc.line(vx, y, vx, y + chunkH);
        }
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

  const infoLines = (lines: string[]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...TEXT);
    for (const line of lines) {
      const wrapped = doc.splitTextToSize(pdfText(line), AVAILABLE) as string[];
      ensureSpace(wrapped.length * 11 + 2);
      doc.text(wrapped, MARGIN, y);
      y += wrapped.length * 11 + 2;
    }
    y += 4;
  };

  // ===== Halaman 1: kop + ringkasan ronde =====
  drawLetterhead();
  infoLines([
    `Lantai / Area Ronde: ${floor}${meta.code ? ` · Kode: ${meta.code}` : ''}${meta.status ? ` · Status: ${meta.status}` : ''}`,
    `Pelaksana Inspeksi: ${data.gambaranUmum.pelaksanaInspeksi || '-'} · Perwakilan Unit: ${data.gambaranUmum.perwakilanUnit || '-'}`,
    `Peserta Ronde: ${(() => {
      const count = data.daftarHadir?.attendees.filter((a) => a.namaLengkap.trim()).length ?? 0;
      return count > 0 ? `${count} orang` : 'absensi basah (hard copy)';
    })()} · Temuan: ${findings.length} · Kepatuhan Ceklis: ${comp.compliant}/${comp.applicable} (${comp.pct}%) · Perlu Tindak Lanjut: ${comp.nonCompliant} butir`,
    `Dokumen ini berisi: (1) Ceklis Inspeksi ${data.docCode}, (2) Notulen ${data.notulen?.docCode ?? 'FRM/MHG/QRM/003-00'}, (3) Daftar Hadir ${data.daftarHadir?.docCode ?? 'FRM/MHG/HCT/021-00'}, (4) Dokumentasi temuan. Ceklis dan notulen disusun otomatis dari dokumentasi temuan staf.`,
  ]);

  // ===== 1. Ceklis Inspeksi (mengikuti formulir MHKN/K3/032/2025-00) =====
  sectionHeading(`1. Ceklis Inspeksi Keselamatan di Ruangan/Instalasi (${data.docCode})`);
  // A. Gambaran Umum sesuai formulir contoh Agustus 2026.
  ensureSpace(90);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BLUE_DARK);
  doc.text('A. GAMBARAN UMUM', MARGIN, y);
  y += 14;
  infoLines([
    `1. Nama Satker / Ruangan: ${floor}`,
    `2. Jenis Pelayanan: ${data.gambaranUmum.jenisPelayanan || '-'}`,
    `3. Jumlah Petugas: a. Medis: ${data.gambaranUmum.jumlahPetugasMedis || '-'} orang · b. Non Medis: ${data.gambaranUmum.jumlahPetugasNonMedis || '-'} orang`,
    `4. Kapasitas Jumlah Pasien (Khusus R. Perawatan): ${data.gambaranUmum.kapasitasPasien || '-'} orang`,
    `5. Tanggal Inspeksi: ${formatDateId(data.gambaranUmum.tanggalInspeksi)} · Baris berwarna kuning adalah butir dengan temuan (perlu tindak lanjut).`,
  ]);
  const checklistRows: TableSpec['rows'] = [];
  for (const sec of FACILITY_TOUR_SECTIONS) {
    checklistRows.push({ cells: [sec.title], section: true });
    let lastGroupKey = '';
    for (const tpl of FACILITY_TOUR_TEMPLATE_ITEMS.filter((t) => t.section === sec.id)) {
      const entry = entryMap.get(tpl.id);
      const ans = entry?.answer ?? tpl.safeAnswer;
      const compliant = isFacilityTourAnswerCompliant(tpl, ans);
      if (tpl.subCode) {
        // Baris grup (mis. "1 Lantai", "b. Kondisi Fisik Tabung :").
        const groupKey = `${tpl.groupNo}|${tpl.groupTitle}`;
        if (groupKey !== lastGroupKey) {
          lastGroupKey = groupKey;
          const isSubGroup = tpl.groupTitle.includes(' — ');
          const groupLabel = isSubGroup
            ? `${tpl.groupTitle.split(' — ').slice(1).join(' — ')} :`
            : tpl.groupTitle;
          checklistRows.push({
            cells: [isSubGroup ? '' : tpl.groupNo, groupLabel, '', '', '', '', ''],
            group: true,
          });
        }
      } else {
        lastGroupKey = '';
      }
      checklistRows.push({
        cells: [
          tpl.subCode ?? tpl.groupNo,
          tpl.conditionLabel,
          ans === 'Ya' ? 'v' : '',
          ans === 'Tidak' ? 'v' : '',
          ans === 'NA' ? 'v' : '',
          entry?.lokasiArea || floor,
          entry?.keterangan || (ans === 'NA' ? 'Tidak diterapkan' : compliant ? 'Sesuai' : 'Temuan ketidaksesuaian'),
        ],
        highlight: !compliant,
      });
    }
  }
  drawTable({
    headers: ['NO', 'KONDISI', 'Ya', 'Tidak', 'NA', 'LOKASI/AREA /RUANG', 'KETERANGAN'],
    widths: [30, 182, 28, 36, 28, 95, 124].map((w, i, arr) => (w / arr.reduce((s, v) => s + v, 0)) * AVAILABLE),
    rows: checklistRows,
    fontSize: 7.5,
    align: ['center', 'left', 'center', 'center', 'center', 'left', 'left'],
    headerGroup: { label: 'JAWABAN', from: 2, to: 4 },
  });

  // Hasil Temuan / Kondisi lainnya (daftar bernomor seperti contoh).
  ensureSpace(40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BLUE_DARK);
  doc.text('Hasil Temuan / Kondisi lainnya:', MARGIN, y);
  y += 14;
  if (findings.length === 0) {
    infoLines(['Tidak ada temuan pada ronde ini — seluruh butir ceklis yang berlaku dalam kondisi sesuai.']);
  } else {
    for (const [i, f] of findings.entries()) {
      const loc = f.location.trim();
      const main = `${i + 1}. ${f.caption}${loc ? ` (${loc})` : ''}`;
      const detail = [
        `Butir ceklis: ${checklistItemLabel(f.checklistItemId)}`,
        f.tindakLanjut ? `Tindak lanjut: ${f.tindakLanjut}` : null,
        f.pic ? `PIC: ${f.pic}` : null,
        `Status: ${f.status || 'On Progress Perbaikan'}`,
      ]
        .filter(Boolean)
        .join(' · ');
      ensureSpace(26);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...TEXT);
      const mainLines = doc.splitTextToSize(pdfText(main), AVAILABLE) as string[];
      doc.text(mainLines, MARGIN, y);
      y += mainLines.length * 11;
      doc.setFontSize(7.5);
      doc.setTextColor(...MUTED);
      const detailLines = doc.splitTextToSize(pdfText(detail), AVAILABLE - 14) as string[];
      doc.text(detailLines, MARGIN + 14, y);
      y += detailLines.length * 10 + 4;
    }
    y += 4;
  }

  // Keterangan Kolom sesuai formulir contoh.
  ensureSpace(80);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BLUE_DARK);
  doc.text('Keterangan Kolom:', MARGIN, y);
  y += 14;
  const columnNotes: Array<[string, string]> = [
    ['Kondisi', 'Adalah keadaan yang ada di lapangan baik itu di area kerja maupun ruangan.'],
    [
      'Jawaban',
      'Adalah hasil observasi yang dilakukan pada area tersebut baik itu ya atau tidak atau NA (Not Acceptable) tidak dapat diterapkan.',
    ],
    ['Lokasi/Area/Ruang', 'Adalah tempat yang dilakukan observasi dan didapati temuan ketidaksesuaian.'],
    ['Keterangan', 'Adalah hal-hal yang perlu dijelaskan lebih lanjut terhadap kondisi temuan ketidaksesuaian.'],
  ];
  for (const [label, text] of columnNotes) {
    const wrapped = doc.splitTextToSize(pdfText(`${label}: ${text}`), AVAILABLE) as string[];
    ensureSpace(wrapped.length * 11 + 2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...TEXT);
    doc.text(wrapped, MARGIN, y);
    y += wrapped.length * 11 + 2;
  }
  y += 6;

  // Tanda tangan ceklis (2 penandatangan berjajar, seperti contoh:
  // perwakilan unit di kiri, Pelaksana Inspeksi K3 di kanan + tanggal).
  ensureSpace(110);
  const drawTwoSigners = (
    left: { heading: string; name: string; role: string; dateText?: string },
    right: { heading: string; name: string; role: string; dateText?: string }
  ) => {
    const colW = AVAILABLE / 2;
    const draw = (sig: typeof left, x: number) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      doc.text(pdfText(sig.heading), x + colW / 2, y, { align: 'center' });
      const lineY = y + 52;
      if (sig.dateText) {
        doc.setFontSize(8);
        doc.text(pdfText(sig.dateText), x + colW / 2, lineY - 8, { align: 'center' });
      }
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.7);
      doc.line(x + 24, lineY, x + colW - 24, lineY);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(pdfText(sig.name), x + colW / 2, lineY + 13, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...SUBTLE);
      doc.text(pdfText(sig.role), x + colW / 2, lineY + 25, { align: 'center' });
    };
    draw(left, MARGIN);
    draw(right, MARGIN + colW);
    y += 92;
  };
  drawTwoSigners(
    { heading: 'Mengetahui / Perwakilan Unit,', name: data.gambaranUmum.perwakilanUnit || '-', role: 'Unit / GA / FMSGA' },
    {
      heading: 'Pelaksana Inspeksi K3,',
      name: data.gambaranUmum.pelaksanaInspeksi || meta.preparedBy,
      role: 'Tim HSE / K3 MHKN',
      dateText: formatDateId(data.gambaranUmum.tanggalInspeksi),
    }
  );

  // ===== 2. Notulen (mengikuti formulir FRM/MHG/QRM/003-00) =====
  newPage();
  sectionHeading(`2. Notulen Ronde Fasilitas (${data.notulen?.docCode ?? 'FRM/MHG/QRM/003-00'})`);
  // Tabel kepala formulir notulen seperti contoh.
  const notulenHeadRows: Array<[string, string]> = [
    ['Hari/Tanggal', formatDateId(data.notulen?.hariTanggal || data.gambaranUmum.tanggalInspeksi)],
    ['Jam', data.notulen?.jam || '-'],
    ['Tempat', data.notulen?.tempat || floor],
    ['Agenda', data.notulen?.agenda || `Inspeksi Keselamatan di Ruangan/Instalasi ${floor} (Pengawasan Program MFK)`],
    ['Pimpinan', data.notulen?.pimpinan || '-'],
    ['Notulen', data.notulen?.notulen || '-'],
    ['Peserta/Hadir', '(Absen Terlampir)'],
  ];
  {
    const labelW = 130;
    const valueW = AVAILABLE - labelW;
    for (const [label, value] of notulenHeadRows) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const valueLines = doc.splitTextToSize(pdfText(value), valueW - 8) as string[];
      const rowH = Math.max(valueLines.length * 11 + 6, 17);
      ensureSpace(rowH + 2);
      doc.setFillColor(...SECTION_BG);
      doc.rect(MARGIN, y, labelW, rowH, 'F');
      doc.setDrawColor(...GRID);
      doc.setLineWidth(0.4);
      doc.rect(MARGIN, y, AVAILABLE, rowH, 'S');
      doc.line(MARGIN + labelW, y, MARGIN + labelW, y + rowH);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...BLUE_DARK);
      doc.text(pdfText(label), MARGIN + 4, y + 12);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...TEXT);
      doc.text(valueLines, MARGIN + labelW + 4, y + 12);
      y += rowH;
    }
    y += 10;
  }
  // Isi notulen bebas (ringkasan ronde + temuan + tindak lanjut).
  // Data lama tanpa isiNotulen diturunkan dari temuannya.
  const isiNotulen =
    data.notulen?.isiNotulen?.trim() || buildAutoNotulenText(findings, data);
  infoLines(isiNotulen.split('\n'));
  // Topik MFK 1-5 (a-e) hanya tampil bila opsi topik dipakai HSE.
  if (notulenUsesMfkTopics(data.notulen) && (data.notulen?.rows.length ?? 0) > 0) {
    drawTable({
      headers: ['No', 'Topik/Issue', 'Keterangan/Action Plan', 'PIC', 'Ket'],
      widths: [26, 132, 222, 72, 71].map((w, i, arr) => (w / arr.reduce((s, v) => s + v, 0)) * AVAILABLE),
      rows: (data.notulen?.rows ?? []).map((row) => ({
        cells: [String(row.no), row.topikIssue, row.keteranganActionPlan || '-', row.pic || '-', row.ket || '-'],
      })),
      fontSize: 8,
      align: ['center', 'left', 'left', 'left', 'left'],
    });
  }
  // Tanda tangan notulen seperti contoh: Notulen (kiri), Mengetahui (kanan).
  ensureSpace(110);
  drawTwoSigners(
    { heading: 'Notulen,', name: `( ${data.notulen?.notulen || meta.preparedBy} )`, role: '' },
    { heading: 'Mengetahui,', name: `( ${data.notulen?.pimpinan || 'Dedi Handoko'} )`, role: '' }
  );

  // ===== 3. Daftar Hadir (halaman siap cetak untuk absensi basah) =====
  // Mengikuti formulir contoh FRM/MHG/HCT/021-00: kolom No | NIK |
  // Nama Lengkap | Posisi Jabatan | Divisi/Departemen | Jam Hadir |
  // Tanda Tangan, 25 baris. Daftar hadir dilakukan di akhir ronde
  // secara hard copy; nama yang sudah diketik HSE ikut tercetak dan
  // kolom tanda tangan tetap kosong untuk tanda tangan basah.
  newPage();
  sectionHeading(`3. Daftar Hadir Facility Tour (${data.daftarHadir?.docCode ?? 'FRM/MHG/HCT/021-00'})`);
  infoLines([
    `Topik: ${data.daftarHadir?.topik || 'Facility Tour'}`,
    `Dept/Unit: ${data.daftarHadir?.deptUnit || 'FMSGA'}`,
    `Pembicara: ${data.daftarHadir?.pembicara || data.notulen?.pimpinan || '-'}`,
    `Tanggal: ${formatDateId(data.daftarHadir?.tanggal || data.gambaranUmum.tanggalInspeksi)}`,
    `Tempat: ${data.daftarHadir?.tempat || floor}`,
    'Daftar hadir diisi dan ditandatangani secara basah (hard copy) pada akhir ronde. Nama yang sudah diketahui tercetak; kolom tanda tangan dikosongkan untuk tanda tangan basah.',
  ]);
  const typedAttendees = (data.daftarHadir?.attendees ?? []).filter((a) => a.namaLengkap.trim());
  const ATTENDANCE_MIN_ROWS = 25;
  const attendanceRowCount = Math.max(ATTENDANCE_MIN_ROWS, typedAttendees.length + 5);
  drawTable({
    headers: ['No.', 'NIK', 'Nama Lengkap', 'Posisi Jabatan', 'Divisi/Departemen', 'Jam Hadir', 'Tanda Tangan'],
    widths: [26, 54, 120, 88, 88, 48, 99].map((w, i, arr) => (w / arr.reduce((s, v) => s + v, 0)) * AVAILABLE),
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
    fontSize: 8,
    rowMinHeight: 24,
    align: ['center', 'left', 'left', 'left', 'left', 'center', 'left'],
  });

  // ===== 4. Dokumentasi Facility Tour (kolase 3 per baris) =====
  newPage();
  sectionHeading('4. Dokumentasi Facility Tour');
  infoLines([
    `Tanggal Dokumentasi: ${formatDateId(data.documentationDate || data.gambaranUmum.tanggalInspeksi)} · ${floor}`,
  ]);
  const docPhotos = findings
    .map((f, i) => ({ finding: f, index: i, photo: f.photoId ? photoById.get(f.photoId) : undefined }))
    .filter((entry) => entry.photo?.dataUrl);
  const orphanPhotos = (data.documentationPhotos ?? []).filter(
    (p) => p.dataUrl && !docPhotos.some((d) => d.photo?.id === p.id)
  );
  if (docPhotos.length === 0 && orphanPhotos.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...SUBTLE);
    doc.text('Tidak ada foto dokumentasi pada ronde ini.', MARGIN, y + 4);
    y += 20;
  } else {
    const gap = 12;
    const cellW = (AVAILABLE - gap * 2) / 3;
    const maxImgH = 150;
    interface CollageCell {
      title: string;
      caption: string;
      dataUrl: string;
    }
    const cells: CollageCell[] = [
      ...docPhotos.map(({ finding, index, photo }) => ({
        title: `Temuan ${index + 1}`,
        caption: `${finding.caption}${finding.location ? ` - ${finding.location}` : ''} (${checklistItemLabel(finding.checklistItemId)})`,
        dataUrl: photo!.dataUrl,
      })),
      ...orphanPhotos.map((photo, i) => ({
        title: `Dokumentasi ${docPhotos.length + i + 1}`,
        caption: photo.caption || 'Dokumentasi ronde fasilitas',
        dataUrl: photo.dataUrl,
      })),
    ];

    const measureCell = (cell: CollageCell): { imgH: number; captionLines: string[]; totalH: number } => {
      let imgH = maxImgH;
      try {
        const props = doc.getImageProperties(cell.dataUrl);
        if (props.width > 0 && props.height > 0) {
          imgH = Math.min(maxImgH, (cellW * props.height) / props.width);
        }
      } catch {
        imgH = maxImgH;
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      const captionLines = doc.splitTextToSize(pdfText(cell.caption), cellW) as string[];
      return { imgH, captionLines, totalH: 12 + imgH + 4 + captionLines.length * 9.5 + 6 };
    };

    for (let i = 0; i < cells.length; i += 3) {
      const rowCells = cells.slice(i, i + 3);
      const measures = rowCells.map(measureCell);
      const rowH = Math.max(...measures.map((m) => m.totalH));
      if (y + rowH > BOTTOM) newPage();
      rowCells.forEach((cell, colIdx) => {
        const x = MARGIN + colIdx * (cellW + gap);
        const m = measures[colIdx];
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...BLUE_DARK);
        doc.text(pdfText(cell.title), x, y + 9);
        try {
          const props = doc.getImageProperties(cell.dataUrl);
          const format = props.fileType === 'PNG' ? 'PNG' : 'JPEG';
          doc.addImage(cell.dataUrl, format, x, y + 12, cellW, m.imgH);
        } catch {
          doc.setDrawColor(...GRID);
          doc.rect(x, y + 12, cellW, m.imgH, 'S');
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(7.5);
          doc.setTextColor(...SUBTLE);
          doc.text('Foto tidak dapat ditampilkan', x + cellW / 2, y + 12 + m.imgH / 2, { align: 'center' });
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(...TEXT);
        doc.text(m.captionLines, x, y + 12 + m.imgH + 11);
      });
      y += rowH + 8;
    }
  }

  // ===== 5. Pengesahan =====
  newPage();
  sectionHeading('5. Pengesahan Dokumen');
  const signatories = [
    { role: 'Dibuat Oleh', name: 'Dedi Handoko', title: 'Unit Head HSE' },
    { role: 'Diketahui Oleh', name: 'Suwari', title: 'Kadept FMSGA' },
    { role: 'DiReview Oleh', name: 'Dwi Novrita Maulidia', title: 'Kadept PSQRM' },
    { role: 'Disetujui Oleh', name: 'dr. Daesy Sugesty Muktiyani, MARS', title: 'Hospital Director' },
  ];
  y += 16;
  const colGap = 26;
  const colW = (AVAILABLE - colGap * 3) / 4;
  const lineInset = 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  const nameLinesAll = signatories.map(
    (sig) => doc.splitTextToSize(pdfText(sig.name), colW - lineInset * 2) as string[]
  );
  const maxNameLines = Math.max(...nameLinesAll.map((l) => l.length), 1);
  signatories.forEach((sig, i) => {
    const x = MARGIN + (colW + colGap) * i;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    const roleLines = doc.splitTextToSize(pdfText(`${sig.role}:`), colW - lineInset * 2) as string[];
    doc.text(roleLines, x + colW / 2, y, { align: 'center' });
    const lineY = y + 58;
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.7);
    doc.line(x + lineInset, lineY, x + colW - lineInset, lineY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(nameLinesAll[i], x + colW / 2, lineY + 13, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...SUBTLE);
    const titleLines = doc.splitTextToSize(pdfText(sig.title), colW - lineInset * 2) as string[];
    doc.text(titleLines, x + colW / 2, lineY + 13 + maxNameLines * 10 + 3, { align: 'center' });
  });

  drawFooter();
  doc.putTotalPages('{total_pages}');
  return doc.output('blob');
}

export async function downloadFacilityRoundPdf(
  data: FacilityTourFormData,
  meta: FacilityRoundPdfMeta
): Promise<void> {
  const blob = await buildFacilityRoundPdfBlob(data, meta);
  const filename = `ronde-fasilitas-${slugify(data.gambaranUmum.namaSatkerRuangan)}-${data.gambaranUmum.tanggalInspeksi || new Date().toISOString().slice(0, 10)}.pdf`;
  triggerDownload(blob, filename);
}
