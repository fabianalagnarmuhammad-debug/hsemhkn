import type {
  HseRecord,
  HydrantTestConclusion,
  HydrantTestCondition,
  HydrantTestLeakage,
  HydrantTestPayload,
  HydrantUnit,
  RecordStatus,
} from '../types/hse';

/**
 * Konfigurasi modul Pengujian Hydrant berkala (sub-bagian Uji Coba &
 * Pemeliharaan, modul Proteksi Kebakaran). Hasil pengujian tersimpan
 * sebagai record HSE bermodul `k3_proteksi_kebakaran` dengan
 * subCategory ini dan muatan terstruktur pada `hydrantTestData`.
 */
export const HYDRANT_TEST_SUBCATEGORY = 'Pengujian Hydrant';

export const HYDRANT_TEST_TITLE = 'Pengujian Hydrant Berkala';

export const HYDRANT_TEST_CONDITIONS: HydrantTestCondition[] = [
  'Baik',
  'Perlu Perbaikan',
];

export const HYDRANT_TEST_CONCLUSIONS: HydrantTestConclusion[] = [
  'Berfungsi Baik',
  'Perlu Perbaikan',
];

export const HYDRANT_TEST_LEAKAGE_OPTIONS: HydrantTestLeakage[] = [
  'Tidak Ada Kebocoran',
  'Ada Kebocoran',
];

/** Record hasil Pengujian Hydrant (subCategory atau muatan hydrantTestData). */
export function matchesHydrantTestRecord(rec: HseRecord): boolean {
  return (
    rec.moduleId === 'k3_proteksi_kebakaran' &&
    (rec.subCategory === HYDRANT_TEST_SUBCATEGORY || rec.hydrantTestData != null)
  );
}

export function resolveHydrantTestData(rec: HseRecord): HydrantTestPayload {
  return (
    rec.hydrantTestData ?? {
      hydrantPoint: rec.location,
      testerName: rec.pic,
      hoseCondition: 'Baik',
      nozzleCondition: 'Baik',
      boxCondition: 'Baik',
      leakage: 'Tidak Ada Kebocoran',
      conclusion: rec.status === 'Sesuai' || rec.status === 'Selesai'
        ? 'Berfungsi Baik'
        : 'Perlu Perbaikan',
      followUpNote: rec.notes || undefined,
    }
  );
}

/** Label titik hydrant dari unit inventaris untuk pilihan pada formulir. */
export function hydrantPointLabel(unit: HydrantUnit): string {
  return `${unit.nomor} — ${unit.lokasi} (${unit.lantai})`;
}

/**
 * Usulan kesimpulan dari hasil ukur: berfungsi baik bila selang, nozzle,
 * dan box baik serta tidak ada kebocoran; selain itu perlu perbaikan.
 * Petugas tetap dapat mengubah kesimpulan pada formulir.
 */
export function suggestHydrantTestConclusion(
  data: Pick<
    HydrantTestPayload,
    'hoseCondition' | 'nozzleCondition' | 'boxCondition' | 'leakage'
  >
): HydrantTestConclusion {
  return data.hoseCondition === 'Baik' &&
    data.nozzleCondition === 'Baik' &&
    data.boxCondition === 'Baik' &&
    data.leakage === 'Tidak Ada Kebocoran'
    ? 'Berfungsi Baik'
    : 'Perlu Perbaikan';
}

export function hydrantTestStatus(conclusion: HydrantTestConclusion): RecordStatus {
  return conclusion === 'Berfungsi Baik' ? 'Sesuai' : 'Perlu Tindak Lanjut';
}

export function hydrantTestRiskLevel(
  data: HydrantTestPayload
): 'Rendah' | 'Sedang' | 'Tinggi' {
  if (data.conclusion === 'Berfungsi Baik') return 'Rendah';
  return data.leakage === 'Ada Kebocoran' ? 'Tinggi' : 'Sedang';
}

export function formatHydrantPressure(value?: number): string {
  return typeof value === 'number' && Number.isFinite(value)
    ? `${value.toLocaleString('id-ID')} bar`
    : '-';
}

export function formatHydrantFlow(value?: number): string {
  return typeof value === 'number' && Number.isFinite(value)
    ? `${value.toLocaleString('id-ID')} L/menit`
    : '-';
}

export interface HydrantTestSummary {
  total: number;
  goodCount: number;
  repairCount: number;
  goodPct: number;
  leakageCount: number;
  avgPressureBar: number | null;
  avgFlowLpm: number | null;
}

export function summarizeHydrantTests(records: HseRecord[]): HydrantTestSummary {
  const datas = records.map(resolveHydrantTestData);
  const total = datas.length;
  const goodCount = datas.filter((d) => d.conclusion === 'Berfungsi Baik').length;
  const pressures = datas
    .map((d) => d.pressureBar)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const flows = datas
    .map((d) => d.flowRateLpm)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const avg = (values: number[]) =>
    values.length > 0
      ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10
      : null;
  return {
    total,
    goodCount,
    repairCount: total - goodCount,
    goodPct: total > 0 ? Math.round((goodCount / total) * 100) : 0,
    leakageCount: datas.filter((d) => d.leakage === 'Ada Kebocoran').length,
    avgPressureBar: avg(pressures),
    avgFlowLpm: avg(flows),
  };
}

/** Pengujian terakhir satu unit hydrant untuk kolom Pengujian inventaris. */
export interface LatestHydrantTest {
  /** Tanggal pengujian (YYYY-MM-DD). */
  date: string;
  /** Tanggal tampil, mis. "23 Des 2026". */
  dateLabel: string;
  /** Ringkasan hasil, mis. "Berfungsi Baik · 5 bar". */
  detail: string;
  source: 'pengujian' | 'berita-acara';
}

const ID_MONTHS_SHORT = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

function formatTestDateLabel(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!m) return date;
  return `${Number(m[3])} ${ID_MONTHS_SHORT[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

function normalizePointText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Nomor unit disebut sebagai token utuh di teks titik/area pengujian. */
function mentionsUnitNumber(text: string, nomor: string): boolean {
  const n = normalizePointText(nomor);
  if (!n) return false;
  return ` ${normalizePointText(text)} `.includes(` ${n} `);
}

/**
 * Pengujian terakhir unit hydrant dari record Pengujian Hydrant dan
 * Berita Acara Uji Fungsi Hydrant. Pencocokan utama lewat id unit
 * inventaris; cadangan label titik "Nomor — Lokasi (Lantai)" atau nomor
 * unit disebut utuh. Berita acara lama tanpa id hanya menempel bila
 * nomor unit disebut jelas di area lokasi uji — lokasi bersama seperti
 * "KORIDOR TIMUR" tidak menempel ke banyak unit.
 */
export function latestHydrantTestForUnit(
  unit: HydrantUnit,
  records: HseRecord[]
): LatestHydrantTest | null {
  let best: (LatestHydrantTest & { createdAt: string }) | null = null;
  const consider = (cand: LatestHydrantTest & { createdAt: string }) => {
    if (!cand.date) return;
    if (
      !best ||
      cand.date > best.date ||
      (cand.date === best.date && cand.createdAt > best.createdAt)
    ) {
      best = cand;
    }
  };
  for (const rec of records) {
    if (matchesHydrantTestRecord(rec)) {
      const data = resolveHydrantTestData(rec);
      const point = data.hydrantPoint || rec.location || '';
      const matched =
        data.hydrantUnitId === unit.id ||
        normalizePointText(point) === normalizePointText(hydrantPointLabel(unit)) ||
        mentionsUnitNumber(point, unit.nomor);
      if (!matched) continue;
      const parts = [data.conclusion];
      if (typeof data.pressureBar === 'number') parts.push(formatHydrantPressure(data.pressureBar));
      consider({
        date: rec.date,
        dateLabel: formatTestDateLabel(rec.date),
        detail: parts.join(' · '),
        source: 'pengujian',
        createdAt: rec.createdAt,
      });
    } else if (rec.hydrantBeritaAcaraData) {
      const d = rec.hydrantBeritaAcaraData;
      const area = d.areaLokasi || rec.location || '';
      const matched =
        d.hydrantUnitId === unit.id ||
        (!d.hydrantUnitId && mentionsUnitNumber(area, unit.nomor));
      if (!matched) continue;
      const date = d.tanggalUji || rec.date;
      const parts = ['Berita acara uji fungsi'];
      if (d.tekananAirBar?.trim()) parts.push(`${d.tekananAirBar.trim()} bar`);
      consider({
        date,
        dateLabel: formatTestDateLabel(date),
        detail: parts.join(' · '),
        source: 'berita-acara',
        createdAt: rec.createdAt,
      });
    }
  }
  return best;
}
