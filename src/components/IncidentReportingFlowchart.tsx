import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Hospital,
  Info,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import { K3Emblem } from './K3Emblem';

const PLKK_HOSPITALS = [
  { order: '01', name: 'RSUD Mampang Prapatan', area: 'Jakarta Selatan' },
  { order: '02', name: 'RSUD Tebet', area: 'Jakarta Selatan' },
  { order: '03', name: 'RSUD Kebayoran Lama', area: 'Jakarta Selatan' },
] as const;

type FlowStepId = 1 | 2 | 3 | 4;

interface FlowStepGuide {
  id: FlowStepId;
  actor: string;
  headline: string;
  checklist: string[];
  drawerClass: string;
  titleClass: string;
  closeClass: string;
  checkClass: string;
}

const STEP_GUIDES: Record<FlowStepId, FlowStepGuide> = {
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

export function IncidentReportingFlowchart() {
  const [expanded, setExpanded] = useState(true);
  const [activeStep, setActiveStep] = useState<FlowStepId | null>(null);

  const selectedGuide = activeStep ? STEP_GUIDES[activeStep] : null;

  const toggleStep = (step: FlowStepId) => {
    setActiveStep((prev) => (prev === step ? null : step));
  };

  return (
    <section
      aria-label="Alur Pelaporan Kecelakaan Kerja dan Penyakit Akibat Kerja"
      className="bg-white dark:bg-[#111C2E] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_12px_32px_-16px_rgba(0,84,166,0.22)]"
    >
      {/* Vivid Signature Header Banner */}
      <div className="px-5 py-4 bg-gradient-to-r from-[#003B73] via-[#005EB8] to-[#008E62] text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <K3Emblem white className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display font-bold text-sm sm:text-base text-white leading-snug">
              Alur Pelaporan Kecelakaan Kerja &amp; Penyakit Akibat Kerja (PAK)
            </h3>
            <p className="text-xs text-sky-100/90 mt-0.5">
              4 tahapan resmi penanganan insiden karyawan MHKN · Klik tahapan untuk melihat rincian tugas
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="h-9 px-3.5 rounded-xl border border-white/25 bg-white/15 hover:bg-white/25 text-xs font-semibold text-white inline-flex items-center gap-1.5 backdrop-blur-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{expanded ? 'Ringkas Alur' : 'Tampilkan Alur'}</span>
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {expanded && (
        <div className="p-5 space-y-5">
          {/* Desktop Continuous Color-Coded Step Indicator Track */}
          <div className="hidden lg:grid grid-cols-[1fr_auto_1.08fr_auto_1.58fr_auto_1.22fr] items-center gap-2 px-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0054A6] dark:text-sky-300">
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#0054A6] to-[#0EA5E9] text-white font-mono text-[11px] font-bold flex items-center justify-center shadow-sm shrink-0">
                1
              </span>
              <span>Laporan Awal</span>
              <span className="flex-1 h-0.5 rounded-full bg-gradient-to-r from-[#0EA5E9]/70 to-amber-400/50" />
            </div>
            <ArrowRight className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />

            <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 text-white font-mono text-[11px] font-bold flex items-center justify-center shadow-sm shrink-0">
                2
              </span>
              <span>Form &amp; Investigasi</span>
              <span className="flex-1 h-0.5 rounded-full bg-gradient-to-r from-amber-400/75 to-emerald-500/60" />
            </div>
            <ArrowRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />

            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-mono text-[11px] font-bold flex items-center justify-center shadow-sm shrink-0">
                3
              </span>
              <span>Penanganan Medis (2 Jalur)</span>
              <span className="flex-1 h-0.5 rounded-full bg-gradient-to-r from-emerald-500/70 to-indigo-500/60" />
            </div>
            <ArrowRight className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />

            <div className="flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-300">
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-600 to-[#003B73] text-white font-mono text-[11px] font-bold flex items-center justify-center shadow-sm shrink-0">
                4
              </span>
              <span>Verifikasi &amp; Klaim</span>
            </div>
          </div>

          {/* 4-Stage Vibrant Flowchart Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1.06fr_auto_1.52fr_auto_1.3fr] items-stretch gap-3">
            {/* STAGE 1: KARYAWAN — ELECTRIC SKY / COBALT */}
            <button
              type="button"
              onClick={() => toggleStep(1)}
              aria-pressed={activeStep === 1}
              className={`group min-w-0 text-left rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                activeStep === 1
                  ? 'border-[#0284C7] bg-gradient-to-b from-sky-100/90 via-sky-50/75 to-white dark:from-sky-900/60 dark:via-sky-950/55 dark:to-[#111C2E] ring-2 ring-[#0284C7]/30 shadow-md'
                  : 'border-sky-200/90 dark:border-sky-800/70 bg-gradient-to-b from-sky-50/95 via-white to-sky-50/40 dark:from-sky-950/55 dark:via-[#122238] dark:to-[#111C2E] hover:border-[#0284C7] hover:shadow-md'
              }`}
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-[#0054A6] via-[#0284C7] to-[#38BDF8]" />
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="lg:hidden font-mono text-xs font-bold text-[#0054A6] dark:text-sky-300">
                    01 · Laporan Awal
                  </span>
                  <span className="hidden lg:inline text-[11px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-300">
                    Tahap 01
                  </span>
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0054A6] to-[#0EA5E9] text-white shadow-sm flex items-center justify-center shrink-0">
                    <UserCheck className="w-4.5 h-4.5" />
                  </span>
                </div>

                <div>
                  <h4 className="font-display font-bold text-sm text-[#003B73] dark:text-white">
                    Karyawan
                  </h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
                    Mengalami kecelakaan kerja / PAK dan segera melapor ke Kepala Unit serta Unit Head HSE.
                  </p>
                </div>
              </div>
            </button>

            {/* Connector 1 -> 2 */}
            <div className="flex items-center justify-center">
              <span className="w-7 h-7 rounded-full bg-gradient-to-br from-sky-100 to-amber-100 dark:from-sky-900/70 dark:to-amber-900/70 border border-amber-200/80 dark:border-amber-700/60 flex items-center justify-center shadow-xs">
                <ArrowRight className="w-3.5 h-3.5 hidden lg:block text-amber-600 dark:text-amber-300" />
                <ArrowDown className="w-3.5 h-3.5 lg:hidden text-amber-600 dark:text-amber-300" />
              </span>
            </div>

            {/* STAGE 2: KANIT & UNIT HEAD HSE — WARM AMBER / TANGERINE */}
            <button
              type="button"
              onClick={() => toggleStep(2)}
              aria-pressed={activeStep === 2}
              className={`group min-w-0 text-left rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                activeStep === 2
                  ? 'border-amber-500 bg-gradient-to-b from-amber-100/90 via-amber-50/75 to-white dark:from-amber-900/50 dark:via-amber-950/45 dark:to-[#111C2E] ring-2 ring-amber-500/30 shadow-md'
                  : 'border-amber-200/90 dark:border-amber-800/65 bg-gradient-to-b from-amber-50/95 via-white to-orange-50/35 dark:from-amber-950/45 dark:via-[#1F1C18] dark:to-[#111C2E] hover:border-amber-500 hover:shadow-md'
              }`}
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-400" />
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="lg:hidden font-mono text-xs font-bold text-amber-700 dark:text-amber-300">
                    02 · Form &amp; Investigasi
                  </span>
                  <span className="hidden lg:inline text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Tahap 02
                  </span>
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm flex items-center justify-center shrink-0">
                    <ClipboardCheck className="w-4.5 h-4.5" />
                  </span>
                </div>

                <div>
                  <h4 className="font-display font-bold text-sm text-amber-950 dark:text-white">
                    Kanit &amp; Unit Head HSE
                  </h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
                    Mengisi formulir insiden, melampirkan dokumentasi bukti, serta melakukan investigasi PDCA.
                  </p>
                </div>
              </div>
            </button>

            {/* Connector 2 -> 3 */}
            <div className="flex items-center justify-center">
              <span className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-100 to-emerald-100 dark:from-amber-900/70 dark:to-emerald-900/70 border border-emerald-200/80 dark:border-emerald-700/60 flex items-center justify-center shadow-xs">
                <ArrowRight className="w-3.5 h-3.5 hidden lg:block text-emerald-600 dark:text-emerald-300" />
                <ArrowDown className="w-3.5 h-3.5 lg:hidden text-emerald-600 dark:text-emerald-300" />
              </span>
            </div>

            {/* STAGE 3: FASKES — VIBRANT EMERALD & OCEAN 2-TRACK SPLIT */}
            <button
              type="button"
              onClick={() => toggleStep(3)}
              aria-pressed={activeStep === 3}
              className={`group min-w-0 text-left rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                activeStep === 3
                  ? 'border-emerald-500 bg-gradient-to-b from-emerald-100/85 via-teal-50/70 to-white dark:from-emerald-900/50 dark:via-emerald-950/45 dark:to-[#111C2E] ring-2 ring-emerald-500/30 shadow-md'
                  : 'border-emerald-200/90 dark:border-emerald-800/70 bg-gradient-to-b from-emerald-50/90 via-white to-teal-50/45 dark:from-emerald-950/45 dark:via-[#0F2422] dark:to-[#111C2E] hover:border-emerald-500 hover:shadow-md'
              }`}
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-[#00A651] via-emerald-500 to-teal-400" />
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="lg:hidden font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300 block">
                      03 · Penanganan Medis
                    </span>
                    <span className="hidden lg:block text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Tahap 03
                    </span>
                    <h4 className="font-display font-bold text-sm text-emerald-950 dark:text-white mt-0.5">
                      Faskes Penanganan
                    </h4>
                  </div>
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm flex items-center justify-center shrink-0">
                    <Hospital className="w-4.5 h-4.5" />
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-sky-200/90 dark:border-sky-800/70 bg-sky-50/85 dark:bg-sky-950/55 p-2.5 space-y-1">
                    <p className="text-[11px] font-bold text-[#0054A6] dark:text-sky-300 flex items-center gap-1">
                      <Stethoscope className="w-3.5 h-3.5 shrink-0" />
                      <span>Internal · Rawat Jalan</span>
                    </p>
                    <p className="font-display font-bold text-xs text-[#003B73] dark:text-white">
                      IGD MHKN
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      Penanganan medis awal di IGD Mayapada Hospital Kuningan.
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-200/90 dark:border-emerald-800/70 bg-emerald-50/85 dark:bg-emerald-950/55 p-2.5 space-y-1">
                    <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Eksternal · Rawat Inap</span>
                    </p>
                    <p className="font-display font-bold text-xs text-emerald-950 dark:text-white">
                      RS / Faskes (PLKK)
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      Rujukan RS Pemerintah terdekat sesuai instruksi BPJSTK.
                    </p>
                  </div>
                </div>
              </div>
            </button>

            {/* Connector 3 -> 4 */}
            <div className="flex items-center justify-center">
              <span className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-100 to-indigo-100 dark:from-emerald-900/70 dark:to-indigo-900/70 border border-indigo-200/80 dark:border-indigo-700/60 flex items-center justify-center shadow-xs">
                <ArrowRight className="w-3.5 h-3.5 hidden lg:block text-indigo-600 dark:text-indigo-300" />
                <ArrowDown className="w-3.5 h-3.5 lg:hidden text-indigo-600 dark:text-indigo-300" />
              </span>
            </div>

            {/* STAGE 4: HUMAN CAPITAL <-> BPJSTK — ROYAL INDIGO & EMERALD SHIELD */}
            <button
              type="button"
              onClick={() => toggleStep(4)}
              aria-pressed={activeStep === 4}
              className={`group min-w-0 text-left rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                activeStep === 4
                  ? 'border-indigo-500 bg-gradient-to-b from-indigo-100/90 via-indigo-50/75 to-white dark:from-indigo-900/55 dark:via-indigo-950/50 dark:to-[#111C2E] ring-2 ring-indigo-500/30 shadow-md'
                  : 'border-indigo-200/90 dark:border-indigo-800/70 bg-gradient-to-b from-indigo-50/95 via-white to-blue-50/45 dark:from-indigo-950/50 dark:via-[#161D38] dark:to-[#111C2E] hover:border-indigo-500 hover:shadow-md'
              }`}
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-[#0054A6] to-[#00A651]" />
              <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="lg:hidden font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300 block">
                      04 · Verifikasi &amp; Klaim
                    </span>
                    <span className="hidden lg:block text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                      Tahap 04
                    </span>
                    <h4 className="font-display font-bold text-sm text-indigo-950 dark:text-white mt-0.5">
                      Human Capital
                    </h4>
                  </div>
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-[#003B73] text-white shadow-sm flex items-center justify-center shrink-0">
                    <Users className="w-4.5 h-4.5" />
                  </span>
                </div>

                <p className="text-[11.5px] text-slate-700 dark:text-slate-300 leading-snug">
                  Verifikasi akhir laporan investigasi &amp; pengurusan jaminan kerja.
                </p>

                <div className="pt-2 border-t border-indigo-200/70 dark:border-indigo-800/60 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                    <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                    <span>Koordinasi Klaim JKK</span>
                  </div>
                  <div className="rounded-xl bg-gradient-to-r from-[#003B73] via-[#0054A6] to-[#008E62] text-white px-3 py-2 flex items-center gap-2.5 shadow-xs min-w-0 overflow-hidden">
                    <ShieldCheck className="w-4.5 h-4.5 text-emerald-300 shrink-0" />
                    <div className="min-w-0 leading-tight">
                      <span className="block font-display font-bold text-xs tracking-wide">
                        BPJSTK
                      </span>
                      <span className="block text-[10.5px] font-medium text-sky-100 leading-snug break-words">
                        BPJS Ketenagakerjaan
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </button>
          </div>

          {/* Interactive Step Detail Drawer (accented dynamically by selected stage) */}
          {selectedGuide && (
            <div className={`rounded-xl border px-4 py-3.5 space-y-2 ${selectedGuide.drawerClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={`text-xs font-bold ${selectedGuide.titleClass}`}>
                  Rincian Tahap {selectedGuide.id} · {selectedGuide.actor}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveStep(null)}
                  className={`text-[11px] font-semibold hover:underline cursor-pointer ${selectedGuide.closeClass}`}
                >
                  Tutup rincian
                </button>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300">{selectedGuide.headline}</p>
              <ul className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
                {selectedGuide.checklist.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs text-slate-800 dark:text-slate-200 leading-snug"
                  >
                    <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${selectedGuide.checkClass}`} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Clean Vivid PLKK Reference Strip */}
          <div className="rounded-xl border border-teal-200/80 dark:border-teal-800/60 bg-gradient-to-r from-sky-50/90 via-teal-50/70 to-emerald-50/90 dark:from-[#0C2038] dark:via-[#0B2532] dark:to-[#0A2622] px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 max-w-2xl">
              <span className="w-6 h-6 rounded-lg bg-[#0054A6] text-white flex items-center justify-center shrink-0 mt-0.5">
                <Info className="w-3.5 h-3.5" />
              </span>
              <div className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                <span className="font-bold text-[#003B73] dark:text-sky-200">
                  Ketentuan Rujukan PLKK (Instruksi BPJSTK):{' '}
                </span>
                Per Januari 2024, pelayanan PLKK (Rawat Inap) diarahkan ke RS Pemerintah terdekat
                sampai ada keputusan terbaru.
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-800 dark:text-slate-100 shrink-0">
              {PLKK_HOSPITALS.map((rs, idx) => (
                <span key={rs.name} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-5 h-5 rounded-md bg-emerald-600/15 dark:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 font-mono text-[10.5px] font-bold inline-flex items-center justify-center tabular-nums">
                    {rs.order}
                  </span>
                  <span className="font-semibold">{rs.name}</span>
                  {idx < PLKK_HOSPITALS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="hidden sm:inline text-teal-400 dark:text-teal-700 ml-2"
                    >
                      ·
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
