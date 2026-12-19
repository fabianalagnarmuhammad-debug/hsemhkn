import { ArrowLeft, ArrowRight, Check, Camera, ClipboardCheck, PenLine } from 'lucide-react';

export type ChecklistWizardStep = 1 | 2 | 3;

interface ChecklistWizardStepHeaderProps {
  step: ChecklistWizardStep;
  onSelectStep: (step: ChecklistWizardStep) => void;
  accentClass?: string;
  stepLabels?: [string, string, string];
}

const DEFAULT_STEP_LABELS: [string, string, string] = [
  'Item Ceklis',
  'Dokumentasi',
  'Paraf & Simpan',
];

const STEP_META: {
  step: ChecklistWizardStep;
  Icon: typeof ClipboardCheck;
}[] = [
  { step: 1, Icon: ClipboardCheck },
  { step: 2, Icon: Camera },
  { step: 3, Icon: PenLine },
];

export function ChecklistWizardStepHeader({
  step,
  onSelectStep,
  accentClass = 'bg-[#0054A6] border-[#0054A6] text-white',
  stepLabels = DEFAULT_STEP_LABELS,
}: ChecklistWizardStepHeaderProps) {
  return (
    <div
      className="grid grid-cols-3 gap-1.5 p-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800"
      role="tablist"
      aria-label="Langkah Pengisian Ceklis"
    >
      {STEP_META.map(({ step: s, Icon }, idx) => {
        const isActive = step === s;
        const isCompleted = step > s;
        const labelText = stepLabels[idx] || DEFAULT_STEP_LABELS[idx];
        return (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectStep(s)}
            className={`min-h-[44px] px-1.5 sm:px-2.5 py-1.5 rounded-lg border text-[10px] sm:text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              isActive
                ? `${accentClass} shadow-xs`
                : isCompleted
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                  : 'bg-white/80 dark:bg-slate-950/60 border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {isCompleted ? (
              <Check className="w-3.5 h-3.5 shrink-0 hidden min-[420px]:block" />
            ) : (
              <Icon className="w-3.5 h-3.5 shrink-0 hidden min-[420px]:block" />
            )}
            <span className="leading-tight text-center">{s}. {labelText}</span>
          </button>
        );
      })}
    </div>
  );
}

interface ChecklistWizardFooterProps {
  step: ChecklistWizardStep;
  onPrev: () => void;
  onNext: () => void;
  onSave?: () => void;
  saving?: boolean;
  saveDisabled?: boolean;
  saveLabel?: string;
  nextStep2Label?: string;
  nextStep3Label?: string;
  primaryButtonClass?: string;
}

export function ChecklistWizardFooter({
  step,
  onPrev,
  onNext,
  onSave,
  saving = false,
  saveDisabled = false,
  saveLabel = 'Simpan Ceklis',
  nextStep2Label = 'Selanjutnya: Dokumentasi',
  nextStep3Label = 'Selanjutnya: Paraf & Simpan',
  primaryButtonClass = 'bg-[#0054A6] hover:bg-[#003B73]',
}: ChecklistWizardFooterProps) {
  return (
    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
      {step > 1 ? (
        <button
          type="button"
          onClick={onPrev}
          className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Sebelumnya</span>
        </button>
      ) : (
        <span className="hidden min-[400px]:block text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Langkah 1 dari 3
        </span>
      )}

      {step < 3 ? (
        <button
          type="button"
          onClick={onNext}
          className={`min-h-[40px] px-4 rounded-lg ${primaryButtonClass} text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer`}
        >
          <span className="whitespace-nowrap">{step === 1 ? nextStep2Label : nextStep3Label}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      ) : (
        <button
          type={onSave ? 'button' : 'submit'}
          onClick={onSave}
          disabled={saving || saveDisabled}
          className="min-h-[40px] px-5 rounded-lg bg-[#00A651] hover:bg-[#008742] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span>{saving ? 'Menyimpan...' : saveLabel}</span>
        </button>
      )}
    </div>
  );
}
