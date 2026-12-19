import { AlertTriangle, Bell, CheckCheck, Flame, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import type { ModuleId, RealtimeNotification, SessionUser } from '../types/hse';

interface NotificationCenterProps {
  open: boolean;
  user: SessionUser;
  notifications: RealtimeNotification[];
  wsConnected: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onClose: () => void;
  onMarkAllRead: () => void;
  onOpenTarget: (moduleId?: ModuleId) => void;
  onUpdateApar?: (aparUnitId: string) => void;
}

export function NotificationCenter({
  open,
  user,
  notifications,
  wsConnected,
  soundEnabled,
  onToggleSound,
  onClose,
  onMarkAllRead,
  onOpenTarget,
  onUpdateApar,
}: NotificationCenterProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-md no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Pusat Notifikasi Insiden Real-Time"
      onClick={onClose}
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[88vw] sm:max-w-md bg-white/80 dark:bg-[#0F1C30]/82 backdrop-blur-2xl h-full shadow-2xl flex flex-col border-l border-white/55 dark:border-white/12">
        <div className="px-5 py-4 border-b border-white/50 dark:border-white/10 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Notifikasi Real-Time HSE
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {wsConnected ? 'Tersambung langsung ke server insiden' : 'Menghubungkan ulang saluran real-time...'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Matikan suara peringatan' : 'Aktifkan suara peringatan'}
              aria-label={soundEnabled ? 'Matikan suara peringatan' : 'Aktifkan suara peringatan'}
              className="p-2 rounded-[10px] text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10 cursor-pointer ios-spring"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel notifikasi"
              className="p-2 rounded-[10px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10 cursor-pointer ios-spring"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 py-2.5 bg-white/45 dark:bg-white/[0.04] border-b border-white/50 dark:border-white/10 flex items-center justify-between text-xs">
          <span className="text-slate-600 dark:text-slate-300 font-medium">{notifications.length} notifikasi tercatat</span>
          <button
            type="button"
            onClick={onMarkAllRead}
            className="text-[#0054A6] dark:text-sky-400 hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Tandai semua dibaca</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              <Bell className="w-6 h-6 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              Belum ada notifikasi insiden.
            </div>
          ) : (
            notifications.map((n) => {
              const isUnread = !n.readBy.includes(user.id);
              const isAparExpiry = n.type === 'apar:expiry';
              return (
                <div
                  key={n.id}
                  className={`p-3.5 rounded-[16px] border transition-all ${
                    isUnread
                      ? 'bg-[#EFF6FC]/85 dark:bg-sky-950/45 border-[#0054A6]/25 dark:border-sky-400/25 shadow-xs'
                      : 'bg-white/65 dark:bg-white/[0.05] border-white/60 dark:border-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isAparExpiry && n.aparUnitId && user.role === 'ADMIN' && onUpdateApar) {
                        onUpdateApar(n.aparUnitId);
                      } else {
                        onOpenTarget(n.moduleId);
                      }
                      onClose();
                    }}
                    className="w-full text-left hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        {n.type === 'incident:created' && (
                          <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                        )}
                        {n.type === 'incident:blood_followup' && (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        )}
                        {isAparExpiry && (
                          <Flame className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                        )}
                        <span>{n.title}</span>
                      </p>
                      {isUnread && (
                        <span className="text-[10px] font-semibold text-[#0054A6] dark:text-sky-400 whitespace-nowrap shrink-0">
                          Baru
                        </span>
                      )}
                    </div>
                    {isAparExpiry && n.aparFrequencyLabel && (
                      <p className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 mt-1">
                        Jadwal: {n.aparFrequencyLabel} · Exp {n.aparExpDate}
                      </p>
                    )}
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{n.message}</p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2 font-mono tabular-nums">
                      {new Date(n.createdAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })} · Penerima:{' '}
                      {n.recipients.join(', ')}
                    </p>
                  </button>

                  {isAparExpiry && n.aparUnitId && user.role === 'ADMIN' && onUpdateApar && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Update Exp Date untuk hentikan notifikasi
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateApar(n.aparUnitId!);
                          onClose();
                        }}
                        className="h-7 px-2.5 rounded-md bg-[#0054A6] hover:bg-[#003B73] text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Update APAR</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

interface LiveIncidentToastProps {
  notification: RealtimeNotification | null;
  onDismiss: () => void;
  onInspect: (moduleId?: ModuleId) => void;
}

export function LiveIncidentToast({ notification, onDismiss, onInspect }: LiveIncidentToastProps) {
  if (!notification) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:w-[400px] z-50 bg-[#003B73]/88 backdrop-blur-xl text-white rounded-[18px] p-4 shadow-2xl border border-white/25 no-print"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertTriangle className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-emerald-300">Notifikasi Real-Time Masuk</p>
            <p className="text-sm font-semibold text-white mt-0.5">{notification.title}</p>
            <p className="text-xs text-slate-200 mt-1 leading-relaxed">{notification.message}</p>
            <div className="mt-2.5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onInspect(notification.moduleId);
                  onDismiss();
                }}
                className="text-xs font-semibold text-emerald-300 hover:underline cursor-pointer"
              >
                Buka Laporan Sekarang →
              </button>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup peringatan"
          className="p-1 text-slate-300 hover:text-white rounded cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
