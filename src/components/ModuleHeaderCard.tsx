import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * Kartu header modul seragam mengikuti pola header KDM / Air Limbah /
 * Data Inventaris: ikon modul, label kelompok, judul satu baris, kontrol
 * di kanan, dan strip chip alur di bawahnya. Warna aksen (gradasi ikon,
 * label, chip) mengikuti warna ikon modul di sidebar (NAV_COLOR_STYLES
 * pada Sidebar.tsx) agar konsisten per modul.
 */

export type ModuleHeaderTone =
  | 'mayapadaBlue'
  | 'mayapadaGreen'
  | 'amber'
  | 'rose'
  | 'red'
  | 'orange'
  | 'sky'
  | 'indigo'
  | 'purple'
  | 'lime'
  | 'cyan'
  | 'teal'
  | 'emerald';

export interface ModuleHeaderToneStyle {
  /** Gradasi kotak ikon modul. */
  tile: string;
  /** Warna teks label kelompok. */
  label: string;
  /** Chip alur aktif (utama). */
  chip: string;
  /** Chip alur aktif (pendamping, gradasi). */
  chipAlt: string;
  /** Tombol pilar/sub-bagian aktif. */
  pillarActive: string;
  /** Tombol pilar/sub-bagian tidak aktif. */
  pillarInactive: string;
  /** Lencana nomor pilar tidak aktif. */
  numInactive: string;
}

export const HEADER_TONES: Record<ModuleHeaderTone, ModuleHeaderToneStyle> = {
  mayapadaBlue: {
    tile: 'bg-gradient-to-br from-[#0054A6] to-[#0070D2]',
    label: 'text-[#0054A6] dark:text-sky-400',
    chip: 'bg-[#0054A6] text-white',
    chipAlt: 'bg-gradient-to-r from-[#0054A6] to-[#00A651] text-white',
    pillarActive: 'bg-[#0054A6] text-white border-[#0054A6] shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-[#0054A6]/60 hover:text-[#0054A6] dark:hover:text-sky-300',
    numInactive: 'bg-[#EFF6FC] dark:bg-slate-800 text-[#0054A6] dark:text-sky-300',
  },
  mayapadaGreen: {
    tile: 'bg-gradient-to-br from-[#00994A] to-[#00B85A]',
    label: 'text-[#008742] dark:text-emerald-400',
    chip: 'bg-[#00A651] text-white',
    chipAlt: 'bg-gradient-to-r from-[#00994A] to-[#00B85A] text-white',
    pillarActive: 'bg-[#00A651] text-white border-[#00A651] shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-[#00A651]/60 hover:text-[#008742] dark:hover:text-emerald-300',
    numInactive: 'bg-[#E9F8F0] dark:bg-slate-800 text-[#008742] dark:text-emerald-300',
  },
  amber: {
    tile: 'bg-gradient-to-br from-amber-500 to-amber-600',
    label: 'text-amber-600 dark:text-amber-400',
    chip: 'bg-amber-500 text-white',
    chipAlt: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white',
    pillarActive: 'bg-amber-500 text-white border-amber-500 shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-amber-500/60 hover:text-amber-600 dark:hover:text-amber-300',
    numInactive: 'bg-amber-50 dark:bg-slate-800 text-amber-600 dark:text-amber-300',
  },
  rose: {
    tile: 'bg-gradient-to-br from-rose-600 to-pink-500',
    label: 'text-rose-600 dark:text-rose-400',
    chip: 'bg-rose-600 text-white',
    chipAlt: 'bg-gradient-to-r from-rose-600 to-pink-500 text-white',
    pillarActive: 'bg-rose-600 text-white border-rose-600 shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-300',
    numInactive: 'bg-rose-50 dark:bg-slate-800 text-rose-600 dark:text-rose-300',
  },
  red: {
    tile: 'bg-gradient-to-br from-red-600 to-red-500',
    label: 'text-red-600 dark:text-red-400',
    chip: 'bg-red-600 text-white',
    chipAlt: 'bg-gradient-to-r from-red-600 to-orange-500 text-white',
    pillarActive: 'bg-red-600 text-white border-red-600 shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-red-500/60 hover:text-red-600 dark:hover:text-red-300',
    numInactive: 'bg-red-50 dark:bg-slate-800 text-red-600 dark:text-red-300',
  },
  orange: {
    tile: 'bg-gradient-to-br from-orange-600 to-orange-500',
    label: 'text-orange-600 dark:text-orange-400',
    chip: 'bg-orange-600 text-white',
    chipAlt: 'bg-gradient-to-r from-orange-600 to-amber-500 text-white',
    pillarActive: 'bg-orange-600 text-white border-orange-600 shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-orange-500/60 hover:text-orange-600 dark:hover:text-orange-300',
    numInactive: 'bg-orange-50 dark:bg-slate-800 text-orange-600 dark:text-orange-300',
  },
  sky: {
    tile: 'bg-gradient-to-br from-sky-600 to-sky-500',
    label: 'text-sky-600 dark:text-sky-400',
    chip: 'bg-sky-600 text-white',
    chipAlt: 'bg-gradient-to-r from-sky-600 to-cyan-500 text-white',
    pillarActive: 'bg-sky-600 text-white border-sky-600 shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-sky-500/60 hover:text-sky-600 dark:hover:text-sky-300',
    numInactive: 'bg-sky-50 dark:bg-slate-800 text-sky-600 dark:text-sky-300',
  },
  indigo: {
    tile: 'bg-gradient-to-br from-indigo-600 to-indigo-500',
    label: 'text-indigo-600 dark:text-indigo-400',
    chip: 'bg-indigo-600 text-white',
    chipAlt: 'bg-gradient-to-r from-indigo-600 to-violet-500 text-white',
    pillarActive: 'bg-indigo-600 text-white border-indigo-600 shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-indigo-500/60 hover:text-indigo-600 dark:hover:text-indigo-300',
    numInactive: 'bg-indigo-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-300',
  },
  purple: {
    tile: 'bg-gradient-to-br from-purple-600 to-violet-500',
    label: 'text-purple-600 dark:text-purple-400',
    chip: 'bg-purple-600 text-white',
    chipAlt: 'bg-gradient-to-r from-purple-600 to-violet-500 text-white',
    pillarActive: 'bg-purple-600 text-white border-purple-600 shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-purple-500/60 hover:text-purple-600 dark:hover:text-purple-300',
    numInactive: 'bg-purple-50 dark:bg-slate-800 text-purple-600 dark:text-purple-300',
  },
  lime: {
    tile: 'bg-gradient-to-br from-lime-600 to-green-600',
    label: 'text-lime-700 dark:text-lime-400',
    chip: 'bg-lime-600 text-white',
    chipAlt: 'bg-gradient-to-r from-lime-600 to-green-600 text-white',
    pillarActive: 'bg-lime-600 text-white border-lime-600 shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-lime-500/60 hover:text-lime-700 dark:hover:text-lime-300',
    numInactive: 'bg-lime-50 dark:bg-slate-800 text-lime-700 dark:text-lime-300',
  },
  cyan: {
    tile: 'bg-gradient-to-br from-cyan-600 to-sky-500',
    label: 'text-cyan-600 dark:text-cyan-400',
    chip: 'bg-cyan-600 text-white',
    chipAlt: 'bg-gradient-to-r from-cyan-600 to-sky-500 text-white',
    pillarActive: 'bg-cyan-600 text-white border-cyan-600 shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-cyan-500/60 hover:text-cyan-600 dark:hover:text-cyan-300',
    numInactive: 'bg-cyan-50 dark:bg-slate-800 text-cyan-600 dark:text-cyan-300',
  },
  teal: {
    tile: 'bg-gradient-to-br from-teal-600 to-teal-500',
    label: 'text-teal-600 dark:text-teal-400',
    chip: 'bg-teal-600 text-white',
    chipAlt: 'bg-gradient-to-r from-teal-600 to-emerald-500 text-white',
    pillarActive: 'bg-teal-600 text-white border-teal-600 shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-teal-500/60 hover:text-teal-600 dark:hover:text-teal-300',
    numInactive: 'bg-teal-50 dark:bg-slate-800 text-teal-600 dark:text-teal-300',
  },
  emerald: {
    tile: 'bg-gradient-to-br from-emerald-600 to-green-500',
    label: 'text-emerald-600 dark:text-emerald-400',
    chip: 'bg-emerald-600 text-white',
    chipAlt: 'bg-gradient-to-r from-emerald-600 to-green-500 text-white',
    pillarActive: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
    pillarInactive:
      'bg-white dark:bg-[#111C2E] text-slate-700 dark:text-slate-300 border-[#DCE7F3] dark:border-slate-800 hover:border-emerald-500/60 hover:text-emerald-600 dark:hover:text-emerald-300',
    numInactive: 'bg-emerald-50 dark:bg-slate-800 text-emerald-600 dark:text-emerald-300',
  },
};

/** Kelas chip alur (strip di bawah header) mengikuti nada modul. */
export function headerChipClass(tone: ModuleHeaderTone, active: boolean, alt = false): string {
  const t = HEADER_TONES[tone];
  return `px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
    active
      ? alt
        ? t.chipAlt
        : t.chip
      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
  }`;
}

interface ModuleHeaderCardProps {
  icon: LucideIcon;
  tone: ModuleHeaderTone;
  /** Label kelompok, misalnya "HSE · MHKN" atau "Lingkungan · MHKN". */
  groupLabel: string;
  title: ReactNode;
  /** Keterangan singkat di bawah judul (opsional). */
  subtitle?: ReactNode;
  /** Tombol/kontrol header di sisi kanan. */
  actions?: ReactNode;
  /** Label strip alur, misalnya "Alur Data Inventaris:". */
  stripLabel?: string;
  /** 'chips' untuk deretan chip alur; 'block' untuk navigasi pilar bertingkat. */
  stripLayout?: 'chips' | 'block';
  /** Tanpa kartu luar (untuk header yang sudah berada di dalam kartu halaman). */
  bare?: boolean;
  /** Isi strip alur/navigasi sub-bagian di bawah header. */
  children?: ReactNode;
}

export function ModuleHeaderCard({
  icon: Icon,
  tone,
  groupLabel,
  title,
  subtitle,
  actions,
  stripLabel,
  stripLayout = 'chips',
  bare = false,
  children,
}: ModuleHeaderCardProps) {
  const t = HEADER_TONES[tone];
  return (
    <div
      className={
        bare
          ? undefined
          : 'rounded-2xl border p-5 bg-white border-slate-200/80 shadow-xs dark:bg-slate-900 dark:border-slate-800 dark:shadow-none'
      }
    >
      <div className="page-header page-header-start">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-11 h-11 rounded-xl ${t.tile} text-white flex items-center justify-center shrink-0 shadow-sm`}
          >
            <Icon className="w-6 h-6" />
          </div>
          <div className="min-w-[8.5rem]">
            <div className={`whitespace-nowrap text-[11px] font-bold uppercase tracking-wider ${t.label}`}>
              {groupLabel}
            </div>
            <h1 className="text-lg sm:text-2xl leading-snug font-extrabold tracking-tight mt-0.5 page-header-title">
              {title}
            </h1>
            {subtitle}
          </div>
        </div>

        {actions ? <div className="page-header-actions">{actions}</div> : null}
      </div>

      {children ? (
        stripLayout === 'block' ? (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">{children}</div>
        ) : (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
            {stripLabel ? (
              <span className="font-bold text-slate-500 dark:text-slate-400 mr-1">{stripLabel}</span>
            ) : null}
            {children}
          </div>
        )
      ) : null}
    </div>
  );
}
