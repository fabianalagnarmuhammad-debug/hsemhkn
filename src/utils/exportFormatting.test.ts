import assert from 'node:assert/strict';
import test from 'node:test';
import { Packer } from 'docx';
import {
  DEFAULT_REPORT_SIGNATORIES,
  REPORT_VERIFICATION_NOTE_BODY,
  REPORT_VERIFICATION_NOTE_TITLE,
  buildOfficialDocumentMarkup,
  computePdfPageSlices,
  type MeasuredTableBand,
  type PrintableReportData,
} from './exportHelpers';
import { buildGeneralReportDocxDocument } from './wordExportHelpers';

function makeSampleMultiPageReport(rowCount = 45): PrintableReportData {
  return {
    title: 'REKAPITULASI INSPEKSI KESELAMATAN — MAYAPADA HOSPITAL KUNINGAN',
    subtitle: '',
    metaLines: ['Unit : HSE MHKN', `Total Baris : ${rowCount}`],
    generatedAt: '4 Desember 2026',
    preparedBy: 'Admin HSE',
    filenameBase: 'rekap-uji-tabel-mhkn',
    summaryMetrics: [],
    headers: ['NO', 'KODE', 'ITEM', 'LOKASI', 'STATUS'],
    rows: Array.from({ length: rowCount }, (_, idx) => [
      String(idx + 1),
      `HSE-${String(idx + 1).padStart(3, '0')}`,
      `Indikator Keselamatan #${idx + 1}`,
      'Lantai 1',
      'Sesuai',
    ]),
    signatories: DEFAULT_REPORT_SIGNATORIES,
  };
}

test('computePdfPageSlices repeats <thead> on every continuation page and fits within A4 slice height', () => {
  // Layout: Letterhead/title 0..200, Table 200..2600 (thead 200..260, 39 body rows @ 60px each), Signatories 2600..2900
  const maxPageSlicePx = 1000;
  const tableBand: MeasuredTableBand = {
    tableTopPx: 200,
    tableBottomPx: 2600,
    tableLeftPx: 20,
    tableRightPx: 1480,
    theadTopPx: 199,
    theadBottomPx: 260,
  };

  // Safe breaks: tableTop (200), every tbody row bottom (320, 380, ..., 2600), and signatories bottom (2900)
  const safeBreaks: number[] = [200];
  for (let y = 320; y <= 2600; y += 60) {
    safeBreaks.push(y);
  }
  safeBreaks.push(2900);

  const slices = computePdfPageSlices(2900, maxPageSlicePx, safeBreaks, [tableBand]);
  assert.ok(slices.length >= 3, `Expected >= 3 pages, got ${slices.length}`);

  // Page 1 starts at 0 (includes original thead), so repeatedHeader must be undefined, and closingBorder must be present
  assert.equal(slices[0].startY, 0);
  assert.equal(slices[0].repeatedHeader, undefined);
  assert.deepEqual(slices[0].closingBorder, { leftPx: 20, rightPx: 1480 });

  // Continuation pages that begin inside the table body MUST repeat thead
  for (let i = 1; i < slices.length; i++) {
    const s = slices[i];
    assert.equal(s.startY, slices[i - 1].endY, 'Pages must tile continuously with zero overlap or gap');

    const startsInTable = s.startY >= tableBand.theadBottomPx - 2 && s.startY < tableBand.tableBottomPx - 4;
    if (startsInTable) {
      assert.ok(s.repeatedHeader, `Page ${i + 1} starting at ${s.startY} must repeat table header`);
      assert.equal(s.repeatedHeader.theadTopPx, tableBand.theadTopPx);
      assert.equal(s.repeatedHeader.theadHeightPx, tableBand.theadBottomPx - tableBand.theadTopPx);
      const totalPageHeight = s.repeatedHeader.theadHeightPx + (s.endY - s.startY);
      assert.ok(
        totalPageHeight <= maxPageSlicePx,
        `Page ${i + 1} total height ${totalPageHeight} exceeded maxPageSlicePx ${maxPageSlicePx}`
      );
    } else {
      assert.equal(s.repeatedHeader, undefined, 'Non-table trailing page must not repeat table header');
    }
  }

  assert.equal(slices[slices.length - 1].endY, 2900);
});

test('buildOfficialDocumentMarkup renders full grid borders and repeating thead CSS', () => {
  const html = buildOfficialDocumentMarkup(makeSampleMultiPageReport(12), '', undefined, false);
  assert.match(html, /\.data-table thead\s*\{\s*display:\s*table-header-group;\s*\}/);
  assert.match(html, /\.data-table th\s*\{[^}]*border:\s*1px solid #94A3B8;/);
  assert.match(html, /\.data-table td\s*\{[^}]*border:\s*1px solid #94A3B8;/);
});

test('buildGeneralReportDocxDocument emits repeating Word table headers and full 4-side cell/table borders', async () => {
  const report = makeSampleMultiPageReport(15);
  const doc = await buildGeneralReportDocxDocument(report, '', {
    templateStyle: 'lengkap',
    totalRowCount: report.rows.length,
    defaultSignatories: DEFAULT_REPORT_SIGNATORIES,
    verificationTitle: REPORT_VERIFICATION_NOTE_TITLE,
    verificationBody: REPORT_VERIFICATION_NOTE_BODY,
  });

  // Pack to real .docx buffer to ensure OOXML validity
  const buffer = await Packer.toBuffer(doc);
  assert.ok(buffer.byteLength > 2000, 'Expected valid non-empty .docx archive buffer');

  // Inspect serialized docx XML tree for w:tblHeader and full grid borders (including left/right/insideV)
  const serialized = JSON.stringify(doc);
  assert.ok(serialized.includes('w:tblHeader'), 'Word data table header row must declare w:tblHeader');
  assert.ok(serialized.includes('"w:insideV"'), 'Word data table must declare vertical inner grid borders');
  assert.ok(serialized.includes('"w:insideH"'), 'Word data table must declare horizontal inner grid borders');
  assert.ok(serialized.includes('94A3B8'), 'Word data table borders must use visible grid color 94A3B8');
});
