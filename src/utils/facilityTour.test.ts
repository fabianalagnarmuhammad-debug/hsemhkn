import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FACILITY_TOUR_DOC_CODE,
  FACILITY_TOUR_TEMPLATE_ITEMS,
  buildChecklistItemsFromFacilityTour,
  computeFacilityTourCompliance,
  createSeedFacilityTourBasementAug2026,
  createSeedFacilityTourLobbyCompliant,
  isFacilityTourAnswerCompliant,
} from '../data/facilityTourConfig';
import { createInitialWorkSafetySubRecords, isRondeFasilitasRecord } from '../data/workSafetyConfig';
import {
  buildFacilityTourDetailReport,
  buildFacilityTourRekapReport,
} from './exportHelpers';

test('Official MHKN/K3/032/2025-00 Facility Tour template contains 55 items across sections A–D', () => {
  assert.equal(FACILITY_TOUR_TEMPLATE_ITEMS.length, 55);
  assert.equal(FACILITY_TOUR_TEMPLATE_ITEMS.filter((i) => i.section === 'A').length, 20);
  assert.equal(FACILITY_TOUR_TEMPLATE_ITEMS.filter((i) => i.section === 'B').length, 18);
  assert.equal(FACILITY_TOUR_TEMPLATE_ITEMS.filter((i) => i.section === 'C').length, 12);
  assert.equal(FACILITY_TOUR_TEMPLATE_ITEMS.filter((i) => i.section === 'D').length, 5);
});

test('Negative-framed items treat Tidak as compliant, Ya as finding, and NA as excluded', () => {
  const floorBroken = FACILITY_TOUR_TEMPLATE_ITEMS.find((i) => i.id === 'ft-a-1a')!;
  assert.equal(floorBroken.safeAnswer, 'Tidak');
  assert.equal(isFacilityTourAnswerCompliant(floorBroken, 'Tidak'), true);
  assert.equal(isFacilityTourAnswerCompliant(floorBroken, 'Ya'), false);
  assert.equal(isFacilityTourAnswerCompliant(floorBroken, 'NA'), true);

  const cableNeat = FACILITY_TOUR_TEMPLATE_ITEMS.find((i) => i.id === 'ft-a-5a')!;
  assert.equal(cableNeat.safeAnswer, 'Ya');
  assert.equal(isFacilityTourAnswerCompliant(cableNeat, 'Ya'), true);
  assert.equal(isFacilityTourAnswerCompliant(cableNeat, 'Tidak'), false);
  assert.equal(isFacilityTourAnswerCompliant(cableNeat, 'NA'), true);
});

test('August 2026 Lantai Basement seed matches uploaded PDF counts and content', () => {
  const basement = createSeedFacilityTourBasementAug2026();
  const comp = computeFacilityTourCompliance(basement.items);

  assert.equal(basement.docCode, FACILITY_TOUR_DOC_CODE);
  assert.equal(basement.gambaranUmum.namaSatkerRuangan, 'Lantai Basement');
  assert.equal(basement.gambaranUmum.tanggalInspeksi, '2026-08-27');
  assert.equal(comp.total, 55);
  assert.equal(comp.naCount, 2); // Tabung Oksigen a & b = NA
  assert.equal(comp.applicable, 53);
  assert.equal(comp.nonCompliant, 4); // Lantai rusak, Plafon rusak, Plafon bocor, Kabel tidak rapi
  assert.equal(comp.compliant, 49);
  assert.equal(basement.temuanLainnya.length, 34);
  assert.equal(basement.daftarHadir?.attendees.length, 8);
  assert.equal(basement.notulen?.rows.length, 5);

  const projected = buildChecklistItemsFromFacilityTour(basement);
  assert.equal(projected.length, 55);
  assert.equal(projected.filter((c) => !c.checked).length, 4);

  const lobby = createSeedFacilityTourLobbyCompliant();
  const lobbyComp = computeFacilityTourCompliance(lobby.items);
  assert.equal(lobbyComp.nonCompliant, 0);
  assert.equal(lobbyComp.pct, 100);
});

test('Facility Tour export reports build complete official MHKN tables', () => {
  const rondeRecords = createInitialWorkSafetySubRecords().filter(isRondeFasilitasRecord);
  assert.equal(rondeRecords.length, 2);

  const rekap = buildFacilityTourRekapReport(rondeRecords, 'Dedi Handoko');
  assert.equal(rekap.rows.length, 2);
  assert.match(rekap.title, /MHKN\/K3\/032\/2025-00/);

  const basementRec = rondeRecords.find((r) => r.id === 'rec-ws-ronde-02')!;
  const detail = buildFacilityTourDetailReport(basementRec, 'Dedi Handoko');
  // 4 section headers + 55 items + 1 temuan header + 34 findings + 1 absen header + 8 attendees + 1 notulen header + 5 minutes = 109 rows
  assert.equal(detail.rows.length, 109);
  assert.equal(detail.signatories?.length, 2);
});
