import {
  EMERGENCY_CALL_LIFT_FREQUENCY_NOTE,
  EMERGENCY_CALL_LIFT_GROUPS,
  getEmergencyCallLiftUnit,
} from '../data/emergencyCallLiftConfig';
import { getPascaBencanaFormDef } from '../data/pascaBencanaForms';
import type {
  EmergencyCallLiftPayload,
  PascaBencanaFormPayload,
} from '../types/hse';
import { EMBEDDED_K3_LOGO, EMBEDDED_MAYAPADA_LOGO_LIGHT } from './embeddedAssets';

/**
 * Markup export lima dokumen pasca bencana + ceklis Emergency Call
 * Lift mengikuti dokumen unggahan pengguna: kop logo Mayapada kiri +
 * logo K3 kanan, judul tengah, tabel bergaris hitam dengan pita
 * kelompok biru muda, kotak centang, kode formulir kiri bawah,
 * penandatangan seperti dokumennya.
 */

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface PascaExportSignatures {
  exporter?: { name: string; title?: string; signedAt: string; signatureDataUrl?: string } | null;
  verifier?: { name: string; title?: string; signedAt: string; signatureDataUrl?: string } | null;
}

function exportSigHtml(sigs?: PascaExportSignatures): string {
  const entries: { role: string; sig: NonNullable<PascaExportSignatures['exporter']> }[] = [];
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

const CSS = `
  body { font-family: Arial, Helvetica, sans-serif; color:#000; margin:18px; font-size:9pt; }
  table { border-collapse:collapse; width:100%; }
  .pb-head td { border:none; padding:0; vertical-align:top; }
  .pb-title { text-align:center; font-weight:bold; font-size:13pt; margin:2px 0 6px 0; }
  .pb-intro { font-size:8.5pt; margin:2px 0 8px 0; }
  .pb-docno { text-align:center; font-size:8.5pt; margin:0 0 8px 0; }
  .pb-warning { border:1.5px solid #d97706; background:#fff7ed; padding:6px 8px; font-size:8pt; margin:0 0 8px 0; }
  .pb-fields td { border:1px solid #000; padding:3px 5px; vertical-align:top; font-size:8.5pt; }
  .pb-fields .pb-flabel { font-weight:bold; width:28%; background:#f8fafc; }
  .pb-table { margin:8px 0; }
  .pb-table th, .pb-table td { border:1px solid #000; padding:3px 4px; vertical-align:top; font-size:8pt; }
  .pb-table th { background:#d9eaf3; text-align:center; }
  .pb-group td { background:#d9eaf3; font-weight:bold; }
  .pb-no { text-align:center; width:4%; }
  .pb-center { text-align:center; }
  .pb-section { font-weight:bold; margin:12px 0 4px 0; font-size:9.5pt; }
  .pb-p { margin:4px 0; white-space:pre-line; }
  .pb-note { font-size:8pt; margin:2px 0; }
  .pb-code { font-size:8pt; margin-top:14px; }
  .pb-sigtable td { border:none; padding:2px 10px 2px 0; vertical-align:top; width:25%; }
  .pb-sigspace { height:56px; }
  .pb-signame { border-top:1px solid #000; padding-top:4px; font-weight:bold; }
`;

function headHtml(logoSrc: string | null | undefined): string {
  const logo = logoSrc || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  return `<table class="pb-head"><tr><td style="width:24%;"><img src="${esc(logo)}" alt="Mayapada Hospital" style="height:36px;width:auto;max-width:160px;object-fit:contain;display:block;" /></td><td></td><td style="width:12%;text-align:right;"><img src="${EMBEDDED_K3_LOGO}" alt="Logo K3" style="height:40px;width:40px;object-fit:contain;" /></td></tr></table>`;
}

export function buildPascaBencanaFormMarkup(
  payload: PascaBencanaFormPayload,
  documentNumber: string,
  logoSrc: string | null | undefined,
  signatures?: PascaExportSignatures,
  forWord = false
): string {
  const def = getPascaBencanaFormDef(payload.kind);
  const v = (key: string) => esc(payload.values[key] ?? '');
  const landscape = def.orientation === 'landscape';
  const pageCss = forWord
    ? `@page Section1 { size: ${landscape ? '29.7cm 21.0cm; mso-page-orientation: landscape' : '21.0cm 29.7cm; mso-page-orientation: portrait'}; margin: 1.2cm; } div.Section1 { page: Section1; }`
    : `@page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 12mm; }`;

  const fieldsHtml =
    def.fields.length > 0
      ? `<table class="pb-fields">${def.fields
          .map(
            (f) =>
              `<tr><td class="pb-flabel">${esc(f.label)}</td><td>${v(f.key).replace(/\n/g, '<br/>')}</td></tr>`
          )
          .join('')}</table>`
      : '';

  const multiHtml = def.multi
    .map((m) => {
      const sel = payload.selected[m.key] ?? [];
      const opts = m.options
        .map((o) => `${sel.includes(o) ? '☑' : '☐'} ${esc(o)}`)
        .join('&nbsp;&nbsp;&nbsp;');
      return `<p class="pb-p"><b>${esc(m.label)}:</b> ${opts}</p>`;
    })
    .join('');

  const tablesHtml = def.tables
    .map((t) => {
      let lastGroup = '';
      let groupNo = 0;
      const rows = t.rows
        .map((row, idx) => {
          let groupRow = '';
          if (row.group && row.group !== lastGroup) {
            lastGroup = row.group;
            groupNo = 0;
            groupRow = `<tr class="pb-group"><td colspan="${t.columns.length + 2}">${esc(row.group)}</td></tr>`;
          }
          groupNo += 1;
          const cells = t.columns
            .map((c) => {
              const val = payload.values[`${t.id}:${idx}:${c.key}`] ?? '';
              const center = c.type === 'select' || c.type === 'number' ? ' class="pb-center"' : '';
              return `<td${center}>${esc(val)}</td>`;
            })
            .join('');
          return `${groupRow}<tr><td class="pb-no">${groupNo}</td><td>${esc(row.label)}</td>${cells}</tr>`;
        })
        .join('');
      const head = `<tr><th class="pb-no">NO</th><th>${esc(t.rowLabelHeader)}</th>${t.columns
        .map((c) => `<th${c.width ? ` style="width:${c.width};"` : ''}>${esc(c.label)}</th>`)
        .join('')}</tr>`;
      return `${t.title ? `<p class="pb-section">${esc(t.title)}</p>` : ''}<table class="pb-table"><thead>${head}</thead><tbody>${rows}</tbody></table>`;
    })
    .join('');

  const trailingHtml = def.trailingFields
    .map(
      (f) =>
        `<p class="pb-section">${esc(f.label)}</p><p class="pb-p">${v(f.key).replace(/\n/g, '<br/>') || '&nbsp;'}</p>`
    )
    .join('');

  const signersHtml =
    def.signers.length > 0
      ? `<table class="pb-sigtable" style="margin-top:18px;"><tr>${def.signers
          .map((s) => `<td>${esc(s.heading)}</td>`)
          .join('')}</tr><tr>${def.signers
          .map(
            (s) =>
              `<td><div class="pb-sigspace"></div><p class="pb-signame">${v(s.key) || '&nbsp;'}</p><p class="pb-p">(${esc(s.role)})</p></td>`
          )
          .join('')}</tr></table>`
      : '';

  const notesHtml = (def.notes ?? [])
    .map((n) => `<p class="pb-note">${esc(n)}</p>`)
    .join('');

  const htmlOpen = forWord
    ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">`
    : `<!doctype html>\n<html lang="id">`;

  return `${htmlOpen}
<head><meta charset="utf-8" /><title>${esc(def.title)}</title><style>${pageCss}${CSS}</style></head>
<body><div class="Section1">
${headHtml(logoSrc)}
<p class="pb-title">${esc(def.title)}</p>
${def.intro ? `<p class="pb-intro">${esc(def.intro)}</p>` : ''}
${documentNumber ? `<p class="pb-docno">Nomor Dokumen: ${esc(documentNumber)}</p>` : ''}
${fieldsHtml}
${def.warning ? `<div class="pb-warning">${esc(def.warning)}</div>` : ''}
${tablesHtml}
${multiHtml}
${trailingHtml}
${notesHtml}
${signersHtml}
${exportSigHtml(signatures)}
<p class="pb-code">${esc(def.formCode)}</p>
</div></body></html>`;
}

export function buildEmergencyCallLiftMarkup(
  payload: EmergencyCallLiftPayload,
  documentNumber: string,
  logoSrc: string | null | undefined,
  signatures?: PascaExportSignatures,
  forWord = false,
  stagedSignatures?: {
    unitHead?: { name: string; title: string; signedAt: string; signatureDataUrl?: string } | null;
    kadept?: { name: string; title: string; signedAt: string; signatureDataUrl?: string } | null;
  }
): string {
  const unit = getEmergencyCallLiftUnit(payload.unitId);
  const pageCss = forWord
    ? `@page Section1 { size: 21.0cm 29.7cm; mso-page-orientation: portrait; margin: 1.2cm; } div.Section1 { page: Section1; }`
    : `@page { size: A4 portrait; margin: 12mm; }`;
  const htmlOpen = forWord
    ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">`
    : `<!doctype html>\n<html lang="id">`;

  let no = 0;
  const rows = EMERGENCY_CALL_LIFT_GROUPS.map((g) => {
    const groupRow = `<tr class="pb-group"><td colspan="5">${esc(g.title)}</td></tr>`;
    const itemRows = g.items
      .map((item) => {
        no += 1;
        const ans = payload.items.find((i) => i.id === item.id);
        return `<tr><td class="pb-no">${no}</td><td><b>${esc(item.label)}</b>${
          item.kriteria ? `<br/><span style="font-size:8pt;color:#334155;">${esc(item.kriteria)}</span>` : ''
        }</td><td class="pb-center" style="width:9%;">${ans?.penilaian === 'Sesuai' ? '☑' : '☐'}</td><td class="pb-center" style="width:9%;">${ans?.penilaian === 'Tidak' ? '☑' : '☐'}</td><td style="width:24%;">${esc(ans?.keterangan ?? '')}</td></tr>`;
      })
      .join('');
    return groupRow + itemRows;
  }).join('');

  const stagedHtml = stagedSignatures
    ? `<table class="pb-sigtable" style="margin-top:14px;"><tr><td>Tanda Tangan Unit Head</td><td>Tanda Tangan Kadept</td><td>Status Penandatanganan</td></tr><tr>${[
        stagedSignatures.unitHead,
        stagedSignatures.kadept,
      ]
        .map((s) =>
          s
            ? `<td>${s.signatureDataUrl ? `<img src="${s.signatureDataUrl}" style="width:170px;height:54px;object-fit:contain;" />` : '<div class="pb-sigspace"></div>'}<p class="pb-signame">${esc(s.name)}</p><p class="pb-p">${esc(s.title)}<br/>${esc(s.signedAt)}</p></td>`
            : '<td><div class="pb-sigspace"></div><p class="pb-p">Menunggu tanda tangan</p></td>'
        )
        .join('')}<td>${
        stagedSignatures.kadept
          ? 'Tuntas'
          : stagedSignatures.unitHead
            ? 'Menunggu Kadept'
            : 'Menunggu Unit Head'
      }</td></tr></table>`
    : '';

  return `${htmlOpen}
<head><meta charset="utf-8" /><title>Ceklist Pemeriksaan Emergency Call Lift</title><style>${pageCss}${CSS}
  .ecl-kicker { font-size:9pt; letter-spacing:1px; color:#334155; margin:0; }
  .ecl-title { font-size:17pt; font-weight:bold; margin:2px 0; }
  .ecl-sub { font-size:9pt; color:#334155; margin:0 0 10px 0; }
  .ecl-head th { background:#0b3a5c; color:#fff; }
</style></head>
<body><div class="Section1">
${headHtml(logoSrc)}
<p class="ecl-kicker">FORMULIR INSPEKSI KESELAMATAN FASILITAS RUMAH SAKIT</p>
<p class="ecl-title">Ceklist Pemeriksaan Emergency Call Lift</p>
<p class="ecl-sub">Pemeriksaan Rutin Sistem Interkom Darurat, Alarm Lokal, dan Koneksi Ruang Fire Command Center (FCC)</p>
${documentNumber ? `<p class="pb-p">Nomor Dokumen: ${esc(documentNumber)} · Periode: ${esc(payload.periode)}${payload.correctionReason ? ` · Terisi via Koreksi Admin: ${esc(payload.correctionReason)}` : ''}</p>` : ''}
<table class="pb-fields">
<tr><td class="pb-flabel">Tanggal / Waktu</td><td>${esc(payload.tanggalWaktu)}</td><td class="pb-flabel">Kode / No. Unit Lift</td><td>${esc(payload.kodeUnit)} (${esc(unit.nama)})</td></tr>
<tr><td class="pb-flabel">Gedung / Lokasi</td><td>${esc(payload.gedungLokasi)}</td><td class="pb-flabel">Petugas Pemeriksa</td><td>${esc(payload.petugasPemeriksa)}</td></tr>
<tr><td class="pb-flabel">Jenis Lift</td><td>${esc(payload.jenisLift)}</td><td class="pb-flabel">Petugas FCC Penerima</td><td>${esc(payload.petugasFcc)}</td></tr>
</table>
<table class="pb-table ecl-head"><thead><tr><th class="pb-no">No</th><th>Item Pemeriksaan &amp; Kriteria</th><th>Sesuai</th><th>Tidak</th><th>Keterangan / Tindak Lanjut</th></tr></thead><tbody>${rows}</tbody></table>
<p class="pb-section">Catatan Temuan &amp; Tindak Lanjut (No. Tiket / Work Order)</p>
<p class="pb-p">${esc(payload.catatanTemuan).replace(/\n/g, '<br/>') || '&nbsp;'}</p>
<p class="pb-note">${esc(EMERGENCY_CALL_LIFT_FREQUENCY_NOTE)}</p>
<table class="pb-sigtable" style="margin-top:18px;"><tr><td>Diperiksa Oleh (Teknisi / K3)</td><td>Dikonfirmasi Oleh (Petugas FCC)</td><td>Mengetahui (Kepala Bagian / K3RS)</td></tr>
<tr><td><div class="pb-sigspace"></div><p class="pb-signame">${esc(payload.petugasPemeriksa) || '&nbsp;'}</p></td><td><div class="pb-sigspace"></div><p class="pb-signame">${esc(payload.petugasFcc) || '&nbsp;'}</p></td><td><div class="pb-sigspace"></div><p class="pb-signame">&nbsp;</p></td></tr></table>
${stagedHtml}
${exportSigHtml(signatures)}
<p class="pb-code">Ceklist Pemeriksaan Emergency Call Lift Rumah Sakit</p>
</div></body></html>`;
}
