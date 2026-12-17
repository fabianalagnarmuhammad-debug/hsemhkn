/**
 * Data alur resmi pelaporan kecelakaan kerja & PAK (4 tahapan).
 * Dipakai komponen IncidentReportingFlowchart dan ekspor (diagram alur).
 */
export type FlowStepId = 1 | 2 | 3 | 4;

export interface FlowStepGuide {
  id: FlowStepId;
  actor: string;
  headline: string;
  checklist: string[];
  drawerClass: string;
  titleClass: string;
  closeClass: string;
  checkClass: string;
}

export const STEP_GUIDES: Record<FlowStepId, FlowStepGuide> = {
  1: {
    id: 1,
    actor: 'Karyawan (Pelapor)',
    headline: 'Laporkan kejadian sesegera mungkin agar penanganan medis & administrasi tidak tertunda.',
    checklist: [
      'Segera informasikan kejadian kecelakaan kerja, tertusuk jarum, atau gejala PAK ke Kepala Unit (Kanit).',
      'Sampaikan kronologi singkat, lokasi kejadian, dan kondisi cedera kepada Unit Head HSE.',
      'Amankan lokasi atau bukti awal apabila aman dilakukan.',
    ],
    drawerClass:
      'border-sky-300 dark:border-sky-600/60 bg-gradient-to-r from-sky-50 via-blue-50/70 to-white dark:from-sky-950/60 dark:via-[#0F2442] dark:to-[#111C2E]',
    titleClass: 'text-[#00468A] dark:text-sky-200',
    closeClass: 'text-[#0054A6] dark:text-sky-300',
    checkClass: 'text-[#0284C7] dark:text-sky-400',
  },
  2: {
    id: 2,
    actor: 'Kanit & Unit Head HSE',
    headline: 'Dokumentasi resmi dan investigasi PDCA dilakukan bersama oleh Kepala Unit dan Unit Head HSE.',
    checklist: [
      'Input formulir laporan insiden di Portal HSE lengkap dengan foto atau dokumentasi kejadian.',
      'Tetapkan tenggat waktu dan susun analisis Plan-Do-Check-Action (PDCA) bersama unit terkait.',
      'Khusus tertusuk jarum: aktifkan pemantauan cek darah berkala setiap 3 bulan (maks. 3 kali).',
    ],
    drawerClass:
      'border-amber-300 dark:border-amber-600/60 bg-gradient-to-r from-amber-50 via-orange-50/65 to-white dark:from-amber-950/55 dark:via-[#2B1F0F] dark:to-[#111C2E]',
    titleClass: 'text-amber-900 dark:text-amber-200',
    closeClass: 'text-amber-700 dark:text-amber-300',
    checkClass: 'text-amber-600 dark:text-amber-400',
  },
  3: {
    id: 3,
    actor: 'Faskes Penanganan (Internal & Eksternal)',
    headline: 'Pilih jalur penanganan medis sesuai tingkat cedera dan kebutuhan rawat inap.',
    checklist: [
      'Internal — IGD MHKN: Penanganan medis darurat, tindakan awal, dan rawat jalan di Mayapada Hospital Kuningan.',
      'Eksternal — RS/Faskes (PLKK): Apabila membutuhkan rawat inap, rujuk ke RS Pemerintah terdekat sesuai instruksi BPJSTK.',
      'Simpan resume medis / surat keterangan dokter untuk melengkapi berkas klaim.',
    ],
    drawerClass:
      'border-emerald-300 dark:border-emerald-600/60 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-white dark:from-emerald-950/55 dark:via-[#0D2824] dark:to-[#111C2E]',
    titleClass: 'text-emerald-900 dark:text-emerald-200',
    closeClass: 'text-emerald-700 dark:text-emerald-300',
    checkClass: 'text-emerald-600 dark:text-emerald-400',
  },
  4: {
    id: 4,
    actor: 'Human Capital & BPJSTK',
    headline: 'Verifikasi akhir oleh Human Capital dilanjutkan pelaporan dan klaim jaminan kerja ke BPJSTK.',
    checklist: [
      'Human Capital memverifikasi kelengkapan formulir insiden, laporan investigasi PDCA, dan resume medis.',
      'Koordinasi dua arah antara Human Capital dengan BPJSTK untuk pengajuan klaim JKK.',
      'Tindak lanjut pemulihan karyawan dan penutupan kasus di Portal HSE.',
    ],
    drawerClass:
      'border-indigo-300 dark:border-indigo-600/60 bg-gradient-to-r from-indigo-50 via-blue-50/70 to-white dark:from-indigo-950/55 dark:via-[#162044] dark:to-[#111C2E]',
    titleClass: 'text-indigo-900 dark:text-indigo-200',
    closeClass: 'text-indigo-700 dark:text-indigo-300',
    checkClass: 'text-indigo-600 dark:text-indigo-400',
  },
};
