import { BarChart3, Bell, ClipboardCheck, QrCode } from 'lucide-react';
import type { AccessRole, WorkspaceView } from '../types/hse';
import type { MobileOpsTab } from './MobileFieldOps';

interface MobileBottomNavProps {
  accessRole?: AccessRole;
  activeView: WorkspaceView;
  mobileOpsTab: MobileOpsTab;
  unreadCount: number;
  onNavigate: (view: WorkspaceView) => void;
  onOpenMobileOpsTab: (tab: MobileOpsTab) => void;
  onOpenNotifications: () => void;
}

export function MobileBottomNav({
  accessRole,
  activeView,
  mobileOpsTab,
  unreadCount,
  onNavigate,
  onOpenMobileOpsTab,
  onOpenNotifications,
}: MobileBottomNavProps) {
  const full = accessRole === 'fabian' || accessRole === 'hse';
  const viewAll =
    full || accessRole === 'fmsga' || accessRole === 'hc' ||
    accessRole === 'qr' || accessRole === 'ppi';
  const showHome = viewAll;
  const showField = full || accessRole === 'security';
  const showScan = full || accessRole === 'security';
  if (!showHome && !showField && !showScan) return null;
  const isHome = activeView.kind === 'dashboard';
  const isField = activeView.kind === 'mobile_ops' && mobileOpsTab !== 'qr_scan';
  const isQrScan = activeView.kind === 'mobile_ops' && mobileOpsTab === 'qr_scan';

  const activeIndex = isHome ? 0 : isField ? 1 : isQrScan ? 2 : -1;

  return (
    <nav
      aria-label="Navigasi Mobile Cepat"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/75 dark:bg-[#0F1C30]/80 backdrop-blur-xl border-t border-white/55 dark:border-white/12 shadow-[0_-8px_28px_-10px_rgba(15,23,42,0.12)] pb-safe no-print"
    >
      <div className="relative grid grid-cols-4 h-[62px] items-center px-2">
        {/* Smooth Spring Sliding Active Pill */}
        {activeIndex >= 0 && (
          <div
            aria-hidden="true"
            className={`mhkn-bottom-nav-pill ${isQrScan ? 'mhkn-bottom-nav-pill-emerald' : ''}`}
            style={{
              width: 'calc((100% - 16px) / 4)',
              transform: `translate3d(calc(8px + ${activeIndex * 100}%), 0, 0)`,
            }}
          />
        )}

        {showHome && (
        <button
          type="button"
          onClick={() => onNavigate({ kind: 'dashboard' })}
          className={`relative z-[1] flex flex-col items-center justify-center min-h-[44px] rounded-xl gap-0.5 text-[11px] font-medium ${
            isHome
              ? 'text-[#0054A6] dark:text-sky-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <BarChart3
            className={`w-5 h-5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isHome ? 'scale-108' : ''
            }`}
          />
          <span>Dashboard</span>
        </button>
        )}

        {showField && (
        <button
          type="button"
          onClick={() => onOpenMobileOpsTab(accessRole === 'security' ? 'checklist' : 'incident')}
          className={`relative z-[1] flex flex-col items-center justify-center min-h-[44px] rounded-xl gap-0.5 text-[11px] font-medium ${
            isField
              ? 'text-[#0054A6] dark:text-sky-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <ClipboardCheck
            className={`w-5 h-5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isField ? 'scale-108' : ''
            }`}
          />
          <span>Lapangan</span>
        </button>
        )}

        {showScan && (
        <button
          type="button"
          data-specular="true"
          onClick={() => onOpenMobileOpsTab('qr_scan')}
          className={`relative z-[1] flex flex-col items-center justify-center min-h-[44px] rounded-xl gap-0.5 text-[11px] font-medium ${
            isQrScan
              ? 'text-[#00A651] dark:text-emerald-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <QrCode
            className={`w-5 h-5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isQrScan ? 'scale-108' : ''
            }`}
          />
          <span>Scan QR</span>
        </button>
        )}

        <button
          type="button"
          onClick={onOpenNotifications}
          className="relative z-[1] flex flex-col items-center justify-center min-h-[44px] rounded-xl gap-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300"
        >
          <div className="relative">
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0054A6] text-white font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </div>
          <span>Notifikasi</span>
        </button>
      </div>
    </nav>
  );
}
