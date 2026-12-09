import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import {
  dismissAppToast,
  subscribeToasts,
  type AppToastItem,
  type ToastTone,
} from '../utils/toastBus';

const TONE_META: Record<
  ToastTone,
  {
    icon: typeof CheckCircle2;
    iconBoxClass: string;
    iconClass: string;
    borderClass: string;
    barClass: string;
    labelClass: string;
    ariaRole: 'status' | 'alert';
  }
> = {
  success: {
    icon: CheckCircle2,
    iconBoxClass: 'bg-emerald-500/15 dark:bg-emerald-400/18 border-emerald-500/30',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    borderClass: 'border-emerald-500/35 dark:border-emerald-400/30',
    barClass: 'bg-gradient-to-r from-emerald-500 to-teal-400',
    labelClass: 'text-emerald-700 dark:text-emerald-300',
    ariaRole: 'status',
  },
  warning: {
    icon: AlertTriangle,
    iconBoxClass: 'bg-amber-500/15 dark:bg-amber-400/18 border-amber-500/30',
    iconClass: 'text-amber-600 dark:text-amber-400',
    borderClass: 'border-amber-500/35 dark:border-amber-400/30',
    barClass: 'bg-gradient-to-r from-amber-500 to-orange-400',
    labelClass: 'text-amber-700 dark:text-amber-300',
    ariaRole: 'status',
  },
  error: {
    icon: XCircle,
    iconBoxClass: 'bg-red-500/15 dark:bg-red-400/18 border-red-500/30',
    iconClass: 'text-red-600 dark:text-red-400',
    borderClass: 'border-red-500/35 dark:border-red-400/30',
    barClass: 'bg-gradient-to-r from-red-500 to-rose-500',
    labelClass: 'text-red-700 dark:text-red-300',
    ariaRole: 'alert',
  },
  info: {
    icon: Info,
    iconBoxClass: 'bg-[#0054A6]/15 dark:bg-sky-400/18 border-[#0054A6]/30',
    iconClass: 'text-[#0054A6] dark:text-sky-400',
    borderClass: 'border-[#0054A6]/30 dark:border-sky-400/30',
    barClass: 'bg-gradient-to-r from-[#0054A6] to-[#0EA5E9]',
    labelClass: 'text-[#0054A6] dark:text-sky-300',
    ariaRole: 'status',
  },
};

interface SingleToastCardProps {
  item: AppToastItem;
  onClose: (id: string) => void;
}

function SingleToastCard({ item, onClose }: SingleToastCardProps) {
  const [paused, setPaused] = useState(false);
  const [exiting, setExiting] = useState(false);

  const meta = TONE_META[item.tone];
  const Icon = meta.icon;

  const triggerExit = () => {
    setExiting(true);
    window.setTimeout(() => {
      onClose(item.id);
    }, 220);
  };

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => {
      setExiting(true);
      window.setTimeout(() => {
        onClose(item.id);
      }, 220);
    }, item.durationMs);
    return () => window.clearTimeout(timer);
  }, [item.id, item.durationMs, paused, onClose]);

  return (
    <div
      role={meta.ariaRole}
      aria-live={meta.ariaRole === 'alert' ? 'assertive' : 'polite'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`mhkn-toast-card pointer-events-auto relative overflow-hidden rounded-2xl border ${meta.borderClass} ${
        exiting ? 'mhkn-toast-exit' : 'mhkn-toast-enter'
      }`}
    >
      <div className="p-3.5 pr-3 flex items-start gap-3">
        <div
          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${meta.iconBoxClass}`}
        >
          {item.tone === 'success' ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className={`w-4.5 h-4.5 mhkn-check-svg ${meta.iconClass}`}
              stroke="currentColor"
              strokeWidth={2.3}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="9.5" className="mhkn-check-ring" opacity="0.35" />
              <path d="M7.8 12.4l2.8 2.8 5.6-6.2" className="mhkn-check-path" />
            </svg>
          ) : (
            <Icon className={`w-4 h-4 ${meta.iconClass}`} />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className={`text-xs font-bold leading-snug ${meta.labelClass}`}>{item.title}</p>
          {item.message && (
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
              {item.message}
            </p>
          )}
          {item.actionLabel && item.onAction && (
            <button
              type="button"
              onClick={() => {
                item.onAction?.();
                triggerExit();
              }}
              className={`mt-2 inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer ${meta.labelClass}`}
            >
              <span>{item.actionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={triggerExit}
          aria-label="Tutup notifikasi"
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Subtle animated bottom auto-dismiss progress bar */}
      <div className="h-[3px] w-full bg-slate-200/50 dark:bg-slate-800/70 overflow-hidden">
        <div
          className={`h-full w-full origin-left ${meta.barClass} mhkn-toast-progress`}
          style={{
            animationDuration: `${item.durationMs}ms`,
            animationPlayState: paused ? 'paused' : 'running',
          }}
        />
      </div>
    </div>
  );
}

export function GlassToastStack() {
  const [toasts, setToasts] = useState<AppToastItem[]>([]);

  useEffect(() => {
    return subscribeToasts(setToasts);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-label="Notifikasi aktivitas sistem"
      className="fixed top-4 right-4 z-[120] flex flex-col gap-2.5 w-[min(390px,calc(100vw-2rem))] pointer-events-none no-print"
    >
      {toasts.map((item) => (
        <SingleToastCard key={item.id} item={item} onClose={dismissAppToast} />
      ))}
    </div>
  );
}
