import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TENANT_AUDIT_REFERENCE_PDF_URL,
  TENANT_AUDIT_SECTIONS,
  TENANT_AUDIT_TEMPLATE_ITEMS,
  buildChecklistItemsFromTenantAudit,
  computeTenantAuditCompliance,
  createDefaultTenantAuditData,
  createInitialTenantProfilesSeed,
  createSeedTenantAuditCafeteriaFindings,
  createSeedTenantAuditCompliant,
} from '../data/tenantAuditConfig';
import { createInitialWorkSafetySubRecords, isInspeksiTenantRecord } from '../data/workSafetyConfig';
import {
  buildTenantAuditDetailReport,
  buildTenantAuditRekapReport,
} from './exportHelpers';

test('Tenant Audit template matches official 8-section, 93-item revised PDF specification', () => {
  assert.equal(TENANT_AUDIT_SECTIONS.length, 8);
  assert.equal(TENANT_AUDIT_TEMPLATE_ITEMS.length, 93);

  const countsBySection = TENANT_AUDIT_TEMPLATE_ITEMS.reduce<Record<string, number>>((acc, item) => {
    acc[item.section] = (acc[item.section] ?? 0) + 1;
    return acc;
  }, {});

  assert.deepEqual(countsBySection, {
    fasilitas_gedung: 34,
    utilitas: 12,
    proteksi_kebakaran: 13,
    keamanan: 6,
    pengelolaan_b3: 11,
    kedaruratan_bencana: 5,
    pelatihan: 2,
    lain_lain: 10,
  });

  // 9 yellow-highlighted enhanced revision items
  const addedItems = TENANT_AUDIT_TEMPLATE_ITEMS.filter((i) => i.isAddedItem);
  assert.equal(addedItems.length, 9);

  // Every item ID must be unique
  const uniqueIds = new Set(TENANT_AUDIT_TEMPLATE_ITEMS.map((i) => i.id));
  assert.equal(uniqueIds.size, 93);
});

test('computeTenantAuditCompliance aggregates S/TS marks accurately across Week 1–4', () => {
  const data = createDefaultTenantAuditData('Tenant Uji Coba', 'Lantai 1', 'Desember 2026', 'Budi');
  // Default has Week 1 all 'S' (93 S marks, 0 TS)
  const defaultStats = computeTenantAuditCompliance(data.items);
  assert.equal(defaultStats.totalItems, 93);
  assert.equal(defaultStats.totalSMarks, 93);
  assert.equal(defaultStats.totalTsMarks, 0);
  assert.equal(defaultStats.itemsWithTs, 0);
  assert.equal(defaultStats.activeWeeks, 1);
  assert.equal(defaultStats.pct, 100);

  // Mark 2 items as TS in Week 1 and populate Week 2 with 1 TS
  data.items[0].w1 = 'TS';
  data.items[1].w1 = 'TS';
  data.items.forEach((it) => {
    it.w2 = 'S';
  });
  data.items[1].w2 = 'TS';

  const stats = computeTenantAuditCompliance(data.items);
  assert.equal(stats.activeWeeks, 2);
  assert.equal(stats.totalFilledMarks, 186);
  assert.equal(stats.totalTsMarks, 3);
  assert.equal(stats.totalSMarks, 183);
  assert.equal(stats.itemsWithTs, 2);
  assert.equal(stats.weekStats.w1.tsCount, 2);
  assert.equal(stats.weekStats.w2.tsCount, 1);
  assert.equal(stats.pct, Math.round((183 / 186) * 100));
});

test('Seeded Tenant Audit records match compliant and findings scenarios and build 93 checklist items', () => {
  const compliant = createSeedTenantAuditCompliant();
  const compliantStats = computeTenantAuditCompliance(compliant.items);
  assert.equal(compliantStats.activeWeeks, 4);
  assert.equal(compliantStats.totalSMarks, 93 * 4);
  assert.equal(compliantStats.totalTsMarks, 0);
  assert.equal(compliantStats.pct, 100);

  const cafeteria = createSeedTenantAuditCafeteriaFindings();
  const cafeteriaStats = computeTenantAuditCompliance(cafeteria.items);
  assert.equal(cafeteriaStats.activeWeeks, 2);
  assert.equal(cafeteriaStats.itemsWithTs, 4);
  assert.equal(cafeteriaStats.totalTsMarks, 5); // 3 in W1 + 2 in W2
  assert.equal(cafeteriaStats.weekStats.w1.tsCount, 3);
  assert.equal(cafeteriaStats.weekStats.w2.tsCount, 2);

  const checklist = buildChecklistItemsFromTenantAudit(cafeteria);
  assert.equal(checklist.length, 93);
  assert.equal(checklist.filter((c) => !c.checked).length, 4);

  const seedRecords = createInitialWorkSafetySubRecords().filter(isInspeksiTenantRecord);
  assert.equal(seedRecords.length, 2);
  for (const rec of seedRecords) {
    assert.ok(rec.tenantAuditData, `Expected tenantAuditData on ${rec.id}`);
    assert.equal(rec.tenantAuditData.items.length, 93);
  }
  assert.equal(seedRecords[1].attachment?.dataUrl, TENANT_AUDIT_REFERENCE_PDF_URL);
});

test('Tenant Audit export helpers produce complete rekap and official 93-item detail reports', () => {
  const seedRecords = createInitialWorkSafetySubRecords().filter(isInspeksiTenantRecord);
  const rekap = buildTenantAuditRekapReport(seedRecords, 'Admin HSE');
  assert.equal(rekap.rows.length, 2);
  assert.match(rekap.title, /AUDIT KESELAMATAN & KEPATUHAN TENANT/i);

  const detail = buildTenantAuditDetailReport(seedRecords[1], 'Admin HSE');
  // 8 section header rows + 93 indicator rows + 1 PARAF row + 1 CATATAN row = 103
  assert.equal(detail.rows.length, 103);
  const indicatorRows = detail.rows.filter((r) => /^\d+$/.test(r[0]));
  assert.equal(indicatorRows.length, 93);
  assert.match(detail.title, /CEKLIST AUDIT KESELAMATAN & KEPATUHAN TENANT/i);
  assert.ok((detail.metaLines ?? []).some((l) => l.includes('Aerofood ACS')));
  assert.equal(detail.signatories?.length, 2);
  // Penandatangan dokumen hasil inspeksi tenant: Unit Head HSE dan
  // Kadept FMSGA (paraf supervisi tetap isian formulir pada baris PARAF).
  assert.deepEqual(
    detail.signatories?.map((s) => `${s.heading} ${s.name}`),
    ['Unit Head HSE, Dedi Handoko', 'Kadept FMSGA, Suwari']
  );
  assert.deepEqual(
    rekap.signatories?.map((s) => `${s.heading} ${s.name}`),
    ['Unit Head HSE, Dedi Handoko', 'Kadept FMSGA, Suwari']
  );

  // Verify DOKUMENTASI TEMUAN column sits right next to TEMUAN
  const temuanIdx = detail.headers.indexOf('TEMUAN');
  assert.equal(detail.headers[temuanIdx + 1], 'DOKUMENTASI TEMUAN');

  // Verify finding documentation label renders when photo is attached
  const withPhotoRec = structuredClone(seedRecords[1]);
  const targetEntry = withPhotoRec.tenantAuditData!.items.find((i) => i.id === 'ta-fg-08')!;
  targetEntry.dokumentasiTemuan = 'data:image/png;base64,iVBORw0KGgo=';
  targetEntry.dokumentasiTemuanName = 'grease-trap-aerofood.jpg';
  const detailWithPhoto = buildTenantAuditDetailReport(withPhotoRec, 'Admin HSE');
  const photoRow = detailWithPhoto.rows.find((r) => r[1].startsWith('Grease Trap'));
  assert.ok(photoRow);
  assert.equal(photoRow[temuanIdx + 1], 'Foto: grease-trap-aerofood.jpg');
});

test('Official MHKN tenant master seed contains all 6 registered hospital tenants in order', () => {
  const tenants = createInitialTenantProfilesSeed();
  assert.equal(tenants.length, 6);
  assert.deepEqual(
    tenants.map((t) => t.name),
    ['Imperial Cakery', 'Tahta Coffee', 'MM Juice', 'BBX Mart', 'Re.juve', 'Aerofood ACS']
  );
  assert.equal(new Set(tenants.map((t) => t.id)).size, 6);
});

test('N/A (Tidak Tersedia) marks do not penalize compliance and export cleanly per tenant', () => {
  const seedRecords = createInitialWorkSafetySubRecords().filter(isInspeksiTenantRecord);
  const rec = structuredClone(seedRecords[0]); // Imperial Cakery (all S across W1-W4)
  const target = rec.tenantAuditData!.items.find((i) => i.id === 'ta-pk-04')!; // Kitchen Fire Suppression
  target.w1 = 'NA';
  target.w2 = 'NA';
  target.w3 = 'NA';
  target.w4 = 'NA';

  const comp = computeTenantAuditCompliance(rec.tenantAuditData!.items);
  assert.equal(comp.totalNaMarks, 4);
  assert.equal(comp.totalApplicableMarks, 93 * 4 - 4);
  assert.equal(comp.totalTsMarks, 0);
  assert.equal(comp.pct, 100);
  assert.equal(comp.weekStats.w1.naCount, 1);

  const checklist = buildChecklistItemsFromTenantAudit(rec.tenantAuditData!);
  const naChecklistItem = checklist.find((c) => c.id === 'ta-pk-04');
  assert.equal(naChecklistItem?.answer, 'NA');
  assert.equal(naChecklistItem?.checked, true);

  const detail = buildTenantAuditDetailReport(rec, 'Admin HSE');
  assert.match(detail.filenameBase, /^ceklist-audit-tenant-tahta-coffee-/);
  const kfsRow = detail.rows.find((r) => r[1].startsWith('Kitchen Fire Suppression'));
  assert.ok(kfsRow);
  assert.equal(kfsRow[3], 'N/A');
  assert.equal(kfsRow[4], 'N/A');
  assert.ok((detail.metaLines ?? []).some((l) => l.includes('4 N/A')));
});
