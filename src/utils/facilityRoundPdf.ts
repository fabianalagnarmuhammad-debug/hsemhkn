/**
 * Dokumen gabungan Ronde Fasilitas dalam satu berkas PDF:
 *   1. Ceklis Inspeksi Keselamatan (MHKN/K3/032/2025-00)
 *   2. Notulen Pengawasan MFK (FRM/MHG/QRM/003-00)
 *   3. Daftar Hadir Facility Tour (FRM/MHG/HCT/021-00)
 *   4. Dokumentasi temuan (kolase foto + caption)
 *   5. Pengesahan dokumen (tanda tangan horizontal)
 *
 * Format mengikuti dokumen resmi aplikasi (kop Mayapada format
 * "Pratinjau & Export", tabel biru muda, garis aksen hijau-biru),
 * sama seperti Export Semua Data. Modul dimuat dinamis dari komponen
 * ronde agar jspdf tetap di chunk terpisah.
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
    const metaLine = `Tanggal Ronde: ${formatDateId(data.gambaranUmum.tanggalInspeksi)} - Diekspor: ${generated} - Oleh: ${meta.preparedBy}`;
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
    rows: Array<{ cells: string[]; highlight?: boolean; section?: boolean }>;
    fontSize?: number;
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
      const height = lines * lineH + padY * 2;
      doc.setFillColor(...BLUE_LIGHT);
      doc.rect(MARGIN, top, AVAILABLE, height, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fontSize);
      doc.setTextColor(...BLUE_DARK);
      let x = MARGIN;
      headerLines.forEach((linesForCol, i) => {
        doc.text(linesForCol, x + widths[i] / 2, top + padY + fontSize, { align: 'center' });
        x += widths[i];
      });
      doc.setDrawColor(...GRID);
      doc.setLineWidth(0.4);
      doc.rect(MARGIN, top, AVAILABLE, height, 'S');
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
        if (fitLines < 1) {
          newPage();
          y += drawHeader(y);
          continue;
        }
        const take = Math.min(remaining, fitLines);
        const chunkH = take * lineH + padY * 2;
        if (row.highlight) {
          doc.setFillColor(...AMBER_BG);
          doc.rect(MARGIN, y, AVAILABLE, chunkH, 'F');
        } else if (rowIdx % 2 === 1 && firstChunk) {
          doc.setFillColor(...ZEBRA);
          doc.rect(MARGIN, y, AVAILABLE, chunkH, 'F');
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(fontSize);
        doc.setTextColor(...TEXT);
        let x = MARGIN;
        cellLines.forEach((linesForCol, i) => {
          const slice = linesForCol.slice(drawn, drawn + take);
          if (slice.length > 0) doc.text(slice, x + padX, y + padY + fontSize);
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
    `Lantai / Area Ronde : ${floor}${meta.code ? `  -  Kode : ${meta.code}` : ''}${meta.status ? `  -  Status : ${meta.status}` : ''}`,
    `Pelaksana Inspeksi : ${data.gambaranUmum.pelaksanaInspeksi || '-'}  -  Perwakilan Unit : ${data.gambaranUmum.perwakilanUnit || '-'}`,
    `Peserta Ronde : ${data.daftarHadir?.attendees.filter((a) => a.namaLengkap.trim()).length ?? 0} orang  -  Temuan : ${findings.length}  -  Kepatuhan Ceklis : ${comp.compliant}/${comp.applicable} (${comp.pct}%)  -  Perlu Tindak Lanjut : ${comp.nonCompliant} butir`,
    `Dokumen ini berisi: (1) Ceklis Inspeksi ${data.docCode}, (2) Notulen ${data.notulen?.docCode ?? 'FRM/MHG/QRM/003-00'}, (3) Daftar Hadir ${data.daftarHadir?.docCode ?? 'FRM/MHG/HCT/021-00'}, (4) Dokumentasi temuan. Ceklis dan notulen disusun otomatis dari dokumentasi temuan staf.`,
  ]);

  // ===== 1. Ceklis Inspeksi =====
  sectionHeading(`1. Ceklis Inspeksi Keselamatan di Ruangan/Instalasi (${data.docCode})`);
  infoLines([
    `Nama Satker / Ruangan : ${floor}`,
    `Jenis Pelayanan : ${data.gambaranUmum.jenisPelayanan || '-'}  -  Petugas Medis : ${data.gambaranUmum.jumlahPetugasMedis || '-'} org  -  Non Medis : ${data.gambaranUmum.jumlahPetugasNonMedis || '-'} org  -  Kapasitas Pasien : ${data.gambaranUmum.kapasitasPasien || '-'} org`,
    `Tanggal Inspeksi : ${formatDateId(data.gambaranUmum.tanggalInspeksi)}  -  Baris berwarna kuning adalah butir dengan temuan (perlu tindak lanjut).`,
  ]);
  const checklistRows: TableSpec['rows'] = [];
  for (const sec of FACILITY_TOUR_SECTIONS) {
    checklistRows.push({ cells: [sec.title], section: true });
    for (const tpl of FACILITY_TOUR_TEMPLATE_ITEMS.filter((t) => t.section === sec.id)) {
      const entry = entryMap.get(tpl.id);
      const ans = entry?.answer ?? tpl.safeAnswer;
      const compliant = isFacilityTourAnswerCompliant(tpl, ans);
      checklistRows.push({
        cells: [
          `${tpl.groupNo}${tpl.subCode ? ` ${tpl.subCode}` : ''}`,
          tpl.subCode ? `${tpl.groupTitle} - ${tpl.conditionLabel}` : tpl.conditionLabel,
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
    headers: ['NO', 'KONDISI / URAIAN', 'YA', 'TIDAK', 'NA', 'LOKASI / AREA', 'KETERANGAN'],
    widths: [34, 168, 26, 34, 26, 92, 143],
    rows: checklistRows,
    fontSize: 7.5,
  });

  if (findings.length > 0) {
    sectionHeading('Hasil Temuan Ronde Fasilitas');
    drawTable({
      headers: ['NO', 'TEMUAN (CAPTION)', 'LOKASI', 'BUTIR CEKLIS TERKAIT', 'TINDAK LANJUT', 'PIC', 'STATUS'],
      widths: [24, 132, 76, 96, 88, 52, 55].map((w, i, arr) => {
        const total = arr.reduce((s, v) => s + v, 0);
        return (w / total) * AVAILABLE;
      }),
      rows: findings.map((f, i) => ({
        cells: [
          String(i + 1),
          f.caption,
          f.location || floor,
          checklistItemLabel(f.checklistItemId),
          f.tindakLanjut || '-',
          f.pic || '-',
          f.status || 'On Progress Perbaikan',
        ],
      })),
      fontSize: 7.5,
    });
  }

  // Tanda tangan ceklis (2 penandatangan berjajar)
  ensureSpace(96);
  const drawTwoSigners = (
    left: { heading: string; name: string; role: string },
    right: { heading: string; name: string; role: string }
  ) => {
    const colW = AVAILABLE / 2;
    const draw = (sig: typeof left, x: number) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      doc.text(pdfText(sig.heading), x + colW / 2, y, { align: 'center' });
      const lineY = y + 52;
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
    { heading: 'Pelaksana Inspeksi K3,', name: data.gambaranUmum.pelaksanaInspeksi || meta.preparedBy, role: 'Tim HSE / K3 MHKN' },
    { heading: 'Mengetahui / Perwakilan Unit,', name: data.gambaranUmum.perwakilanUnit || '-', role: 'Unit / GA / FMSGA' }
  );

  // ===== 2. Notulen =====
  newPage();
  sectionHeading(`2. Notulen Ronde Fasilitas (${data.notulen?.docCode ?? 'FRM/MHG/QRM/003-00'})`);
  infoLines([
    `Hari / Tanggal : ${formatDateId(data.notulen?.hariTanggal || data.gambaranUmum.tanggalInspeksi)}  -  Jam : ${data.notulen?.jam || '-'}  -  Tempat : ${data.notulen?.tempat || floor}`,
    `Agenda : ${data.notulen?.agenda || `Inspeksi Keselamatan di Ruangan/Instalasi ${floor} (Pengawasan Program MFK)`}`,
    `Pimpinan : ${data.notulen?.pimpinan || '-'}  -  Notulen : ${data.notulen?.notulen || '-'}`,
  ]);
  // Isi notulen bebas (ringkasan ronde + temuan + tindak lanjut).
  // Data lama tanpa isiNotulen diturunkan dari temuannya.
  const isiNotulen =
    data.notulen?.isiNotulen?.trim() || buildAutoNotulenText(findings, data);
  infoLines(isiNotulen.split('\n'));
  // Topik MFK 1–5 hanya tampil bila opsi topik dipakai HSE.
  if (notulenUsesMfkTopics(data.notulen) && (data.notulen?.rows.length ?? 0) > 0) {
    sectionHeading('Topik Pengawasan Program MFK');
    drawTable({
      headers: ['NO', 'TOPIK / ISSUE', 'KETERANGAN / ACTION PLAN', 'PIC', 'KET'],
      widths: [26, 132, 222, 72, 71].map((w, i, arr) => (w / arr.reduce((s, v) => s + v, 0)) * AVAILABLE),
      rows: (data.notulen?.rows ?? []).map((row) => ({
        cells: [String(row.no), row.topikIssue, row.keteranganActionPlan || '-', row.pic || '-', row.ket || '-'],
      })),
      fontSize: 8,
    });
  }

  // ===== 3. Daftar Hadir =====
  sectionHeading(`3. Daftar Hadir Facility Tour (${data.daftarHadir?.docCode ?? 'FRM/MHG/HCT/021-00'})`);
  infoLines([
    `Topik : ${data.daftarHadir?.topik || 'Facility Tour'}  -  Dept / Unit : ${data.daftarHadir?.deptUnit || 'FMSGA'}  -  Pembicara : ${data.daftarHadir?.pembicara || data.notulen?.pimpinan || '-'}`,
    `Tanggal : ${formatDateId(data.daftarHadir?.tanggal || data.gambaranUmum.tanggalInspeksi)}  -  Tempat : ${data.daftarHadir?.tempat || floor}`,
  ]);
  drawTable({
    headers: ['NO', 'NIK', 'NAMA LENGKAP', 'POSISI / JABATAN', 'DIVISI / DEPARTEMEN', 'JAM HADIR', 'TANDA TANGAN'],
    widths: [28, 62, 140, 92, 92, 52, 57].map((w, i, arr) => (w / arr.reduce((s, v) => s + v, 0)) * AVAILABLE),
    rows: (data.daftarHadir?.attendees ?? [])
      .filter((a) => a.namaLengkap.trim())
      .map((a, i) => ({
        cells: [String(i + 1), a.nik || '-', a.namaLengkap, a.posisiJabatan || '-', a.divisiDepartemen || '-', a.jamHadir || '-', ''],
      })),
    fontSize: 8,
  });

  // ===== 4. Dokumentasi (kolase) =====
  sectionHeading(`4. Dokumentasi Ronde Fasilitas - ${formatDateId(data.documentationDate || data.gambaranUmum.tanggalInspeksi)}`);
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
    const gap = 14;
    const cellW = (AVAILABLE - gap) / 2;
    const maxImgH = 200;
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
      doc.setFontSize(8);
      const captionLines = doc.splitTextToSize(pdfText(cell.caption), cellW) as string[];
      return { imgH, captionLines, totalH: 12 + imgH + 4 + captionLines.length * 10 + 6 };
    };

    for (let i = 0; i < cells.length; i += 2) {
      const pair = cells.slice(i, i + 2);
      const measures = pair.map(measureCell);
      const rowH = Math.max(...measures.map((m) => m.totalH));
      if (y + rowH > BOTTOM) newPage();
      pair.forEach((cell, colIdx) => {
        const x = MARGIN + colIdx * (cellW + gap);
        const m = measures[colIdx];
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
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
          doc.setFontSize(8);
          doc.setTextColor(...SUBTLE);
          doc.text('Foto tidak dapat ditampilkan', x + cellW / 2, y + 12 + m.imgH / 2, { align: 'center' });
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...TEXT);
        doc.text(m.captionLines, x, y + 12 + m.imgH + 12);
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
