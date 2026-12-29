import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSeedPayload } from '../data/seedData';
import { extractCodeFromQrPayload, resolveEquipmentFromQr } from '../data/equipmentCatalog';
import { runGlobalSearch } from './globalSearch';

test('runGlobalSearch finds incidents, employee/PIC records, and HSE modules by keyword', () => {
  const { records, incidents } = createInitialSeedPayload();

  // Employee / victim name search
  const meylineRes = runGlobalSearch(records, incidents, { query: 'Meyline' });
  assert.ok(meylineRes.incidents.some((i) => i.code === 'NSI-MHKN-2026-009'));

  // Module & record search
  const pcraRes = runGlobalSearch(records, incidents, { query: 'PCRA' });
  assert.ok(pcraRes.modules.some((m) => m.id === 'k3_konstruksi_renovasi'));
  assert.ok(pcraRes.records.length >= 3);
});

test('runGlobalSearch filters accurately by date and status', () => {
  const { records, incidents } = createInitialSeedPayload();

  const byIncidentDate = runGlobalSearch(records, incidents, { query: '', dateFilter: '2026-11-07' });
  assert.ok(byIncidentDate.incidents.some((i) => i.code === 'NSI-MHKN-2026-009'));

  const byRecordDate = runGlobalSearch(records, incidents, { query: '', dateFilter: '2026-11-26' });
  assert.ok(byRecordDate.records.some((r) => r.code === 'IPAL-2026-1126'));

  const overdue = runGlobalSearch(records, incidents, { query: '', statusFilter: 'Terlambat' });
  assert.equal(overdue.records.length, 1);
  assert.equal(overdue.records[0].code, 'P2K3-RPT-2026-11');

  const combined = runGlobalSearch(records, incidents, {
    query: 'Agus',
    statusFilter: 'Menunggu Verifikasi',
  });
  assert.ok(combined.records.length >= 2);
  assert.ok(combined.records.every((r) => r.status === 'Menunggu Verifikasi'));
});

test('extractCodeFromQrPayload parses plain codes, URLs, and JSON QR payloads', () => {
  assert.equal(extractCodeFromQrPayload('mhkn-apar-l1-014'), 'MHKN-APAR-L1-014');
  assert.equal(
    extractCodeFromQrPayload('https://hse.mayapadahospital.com/asset/MHKN-SPK-LAB-02'),
    'MHKN-SPK-LAB-02'
  );
  assert.equal(
    extractCodeFromQrPayload('https://hse.mayapadahospital.com/scan?code=MHKN-IPAL-OUT-01'),
    'MHKN-IPAL-OUT-01'
  );
  assert.equal(
    extractCodeFromQrPayload('{"qrCode":"MHKN-P3K-B2-018","unit":"Basement"}'),
    'MHKN-P3K-B2-018'
  );
});

test('resolveEquipmentFromQr pulls matching asset and live maintenance history', () => {
  const { records } = createInitialSeedPayload();

  const apar = resolveEquipmentFromQr('MHKN-APAR-L1-014', records);
  assert.equal(apar.matched, true);
  assert.equal(apar.asset?.moduleId, 'k3_proteksi_kebakaran');
  assert.ok(apar.maintenanceHistory.length >= 2);

  const ipal = resolveEquipmentFromQr('https://hse.mayapada.id/asset/MHKN-IPAL-OUT-01', records);
  assert.equal(ipal.matched, true);
  assert.equal(ipal.asset?.moduleId, 'ling_air_limbah');
  assert.ok(ipal.maintenanceHistory.some((r) => r.code === 'IPAL-2026-1126'));

  const unknown = resolveEquipmentFromQr('UNKNOWN-999', records);
  assert.equal(unknown.matched, false);
  assert.equal(unknown.asset, null);
});

test('runGlobalSearch P2K3 (Komite K3) alias finds legacy P2K3 records', () => {
  const { records, incidents } = createInitialSeedPayload();
  // Data lama hanya bertuliskan 'P2K3' (mis. kode P2K3-RPT-2026-11)
  // tetap ditemukan dengan label baru maupun 'Komite K3'.
  for (const query of ['P2K3 (Komite K3)', 'Komite K3', 'P2K3']) {
    const res = runGlobalSearch(records, incidents, { query });
    assert.ok(
      res.records.some((r) => r.code === 'P2K3-RPT-2026-11') ||
        res.modules.some((m) => m.id === 'k3_laporan_p2k3'),
      `query ${query} menemukan data P2K3 lama`
    );
  }
});
