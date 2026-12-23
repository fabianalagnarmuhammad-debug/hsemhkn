import {
  RONDE_MHG_LEGENDA,
  RONDE_MHG_RUMUS,
  getRondeMhgSection,
} from '../data/rondeMhgConfig';
import type { RondeMhgPayload } from '../types/hse';
import { EMBEDDED_K3_LOGO, EMBEDDED_MAYAPADA_LOGO_LIGHT } from './embeddedAssets';

/**
 * Markup export Ronde Fasilitas MHG mengikuti sheet Excel unggahan
 * pengguna (Checklist Facility Tour FMSGA): judul tengah, subjudul,
 * Tanggal Pelaksanaan + Petugas yang Mengisi, legenda skor, rumus
 * persentase, lalu tabel No | Kategori Unit | Ruangan/Area Spesifik |
 * Item Pemeriksaan | (Standar/Kriteria) | Skor | Temuan/Catatan.
 * Sesudah tabel: hasil skor, notulen, dokumentasi foto, daftar hadir.
 */

function esc(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface RondeMhgStats {
  total: number;
  scored: number;
  sesuai: number;
  tidakSesuai: number;
  na: number;
  belum: number;
  totalSkor: number;
  pct: number;
}

export function computeRondeMhgStats(data: RondeMhgPayload): RondeMhgStats {
  const section = getRondeMhgSection(data.sectionId);
  let sesuai = 0;
  let tidakSesuai = 0;
  let na = 0;
  for (let i = 0; i < section.items.length; i++) {
    const score = data.scores?.[String(i)];
    if (score === '10') sesuai += 1;
    else if (score === '0') tidakSesuai += 1;
    else if (score === 'NA') na += 1;
  }
  const diperiksa = sesuai + tidakSesuai;
  return {
    total: section.items.length,
    scored: diperiksa + na,
    sesuai,
    tidakSesuai,
    na,
    belum: section.items.length - diperiksa - na,
    totalSkor: sesuai * 10,
    pct: diperiksa > 0 ? Math.round((sesuai / diperiksa) * 1000) / 10 : 0,
  };
}

/** Notulen otomatis dari item berskor 0 (dapat diedit petugas). */
export function buildRondeMhgNotulen(data: RondeMhgPayload): string {
  const section = getRondeMhgSection(data.sectionId);
  const lines: string[] = [];
  section.items.forEach((item, i) => {
    if (data.scores?.[String(i)] !== '0') return;
    const catatan = data.findings?.[String(i)]?.trim();
    lines.push(
      `${lines.length + 1}. [${item[0]} — ${item[1]}] ${item[2]}${catatan ? ` — Temuan: ${catatan}` : ''}`
    );
  });
  if (lines.length === 0) {
    return 'Tidak ada item tidak sesuai standar pada ronde ini.';
  }
  return `Item tidak sesuai standar (skor 0) yang perlu tindak lanjut:\n${lines.join('\n')}`;
}

export interface RondeMhgSignatures {
  exporter?: { name: string; title?: string; signedAt: string; signatureDataUrl?: string } | null;
  verifier?: { name: string; title?: string; signedAt: string; signatureDataUrl?: string } | null;
}

const CSS = `
  .mhg-sheet { font-family: Calibri, Arial, sans-serif; color:#000; font-size:9pt; text-align:left; }
  body { font-family: Calibri, Arial, sans-serif; color:#000; margin:0; font-size:9pt; }
  table { border-collapse:collapse; width:100%; }
  .mhg-kop td { border:none; padding:0; vertical-align:middle; }
  .mhg-title { text-align:center; font-weight:bold; font-size:13pt; line-height:1.25; }
  .mhg-subtitle { text-align:center; font-size:9.5pt; margin:2px 0 8px 0; }
  .mhg-meta td { border:none; padding:1px 0; font-size:9.5pt; vertical-align:top; }
  .mhg-meta .mhg-mlabel { width:22%; }
  .mhg-meta .mhg-mcolon { width:2%; text-align:center; }
  .mhg-legenda { font-family: Arial, sans-serif; font-size:8pt; color:#595959; margin:8px 0 2px 0; }
  .mhg-rumus { font-family: Arial, sans-serif; font-size:8pt; color:#595959; margin:0 0 8px 0; }
  .mhg-table th, .mhg-table td { border:1px solid #000; padding:2px 4px; vertical-align:top; font-size:8.5pt; }
  .mhg-table th { text-align:center; font-weight:bold; background:#eef3f8; }
  .mhg-no, .mhg-skor { text-align:center; }
  .mhg-hasil { margin:10px 0 2px 0; font-size:9.5pt; }
  .mhg-section { font-weight:bold; margin:14px 0 4px 0; font-size:10pt; }
  .mhg-box { border:1px solid #000; min-height:40px; padding:5px 7px; white-space:pre-line; font-size:9pt; }
  .mhg-photos td { border:1px solid #000; padding:4px; vertical-align:top; width:33.33%; font-size:8.5pt; }
  .mhg-photos img { width:100%; height:150px; object-fit:cover; display:block; }
  .mhg-hadir th, .mhg-hadir td { border:1px solid #000; padding:3px 5px; font-size:9pt; vertical-align:top; }
  .mhg-hadir th { text-align:center; background:#eef3f8; }
  .mhg-sigtable { margin-top:18px; }
  .mhg-sigtable td { border:none; padding:2px 12px 2px 0; vertical-align:top; font-size:9.5pt; width:33.33%; }
  .mhg-sigspace { height:52px; }
  .mhg-signame { border-top:1px solid #000; padding-top:4px; font-weight:bold; }
  .mhg-code { font-size:8pt; margin-top:12px; }
  tr { page-break-inside:avoid; }
  thead { display:table-header-group; }
`;

export function buildRondeMhgMarkup(
  data: RondeMhgPayload,
  documentNumber: string,
  logoSrc?: string | null,
  signatures?: RondeMhgSignatures,
  forWord = false,
  fragment = false
): string {
  const section = getRondeMhgSection(data.sectionId);
  const stats = computeRondeMhgStats(data);
  const logo = logoSrc || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  const tanggal = data.tanggalPelaksanaan
    ? new Date(`${data.tanggalPelaksanaan}T00:00:00`).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  let prevKategori = '';
  let prevRuangan = '';
  const rows = section.items
    .map((item, i) => {
      const kategori = item[0] === prevKategori ? '' : item[0];
      const ruangan = item[1] === prevRuangan && item[0] === prevKategori ? '' : item[1];
      prevKategori = item[0];
      prevRuangan = item[1];
      const score = data.scores?.[String(i)] ?? '';
      const temuan = data.findings?.[String(i)] ?? '';
      return `<tr><td class="mhg-no">${i + 1}</td><td>${esc(kategori)}</td><td>${esc(ruangan)}</td><td>${esc(item[2])}</td>${
        section.hasStandard ? `<td>${esc(item[3])}</td>` : ''
      }<td class="mhg-skor">${esc(score)}</td><td>${esc(temuan)}</td></tr>`;
    })
    .join('');

  const photos = (data.photos ?? []).filter((p) => p.dataUrl);
  const photoRows: string[] = [];
  for (let i = 0; i < photos.length; i += 3) {
    const cells = photos
      .slice(i, i + 3)
      .map(
        (p) =>
          `<td><img src="${p.dataUrl}" alt="Dokumentasi ronde MHG" /><div>${esc(p.caption)}</div></td>`
      )
      .join('');
    photoRows.push(`<tr>${cells}</tr>`);
  }

  const attendees = (data.attendees ?? []).filter((a) => a.nama.trim());
  const hadirRows =
    attendees.length > 0
      ? attendees
          .map(
            (a, i) =>
              `<tr><td class="mhg-no">${i + 1}</td><td>${esc(a.nama)}</td><td>${esc(a.unit)}</td><td style="height:30px;"></td></tr>`
          )
          .join('')
      : Array.from({ length: 5 }, (_, i) => `<tr><td class="mhg-no">${i + 1}</td><td></td><td></td><td style="height:30px;"></td></tr>`).join('');

  const sigEntries: { role: string; sig: NonNullable<RondeMhgSignatures['exporter']> }[] = [];
  if (signatures?.exporter) sigEntries.push({ role: 'Di-export dan ditandatangani oleh', sig: signatures.exporter });
  if (signatures?.verifier) sigEntries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: signatures.verifier });
  const exportSig = sigEntries.length
    ? `<p class="mhg-section">Tanda Tangan Export</p>${sigEntries
        .map(
          ({ role, sig }) =>
            `<div style="margin-top:10px;"><p>${esc(role)}:</p>${
              sig.signatureDataUrl
                ? `<img src="${sig.signatureDataUrl}" style="width:190px;height:60px;object-fit:contain;" />`
                : '<div style="height:48px;"></div>'
            }<p class="mhg-signame" style="width:220px;">${esc(sig.name)}</p>${
              sig.title ? `<p>${esc(sig.title)}</p>` : ''
            }<p>Ditandatangani: ${esc(sig.signedAt)}</p></div>`
        )
        .join('')}`
    : '';

  const body = `
  <table class="mhg-kop"><tr>
    <td style="width:23%;"><img src="${esc(logo)}" alt="Mayapada Hospital" style="height:34px;width:auto;max-width:150px;object-fit:contain;display:block;" /></td>
    <td class="mhg-title">${esc(section.title)}</td>
    <td style="width:11%;text-align:right;"><img src="${EMBEDDED_K3_LOGO}" alt="Logo K3" style="height:38px;width:38px;object-fit:contain;" /></td>
  </tr></table>
  <p class="mhg-subtitle">${esc(section.subtitle)}</p>
  <table class="mhg-meta">
    <tr><td class="mhg-mlabel">Tanggal Pelaksanaan</td><td class="mhg-mcolon">:</td><td>${esc(tanggal)}</td></tr>
    <tr><td class="mhg-mlabel">Petugas yang Mengisi</td><td class="mhg-mcolon">:</td><td>${esc(data.petugasPengisi)}</td></tr>
  </table>
  <p class="mhg-legenda">${esc(RONDE_MHG_LEGENDA)}</p>
  <p class="mhg-rumus">${esc(RONDE_MHG_RUMUS)}</p>
  <table class="mhg-table">
    <thead><tr><th style="width:4%;">No</th><th style="width:13%;">Kategori Unit</th><th style="width:17%;">Ruangan / Area Spesifik</th><th>Item Pemeriksaan<br/>(Observasi Lapangan)</th>${
      section.hasStandard ? '<th style="width:27%;">Standar / Kriteria Kesesuaian</th>' : ''
    }<th style="width:6%;">Skor</th><th style="width:16%;">Temuan / Catatan Lapangan</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <p class="mhg-hasil"><b>Hasil Skor:</b> Total skor ${stats.totalSkor} dari ${stats.sesuai + stats.tidakSesuai} item diperiksa (${stats.sesuai} sesuai, ${stats.tidakSesuai} tidak sesuai, ${stats.na} NA) = <b>${String(stats.pct).replace('.', ',')}%</b></p>
  <p class="mhg-section">Notulen</p>
  <div class="mhg-box">${esc(data.notulen || buildRondeMhgNotulen(data))}</div>
  ${photos.length ? `<p class="mhg-section">Dokumentasi</p><table class="mhg-photos">${photoRows.join('')}</table>` : ''}
  <p class="mhg-section">Daftar Hadir</p>
  <table class="mhg-hadir"><thead><tr><th style="width:5%;">No</th><th>Nama</th><th style="width:30%;">Unit / Bagian</th><th style="width:30%;">Tanda Tangan</th></tr></thead><tbody>${hadirRows}</tbody></table>
  <table class="mhg-sigtable"><tr><td>Petugas yang Mengisi,<div class="mhg-sigspace"></div><p class="mhg-signame">${esc(data.petugasPengisi || '(...........................)')}</p></td><td></td><td></td></tr></table>
  ${exportSig}
  <p class="mhg-code">Ronde Fasilitas MHG — ${esc(section.label)}${documentNumber ? ` · ${esc(documentNumber)}` : ''}</p>`;

  if (fragment) {
    return `<style>${CSS}</style><div class="mhg-sheet">${body}</div>`;
  }
  const pageCss = forWord
    ? '@page Section1 { size: 29.7cm 21.0cm; mso-page-orientation: landscape; margin: 1.2cm; } div.Section1 { page: Section1; }'
    : '@page { size: A4 landscape; margin: 12mm; }';
  const htmlOpen = forWord
    ? '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">'
    : '<!doctype html>\n<html lang="id">';
  return `${htmlOpen}<head><meta charset="utf-8" /><title>${esc(section.title)}</title><style>${pageCss}${CSS}</style></head><body><div class="Section1 mhg-sheet">${body}</div></body></html>`;
}
