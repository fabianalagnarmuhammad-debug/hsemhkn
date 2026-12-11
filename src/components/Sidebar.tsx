import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Biohazard,
  BookOpen,
  Bug,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Droplets,
  FileBarChart2,
  FileCheck2,
  Flame,
  FlaskConical,
  GraduationCap,
  HardHat,
  HeartPulse,
  LayoutDashboard,
  Leaf,
  PanelLeftClose,
  Recycle,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Users,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { FLOWCHART_BRANCHES, MODULE_CATALOG } from '../data/flowchartCatalog';
import type { FlowchartBranchId, ModuleId, SessionUser, WorkspaceView } from '../types/hse';
import { MayapadaLogo } from './MayapadaLogo';
import { UserAvatar } from './UserAvatar';

interface SidebarProps {
  user: SessionUser;
  customLogoUrl?: string | null;
  activeView: WorkspaceView;
  onNavigate: (view: WorkspaceView) => void;
  onOpenProfile: () => void;
  openIncidentCount: number;
  pendingVerifyCount: number;
  p2k3AlertCount: number;
  envReportAlertCount?: number;
  storedDocumentCount?: number;
  desktopOpen?: boolean;
  onToggleDesktop?: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

type ActivePillTone = 'primary' | 'k3' | 'env';

interface ActivePillRect {
  top: number;
  left: number;
  width: number;
  height: number;
  tone: ActivePillTone;
  visible: boolean;
}

const MODULE_ICONS: Record<ModuleId, typeof LayoutDashboard> = {
  sustainability_report: FileBarChart2,
  pelatihan: GraduationCap,
  k3_keselamatan_kerja: HardHat,
  k3_kesehatan_kerja: HeartPulse,
  k3_proteksi_kebakaran: Flame,
  k3_kedaruratan_bencana: Siren,
  k3_konstruksi_renovasi: Wrench,
  k3_pelaporan_insiden: ShieldAlert,
  k3_laporan_p2k3: FileCheck2,
  ling_sla: Scale,
  ling_inventaris: FlaskConical,
  ling_pest_control: Bug,
  ling_air_limbah: Droplets,
  ling_pengukuran_kerja: Wind,
  ling_kdm: ClipboardCheck,
  ling_limbah_b3: Biohazard,
  ling_sampah_domestik: Recycle,
  ling_laporan_lingkungan: Leaf,
};

interface SidebarRailProps extends SidebarProps {
  expandedBranches: Record<FlowchartBranchId, boolean>;
  onToggleBranch: (branchId: FlowchartBranchId) => void;
  menuQuery: string;
  onChangeMenuQuery: (value: string) => void;
  isVisible: boolean;
}

function SidebarRail({
  user,
  customLogoUrl,
  activeView,
  onNavigate,
  onOpenProfile,
  openIncidentCount,
  pendingVerifyCount,
  p2k3AlertCount,
  envReportAlertCount = 0,
  storedDocumentCount = 0,
  onToggleDesktop,
  onCloseMobile,
  expandedBranches,
  onToggleBranch,
  menuQuery,
  onChangeMenuQuery,
  isVisible,
}: SidebarRailProps) {
  const navInnerRef = useRef<HTMLDivElement | null>(null);
  const [activePill, setActivePill] = useState<ActivePillRect>({
    top: 0,
    left: 0,
    width: 0,
    height: 0,
    tone: 'primary',
    visible: false,
  });

  const handleSelect = (view: WorkspaceView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const isModuleActive = (moduleId: ModuleId) =>
    activeView.kind === 'module' && activeView.moduleId === moduleId;

  const normalizedQuery = menuQuery.trim().toLowerCase();

  const branchesWithModules = useMemo(() => {
    return FLOWCHART_BRANCHES.map((branch) => {
      const modules = MODULE_CATALOG.filter((m) => m.branch === branch.id)
        .sort((a, b) => a.order - b.order)
        .filter((m) => {
          if (!normalizedQuery) return true;
          return `${m.title} ${m.shortTitle} ${branch.sidebarLabel}`
            .toLowerCase()
            .includes(normalizedQuery);
        });
      return { branch, modules };
    }).filter((entry) => !normalizedQuery || entry.modules.length > 0);
  }, [normalizedQuery]);

  const syncActivePill = useCallback(() => {
    const container = navInnerRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>('[data-nav-active="true"]');
    if (!activeEl) {
      setActivePill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    if (activeRect.width === 0 || activeRect.height === 0) return;

    const top = activeRect.top - containerRect.top;
    const left = activeRect.left - containerRect.left;
    const tone = (activeEl.dataset.navTone as ActivePillTone | undefined) || 'primary';

    setActivePill((prev) => {
      if (
        prev.visible &&
        Math.abs(prev.top - top) < 0.5 &&
        Math.abs(prev.left - left) < 0.5 &&
        Math.abs(prev.width - activeRect.width) < 0.5 &&
        Math.abs(prev.height - activeRect.height) < 0.5 &&
        prev.tone === tone
      ) {
        return prev;
      }
      return {
        top,
        left,
        width: activeRect.width,
        height: activeRect.height,
        tone,
        visible: true,
      };
    });
  }, []);

  useLayoutEffect(() => {
    if (!isVisible) return;
    syncActivePill();
    const rafId = window.requestAnimationFrame(syncActivePill);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    isVisible,
    activeView.kind,
    activeView.kind === 'module' ? activeView.moduleId : '',
    expandedBranches,
    normalizedQuery,
    syncActivePill,
  ]);

  useEffect(() => {
    if (!isVisible || !navInnerRef.current || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      syncActivePill();
    });
    ro.observe(navInnerRef.current);
    return () => ro.disconnect();
  }, [isVisible, syncActivePill]);

  const branchEmblem = (branchId: FlowchartBranchId) => {
    if (branchId === 'TATA_KELOLA') {
      return (
        <span className="w-6 h-6 rounded-md bg-white/95 p-0.5 flex items-center justify-center shrink-0 shadow-xs">
          <img
            src="/assets/logo-tata-kelola.svg?v=3"
            alt="Logo Tata Kelola HSE"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain bg-transparent"
          />
        </span>
      );
    }
    if (branchId === 'K3') {
      return (
        <span className="w-6 h-6 rounded-md bg-white/95 p-0.5 flex items-center justify-center shrink-0 shadow-xs">
          <img
            src="/assets/logo-k3-transparent.png"
            alt="Logo K3"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain bg-transparent"
          />
        </span>
      );
    }
    return (
      <span className="w-6 h-6 rounded-md bg-white/95 p-0.5 flex items-center justify-center shrink-0 shadow-xs">
        <img
          src="/assets/logo-kesling.png?v=2"
          alt="Logo Lingkungan"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain bg-transparent"
        />
      </span>
    );
  };

  const pillSurfaceClass =
    activePill.tone === 'primary'
      ? 'bg-gradient-to-r from-[#00A651] to-[#00BF5E] shadow-[0_8px_20px_-4px_rgba(0,166,81,0.6)] ring-1 ring-white/25'
      : activePill.tone === 'env'
        ? 'bg-[#E8FBF0] dark:bg-emerald-500/25 ring-1 ring-[#00A651]/40 shadow-[0_6px_16px_-4px_rgba(0,0,0,0.22)]'
        : 'bg-white dark:bg-sky-500/25 ring-1 ring-white/60 shadow-[0_6px_16px_-4px_rgba(0,0,0,0.22)]';

  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#003A75] via-[#0054A6] to-[#007B4B] dark:from-[#041830] dark:via-[#072B56] dark:to-[#043628] border-r border-[#003B73]/40 dark:border-sky-500/20 text-white transition-colors relative overflow-hidden">
      {/* Signature Mayapada Green-to-Sky top bar */}
      <div className="h-1 w-full bg-gradient-to-r from-[#00A651] via-[#34D399] to-[#38BDF8] shrink-0" />

      {/* Brand Masthead — Crisp white card so the official Mayapada Blue & Green logo shines */}
      <div className="px-4 pt-3.5 pb-3.5 border-b border-white/15 bg-white/96 dark:bg-[#091B33]/96 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleSelect({ kind: 'dashboard' })}
            className="text-left min-w-0 cursor-pointer transition-transform duration-200 hover:opacity-90"
          >
            <MayapadaLogo
              customLogoUrl={customLogoUrl}
              size="sm"
              subtitle="HSE"
            />
          </button>

          <div className="flex items-center gap-1 shrink-0">
            {onToggleDesktop && (
              <button
                type="button"
                onClick={onToggleDesktop}
                title="Tutup Sidebar agar tampilan lebih lega"
                aria-label="Tutup sidebar navigasi"
                className="hidden lg:inline-flex p-2 text-[#0054A6]/70 hover:text-[#0054A6] dark:text-sky-300/80 dark:hover:text-sky-200 rounded-lg hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu navigasi"
              className="lg:hidden p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Sleek Quick Menu Search */}
        <div className="mt-3 relative">
          <Search className="w-3.5 h-3.5 text-[#0054A6]/60 dark:text-sky-400/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={menuQuery}
            onChange={(e) => onChangeMenuQuery(e.target.value)}
            placeholder="Cari modul HSE..."
            aria-label="Cari menu navigasi"
            className="w-full h-8.5 pl-8.5 pr-7 rounded-lg bg-[#EFF6FD] dark:bg-slate-900/90 border border-[#0054A6]/20 dark:border-sky-500/25 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#0054A6] focus:ring-2 focus:ring-[#0054A6]/15 transition-all"
          />
          {menuQuery && (
            <button
              type="button"
              onClick={() => onChangeMenuQuery('')}
              aria-label="Bersihkan pencarian menu"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Navigation Rail with Animated Sliding Active-Pill Indicator */}
      <nav aria-label="Navigasi Portal HSE" className="flex-1 overflow-y-auto px-3 py-3.5">
        <div ref={navInnerRef} className="relative space-y-4">
          {/* Animated Sliding Active-Pill Indicator */}
          <div
            aria-hidden="true"
            className={`mhkn-sidebar-active-pill ${pillSurfaceClass}`}
            style={{
              transform: `translate3d(${activePill.left}px, ${activePill.top}px, 0)`,
              width: activePill.width,
              height: activePill.height,
              opacity: activePill.visible ? 1 : 0,
            }}
          />

          {/* Primary Workspaces */}
          {!normalizedQuery && (
            <div className="space-y-1">
              <p className="px-2.5 pb-1 text-[11px] font-semibold text-sky-200/80">
                Ruang Kerja Utama
              </p>

              <button
                type="button"
                data-nav-active={activeView.kind === 'dashboard' ? 'true' : undefined}
                data-nav-tone="primary"
                onClick={() => handleSelect({ kind: 'dashboard' })}
                className={`mhkn-sidebar-link group w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap cursor-pointer ${
                  activeView.kind === 'dashboard'
                    ? 'text-white'
                    : 'text-sky-50/90 hover:bg-white/12 hover:text-white'
                }`}
              >
                <LayoutDashboard
                  className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                    activeView.kind === 'dashboard'
                      ? 'text-white'
                      : 'text-sky-200'
                  }`}
                />
                <span className="truncate">Dashboard</span>
              </button>

              <button
                type="button"
                data-nav-active={activeView.kind === 'documents' ? 'true' : undefined}
                data-nav-tone="primary"
                onClick={() => handleSelect({ kind: 'documents' })}
                className={`mhkn-sidebar-link group w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap cursor-pointer ${
                  activeView.kind === 'documents'
                    ? 'text-white'
                    : 'text-sky-50/90 hover:bg-white/12 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <BookOpen
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      activeView.kind === 'documents'
                        ? 'text-white'
                        : 'text-emerald-300'
                    }`}
                  />
                  <span className="truncate">Perpustakaan Dokumen</span>
                </span>
                {storedDocumentCount > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-semibold shrink-0 ${
                      activeView.kind === 'documents'
                        ? 'bg-white/25 text-white'
                        : 'bg-white/15 text-sky-50'
                    }`}
                  >
                    {storedDocumentCount}
                  </span>
                )}
              </button>

              {(user.role === 'ADMIN' || user.role === 'VERIFIKATOR') && (
                <button
                  type="button"
                  data-nav-active={activeView.kind === 'verifikator' ? 'true' : undefined}
                  data-nav-tone="primary"
                  onClick={() => handleSelect({ kind: 'verifikator' })}
                  className={`mhkn-sidebar-link group w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap cursor-pointer ${
                    activeView.kind === 'verifikator'
                      ? 'text-white'
                      : 'text-sky-50/90 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <ShieldCheck
                      className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                        activeView.kind === 'verifikator'
                          ? 'text-white'
                          : 'text-emerald-300'
                      }`}
                    />
                    <span className="truncate">
                      {user.unit ? `Verifikator: ${user.unit}` : 'Antrean Verifikator'}
                    </span>
                  </span>
                  {pendingVerifyCount > 0 && (
                    <span
                      className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-semibold shrink-0 ${
                        activeView.kind === 'verifikator'
                          ? 'bg-white/25 text-white'
                          : 'bg-[#00A651]/85 text-white'
                      }`}
                    >
                      {pendingVerifyCount}
                    </span>
                  )}
                </button>
              )}

              {user.role === 'ADMIN' && (
                <button
                  type="button"
                  data-nav-active={activeView.kind === 'admin_users' ? 'true' : undefined}
                  data-nav-tone="primary"
                  onClick={() => handleSelect({ kind: 'admin_users' })}
                  className={`mhkn-sidebar-link group w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap cursor-pointer ${
                    activeView.kind === 'admin_users'
                      ? 'text-white'
                      : 'text-sky-50/90 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <Users
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      activeView.kind === 'admin_users'
                        ? 'text-white'
                        : 'text-sky-200'
                    }`}
                  />
                  <span className="truncate">Kontrol Pengguna</span>
                </button>
              )}
            </div>
          )}

          {/* Branch Modules */}
          <div className="space-y-3">
            {branchesWithModules.map(({ branch, modules }) => {
              const isOpen = normalizedQuery ? true : expandedBranches[branch.id];
              const isEnv = branch.id === 'LINGKUNGAN';

              return (
                <div
                  key={branch.id}
                  className="pt-3 border-t border-white/15 first:border-t-0 first:pt-0"
                >
                  <button
                    type="button"
                    onClick={() => onToggleBranch(branch.id)}
                    aria-expanded={isOpen}
                    className="relative z-[1] w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {branchEmblem(branch.id)}
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-white truncate">
                          {branch.sidebarLabel}
                        </span>
                        <span className="block text-[10px] font-mono text-sky-100/75 tabular-nums">
                          {modules.length} modul
                        </span>
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-sky-100/80 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isOpen ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="mt-1.5 space-y-0.5 pl-1">
                      {modules.map((mod) => {
                        const active = isModuleActive(mod.id);
                        const ModIcon = MODULE_ICONS[mod.id] || ClipboardCheck;
                        const badgeNum =
                          mod.id === 'k3_pelaporan_insiden'
                            ? openIncidentCount
                            : mod.id === 'k3_laporan_p2k3'
                              ? p2k3AlertCount
                              : mod.id === 'ling_laporan_lingkungan'
                                ? envReportAlertCount
                                : 0;

                        return (
                          <button
                            key={mod.id}
                            type="button"
                            data-nav-active={active ? 'true' : undefined}
                            data-nav-tone={isEnv ? 'env' : 'k3'}
                            onClick={() => handleSelect({ kind: 'module', moduleId: mod.id })}
                            className={`mhkn-sidebar-link group w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[13px] text-left cursor-pointer ${
                              active
                                ? isEnv
                                  ? 'text-[#006B38] dark:text-emerald-200 font-semibold'
                                  : 'text-[#003B73] dark:text-sky-200 font-semibold'
                                : 'text-sky-50/90 hover:bg-white/12 hover:text-white'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <ModIcon
                                className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${
                                  active
                                    ? isEnv
                                      ? 'text-[#00A651] dark:text-emerald-300'
                                      : 'text-[#0054A6] dark:text-sky-300'
                                    : isEnv
                                      ? 'text-emerald-300/90 group-hover:text-emerald-200'
                                      : 'text-sky-200/85 group-hover:text-white'
                                }`}
                              />
                              <span className="truncate">{mod.shortTitle}</span>
                            </span>

                            {badgeNum > 0 && (
                              <span
                                className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 flex items-center gap-1 ${
                                  mod.id === 'k3_pelaporan_insiden'
                                    ? active
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-amber-400/25 text-amber-200'
                                    : active
                                      ? isEnv
                                        ? 'bg-emerald-100 text-[#007A3D]'
                                        : 'bg-sky-100 text-[#0054A6]'
                                      : 'bg-white/18 text-white'
                                }`}
                              >
                                {mod.id === 'k3_pelaporan_insiden' && (
                                  <AlertTriangle className="w-3 h-3" />
                                )}
                                {badgeNum}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {normalizedQuery && branchesWithModules.length === 0 && (
              <p className="px-3 py-6 text-center text-xs text-sky-100/75">
                Modul "{menuQuery}" tidak ditemukan.
              </p>
            )}
          </div>
        </div>
      </nav>

      {/* Executive Profile Footer */}
      <div className="p-3 border-t border-white/15 bg-black/15 shrink-0">
        <button
          type="button"
          onClick={() => {
            onOpenProfile();
            onCloseMobile();
          }}
          className="mhkn-tactile-card group w-full p-2.5 rounded-xl bg-white/14 hover:bg-white/22 border border-white/20 flex items-center gap-2.5 text-left cursor-pointer"
        >
          <UserAvatar name={user.name} avatarUrl={user.avatarUrl} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white truncate">{user.name}</p>
            <p className="text-[11px] text-sky-100/80 truncate">
              {user.role === 'VERIFIKATOR'
                ? `Verifikator · ${user.unit}`
                : user.role === 'ADMIN'
                  ? 'Admin HSE'
                  : 'User Lapangan'}{' '}
              · {user.employeeCode}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-emerald-300 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  const { desktopOpen = true, mobileOpen, onCloseMobile } = props;
  const [expandedBranches, setExpandedBranches] = useState<Record<FlowchartBranchId, boolean>>({
    TATA_KELOLA: true,
    K3: true,
    LINGKUNGAN: true,
  });
  const [menuQuery, setMenuQuery] = useState('');
  const [drawerMounted, setDrawerMounted] = useState(mobileOpen);
  const [drawerVisible, setDrawerVisible] = useState(mobileOpen);

  useEffect(() => {
    if (mobileOpen) {
      setDrawerMounted(true);
      const raf1 = window.requestAnimationFrame(() => {
        const raf2 = window.requestAnimationFrame(() => {
          setDrawerVisible(true);
        });
        return () => window.cancelAnimationFrame(raf2);
      });
      return () => window.cancelAnimationFrame(raf1);
    }
    setDrawerVisible(false);
    const timer = window.setTimeout(() => {
      setDrawerMounted(false);
    }, 310);
    return () => window.clearTimeout(timer);
  }, [mobileOpen]);

  const toggleBranch = useCallback((branchId: FlowchartBranchId) => {
    setExpandedBranches((prev) => ({ ...prev, [branchId]: !prev[branchId] }));
  }, []);

  return (
    <>
      {/* Desktop Collapsible Sidebar with Spring Ease */}
      <aside
        aria-hidden={!desktopOpen}
        className={`hidden lg:block shrink-0 h-screen sticky top-0 no-print overflow-hidden transition-[width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          desktopOpen ? 'w-[278px] opacity-100' : 'w-0 opacity-0 pointer-events-none'
        }`}
      >
        <div
          className={`w-[278px] h-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            desktopOpen ? 'translate-x-0' : '-translate-x-4'
          }`}
        >
          <SidebarRail
            {...props}
            expandedBranches={expandedBranches}
            onToggleBranch={toggleBranch}
            menuQuery={menuQuery}
            onChangeMenuQuery={setMenuQuery}
            isVisible={desktopOpen}
          />
        </div>
      </aside>

      {/* Mobile Navigation Drawer — mounted only while open or smoothly sliding out */}
      {drawerMounted && (
        <div
          className={`mhkn-mobile-drawer-root fixed inset-0 z-50 lg:hidden flex no-print ${
            drawerVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div
            className={`mhkn-mobile-drawer-backdrop fixed inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity duration-280 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              drawerVisible ? 'opacity-100' : 'opacity-0'
            }`}
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div
            className={`relative z-10 w-[292px] max-w-[85vw] h-full shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
              drawerVisible ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <SidebarRail
              {...props}
              expandedBranches={expandedBranches}
              onToggleBranch={toggleBranch}
              menuQuery={menuQuery}
              onChangeMenuQuery={setMenuQuery}
              isVisible={drawerVisible}
            />
          </div>
        </div>
      )}
    </>
  );
}
