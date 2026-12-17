import type { HseRecord } from '../types/hse';

interface OfficialSpillKitSeedSpec {
  id: string;
  code: string;
  floorGroup: string;
  area: string;
  ownership: 'MHKN' | 'VENDOR';
  spillKitType: string;
  notes?: string;
}

/**
 * Official Spill Kit Inventory — Mayapada Hospital Kuningan (MHKN)
 * Source: "INVENTARIS SPILL KIT — MAYAPADA HOSPITAL KUNINGAN" (Updated Per Juni 2026)
 * Prepared by: Dhea Rosana M.Y (Sanitarian) | Approved by: Dedi Handoko (Unit Head HSE)
 * Total: 32 Units (21 MHKN · 11 VENDOR) across 10 floor groups.
 */
const OFFICIAL_SPILL_KIT_SPECS: ReadonlyArray<OfficialSpillKitSeedSpec> = [
  // a. Basement (3 unit)
  {
    id: 'rec-inv-spk-01',
    code: 'MHKN-SPK-B-01',
    floorGroup: 'Basement',
    area: 'Area Netralisir',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan B3 Kimia',
  },
  {
    id: 'rec-inv-spk-02',
    code: 'MHKN-SPK-B-02',
    floorGroup: 'Basement',
    area: 'Troli SJS',
    ownership: 'VENDOR',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },
  {
    id: 'rec-inv-spk-03',
    code: 'MHKN-SPK-B-03',
    floorGroup: 'Basement',
    area: 'CSSD',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan B3 Kimia',
  },

  // b. Lantai 1 (8 unit)
  {
    id: 'rec-inv-spk-04',
    code: 'MHKN-SPK-L1-01',
    floorGroup: 'Lantai 1',
    area: 'IGD',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-05',
    code: 'MHKN-SPK-L1-02',
    floorGroup: 'Lantai 1',
    area: 'OT',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-06',
    code: 'MHKN-SPK-L1-03',
    floorGroup: 'Lantai 1',
    area: 'Poli TNC',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-07',
    code: 'MHKN-SPK-L1-04',
    floorGroup: 'Lantai 1',
    area: 'Troli SJS',
    ownership: 'VENDOR',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },
  {
    id: 'rec-inv-spk-08',
    code: 'MHKN-SPK-L1-05',
    floorGroup: 'Lantai 1',
    area: 'MM Juice',
    ownership: 'VENDOR',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },
  {
    id: 'rec-inv-spk-09',
    code: 'MHKN-SPK-L1-06',
    floorGroup: 'Lantai 1',
    area: 'Imperial Cake',
    ownership: 'VENDOR',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },
  {
    id: 'rec-inv-spk-10',
    code: 'MHKN-SPK-L1-07',
    floorGroup: 'Lantai 1',
    area: 'Ambulance GrandMax',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-11',
    code: 'MHKN-SPK-L1-08',
    floorGroup: 'Lantai 1',
    area: 'Ambulance Hiace',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },

  // c. Lantai 2 (3 unit)
  {
    id: 'rec-inv-spk-12',
    code: 'MHKN-SPK-L2-01',
    floorGroup: 'Lantai 2',
    area: 'Poli Radiologi',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan B3 Kimia',
  },
  {
    id: 'rec-inv-spk-13',
    code: 'MHKN-SPK-L2-02',
    floorGroup: 'Lantai 2',
    area: 'Poli Dental',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-14',
    code: 'MHKN-SPK-L2-03',
    floorGroup: 'Lantai 2',
    area: 'Troli SJS',
    ownership: 'VENDOR',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },

  // d. Lantai 3 (3 unit)
  {
    id: 'rec-inv-spk-15',
    code: 'MHKN-SPK-L3-01',
    floorGroup: 'Lantai 3',
    area: 'Poli Lantai 3',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-16',
    code: 'MHKN-SPK-L3-02',
    floorGroup: 'Lantai 3',
    area: 'Fisioterapi',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-17',
    code: 'MHKN-SPK-L3-03',
    floorGroup: 'Lantai 3',
    area: 'Troli SJS',
    ownership: 'VENDOR',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },

  // e. Lantai 5 (2 unit)
  {
    id: 'rec-inv-spk-18',
    code: 'MHKN-SPK-L5-01',
    floorGroup: 'Lantai 5',
    area: 'DU Lantai 5',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-19',
    code: 'MHKN-SPK-L5-02',
    floorGroup: 'Lantai 5',
    area: 'Troli SJS',
    ownership: 'VENDOR',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },

  // f. Lantai 6 (4 unit)
  {
    id: 'rec-inv-spk-20',
    code: 'MHKN-SPK-L6-01',
    floorGroup: 'Lantai 6',
    area: 'Hemodialisa',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-21',
    code: 'MHKN-SPK-L6-02',
    floorGroup: 'Lantai 6',
    area: 'ICU',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-22',
    code: 'MHKN-SPK-L6-03',
    floorGroup: 'Lantai 6',
    area: 'LDR',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-23',
    code: 'MHKN-SPK-L6-04',
    floorGroup: 'Lantai 6',
    area: 'Troli SJS',
    ownership: 'VENDOR',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },

  // g. Lantai 7 (2 unit)
  {
    id: 'rec-inv-spk-24',
    code: 'MHKN-SPK-L7-01',
    floorGroup: 'Lantai 7',
    area: 'DU Lantai 7',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-25',
    code: 'MHKN-SPK-L7-02',
    floorGroup: 'Lantai 7',
    area: 'Troli SJS',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },

  // h. Lantai 8 (2 unit)
  {
    id: 'rec-inv-spk-26',
    code: 'MHKN-SPK-L8-01',
    floorGroup: 'Lantai 8',
    area: 'DU Lantai 8',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-27',
    code: 'MHKN-SPK-L8-02',
    floorGroup: 'Lantai 8',
    area: 'Troli SJS',
    ownership: 'VENDOR',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },

  // i. Lantai 9 (2 unit)
  {
    id: 'rec-inv-spk-28',
    code: 'MHKN-SPK-L9-01',
    floorGroup: 'Lantai 9',
    area: 'Poli Lantai 9',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-29',
    code: 'MHKN-SPK-L9-02',
    floorGroup: 'Lantai 9',
    area: 'Troli SJS',
    ownership: 'VENDOR',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },

  // j. Binakarsa Lantai 15 (3 unit)
  {
    id: 'rec-inv-spk-30',
    code: 'MHKN-SPK-BK15-01',
    floorGroup: 'Binakarsa Lantai 15',
    area: 'SITPAC',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan Infeksius / Cairan Tubuh',
  },
  {
    id: 'rec-inv-spk-31',
    code: 'MHKN-SPK-BK15-02',
    floorGroup: 'Binakarsa Lantai 15',
    area: 'Poli Gigi dan Farmasi',
    ownership: 'MHKN',
    spillKitType: 'Kit Penanganan Tumpahan B3 Kimia',
  },
  {
    id: 'rec-inv-spk-32',
    code: 'MHKN-SPK-BK15-03',
    floorGroup: 'Binakarsa Lantai 15',
    area: 'Troli SJS',
    ownership: 'VENDOR',
    spillKitType: 'Kit Penanganan Tumpahan B3 & Infeksius',
  },
];

export function createOfficialSpillKitInventorySeed(
  subCategory: string,
  createBoxContents: () => NonNullable<NonNullable<HseRecord['inventoryData']>['boxContents']>
): HseRecord[] {
  return OFFICIAL_SPILL_KIT_SPECS.map((spec, idx) => {
    const fullLocation = `${spec.floorGroup} — ${spec.area}`;
    const itemName = `Kit Penanganan Tumpahan ${spec.area} (${spec.floorGroup})`;
    const pic = spec.ownership === 'VENDOR' ? 'Vendor / SJS & Sanitarian' : 'Dhea Rosana M.Y';
    return {
      id: spec.id,
      code: spec.code,
      moduleId: 'ling_inventaris',
      branch: 'LINGKUNGAN',
      subCategory,
      flowDetail: 'Lingkungan → Data Inventaris → Inventaris Kit Penanganan Tumpahan',
      title: `${itemName} [${spec.ownership}]`,
      reportTitle: `Inventaris Kit Penanganan Tumpahan MHKN — ${fullLocation}`,
      location: fullLocation,
      date: '2026-06-15',
      dueDate: '2027-06-30',
      status: 'Sesuai',
      riskLevel: 'Rendah',
      pic,
      assigneeUnit: 'PPI',
      numericValue: 1,
      numericUnit: 'Set',
      documentRef: spec.code,
      notes:
        spec.notes ||
        `Inventaris resmi per Juni 2026 · Lokasi: ${fullLocation} · Kepemilikan: ${spec.ownership}.`,
      inventoryData: {
        kind: 'inventory_spill_kit',
        category: 'SPILL_KIT',
        assetCode: spec.code,
        itemName,
        unitLocation: fullLocation,
        floorGroup: spec.floorGroup,
        ownership: spec.ownership,
        spillKitType: spec.spillKitType,
        setCount: 1,
        sealStatus: 'Tersegel Utuh',
        completenessStatus: 'Lengkap',
        sopStatus: 'Terpasang',
        expiryDate: '2027-06-30',
        boxContents: createBoxContents(),
      },
      createdAt: `2026-06-15T08:${String(idx).padStart(2, '0')}:00.000Z`,
      createdBy: 'Dhea Rosana M.Y',
    };
  });
}
