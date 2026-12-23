import { getWorkPermitFormDef } from '../data/workPermitForms';
import type { WorkPermitFormPayload } from '../types/hse';
import { EMBEDDED_K3_LOGO, EMBEDDED_MAYAPADA_LOGO_LIGHT } from './embeddedAssets';

/**
 * Markup export tiga formulir izin kerja mengikuti dokumen unggahan
 * pengguna: kop logo Mayapada kiri + logo K3 kanan, judul tengah,
 * tabel bergaris hitam, kotak centang, kode formulir di kiri bawah
 * tiap halaman, kotak/baris penandatangan seperti formulirnya.
 */

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface WorkPermitExportSignatures {
  exporter?: { name: string; title?: string; signedAt: string; signatureDataUrl?: string } | null;
  verifier?: { name: string; title?: string; signedAt: string; signatureDataUrl?: string } | null;
}

function exportSigHtml(sigs?: WorkPermitExportSignatures): string {
  const entries: { role: string; sig: NonNullable<WorkPermitExportSignatures['exporter']> }[] = [];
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

export function buildWorkPermitFormMarkup(
  payload: WorkPermitFormPayload,
  documentNumber: string,
  logoSrc: string | null | undefined,
  signatures?: WorkPermitExportSignatures,
  forWord = false,
  fragment = false
): string {
  const def = getWorkPermitFormDef(payload.kind);
  const logo = logoSrc || EMBEDDED_MAYAPADA_LOGO_LIGHT;
  const v = (key: string) => esc(payload.values[key] ?? '');
  const head = `<table class="wp-head"><tr><td style="width:22%;"><img src="${esc(logo)}" alt="Mayapada Hospital" style="height:34px;width:auto;max-width:150px;object-fit:contain;display:block;" /></td><td></td><td style="width:12%;text-align:right;"><img src="${EMBEDDED_K3_LOGO}" alt="Logo K3" style="height:38px;width:38px;object-fit:contain;" /></td></tr></table>`;
  const codeLine = `<p class="wp-code">${def.formCode}</p>`;
  const docNo = documentNumber
    ? `<p class="wp-docno">Nomor Dokumen: ${esc(documentNumber)}</p>`
    : '';

  const multiHtml = (key: string) => {
    const m = def.multi.find((x) => x.key === key);
    if (!m) return '';
    const sel = payload.selected[key] ?? [];
    const opts = m.options
      .map((o) => `${sel.includes(o) ? '☑' : '☐'} ${esc(o)}`)
      .join('&nbsp;&nbsp;&nbsp;');
    const other = m.otherKey
      ? `&nbsp;&nbsp;&nbsp;${payload.values[m.otherKey] ? '☑' : '☐'} ${esc(payload.values[m.otherKey] ?? '') || '……………'}`
      : '';
    return `<p class="wp-p"><b>${esc(m.label)}</b><br/>${opts}${other}</p>`;
  };

  const checkGroupHtml = (groupId: string) => {
    const g = def.checkGroups.find((x) => x.id === groupId);
    if (!g) return '';
    if (g.mode === 'ya-tidak') {
      const rows = g.items
        .map((item, idx) => {
          const ans = payload.checks[`${g.id}-${idx}`] ?? '';
          return `<tr><td class="wp-no">${idx + 1}.</td><td>${esc(item)}</td><td class="wp-yn">${ans === 'Ya' ? '☑' : '☐'}</td><td class="wp-yn">${ans === 'Tidak' ? '☑' : '☐'}</td></tr>`;
        })
        .join('');
      return `<p class="wp-group">${esc(g.title)}</p><table class="wp-check"><thead><tr><th class="wp-no">NO</th><th>ITEM CHECK</th><th class="wp-yn">YA</th><th class="wp-yn">TIDAK (N/A)</th></tr></thead><tbody>${rows}</tbody></table>`;
    }
    const sel = payload.selected[g.id] ?? [];
    const rows = g.items
      .map((item) => `<p class="wp-checkitem">${sel.includes(item) ? '☑' : '☐'} ${esc(item)}</p>`)
      .join('');
    return `<p class="wp-group">${esc(g.title)}</p>${rows}`;
  };

  const signerLine = (key: string) => {
    const s = def.signers.find((x) => x.key === key);
    if (!s) return '';
    const extra = s.extraKey
      ? `<br/>${esc(s.extraLabel ?? '')}: ${v(s.extraKey)}`
      : '';
    return `<p class="wp-sig"><span class="wp-underline">TANDA TANGAN</span> ${v(key)}<br/><span class="wp-sigrole">${esc(s.role)}</span>${extra}</p>`;
  };

  let body = '';
  if (payload.kind === 'hot') {
    body = `
  ${head}
  <table class="wp-box"><tr><td colspan="2"><p class="wp-title">${def.title}</p><p class="wp-p">${esc(def.intro ?? '')}</p>${docNo}</td></tr>
  <tr><td class="wp-col">
    ${(def.instructions ?? []).slice(0, 4).map((t) => `<p class="wp-p">${esc(t)}</p>`).join('')}
    <p class="wp-p">TANGGAL: ${v('tanggal')}&nbsp;&nbsp;&nbsp;W/O. PO No: ${v('woPoNo')}</p>
    <p class="wp-p">LOKASI/TEMPAT:<br/>PELAKSANAAN PEKERJAAN:<br/>${v('lokasi')}<br/>Lampirkan Gambar, Jika Ada</p>
    ${multiHtml('jenisPekerjaan')}
    <p class="wp-p">NAMA PEKERJAAN: ${v('namaPekerjaan')}<br/>MELAKUKAN PEKERJAAN: ${v('melakukanPekerjaan')}<br/>HOT WORKS</p>
    <p class="wp-p">Lokasi Pekerjaan yang dimaksud sudah diperiksa. Semua item check (lihat sebelah) sudah dilaksanakan untuk mencegah terjadinya Kebakaran. Dengan ini IZIN DIKELUARKAN untuk Pekerjaan ini.</p>
    ${['ttdSiteManager', 'ttdFacilityMaintenance', 'ttdHso', 'ttdSecurity', 'ttdKadeptFms'].map(signerLine).join('')}
    <p class="wp-p">PEKERJAAN DIMULAI<br/>TGL ${v('mulaiTanggal')} WAKTU ${v('mulaiWaktu')} AM/PM<br/>TGL ${v('selesaiTanggal')} WAKTU ${v('selesaiWaktu')} AM/PM</p>
  </td><td class="wp-col">
    <p class="wp-p">${esc((def.instructions ?? [])[4] ?? '')}</p>
    ${checkGroupHtml('hot-checklist')}
    ${checkGroupHtml('hot-area-12m')}
    ${checkGroupHtml('hot-dinding')}
    ${checkGroupHtml('hot-confined')}
  </td></tr></table>
  ${codeLine}
  <div style="page-break-before:always;break-before:page;">${head}
  <table class="wp-box"><tr><td class="wp-col">
    <p class="wp-group">HOSPITAL SAFETY OFFICER SIGN OFF</p>
    <p class="wp-p"><b>Dengan ini Saya informasikan bahwa, Area Pekerjaan dan Area yang berseberangan tempat dimana Pekerjaan Hot Works dilakukan telah bebas dari Api serta percikan bunga api yang berpotensi menimbulkan kebakaran.</b></p>
    ${signerLine('ttdSupervisorPelaksana')}
    <p class="wp-p"><b>INSPEKSI ULANG (AKHIR PEKERJAAN)<br/>(Inspeksi harus dilakukan 1 &amp; 4 jam setelah Pekerjaan Selesai)</b><br/>Area Pekerjaan diperiksa ${v('inspeksiUlangJam')} jam setelah Pekerjaan Selesai dan dinyatakan aman dan bebas dari panas/percikanatau hal-hal yang dapat memicu terjadinya kebakaran.</p>
    ${signerLine('ttdFmInspeksi')}
    ${signerLine('ttdSecurityInspeksi')}
  </td><td class="wp-col">
    ${checkGroupHtml('hot-monitoring')}
    <p class="wp-group">ASPEK LAINNYA (tuliskan)</p>
    <p class="wp-p wp-lines">${v('aspekLainnya')}</p>
    <p class="wp-p">${esc((def.notes ?? []).join(' '))}</p>
  </td></tr></table>
  ${codeLine}</div>`;
  } else if (payload.kind === 'umum') {
    const sigBox = (keys: string[]) =>
      `<table class="wp-sigbox"><tr>${keys
        .map((key) => {
          const s = def.signers.find((x) => x.key === key);
          if (!s) return '';
          return `<td><div class="wp-sigspace"></div><p class="wp-p">${v(key)}</p><p class="wp-sigrole">${esc(s.role.replace(/ \((Pemohon|Mengetahui|Persetujuan)\)$/, ''))}</p>${
            s.extraKey ? `<p class="wp-p">${esc(s.extraLabel ?? '')}: ${v(s.extraKey)}</p>` : ''
          }</td>`;
        })
        .join('')}</tr></table>`;
    body = `
  ${head}
  <p class="wp-title">${def.title}</p>
  ${docNo}
  ${multiHtml('jenisPekerjaan')}
  <p class="wp-p">Tanggal&nbsp;&nbsp;&nbsp;: ${v('tanggal')}</p>
  <p class="wp-p">Pemohon&nbsp;&nbsp;: ${v('pemohon')}</p>
  <p class="wp-p">Deskripsi pekerjaan :<br/><span class="wp-lines">${v('deskripsiPekerjaan')}</span></p>
  ${multiHtml('bahaya')}
  ${multiHtml('apd')}
  <p class="wp-p"><b>Izin kerja berlaku</b><br/>Dari&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: Tgl ${v('berlakuDariTanggal')} Jam ${v('berlakuDariJam')}<br/>Sampai&nbsp;: Tgl ${v('berlakuSampaiTanggal')} Jam ${v('berlakuSampaiJam')}</p>
  <p class="wp-p"><b>Pemohon</b>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<b>Mengetahui</b></p>
  ${sigBox(['ttdPic', 'ttdPelaksana', 'ttdSecurity'])}
  <p class="wp-p"><b>Persetujuan</b></p>
  ${sigBox(['ttdUser', 'ttdK3', 'ttdFms', 'ttdHospitalDirector'])}
  ${(def.notes ?? []).map((n) => `<p class="wp-note">${esc(n)}</p>`).join('')}
  ${codeLine}`;
  } else {
    const pekerja = [1, 2, 3, 4, 5, 6]
      .map((n) => {
        const trained = (payload.selected['trainingPekerja'] ?? []).includes(`Pekerja ${n} Sudah`);
        const filled = Boolean(payload.values[`pekerja${n}`]);
        return `<p class="wp-p">${v(`pekerja${n}`) || '________________________'} sudah ditraining? ${trained ? '☑' : '☐'} Sudah ${filled && !trained ? '☑' : '☐'} Belum</p>`;
      })
      .join('');
    body = `
  ${head}
  <table class="wp-box"><tr><td><p class="wp-title">${def.title}</p><p class="wp-p" style="text-align:center;">${esc(def.intro ?? '')}</p>${docNo}</td></tr>
  <tr><td><p class="wp-p"><b>Lokasi/Area Pekerjaan di ketinggian</b><br/><span class="wp-lines">${v('lokasi')}</span></p></td></tr>
  <tr><td><p class="wp-p"><b>Nama Pekerja yang ditugaskan untuk Pekerjaan ini (harus sudah ditraining bekerja di ketinggian)</b></p>${pekerja}</td></tr>
  <tr><td><p class="wp-p">Nama Kontraktor ${v('namaKontraktor')}&nbsp;&nbsp;&nbsp;Telepon/Pos ${v('teleponPos')}<br/>Alamat Perusahaan ${v('alamatPerusahaan')}&nbsp;&nbsp;&nbsp;Site Manager ${v('siteManager')}<br/>Mobile/HP ${v('mobileHp')}</p></td></tr>
  <tr><td><p class="wp-p"><b>Deskripsi Pekerjaan<br/>yang akan dilaksanakan</b><br/><span class="wp-lines">${v('deskripsiPekerjaan')}</span></p></td></tr>
  <tr><td><table class="wp-inner"><tr><td class="wp-col">
    ${checkGroupHtml('height-listrik')}
    ${checkGroupHtml('height-tangga')}
    ${checkGroupHtml('height-ppe')}
    <p class="wp-p">${v('ppeLainnya')}</p>
  </td><td class="wp-col">
    ${checkGroupHtml('height-alat-lain')}
    ${checkGroupHtml('height-precaution')}
    <p class="wp-note">${esc((def.notes ?? [])[1] ?? '')}</p>
    <p class="wp-p">A) ${v('peringatanKhususA')}<br/>B) ${v('peringatanKhususB')}<br/>C) ${v('peringatanKhususC')}<br/>D) ${v('peringatanKhususD')}</p>
  </td></tr></table></td></tr>
  <tr><td><p class="wp-group">PERSETUJUAN (AUTHORISTION)</p><p class="wp-note">${esc((def.notes ?? [])[0] ?? '')}</p>
  <p class="wp-p">Supervisor/Site Engineer (Kontraktor) ${v('ttdSupervisor')}&nbsp;&nbsp;&nbsp;Hospital Safety Officer (HSO) ${v('ttdHso')}</p></td></tr></table>
  ${codeLine}
  <div style="page-break-before:always;break-before:page;">${head}
  <table class="wp-box"><tr><td>
    <p class="wp-p">Facility Maintenance ${v('ttdFacilityMaintenance')}&nbsp;&nbsp;&nbsp;Security ${v('ttdSecurity')}</p>
    <p class="wp-p">Izin ini berlaku dari Tanggal ${v('berlakuDariTanggal')} s/d tanggal ${v('berlakuSampaiTanggal')} Pukul ${v('berlakuPukul')} WIB</p>
  </td></tr>
  <tr><td><p class="wp-group">PENUTUPAN IZIN KERJA</p>
    <p class="wp-p">Kontraktor<br/>Nama ${v('penutupanKontraktorNama')}&nbsp;&nbsp;&nbsp;Tanda tangan&nbsp;&nbsp;&nbsp;Tanggal/Jam ${v('penutupanKontraktorTanggalJam')}</p>
    <p class="wp-p">Facility Maintenance<br/>Nama ${v('penutupanFmNama')}&nbsp;&nbsp;&nbsp;Tanda tangan&nbsp;&nbsp;&nbsp;Tanggal/Jam ${v('penutupanFmTanggalJam')}</p>
  </td></tr></table>
  ${codeLine}</div>`;
  }

  const style = `<style>
  @page { size:A4; margin:10mm; }
  @media print { body { margin:0 !important; } .wp-sheet { width:100%; } }
  body { font-family: 'Times New Roman', Times, serif; color:#000; margin:${forWord ? '0' : '24px'}; font-size:8.5pt; line-height:1.15; background:#fff; }
  .wp-sheet { width:92%; margin:0 auto; }
  .wp-head { width:100%; border-collapse:collapse; } .wp-head td { padding:0; vertical-align:middle; }
  .wp-title { text-align:center; font-size:14pt; font-weight:bold; margin:2px 0 6px 0; }
  .wp-docno { font-size:9pt; margin:2px 0; }
  .wp-box { width:100%; border-collapse:collapse; border:1.5px solid #000; }
  .wp-box > tbody > tr > td, .wp-box > tr > td { border:1px solid #000; padding:6px 8px; vertical-align:top; }
  .wp-inner { width:100%; border-collapse:collapse; } .wp-inner td { vertical-align:top; padding:0 6px; }
  .wp-col { width:50%; }
  .wp-p { margin:4px 0; white-space:pre-line; }
  .wp-group { font-weight:bold; text-align:center; margin:6px 0 3px 0; font-size:9pt; }
  .wp-check { width:100%; border-collapse:collapse; }
  .wp-check th, .wp-check td { padding:2px 3px; vertical-align:top; }
  .wp-check .wp-no { width:7%; } .wp-check .wp-yn { width:11%; text-align:center; }
  .wp-checkitem { margin:3px 0 3px 12px; text-indent:-12px; }
  .wp-sig { margin:14px 0 4px 0; } .wp-underline { text-decoration:underline; }
  .wp-sigrole { font-size:9pt; }
  .wp-sigbox { width:100%; border-collapse:collapse; border:1px solid #000; margin:4px 0 10px 0; }
  .wp-sigbox td { border:1px solid #000; padding:6px 8px; vertical-align:bottom; }
  .wp-sigspace { height:64px; }
  .wp-lines { display:block; min-height:36px; border-bottom:1px dotted #666; white-space:pre-line; }
  .wp-note { font-size:8.5pt; font-style:italic; margin:3px 0; }
  .wp-code { font-size:9pt; margin:6px 0 0 0; }
</style>`;

  if (fragment) return `${style}<div class="wp-sheet">${body}${exportSigHtml(signatures)}</div>`;
  const htmlOpen = forWord
    ? '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">'
    : '<!doctype html>\n<html lang="id">';
  return `${htmlOpen}\n<head>\n<meta charset="utf-8" />\n<title>${esc(def.title)} — Mayapada Hospital Kuningan (MHKN)</title>\n${style}\n</head>\n<body>\n<div class="Section1 wp-sheet">${body}${exportSigHtml(signatures)}</div>\n</body>\n</html>`;
}
