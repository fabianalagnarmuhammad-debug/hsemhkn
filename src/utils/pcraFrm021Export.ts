import {
  PCRA_FRM021_CODE,
  getPcraFrm021FormDef,
  pcraFrm021CellKey,
} from '../data/pcraFrm021Forms';
import type { PcraFrm021Payload } from '../types/hse';
import { EMBEDDED_K3_LOGO, EMBEDDED_MAYAPADA_LOGO_LIGHT } from './embeddedAssets';

/**
 * Markup export tiga bagian FRM/MHG/K3/021-00 mengikuti dokumen
 * unggahan pengguna: kop logo Mayapada kiri + judul tengah + logo K3
 * kanan, identitas dua pasang label-isian, tabel bergaris hitam,
 * penandatangan Kontraktor/HSE/FMS-USER/Security, kode formulir
 * kiri bawah, kertas Letter potret.
 */

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface PcraFrm021ExportSignatures {
  exporter?: { name: string; title?: string; signedAt: string; signatureDataUrl?: string } | null;
  verifier?: { name: string; title?: string; signedAt: string; signatureDataUrl?: string } | null;
}

const CSS = `
  .pcra021-sheet { font-family: Arial, Helvetica, sans-serif; color:#000; font-size:8.5pt; text-align:left; }
  body { font-family: Arial, Helvetica, sans-serif; color:#000; margin:0; font-size:8.5pt; }
  table { border-collapse:collapse; width:100%; }
  .pcra021-kop td { border:none; padding:0; vertical-align:middle; }
  .pcra021-title { text-align:center; font-weight:bold; font-size:12pt; line-height:1.25; }
  .pcra021-intro { font-size:8.5pt; font-style:italic; margin:4px 0 6px 0; }
  .pcra021-fields { margin-top:8px; }
  .pcra021-fields td { border:1px solid #000; padding:3px 5px; vertical-align:top; font-size:8.5pt; }
  .pcra021-flabel { font-weight:bold; width:20%; }
  .pcra021-fvalue { width:30%; }
  .pcra021-section { font-weight:bold; margin:12px 0 4px 0; font-size:9.5pt; }
  .pcra021-table { margin:0 0 6px 0; }
  .pcra021-table th, .pcra021-table td { border:1px solid #000; padding:3px 4px; vertical-align:top; font-size:8pt; }
  .pcra021-table th { background:#d9e2ec; text-align:center; font-weight:bold; }
  .pcra021-no { text-align:center; width:6%; }
  .pcra021-center { text-align:center; }
  .pcra021-note { font-size:8pt; margin:2px 0; }
  .pcra021-code { font-size:8pt; margin-top:14px; }
  .pcra021-sigtable { margin-top:16px; }
  .pcra021-sigtable td { border:none; padding:2px 12px 2px 0; vertical-align:top; font-size:8.5pt; width:25%; }
  .pcra021-sigspace { height:44px; }
  tr { page-break-inside:avoid; }
`;

function exportSigHtml(sigs?: PcraFrm021ExportSignatures): string {
  const entries: { role: string; sig: NonNullable<PcraFrm021ExportSignatures['exporter']> }[] = [];
  if (sigs?.exporter) entries.push({ role: 'Di-export dan ditandatangani oleh', sig: sigs.exporter });
  if (sigs?.verifier) entries.push({ role: 'Diverifikasi dan ditandatangani oleh', sig: sigs.verifier });
  if (entries.length === 0) return '';
  return `<div style="margin-top:20px;"><p style="font-weight:bold;font-size:10pt;">Tanda Tangan Export</p>${entries
    .map(
      ({ role, sig }) => `<div style="margin-top:12px;"><p style="font-size:9pt;">${esc(role)}:</p>${
        sig.signatureDataUrl
          ? `<img src="${sig.signatureDataUrl}" style="width:190px;height:60px;object-fit:contain;" />`
          : '<div style="height:48px;"></div>'
      }<p style="border-top:1px solid #000;width:220px;padding-top:5px;font-weight:bold;font-size:9.5pt;">${esc(sig.name)}</p>${
        sig.title ? `<p style="font-size:8.5pt;">${esc(sig.title)}</p>` : ''
      }<p style="font-size:8.5pt;">Ditandatangani: ${esc(sig.signedAt)}</p></div>`
    )
    .join('')}</div>`;
}

export function buildPcraFrm021FormMarkup(
  payload: PcraFrm021Payload,
  documentNumber: string,
  logoSrc: string | null | undefined,
  signatures?: PcraFrm021ExportSignatures,
  forWord = false,
  fragment = false
): string {
  const def = getPcraFrm021FormDef(payload.kind);
  const values = payload.values ?? {};
  const v = (key: string) => esc(values[key] ?? '');
  const logo = logoSrc || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  const pageCss = forWord
    ? '@page Section1 { size: 21.59cm 27.94cm; mso-page-orientation: portrait; margin: 1cm; } div.Section1 { page: Section1; }'
    : '@page { size: letter portrait; margin: 10mm; }';

  const kop = `<table class="pcra021-kop"><tr><td style="width:23%;"><img src="${esc(logo)}" alt="Mayapada Hospital" style="height:34px;width:auto;max-width:150px;object-fit:contain;display:block;" /></td><td class="pcra021-title">${esc(def.title)}</td><td style="width:11%;text-align:right;"><img src="${EMBEDDED_K3_LOGO}" alt="Logo K3" style="height:38px;width:38px;object-fit:contain;" /></td></tr></table>`;

  // Identitas: dua pasang label-isian per baris seperti dokumen.
  let fieldsHtml = '<table class="pcra021-fields">';
  for (let i = 0; i < def.fields.length; i += 2) {
    const a = def.fields[i];
    const b = def.fields[i + 1];
    fieldsHtml += `<tr><td class="pcra021-flabel">${esc(a.label)}</td><td class="pcra021-fvalue">: ${v(a.key)}</td>${
      b
        ? `<td class="pcra021-flabel">${esc(b.label)}</td><td class="pcra021-fvalue">: ${v(b.key)}</td>`
        : '<td></td><td></td>'
    }</tr>`;
  }
  fieldsHtml += '</table>';

  const tablesHtml = def.tables
    .map((table) => {
      const head = `<tr><th class="pcra021-no">No</th><th>${esc(table.rowLabelHeader)}</th>${table.columns
        .map((c) => `<th${c.width ? ` style="width:${c.width};"` : ''}>${esc(c.label)}</th>`)
        .join('')}</tr>`;
      const body = table.rows
        .map((row) => {
          const cells = table.columns
            .map((col) => {
              const raw = values[pcraFrm021CellKey(table.id, row.no, col.key)] ?? '';
              if (col.type === 'select' && col.options) {
                const boxes = col.options
                  .map((opt) => `${raw === opt ? '☑' : '☐'} ${esc(opt)}`)
                  .join(' &nbsp; ');
                return `<td class="pcra021-center">${boxes}</td>`;
              }
              return `<td>${esc(raw)}</td>`;
            })
            .join('');
          return `<tr><td class="pcra021-no">${esc(row.no)}</td><td>${esc(row.label)}</td>${cells}</tr>`;
        })
        .join('');
      return `${table.title ? `<p class="pcra021-section">${esc(table.title)}</p>` : ''}<table class="pcra021-table">${head}${body}</table>`;
    })
    .join('');

  // Tanda tangan penandatangan contoh (Kontraktor/HSE/FMS-User/
  // Security) tampil di ruang tanda tangan formulir; susunan tabel
  // mengikuti contoh FRM 021, hanya gambar tanda tangannya yang kini
  // terisi dari pad di form (permintaan pengguna 2026-12-30).
  const signerTtdImg = (key: string): string => {
    const raw = values[`signer_${key}_ttd`] ?? '';
    return raw.startsWith('data:image/')
      ? `<img src="${raw}" style="width:130px;height:48px;object-fit:contain;" />`
      : '<div class="pcra021-sigspace"></div>';
  };
  const sigHtml = `<table class="pcra021-sigtable"><tr>${def.signers
    .map((s) => `<td><b>${esc(s.heading)}</b></td>`)
    .join('')}</tr><tr>${def.signers.map((s) => `<td>${signerTtdImg(s.key)}</td>`).join('')}</tr><tr>${def.signers
    .map(
      (s) =>
        `<td>Nama : ${v(`signer_${s.key}_nama`)}<br/>Tgl : ${v(`signer_${s.key}_tgl`)}</td>`
    )
    .join('')}</tr></table>`;

  const pengisiTtd = values.pengisiTtd ?? '';
  const pengisiHtml = values.pengisiNama?.trim()
    ? `<p class="pcra021-note">Penandatangan Pengisi: ${v('pengisiNama')}${values.pengisiUnit?.trim() ? ` — ${v('pengisiUnit')}` : ''}${
        pengisiTtd.startsWith('data:image/')
          ? ` <img src="${pengisiTtd}" style="width:110px;height:40px;object-fit:contain;vertical-align:middle;" />`
          : ' (tanda tangan menyusul)'
      }</p>`
    : '';

  const notesHtml = def.notes?.length
    ? `<p class="pcra021-section">Catatan:</p>${def.notes
        .map((n, i) => `<p class="pcra021-note">${i + 1}. ${esc(n)}</p>`)
        .join('')}`
    : '';

  const inner = `${kop}${def.intro ? `<p class="pcra021-intro">${esc(def.intro)}</p>` : ''}${fieldsHtml}${tablesHtml}${sigHtml}${pengisiHtml}${notesHtml}<p class="pcra021-code">${PCRA_FRM021_CODE}${documentNumber ? ` &nbsp;·&nbsp; Nomor Dokumen: ${esc(documentNumber)}` : ''}</p>${exportSigHtml(signatures)}`;

  if (fragment) {
    return `<style>${CSS}</style><div class="pcra021-sheet" data-pdf-block="pcra-frm021-form">${inner}</div>`;
  }
  const htmlOpen = forWord
    ? '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">'
    : '<!doctype html>\n<html lang="id">';
  return `${htmlOpen}<head><meta charset="utf-8" /><title>${esc(def.title)}</title><style>${pageCss}${CSS}</style></head><body>${forWord ? `<div class="Section1">${inner}</div>` : inner}</body></html>`;
}
