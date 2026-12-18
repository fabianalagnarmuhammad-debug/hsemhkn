import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialApdInventorySeed,
  summarizeApdInventory,
} from '../data/apdInventorySeed';
import {
  formatDocumentSize,
  summarizeFireDrillReports,
} from '../data/fireDrillConfig';
import type { ApdUsageRecord, FireDrillReport } from '../types/hse';
import {
  buildApdInventoryReport,
  buildApdUsageReport,
  buildFireDrillReportsExport,
} from './exportHelpers';

test('official MHKN APD inventory seed matches user Excel verbatim (13 items: 18 PCS + 5 PCK)', () => {
  const seed = createInitialApdInventorySeed();
  const summary = summarizeApdInventory(seed, []);

  assert.equal(seed.length, 13);
  assert.equal(summary.itemTypes, 13);
  assert.equal(summary.totalPcs, 18);
  assert.equal(summary.totalPck, 5);
  assert.equal(summary.totalAllQty, 22);
  assert.equal(summary.layakItems, 13);
  assert.equal(summary.positionCount, 3);

  const posko = seed.filter((i) => i.posisi === 'POSKO SECURITY');
  const fmsga = seed.filter((i) => i.posisi === 'Ruang Admin FMSGA');
  const pompa = seed.filter((i) => i.posisi === 'RUANG POMPA HYDRANT BASEMEN');

  assert.equal(posko.length, 1);
  assert.equal(posko[0].jenis, 'HELM SAFETY MERAH');
  assert.equal(fmsga.length, 10);
  assert.equal(pompa.length, 2);
  assert.deepEqual(
    pompa.map((i) => `${i.displayNo}:${i.jenis}:${i.jumlah}${i.satuan}`),
    ['12:HELM SAFETY PUTIH:1PCS', ':EAR MUFF:1PCS']
  );

  const sarungBintik = seed.find((i) => i.jenis === 'SARUNG TANGAN BINTIK BIASA');
  assert.ok(sarungBintik);
  assert.equal(sarungBintik.jumlah, 5);
  assert.equal(sarungBintik.satuan, 'PCK');
  assert.equal(sarungBintik.jumlahText, '5 PCK ISI 60 PASANG');
  assert.equal(sarungBintik.keterangan, '');
});

test('summarizeApdInventory subtracts active Sedang Dipakai usages while ignoring Dikembalikan and Habis Pakai', () => {
  const seed = createInitialApdInventorySeed();
  const harness = seed.find((i) => i.jenis === 'Full Body Harness')!;
  const kacamata = seed.find((i) => i.jenis === 'KACAMATA SAFETY')!;

  const usages: ApdUsageRecord[] = [
    {
      id: 'u1',
      code: 'APD-USE-2026-001',
      apdItemId: harness.id,
      apdJenis: harness.jenis,
      apdPosisi: harness.posisi,
      jumlah: 1,
      satuan: 'PCS',
      usageType: 'Dipinjam / Pakai Ulang',
      pemakaiNama: 'Agus Prasetyo',
      pemakaiUnit: 'Engineering',
      tanggalPakai: '2026-12-03',
      lokasiPekerjaan: 'Rooftop Chiller',
      keperluan: 'Perawatan Chiller',
      kondisiAwal: 'Baik & Layak Pakai',
      status: 'Sedang Dipakai',
      createdBy: 'Agus Prasetyo',
      createdAt: '2026-12-03T09:00:00.000Z',
      updatedAt: '2026-12-03T09:00:00.000Z',
    },
    {
      id: 'u2',
      code: 'APD-USE-2026-002',
      apdItemId: kacamata.id,
      apdJenis: kacamata.jenis,
      apdPosisi: kacamata.posisi,
      jumlah: 2,
      satuan: 'PCS',
      usageType: 'Dipinjam / Pakai Ulang',
      pemakaiNama: 'Budi Santoso',
      pemakaiUnit: 'FMSGA',
      tanggalPakai: '2026-12-02',
      lokasiPekerjaan: 'Workshop',
      keperluan: 'Gerinda pipa',
      kondisiAwal: 'Baik & Layak Pakai',
      status: 'Dikembalikan',
      tanggalKembali: '2026-12-02',
      kondisiKembali: 'Baik',
      createdBy: 'Budi Santoso',
      createdAt: '2026-12-02T09:00:00.000Z',
      updatedAt: '2026-12-02T15:00:00.000Z',
    },
  ];

  const summary = summarizeApdInventory(seed, usages);
  assert.equal(summary.activeBorrowedQty, 1);
  assert.equal(summary.activeBorrowedRecords, 1);
  assert.equal(summary.inUseByItemId[harness.id], 1);
  assert.equal(summary.inUseByItemId[kacamata.id] ?? 0, 0);

  const invReport = buildApdInventoryReport(seed, usages, 'Dedi Handoko');
  assert.equal(invReport.title, 'INVENTARIS KOTAK EMERGENCY — MAYAPADA HOSPITAL KUNINGAN');
  assert.equal(invReport.signatories?.[0]?.role, 'Unit Head HSE');
  assert.equal(invReport.signatories?.[1]?.role, 'Kadep FMSGA');
  assert.ok(invReport.rows.some((r) => r[2] === 'Full Body Harness' && r[4] === '1 PCS (1 dipakai)'));

  const usageReport = buildApdUsageReport(usages, 'Dedi Handoko');
  assert.equal(usageReport.rows.length, 2);
  assert.equal(usageReport.signatories?.[0]?.name, 'Dedi Handoko');
});

test('Fire Drill summary, file size formatter, and export report builder work accurately', () => {
  assert.equal(formatDocumentSize(512), '512 B');
  assert.equal(formatDocumentSize(2048), '2.0 KB');
  assert.equal(formatDocumentSize(2 * 1024 * 1024), '2.00 MB');

  const reports: FireDrillReport[] = [
    {
      id: 'fd-1',
      code: 'FD-MHKN-2026-001',
      judulKegiatan: 'Simulasi Fire Drill & Evakuasi Code Red Lantai 6',
      tanggal: '2026-11-18',
      waktu: '09.00 - 11.00 WIB',
      lokasi: 'Lantai 6 ICU & Koridor Barat',
      skenario: 'Simulasi Code Red',
      jumlahPeserta: 42,
      unitPeserta: 'Tim Code Red, ICU, Security, FMSGA, HSE',
      waktuEvakuasi: '4 menit 12 detik',
      koordinator: 'Dedi Handoko',
      ringkasan: 'Simulasi pemadaman awal dan evakuasi horizontal terlaksana lancar.',
      status: 'Terverifikasi',
      verifiedBy: 'Dedi Handoko',
      document: {
        fileName: 'Laporan_Fire_Drill_Nov_2026.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1_240_000,
        uploadedAt: '2026-11-18T12:00:00.000Z',
        storedFileName: 'fd-1-abcd1234.pdf',
      },
      createdBy: 'Dedi Handoko',
      createdAt: '2026-11-18T12:00:00.000Z',
      updatedAt: '2026-11-18T12:00:00.000Z',
    },
  ];

  const summary = summarizeFireDrillReports(reports);
  assert.equal(summary.totalReports, 1);
  assert.equal(summary.withDocuments, 1);
  assert.equal(summary.verifiedCount, 1);
  assert.equal(summary.totalParticipants, 42);

  const exportDoc = buildFireDrillReportsExport(reports, 'Dedi Handoko');
  assert.equal(
    exportDoc.title,
    'REKAPITULASI DOKUMEN LAPORAN KEGIATAN FIRE DRILL — MAYAPADA HOSPITAL KUNINGAN'
  );
  assert.equal(exportDoc.rows.length, 1);
  assert.equal(exportDoc.rows[0][8], 'Laporan_Fire_Drill_Nov_2026.pdf');
  assert.equal(exportDoc.signatories?.[0]?.role, 'Unit Head HSE');
  assert.equal(exportDoc.signatories?.[1]?.role, 'Kadep FMSGA');
});
