import { ArrowRight, type LucideIcon } from 'lucide-react';
import { K3Emblem } from './K3Emblem';

/**
 * Kartu tahap alur bergaya alur pelaporan insiden: banner gradasi
 * biru-hijau, jalur tahap bernomor berpanah, dan kartu gradasi muda
 * berbilah atas berwarna. Warna mengikuti urutan tahap seperti
 * Peminjaman APD: biru langit → kuning-oranye → hijau zamrud →
 * indigo (merah untuk tahap penolakan).
 */

export type FlowStageState = 'done' | 'active' | 'pending' | 'rejected';

export interface FlowStageStep {
  label: string;
  desc: string;
  icon: LucideIcon;
  state?: FlowStageState;
  badge?: string;
  /** Pakai palet merah (tahap penolakan), bukan palet urutan. */
  danger?: boolean;
  /** Label tahap khusus, mis. "3A" untuk hasil akhir bercabang. */
  stageLabel?: string;
  /** Kartu hasil akhir bercabang: ditampilkan berdampingan berpasangan. */
  branch?: boolean;
}

const PALETTES = [
  {
    cardClasses:
      'border-sky-200/90 dark:border-sky-800/70 bg-gradient-to-b from-sky-50/95 via-white to-sky-50/40 dark:from-sky-950/55 dark:via-[#122238] dark:to-[#111C2E]',
    barClasses: 'bg-gradient-to-r from-[#0054A6] via-[#0284C7] to-[#38BDF8]',
    iconClasses: 'bg-gradient-to-br from-[#0054A6] to-[#0EA5E9]',
    textClasses: 'text-[#0054A6] dark:text-sky-300',
    trackClasses: 'bg-gradient-to-r from-[#0EA5E9]/70 to-amber-400/50',
    ringClasses: 'ring-2 ring-[#0284C7]/40',
  },
  {
    cardClasses:
      'border-amber-200/90 dark:border-amber-800/65 bg-gradient-to-b from-amber-50/95 via-white to-orange-50/35 dark:from-amber-950/45 dark:via-[#1F1C18] dark:to-[#111C2E]',
    barClasses: 'bg-gradient-to-r from-amber-500 via-orange-500 to-amber-400',
    iconClasses: 'bg-gradient-to-br from-amber-500 to-orange-500',
    textClasses: 'text-amber-700 dark:text-amber-300',
    trackClasses: 'bg-gradient-to-r from-amber-400/75 to-emerald-500/60',
    ringClasses: 'ring-2 ring-amber-500/40',
  },
  {
    cardClasses:
      'border-emerald-200/90 dark:border-emerald-800/70 bg-gradient-to-b from-emerald-50/90 via-white to-teal-50/45 dark:from-emerald-950/45 dark:via-[#0F2422] dark:to-[#111C2E]',
    barClasses: 'bg-gradient-to-r from-[#00A651] via-emerald-500 to-teal-400',
    iconClasses: 'bg-gradient-to-br from-emerald-500 to-teal-600',
    textClasses: 'text-emerald-700 dark:text-emerald-300',
    trackClasses: 'bg-gradient-to-r from-emerald-500/70 to-indigo-500/60',
    ringClasses: 'ring-2 ring-emerald-500/40',
  },
  {
    cardClasses:
      'border-indigo-200/90 dark:border-indigo-800/70 bg-gradient-to-b from-indigo-50/95 via-white to-blue-50/45 dark:from-indigo-950/50 dark:via-[#161D38] dark:to-[#111C2E]',
    barClasses: 'bg-gradient-to-r from-indigo-600 via-[#0054A6] to-[#00A651]',
    iconClasses: 'bg-gradient-to-br from-indigo-600 to-[#003B73]',
    textClasses: 'text-indigo-700 dark:text-indigo-300',
    trackClasses: 'bg-gradient-to-r from-indigo-500/60 to-[#00A651]/60',
    ringClasses: 'ring-2 ring-indigo-500/40',
  },
];

const DANGER_PALETTE = {
  cardClasses:
    'border-rose-200/90 dark:border-rose-800/70 bg-gradient-to-b from-rose-50/95 via-white to-rose-50/40 dark:from-rose-950/50 dark:via-[#241218] dark:to-[#111C2E]',
  barClasses: 'bg-gradient-to-r from-rose-600 via-red-500 to-rose-400',
  iconClasses: 'bg-gradient-to-br from-rose-600 to-red-500',
  textClasses: 'text-rose-700 dark:text-rose-300',
  trackClasses: 'bg-gradient-to-r from-rose-400/60 to-rose-500/50',
  ringClasses: 'ring-2 ring-rose-500/40',
};

function paletteOf(step: FlowStageStep, index: number) {
  if (step.danger || step.state === 'rejected') return DANGER_PALETTE;
  return PALETTES[Math.min(index, PALETTES.length - 1)];
}

function StageCard({ step, index, compact }: { step: FlowStageStep; index: number; compact?: boolean }) {
  const palette = paletteOf(step, index);
  const StepIcon = step.icon;
  const muted = step.state === 'pending';
  return (
    <div
      className={`min-w-0 h-full rounded-2xl border overflow-hidden flex flex-col ${palette.cardClasses} ${
        step.state === 'active' ? palette.ringClasses : ''
      } ${muted ? 'opacity-60 saturate-50' : ''}`}
    >
      <div className={`h-1.5 w-full ${palette.barClasses}`} />
      <div className={`${compact ? 'p-3' : 'p-4'} flex-1 flex flex-col gap-2.5`}>
        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className={`w-9 h-9 rounded-xl ${palette.iconClasses} text-white shadow-sm flex items-center justify-center shrink-0`}
          >
            <StepIcon className="w-4 h-4" />
          </span>
          <span className={`font-mono text-[11px] font-bold ${palette.textClasses}`}>
            TAHAP {step.stageLabel ?? index + 1}
          </span>
          {step.badge && (
            <span
              className={`ml-auto font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 ${palette.textClasses}`}
            >
              {step.badge}
            </span>
          )}
        </div>
        <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">{step.label}</p>
        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{step.desc}</p>
      </div>
    </div>
  );
}

function StageCards({ steps, compact }: { steps: FlowStageStep[]; compact?: boolean }) {
  const branchSteps = steps.filter((step) => step.branch);
  if (branchSteps.length >= 2) {
    const mainSteps = steps.filter((step) => !step.branch);
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {mainSteps.map((step) => (
          <StageCard key={step.label} step={step} index={steps.indexOf(step)} compact={compact} />
        ))}
        {/* Hasil akhir bercabang: dua kartu berdampingan (mis. Selesai / Ditolak) */}
        <div className="grid grid-cols-2 gap-3 sm:col-span-2">
          {branchSteps.map((step) => (
            <StageCard key={step.label} step={step} index={steps.indexOf(step)} compact={compact} />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div
      className={`grid grid-cols-1 sm:grid-cols-2 ${steps.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-3`}
    >
      {steps.map((step, i) => (
        <StageCard key={`${step.label}-${i}`} step={step} index={i} compact={compact} />
      ))}
    </div>
  );
}

interface FlowStageCardsProps {
  title: string;
  subtitle: string;
  steps: FlowStageStep[];
  ariaLabel?: string;
  /** Tanpa banner + jalur bernomor, hanya kartu tahap (panel kecil). */
  compact?: boolean;
}

export function FlowStageCards({ title, subtitle, steps, ariaLabel, compact }: FlowStageCardsProps) {
  if (compact) {
    return (
      <div aria-label={ariaLabel ?? title}>
        <StageCards steps={steps} compact />
      </div>
    );
  }
  return (
    <section
      aria-label={ariaLabel ?? title}
      className="bg-white dark:bg-[#111C2E] border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_12px_32px_-16px_rgba(0,84,166,0.22)]"
    >
      <div className="px-5 py-4 bg-gradient-to-r from-[#003B73] via-[#005EB8] to-[#008E62] text-white flex flex-wrap items-center gap-3">
        <K3Emblem white className="w-8 h-8 shrink-0" />
        <div className="min-w-0">
          <h3 className="font-display font-bold text-sm sm:text-base text-white leading-snug">
            {title}
          </h3>
          <p className="text-xs text-sky-100/90 mt-0.5">{subtitle}</p>
        </div>
      </div>
      <div className="p-5 space-y-5">
        {/* Jalur tahap bernomor seperti alur pelaporan insiden */}
        <div className="hidden lg:flex items-center gap-2 px-1">
          {steps
            .filter((step) => !step.branch)
            .map((step) => {
              const i = steps.indexOf(step);
              const palette = paletteOf(step, i);
              const hasBranch = steps.some((s2) => s2.branch);
              return (
                <div key={step.label} className="flex items-center gap-2 flex-1 min-w-0">
                  <div className={`flex items-center gap-2 text-xs font-bold ${palette.textClasses} min-w-0`}>
                    <span
                      className={`w-6 h-6 rounded-full ${palette.iconClasses} text-white font-mono text-[11px] font-bold flex items-center justify-center shadow-sm shrink-0`}
                    >
                      {step.stageLabel ?? i + 1}
                    </span>
                    <span className="whitespace-nowrap">{step.label}</span>
                  </div>
                  {(hasBranch || i < steps.length - 1) && (
                    <>
                      <span className={`flex-1 h-0.5 rounded-full ${palette.trackClasses}`} />
                      <ArrowRight className="w-4 h-4 shrink-0 text-slate-400" />
                    </>
                  )}
                </div>
              );
            })}
          {steps.some((step) => step.branch) ? (
            <div className="flex flex-col gap-1.5 shrink-0">
              {steps
                .filter((step) => step.branch)
                .map((step) => {
                  const i = steps.indexOf(step);
                  const palette = paletteOf(step, i);
                  return (
                    <div
                      key={step.label}
                      className={`flex items-center gap-2 text-xs font-bold ${palette.textClasses}`}
                    >
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      <span
                        className={`h-6 px-1.5 rounded-full ${palette.iconClasses} text-white font-mono text-[11px] font-bold flex items-center justify-center shadow-sm shrink-0`}
                      >
                        {step.stageLabel ?? i + 1}
                      </span>
                      <span className="whitespace-nowrap">{step.label}</span>
                    </div>
                  );
                })}
            </div>
          ) : null}
        </div>
        <StageCards steps={steps} />
      </div>
    </section>
  );
}
