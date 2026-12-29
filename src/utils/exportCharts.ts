/**
 * Grafik & diagram alur untuk "Export Semua Data".
 *
 * Grafik dibangun dari dataset ekspor yang sama (sheet Rekapitulasi dan
 * sheet statistik bulanan), dirender menjadi gambar PNG 1200px memakai
 * canvas 2D, lalu gambar yang sama disematkan ke Excel, PDF, dan Word.
 * Diagram alur digambar dari data alur bagian (ExportFlowData).
 *
 * Rendering hanya berjalan saat ekspor diklik (modul ini dimuat dinamis
 * dari penulis format), sehingga muat awal aplikasi tidak terpengaruh.
 */
import {
  cellToText,
  MONTH_NAMES_ID,
  type ExportFlowData,
  type ExportSheetData,
  type ExportWorkbookOptions,
} from './exportAllData';

/* ------------------------------------------------------------------ */
/* Spesifikasi grafik                                                  */
/* ------------------------------------------------------------------ */

export interface ChartSeries {
  label: string;
  values: number[];
  color: string;
}

export interface ChartSpec {
  title: string;
  kind: 'bar' | 'hbar' | 'donut' | 'line';
  labels: string[];
  series: ChartSeries[];
  /** Catatan di bawah judul grafik (opsional). */
  note?: string;
  /**
   * Label nilai eksplisit per batang/titik (opsional), mis. "9 (1,79%)" pada
   * statistik kecelakaan kerja agar nilai persen tetap tampil di diagram.
   * Bila kosong, renderer memakai total nilai batang.
   */
  valueLabels?: string[];
  /** Satuan sumbu nilai, mis. "%" pada grafik persentase. */
  yUnit?: string;
  /** Teks penutup di bawah area grafik pada gambar, mis. total persentase. */
  footer?: string;
  /**
   * Keterangan tertulis di bawah gambar pada dokumen ekspor (Excel/PDF/Word),
   * mis. total persentase beserta basis perhitungannya.
   */
  caption?: string;
}

export interface ExportImage {
  title: string;
  pngBytes: Uint8Array;
  pngBase64: string;
  width: number;
  height: number;
  /** Keterangan di bawah gambar pada dokumen (opsional). */
  caption?: string;
}

export interface PreparedExportImages {
  charts: ExportImage[];
  flowImages: ExportImage[];
  /** true bila tidak ada grafik yang dapat digambar (data kosong). */
  chartsEmpty: boolean;
}

const PALETTE = [
  '#0054A6',
  '#00A651',
  '#F59E0B',
  '#EF4444',
  '#7C3AED',
  '#0891B2',
  '#DB2777',
  '#65A30D',
  '#475569',
  '#B45309',
];

function numericValue(v: string | number | null | undefined): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') {
    const cleaned = v.replace(/\./g, '').replace(',', '.').replace(/[^0-9.\-]/g, '');
    const n = Number(cleaned);
    return cleaned !== '' && Number.isFinite(n) ? n : null;
  }
  return null;
}

function monthSortKey(label: string): number {
  const lower = label.toLowerCase();
  const monthIdx = MONTH_NAMES_ID.findIndex((m) => lower.includes(m.toLowerCase()));
  const yearMatch = label.match(/(20\d{2})/);
  const year = yearMatch ? Number(yearMatch[1]) : 0;
  if (monthIdx >= 0) return year * 100 + monthIdx;
  const short = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
  const shortIdx = short.findIndex((m) => lower.startsWith(m));
  if (shortIdx >= 0) return year * 100 + shortIdx;
  return 999999;
}

interface RecapGroupData {
  label: string;
  entries: [string, number][];
}

function recapGroups(sheet: ExportSheetData): RecapGroupData[] {
  if (sheet.headers[0] !== 'Kelompok' || sheet.headers[2] !== 'Jumlah') return [];
  const groups = new Map<string, [string, number][]>();
  for (const row of sheet.rows) {
    const group = cellToText(row[0]).trim();
    const uraian = cellToText(row[1]).trim();
    const jumlah = numericValue(row[2]);
    if (!group || group === 'Ringkasan' || jumlah === null) continue;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push([uraian, jumlah]);
  }
  return Array.from(groups.entries()).map(([label, entries]) => ({ label, entries }));
}

function chartFromGroup(group: RecapGroupData): ChartSpec | null {
  const entries = group.entries.filter(([, v]) => v > 0);
  if (entries.length === 0) return null;
  const label = group.label;

  if (/bulan/i.test(label)) {
    const sorted = [...entries].sort((a, b) => monthSortKey(a[0]) - monthSortKey(b[0]));
    return {
      title: 'Tren Jumlah per Bulan',
      kind: 'bar',
      labels: sorted.map(([k]) => k),
      series: [{ label: 'Jumlah', values: sorted.map(([, v]) => v), color: PALETTE[0] }],
    };
  }
  if (/tahun/i.test(label)) {
    const sorted = [...entries].sort((a, b) => a[0].localeCompare(b[0], 'id', { numeric: true }));
    return {
      title: 'Jumlah per Tahun',
      kind: 'bar',
      labels: sorted.map(([k]) => k),
      series: [{ label: 'Jumlah', values: sorted.map(([, v]) => v), color: PALETTE[0] }],
    };
  }
  const title = `Distribusi ${label.replace(/^Per\s+/i, '')}`;
  if (entries.length <= 6) {
    return {
      title,
      kind: 'donut',
      labels: entries.map(([k]) => k),
      series: [{ label: 'Jumlah', values: entries.map(([, v]) => v), color: PALETTE[0] }],
    };
  }
  const top = [...entries].sort((a, b) => b[1] - a[1]).slice(0, 10);
  return {
    title,
    kind: 'hbar',
    labels: top.map(([k]) => k),
    series: [{ label: 'Jumlah', values: top.map(([, v]) => v), color: PALETTE[0] }],
  };
}

/** Format persen Indonesia 2 desimal, mis. 1,79%. */
function formatPctId(v: number): string {
  return `${v.toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

function chartsFromMonthlyStats(sheet: ExportSheetData): ChartSpec[] {
  if (!/statistik.*bulanan/i.test(sheet.name)) return [];
  const headers = sheet.headers;
  const lrIdx = headers.findIndex((h) => /luka ringan/i.test(h));
  const lbIdx = headers.findIndex((h) => /luka berat/i.test(h));
  const mIdx = headers.findIndex((h) => /^meninggal/i.test(h));
  if (lrIdx < 0 || sheet.rows.length === 0) return [];
  // Baris TOTAL (bila ada) bukan bulan; jangan ikutkan ke deret bulanan agar
  // korban tidak terhitung ganda pada total persentase.
  const monthRows = sheet.rows.filter((r) => !/^\s*total\b/i.test(cellToText(r[0])));
  if (monthRows.length === 0) return [];
  const labels = monthRows.map((r) => cellToText(r[0]));
  const series: ChartSeries[] = [
    { label: 'Luka Ringan (LR)', values: monthRows.map((r) => numericValue(r[lrIdx]) ?? 0), color: '#F59E0B' },
  ];
  if (lbIdx >= 0) {
    series.push({ label: 'Luka Berat (LB)', values: monthRows.map((r) => numericValue(r[lbIdx]) ?? 0), color: '#EF4444' });
  }
  if (mIdx >= 0) {
    series.push({ label: 'Meninggal (M)', values: monthRows.map((r) => numericValue(r[mIdx]) ?? 0), color: '#7F1D1D' });
  }
  if (series.every((s) => s.values.every((v) => v === 0))) return [];
  const totalKorbanIdx = headers.findIndex((h) => /total korban/i.test(h));
  const workersIdx = headers.findIndex((h) => /jumlah pekerja/i.test(h));
  const monthlyTotals = labels.map((_, i) => {
    const fromColumn = totalKorbanIdx >= 0 ? numericValue(monthRows[i]?.[totalKorbanIdx]) : null;
    return fromColumn ?? series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0);
  });
  // Nilai persen bulanan (mis. 1,79%) adalah angka terpenting pada statistik
  // ini, jadi label batang menampilkan total korban beserta persennya.
  const totalPctIdx = headers.findIndex((h) => /total/i.test(h) && /%|persen/i.test(h));
  const pctIdx = totalPctIdx >= 0 ? totalPctIdx : headers.findIndex((h) => /persen|%/i.test(h));
  const monthlyWorkers = labels.map((_, i) =>
    workersIdx >= 0 ? numericValue(monthRows[i]?.[workersIdx]) : null
  );
  // Persentase per bulan memakai nilai yang sama dengan label batang:
  // kolom Total (%) pada sheet; bila kolom itu tidak ada, dihitung dari
  // total korban bulan tersebut dibagi jumlah pekerja bulan tersebut.
  const monthlyPct = labels.map((_, i) => {
    const fromColumn = pctIdx >= 0 ? numericValue(monthRows[i]?.[pctIdx]) : null;
    if (fromColumn !== null && fromColumn !== undefined && !Number.isNaN(fromColumn)) {
      return fromColumn;
    }
    const workers = monthlyWorkers[i];
    return workers && workers > 0 ? (monthlyTotals[i] / workers) * 100 : 0;
  });
  const valueLabels = labels.map((_, i) => {
    const total = monthlyTotals[i];
    if (total <= 0) return '';
    return `${formatNum(total)} (${formatPctId(monthlyPct[i])})`;
  });
  const casesChart: ChartSpec = {
    title: 'Korban Kecelakaan Kerja per Bulan (LR/LB/M)',
    kind: 'bar',
    labels,
    series,
    valueLabels,
    note: 'Batang bertumpuk: Luka Ringan, Luka Berat, dan Meninggal per bulan. Angka di atas batang: total korban beserta persentase korban bulanan.',
  };
  // Grafik persentase kasus per bulan (mode "Persentase (%)" pada halaman
  // Pelaporan Insiden) sebagai grafik tersendiri. Total persentase di bawah
  // grafik dihitung dari data yang sama: total korban seluruh bulan dibagi
  // basis pekerja tahunan (rata-rata jumlah pekerja per bulan, dibulatkan,
  // sama seperti perhitungan statistik P2K3 (Komite K3) pada aplikasi).
  const workerValues = monthlyWorkers.filter(
    (v): v is number => v !== null && v !== undefined && Number.isFinite(v) && v > 0
  );
  let annualWorkerBasis =
    workerValues.length > 0
      ? Math.max(1, Math.round(workerValues.reduce((s, v) => s + v, 0) / workerValues.length))
      : 0;
  if (annualWorkerBasis <= 0) {
    const derived = labels
      .map((_, i) =>
        monthlyPct[i] > 0 && monthlyTotals[i] > 0
          ? (monthlyTotals[i] / monthlyPct[i]) * 100
          : null
      )
      .filter((v): v is number => v !== null && Number.isFinite(v) && v > 0);
    if (derived.length > 0) {
      annualWorkerBasis = Math.max(
        1,
        Math.round(derived.reduce((s, v) => s + v, 0) / derived.length)
      );
    }
  }
  const totalVictims = monthlyTotals.reduce((s, v) => s + v, 0);
  const totalPct =
    annualWorkerBasis > 0
      ? (totalVictims / annualWorkerBasis) * 100
      : monthlyPct.reduce((s, v) => s + v, 0);
  const totalPctText = `Total persentase kasus: ${formatPctId(totalPct)}`;
  const pctChart: ChartSpec = {
    title: 'Persentase Kasus Kecelakaan Kerja per Bulan',
    kind: 'line',
    labels,
    series: [
      { label: 'Persentase korban bulanan', values: monthlyPct, color: '#0054A6' },
    ],
    valueLabels: monthlyPct.map((p) => formatPctId(p)),
    yUnit: '%',
    note: 'Persentase korban terhadap jumlah pekerja pada bulan tersebut (kolom Total (%) pada Statistik Bulanan).',
    footer: totalPctText,
    caption:
      annualWorkerBasis > 0
        ? `${totalPctText} (total ${formatNum(totalVictims)} korban dibagi basis pekerja tahunan rata-rata ${formatNum(annualWorkerBasis)} pekerja).`
        : `${totalPctText}.`,
  };
  return [casesChart, pctChart];
}

/**
 * Bangun spesifikasi grafik dari sheet ekspor: tren bulanan, distribusi
 * per kategori/status, dan statistik bulanan P2K3 (Komite K3) bila ada. Maksimum 6
 * grafik agar berkas ekspor tetap ringkas.
 */
export function buildChartSpecs(sheets: ExportSheetData[]): ChartSpec[] {
  const specs: ChartSpec[] = [];
  const seenTitles = new Set<string>();

  for (const sheet of sheets) {
    for (const monthly of chartsFromMonthlyStats(sheet)) {
      if (!seenTitles.has(monthly.title)) {
        specs.push(monthly);
        seenTitles.add(monthly.title);
      }
    }
  }

  const groupCharts: { priority: number; spec: ChartSpec }[] = [];
  for (const sheet of sheets) {
    for (const group of recapGroups(sheet)) {
      const spec = chartFromGroup(group);
      if (!spec || seenTitles.has(spec.title)) continue;
      seenTitles.add(spec.title);
      const priority = /bulan/i.test(group.label)
        ? 0
        : /status|kategori|jenis|keparahan/i.test(group.label)
          ? 1
          : /tahun/i.test(group.label)
            ? 2
            : 3;
      groupCharts.push({ priority, spec });
    }
  }
  groupCharts.sort((a, b) => a.priority - b.priority);
  for (const { spec } of groupCharts) {
    if (specs.length >= 6) break;
    specs.push(spec);
  }
  return specs;
}

/* ------------------------------------------------------------------ */
/* Rendering canvas                                                    */
/* ------------------------------------------------------------------ */

export interface ExportCanvasHandle {
  ctx: CanvasRenderingContext2D;
  toPng(): Promise<{ bytes: Uint8Array; base64: string }>;
}

export type ExportCanvasFactory = (width: number, height: number) => ExportCanvasHandle;

function browserCanvasFactory(width: number, height: number): ExportCanvasHandle {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');
  return {
    ctx,
    toPng: async () => {
      const maybeBuffer = canvas as unknown as {
        toBuffer?: (mime: string) => Uint8Array;
      };
      if (typeof canvas.toBlob !== 'function' && maybeBuffer.toBuffer) {
        const bytes = new Uint8Array(maybeBuffer.toBuffer('image/png'));
        const dataUrl = canvas.toDataURL('image/png');
        return { bytes, base64: dataUrl.split(',')[1] ?? '' };
      }
      return new Promise((resolve, reject) => {
        canvas.toBlob(async (blob) => {
          if (!blob) {
            reject(new Error('Gagal membuat gambar PNG'));
            return;
          }
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const dataUrl = canvas.toDataURL('image/png');
          resolve({ bytes, base64: dataUrl.split(',')[1] ?? '' });
        }, 'image/png');
      });
    },
  };
}

const IMG_W = 1200;
const FONT = 'Arial, Helvetica, sans-serif';
const INK = '#1E293B';
const MUTED = '#64748B';
const GRID = '#E2E8F0';
const BLUE_DARK = '#003B73';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || current === '') {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxWidth) {
      let trimmed = last;
      while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
        trimmed = trimmed.slice(0, -1);
      }
      lines[maxLines - 1] = `${trimmed}…`;
    }
  }
  return lines.length > 0 ? lines : [''];
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t}…`;
}

function formatNum(v: number): string {
  return v.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

function drawChartTitle(ctx: CanvasRenderingContext2D, spec: ChartSpec, width: number): number {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, 10000);
  ctx.fillStyle = BLUE_DARK;
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const titleLines = wrapText(ctx, spec.title, width - 80, 2);
  titleLines.forEach((line, i) => ctx.fillText(line, 40, 26 + i * 36));
  let y = 26 + titleLines.length * 36;
  if (spec.note) {
    ctx.fillStyle = MUTED;
    ctx.font = `italic 20px ${FONT}`;
    const noteLines = wrapText(ctx, spec.note, width - 80, 2);
    noteLines.forEach((line, i) => ctx.fillText(line, 40, y + 2 + i * 24));
    y += noteLines.length * 24 + 4;
  }
  return y + 10;
}

/** Teks penutup grafik (mis. total persentase) di bawah area plot. */
function drawChartFooter(ctx: CanvasRenderingContext2D, spec: ChartSpec, width: number, height: number): void {
  if (!spec.footer) return;
  ctx.strokeStyle = GRID;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, height - 58);
  ctx.lineTo(width - 40, height - 58);
  ctx.stroke();
  ctx.fillStyle = BLUE_DARK;
  ctx.font = `bold 23px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncate(ctx, spec.footer, width - 100), width / 2, height - 30);
}

function renderBarChart(ctx: CanvasRenderingContext2D, spec: ChartSpec, width: number, height: number): void {
  const top = drawChartTitle(ctx, spec, width);
  const plotLeft = 90;
  const plotRight = width - 40;
  const plotTop = top + 30;
  const plotBottom = height - 110 - (spec.footer ? 52 : 0);
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const totals = spec.labels.map((_, i) =>
    spec.series.reduce((s, sr) => s + (sr.values[i] ?? 0), 0)
  );
  const maxVal = Math.max(...totals, 1);
  // Skala sumbu Y dengan langkah "cantik" agar label grid tepat. Ruang
  // kepala 15% disisakan agar label nilai di atas batang tertinggi
  // (termasuk label persen) tidak terpotong tepi atas plot.
  const rawStep = (maxVal * 1.15) / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rawStep) ?? 10 * mag;
  const yMax = step * Math.ceil((maxVal * 1.15) / step);

  // Grid + sumbu Y
  ctx.font = `18px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= yMax + step / 1000; v += step) {
    const y = plotBottom - (v / yMax) * plotH;
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotLeft, y);
    ctx.lineTo(plotRight, y);
    ctx.stroke();
    ctx.fillStyle = MUTED;
    ctx.fillText(formatNum(v), plotLeft - 10, y);
  }
  ctx.strokeStyle = '#94A3B8';
  ctx.beginPath();
  ctx.moveTo(plotLeft, plotTop);
  ctx.lineTo(plotLeft, plotBottom);
  ctx.lineTo(plotRight, plotBottom);
  ctx.stroke();

  const slot = plotW / Math.max(spec.labels.length, 1);
  const barW = Math.min(slot * 0.62, 90);
  spec.labels.forEach((label, i) => {
    const x = plotLeft + slot * i + (slot - barW) / 2;
    let stackBase = plotBottom;
    spec.series.forEach((sr) => {
      const v = sr.values[i] ?? 0;
      if (v <= 0) return;
      const h = (v / yMax) * plotH;
      ctx.fillStyle = sr.color;
      ctx.fillRect(x, stackBase - h, barW, h);
      stackBase -= h;
    });
    const total = totals[i];
    const valueLabel = spec.valueLabels?.[i]?.trim() || (total > 0 ? formatNum(total) : '');
    if (valueLabel) {
      ctx.fillStyle = INK;
      ctx.font = `bold 18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      // Label selalu di luar/di atas batang agar nilai kecil (mis. persen
      // 1,79%) tetap terbaca; font diperkecil bila label melebihi slot.
      let labelText = valueLabel;
      if (ctx.measureText(labelText).width > slot - 4) {
        ctx.font = `bold 15px ${FONT}`;
        labelText = truncate(ctx, labelText, slot - 2);
      }
      ctx.fillText(labelText, x + barW / 2, Math.max(stackBase - 4, plotTop + 20));
    }
    // Label kategori: nama bulan dipersingkat; label panjang dimiringkan.
    ctx.fillStyle = INK;
    ctx.font = `17px ${FONT}`;
    const monthIdx = MONTH_NAMES_ID.findIndex(
      (m) => label.toLowerCase() === m.toLowerCase()
    );
    const display =
      monthIdx >= 0 && spec.labels.length > 6
        ? MONTH_NAMES_ID[monthIdx].slice(0, 3)
        : label;
    if (ctx.measureText(display).width > slot - 6 && spec.labels.length > 4) {
      ctx.save();
      ctx.translate(x + barW / 2, plotBottom + 8);
      ctx.rotate(-Math.PI / 6);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(truncate(ctx, display, 150), 0, 0);
      ctx.restore();
    } else {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const lines = wrapText(ctx, display, slot - 6, 2);
      lines.forEach((line, li) => ctx.fillText(line, x + barW / 2, plotBottom + 8 + li * 20));
    }
  });

  if (spec.series.length > 1) {
    let lx = plotLeft;
    const ly = top + 2;
    ctx.font = `18px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const sr of spec.series) {
      ctx.fillStyle = sr.color;
      ctx.fillRect(lx, ly - 8, 18, 18);
      ctx.fillStyle = INK;
      ctx.fillText(sr.label, lx + 26, ly + 1);
      lx += 26 + ctx.measureText(sr.label).width + 34;
    }
  }
  drawChartFooter(ctx, spec, width, height);
}

/**
 * Grafik garis-area persentase per bulan, mengikuti mode "Persentase (%)"
 * pada halaman Pelaporan Insiden: area biru di bawah garis, titik per bulan,
 * label persen di atas tiap titik, dan total persentase di bawah grafik.
 */
function renderLineChart(ctx: CanvasRenderingContext2D, spec: ChartSpec, width: number, height: number): void {
  const top = drawChartTitle(ctx, spec, width);
  const values = spec.series[0]?.values ?? [];
  const color = spec.series[0]?.color ?? '#0054A6';
  const plotLeft = 104;
  const plotRight = width - 40;
  const plotTop = top + 34;
  const plotBottom = height - 110 - (spec.footer ? 52 : 0);
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const maxVal = Math.max(...values, 0.5);
  const rawStep = (maxVal * 1.25) / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rawStep) ?? 10 * mag;
  const yMax = step * Math.ceil((maxVal * 1.25) / step);

  ctx.font = `17px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= yMax + step / 1000; v += step) {
    const y = plotBottom - (v / yMax) * plotH;
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotLeft, y);
    ctx.lineTo(plotRight, y);
    ctx.stroke();
    ctx.fillStyle = MUTED;
    ctx.fillText(spec.yUnit === '%' ? formatPctId(v) : formatNum(v), plotLeft - 10, y);
  }
  ctx.strokeStyle = '#94A3B8';
  ctx.beginPath();
  ctx.moveTo(plotLeft, plotTop);
  ctx.lineTo(plotLeft, plotBottom);
  ctx.lineTo(plotRight, plotBottom);
  ctx.stroke();

  const slot = plotW / Math.max(spec.labels.length, 1);
  const points = spec.labels.map((_, i) => ({
    x: plotLeft + slot * i + slot / 2,
    y: plotBottom - ((values[i] ?? 0) / yMax) * plotH,
  }));

  if (points.length > 0) {
    // Area di bawah garis
    ctx.beginPath();
    ctx.moveTo(points[0].x, plotBottom);
    points.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(points[points.length - 1].x, plotBottom);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 84, 166, 0.16)';
    ctx.fill();
    // Garis
    ctx.beginPath();
    points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    // Titik + label persen
    points.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
      const v = values[i] ?? 0;
      const labelText =
        spec.valueLabels?.[i]?.trim() ||
        (spec.yUnit === '%' ? formatPctId(v) : formatNum(v));
      ctx.font = v > 0 ? `bold 17px ${FONT}` : `15px ${FONT}`;
      ctx.fillStyle = v > 0 ? INK : MUTED;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const shown = ctx.measureText(labelText).width > slot - 2
        ? truncate(ctx, labelText, slot - 2)
        : labelText;
      const labelY = Math.max(p.y - 10, plotTop + 18);
      // Halo putih agar label tetap terbaca saat garis melintas di dekatnya.
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.strokeText(shown, p.x, labelY);
      ctx.fillText(shown, p.x, labelY);
    });
  }

  // Label kategori (bulan)
  spec.labels.forEach((label, i) => {
    const x = plotLeft + slot * i + slot / 2;
    ctx.fillStyle = INK;
    ctx.font = `17px ${FONT}`;
    const monthIdx = MONTH_NAMES_ID.findIndex(
      (m) => label.toLowerCase() === m.toLowerCase()
    );
    const display =
      monthIdx >= 0 && spec.labels.length > 6
        ? MONTH_NAMES_ID[monthIdx].slice(0, 3)
        : label;
    if (ctx.measureText(display).width > slot - 6 && spec.labels.length > 4) {
      ctx.save();
      ctx.translate(x, plotBottom + 8);
      ctx.rotate(-Math.PI / 6);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(truncate(ctx, display, 150), 0, 0);
      ctx.restore();
    } else {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const lines = wrapText(ctx, display, slot - 6, 2);
      lines.forEach((line, li) => ctx.fillText(line, x, plotBottom + 8 + li * 20));
    }
  });

  // Legenda deret tunggal
  ctx.font = `18px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(plotLeft, top + 4);
  ctx.lineTo(plotLeft + 26, top + 4);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.fillText(spec.series[0]?.label ?? 'Persentase', plotLeft + 36, top + 5);

  drawChartFooter(ctx, spec, width, height);
}

function renderHBarChart(ctx: CanvasRenderingContext2D, spec: ChartSpec, width: number, height: number): void {
  const top = drawChartTitle(ctx, spec, width);
  const values = spec.series[0]?.values ?? [];
  const maxVal = Math.max(...values, 1);
  const labelW = 320;
  const plotLeft = 40 + labelW;
  const plotRight = width - 110;
  const plotW = plotRight - plotLeft;
  const rowH = Math.min(64, (height - top - 40) / Math.max(spec.labels.length, 1));
  const barH = Math.min(rowH * 0.58, 36);

  spec.labels.forEach((label, i) => {
    const y = top + 16 + i * rowH;
    const v = values[i] ?? 0;
    ctx.fillStyle = INK;
    ctx.font = `19px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncate(ctx, label, labelW - 14), plotLeft - 12, y + barH / 2);
    const w = (v / maxVal) * plotW;
    ctx.fillStyle = PALETTE[i % PALETTE.length];
    ctx.fillRect(plotLeft, y, Math.max(w, 2), barH);
    ctx.fillStyle = INK;
    ctx.font = `bold 19px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(formatNum(v), plotLeft + w + 10, y + barH / 2);
  });
}

function renderDonutChart(ctx: CanvasRenderingContext2D, spec: ChartSpec, width: number, height: number): void {
  const top = drawChartTitle(ctx, spec, width);
  const values = spec.series[0]?.values ?? [];
  const total = values.reduce((s, v) => s + v, 0) || 1;
  const cx = 330;
  const cy = top + (height - top) / 2;
  const rOuter = Math.min(210, (height - top) / 2 - 30);
  const rInner = rOuter * 0.58;

  let angle = -Math.PI / 2;
  values.forEach((v, i) => {
    const sweep = (v / total) * Math.PI * 2;
    ctx.fillStyle = PALETTE[i % PALETTE.length];
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, angle, angle + sweep);
    ctx.arc(cx, cy, rInner, angle + sweep, angle, true);
    ctx.closePath();
    ctx.fill();
    angle += sweep;
  });

  ctx.fillStyle = BLUE_DARK;
  ctx.font = `bold 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(formatNum(total), cx, cy - 14);
  ctx.fillStyle = MUTED;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Total', cx, cy + 20);

  // Legenda
  let ly = top + 30;
  const lx = 620;
  ctx.textAlign = 'left';
  spec.labels.forEach((label, i) => {
    const v = values[i] ?? 0;
    const pct = Math.round((v / total) * 100);
    ctx.fillStyle = PALETTE[i % PALETTE.length];
    ctx.fillRect(lx, ly - 10, 20, 20);
    ctx.fillStyle = INK;
    ctx.font = `20px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(truncate(ctx, `${label} — ${formatNum(v)} (${pct}%)`, width - lx - 60), lx + 32, ly);
    ly += 40;
  });
}

function chartHeight(spec: ChartSpec): number {
  if (spec.kind === 'hbar') return 190 + spec.labels.length * 64;
  return spec.footer ? 730 : 675;
}

async function renderChartImage(
  spec: ChartSpec,
  factory: ExportCanvasFactory
): Promise<ExportImage> {
  const height = chartHeight(spec);
  const handle = factory(IMG_W, height);
  const { ctx } = handle;
  if (spec.kind === 'bar') renderBarChart(ctx, spec, IMG_W, height);
  else if (spec.kind === 'line') renderLineChart(ctx, spec, IMG_W, height);
  else if (spec.kind === 'hbar') renderHBarChart(ctx, spec, IMG_W, height);
  else renderDonutChart(ctx, spec, IMG_W, height);
  const { bytes, base64 } = await handle.toPng();
  return {
    title: spec.title,
    pngBytes: bytes,
    pngBase64: base64,
    width: IMG_W,
    height,
    caption: spec.caption ?? spec.footer,
  };
}

/* ------------------------------------------------------------------ */
/* Diagram alur                                                        */
/* ------------------------------------------------------------------ */

interface FlowBox {
  title: string;
  owner?: string;
  description?: string;
  badge: string;
  branch?: boolean;
}

function flowBoxHeight(ctx: CanvasRenderingContext2D, box: FlowBox, boxW: number): number {
  ctx.font = `bold 26px ${FONT}`;
  const titleLines = wrapText(ctx, box.title, boxW - 110, 2);
  let h = 22 + titleLines.length * 32;
  if (box.owner && box.owner !== box.title) h += 26;
  if (box.description) {
    ctx.font = `21px ${FONT}`;
    h += wrapText(ctx, box.description, boxW - 110, 40).length * 26;
  }
  return h + 18;
}

function drawFlowBox(
  ctx: CanvasRenderingContext2D,
  box: FlowBox,
  x: number,
  y: number,
  boxW: number
): number {
  const h = flowBoxHeight(ctx, box, boxW);
  const r = 16;
  ctx.fillStyle = box.branch ? '#F4F9FD' : '#EFF6FC';
  ctx.strokeStyle = '#0054A6';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, h, r);
  ctx.fill();
  ctx.stroke();

  // Lencana nomor
  ctx.fillStyle = '#0054A6';
  ctx.beginPath();
  ctx.arc(x + 40, y + 40, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(box.badge, x + 40, y + 41);

  let ty = y + 20;
  ctx.fillStyle = BLUE_DARK;
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const titleLines = wrapText(ctx, box.title, boxW - 110, 2);
  titleLines.forEach((line) => {
    ctx.fillText(line, x + 76, ty);
    ty += 32;
  });
  if (box.owner && box.owner !== box.title) {
    ctx.fillStyle = '#0054A6';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(truncate(ctx, box.owner, boxW - 110), x + 76, ty + 2);
    ty += 28;
  }
  if (box.description) {
    ctx.fillStyle = INK;
    ctx.font = `21px ${FONT}`;
    wrapText(ctx, box.description, boxW - 110, 40).forEach((line) => {
      ctx.fillText(line, x + 76, ty + 4);
      ty += 26;
    });
  }
  return h;
}

function drawArrowDown(ctx: CanvasRenderingContext2D, x: number, y1: number, y2: number): void {
  ctx.strokeStyle = '#0054A6';
  ctx.fillStyle = '#0054A6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.lineTo(x, y2 - 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 8, y2 - 12);
  ctx.lineTo(x + 8, y2 - 12);
  ctx.lineTo(x, y2);
  ctx.closePath();
  ctx.fill();
}

async function renderFlowImage(
  flow: ExportFlowData,
  factory: ExportCanvasFactory
): Promise<ExportImage> {
  const stepBoxes: FlowBox[] = flow.steps.map((s, i) => ({
    title: s.label,
    owner: s.owner,
    description: s.description,
    badge: String(i + 1),
  }));
  const branchBoxes: FlowBox[] = (flow.branches ?? []).map((b, i) => ({
    title: b.label,
    owner: b.owner,
    description: b.description,
    badge: `C${i + 1}`,
    branch: true,
  }));

  // Ukur tinggi total dengan canvas sementara
  const measure = factory(IMG_W, 10);
  const mctx = measure.ctx;
  const boxW = 900;
  const branchW = 560;
  const arrowH = 44;
  let height = 120; // judul
  stepBoxes.forEach((box, i) => {
    height += flowBoxHeight(mctx, box, boxW);
    if (i < stepBoxes.length - 1 || branchBoxes.length > 0) height += arrowH;
  });
  if (branchBoxes.length > 0) {
    const rows = Math.ceil(branchBoxes.length / 2);
    for (let r = 0; r < rows; r += 1) {
      const rowBoxes = branchBoxes.slice(r * 2, r * 2 + 2);
      height += Math.max(...rowBoxes.map((b) => flowBoxHeight(mctx, b, branchW))) + 26;
    }
    height += 40;
  }
  height += 40;

  const handle = factory(IMG_W, height);
  const { ctx } = handle;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, IMG_W, height);
  ctx.fillStyle = BLUE_DARK;
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const titleLines = wrapText(ctx, flow.title, IMG_W - 80, 2);
  titleLines.forEach((line, i) => ctx.fillText(line, 40, 26 + i * 36));

  let y = 120;
  const boxX = (IMG_W - boxW) / 2;
  const centerX = IMG_W / 2;
  stepBoxes.forEach((box, i) => {
    const h = drawFlowBox(ctx, box, boxX, y, boxW);
    y += h;
    if (i < stepBoxes.length - 1 || branchBoxes.length > 0) {
      drawArrowDown(ctx, centerX, y + 4, y + arrowH - 2);
      y += arrowH;
    }
  });

  if (branchBoxes.length > 0) {
    ctx.fillStyle = MUTED;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Cabang sub-alur:', centerX, y + 2);
    y += 34;
    const gap = 28;
    const gridW = branchW * 2 + gap;
    const gridX = (IMG_W - gridW) / 2;
    for (let r = 0; r < Math.ceil(branchBoxes.length / 2); r += 1) {
      const rowBoxes = branchBoxes.slice(r * 2, r * 2 + 2);
      const rowH = Math.max(...rowBoxes.map((b) => flowBoxHeight(ctx, b, branchW)));
      rowBoxes.forEach((box, c) => {
        const bx = gridX + c * (branchW + gap);
        drawFlowBox(ctx, box, bx, y, branchW);
        // Garis penghubung dari tengah atas kotak cabang ke garis distribusi
        ctx.strokeStyle = '#0054A6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + branchW / 2, y);
        ctx.lineTo(bx + branchW / 2, y - 14);
        ctx.stroke();
      });
      y += rowH + 26;
    }
  }

  const { bytes, base64 } = await handle.toPng();
  return { title: flow.title, pngBytes: bytes, pngBase64: base64, width: IMG_W, height };
}

/**
 * Siapkan seluruh gambar ekspor: grafik dari sheet rekap/statistik dan
 * diagram dari data alur. Gambar yang sama dipakai ketiga format.
 */
export async function prepareExportImages(
  options: ExportWorkbookOptions,
  factory: ExportCanvasFactory = browserCanvasFactory
): Promise<PreparedExportImages> {
  const specs = buildChartSpecs(options.sheets);
  const charts: ExportImage[] = [];
  for (const spec of specs) {
    charts.push(await renderChartImage(spec, factory));
  }
  const flowImages: ExportImage[] = [];
  for (const flow of options.flows ?? []) {
    flowImages.push(await renderFlowImage(flow, factory));
  }
  return { charts, flowImages, chartsEmpty: charts.length === 0 };
}
