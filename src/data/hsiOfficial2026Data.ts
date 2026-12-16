// Official Hospital Safety Index (HSI) 2026 — Mayapada Hospital Kuningan
// Based on WHO/PAHO Hospital Safety Index (2nd Edition) — Modules 2, 3, and 4 (Items 1–151)

export type HsiModuleId = 'module2' | 'module3' | 'module4';

export type HsiRating = 'low' | 'average' | 'high' | 'blank';

export type HsiCategoryGrade = 'A' | 'B' | 'C';

export interface HsiModuleMeta {
  id: HsiModuleId;
  code: string;
  shortName: string;
  indonesianTitle: string;
  englishTitle: string;
  defaultVerticalWeight: number; // Model 1 (50 / 30 / 20)
  model2VerticalWeight: number; // Model 2 (33.33 / 33.33 / 33.34)
  chartColor: string;
}

export interface HsiSubSectionMeta {
  id: string;
  moduleId: HsiModuleId;
  parentId?: string;
  title: string;
  targetWeight: number; // Weighted contribution to module (%)
}

export interface HsiChecklistItem {
  id: string;
  number: number;
  moduleId: HsiModuleId;
  subSectionId: string;
  title: string;
  hazard: string;
  weight: number;
  rating: HsiRating;
  allowBlank?: boolean;
  blankNote?: string;
  criteriaLow: string;
  criteriaAverage: string;
  criteriaHigh: string;
}

export interface HsiHorizontalWeights {
  low: number;
  average: number;
  high: number;
}

export interface HsiVerticalWeights {
  module2: number;
  module3: number;
  module4: number;
}

export interface HsiSignatory {
  roleLabel: string;
  name: string;
  title: string;
}

export interface HsiYearWorkbook {
  year: number;
  updatedAt: string;
  horizontalWeights: HsiHorizontalWeights;
  verticalWeights: HsiVerticalWeights;
  items: HsiChecklistItem[];
  signatories: HsiSignatory[];
}

export const HSI_MODULE_ORDER: HsiModuleId[] = ['module2', 'module3', 'module4'];

export const HSI_MODULES_META: Record<HsiModuleId, HsiModuleMeta> = {
  module2: {
    id: 'module2',
    code: 'Modul 2',
    shortName: 'Keamanan Struktural',
    indonesianTitle: 'Modul 2: Keamanan Struktural',
    englishTitle: 'MODULE 2. Elements related to the structural safety of the hospital',
    defaultVerticalWeight: 50,
    model2VerticalWeight: 33.33,
    chartColor: '#0054A6',
  },
  module3: {
    id: 'module3',
    code: 'Modul 3',
    shortName: 'Keamanan Non-Struktural',
    indonesianTitle: 'Modul 3: Keamanan Non-Struktural',
    englishTitle: 'MODULE 3. Elements related to the non-structural safety of the hospital',
    defaultVerticalWeight: 30,
    model2VerticalWeight: 33.33,
    chartColor: '#0EA5E9',
  },
  module4: {
    id: 'module4',
    code: 'Modul 4',
    shortName: 'Manajemen Darurat & Bencana',
    indonesianTitle: 'Modul 4: Manajemen Darurat dan Bencana',
    englishTitle: 'MODULE 4. Emergency and disaster management',
    defaultVerticalWeight: 20,
    model2VerticalWeight: 33.34,
    chartColor: '#F59E0B',
  },
};

// Leaf sub-sections in exact official order (3.3 and 3.4 are computed parent subtotals)
export const HSI_SUBSECTIONS: HsiSubSectionMeta[] = [
  // Module 2 (100%)
  {
    id: '2.1',
    moduleId: 'module2',
    title: 'Prior events and hazards affecting building safety',
    targetWeight: 25,
  },
  {
    id: '2.2',
    moduleId: 'module2',
    title: 'Building integrity',
    targetWeight: 75,
  },
  // Module 3 (100%)
  {
    id: '3.1',
    moduleId: 'module3',
    title: 'Architectural safety',
    targetWeight: 23,
  },
  {
    id: '3.2',
    moduleId: 'module3',
    title: 'Infrastructure protection, access and physical security',
    targetWeight: 10,
  },
  {
    id: '3.3.1',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Electrical systems',
    targetWeight: 10,
  },
  {
    id: '3.3.2',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Telecommunication systems',
    targetWeight: 5,
  },
  {
    id: '3.3.3',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Water supply system',
    targetWeight: 10,
  },
  {
    id: '3.3.4',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Fire protection system',
    targetWeight: 7.5,
  },
  {
    id: '3.3.5',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Waste management systems',
    targetWeight: 2.5,
  },
  {
    id: '3.3.6',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Fuel storage systems',
    targetWeight: 5,
  },
  {
    id: '3.3.7',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Medical gases systems',
    targetWeight: 5,
  },
  {
    id: '3.3.8',
    moduleId: 'module3',
    parentId: '3.3',
    title: 'Heating, ventilation, and air-conditioning (HVAC) systems',
    targetWeight: 5,
  },
  {
    id: '3.4.1',
    moduleId: 'module3',
    parentId: '3.4',
    title: 'Office and storeroom furnishings and equipment (fixed and movable)',
    targetWeight: 1.7,
  },
  {
    id: '3.4.2',
    moduleId: 'module3',
    parentId: '3.4',
    title: 'Medical and laboratory equipment and supplies used for diagnosis and treatment',
    targetWeight: 15.3,
  },
  // Module 4 (100%)
  {
    id: '4.1',
    moduleId: 'module4',
    title: 'Coordination of emergency and disaster management activities',
    targetWeight: 15,
  },
  {
    id: '4.2',
    moduleId: 'module4',
    title: 'Hospital emergency and disaster response planning',
    targetWeight: 18,
  },
  {
    id: '4.3',
    moduleId: 'module4',
    title: 'Communication and information management',
    targetWeight: 7,
  },
  {
    id: '4.4',
    moduleId: 'module4',
    title: 'Human resources',
    targetWeight: 20,
  },
  {
    id: '4.5',
    moduleId: 'module4',
    title: 'Logistics and finance',
    targetWeight: 8,
  },
  {
    id: '4.6',
    moduleId: 'module4',
    title: 'Patient care and support services',
    targetWeight: 25,
  },
  {
    id: '4.7',
    moduleId: 'module4',
    title: 'Evacuation, decontamination and security',
    targetWeight: 7,
  },
];

export const HSI_PARENT_GROUPS: Record<string, { id: string; moduleId: HsiModuleId; title: string; targetWeight: number }> = {
  '3.3': { id: '3.3', moduleId: 'module3', title: 'Critical systems', targetWeight: 50 },
  '3.4': { id: '3.4', moduleId: 'module3', title: 'Equipment and supplies', targetWeight: 17 },
};

export const HSI_CATEGORY_RECOMMENDATIONS: Record<
  HsiCategoryGrade,
  {
    grade: HsiCategoryGrade;
    rangeLabel: string;
    titleId: string;
    summaryId: string;
    officialEn: string;
  }
> = {
  A: {
    grade: 'A',
    rangeLabel: '0.66 – 1.00',
    titleId: 'Kategori A — Berfungsi Baik Saat Darurat & Bencana',
    summaryId:
      'Rumah sakit kemungkinan besar tetap berfungsi saat darurat dan bencana; tetap disarankan melanjutkan peningkatan kapasitas manajemen kedaruratan dan tindakan pencegahan jangka menengah-panjang.',
    officialEn:
      'It is likely that the hospital will function in emergencies and disasters. It is recommended, however, to continue with measures to improve emergency and disaster management response capacity and to carry out preventive measures in the medium- and long-term to improve the safety level in case of emergencies and disasters.',
  },
  B: {
    grade: 'B',
    rangeLabel: '0.36 – 0.65',
    titleId: 'Kategori B — Perlu Intervensi Jangka Pendek',
    summaryId:
      'Langkah intervensi dibutuhkan dalam jangka pendek. Tingkat keamanan dan manajemen darurat rumah sakit saat ini berpotensi menimbulkan risiko terhadap keselamatan pasien, staf, serta keberlanjutan operasional.',
    officialEn:
      'Intervention measures are needed in the short term. The hospital’s current levels of safety and emergency and disaster management are such that the safety of patients and hospital staff, and the hospital’s ability to function during and after emergencies and disasters are potentially at risk.',
  },
  C: {
    grade: 'C',
    rangeLabel: '0.00 – 0.35',
    titleId: 'Kategori C — Perlu Intervensi Mendesak (Urgent)',
    summaryId:
      'Langkah intervensi mendesak sangat diperlukan. Rumah sakit kecil kemungkinannya dapat berfungsi selama dan sesudah bencana serta belum memadai untuk melindungi keselamatan jiwa pasien dan staf.',
    officialEn:
      'Urgent intervention measures are needed. The hospital is unlikely to function during and after emergencies and disasters, and the hospital’s current levels of safety and emergency and disaster management are inadequate to protect the lives of patients and hospital staff during and after emergencies or disasters.',
  },
};

export const OFFICIAL_HSI_2026_SIGNATORIES: HsiSignatory[] = [
  {
    roleLabel: 'Dibuat Oleh:',
    name: 'Dedi Handoko, SKM., M.MK3L., FSM',
    title: 'Unit Head HSE',
  },
  {
    roleLabel: 'Diketahui Oleh:',
    name: 'Suwari, ST',
    title: 'Kadept FMS-GA',
  },
  {
    roleLabel: 'DiReview Oleh:',
    name: 'Ns. Dwi Novrita Maulidia, S.Kep., SKM',
    title: 'Kadept Quality Risk Management',
  },
  {
    roleLabel: 'Disetujui Oleh:',
    name: 'dr. Daesy Sugesty Muktiyani, MARS',
    title: 'Hospital Director',
  },
];

export const DEFAULT_HORIZONTAL_WEIGHTS: HsiHorizontalWeights = {
  low: 0.25,
  average: 0.5,
  high: 1.0,
};

export const MODEL_1_VERTICAL_WEIGHTS: HsiVerticalWeights = {
  module2: 50,
  module3: 30,
  module4: 20,
};

export const MODEL_2_VERTICAL_WEIGHTS: HsiVerticalWeights = {
  module2: 33.33,
  module3: 33.33,
  module4: 33.34,
};

function makeItem(
  number: number,
  moduleId: HsiModuleId,
  subSectionId: string,
  title: string,
  hazard: string,
  weight: number,
  rating: HsiRating,
  criteriaLow: string,
  criteriaAverage: string,
  criteriaHigh: string,
  allowBlank?: boolean,
  blankNote?: string
): HsiChecklistItem {
  return {
    id: `hsi-${number}`,
    number,
    moduleId,
    subSectionId,
    title,
    hazard,
    weight,
    rating,
    criteriaLow,
    criteriaAverage,
    criteriaHigh,
    allowBlank,
    blankNote,
  };
}

// Common WHO/PAHO standard criteria strings reused across official items
const EMERG_MAINT_LOW =
  'Documented procedures and maintenance/inspection records do not exist';
const EMERG_MAINT_AVG =
  'Documented procedures exist, maintenance/inspection records are up to date, personnel have been trained, but resources are not available';
const EMERG_MAINT_HIGH =
  'Documented procedures exist, maintenance/inspection records are up to date, personnel have been trained, and resources are in place for implementing emergency maintenance and restoration';

const EQUIP_SAFETY_LOW =
  'Equipment is lacking, is in poor condition, or there are no protective measures';
const EQUIP_SAFETY_AVG =
  'Equipment is in fair condition and some measures provide partial protection';
const EQUIP_SAFETY_HIGH =
  'Equipment is in good condition, is well-secured and measures provide good protection';

const SUPPLY_72H_LOW = 'Nonexistent';
const SUPPLY_72H_AVG = 'Supply covers less than 72 hours at maximum hospital capacity';
const SUPPLY_72H_HIGH =
  'Supply guaranteed for at least 72 hours at maximum hospital capacity';

const ARCH_STD_LOW =
  'In poor condition, subject to damage which would impede the function of this and other elements, systems or operations';
const ARCH_STD_AVG =
  'In fair condition, subject to damage but damage would not impede the function of this and other elements, systems or operations';
const ARCH_STD_HIGH =
  'In good condition, no or minor potential for damage that would impede the function of this and other elements, systems or operations';

export function createOfficialHsi2026Items(): HsiChecklistItem[] {
  return [
    // =========================================================================
    // MODULE 2: STRUCTURAL SAFETY (Items 1–18)
    // =========================================================================
    // 2.1 Prior events and hazards affecting building safety (25%)
    makeItem(
      1,
      'module2',
      '2.1',
      'Prior major structural damage or failure of the hospital building(s)',
      'A',
      6.25,
      'high',
      'Major damage and no repairs',
      'Moderate damage and building only partially repaired',
      'Minor or no damage, or building fully repaired',
      true,
      'IF SUCH AN EVENT HAS NOT OCCURRED IN THE VICINITY OF THE HOSPITAL, LEAVE BOXES BLANK.'
    ),
    makeItem(
      2,
      'module2',
      '2.1',
      'Hospital built and/or repaired using current safety standards',
      'A',
      12.5,
      'high',
      'Current safety standards not applied',
      'Current safety standards partially applied',
      'Current safety standards fully applied'
    ),
    makeItem(
      3,
      'module2',
      '2.1',
      'Effect of remodeling or modification on the structural behavior of the hospital',
      'A',
      6.25,
      'high',
      'Major remodelling or modifications have been carried out with major compromising effect on the performance of the structure',
      'Moderate remodelling and/or modifications with minor effect on the performance of the structure',
      'Minor remodelling and/or modifications; no modifications were carried out; or major remodelling enhancing structural behaviour or having no negative effect'
    ),

    // 2.2 Building integrity (75%)
    makeItem(
      4,
      'module2',
      '2.2',
      'Structural system design',
      'A',
      7.5,
      'high',
      'Poor structural system design',
      'Moderate structural system design',
      'Good structural system design'
    ),
    makeItem(
      5,
      'module2',
      '2.2',
      'Condition of the building',
      'A',
      7.5,
      'high',
      'Cracks on the ground and first floors; Major deterioration caused by weathering or normal ageing',
      'Some deterioration caused only by weathering or normal ageing',
      'No deterioration or cracks observed'
    ),
    makeItem(
      6,
      'module2',
      '2.2',
      'Condition of the construction materials',
      'A',
      6,
      'high',
      'Rust with flaking; cracks larger than 3 mm (concrete), excessive deformations (steel and wood)',
      'Cracks between 1 and 3 mm present (concrete), moderate and visible deformations (steel and wood) or rust with no flaking',
      'Cracks less than 1 mm (concrete), no visible deformations; no rust'
    ),
    makeItem(
      7,
      'module2',
      '2.2',
      'Interaction of nonstructural elements with the structure',
      'A',
      4.5,
      'high',
      'Partition walls rigidly attached to the structure, suspended ceilings or facades interacting with the structures, damage would have significant effect on the structure',
      'Some of the preceding nonstructural elements interacting with the structures, damage would not affect the structure',
      'There are no nonstructural elements affecting the structure'
    ),
    makeItem(
      8,
      'module2',
      '2.2',
      'Proximity of buildings (for earthquake-induced pounding)',
      'E',
      2.25,
      'average',
      'Separation is less than 0.5% of the height of the shorter of two adjacent buildings',
      'Separation is between 0.5% and 1.5% of the height of the shorter of two adjacent buildings',
      'Separation is more than 1.5% of the height of the shorter of two adjacent buildings',
      true,
      'IF THE HOSPITAL IS NOT IN A HIGH/MODERATE SEISMIC ZONE, THEN LEAVE BOXES BLANK.'
    ),
    makeItem(
      9,
      'module2',
      '2.2',
      'Proximity of buildings (wind tunnel effect and fire)',
      'A',
      2.25,
      'average',
      'Separation less than 5 m',
      'Separation between 5 m and 15 m',
      'Separation more than 15 m'
    ),
    makeItem(
      10,
      'module2',
      '2.2',
      'Structural redundancy',
      'A',
      4.5,
      'average',
      'Fewer than three lines of resistance in each direction',
      'Three lines of resistance in each direction or lines without orthogonal orientation',
      'More than three lines of resistance in each orthogonal direction of the building'
    ),
    makeItem(
      11,
      'module2',
      '2.2',
      'Structural detailing, including connections',
      'A',
      3,
      'high',
      'No evidence of engineered building records, or built according to an old design standard',
      'Built according to previous design standards and no retrofitting work to a current standard',
      'Built according to a current standard'
    ),
    makeItem(
      12,
      'module2',
      '2.2',
      'Ratio of column strength to beam strength',
      'A',
      4.5,
      'high',
      'Strength of beams is obviously greater than strength of columns',
      'Strength of beams is similar to strength of columns',
      'Strength of columns is greater than strength of beams'
    ),
    makeItem(
      13,
      'module2',
      '2.2',
      'Safety of foundations',
      'A',
      6,
      'high',
      'No evidence that foundations were designed according to standards (foundation size, soil survey) and/or evidence of damage; no plans available',
      'Little evidence (drawings, soil survey) that foundations were designed according to standards; and/or evidence for moderate damage',
      'Strong evidence that foundations were designed according to standards with strong evidence of no damage'
    ),
    makeItem(
      14,
      'module2',
      '2.2',
      'Irregularities in building structure plan (rigidity, mass, resistance)',
      'A',
      3,
      'high',
      'Shapes are irregular and structure is not uniform',
      'Shapes on plan are irregular but structure is uniform',
      'Shapes on plan are regular and structure has uniform plan, and there are no elements that would cause significant torsion'
    ),
    makeItem(
      15,
      'module2',
      '2.2',
      'Irregularities in elevation of buildings',
      'A',
      3,
      'average',
      'Significant discontinuous or irregular elements, significant variation in elevation of buildings',
      'Several discontinuous or irregular elements, some variation in the elevation of buildings',
      'No significant discontinuous or irregular elements, little or no variation in elevation of buildings'
    ),
    makeItem(
      16,
      'module2',
      '2.2',
      'Irregularities in height of storeys',
      'A',
      3,
      'average',
      'Height of storeys differs by more than 20% and there are significant discontinuous or irregular elements',
      'Storeys have similar heights (they differ by less than 20% but more than 5%)',
      'Storeys are of similar height (they differ by less than 5%)'
    ),
    makeItem(
      17,
      'module2',
      '2.2',
      'Structural integrity of roofs',
      'A',
      4.5,
      'high',
      'Monopitch or flat light roofs, and/or large roof overhangs',
      'Pre-stressed concrete roof, gable roof with gentle slope, satisfactorily connected, no large roof overhangs',
      'Reinforced cast in place on concrete roof deck or hipped light roof, satisfactory connections, no large roof overhangs'
    ),
    makeItem(
      18,
      'module2',
      '2.2',
      'Structural resilience to hazards other than earthquakes and strong winds',
      'A (except EW)',
      13.5,
      'high',
      'Low structural resilience to natural hazards present at the site of the hospital',
      'Satisfactory structural resilience (taking account of structural risk reduction measures in place)',
      'Good structural resilience (taking account of risk reduction measures in place)'
    ),

    // =========================================================================
    // MODULE 3: NON-STRUCTURAL SAFETY (Items 19–111)
    // =========================================================================
    // 3.1 Architectural safety (23%)
    makeItem(
      19,
      'module3',
      '3.1',
      'Major damage and repair of the nonstructural elements',
      'A',
      3,
      'average',
      'Major damage and no repairs completed',
      'Moderate damage, building only partially repaired',
      'Minor or no damage, or building fully repaired',
      true,
      'IF SUCH AN EVENT HAS NOT OCCURRED IN THE VICINITY OF THE HOSPITAL, LEAVE BOXES BLANK.'
    ),
    makeItem(
      20,
      'module3',
      '3.1',
      'Condition and safety of doors, exits and entrances',
      'A',
      2,
      'average',
      'Doors, exits and entrances in poor condition, subject to damage impeding function; entrance width < 115 cm',
      'In fair condition, subject to damage not impeding function; or entrance width < 115 cm',
      'In good condition, no or minor potential for damage; and entrance width >= 115 cm'
    ),
    makeItem(
      21,
      'module3',
      '3.1',
      'Condition and safety of windows and shutters',
      'A',
      1,
      'high',
      'Windows and shutters in poor condition, subject to damage impeding function (e.g. weak protective glazing)',
      'In fair condition, subject to damage not impeding function',
      'In good condition, no or minor potential for damage; protective glass (polycarbonate glazing, blast film) added in critical wards'
    ),
    makeItem(
      22,
      'module3',
      '3.1',
      'Condition and safety of other elements of the building envelope (e.g. outside walls, facings)',
      'A',
      1,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      23,
      'module3',
      '3.1',
      'Condition and safety of roofing',
      'A',
      2,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      24,
      'module3',
      '3.1',
      'Condition and safety of railings and parapets',
      'A',
      1,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      25,
      'module3',
      '3.1',
      'Condition and safety of perimeter walls and fencing',
      'A',
      1,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      26,
      'module3',
      '3.1',
      'Condition and safety of other architectural elements (e.g. cornices, ornaments, chimneys, signs)',
      'A',
      1,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      27,
      'module3',
      '3.1',
      'Safe conditions for movement outside the hospital buildings',
      'A',
      1,
      'average',
      'Obstacles or damage to structure or road and walkways will impede vehicle and pedestrian access or endanger pedestrians',
      'Obstacles or damage will not impede pedestrian access, but will impede vehicle access',
      'No obstacles, or potential for only minor or no damage that will not impede pedestrian or vehicle access'
    ),
    makeItem(
      28,
      'module3',
      '3.1',
      'Safe conditions for movement inside the building (e.g. corridors, stairs)',
      'A',
      2,
      'average',
      'Obstacles and damage to element(s) will impede movement inside the building and endanger occupants',
      'Obstacles or damage will not impede movement of people but will impede movement of stretchers, wheeled equipment',
      'No obstacles, potential for no or minor damage which will not impede movement of people or wheeled equipment'
    ),
    makeItem(
      29,
      'module3',
      '3.1',
      'Condition and safety of internal walls and partitions',
      'A',
      2,
      'high',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),
    makeItem(
      30,
      'module3',
      '3.1',
      'Condition and safety of false or suspended ceilings',
      'A',
      2,
      'high',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH,
      true,
      'IF THE HOSPITAL DOES NOT HAVE FALSE OR SUSPENDED CEILINGS, LEAVE BOXES BLANK.'
    ),
    makeItem(
      31,
      'module3',
      '3.1',
      'Condition and safety of the elevator system',
      'A',
      1.2,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH,
      true,
      'IF THERE ARE NO ELEVATORS, LEAVE BOXES BLANK.'
    ),
    makeItem(
      32,
      'module3',
      '3.1',
      'Condition and safety of stairways and ramps',
      'A',
      2,
      'average',
      'In poor condition, subject to damage or obstacles impeding function',
      'In fair condition, subject to damage but damage and obstacles would not impede function',
      'In good condition, no obstacles, potential for no or minor damage',
      true,
      'IF THERE ARE NO STAIRS AND RAMPS, LEAVE BOXES BLANK.'
    ),
    makeItem(
      33,
      'module3',
      '3.1',
      'Condition and safety of floor coverings',
      'A',
      0.8,
      'average',
      ARCH_STD_LOW,
      ARCH_STD_AVG,
      ARCH_STD_HIGH
    ),

    // 3.2 Infrastructure protection, access and physical security (10%)
    makeItem(
      34,
      'module3',
      '3.2',
      'Location of hospital’s critical services and equipment in relation to local hazards',
      'A',
      2.5,
      'average',
      'No protection measures taken; subject to damage, failure and disruption of critical services and hospital operations',
      'Partial measures to protect critical services from local hazards are taken; subject to damage with some disruption',
      'Many measures are taken to protect critical services; high probability hospital will operate with no or limited disruption'
    ),
    makeItem(
      35,
      'module3',
      '3.2',
      'Hospital access routes',
      'A',
      2.5,
      'high',
      'Access routes subject to obstacles and damage that would impede access and function',
      'Access routes subject to some obstacles and damage that would not impede access and function',
      'No or minor potential for obstacles or damage that would impede access and function'
    ),
    makeItem(
      36,
      'module3',
      '3.2',
      'Emergency exits and evacuation routes',
      'A',
      2.5,
      'high',
      'Exit and evacuation routes are not clearly marked and many are blocked',
      'Some exit and evacuation routes are marked and most are clear of obstacles',
      'All exit and evacuation routes are clearly marked and free of obstacles'
    ),
    makeItem(
      37,
      'module3',
      '3.2',
      'Physical security of building, equipment, staff and patients',
      'A',
      2.5,
      'high',
      'No measures are in place',
      'Some physical security protection is in place (e.g. locked storage, asset tracking and inventory control)',
      'Wide range of security measures in place (design/layout, physical barriers, access control, door security, locked storage)'
    ),

    // 3.3.1 Electrical systems (10%)
    makeItem(
      38,
      'module3',
      '3.3.1',
      'Capacity of alternative sources of electricity (e.g. generators)',
      'A',
      2,
      'average',
      'Alternate source(s) missing, covers < 30% of demand in critical areas, or manual start only',
      'Alternate source(s) covers 31–70% of demand in critical areas and starts automatically in < 10 seconds',
      'Alternate source(s) start automatically in < 10 seconds and cover > 70% of demand in critical areas'
    ),
    makeItem(
      39,
      'module3',
      '3.3.1',
      'Regular tests of alternative sources of electricity in critical areas',
      'A',
      1,
      'high',
      'Tested at full load every 3 months or more',
      'Tested at full load every 1 to 3 months',
      'Tested at full load at least monthly'
    ),
    makeItem(
      40,
      'module3',
      '3.3.1',
      'Condition and safety of alternative source(s) of electricity',
      'A',
      1.5,
      'high',
      'No alternate sources; generators are in poor condition; no protective measures',
      'Generators are in fair condition; some measures provide partial protection and security',
      'Generators are in good condition, well-secured and in good working order for emergencies'
    ),
    makeItem(
      41,
      'module3',
      '3.3.1',
      'Condition and safety of electrical equipment, cables and cable ducts',
      'A',
      0.8,
      'high',
      'Electrical equipment, power lines, cables and ducts are in poor condition; no protective measures',
      'In fair condition; some measures provide partial protection and security',
      'In good condition, well-secured and in good working order'
    ),
    makeItem(
      42,
      'module3',
      '3.3.1',
      'Redundant system for the local electric power supply',
      'A',
      0.8,
      'average',
      'There is only one entrance for the local power supply',
      'There are two entrances for the local power supply',
      'There are more than two entrances for the local power supply'
    ),
    makeItem(
      43,
      'module3',
      '3.3.1',
      'Condition and safety of control panels, overload breaker switches and cables',
      'A',
      0.5,
      'average',
      'Control panels or other elements are in poor condition; no protective measures',
      'In fair condition; some measures provide partial protection',
      'In good condition, well-protected and in good working order'
    ),
    makeItem(
      44,
      'module3',
      '3.3.1',
      'Lighting system for critical areas of the hospital',
      'A',
      1.0,
      'high',
      'Poor level of lighting; no protective measures',
      'Lighting is satisfactory in the critical areas; some measures provide partial protection',
      'Good levels of lighting and protection measures in place'
    ),
    makeItem(
      45,
      'module3',
      '3.3.1',
      'Condition and safety of internal and external lighting systems',
      'A',
      0.8,
      'high',
      'Internal and external lighting systems are in poor condition; no protective measures',
      'In fair condition; some measures provide partial protection',
      'In good condition, well-protected and in good working order'
    ),
    makeItem(
      46,
      'module3',
      '3.3.1',
      'External electrical systems installed for hospital usage',
      'A',
      0.8,
      'high',
      'No electrical substations installed for hospital demands',
      'Substations installed; some measures provide partial protection, vulnerable to damage or do not provide enough power',
      'Electrical substations installed, well-protected, and provide enough power to the hospital in an emergency or disaster'
    ),
    makeItem(
      47,
      'module3',
      '3.3.1',
      'Emergency maintenance and restoration of electric power supply and alternative sources',
      'A',
      0.8,
      'high',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.2 Telecommunication systems (5%)
    makeItem(
      48,
      'module3',
      '3.3.2',
      'Condition and safety of antennas',
      'A',
      0.4,
      'high',
      'Antennas and bracing in poor condition; no protective measures',
      'Antennas and bracing are in fair condition; some measures provide partial protection',
      'Antennas and bracing are in good condition, well-secured and protection measures are in place',
      true,
      'IF THERE ARE NO ANTENNAS, LEAVE BOXES BLANK.'
    ),
    makeItem(
      49,
      'module3',
      '3.3.2',
      'Condition and safety of low- and extra-low-voltage systems (Internet and telephone)',
      'A',
      0.6,
      'average',
      'Low voltage systems in poor condition; no protective measures',
      'Low voltage systems in fair condition; some measures provide partial protection',
      'Good condition, well-secured and other protection measures in place'
    ),
    makeItem(
      50,
      'module3',
      '3.3.2',
      'Alternative communication systems',
      'A',
      1.25,
      'high',
      'Alternate communications systems do not exist, are in poor condition, or do not function',
      'Hospital-wide alternate communications system in fair condition, not tested on an annual basis',
      'Alternate communication system in good condition and tested at least annually'
    ),
    makeItem(
      51,
      'module3',
      '3.3.2',
      'Condition and safety of telecommunications equipment and cables',
      'A',
      0.25,
      'high',
      'Telecommunications equipment and cables are in poor condition; no protective measures',
      'Equipment and cables are in fair condition; some measures provide partial protection',
      'In good condition, well-secured and protected from hazards'
    ),
    makeItem(
      52,
      'module3',
      '3.3.2',
      'Effect of external telecommunications systems on hospital communications',
      'A',
      0.25,
      'average',
      'External telecommunications systems cause major interference with hospital communications',
      'External telecommunications systems cause moderate interference with hospital communications',
      'External communications cause no interference with hospital communications'
    ),
    makeItem(
      53,
      'module3',
      '3.3.2',
      'Safety of sites for telecommunication systems',
      'A',
      0.5,
      'high',
      'Sites for telecommunications systems are in poor condition, at high risk of failure; no protective measures',
      'Sites in fair condition; some measures provide partial protection',
      'Good condition, well-secured and other protective measures in place'
    ),
    makeItem(
      54,
      'module3',
      '3.3.2',
      'Condition and safety of internal communications systems',
      'A',
      1.5,
      'high',
      'Internal communications systems do not exist or are in poor condition',
      'Internal communications systems are in fair condition, no alternate systems',
      'Internal communications and back-up systems are in good working order'
    ),
    makeItem(
      55,
      'module3',
      '3.3.2',
      'Emergency maintenance and restoration of standard and alternate communications systems',
      'A',
      0.25,
      'average',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.3 Water supply system (10%)
    makeItem(
      56,
      'module3',
      '3.3.3',
      'Water reserves for hospital services and functions',
      'A',
      3.5,
      'average',
      'Sufficient for 24 hours or less, or water tank does not exist',
      'Sufficient for more than 24 hours but less than 72 hours',
      'Guaranteed to cover at least 72 hours'
    ),
    makeItem(
      57,
      'module3',
      '3.3.3',
      'Location of water storage tanks',
      'A',
      1.0,
      'high',
      'The site is vulnerable with high risk of failure (structural, architectural and/or system vulnerabilities)',
      'The site is exposed to moderate risk of failure',
      'The site is not exposed to visually identifiable risks',
      true,
      'IF THE HOSPITAL DOES NOT HAVE A WATER STORAGE TANK, LEAVE BOXES BLANK.'
    ),
    makeItem(
      58,
      'module3',
      '3.3.3',
      'Safety of the water distribution system',
      'A',
      1.2,
      'average',
      'Less than 60% are in good operational condition',
      'Between 60% and 80% are in good condition',
      'Above 80% are in good condition'
    ),
    makeItem(
      59,
      'module3',
      '3.3.3',
      'Alternative water supply to the regular water supply',
      'A',
      3.0,
      'average',
      'Provides less than 30% of daily demand in an emergency or disaster scenario',
      'Provides 30–80% of daily demand in an emergency or disaster scenario',
      'Provides more than 80% of daily demand in an emergency or disaster scenario'
    ),
    makeItem(
      60,
      'module3',
      '3.3.3',
      'Supplementary pumping system',
      'A',
      0.8,
      'high',
      'There is no back-up pump and operational capacity does not meet minimum daily demand',
      'Supplementary pumps are in fair condition but would not meet minimum daily demand for water',
      'All supplementary pumps and back-up systems are operational and would meet minimum demand for water'
    ),
    makeItem(
      61,
      'module3',
      '3.3.3',
      'Emergency maintenance and restoration of water supply',
      'A',
      0.5,
      'high',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.4 Fire protection system (7.5%)
    makeItem(
      62,
      'module3',
      '3.3.4',
      'Condition and safety of the fire protection (passive) system',
      'A',
      2.25,
      'high',
      'Element(s) are subject to damage, and damage would impede function',
      'Element(s) are subject to damage but damage would not impede function',
      'No or minor potential for damage that would impede function'
    ),
    makeItem(
      63,
      'module3',
      '3.3.4',
      'Fire/smoke detection systems',
      'A',
      1.875,
      'high',
      'No system has been installed',
      'System is partially installed, or infrequently maintained and tested',
      'System is installed and well-maintained and tested frequently'
    ),
    makeItem(
      64,
      'module3',
      '3.3.4',
      'Fire suppression systems (automatic and manual)',
      'A',
      1.875,
      'high',
      'No system has been installed; inspections do not occur',
      'System is partially installed, or no maintenance/testing; inspections incomplete or outdated',
      'System is fully installed and regularly maintained and tested frequently; inspections complete and up to date'
    ),
    makeItem(
      65,
      'module3',
      '3.3.4',
      'Water supply for fire suppression',
      'A',
      1.125,
      'high',
      'A source of permanent supply for fire suppression does not exist',
      'Permanent supply available with limited capacity and no maintenance/testing conducted',
      'Permanent water supply with significant capacity available, regularly maintained and frequently tested'
    ),
    makeItem(
      66,
      'module3',
      '3.3.4',
      'Emergency maintenance and restoration of the fire protection system',
      'A',
      0.375,
      'high',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.5 Waste management systems (2.5%)
    makeItem(
      67,
      'module3',
      '3.3.5',
      'Safety of nonhazardous wastewater systems',
      'A',
      0.375,
      'high',
      'System for nonhazardous wastewater disposal does not exist or is in poor condition',
      'System is in fair condition, little or no evidence of compliance and maintenance',
      'Wastewater disposal system is in good condition with good capacity and evidence of compliance and maintenance'
    ),
    makeItem(
      68,
      'module3',
      '3.3.5',
      'Safety of hazardous wastewater and liquid waste',
      'A',
      1,
      'high',
      'System for hazardous wastewater disposal does not exist or is in poor condition',
      'System in fair condition but little or no evidence of compliance and maintenance',
      'Disposal system has good capacity and evidence of compliance and maintenance'
    ),
    makeItem(
      69,
      'module3',
      '3.3.5',
      'Safety of nonhazardous solid waste system',
      'A',
      0.375,
      'high',
      'System for solid waste disposal does not exist or is in poor condition',
      'System is in fair condition, little or no evidence of compliance and maintenance',
      'Disposal system is in good condition with good capacity and evidence of compliance and maintenance'
    ),
    makeItem(
      70,
      'module3',
      '3.3.5',
      'Safety of hazardous solid waste system',
      'A',
      0.5,
      'high',
      'System for hazardous waste disposal does not exist or is in poor condition',
      'System is in fair condition but little or no evidence of compliance and maintenance',
      'Disposal system is in good condition with good capacity and evidence of compliance and maintenance'
    ),
    makeItem(
      71,
      'module3',
      '3.3.5',
      'Emergency maintenance and restoration of all types of hospital waste management systems',
      'A',
      0.25,
      'average',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.6 Fuel storage systems (5%)
    makeItem(
      72,
      'module3',
      '3.3.6',
      'Fuel reserves',
      'A',
      1.5,
      'average',
      'Sufficient for 24 hours or less, or fuel tank does not exist',
      'Sufficient for more than 24 hours but less than 72 hours',
      'Guaranteed to cover at least 72 hours'
    ),
    makeItem(
      73,
      'module3',
      '3.3.6',
      'Condition and safety of above-ground fuel tanks and/or cylinders',
      'A',
      1.5,
      'high',
      'Tanks in poor condition; no anchors or tank enclosure; not safely located with respect to hazards',
      'Tanks in fair condition, anchors/bracing inadequate for major hazards; tank enclosure has some safety measures',
      'Tanks in good condition; anchors and bracing in good condition for major hazards; adequate safety and security',
      true,
      'IF THE HOSPITAL DOES NOT HAVE THESE SERVICES, LEAVE BLANK.'
    ),
    makeItem(
      74,
      'module3',
      '3.3.6',
      'Safe location of fuel storage away from hospital buildings',
      'A',
      1,
      'average',
      'Fuel storage is not accessible and is not located in a secure site',
      'Site in fair condition and fair location in relation to hazards; partial protection',
      'In good condition and good location, well-secured and other protection measures in place; accessible',
      true,
      'IF THERE IS NO FUEL TANK, LEAVE BOXES BLANK.'
    ),
    makeItem(
      75,
      'module3',
      '3.3.6',
      'Condition and safety of the fuel distribution system (valves, hoses, and connections)',
      'A',
      0.75,
      'average',
      'Less than 60% of the system is in safe operational condition',
      'Between 60% and 90% of the system is in good operational condition and has automatic shut-off valves',
      'More than 90% of the system is in good operational condition and has automatic shut-off valves',
      true,
      'IF THERE IS NO FUEL DISTRIBUTION TANK, LEAVE BOXES BLANK.'
    ),
    makeItem(
      76,
      'module3',
      '3.3.6',
      'Emergency maintenance and restoration of fuel reserves',
      'A',
      0.25,
      'average',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.7 Medical gases systems (5%)
    makeItem(
      77,
      'module3',
      '3.3.7',
      'Location of storage areas for medical gases',
      'A',
      1,
      'high',
      'No sites reserved for medical gases, or sites at high risk of failure; no protective measures; not accessible',
      'Reserved areas in fair condition and fair location; some measures provide partial protection',
      'In good condition, well-secured and other protective measures in place; storage is accessible'
    ),
    makeItem(
      78,
      'module3',
      '3.3.7',
      'Safety of storage areas for the medical gas tanks and/or cylinders',
      'A',
      1,
      'high',
      'Tanks and cylinders in poor condition; not secured; personnel not trained to operate equipment',
      'In fair condition, partial protection; anchors/braces inadequate; personnel trained',
      'Good condition, well-secured and protected, good anchors; operated by qualified personnel'
    ),
    makeItem(
      79,
      'module3',
      '3.3.7',
      'Condition and safety of medical gas distribution system (e.g. valves, pipes, connections)',
      'A',
      1,
      'high',
      'Less than 60% of the system is in good working condition',
      'Between 60% and 80% of the system is in good working condition',
      'More than 80% of the system is in good working condition'
    ),
    makeItem(
      80,
      'module3',
      '3.3.7',
      'Condition and safety of medical gas cylinders and related equipment in the hospital',
      'A',
      1,
      'high',
      'Tanks and cylinders in hospital areas in poor condition, no protective measures; not secured',
      'In fair condition; quality of anchors and braces inadequate; partial protection',
      'Good condition, well-secured and protected; anchors are of good quality for major hazards'
    ),
    makeItem(
      81,
      'module3',
      '3.3.7',
      'Availability of alternative sources of medical gases',
      'A',
      0.75,
      'high',
      'Alternative sources are not available',
      'Alternative sources in place but delivery of supplies takes longer than 15 days',
      'Sufficient alternative sources are available at short notice (less than 15 days)'
    ),
    makeItem(
      82,
      'module3',
      '3.3.7',
      'Emergency maintenance and restoration of medical gas systems',
      'A',
      0.25,
      'high',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.3.8 HVAC systems (5%)
    makeItem(
      83,
      'module3',
      '3.3.8',
      'Adequate location of enclosures for HVAC equipment',
      'A',
      0.75,
      'high',
      'HVAC enclosures are not accessible and not located in a safe site; no protective measures',
      'Accessible, located at a safe site; some measures provide partial protection from hazards',
      'Accessible, in a safe location and protected from hazards'
    ),
    makeItem(
      84,
      'module3',
      '3.3.8',
      'Safety of enclosures for HVAC equipment',
      'A',
      1,
      'high',
      'HVAC equipment is not accessible; no protective measures for safe operation and maintenance',
      'HVAC is accessible; some measures provide partial protection',
      'HVAC equipment is accessible, wide range of protection measures in place'
    ),
    makeItem(
      85,
      'module3',
      '3.3.8',
      'Safety and operating condition of HVAC equipment (e.g. boiler, exhaust)',
      'A',
      1,
      'high',
      'HVAC equipment in poor condition, not maintained',
      'In fair condition; partial protection, no regular maintenance',
      'Good condition, well-secured and protected from hazards; regular maintenance and testing of controls/alarms conducted'
    ),
    makeItem(
      86,
      'module3',
      '3.3.8',
      'Adequate supports for ducts and review of flexibility of ducts and piping that cross expansion joints',
      'A',
      0.5,
      'average',
      'Supports are lacking and connections are rigid',
      'Supports are in fair condition or connections are flexible',
      'Supports are in good condition and connections are flexible'
    ),
    makeItem(
      87,
      'module3',
      '3.3.8',
      'Condition and safety of pipes, connections and valves',
      'A',
      0.5,
      'average',
      'Less than 60% of pipes are in good condition; limited protective measures',
      'Between 60% and 80% are in good condition; partial protection against hazards',
      'Above 80% are in good condition and well-secured and protected against hazards'
    ),
    makeItem(
      88,
      'module3',
      '3.3.8',
      'Condition and safety of air-conditioning equipment',
      'A',
      0.5,
      'high',
      'Air-conditioning units in poor condition, not secured',
      'In fair condition; partial protection (e.g. anchors and braces inadequate)',
      'Good condition, well-secured and protected from hazards (anchors of good quality)'
    ),
    makeItem(
      89,
      'module3',
      '3.3.8',
      'Operation of air-conditioning system (including negative pressure areas)',
      'A',
      0.5,
      'high',
      'Air-conditioning system has no capability for establishing zones of the hospital',
      'Can establish zones, no capacity to separate air circulating between high-risk and other areas',
      'Can isolate air from high-risk areas; negative pressure rooms are available'
    ),
    makeItem(
      90,
      'module3',
      '3.3.8',
      'Emergency maintenance and restoration of the HVAC systems',
      'A',
      0.25,
      'high',
      EMERG_MAINT_LOW,
      EMERG_MAINT_AVG,
      EMERG_MAINT_HIGH
    ),

    // 3.4.1 Office and storeroom furnishings and equipment (1.7%)
    makeItem(
      91,
      'module3',
      '3.4.1',
      'Safety of shelving and shelf contents',
      'A',
      0.85,
      'high',
      'Shelving is not safely located (or not attached to walls in > 20% of cases in seismic/wind areas)',
      'Shelving safely located and contents secured in 20–80% of cases',
      'More than 80% of shelving and contents safely located, attached to walls, and secured'
    ),
    makeItem(
      92,
      'module3',
      '3.4.1',
      'Safety of computers and printers',
      'A',
      0.85,
      'high',
      'No measures to protect computers from hazards are in place',
      'Computers are in safe locations, some measures offer partial protection from hazards',
      'Computers are in safe locations, well-secured and good protective measures in place'
    ),

    // 3.4.2 Medical and laboratory equipment and supplies (15.3%)
    makeItem(
      93,
      'module3',
      '3.4.2',
      'Safety of medical equipment in operating theatres and recovery rooms',
      'A',
      0.765,
      'high',
      'Operating theatres in unsafe location, equipment lacking/poor condition or no protective measures',
      'Operating theatres in safe location, equipment in fair condition, partial protection',
      'Operating theatres in safe location, equipment in good condition, well-secured and protected'
    ),
    makeItem(
      94,
      'module3',
      '3.4.2',
      'Condition and safety of radiology and imaging equipment',
      'A',
      0.765,
      'high',
      'Radiology/imaging equipment not in safe location, lacking/poor condition or no protective measures',
      'In safe location, fair condition, partial protection',
      'In safe location, good condition, well-secured and good protection'
    ),
    makeItem(
      95,
      'module3',
      '3.4.2',
      'Condition and safety of laboratory equipment and supplies',
      'A',
      0.765,
      'high',
      'Biosafety measures are poor, laboratory equipment lacking/poor condition or no protective measures',
      'Biosafety measures in place, equipment in fair condition, partial protection',
      'Biosafety measures in place, equipment in good condition, well-secured and good protection'
    ),
    makeItem(
      96,
      'module3',
      '3.4.2',
      'Condition and safety of medical equipment in emergency care services unit',
      'A',
      0.765,
      'high',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      97,
      'module3',
      '3.4.2',
      'Condition and safety of medical equipment in intensive or intermediate care unit',
      'A',
      0.765,
      'high',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      98,
      'module3',
      '3.4.2',
      'Condition and safety of equipment and furnishings in the pharmacy',
      'A',
      0.765,
      'average',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      99,
      'module3',
      '3.4.2',
      'Condition and safety of equipment and supplies in the sterilization services',
      'A',
      0.765,
      'high',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      100,
      'module3',
      '3.4.2',
      'Condition and safety of medical equipment for obstetric emergencies and neonatal care',
      'A',
      0.306,
      'high',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      101,
      'module3',
      '3.4.2',
      'Condition and safety of medical equipment and supplies emergency care for burns',
      'A',
      0.306,
      'average',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH
    ),
    makeItem(
      102,
      'module3',
      '3.4.2',
      'Condition and safety of medical equipment for nuclear medicine and radiation therapy',
      'A',
      0.306,
      'blank',
      EQUIP_SAFETY_LOW,
      EQUIP_SAFETY_AVG,
      EQUIP_SAFETY_HIGH,
      true,
      'IF THE HOSPITAL DOES NOT HAVE THESE SERVICES, LEAVE BLANK.'
    ),
    makeItem(
      103,
      'module3',
      '3.4.2',
      'Condition and safety of medical equipment in other services',
      'A',
      0.306,
      'high',
      'More than 30% of equipment is at risk of material or functional failure',
      'Between 10% and 30% of equipment is at risk of loss',
      'Less than 10% of equipment is at risk of loss'
    ),
    makeItem(
      104,
      'module3',
      '3.4.2',
      'Medicines and supplies',
      'A',
      1.836,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      105,
      'module3',
      '3.4.2',
      'Sterilized instruments and other materials',
      'A',
      1.836,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      106,
      'module3',
      '3.4.2',
      'Medical equipment specifically used in emergencies and disasters',
      'A',
      1.53,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      107,
      'module3',
      '3.4.2',
      'Supply of medical gases',
      'A',
      1.836,
      'average',
      'Less than 10 days’ supply',
      'Supply for between 10 and 15 days',
      'Supply for at least 15 days'
    ),
    makeItem(
      108,
      'module3',
      '3.4.2',
      'Mechanical volume ventilators',
      'A',
      0.306,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      109,
      'module3',
      '3.4.2',
      'Electromedical equipment',
      'A',
      0.306,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      110,
      'module3',
      '3.4.2',
      'Life-support equipment',
      'A',
      0.765,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      111,
      'module3',
      '3.4.2',
      'Supplies, equipment or crash carts for cardiopulmonary arrest',
      'A',
      0.306,
      'high',
      'Nonexistent',
      'Crash carts in good condition but cover less than 72 hours at maximum hospital capacity',
      'Crash carts guaranteed in good condition with adequate supplies for at least 72 hours at maximum hospital capacity'
    ),

    // =========================================================================
    // MODULE 4: EMERGENCY AND DISASTER MANAGEMENT (Items 112–151)
    // =========================================================================
    // 4.1 Coordination of emergency and disaster management activities (15%)
    makeItem(
      112,
      'module4',
      '4.1',
      'Hospital Emergency/Disaster Committee',
      'A',
      3,
      'high',
      'Committee does not exist, or 1–3 departments or disciplines represented',
      'Committee exists with 4–5 departments represented, not fulfilling functions effectively',
      'Committee exists with 6 or more departments represented and fulfilling functions effectively'
    ),
    makeItem(
      113,
      'module4',
      '4.1',
      'Committee member responsibilities and training',
      'A',
      1.05,
      'high',
      'Committee does not exist or members are untrained and responsibilities not assigned',
      'Members have received training and have been officially assigned',
      'All members are trained and are actively fulfilling their roles and responsibilities'
    ),
    makeItem(
      114,
      'module4',
      '4.1',
      'Designated emergency and disaster management coordinator',
      'A',
      1.2,
      'high',
      'No staff member assigned responsibilities as the emergency/disaster management coordinator',
      'Coordination tasks assigned to a staff member, not his/her main task',
      'Staff member assigned coordination responsibilities as main task and fulfilling the role'
    ),
    makeItem(
      115,
      'module4',
      '4.1',
      'Preparedness programme for strengthening emergency and disaster response and recovery',
      'A',
      3.75,
      'high',
      'Programme does not exist or no preparedness activities are being implemented',
      'Programme exists and some activities are being implemented',
      'Programme is being fully implemented under the leadership of the Hospital Emergency/Disaster Committee'
    ),
    makeItem(
      116,
      'module4',
      '4.1',
      'Hospital incident management system',
      'A',
      1.2,
      'high',
      'No arrangements for hospital incident management exist',
      'Staff assigned to key positions with no written procedures to operationalize its functions',
      'Procedures exist and are fully operational with properly trained personnel'
    ),
    makeItem(
      117,
      'module4',
      '4.1',
      'Emergency Operations Centre (EOC)',
      'A',
      1.8,
      'average',
      'EOC is not designated or is in an unsafe or insecure location',
      'Designated EOC is in safe, secure, accessible location but with limited immediate operational capacity',
      'EOC is in a safe, secure and accessible location with immediate operational capacity'
    ),
    makeItem(
      118,
      'module4',
      '4.1',
      'Coordination mechanisms and cooperative arrangements with local emergency/disaster management agencies',
      'A',
      1.5,
      'low',
      'No arrangements exist',
      'Arrangements exist but are not fully operational',
      'Arrangements exist and are fully operational'
    ),
    makeItem(
      119,
      'module4',
      '4.1',
      'Coordination mechanisms and cooperative arrangements with the health-care network',
      'A',
      1.5,
      'average',
      'No arrangements exist',
      'Arrangements exist but are not fully operational',
      'Arrangements exist and are fully operational'
    ),

    // 4.2 Hospital emergency and disaster response planning (18%)
    makeItem(
      120,
      'module4',
      '4.2',
      'Hospital emergency or disaster response plan',
      'A',
      6.3,
      'average',
      'Plan is not documented',
      'Documented plan is complete, not easily accessible or not updated within last 12 months',
      'Plan is complete, easily accessible, reviewed/updated at least annually, and resources available'
    ),
    makeItem(
      121,
      'module4',
      '4.2',
      'Hazard-specific subplans',
      'A',
      5.4,
      'average',
      'Hazard-specific response subplans are not documented',
      'Documented plans complete but not easily accessible or not updated within last 12 months',
      'Documented plans complete, reviewed/updated at least annually, and resources available'
    ),
    makeItem(
      122,
      'module4',
      '4.2',
      'Procedures to activate and deactivate plans',
      'A',
      1.26,
      'average',
      'Procedures do not exist or exist only as a document',
      'Procedures exist, personnel trained, not updated or tested annually',
      'Up-to-date procedures exist, personnel trained, and procedures tested at least annually'
    ),
    makeItem(
      123,
      'module4',
      '4.2',
      'Hospital emergency and disaster response plan exercises, evaluation and corrective actions',
      'A',
      3.6,
      'average',
      'Response plan and subplans have not been tested',
      'Response plan or subplans are tested, not tested at least annually',
      'Response plan or subplans tested at least annually and updated according to exercise results'
    ),
    makeItem(
      124,
      'module4',
      '4.2',
      'Hospital recovery plan',
      'A',
      1.44,
      'average',
      'Recovery plan is not documented',
      'Documented plan complete, not easily accessible or not updated within last 12 months',
      'Documented plan complete, easily accessible, and reviewed/updated at least annually'
    ),

    // 4.3 Communication and information management (7%)
    makeItem(
      125,
      'module4',
      '4.3',
      'Emergency internal and external communication',
      'A',
      2.8,
      'average',
      'Central communication system functions inconsistently; operators not trained',
      'System functions appropriately, operators received some training, not tested annually',
      'System functions completely, operators fully trained, and tests conducted at least annually'
    ),
    makeItem(
      126,
      'module4',
      '4.3',
      'External stakeholder directory',
      'A',
      1.75,
      'average',
      'Directory of external stakeholders does not exist',
      'Directory exists but is not current (more than 3 months since update)',
      'Directory is available, up to date, and held by key emergency response staff'
    ),
    makeItem(
      127,
      'module4',
      '4.3',
      'Procedures for communicating with the public and media',
      'A',
      1.4,
      'average',
      'Procedures do not exist, no spokesperson nominated',
      'Procedures exist and nominated spokespersons have been trained',
      'Procedures exist, spokespersons trained, and procedures tested at least annually'
    ),
    makeItem(
      128,
      'module4',
      '4.3',
      'Management of patient information',
      'A',
      1.05,
      'average',
      'Procedures for emergency situations do not exist',
      'Procedures exist and personnel trained, no resources available',
      'Procedures exist, personnel trained, and resources in place for implementation'
    ),

    // 4.4 Human resources (20%)
    makeItem(
      129,
      'module4',
      '4.4',
      'Staff contact list',
      'A',
      3,
      'average',
      'Contact list does not exist',
      'List exists, not current (more than 3 months since update)',
      'List is available and up to date'
    ),
    makeItem(
      130,
      'module4',
      '4.4',
      'Staff availability',
      'A',
      8,
      'average',
      'Less than 50% of staff are available to run each department adequately',
      '50–80% of staff are available',
      '80–100% of staff are available'
    ),
    makeItem(
      131,
      'module4',
      '4.4',
      'Mobilization and recruitment of personnel during an emergency or disaster',
      'A',
      3,
      'average',
      'Procedures do not exist or exist only in a document',
      'Procedures exist and personnel trained, human resources for emergency not available',
      'Procedures exist, personnel trained, and human resources available to meet anticipated needs'
    ),
    makeItem(
      132,
      'module4',
      '4.4',
      'Duties assigned to personnel for emergency or disaster response and recovery',
      'A',
      5,
      'average',
      'Emergency assignments do not exist or are not documented',
      'Duties identified, some (not all) personnel receive written assignments or training',
      'Written duties assigned, and training or exercise conducted for all personnel at least annually'
    ),
    makeItem(
      133,
      'module4',
      '4.4',
      'Well-being of hospital personnel during an emergency or disaster',
      'A',
      1,
      'average',
      'A designated space and measures do not exist',
      'Space has been designated, measures cover less than 72 hours',
      'Measures are ensured for at least 72 hours'
    ),

    // 4.5 Logistics and finance (8%)
    makeItem(
      134,
      'module4',
      '4.5',
      'Agreements with local suppliers and vendors for emergencies and disasters',
      'A',
      2,
      'average',
      'No arrangements exist',
      'Arrangements exist, not fully operational',
      'Arrangements exist and are fully operational'
    ),
    makeItem(
      135,
      'module4',
      '4.5',
      'Transportation during an emergency',
      'A',
      2,
      'average',
      'Ambulances and other vehicles/modes of transportation are not available',
      'Some vehicles available, not in sufficient numbers for a major emergency or disaster',
      'Appropriate vehicles in sufficient numbers are available during emergencies/disasters'
    ),
    makeItem(
      136,
      'module4',
      '4.5',
      'Food and drinking-water during an emergency',
      'A',
      1.6,
      'average',
      'Procedures for food and drinking-water for emergencies are non-existent',
      'Procedures exist, food and drinking-water guaranteed for less than 72 hours',
      'Food and drinking-water for emergencies guaranteed for at least 72 hours'
    ),
    makeItem(
      137,
      'module4',
      '4.5',
      'Financial resources for emergencies and disasters',
      'A',
      2.4,
      'average',
      'Emergency budget or mechanism to access emergency funds is not in place',
      'Funds budgeted and mechanisms available covering less than 72 hours',
      'Sufficient funds are guaranteed for 72 hours or more'
    ),

    // 4.6 Patient care and support services (25%)
    makeItem(
      138,
      'module4',
      '4.6',
      'Continuity of emergency and critical care services',
      'A',
      5,
      'average',
      'Procedures do not exist or exist only as a document',
      'Procedures exist, personnel trained but would not be available at all times',
      'Procedures exist, personnel trained, and resources available at maximum hospital capacity at all times'
    ),
    makeItem(
      139,
      'module4',
      '4.6',
      'Continuity of essential clinical support services',
      'A',
      3.75,
      'high',
      'Procedures do not exist or exist only as a document',
      'Procedures exist and personnel trained but would not be available at all times',
      'Procedures exist, personnel trained, and resources available at maximum hospital capacity at all times'
    ),
    makeItem(
      140,
      'module4',
      '4.6',
      'Expansion of usable space for mass casualty incidents',
      'A',
      2.5,
      'high',
      'Space for expansion has not been identified',
      'Space identified; equipment, supplies, procedures and trained staff available, testing not conducted',
      'Procedures exist and tested, personnel trained, equipment/supplies available to carry out expansion'
    ),
    makeItem(
      141,
      'module4',
      '4.6',
      'Triage for major emergencies and disasters',
      'A',
      3,
      'high',
      'Designated triage location or procedures do not exist',
      'Triage location and procedures exist and personnel trained, not tested for emergency/disaster',
      'Location and procedures exist and tested, personnel trained, resources in place for maximum capacity'
    ),
    makeItem(
      142,
      'module4',
      '4.6',
      'Triage tags and other logistical supplies for mass casualty incidents',
      'A',
      0.75,
      'high',
      SUPPLY_72H_LOW,
      SUPPLY_72H_AVG,
      SUPPLY_72H_HIGH
    ),
    makeItem(
      143,
      'module4',
      '4.6',
      'System for referral, transfer and reception of patients',
      'A',
      2.5,
      'high',
      'Procedures do not exist or exist only as a document',
      'Procedures exist and personnel trained, not tested for emergency/disaster situations',
      'Procedures exist and tested, personnel trained, resources available at maximum capacity'
    ),
    makeItem(
      144,
      'module4',
      '4.6',
      'Infection surveillance, prevention, and control procedures',
      'A',
      3.75,
      'high',
      'Policies and procedures do not exist; standard precautions not followed routinely',
      'Policies exist, standard precautions followed, personnel trained, emergency resources not available',
      'Policies exist, IPC measures in place, personnel trained, resources available at maximum capacity'
    ),
    makeItem(
      145,
      'module4',
      '4.6',
      'Psychosocial services',
      'A',
      2.5,
      'average',
      'Procedures do not exist or exist only as a document',
      'Procedures exist and personnel trained, required resources for emergencies not available',
      'Procedures exist, personnel trained, resources available for maximum hospital capacity'
    ),
    makeItem(
      146,
      'module4',
      '4.6',
      'Post-mortem procedures in a mass fatality incident',
      'A',
      1.25,
      'average',
      'Procedures for mass fatality incident do not exist or exist only as a document',
      'Procedures exist and personnel trained, required resources not available',
      'Procedures exist, personnel trained, resources available for maximum hospital capacity'
    ),

    // 4.7 Evacuation, decontamination and security (7%)
    makeItem(
      147,
      'module4',
      '4.7',
      'Evacuation plan',
      'A',
      3.5,
      'high',
      'Plan does not exist or exists only as a document',
      'Plan exists and personnel trained, tests not conducted regularly',
      'Plan exists, personnel trained, and evacuation drills held at least annually'
    ),
    makeItem(
      148,
      'module4',
      '4.7',
      'Decontamination for chemical/biological hazards',
      'BC',
      1.05,
      'high',
      'No PPE available for immediate use, or no decontamination area exists',
      'PPE available, decontamination areas established, staff training and drills not conducted annually',
      'PPE available for immediate use, decontamination areas established, personnel trained and tested annually'
    ),
    makeItem(
      149,
      'module4',
      '4.7',
      'Personal protection equipment and isolation for infectious diseases and epidemics',
      'B',
      0.35,
      'high',
      'No PPE available for immediate use, or no isolation area exists',
      'Supply < 72 hours of maximum capacity, isolation areas established, training/testing not annual',
      'Supply guaranteed >= 72 hours with alternate resupply, isolation areas established, annual training/testing'
    ),
    makeItem(
      150,
      'module4',
      '4.7',
      'Emergency security procedures',
      'A',
      1.75,
      'high',
      'Emergency security procedures do not exist or exist only as a document',
      'Documented procedures exist and personnel trained, testing not conducted annually',
      'Personnel trained and tests of documented procedures held at least annually'
    ),
    makeItem(
      151,
      'module4',
      '4.7',
      'Computer system network security',
      'A',
      0.35,
      'high',
      'Hospital does not have a computer security system plan and procedures in place',
      'Hospital has a basic cyber security plan but not monitored and updated regularly',
      'Hospital has a cyber security plan in place and it is updated regularly'
    ),
  ];
}

export function createOfficialHsi2026Workbook(year = 2026): HsiYearWorkbook {
  return {
    year,
    updatedAt: `${year}-01-20`,
    horizontalWeights: { ...DEFAULT_HORIZONTAL_WEIGHTS },
    verticalWeights: { ...MODEL_1_VERTICAL_WEIGHTS },
    items: createOfficialHsi2026Items(),
    signatories: OFFICIAL_HSI_2026_SIGNATORIES.map((s) => ({ ...s })),
  };
}

// ============================================================================
// WHO/PAHO HSI COMPUTATION ENGINE (STEP 3 TO STEP 12)
// ============================================================================

export function classifyHsiCategory(safetyIndex: number): HsiCategoryGrade {
  if (safetyIndex >= 0.66) return 'A';
  if (safetyIndex <= 0.35) return 'C';
  return 'B';
}

export interface HsiSubSectionStats {
  id: string;
  moduleId: HsiModuleId;
  parentId?: string;
  isParentSubtotal?: boolean;
  title: string;
  targetWeight: number;
  countLow: number;
  countAverage: number;
  countHigh: number;
  countBlank: number;
  weightedLow: number;
  weightedAverage: number;
  weightedHigh: number;
  weightedTotal: number;
}

export interface HsiModuleStats {
  moduleId: HsiModuleId;
  totalItems: number;
  countLow: number;
  countAverage: number;
  countHigh: number;
  countBlank: number;
  invalidBlankCount: number;
  weightedLow: number;
  weightedAverage: number;
  weightedHigh: number;
  weightedTotal: number;
  crudeIndex: number;
  safetyIndex: number;
  vulnerabilityIndex: number;
  category: HsiCategoryGrade;
  verticalWeight: number;
}

export interface HsiOverallSummary {
  byModule: Record<HsiModuleId, HsiModuleStats>;
  subSectionRows: HsiSubSectionStats[]; // Includes 3.3 and 3.4 subtotal rows in official order
  leafSubSections: HsiSubSectionStats[]; // Leaf only (no double counting)
  totalItems: number;
  totalLow: number;
  totalAverage: number;
  totalHigh: number;
  totalBlank: number;
  totalInvalidBlanks: number;
  horizontalRange: number;
  verticalWeightTotal: number;
  overallSafetyIndex: number;
  overallVulnerabilityIndex: number;
  overallCategory: HsiCategoryGrade;
  weakestModule: HsiModuleStats;
}

export function computeHsiSummary(workbook: HsiYearWorkbook): HsiOverallSummary {
  const hw = workbook.horizontalWeights;
  const vw = workbook.verticalWeights;
  const range = Math.max(0.01, hw.high - hw.low);

  // 1. Compute leaf sub-sections with exact WHO/PAHO proportional blank redistribution
  const leafMap = new Map<string, HsiSubSectionStats>();

  for (const sub of HSI_SUBSECTIONS) {
    const items = workbook.items.filter((it) => it.subSectionId === sub.id);
    let countLow = 0;
    let countAverage = 0;
    let countHigh = 0;
    let countBlank = 0;

    let rawLow = 0;
    let rawAvg = 0;
    let rawHigh = 0;
    let activeWeightSum = 0;

    for (const it of items) {
      if (it.rating === 'blank') {
        countBlank += 1;
        continue;
      }
      activeWeightSum += it.weight;
      if (it.rating === 'low') {
        countLow += 1;
        rawLow += it.weight;
      } else if (it.rating === 'average') {
        countAverage += 1;
        rawAvg += it.weight;
      } else {
        countHigh += 1;
        rawHigh += it.weight;
      }
    }

    // Proportional redistribution to sub.targetWeight when any item is blank (e.g., item 102 in 3.4.2)
    const scale = activeWeightSum > 0 ? sub.targetWeight / activeWeightSum : 0;
    const weightedLow = rawLow * scale;
    const weightedAverage = rawAvg * scale;
    const weightedHigh = rawHigh * scale;
    const weightedTotal = weightedLow + weightedAverage + weightedHigh;

    leafMap.set(sub.id, {
      id: sub.id,
      moduleId: sub.moduleId,
      parentId: sub.parentId,
      title: sub.title,
      targetWeight: sub.targetWeight,
      countLow,
      countAverage,
      countHigh,
      countBlank,
      weightedLow,
      weightedAverage,
      weightedHigh,
      weightedTotal,
    });
  }

  // 2. Build ordered sub-section list with 3.3 and 3.4 parent subtotal rows inserted right before their children
  const buildParentSubtotal = (parentKey: '3.3' | '3.4'): HsiSubSectionStats => {
    const meta = HSI_PARENT_GROUPS[parentKey];
    const children = HSI_SUBSECTIONS.filter((s) => s.parentId === parentKey).map(
      (s) => leafMap.get(s.id)!
    );
    return {
      id: meta.id,
      moduleId: meta.moduleId,
      isParentSubtotal: true,
      title: meta.title,
      targetWeight: meta.targetWeight,
      countLow: children.reduce((acc, c) => acc + c.countLow, 0),
      countAverage: children.reduce((acc, c) => acc + c.countAverage, 0),
      countHigh: children.reduce((acc, c) => acc + c.countHigh, 0),
      countBlank: children.reduce((acc, c) => acc + c.countBlank, 0),
      weightedLow: children.reduce((acc, c) => acc + c.weightedLow, 0),
      weightedAverage: children.reduce((acc, c) => acc + c.weightedAverage, 0),
      weightedHigh: children.reduce((acc, c) => acc + c.weightedHigh, 0),
      weightedTotal: children.reduce((acc, c) => acc + c.weightedTotal, 0),
    };
  };

  const subSectionRows: HsiSubSectionStats[] = [];
  const leafSubSections: HsiSubSectionStats[] = [];
  let inserted33 = false;
  let inserted34 = false;

  for (const sub of HSI_SUBSECTIONS) {
    if (sub.parentId === '3.3' && !inserted33) {
      subSectionRows.push(buildParentSubtotal('3.3'));
      inserted33 = true;
    }
    if (sub.parentId === '3.4' && !inserted34) {
      subSectionRows.push(buildParentSubtotal('3.4'));
      inserted34 = true;
    }
    const stat = leafMap.get(sub.id)!;
    subSectionRows.push(stat);
    leafSubSections.push(stat);
  }

  // 3. Aggregate per module (Step 4–9)
  const byModule = {} as Record<HsiModuleId, HsiModuleStats>;
  let totalItems = 0;
  let totalLow = 0;
  let totalAverage = 0;
  let totalHigh = 0;
  let totalBlank = 0;
  let totalInvalidBlanks = 0;

  for (const modId of HSI_MODULE_ORDER) {
    const modItems = workbook.items.filter((it) => it.moduleId === modId);
    const modLeafs = leafSubSections.filter((s) => s.moduleId === modId);

    const countLow = modLeafs.reduce((acc, s) => acc + s.countLow, 0);
    const countAverage = modLeafs.reduce((acc, s) => acc + s.countAverage, 0);
    const countHigh = modLeafs.reduce((acc, s) => acc + s.countHigh, 0);
    const countBlank = modLeafs.reduce((acc, s) => acc + s.countBlank, 0);
    const invalidBlankCount = modItems.filter(
      (it) => it.rating === 'blank' && !it.allowBlank
    ).length;

    const rawWLow = modLeafs.reduce((acc, s) => acc + s.weightedLow, 0);
    const rawWAvg = modLeafs.reduce((acc, s) => acc + s.weightedAverage, 0);
    const rawWHigh = modLeafs.reduce((acc, s) => acc + s.weightedHigh, 0);
    const rawWTotal = rawWLow + rawWAvg + rawWHigh;

    // Normalize to 100% if an entire sub-section were blank
    const normFactor = rawWTotal > 0 ? 100 / rawWTotal : 0;
    const weightedLow = rawWLow * normFactor;
    const weightedAverage = rawWAvg * normFactor;
    const weightedHigh = rawWHigh * normFactor;
    const weightedTotal = weightedLow + weightedAverage + weightedHigh;

    const crudeIndex =
      (weightedLow * hw.low + weightedAverage * hw.average + weightedHigh * hw.high) /
      100;
    const safetyIndex = Math.max(0, Math.min(1, (crudeIndex - hw.low) / range));
    const vulnerabilityIndex = Math.max(0, Math.min(1, (hw.high - crudeIndex) / range));
    const category = classifyHsiCategory(safetyIndex);

    byModule[modId] = {
      moduleId: modId,
      totalItems: modItems.length,
      countLow,
      countAverage,
      countHigh,
      countBlank,
      invalidBlankCount,
      weightedLow,
      weightedAverage,
      weightedHigh,
      weightedTotal,
      crudeIndex,
      safetyIndex,
      vulnerabilityIndex,
      category,
      verticalWeight: vw[modId],
    };

    totalItems += modItems.length;
    totalLow += countLow;
    totalAverage += countAverage;
    totalHigh += countHigh;
    totalBlank += countBlank;
    totalInvalidBlanks += invalidBlankCount;
  }

  // 4. Overall Hospital Safety Index (Step 10–12)
  const verticalWeightTotal = vw.module2 + vw.module3 + vw.module4;
  const vwNorm = verticalWeightTotal > 0 ? verticalWeightTotal : 100;
  const overallSafetyIndex =
    (byModule.module2.safetyIndex * vw.module2 +
      byModule.module3.safetyIndex * vw.module3 +
      byModule.module4.safetyIndex * vw.module4) /
    vwNorm;
  const overallVulnerabilityIndex = Math.max(0, Math.min(1, 1 - overallSafetyIndex));
  const overallCategory = classifyHsiCategory(overallSafetyIndex);

  const weakestModule = HSI_MODULE_ORDER.map((id) => byModule[id]).sort(
    (a, b) => a.safetyIndex - b.safetyIndex
  )[0];

  return {
    byModule,
    subSectionRows,
    leafSubSections,
    totalItems,
    totalLow,
    totalAverage,
    totalHigh,
    totalBlank,
    totalInvalidBlanks,
    horizontalRange: range,
    verticalWeightTotal,
    overallSafetyIndex,
    overallVulnerabilityIndex,
    overallCategory,
    weakestModule,
  };
}

// ============================================================================
// LOCALSTORAGE MULTI-YEAR PERSISTENCE
// ============================================================================

const HSI_WORKBOOKS_STORAGE_KEY = 'mhkn_hsi_workbooks_v1';

export function loadHsiWorkbooks(): Record<number, HsiYearWorkbook> {
  const fallback: Record<number, HsiYearWorkbook> = {
    2026: createOfficialHsi2026Workbook(2026),
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(HSI_WORKBOOKS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, HsiYearWorkbook>;
    const normalized: Record<number, HsiYearWorkbook> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const yr = Number(k);
      if (Number.isFinite(yr) && v && Array.isArray(v.items)) {
        normalized[yr] = v;
      }
    }
    if (!normalized[2026]) {
      normalized[2026] = createOfficialHsi2026Workbook(2026);
    }
    return normalized;
  } catch {
    return fallback;
  }
}

export function saveHsiWorkbooks(workbooks: Record<number, HsiYearWorkbook>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HSI_WORKBOOKS_STORAGE_KEY, JSON.stringify(workbooks));
  } catch {
    // ignore storage quota errors
  }
}

export function getHsiCategoryStyle(grade: HsiCategoryGrade): {
  textClass: string;
  bgClass: string;
  borderClass: string;
  hex: string;
} {
  if (grade === 'A') {
    return {
      textClass: 'text-emerald-700 dark:text-emerald-300',
      bgClass: 'bg-emerald-50 dark:bg-emerald-950/40',
      borderClass: 'border-emerald-200 dark:border-emerald-800/70',
      hex: '#00A651',
    };
  }
  if (grade === 'B') {
    return {
      textClass: 'text-amber-800 dark:text-amber-300',
      bgClass: 'bg-amber-50 dark:bg-amber-950/40',
      borderClass: 'border-amber-200 dark:border-amber-800/70',
      hex: '#D97706',
    };
  }
  return {
    textClass: 'text-red-700 dark:text-red-300',
    bgClass: 'bg-red-50 dark:bg-red-950/40',
    borderClass: 'border-red-200 dark:border-red-800/70',
    hex: '#DC2626',
  };
}
