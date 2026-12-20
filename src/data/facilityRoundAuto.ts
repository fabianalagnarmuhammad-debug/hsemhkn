/**
 * Mesin otomatis Ronde Fasilitas.
 *
 * Alur kerja nyata ronde fasilitas FMSGA: staf berkeliling satu lantai
 * seminggu sekali, memotret temuan (mis. "dinding retak") dan memberi
 * caption temuan. Modul ini mengubah daftar temuan (foto + caption +
 * lokasi) menjadi:
 *   1. Ceklis inspeksi resmi MHKN/K3/032/2025-00 (55 butir A–D):
 *      butir yang berkaitan dengan temuan ditandai tidak sesuai
 *      (perlu tindak lanjut) dengan keterangan dari caption temuan;
 *      butir tanpa temuan dianggap sesuai/baik.
 *   2. Notulen MFK FRM/MHG/QRM/003-00 (5 topik a–e) yang tersusun dari
 *      temuan dan kepatuhan ceklis; teksnya tetap dapat diedit HSE.
 *   3. Proyeksi lama (temuanLainnya + documentationPhotos) agar data
 *      ronde lama dan ekspor lama tetap terbaca.
 *
 * Pencocokan caption ke butir ceklis memakai kata kunci deterministik
 * (tanpa AI), sehingga tetap bekerja saat AI Gemini belum aktif.
 * Pengguna dapat mengubah butir terkait secara manual di layar.
 */
import {
  FACILITY_TOUR_TEMPLATE_ITEMS,
  FACILITY_TOUR_TEMPLATE_MAP,
  MFK_MINUTES_DEFAULT_TOPICS,
  computeFacilityTourCompliance,
  formatFacilityTourItemFullLabel,
  isFacilityTourAnswerCompliant,
  type FacilityTourTemplateItem,
} from './facilityTourConfig';
import type {
  FacilityTourCheckEntry,
  FacilityTourFinding,
  FacilityTourFormData,
  FacilityTourMinutesRow,
  FacilityTourPhoto,
} from '../types/hse';

/** Pilihan lantai/area ronde mingguan (satu lantai per ronde). */
export const RONDE_FLOOR_OPTIONS: string[] = [
  'Lantai Basement',
  'Lantai 1',
  'Lantai 2',
  'Lantai 3',
  'Lantai 4',
  'Lantai 5',
  'Lantai 6',
  'Lantai 7',
  'Lantai 8',
  'Lantai 9',
  'Lantai 10',
  'Lantai 11',
  'Lantai 12',
  'Rooftop',
  'Area Luar Gedung',
];

export const RONDE_FINDING_STATUS_OPTIONS: string[] = [
  'On Progress Perbaikan',
  'Perlu Tindak Lanjut Segera',
  'Menunggu Material / Vendor',
  'Selesai Diperbaiki',
  'Sesuai Standar',
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface KeywordRule {
  itemId: string;
  /** Semua kata/frasa ini harus muncul (AND di dalam satu grup). */
  all?: string[];
  /** Salah satu frasa ini cukup (OR). */
  any?: string[];
  score: number;
}

/**
 * Aturan kata kunci caption -> butir ceklis. Urutan tidak menentukan;
 * skor tertinggi menang. Frasa memakai teks ternormalisasi.
 */
const KEYWORD_RULES: KeywordRule[] = [
  // A. Kondisi fisik
  { itemId: 'ft-a-1a', any: ['lantai rusak', 'lantai berlubang', 'lantai retak', 'lantai pecah', 'ubin rusak', 'ubin pecah', 'keramik rusak', 'keramik pecah'], score: 10 },
  { itemId: 'ft-a-1b', any: ['lantai licin', 'licin'], score: 8 },
  { itemId: 'ft-a-2a', any: ['dinding retak', 'tembok retak', 'dinding bolong', 'tembok bolong', 'dinding rusak', 'tembok rusak', 'dinding hancur', 'tembok hancur', 'tembok runtuh', 'dinding runtuh', 'dinding terkelupas', 'cat dinding terkelupas', 'dinding kotor'], score: 10 },
  { itemId: 'ft-a-2b', any: ['dinding berjamur', 'tembok berjamur', 'dinding jamur', 'tembok jamur'], score: 10 },
  { itemId: 'ft-a-2c', any: ['dinding bocor', 'dinding rembes', 'tembok rembes', 'rembesan dinding', 'dinding basah'], score: 10 },
  { itemId: 'ft-a-3a', any: ['plafon rusak', 'plafon bolong', 'plafon berjamur', 'plafon jamur', 'plafon kotor', 'plafon berdebu', 'plafon melendut', 'plafon runtuh'], score: 10 },
  { itemId: 'ft-a-3b', any: ['plafon bocor', 'plafon bekas bocor', 'atap bocor', 'kebocoran plafon', 'tetesan plafon'], score: 10 },
  { itemId: 'ft-a-4a', any: ['komputer rusak', 'listrik peralatan rusak', 'peralatan listrik rusak'], score: 8 },
  { itemId: 'ft-a-4b', any: ['kursi rusak', 'meja rusak', 'kursi patah', 'meja patah'], score: 8 },
  { itemId: 'ft-a-4c', any: ['ergonomi', 'posisi kerja tidak ergonomis'], score: 8 },
  { itemId: 'ft-a-5a', any: ['kabel berantakan', 'kabel tidak rapi', 'sambungan kabel', 'kabel semrawut', 'kabel menjuntai', 'kabel terkelupas', 'kabel terbuka'], score: 10 },
  { itemId: 'ft-a-5b', any: ['saklar rusak', 'stop kontak rusak', 'saklar mati', 'stop kontak mati', 'saklar longgar', 'stop kontak longgar', 'penutup mcb', 'mcb terbuka', 'panel listrik terbuka', 'box app'], score: 9 },
  { itemId: 'ft-a-5c', any: ['beban stop kontak', 'stop kontak berlebih', 'colokan bertumpuk', 'stop kontak overload'], score: 9 },
  { itemId: 'ft-a-5d', any: ['listrik tidak dimatikan', 'peralatan menyala tidak digunakan', 'lampu menyala terus'], score: 8 },
  { itemId: 'ft-a-6a', any: ['ac bocor', 'ac menetes', 'ac mati', 'ac tidak dingin', 'ac berdebu', 'ac kotor', 'ac rusak', 'air ac menetes'], score: 9 },
  { itemId: 'ft-a-6b', any: ['kabel ac langsung', 'ac tanpa stop kontak', 'kabel ac disambung'], score: 9 },
  { itemId: 'ft-a-7a', any: ['jendela rusak', 'ventilasi rusak', 'kaca jendela pecah', 'jendela pecah'], score: 9 },
  { itemId: 'ft-a-7b', any: ['jendela tidak rapat', 'jendela tidak bisa dikunci', 'jendela longgar'], score: 9 },
  { itemId: 'ft-a-8a', any: ['sampah berserakan', 'area kotor', 'ruangan kotor', 'debu', 'berdebu', 'sarang laba', 'serangga', 'kecoa', 'tikus', 'karpet kotor', 'keset kotor', 'lantai kotor', 'tidak bersih'], score: 7 },
  { itemId: 'ft-a-8b', any: ['tumpukan barang', 'barang menumpuk', 'tidak rapi', '5r', 'penyimpanan tidak rapi', 'barang berserakan'], score: 8 },
  // B. Proteksi kebakaran & kedaruratan
  { itemId: 'ft-b-1a', any: ['apar tidak ada', 'apar kurang', 'jumlah apar', 'tidak ada apar', 'apar hilang'], score: 10 },
  { itemId: 'ft-b-1b1', any: ['apar berkarat', 'tabung apar rusak', 'apar rusak', 'selang apar rusak', 'nozel apar rusak', 'apar kedaluwarsa', 'apar kadaluarsa', 'apar expired'], score: 10 },
  { itemId: 'ft-b-1b2', any: ['tekanan apar', 'apar kosong', 'jarum apar', 'pressure apar'], score: 10 },
  { itemId: 'ft-b-1b3', any: ['apar terhalang', 'apar tertutup barang', 'apar sulit dijangkau'], score: 10 },
  { itemId: 'ft-b-1b4', any: ['kartu apar', 'label apar', 'kartu pencatatan apar', 'checklist apar tidak', 'pemantauan apar tidak'], score: 9 },
  { itemId: 'ft-b-2a', any: ['selang hidran', 'selang hydrant', 'hidran tidak ada selang', 'box hidran kosong'], score: 10 },
  { itemId: 'ft-b-2b', any: ['nozel hidran', 'nozzle hidran', 'nozel hydrant'], score: 10 },
  { itemId: 'ft-b-2c', any: ['kartu hidran', 'petunjuk hidran', 'pemantauan hidran', 'hidran bocor', 'hydrant bocor', 'box hidran rusak', 'hidran rusak'], score: 9 },
  { itemId: 'ft-b-3', any: ['sprinkler'], score: 9 },
  { itemId: 'ft-b-4', any: ['detektor', 'detector', 'smoke detector', 'heat detector'], score: 9 },
  { itemId: 'ft-b-5a', any: ['alarm kebakaran tidak ada', 'tidak ada alarm'], score: 9 },
  { itemId: 'ft-b-5b', any: ['alarm kebakaran', 'alarm tidak berfungsi', 'alarm mati', 'mcp rusak', 'manual call point'], score: 9 },
  { itemId: 'ft-b-6', any: ['rambu evakuasi', 'tanda evakuasi', 'exit sign', 'rambu arah evakuasi', 'sign evakuasi'], score: 9 },
  { itemId: 'ft-b-7', any: ['rambu', 'sign', 'dilarang merokok', 'tegangan listrik', 'tegangan tinggi', 'awas jatuh', 'tanda peringatan'], score: 7 },
  { itemId: 'ft-b-8a', any: ['akses pintu', 'pintu masuk terhalang', 'jalur evakuasi terhalang', 'koridor terhalang'], score: 8 },
  { itemId: 'ft-b-8b', any: ['tangga darurat', 'tangga emergency'], score: 9 },
  { itemId: 'ft-b-8c', any: ['pintu darurat terkunci', 'pintu exit terkunci', 'pintu darurat rusak', 'pintu exit rusak', 'pintu emergency'], score: 10 },
  { itemId: 'ft-b-9', any: ['regu keselamatan', 'daftar regu', 'kode kedaruratan', 'tidak hafal kode', 'code red', 'code blue'], score: 8 },
  // C. Sarana penunjang
  { itemId: 'ft-c-1a', any: ['tabung oksigen tidak dirantai', 'oksigen tidak dirantai', 'tabung oksigen miring', 'tabung oksigen jatuh'], score: 10 },
  { itemId: 'ft-c-1b', any: ['tabung oksigen isi kosong', 'oksigen isi dan kosong', 'tabung oksigen bercampur'], score: 10 },
  { itemId: 'ft-c-2a', any: ['bel kamar mandi', 'bel toilet', 'nurse call toilet', 'bel pasien toilet'], score: 9 },
  { itemId: 'ft-c-2b', any: ['handrail', 'pegangan kamar mandi', 'pegangan toilet', 'grab bar'], score: 9 },
  { itemId: 'ft-c-2c', any: ['keran bocor', 'kran bocor', 'jet shower', 'keran rusak', 'kran rusak', 'keran sulit ditutup', 'kran sulit ditutup', 'toilet bocor', 'kloset bocor', 'kloset rusak'], score: 9 },
  { itemId: 'ft-c-2d', any: ['wastafel', 'handsoap', 'sabun cuci tangan', 'bud handsoap'], score: 8 },
  { itemId: 'ft-c-3a', any: ['apd tidak tersedia', 'apd kosong', 'tidak ada apd', 'sarung tangan kosong', 'masker kosong'], score: 9 },
  { itemId: 'ft-c-3b', any: ['apd kurang', 'jumlah apd', 'apd tidak cukup'], score: 9 },
  { itemId: 'ft-c-3c', any: ['tidak memakai apd', 'apd tidak digunakan', 'penggunaan apd', 'tidak menggunakan apd'], score: 9 },
  { itemId: 'ft-c-4', any: ['kotak p3k', 'p3k kosong', 'isi p3k kedaluwarsa', 'isi p3k kadaluarsa'], score: 9 },
  { itemId: 'ft-c-5a', any: ['tempat sampah tidak ada', 'tidak ada tempat sampah', 'tempat sampah kurang', 'tempat sampah rusak'], score: 9 },
  { itemId: 'ft-c-5b', any: ['sampah tercampur', 'pembuangan sampah tidak sesuai', 'sampah tidak dipilah', 'sampah medis tercampur'], score: 9 },
  // D. Material B3
  { itemId: 'ft-d-1', any: ['lemari b3', 'penyimpanan b3', 'gudang b3', 'list b3', 'inventaris b3'], score: 8 },
  { itemId: 'ft-d-2', any: ['msds', 'label b3', 'simbol b3', 'label bahan kimia', 'simbol bahan kimia'], score: 9 },
  { itemId: 'ft-d-3', any: ['spill kit', 'tumpahan b3', 'tumpahan bahan kimia'], score: 9 },
  { itemId: 'ft-d-4', any: ['eye washer tidak ada', 'safety shower tidak ada', 'tidak ada eye washer', 'tidak ada safety shower', 'eyewasher tidak ada'], score: 9 },
  { itemId: 'ft-d-5', any: ['eye washer', 'eyewasher', 'safety shower', 'eye wash'], score: 8 },
];

const STOPWORDS = new Set([
  'di', 'ke', 'dari', 'dan', 'atau', 'yang', 'tidak', 'ada', 'pada', 'ruang',
  'area', 'lantai', 'dekat', 'depan', 'belakang', 'samping', 'atas', 'bawah',
]);

/**
 * Cocokkan caption temuan ke butir ceklis paling relevan.
 * Mengembalikan id butir, atau undefined bila temuan bersifat umum
 * (di luar 55 butir ceklis, tetap tercatat sebagai temuan lapangan).
 */
export function matchFindingToChecklistItem(
  caption: string,
  location = ''
): string | undefined {
  const text = normalizeText(`${caption} ${location}`);
  if (!text) return undefined;

  let bestId: string | undefined;
  let bestScore = 0;
  for (const rule of KEYWORD_RULES) {
    let matched = false;
    if (rule.any) matched = rule.any.some((phrase) => text.includes(normalizeText(phrase)));
    if (!matched && rule.all) matched = rule.all.every((phrase) => text.includes(normalizeText(phrase)));
    if (matched && rule.score > bestScore) {
      bestScore = rule.score;
      bestId = rule.itemId;
    }
  }
  if (bestId) return bestId;

  // Cadangan: tumpang tindih kata dengan judul kelompok + label kondisi.
  const words = new Set(text.split(' ').filter((w) => w.length >= 4 && !STOPWORDS.has(w)));
  if (words.size === 0) return undefined;
  let fallbackId: string | undefined;
  let fallbackScore = 0;
  for (const tpl of FACILITY_TOUR_TEMPLATE_ITEMS) {
    const labelWords = normalizeText(`${tpl.groupTitle} ${tpl.conditionLabel}`)
      .split(' ')
      .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
    const hits = labelWords.filter((w) => words.has(w)).length;
    const score = hits * 2;
    if (hits >= 2 && score > fallbackScore) {
      fallbackScore = score;
      fallbackId = tpl.id;
    }
  }
  return fallbackId;
}

export function checklistItemLabel(itemId?: string): string {
  if (!itemId) return 'Temuan umum (di luar ceklis)';
  const tpl = FACILITY_TOUR_TEMPLATE_MAP[itemId];
  return tpl ? formatFacilityTourItemFullLabel(tpl) : 'Temuan umum (di luar ceklis)';
}

/** Usulan tindak lanjut bawaan dari butir ceklis terkait. */
export function suggestTindakLanjut(finding: Pick<FacilityTourFinding, 'caption' | 'checklistItemId'>): string {
  const tpl = finding.checklistItemId ? FACILITY_TOUR_TEMPLATE_MAP[finding.checklistItemId] : undefined;
  if (tpl) {
    return `Perbaikan ${tpl.groupTitle.toLowerCase()} (${tpl.conditionLabel.toLowerCase()}) sesuai temuan: ${finding.caption.trim()}`;
  }
  return `Tindak lanjut perbaikan sesuai temuan: ${finding.caption.trim()}`;
}

function unsafeAnswer(tpl: FacilityTourTemplateItem): 'Ya' | 'Tidak' {
  return tpl.safeAnswer === 'Ya' ? 'Tidak' : 'Ya';
}

/**
 * Susun 55 butir ceklis dari temuan: butir terkait temuan menjadi
 * tidak sesuai dengan keterangan caption + lokasi; butir lain sesuai.
 */
export function buildAutoChecklistItems(
  findings: FacilityTourFinding[],
  floorLabel: string
): FacilityTourCheckEntry[] {
  const byItem = new Map<string, FacilityTourFinding[]>();
  for (const finding of findings) {
    if (!finding.checklistItemId) continue;
    const list = byItem.get(finding.checklistItemId) ?? [];
    list.push(finding);
    byItem.set(finding.checklistItemId, list);
  }
  return FACILITY_TOUR_TEMPLATE_ITEMS.map((tpl) => {
    const related = byItem.get(tpl.id) ?? [];
    if (related.length === 0) {
      return {
        id: tpl.id,
        section: tpl.section,
        answer: tpl.safeAnswer,
        lokasiArea: floorLabel,
        keterangan: '',
      };
    }
    const locations = Array.from(
      new Set(related.map((f) => f.location.trim()).filter(Boolean))
    );
    const notes = related.map((f) => {
      const loc = f.location.trim();
      return loc ? `${f.caption.trim()} (${loc})` : f.caption.trim();
    });
    return {
      id: tpl.id,
      section: tpl.section,
      answer: unsafeAnswer(tpl),
      lokasiArea: locations.join(', ') || floorLabel,
      keterangan: notes.join('; '),
    };
  });
}

function findingLine(finding: FacilityTourFinding, index: number): string {
  const loc = finding.location.trim();
  const base = loc ? `${finding.caption.trim()} — ${loc}` : finding.caption.trim();
  const action = finding.tindakLanjut?.trim();
  return action ? `${index + 1}. ${base}. Tindak lanjut: ${action}` : `${index + 1}. ${base}`;
}

const EDUCATION_KEYWORDS = ['kode kedaruratan', 'tidak hafal', 'sosialisasi', 'edukasi', 'pelatihan', 'code red', 'code blue', 'code grey', 'apd tidak digunakan', 'tidak memakai apd', 'tidak menggunakan apd'];
const MONITORING_KEYWORDS = ['checklist', 'ceklist', 'pemantauan', 'suhu', 'kelembapan', 'kartu pencatatan', 'kartu apar', 'kartu hidran', 'bud', 'kedaluwarsa', 'kadaluarsa', 'expired', 'tidak update', 'belum diisi', 'tidak terisi', 'logbook', 'list b3', 'inventaris b3'];
const RISK_KEYWORDS = ['runtuh', 'hancur', 'retak', 'listrik', 'tegangan', 'mcb', 'bocor', 'kebocoran', 'licin', 'terkunci', 'terhalang', 'tangga darurat', 'pintu darurat', 'jalur evakuasi', 'tumpahan'];

function findingsMatching(findings: FacilityTourFinding[], keywords: string[]): FacilityTourFinding[] {
  return findings.filter((f) => {
    const text = normalizeText(`${f.caption} ${f.location}`);
    return keywords.some((k) => text.includes(normalizeText(k)));
  });
}

/**
 * Susun 5 baris notulen MFK (topik a–e) dari temuan + kepatuhan ceklis.
 * Teks hasil susunan ini menjadi draf awal; HSE dapat mengeditnya
 * sebelum dokumen diekspor.
 */
export function buildAutoNotulenRows(
  findings: FacilityTourFinding[],
  data: Pick<FacilityTourFormData, 'gambaranUmum' | 'items' | 'daftarHadir'>,
  defaultPic: string
): FacilityTourMinutesRow[] {
  const floor = data.gambaranUmum.namaSatkerRuangan || 'area ronde';
  const comp = computeFacilityTourCompliance(data.items);
  // PIC tercetak sebagai daftar nama penanggung jawab seperti contoh;
  // HSE dapat mengeditnya per topik sebelum ekspor.
  const picOf = (_list: FacilityTourFinding[]): string => defaultPic;
  const statusOf = (list: FacilityTourFinding[], fallback: string): string => {
    const statuses = list.map((f) => f.status?.trim()).filter(Boolean) as string[];
    return (
      statuses.find((s) => /segera/i.test(s)) ||
      statuses.find((s) => /progress|tindak lanjut|menunggu/i.test(s)) ||
      statuses[0] ||
      fallback
    );
  };

  const educationFindings = findingsMatching(findings, EDUCATION_KEYWORDS);
  const monitoringFindings = findingsMatching(findings, MONITORING_KEYWORDS);
  const riskFindings = findingsMatching(findings, RISK_KEYWORDS);
  const plainFindingLine = (finding: FacilityTourFinding, index: number): string => {
    const caption = finding.caption.trim();
    const loc = finding.location.trim();
    const withLoc =
      loc && !caption.toLowerCase().includes(loc.toLowerCase()) ? `${caption} di ${loc}` : caption;
    return `${index + 1}. ${withLoc}.`;
  };

  const row1List = findings;
  const tanggalInsp = data.gambaranUmum.tanggalInspeksi
    ? (() => {
        const d = new Date(`${data.gambaranUmum.tanggalInspeksi}T00:00:00`);
        if (Number.isNaN(d.getTime())) return data.gambaranUmum.tanggalInspeksi;
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        return `${dd}/${mm}/${d.getFullYear()}`;
      })()
    : '';
  const row1Text =
    findings.length === 0
      ? `Ronde fasilitas di ${floor} tidak menemukan temuan fisik sarana, prasarana, dan fasilitas ruangan. Seluruh ${comp.applicable} indikator ceklis yang berlaku dalam kondisi sesuai standar (${comp.pct}%).`
      : `Berdasarkan Formulir Inspeksi Keselamatan di Ruangan/Instalasi ${floor}${tanggalInsp ? ` tanggal ${tanggalInsp}` : ''}, dicatat temuan fisik sarana, prasarana, dan fasilitas ruangan yang memerlukan tindak lanjut perbaikan:\n${row1List.map(plainFindingLine).join('\n')}`;

  const compliantLabels = (section: string): string[] =>
    FACILITY_TOUR_TEMPLATE_ITEMS.filter((tpl) => tpl.section === section)
      .filter((tpl) => {
        const entry = data.items.find((e) => e.id === tpl.id);
        return isFacilityTourAnswerCompliant(tpl, entry?.answer ?? tpl.safeAnswer);
      })
      .map((tpl) => tpl.conditionLabel);
  const joinLabels = (labels: string[]): string =>
    labels.length > 0 ? labels.join('; ') : 'tidak ada butir yang sesuai';
  const nonCompText =
    comp.nonCompliantItems.length > 0
      ? comp.nonCompliantItems
          .map(({ template, entry }) => {
            const loc = entry.lokasiArea || floor;
            return `${template.groupTitle} — ${template.conditionLabel}${loc ? ` (${loc})` : ''}`;
          })
          .join('; ')
      : 'tidak ditemukan ketidaksesuaian pada tabel ceklis';
  const generalFindings = findings.filter((f) => !f.checklistItemId);
  const row2Parts: string[] = [
    `1. Kondisi fisik & kelistrikan ${floor}: ${joinLabels(compliantLabels('A'))}.`,
    `2. Catatan ketidaksesuaian pada tabel ceklis fisik ${floor}: ${nonCompText}.`,
    `3. Pemantauan administrasi B3: ${joinLabels(compliantLabels('D'))}.`,
    `4. Sarana proteksi kebakaran & kedaruratan ${floor}: ${joinLabels(compliantLabels('B'))}.`,
    `5. Sarana penunjang & B3 ${floor}: ${joinLabels(compliantLabels('C'))}.`,
  ];
  if (generalFindings.length > 0) {
    row2Parts.push(
      `Temuan lapangan di luar butir ceklis:\n${generalFindings.map(findingLine).join('\n')}`
    );
  }
  row2Parts.push(
    `Kepatuhan ceklis inspeksi A–D: ${comp.compliant}/${comp.applicable} indikator sesuai (${comp.pct}%), ${comp.nonCompliant} indikator perlu tindak lanjut, ${comp.naCount} NA.`
  );

  const row3Text =
    educationFindings.length > 0
      ? `Berdasarkan hasil temuan wawancara/observasi lapangan pada saat inspeksi di ${floor}, ditemukan kebutuhan edukasi staf:\n${educationFindings.map(findingLine).join('\n')}\nDiperlukan sosialisasi dan edukasi kembali kepada staf terkait kode kedaruratan rumah sakit.`
      : `Staf yang ditemui saat ronde di ${floor} memahami prosedur keselamatan dan kode kedaruratan rumah sakit. Edukasi staf dilanjutkan melalui safety briefing berkala.`;

  const row4Text =
    monitoringFindings.length > 0
      ? `Hasil pengawasan pengujian dan pemantauan program di ${floor}:\n${monitoringFindings.map(findingLine).join('\n')}`
      : `Kartu pemantauan dan checklist berkala di ${floor} terisi dan ter-update. Pengujian fungsi sarana proteksi kebakaran (alarm, tekanan APAR, kelengkapan hidran, sprinkler, detektor) menunjukkan kondisi berfungsi baik, kecuali pada butir yang tercatat sebagai temuan.`;

  const MOISTURE_KEYWORDS = ['bocor', 'kebocoran', 'berjamur', 'jamur', 'lembap', 'lembab', 'serangga', 'laba', 'vektor', 'rembes'];
  const moistureFindings = findingsMatching(findings, MOISTURE_KEYWORDS);
  const structuralFindings = riskFindings.filter((f) => !moistureFindings.includes(f));
  const row5Parts: string[] = [];
  if (structuralFindings.length > 0) {
    row5Parts.push(
      `1. Ditemukan risiko keselamatan struktur dan kelistrikan di ${floor}:\n${structuralFindings.map(findingLine).join('\n')}`
    );
  }
  if (moistureFindings.length > 0) {
    row5Parts.push(
      `${row5Parts.length + 1}. Ditemukan masalah kelembapan, kebocoran, dan vektor lingkungan:\n${moistureFindings.map(findingLine).join('\n')}`
    );
  }
  const row5Text =
    row5Parts.length > 0
      ? `${row5Parts.join('\n')}\nProgram manajemen risiko fasilitas dievaluasi dan direvisi sesuai temuan tersebut.`
      : `Tidak ditemukan risiko keselamatan baru yang memerlukan revisi program manajemen risiko fasilitas di ${floor}. Penilaian ulang dilakukan berkala sesuai jadwal ronde mingguan.`;

  const texts = [row1Text, row2Parts.join('\n'), row3Text, row4Text, row5Text];
  const rowFindings = [row1List, findings, educationFindings, monitoringFindings, riskFindings];
  const hasFindings = findings.length > 0;

  return MFK_MINUTES_DEFAULT_TOPICS.map((topic, idx) => ({
    id: `min-${topic.no}`,
    no: topic.no,
    topikIssue: topic.topikIssue,
    keteranganActionPlan: texts[idx],
    pic: picOf(rowFindings[idx]),
    ket: statusOf(rowFindings[idx], hasFindings ? 'On Progress Perbaikan' : 'Selesai / Sesuai'),
  }));
}

/**
 * Apakah notulen memakai topik MFK 1–5. Data lama tanpa flag
 * useMfkTopics dianggap memakai topik bila rows-nya terisi,
 * agar notulen ronde lama tetap terbaca seperti semula.
 */
export function notulenUsesMfkTopics(
  notulen: FacilityTourFormData['notulen'] | undefined
): boolean {
  if (!notulen) return false;
  return notulen.useMfkTopics ?? (notulen.rows?.length ?? 0) > 0;
}

/**
 * Susun isi notulen bebas dari temuan: ringkasan ronde, daftar temuan
 * beserta tindak lanjutnya, dan penutup. Inilah isi notulen bawaan
 * (tanpa topik MFK 1–5); HSE dapat mengeditnya bebas.
 */
export function buildAutoNotulenText(
  findings: FacilityTourFinding[],
  data: Pick<FacilityTourFormData, 'gambaranUmum' | 'items' | 'daftarHadir'>
): string {
  const floor = data.gambaranUmum.namaSatkerRuangan || 'area ronde';
  const comp = computeFacilityTourCompliance(data.items);
  const attendees = (data.daftarHadir?.attendees ?? []).filter((a) => a.namaLengkap.trim());
  const lines: string[] = [];
  lines.push(
    `Ronde fasilitas di ${floor} telah dilaksanakan${attendees.length > 0 ? ` dan diikuti ${attendees.length} peserta` : ''}. Kepatuhan ceklis inspeksi: ${comp.compliant}/${comp.applicable} indikator sesuai (${comp.pct}%), ${comp.nonCompliant} indikator perlu tindak lanjut${comp.naCount > 0 ? `, ${comp.naCount} NA` : ''}.${attendees.length === 0 ? ' Daftar hadir peserta dapat diisi sejak awal ronde; tanda tangan dilakukan secara basah (hard copy) dan dilampirkan pada dokumen ini.' : ''}`
  );
  if (findings.length === 0) {
    lines.push('');
    lines.push(
      'Selama ronde tidak ditemukan temuan yang memerlukan tindak lanjut perbaikan. Seluruh indikator ceklis yang berlaku dalam kondisi sesuai standar, dan pemantauan dilanjutkan sesuai jadwal ronde mingguan berikutnya.'
    );
  } else {
    lines.push('');
    lines.push(`Temuan ronde (${findings.length} temuan):`);
    lines.push(findings.map(findingLine).join('\n'));
    const withAction = findings.filter((f) => f.tindakLanjut?.trim());
    lines.push('');
    lines.push(
      withAction.length > 0
        ? 'Tindak lanjut perbaikan dilaksanakan sesuai rencana pada tiap temuan di atas dan dipantau pada ronde berikutnya.'
        : 'Tindak lanjut perbaikan atas temuan di atas dikoordinasikan dengan unit terkait dan dipantau pada ronde berikutnya.'
    );
  }
  return lines.join('\n');
}

/**
 * Satu baris topik MFK (1–5) dengan teks otomatis dari temuan,
 * dipakai saat HSE menambahkan topik MFK ke notulen.
 */
export function buildMfkTopicRow(
  no: number,
  findings: FacilityTourFinding[],
  data: Pick<FacilityTourFormData, 'gambaranUmum' | 'items' | 'daftarHadir'>,
  defaultPic: string
): FacilityTourMinutesRow | undefined {
  return buildAutoNotulenRows(findings, data, defaultPic).find((row) => row.no === no);
}

/**
 * Turunkan daftar temuan terstruktur dari data ronde lama
 * (butir ceklis tidak sesuai + temuanLainnya + foto dokumentasi),
 * agar ronde yang tersimpan sebelum alur baru tetap terbaca utuh.
 */
export function deriveFindingsFromLegacy(data: FacilityTourFormData): FacilityTourFinding[] {
  if (data.findings && data.findings.length > 0) return data.findings;
  const findings: FacilityTourFinding[] = [];
  const photos = data.documentationPhotos ?? [];
  const usedPhotoIds = new Set<string>();

  for (const entry of data.items) {
    const tpl = FACILITY_TOUR_TEMPLATE_MAP[entry.id];
    if (!tpl) continue;
    const compliant = entry.answer === 'NA' || entry.answer === tpl.safeAnswer;
    if (compliant) continue;
    const photo = photos.find((p) => {
      const captionText = normalizeText(p.caption);
      return captionText && entry.keterangan && captionText.includes(normalizeText(entry.keterangan).slice(0, 24));
    });
    if (photo) usedPhotoIds.add(photo.id);
    findings.push({
      id: `legacy-${entry.id}`,
      caption: entry.keterangan?.trim() || `${tpl.groupTitle} — ${tpl.conditionLabel}`,
      location: entry.lokasiArea || data.gambaranUmum.namaSatkerRuangan,
      checklistItemId: entry.id,
      photoId: photo?.id,
      photoFileName: photo?.fileName,
      tindakLanjut: '',
      status: 'On Progress Perbaikan',
    });
  }

  for (const [idx, text] of (data.temuanLainnya ?? []).entries()) {
    const cleaned = text.replace(/^\[[^\]]+\]\s*/, '').trim();
    if (!cleaned) continue;
    const already = findings.some((f) => normalizeText(f.caption) === normalizeText(cleaned));
    if (already) continue;
    findings.push({
      id: `legacy-text-${idx + 1}`,
      caption: cleaned,
      location: data.gambaranUmum.namaSatkerRuangan,
      checklistItemId: matchFindingToChecklistItem(cleaned, data.gambaranUmum.namaSatkerRuangan),
      tindakLanjut: '',
      status: 'On Progress Perbaikan',
    });
  }

  for (const photo of photos) {
    if (usedPhotoIds.has(photo.id)) continue;
    const caption = photo.caption.trim();
    findings.push({
      id: `legacy-photo-${photo.id}`,
      caption: caption || 'Dokumentasi ronde fasilitas',
      location: data.gambaranUmum.namaSatkerRuangan,
      checklistItemId: matchFindingToChecklistItem(caption, data.gambaranUmum.namaSatkerRuangan),
      photoId: photo.id,
      photoFileName: photo.fileName,
      tindakLanjut: '',
      status: 'On Progress Perbaikan',
    });
  }
  return findings;
}

/**
 * Sinkronkan seluruh proyeksi data ronde dari daftar temuan:
 * ceklis otomatis, temuanLainnya, foto dokumentasi (kolase), dan
 * notulen otomatis (kecuali notulen sudah diedit manual).
 */
export function syncFacilityTourFromFindings(
  data: FacilityTourFormData,
  findings: FacilityTourFinding[],
  photos: FacilityTourPhoto[],
  options: { regenerateNotulen?: boolean } = {}
): FacilityTourFormData {
  const floor = data.gambaranUmum.namaSatkerRuangan;
  const items = buildAutoChecklistItems(findings, floor);
  const photoById = new Map(photos.map((p) => [p.id, p]));
  const documentationPhotos: FacilityTourPhoto[] = findings
    .filter((f) => f.photoId && photoById.has(f.photoId))
    .map((f) => {
      const photo = photoById.get(f.photoId!)!;
      return { ...photo, caption: f.caption.trim() || photo.caption };
    });
  // Foto tanpa temuan terkait tetap dipertahankan sebagai dokumentasi.
  for (const photo of photos) {
    if (!documentationPhotos.some((p) => p.id === photo.id)) {
      documentationPhotos.push(photo);
    }
  }
  const temuanLainnya = findings.map((f) => {
    const loc = f.location.trim();
    return loc ? `[${loc}] ${f.caption.trim()}` : f.caption.trim();
  });
  const shouldRegenerateNotulen = options.regenerateNotulen || !data.notulenEditedManually;
  const defaultPic =
    data.notulen?.rows[0]?.pic || '1. Selamet Efendi\n2. Dedi Handoko\n3. Uli Puspita Sari';
  const useMfkTopics = notulenUsesMfkTopics(data.notulen);
  const notulen = data.notulen
    ? {
        ...data.notulen,
        useMfkTopics,
        // Isi notulen bebas selalu tersusun dari temuan (kecuali sudah diedit manual).
        isiNotulen: shouldRegenerateNotulen
          ? buildAutoNotulenText(findings, { ...data, items })
          : data.notulen.isiNotulen,
        // Topik MFK 1–5 hanya disegarkan bila opsi topik memang dipakai,
        // dan hanya untuk nomor topik yang sedang dipakai HSE.
        rows:
          shouldRegenerateNotulen && useMfkTopics
            ? (() => {
                const fresh = buildAutoNotulenRows(findings, { ...data, items }, defaultPic);
                const activeNos = new Set(data.notulen.rows.map((r) => r.no));
                return activeNos.size > 0 ? fresh.filter((row) => activeNos.has(row.no)) : fresh;
              })()
            : data.notulen.rows,
      }
    : data.notulen;
  return {
    ...data,
    findings,
    items,
    temuanLainnya,
    documentationPhotos,
    documentationDate: data.gambaranUmum.tanggalInspeksi,
    notulen,
    notulenEditedManually: options.regenerateNotulen ? false : data.notulenEditedManually,
  };
}
