import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  STANDARD_KOTAK_K3_ITEMS,
  createInitialKotakK3Seed,
  summarizeKotakK3Equipment,
} from '../data/kotakK3Seed';
import { buildKotakK3InventoryReport, buildKotakK3RekapReport } from './exportHelpers';

describe('Kotak K3 Official MHKN Inventory Seed & Reports (PDF Spec)', () => {
  it('seeds all 17 official Kotak K3 units with exact PDF items, quantities, and Box K3 Central', () => {
    const units = createInitialKotakK3Seed();
    assert.equal(units.length, 17);

    const uniqueNumbers = new Set(units.map((u) => u.nomor));
    assert.equal(uniqueNumbers.size, 17);

    assert.equal(STANDARD_KOTAK_K3_ITEMS.length, 5);

    const byNomor = new Map(units.map((u) => [u.nomor, u]));

    const central = byNomor.get('KK3-B-01');
    assert.ok(central);
    assert.equal(central.jenisBox, 'BOX K3 CENTRAL');
    assert.equal(central.lantai, 'BASEMENT');
    assert.equal(central.posisi, 'POSKO SECURITY');
    assert.equal(central.items.length, 13);
    assert.equal(
      central.items.reduce((sum, it) => sum + it.jumlah, 0),
      21
    );

    const lantai1 = byNomor.get('KK3-L1-03');
    assert.ok(lantai1);
    assert.equal(lantai1.items.length, 4);

    const bk14 = byNomor.get('KK3-BK-14');
    assert.ok(bk14);
    assert.equal(bk14.lantai, 'BINAKARSA LT 15');
    const fb14 = bk14.items.find((it) => it.jenisAlat === 'SELIMUT API');
    assert.equal(fb14?.jumlah, 0);
    assert.equal(fb14?.keterangan, 'KOSONG');

    const komposter = byNomor.get('KK3-L10-17');
    assert.ok(komposter);
    assert.equal(komposter.posisi, 'AREA KOMPOSTER');
    assert.equal(komposter.items.length, 4);
    assert.equal(
      komposter.items.reduce((sum, it) => sum + it.jumlah, 0),
      12
    );
  });

  it('summarizes total equipment quantities accurately across all 17 PDF boxes', () => {
    const units = createInitialKotakK3Seed();
    const summary = summarizeKotakK3Equipment(units);

    assert.equal(summary.length, 20);
    const byName = new Map(summary.map((s) => [s.jenisAlat, s]));
    assert.equal(byName.get('MASKER RESPIRATOR')?.totalJumlah, 16);
    assert.equal(byName.get('HELM KESELAMATAN')?.totalJumlah, 70);
    assert.equal(byName.get('KAMPAK')?.totalJumlah, 12);
    assert.equal(byName.get('SENTER BESAR')?.totalJumlah, 14);
    assert.equal(byName.get('SELIMUT API')?.totalJumlah, 9);
    assert.equal(byName.get('SELIMUT API')?.issueCount, 1);
    assert.equal(byName.get('AXIAL FAN')?.totalJumlah, 1);
    assert.equal(byName.get('FLEXIBLE HOSE EXHAUST')?.totalJumlah, 1);
    assert.equal(byName.get('BREATHING APPARATUS SET')?.totalJumlah, 2);
    assert.equal(byName.get('EAR MUFF')?.totalJumlah, 4);
    assert.equal(byName.get('SARUNG TANGAN LATEX')?.totalJumlah, 5);
    assert.equal(byName.get('APRON PLASTIK')?.totalJumlah, 3);
    assert.equal(byName.get('MASKER')?.totalJumlah, 3);
    assert.equal(byName.get('SARUNG HANDGLOVE')?.totalJumlah, 3);
    assert.equal(
      summary.reduce((sum, row) => sum + row.totalJumlah, 0),
      155
    );
  });

  it('builds inventory and rekap reports with Unit Head HSE & Kadep FMSGA signatories', () => {
    const units = createInitialKotakK3Seed();
    const invReport = buildKotakK3InventoryReport(units, {
      floorLabel: 'Semua Lantai',
      preparedBy: 'Dedi Handoko',
    });
    assert.deepEqual(invReport.headers, [
      'NO',
      'LANTAI',
      'POSISI',
      'JENIS ALAT',
      'JENIS BOX',
      'KET',
      'JUMLAH',
      'NOMOR',
    ]);
    assert.equal(invReport.rows.length, 81);
    assert.equal(invReport.signatories?.[0]?.role, 'Unit Head HSE');
    assert.equal(invReport.signatories?.[1]?.role, 'Kadep FMSGA');

    const rekapReport = buildKotakK3RekapReport(units, 'Dedi Handoko');
    assert.equal(rekapReport.rows.length, 21); // 20 equipment types + TOTAL row
    assert.equal(rekapReport.rows[rekapReport.rows.length - 1][0], 'TOTAL');
    assert.equal(rekapReport.signatories?.[0]?.role, 'Unit Head HSE');
  });
});
