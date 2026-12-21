import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  EXPORT_QUEUE_CHANGED_EVENT,
  pendingExportQueueCount,
} from '../utils/exportSignature';
import {
  AlertTriangle,
  Biohazard,
  BookOpen,
  Bug,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Droplets,
  ExternalLink,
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
import { pushAppToast } from '../utils/toastBus';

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

type NavColorTone =
  | 'mayapadaBlue'
  | 'mayapadaGreen'
  | 'indigo'
  | 'violet'
  | 'teal'
  | 'blue'
  | 'amber'
  | 'rose'
  | 'red'
  | 'orange'
  | 'sky'
  | 'purple'
  | 'lime'
  | 'cyan'
  | 'emerald';

interface ActivePillRect {
  top: number;
  left: number;
  width: number;
  height: number;
  tone: NavColorTone;
  visible: boolean;
}

const NAV_COLOR_STYLES: Record<NavColorTone, { icon: string; pill: string }> = {
  mayapadaBlue: {
    icon: 'text-[#0054A6] dark:text-sky-400',
    pill: 'bg-gradient-to-r from-[#0054A6] to-[#0070D2] shadow-[0_8px_18px_-6px_rgba(0,84,166,0.5)]',
  },
  mayapadaGreen: {
    icon: 'text-[#00A651] dark:text-emerald-400',
    pill: 'bg-gradient-to-r from-[#00994A] to-[#00B85A] shadow-[0_8px_18px_-6px_rgba(0,166,81,0.48)]',
  },
  indigo: {
    icon: 'text-indigo-500 dark:text-indigo-400',
    pill: 'bg-gradient-to-r from-indigo-600 to-indigo-500 shadow-[0_8px_18px_-6px_rgba(79,70,229,0.48)]',
  },
  violet: {
    icon: 'text-violet-500 dark:text-violet-400',
    pill: 'bg-gradient-to-r from-violet-600 to-purple-500 shadow-[0_8px_18px_-6px_rgba(124,58,237,0.48)]',
  },
  teal: {
    icon: 'text-teal-600 dark:text-teal-400',
    pill: 'bg-gradient-to-r from-teal-600 to-teal-500 shadow-[0_8px_18px_-6px_rgba(13,148,136,0.48)]',
  },
  blue: {
    icon: 'text-blue-600 dark:text-blue-400',
    pill: 'bg-gradient-to-r from-blue-600 to-sky-500 shadow-[0_8px_18px_-6px_rgba(37,99,235,0.48)]',
  },
  amber: {
    icon: 'text-amber-500 dark:text-amber-400',
    pill: 'bg-gradient-to-r from-amber-500 to-amber-600 shadow-[0_8px_18px_-6px_rgba(217,119,6,0.48)]',
  },
  rose: {
    icon: 'text-rose-500 dark:text-rose-400',
    pill: 'bg-gradient-to-r from-rose-600 to-pink-500 shadow-[0_8px_18px_-6px_rgba(225,29,72,0.48)]',
  },
  red: {
    icon: 'text-red-500 dark:text-red-400',
    pill: 'bg-gradient-to-r from-red-600 to-red-500 shadow-[0_8px_18px_-6px_rgba(220,38,38,0.5)]',
  },
  orange: {
    icon: 'text-orange-500 dark:text-orange-400',
    pill: 'bg-gradient-to-r from-orange-600 to-orange-500 shadow-[0_8px_18px_-6px_rgba(234,88,12,0.48)]',
  },
  sky: {
    icon: 'text-sky-500 dark:text-sky-400',
    pill: 'bg-gradient-to-r from-sky-600 to-sky-500 shadow-[0_8px_18px_-6px_rgba(2,132,199,0.48)]',
  },
  purple: {
    icon: 'text-purple-500 dark:text-purple-400',
    pill: 'bg-gradient-to-r from-purple-600 to-violet-500 shadow-[0_8px_18px_-6px_rgba(147,51,234,0.48)]',
  },
  lime: {
    icon: 'text-lime-600 dark:text-lime-400',
    pill: 'bg-gradient-to-r from-lime-600 to-green-600 shadow-[0_8px_18px_-6px_rgba(101,163,13,0.46)]',
  },
  cyan: {
    icon: 'text-cyan-600 dark:text-cyan-400',
    pill: 'bg-gradient-to-r from-cyan-600 to-sky-500 shadow-[0_8px_18px_-6px_rgba(8,145,178,0.48)]',
  },
  emerald: {
    icon: 'text-emerald-600 dark:text-emerald-400',
    pill: 'bg-gradient-to-r from-emerald-600 to-green-500 shadow-[0_8px_18px_-6px_rgba(5,150,105,0.48)]',
  },
};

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

const MODULE_COLOR_TONES: Record<ModuleId, NavColorTone> = {
  // Tata Kelola
  sustainability_report: 'teal',
  pelatihan: 'blue',
  // K3
  k3_keselamatan_kerja: 'amber',
  k3_kesehatan_kerja: 'rose',
  k3_proteksi_kebakaran: 'red',
  k3_kedaruratan_bencana: 'orange',
  k3_konstruksi_renovasi: 'sky',
  k3_pelaporan_insiden: 'amber',
  k3_laporan_p2k3: 'mayapadaBlue',
  // Lingkungan
  ling_sla: 'indigo',
  ling_inventaris: 'purple',
  ling_pest_control: 'lime',
  ling_air_limbah: 'cyan',
  ling_pengukuran_kerja: 'sky',
  ling_kdm: 'teal',
  ling_limbah_b3: 'orange',
  ling_sampah_domestik: 'emerald',
  ling_laporan_lingkungan: 'mayapadaGreen',
};

// Menu Konstruksi & Renovasi membuka PCRA di Risk Register FMSGA (eksternal)
// dengan token SSO satu kali pakai. Bagian internalnya tetap ada di kode dan
// masih dapat dicapai lewat jalur lain (pencarian global, dashboard, notifikasi).
const RISK_REGISTER_PCRA_URL = 'https://riskregisterfmsga.my.id/?tab=pcra';
const RISK_REGISTER_MODULE_ID: ModuleId = 'k3_konstruksi_renovasi';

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
  const clickTimerRef = useRef<number | null>(null);
  const [clickedKey, setClickedKey] = useState<string | null>(null);
  const [exportQueuePending, setExportQueuePending] = useState(0);

  useEffect(() => {
    const update = () => setExportQueuePending(pendingExportQueueCount());
    update();
    window.addEventListener(EXPORT_QUEUE_CHANGED_EVENT, update);
    return () => window.removeEventListener(EXPORT_QUEUE_CHANGED_EVENT, update);
  }, []);
  const [ssoOpening, setSsoOpening] = useState(false);
  const [activePill, setActivePill] = useState<ActivePillRect>({
    top: 0,
    left: 0,
    width: 0,
    height: 0,
    tone: 'mayapadaBlue',
    visible: false,
  });

  useEffect(() => {
    return () => {
      if (clickTimerRef.current) {
        window.clearTimeout(clickTimerRef.current);
      }
    };
  }, []);

  const triggerClickEffect = useCallback((key: string) => {
    if (clickTimerRef.current) {
      window.clearTimeout(clickTimerRef.current);
    }
    setClickedKey(null);
    window.requestAnimationFrame(() => {
      setClickedKey(key);
      clickTimerRef.current = window.setTimeout(() => {
        setClickedKey(null);
      }, 480);
    });
  }, []);

  const handleSelect = (view: WorkspaceView, itemKey?: string) => {
    if (itemKey) {
      triggerClickEffect(itemKey);
    }
    onNavigate(view);
    onCloseMobile();
  };

  const handleOpenRiskRegisterPcra = async () => {
    if (ssoOpening) return;
    triggerClickEffect(RISK_REGISTER_MODULE_ID);
    setSsoOpening(true);
    // Buka tab kosong lebih dulu selagi klik masih aktif agar tidak terhalang
    // pemblokir pop-up; alamat tujuan diisi setelah token SSO siap.
    const tab = window.open('about:blank', '_blank');
    if (tab) {
      tab.opener = null;
    }
    const openPcra = (url: string) => {
      if (tab && !tab.closed) {
        tab.location.href = url;
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    };
    try {
      // Gunakan window.fetch langsung, bukan apiFetch: apiFetch meneruskan
      // /api/ ke penangan lokal mode browser, sedangkan token SSO harus
      // dibuat oleh fungsi server Vercel /api/sso/risk-register-token.
      const response = await window.fetch('/api/sso/risk-register-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: user.name,
          employeeCode: user.employeeCode || undefined,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        token?: unknown;
      } | null;
      const token = typeof data?.token === 'string' ? data.token : '';
      if (!response.ok || !token) {
        throw new Error('sso-unavailable');
      }
      openPcra(`${RISK_REGISTER_PCRA_URL}&sso=${encodeURIComponent(token)}`);
    } catch {
      openPcra(RISK_REGISTER_PCRA_URL);
      pushAppToast({
        tone: 'warning',
        title: 'SSO Risk Register Belum Aktif',
        message:
          'PCRA dibuka tanpa masuk otomatis. Silakan masuk manual di Risk Register.',
      });
    } finally {
      setSsoOpening(false);
      onCloseMobile();
    }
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
    const tone = (activeEl.dataset.navTone as NavColorTone | undefined) || 'mayapadaBlue';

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
        <img
          src="/assets/logo-tata-kelola.svg?v=3"
          alt="Logo Tata Kelola HSE"
          referrerPolicy="no-referrer"
          className="w-5 h-5 object-contain bg-transparent shrink-0"
        />
      );
    }
    if (branchId === 'K3') {
      return (
        <img
          src="/assets/logo-k3-transparent.png"
          alt="Logo K3"
          referrerPolicy="no-referrer"
          className="w-5 h-5 object-contain bg-transparent shrink-0"
        />
      );
    }
    return (
      <img
        src="/assets/logo-kesling.png?v=2"
        alt="Logo Lingkungan"
        referrerPolicy="no-referrer"
        className="w-5 h-5 object-contain bg-transparent shrink-0"
      />
    );
  };

  const pillSurfaceClass =
    NAV_COLOR_STYLES[activePill.tone]?.pill || NAV_COLOR_STYLES.mayapadaBlue.pill;

  return (
    <div className="flex flex-col h-full ios-glass-sidebar text-slate-800 dark:text-slate-100 transition-colors relative overflow-hidden">
      {/* Subtle Mayapada Blue-to-Green top accent bar */}
      <div className="h-[3px] w-full bg-gradient-to-r from-[#0054A6] via-[#0078C8] to-[#00A651] shrink-0" />

      {/* Brand Masthead with subtle Mayapada Blue header tint */}
      <div className="px-4 pt-3.5 pb-3.5 bg-gradient-to-br from-[#0054A6]/[0.12] via-[#0078C8]/[0.06] to-white/40 dark:from-[#0054A6]/35 dark:via-[#0284C7]/15 dark:to-transparent border-b border-[#0054A6]/18 dark:border-sky-400/20 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => handleSelect({ kind: 'dashboard' })}
            aria-label="PT Sejahtera Inti Sentosa — Mayapada Hospital Kuningan, Health, Safety, and Environment"
            className="flex-1 text-left min-w-0 cursor-pointer transition-opacity duration-200 hover:opacity-90"
          >
            <MayapadaLogo customLogoUrl={customLogoUrl} size="sm" showWordmark={false} />
            <span className="mt-1.5 block pl-0.5">
              <span className="block whitespace-nowrap text-[12.5px] font-bold leading-tight tracking-tight text-[#003F7D] dark:text-sky-100">
                PT Sejahtera Inti Sentosa
              </span>
              <span className="mt-0.5 block whitespace-nowrap text-[11px] font-medium leading-tight tracking-tight text-slate-500 dark:text-sky-200/70">
                Mayapada Hospital Kuningan
              </span>
              <span className="mt-1 block whitespace-nowrap text-[10.5px] font-semibold leading-tight tracking-tight text-[#0054A6] dark:text-sky-300">
                Health, Safety, and Environment
              </span>
            </span>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            {onToggleDesktop && (
              <button
                type="button"
                onClick={onToggleDesktop}
                title="Tutup Sidebar agar tampilan lebih lega"
                aria-label="Tutup sidebar navigasi"
                className="hidden xl:inline-flex p-2 text-[#0054A6]/70 hover:text-[#0054A6] dark:text-sky-300/75 dark:hover:text-sky-200 rounded-lg hover:bg-[#0054A6]/10 dark:hover:bg-sky-400/15 transition-colors cursor-pointer"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu navigasi"
              className="xl:hidden p-2 text-[#0054A6] dark:text-sky-200 hover:bg-[#0054A6]/10 dark:hover:bg-sky-400/15 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Sleek Quick Menu Search */}
        <div className="mt-3 relative">
          <Search className="w-3.5 h-3.5 text-[#0054A6]/70 dark:text-sky-300/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={menuQuery}
            onChange={(e) => onChangeMenuQuery(e.target.value)}
            placeholder="Cari modul..."
            aria-label="Cari menu navigasi"
            className="w-full h-8.5 pl-8.5 pr-7 rounded-lg bg-white/85 dark:bg-[#0C264A]/80 border border-[#0054A6]/20 dark:border-sky-400/25 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-sky-200/45 focus:outline-none focus:bg-white dark:focus:bg-[#0D2B54] focus:border-[#0054A6] focus:ring-2 focus:ring-[#0054A6]/20 transition-all shadow-2xs"
          />
          {menuQuery && (
            <button
              type="button"
              onClick={() => onChangeMenuQuery('')}
              aria-label="Bersihkan pencarian menu"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0054A6] dark:hover:text-sky-200 cursor-pointer"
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
              <p className="px-2.5 pb-1 whitespace-nowrap text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#0054A6]/80 dark:text-sky-300/80">
                Ruang Kerja Utama
              </p>

              <button
                type="button"
                data-specular="true"
                data-nav-active={activeView.kind === 'dashboard' ? 'true' : undefined}
                data-nav-tone="mayapadaBlue"
                onClick={() => handleSelect({ kind: 'dashboard' }, 'dashboard')}
                className={`mhkn-sidebar-link group w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap cursor-pointer ${
                  clickedKey === 'dashboard' ? 'mhkn-sidebar-link-clicked' : ''
                } ${
                  activeView.kind === 'dashboard'
                    ? 'text-white'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-[#0054A6]/[0.08] dark:hover:bg-sky-400/15 hover:text-[#003F7D] dark:hover:text-white'
                }`}
              >
                <LayoutDashboard
                  className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                    clickedKey === 'dashboard' ? 'mhkn-sidebar-icon-pop' : ''
                  } ${
                    activeView.kind === 'dashboard'
                      ? 'text-white'
                      : NAV_COLOR_STYLES.mayapadaBlue.icon
                  }`}
                />
                <span className="truncate">Dashboard</span>
              </button>

              <button
                type="button"
                data-specular="true"
                data-nav-active={activeView.kind === 'documents' ? 'true' : undefined}
                data-nav-tone="indigo"
                onClick={() => handleSelect({ kind: 'documents' }, 'documents')}
                className={`mhkn-sidebar-link group w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap cursor-pointer ${
                  clickedKey === 'documents' ? 'mhkn-sidebar-link-clicked' : ''
                } ${
                  activeView.kind === 'documents'
                    ? 'text-white'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <BookOpen
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      clickedKey === 'documents' ? 'mhkn-sidebar-icon-pop' : ''
                    } ${
                      activeView.kind === 'documents'
                        ? 'text-white'
                        : NAV_COLOR_STYLES.indigo.icon
                    }`}
                  />
                  <span className="min-w-[5rem] leading-snug">Perpustakaan Dokumen</span>
                </span>
                {storedDocumentCount > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-semibold shrink-0 ${
                      activeView.kind === 'documents'
                        ? 'bg-white/25 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {storedDocumentCount}
                  </span>
                )}
              </button>

              {(user.role === 'ADMIN' || user.role === 'VERIFIKATOR') && (
                <button
                  type="button"
                  data-specular="true"
                  data-nav-active={activeView.kind === 'verifikator' ? 'true' : undefined}
                  data-nav-tone="mayapadaGreen"
                  onClick={() => handleSelect({ kind: 'verifikator' }, 'verifikator')}
                  className={`mhkn-sidebar-link group w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap cursor-pointer ${
                    clickedKey === 'verifikator' ? 'mhkn-sidebar-link-clicked' : ''
                  } ${
                    activeView.kind === 'verifikator'
                      ? 'text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <ShieldCheck
                      className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                        clickedKey === 'verifikator' ? 'mhkn-sidebar-icon-pop' : ''
                      } ${
                        activeView.kind === 'verifikator'
                          ? 'text-white'
                          : NAV_COLOR_STYLES.mayapadaGreen.icon
                      }`}
                    />
                    <span className="truncate">
                      {user.unit ? `Verifikator: ${user.unit}` : 'Antrean Verifikator'}
                    </span>
                  </span>
                  {pendingVerifyCount + exportQueuePending > 0 && (
                    <span
                      className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-semibold shrink-0 ${
                        activeView.kind === 'verifikator'
                          ? 'bg-white/25 text-white'
                          : 'bg-[#E9F8F0] dark:bg-emerald-500/20 text-[#008742] dark:text-emerald-300'
                      }`}
                    >
                      {pendingVerifyCount + exportQueuePending}
                    </span>
                  )}
                </button>
              )}

              {user.role === 'ADMIN' && (
                <button
                  type="button"
                  data-specular="true"
                  data-nav-active={activeView.kind === 'admin_users' ? 'true' : undefined}
                  data-nav-tone="violet"
                  onClick={() => handleSelect({ kind: 'admin_users' }, 'admin_users')}
                  className={`mhkn-sidebar-link group w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap cursor-pointer ${
                    clickedKey === 'admin_users' ? 'mhkn-sidebar-link-clicked' : ''
                  } ${
                    activeView.kind === 'admin_users'
                      ? 'text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <Users
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      clickedKey === 'admin_users' ? 'mhkn-sidebar-icon-pop' : ''
                    } ${
                      activeView.kind === 'admin_users'
                        ? 'text-white'
                        : NAV_COLOR_STYLES.violet.icon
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
                  className="pt-3 border-t border-[#0054A6]/15 dark:border-sky-400/18 first:border-t-0 first:pt-0"
                >
                  <button
                    type="button"
                    onClick={() => onToggleBranch(branch.id)}
                    aria-expanded={isOpen}
                    className="relative z-[1] w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left bg-white/55 dark:bg-[#0C274B]/55 border border-[#0054A6]/12 dark:border-sky-400/15 hover:bg-[#0054A6]/[0.08] dark:hover:bg-sky-400/15 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      {branchEmblem(branch.id)}
                      <span>
                        <span title={branch.sidebarLabel} className="block whitespace-nowrap text-[11px] font-bold text-[#003B73] dark:text-sky-100 leading-snug">
                          {branch.sidebarLabel}
                        </span>
                        <span className="block whitespace-nowrap text-[10px] font-mono text-[#0054A6]/75 dark:text-sky-300/75 tabular-nums">
                          {modules.length} modul
                        </span>
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#0054A6]/70 dark:text-sky-300/75 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isOpen ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="mt-1.5 space-y-0.5 pl-1">
                      {modules.map((mod) => {
                        const active = isModuleActive(mod.id);
                        const ModIcon = MODULE_ICONS[mod.id] || ClipboardCheck;
                        const modTone = MODULE_COLOR_TONES[mod.id] || 'mayapadaBlue';
                        const isClicked = clickedKey === mod.id;
                        const isRiskRegister = mod.id === RISK_REGISTER_MODULE_ID;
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
                            data-specular="true"
                            data-nav-active={active ? 'true' : undefined}
                            data-nav-tone={modTone}
                            title={
                              isRiskRegister
                                ? 'Membuka PCRA di Risk Register (tab baru)'
                                : undefined
                            }
                            aria-label={
                              isRiskRegister
                                ? `${mod.shortTitle} — membuka PCRA di Risk Register pada tab baru`
                                : undefined
                            }
                            aria-busy={isRiskRegister && ssoOpening ? true : undefined}
                            title={mod.shortTitle}
                            onClick={() =>
                              isRiskRegister
                                ? void handleOpenRiskRegisterPcra()
                                : handleSelect({ kind: 'module', moduleId: mod.id }, mod.id)
                            }
                            className={`mhkn-sidebar-link group w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[13px] text-left cursor-pointer ${
                              isClicked ? 'mhkn-sidebar-link-clicked' : ''
                            } ${
                              active
                                ? 'text-white font-semibold'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-[#0054A6]/[0.08] dark:hover:bg-sky-400/15 hover:text-[#003F7D] dark:hover:text-white'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <ModIcon
                                className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                                  isClicked ? 'mhkn-sidebar-icon-pop' : ''
                                } ${active ? 'text-white' : NAV_COLOR_STYLES[modTone].icon}`}
                              />
                              <span className="min-w-[5rem] leading-snug">{mod.shortTitle}</span>
                              {isRiskRegister && (
                                <span className="sr-only">
                                  (tautan eksternal, membuka tab baru)
                                </span>
                              )}
                            </span>

                            {isRiskRegister && (
                              <ExternalLink
                                aria-hidden="true"
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  active
                                    ? 'text-white'
                                    : 'text-slate-400 dark:text-slate-500 group-hover:text-[#0054A6] dark:group-hover:text-sky-300'
                                } ${ssoOpening ? 'animate-pulse' : ''}`}
                              />
                            )}

                            {badgeNum > 0 && (
                              <span
                                className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 flex items-center gap-1 ${
                                  active
                                    ? 'bg-white/25 text-white'
                                    : mod.id === 'k3_pelaporan_insiden'
                                      ? 'bg-amber-100/90 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                      : isEnv
                                        ? 'bg-emerald-100/90 dark:bg-emerald-500/20 text-[#007A3D] dark:text-emerald-300'
                                        : 'bg-sky-100/90 dark:bg-sky-500/20 text-[#0054A6] dark:text-sky-300'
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
              <p className="px-3 py-6 text-center text-xs text-slate-400 dark:text-slate-500">
                Modul "{menuQuery}" tidak ditemukan.
              </p>
            )}
          </div>
        </div>
      </nav>

      {/* Executive Profile Footer */}
      <div className="p-3 bg-gradient-to-t from-[#0054A6]/[0.1] to-transparent dark:from-[#0054A6]/25 border-t border-[#0054A6]/18 dark:border-sky-400/20 shrink-0">
        <button
          type="button"
          onClick={() => {
            onOpenProfile();
            onCloseMobile();
          }}
          className="mhkn-tactile-card group w-full p-2.5 rounded-xl bg-white/85 hover:bg-white dark:bg-[#0C264A]/85 dark:hover:bg-[#0F315E] border border-[#0054A6]/20 dark:border-sky-400/25 flex items-center gap-2.5 text-left cursor-pointer shadow-2xs"
        >
          <UserAvatar name={user.name} avatarUrl={user.avatarUrl} size="md" />
          <div className="min-w-0 flex-1">
            <p title={user.name} className="text-xs font-bold text-[#003B73] dark:text-white truncate">{user.name}</p>
            <p className="text-[11px] text-[#0054A6] dark:text-sky-300 font-medium truncate">
              {user.role === 'VERIFIKATOR'
                ? `Verifikator · ${user.unit}`
                : user.role === 'ADMIN'
                  ? 'Admin HSE'
                  : 'User Lapangan'}{' '}
              · {user.employeeCode}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#0054A6]/60 group-hover:text-[#0054A6] dark:text-sky-300/65 dark:group-hover:text-sky-200 group-hover:translate-x-0.5 transition-all shrink-0" />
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

  // Overlay drawer (below xl): lock page scroll and close on Escape so the
  // content behind it never shifts or squeezes while the drawer is open.
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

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
        className={`hidden xl:block shrink-0 h-screen sticky top-0 no-print overflow-hidden transition-[width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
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
          className={`mhkn-mobile-drawer-root fixed inset-0 z-50 xl:hidden flex no-print ${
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
