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

const PB2_CSS = `
  .pb2-sheet { font-family: Arial, Helvetica, sans-serif; color:#000; font-size:8.5pt; text-align:left; }
  body { font-family: Arial, Helvetica, sans-serif; color:#000; margin:0; font-size:8.5pt; }
  table { border-collapse:collapse; width:100%; }
  .pb2-kop td { border:none; padding:0; vertical-align:middle; }
  .pb2-title { text-align:center; font-weight:bold; font-size:11.5pt; line-height:1.25; }
  .pb2-intro { font-size:8pt; font-style:italic; margin:4px 0 6px 0; }
  .pb2-band { border:1px solid #000; background:#d9e2ec; text-align:center; font-weight:bold; font-size:8.5pt; padding:3px 6px; margin:6px 0 0 0; }
  .pb2-meta { font-size:8pt; text-align:right; margin:2px 0 4px 0; }
  .pb2-warning { border:1px solid #b45309; background:#fef9e7; color:#b91c1c; font-style:italic; padding:4px 7px; font-size:7.5pt; margin:6px 0; }
  .pb2-fields { margin-top:6px; }
  .pb2-fields td { border:1px solid #000; padding:2px 5px; vertical-align:top; font-size:8.5pt; }
  .pb2-flabel { font-weight:bold; width:38%; }
  .pb2-pairlabel { font-weight:bold; width:17%; }
  .pb2-pairvalue { width:33%; }
  .pb2-section td { background:#cfe0ef; font-weight:bold; font-size:8.5pt; }
  .pb2-tall td { height:26px; }
  .pb2-table { margin:0 0 4px 0; }
  .pb2-table th, .pb2-table td { border:1px solid #000; padding:2px 4px; vertical-align:top; font-size:8pt; }
  .pb2-table th { background:#cfe0ef; text-align:center; font-weight:bold; }
  .pb2-group td { background:#dbe7f3; font-weight:bold; }
  .pb2-no { text-align:center; width:4%; }
  .pb2-center { text-align:center; }
  .pb2-boxlabel { font-weight:bold; margin:8px 0 2px 0; font-size:8.5pt; }
  .pb2-box { border:1px solid #000; min-height:34px; padding:4px 6px; white-space:pre-line; }
  .pb2-multi { margin:8px 0 2px 0; font-size:8.5pt; }
  .pb2-note { font-size:8pt; margin:2px 0; }
  .pb2-notebold { font-weight:bold; margin-top:8px; }
  .pb2-code { font-size:8pt; margin-top:12px; }
  .pb2-sigtable { margin-top:16px; }
  .pb2-sigtable td { border:none; padding:2px 12px 2px 0; vertical-align:top; font-size:8.5pt; }
  .pb2-sigspace { height:40px; }
  .pb2-break { page-break-before:always; }
  tr { page-break-inside:avoid; }
`;

function kopHtml(title: string, logoSrc: string | null | undefined): string {
  const logo = logoSrc || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  return `<table class="pb2-kop"><tr><td style="width:23%;"><img src="${esc(logo)}" alt="Mayapada Hospital" style="height:34px;width:auto;max-width:150px;object-fit:contain;display:block;" /></td><td class="pb2-title">${esc(title)}</td><td style="width:11%;text-align:right;"><img src="${EMBEDDED_K3_LOGO}" alt="Logo K3" style="height:38px;width:38px;object-fit:contain;" /></td></tr></table>`;
}

export function buildPascaBencanaFormMarkup(
  payload: PascaBencanaFormPayload,
  documentNumber: string,
  logoSrc: string | null | undefined,
  signatures?: PascaExportSignatures,
  forWord = false,
  fragment = false
): string {
  const def = getPascaBencanaFormDef(payload.kind);
  const v = (key: string) => esc(payload.values[key] ?? '');
  const landscape = def.orientation === 'landscape';
  const margin = landscape ? '9mm' : '10mm';
  const letter = def.pageFormat === 'letter';
  const pageCss = forWord
    ? `@page Section1 { size: ${letter ? (landscape ? '27.94cm 21.59cm' : '21.59cm 27.94cm') : landscape ? '29.7cm 21.0cm' : '21.0cm 29.7cm'}; mso-page-orientation: ${landscape ? 'landscape' : 'portrait'}; margin: 1cm; } div.Section1 { page: Section1; }`
    : `@page { size: ${letter ? 'letter' : 'A4'} ${landscape ? 'landscape' : 'portrait'}; margin: ${margin}; }`;

  const omit = new Set(def.omitFieldsInExport ?? []);
  const visibleFields = def.fields.filter((f) => !omit.has(f.key));
  let fieldsHtml = '';
  if (def.fieldsLayout === 'pairs') {
    const rows: string[] = [];
    for (let i = 0; i < visibleFields.length; i += 2) {
      const a = visibleFields[i];
      const b = visibleFields[i + 1];
      rows.push(
        `<tr><td class="pb2-pairlabel">${esc(a.exportLabel ?? a.label)}</td><td class="pb2-pairvalue">${v(a.key)}</td>${
          b
            ? `<td class="pb2-pairlabel">${esc(b.exportLabel ?? b.label)}</td><td class="pb2-pairvalue">${v(b.key)}</td>`
            : '<td></td><td></td>'
        }</tr>`
      );
    }
    fieldsHtml = `<table class="pb2-fields">${rows.join('')}</table>`;
  } else if (visibleFields.length > 0) {
    fieldsHtml = `<table class="pb2-fields">${visibleFields
      .map(
        (f) =>
          `${f.section ? `<tr class="pb2-section"><td colspan="2">${esc(f.section)}</td></tr>` : ''}<tr${
            f.tall ? ' class="pb2-tall"' : ''
          }><td class="pb2-flabel">${esc(f.exportLabel ?? f.label)}</td><td>${v(f.key).replace(/\n/g, '<br/>')}</td></tr>`
      )
      .join('')}</table>`;
  }

  const omittedMeta = [...omit]
    .filter((k) => (payload.values[k] ?? '').trim())
    .map((k) => {
      const f = def.fields.find((x) => x.key === k);
      return `${esc(f?.label ?? k)}: ${v(k)}`;
    })
    .join(' · ');

  const tablesHtml = def.tables
    .map((t) => {
      const colCount = t.columns.length + 1 + (t.showNo ? 1 : 0) + (t.extraColumn ? 1 : 0);
      let lastGroup = '';
      let groupNo = 0;
      const rows = t.rows
        .map((row, idx) => {
          let groupRow = '';
          if (row.group && row.group !== lastGroup) {
            lastGroup = row.group;
            groupNo = 0;
            const brk = t.breakBeforeGroup === row.group ? ' pb2-break' : '';
            const brkAttr = brk ? ' data-pdf-page-break="1"' : '';
            groupRow = `<tr class="pb2-group${brk}"${brkAttr}><td colspan="${colCount}">${esc(row.group)}</td></tr>`;
          }
          groupNo += 1;
          const cells = t.columns
            .map((c) => {
              const val = payload.values[`${t.id}:${idx}:${c.key}`] ?? '';
              const center = c.type === 'select' || c.type === 'number' ? ' class="pb2-center"' : '';
              return `<td${center}>${esc(val)}</td>`;
            })
            .join('');
          return `${groupRow}<tr>${t.showNo ? `<td class="pb2-no">${groupNo}</td>` : ''}${
            t.extraColumn ? '<td></td>' : ''
          }<td>${esc(row.label)}</td>${cells}</tr>`;
        })
        .join('');
      const head = `<tr>${t.showNo ? '<th class="pb2-no">NO</th>' : ''}${
        t.extraColumn ? `<th style="width:11%;">${esc(t.extraColumn)}</th>` : ''
      }<th${t.labelWidth ? ` style="width:${t.labelWidth};"` : ''}>${esc(t.rowLabelHeader)}</th>${t.columns
        .map((c) => `<th${c.width ? ` style="width:${c.width};"` : ''}>${esc(c.label)}</th>`)
        .join('')}</tr>`;
      const titleRow = t.title
        ? `<tr class="pb2-section"><td colspan="${colCount}">${esc(t.title)}</td></tr>`
        : '';
      return `<table class="pb2-table"><thead>${titleRow}${head}</thead><tbody>${rows}</tbody></table>`;
    })
    .join('');

  const trailingTableFields = def.trailingFields.filter((f) => f.section || f.exportLabel);
  const trailingBoxFields = def.trailingFields.filter((f) => !f.section && !f.exportLabel);
  const trailingTableHtml =
    trailingTableFields.length > 0
      ? `<table class="pb2-fields">${trailingTableFields
          .map(
            (f) =>
              f.exportLabel === ''
                ? `<tr class="pb2-section"><td colspan="2">${esc(f.section ?? f.label)}</td></tr><tr class="pb2-tall"><td colspan="2">${v(f.key).replace(/\n/g, '<br/>')}</td></tr>`
                : `${f.section ? `<tr class="pb2-section"><td colspan="2">${esc(f.section)}</td></tr>` : ''}<tr><td class="pb2-flabel">${esc(
                    f.exportLabel ?? f.label
                  )}</td><td>${v(f.key).replace(/\n/g, '<br/>')}</td></tr>`
          )
          .join('')}</table>`
      : '';
  const trailingBoxHtml = trailingBoxFields
    .map(
      (f) =>
        `<p class="pb2-boxlabel">${esc(f.label)}:</p><div class="pb2-box">${v(f.key).replace(/\n/g, '<br/>')}</div>`
    )
    .join('');

  const multiHtml = def.multi
    .map((m) => {
      const sel = payload.selected[m.key] ?? [];
      const opts = m.options
        .map((o) => `[${sel.includes(o) ? '✓' : ' '}] ${esc(o)}`)
        .join('&nbsp;&nbsp;&nbsp;');
      return `<table class="pb2-kop"><tr><td style="width:38%;font-weight:bold;">${esc(m.label)}:</td><td>${opts}</td></tr></table>`;
    })
    .join('');

  const notesHtml = (def.notes ?? [])
    .map((n) =>
      n.startsWith('Catatan Akhir:')
        ? `<div class="pb2-warning">${esc(n)}</div>`
        : `<p class="pb2-note${n === 'Catatan:' ? ' pb2-notebold' : ''}">${esc(n)}</p>`
    )
    .join('');

  const signersHtml =
    def.signers.length > 0
      ? `<table class="pb2-sigtable"><tr>${def.signers
          .map((s) => `<td>${esc(s.heading)}</td>`)
          .join('')}</tr><tr>${def.signers
          .map(
            (s) =>
              `<td><div class="pb2-sigspace"></div>${v(s.key) ? `<p class="pb2-note"><b>${v(s.key)}</b></p>` : ''}<p class="pb2-note">(${esc(s.role)})</p></td>`
          )
          .join('')}</tr></table>`
      : '';

  const htmlOpen = forWord
    ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">`
    : `<!doctype html>\n<html lang="id">`;

  const bodyInner = `
${kopHtml(def.title, logoSrc)}
${def.intro ? (def.introBand ? `<p class="pb2-band">${esc(def.intro)}</p>` : `<p class="pb2-intro">${esc(def.intro)}</p>`) : ''}
${omittedMeta ? `<p class="pb2-meta">${omittedMeta}</p>` : ''}
${fieldsHtml}
${def.warning ? `<div class="pb2-warning">${esc(def.warning)}</div>` : ''}
${tablesHtml}
${trailingBoxHtml}
${trailingTableHtml}
${multiHtml}
${notesHtml}
${signersHtml}
${exportSigHtml(signatures)}
<p class="pb2-code">${esc(def.formCode)}${documentNumber ? ` &nbsp;·&nbsp; No. Dokumen: ${esc(documentNumber)}` : ''}</p>`;
  if (fragment) {
    return `<style>${PB2_CSS}</style><div class="pb2-sheet">${bodyInner}</div>`;
  }
  return `${htmlOpen}
<head><meta charset="utf-8" /><title>${esc(def.title)}</title><style>${pageCss}${PB2_CSS}</style></head>
<body><div class="Section1">${bodyInner}</div></body></html>`;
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
  },
  fragment = false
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

  const eclCss = `${CSS}
  .ecl-kicker { font-size:9pt; letter-spacing:1px; color:#334155; margin:0; }
  .ecl-title { font-size:17pt; font-weight:bold; margin:2px 0; }
  .ecl-sub { font-size:9pt; color:#334155; margin:0 0 10px 0; }
  .ecl-head th { background:#0b3a5c; color:#fff; }
`;
  const bodyInner = `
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
<p class="pb-code">Ceklist Pemeriksaan Emergency Call Lift Rumah Sakit</p>`;
  if (fragment) {
    const scopedCss = eclCss
      .replace('body {', '.ecl-sheet {')
      .replace('table { border-collapse:collapse; width:100%; }', '.ecl-sheet table { border-collapse:collapse; width:100%; }');
    return `<style>${scopedCss}</style><div class="ecl-sheet">${bodyInner}</div>`;
  }
  return `${htmlOpen}
<head><meta charset="utf-8" /><title>Ceklist Pemeriksaan Emergency Call Lift</title><style>${pageCss}${eclCss}</style></head>
<body><div class="Section1">${bodyInner}
</div></body></html>`;
}
