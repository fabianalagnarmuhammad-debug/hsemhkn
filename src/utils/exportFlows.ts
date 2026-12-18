/**
 * Data alur proses per bagian untuk Export Semua Data.
 *
 * Seluruh alur diambil dari data yang memang ada di aplikasi:
 * - Alur pelaporan insiden: STEP_GUIDES (src/data/incidentFlowData.ts).
 * - Alur modul katalog: flowchartChain + subFlows (flowPath & checklist)
 *   pada MODULE_CATALOG (src/data/flowchartCatalog.ts).
 * - Alur strip pada workspace terkait (KDM, Limbah B3, Pest Control,
 *   Air Limbah, Inventaris) sesuai label tahap pada antarmukanya.
 *
 * Bagian tanpa alur terdefinisi tidak diberi alur karangan.
 */
import { MODULE_CATALOG } from '../data/flowchartCatalog';
import { STEP_GUIDES } from '../data/incidentFlowData';
import type { ModuleDefinition } from '../types/hse';
import type { ExportFlowData } from './exportAllData';

/** Alur resmi pelaporan kecelakaan kerja & PAK (4 tahapan). */
export const INCIDENT_FLOW: ExportFlowData = {
  title: 'Alur Pelaporan Kecelakaan Kerja & Penyakit Akibat Kerja (PAK)',
  steps: [STEP_GUIDES[1], STEP_GUIDES[2], STEP_GUIDES[3], STEP_GUIDES[4]].map(
    (guide) => ({
      label: guide.actor,
      owner: guide.actor,
      description: `${guide.headline} ${guide.checklist.join(' ')}`,
    })
  ),
};

/** Alur data Kawasan Dilarang Merokok (strip pada KdmWorkspace). */
export const KDM_FLOW: ExportFlowData = {
  title: 'Alur Data Kawasan Dilarang Merokok',
  steps: [
    { label: 'Pemantauan', description: 'Pemantauan kawasan dilarang merokok di area rumah sakit.' },
    { label: 'Checklist', description: 'Pengisian checklist pemantauan KDM.' },
  ],
};

/** Alur data Limbah B3 (strip pada LimbahB3Workspace). */
export const B3_FLOW: ExportFlowData = {
  title: 'Alur Data Limbah B3',
  steps: [
    {
      label: 'Logbook Neraca B3',
      description: 'Pencatatan harian limbah B3 masuk/keluar (input harian, QR TPS, ekspor Excel resmi).',
    },
    { label: 'Pemantauan', description: 'Pemantauan neraca dan kondisi penyimpanan limbah B3 di TPS.' },
    { label: 'Checklist Limbah B3', description: 'Checklist pemeriksaan pengelolaan limbah B3.' },
  ],
};

/** Alur data terintegrasi Pest Control (strip pada PestControlWorkspace). */
export const PEST_FLOW: ExportFlowData = {
  title: 'Alur Data Terintegrasi Pest Control',
  steps: [
    {
      label: 'Sumber Data (Komplain Unit & Temuan Petugas)',
      description: 'Data awal berasal dari komplain unit dan temuan petugas di lapangan.',
    },
    {
      label: 'Grafik Pemantauan Tren',
      description: 'Tren temuan dipantau melalui grafik pemantauan.',
    },
    {
      label: 'Analisis RCA & Tindakan Perbaikan',
      description: 'Analisis akar masalah (RCA) dan penetapan tindakan perbaikan.',
    },
  ],
};

/** Alur data modul Air Limbah (strip pada WaterManagementWorkspace). */
export const WATER_FLOW: ExportFlowData = {
  title: 'Alur Data Modul Air Limbah',
  steps: [
    {
      label: 'Sumber Data: Rekap Debit Air Limbah & Air Bersih/RO',
      description: 'Rekap debit air limbah serta data air bersih dan RO sebagai sumber data awal.',
    },
    { label: 'Pemantauan', description: 'Pemantauan pengelolaan air limbah dan air bersih.' },
    {
      label: 'Pengukuran (Uji Lab & Baku Mutu)',
      description: 'Pengukuran kualitas air melalui uji laboratorium dan pembandingan baku mutu.',
    },
  ],
};

/** Alur pemeriksaan inventaris (banner pada InventoryDataWorkspace). */
export const INVENTORY_FLOW: ExportFlowData = {
  title: 'Alur Pemeriksaan Inventaris',
  steps: [
    {
      label: 'Pendataan B3, Spill Kit & Eye Washer / Body Washer',
      description: 'Pendataan unit inventaris B3, spill kit, dan eye washer/body washer.',
    },
    {
      label: 'Scan Barcode → Ceklis Mingguan & Checklist B3',
      description: 'Pemindaian barcode unit untuk pengisian ceklis mingguan dan checklist B3.',
    },
    {
      label: 'Rekapitulasi Pemantauan Terpusat & Tindak Lanjut',
      description: 'Rekapitulasi hasil pemantauan terpusat dan tindak lanjut temuan.',
    },
  ],
};

/** Alur Laporan Komite K3: HSE menyusun → Disnaker → unggah → HC verifikasi. */
export const KOMITE_K3_FLOW: ExportFlowData = {
  title: 'Alur Laporan Komite K3',
  steps: [
    {
      label: 'HSE Membuat Laporan',
      owner: 'HSE',
      description: 'Unit HSE menyusun laporan Komite K3 (P2K3) per semester.',
    },
    {
      label: 'Input ke Disnaker',
      owner: 'HSE',
      description: 'Laporan diinput/disampaikan ke Disnaker.',
    },
    {
      label: 'Unggah ke Web App',
      owner: 'HSE',
      description: 'Setelah selesai, berkas laporan diunggah pada portal HSE ini.',
    },
    {
      label: 'HC Melihat & Memverifikasi',
      owner: 'HC',
      description: 'Human Capital melihat dan memverifikasi laporan yang terunggah.',
    },
  ],
};

/**
 * Alur dari katalog modul: rantai cabang → modul sebagai langkah utama,
 * subFlow sebagai cabang dengan checklist-nya sebagai keterangan.
 */
export function buildModuleFlow(mod: ModuleDefinition): ExportFlowData {
  if (mod.id === 'k3_laporan_p2k3') return KOMITE_K3_FLOW;
  return {
    title: `Alur ${mod.title}`,
    steps: mod.flowchartChain.map((node) => ({ label: node })),
    branches: mod.subFlows.map((sf) => ({
      label: sf.label,
      description: `${sf.flowPath}. Daftar periksa: ${sf.defaultChecklist.join('; ')}`,
    })),
  };
}

/** Alur katalog modul berdasarkan id modul. */
export function catalogFlow(moduleId: string): ExportFlowData[] {
  const mod = MODULE_CATALOG.find((m) => m.id === moduleId);
  return mod ? [buildModuleFlow(mod)] : [];
}

/** Alur satu subFlow katalog (rantai modul → subFlow terpilih). */
export function subflowFlow(moduleId: string, subflowId: string): ExportFlowData[] {
  const mod = MODULE_CATALOG.find((m) => m.id === moduleId);
  const sf = mod?.subFlows.find((s) => s.id === subflowId);
  if (!mod || !sf) return [];
  return [
    {
      title: `Alur ${sf.label}`,
      steps: [
        ...mod.flowchartChain.map((node) => ({ label: node })),
        {
          label: sf.label,
          description: `${sf.flowPath}. Daftar periksa: ${sf.defaultChecklist.join('; ')}`,
        },
      ],
    },
  ];
}
