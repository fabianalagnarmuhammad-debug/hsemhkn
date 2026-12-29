import {
  AlertTriangle,
  Barcode,
  Bell,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
} from 'lucide-react';
import { MODULE_MAP } from '../data/flowchartCatalog';
import type { HseRecord, IncidentReport, ModuleId, SessionUser, WorkspaceView } from '../types/hse';
import type { ThemeMode } from '../utils/theme';
import { GlobalSearchBar } from './GlobalSearchBar';
import { UserAvatar } from './UserAvatar';

interface TopBarProps {
  user: SessionUser;
  theme: ThemeMode;
  activeView: WorkspaceView;
  records: HseRecord[];
  incidents: IncidentReport[];
  unreadNotifications: number;
  wsConnected: boolean;
  desktopSidebarOpen?: boolean;
  onToggleDesktopSidebar?: () => void;
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
  onOpenAparScanner: () => void;
  onQuickReportIncident: () => void;
  onSignOut: () => void;
  onSearchSelectModule: (moduleId: ModuleId) => void;
  onSearchSelectIncident: (incidentId: string) => void;
  onSearchSelectRecord: (moduleId: ModuleId, recordId: string) => void;
}

export function TopBar({
  user,
  theme,
  activeView,
  records,
  incidents,
  unreadNotifications,
  wsConnected,
  desktopSidebarOpen = true,
  onToggleDesktopSidebar,
  onToggleTheme,
  onOpenMobileMenu,
  onOpenNotifications,
  onOpenProfile,
  onOpenAparScanner,
  onQuickReportIncident,
  onSignOut,
  onSearchSelectModule,
  onSearchSelectIncident,
  onSearchSelectRecord,
}: TopBarProps) {
  let sectionLabel = 'Dashboard';
  let mobileSectionLabel = 'Dashboard';
  let parentLabel = '';

  if (activeView.kind === 'module') {
    const mod = MODULE_MAP[activeView.moduleId];
    parentLabel =
      mod.branch === 'TATA_KELOLA'
        ? 'Tata Kelola HSE'
        : mod.branch === 'K3'
          ? 'HSE'
          : 'Lingkungan';
    sectionLabel = mod.title;
    mobileSectionLabel = mod.shortTitle;
  } else if (activeView.kind === 'documents') {
    parentLabel = '';
    sectionLabel = 'Perpustakaan Dokumen';
    mobileSectionLabel = 'Dokumen HSE';
  } else if (activeView.kind === 'verifikator') {
    parentLabel = 'Verifikator';
    sectionLabel = user.unit ? `Antrean Unit ${user.unit}` : 'Antrean Verifikasi';
    mobileSectionLabel = 'Verifikasi';
  } else if (activeView.kind === 'mobile_ops') {
    parentLabel = 'Operasional Lapangan';
    sectionLabel = 'Mode Lapangan';
    mobileSectionLabel = 'Mode Lapangan';
  } else if (activeView.kind === 'admin_users') {
    parentLabel = 'Admin HSE';
    sectionLabel = 'Kontrol Pengguna';
    mobileSectionLabel = 'Pengguna';
  }

  const accessRole = user.accessRole ?? 'tamu';
  const canSearch =
    accessRole === 'fabian' || accessRole === 'hse' || accessRole === 'fmsga' ||
    accessRole === 'hc' || accessRole === 'qr' || accessRole === 'ppi';
  const canScanChecklist =
    accessRole === 'fabian' || accessRole === 'hse' || accessRole === 'security';
  const canQuickReport =
    accessRole === 'fabian' || accessRole === 'hse' || accessRole === 'qr' ||
    accessRole === 'ppi' || accessRole === 'tamu';

  return (
    <header className="sticky top-0 z-30 ios-glass-topbar no-print transition-colors">
      <div className="h-[4px] w-full bg-gradient-to-r from-[#003B73] via-[#0054A6] via-55% to-[#00A651]" />
      <div className="h-15 px-2.5 sm:px-5 lg:px-7 flex items-center justify-between gap-1.5 sm:gap-3">
      {/* Left: Mobile drawer button + Desktop sidebar toggle + Breadcrumb */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 md:flex-none md:max-w-[36%] xl:max-w-[32%]">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu modul HSE"
          className="xl:hidden min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] -ml-1 flex items-center justify-center rounded-[12px] text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10 shrink-0 ios-spring cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        {onToggleDesktopSidebar && (
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            title={desktopSidebarOpen ? 'Tutup Sidebar (Ctrl+B)' : 'Buka Sidebar (Ctrl+B)'}
            aria-label={desktopSidebarOpen ? 'Tutup sidebar navigasi' : 'Buka sidebar navigasi'}
            aria-expanded={desktopSidebarOpen}
            className="hidden xl:inline-flex min-h-[40px] min-w-[40px] -ml-1 items-center justify-center rounded-[12px] neu-btn text-slate-600 dark:text-slate-300 hover:text-[#0054A6] dark:hover:text-sky-300 shrink-0 cursor-pointer transition-colors"
          >
            {desktopSidebarOpen ? (
              <PanelLeftClose className="w-4.5 h-4.5" />
            ) : (
              <PanelLeftOpen className="w-4.5 h-4.5" />
            )}
          </button>
        )}

        <div className="min-w-0 flex-1 flex items-center gap-2 text-sm">
          {parentLabel && (
            <>
              <span
                className={`hidden 2xl:inline whitespace-nowrap shrink-0 font-semibold ${
                  parentLabel === 'Lingkungan'
                    ? 'text-[#008742] dark:text-emerald-400'
                    : 'text-[#0054A6] dark:text-sky-400'
                }`}
              >
                {parentLabel}
              </span>
              <span className="hidden 2xl:inline text-[#0054A6]/35 dark:text-sky-400/40" aria-hidden="true">
                /
              </span>
            </>
          )}
          <h1 title={sectionLabel} className="sm:hidden font-display font-bold text-[13px] leading-tight text-slate-900 dark:text-white line-clamp-2">
            {mobileSectionLabel}
          </h1>
          <h1 title={sectionLabel} className="hidden sm:block font-display font-bold text-slate-900 dark:text-white truncate">
            {sectionLabel}
          </h1>
        </div>
      </div>

      {/* Center: Global Search Bar (hanya akun lihat-semua) */}
      {canSearch && (
      <GlobalSearchBar
        records={records}
        incidents={incidents}
        onSelectModule={onSearchSelectModule}
        onSelectIncident={onSearchSelectIncident}
        onSelectRecord={onSearchSelectRecord}
      />
      )}

      {/* Right: Soft UI Theme Switch + Notifications + Scan APAR + Lapor Insiden + User Profile + Logout */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          type="button"
          role="switch"
          aria-checked={theme === 'dark'}
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
          aria-label={theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
          className="neu-switch shrink-0 cursor-pointer scale-90 sm:scale-100 origin-right hidden min-[480px]:inline-flex"
        >
          <span
            className={`neu-switch-thumb ${
              theme === 'dark' ? 'translate-x-[24px]' : 'translate-x-0'
            }`}
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-emerald-400 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] rotate-0" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#0054A6] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] -rotate-12" />
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label={`Buka pusat notifikasi real-time (${unreadNotifications} belum dibaca)`}
          className="hidden sm:flex relative min-h-[40px] px-3 rounded-[12px] neu-btn text-slate-800 dark:text-slate-100 items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Bell className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
          <span className="hidden 2xl:inline">Notifikasi</span>
          {unreadNotifications > 0 && (
            <span className="font-mono text-xs font-bold text-[#008742] dark:text-emerald-400 tabular-nums">
              ({unreadNotifications})
            </span>
          )}
          <span
            title={wsConnected ? 'Koneksi real-time aktif' : 'Menghubungkan ulang...'}
            className="sr-only"
          >
            {wsConnected ? 'Real-time tersambung' : 'Menghubungkan'}
          </span>
        </button>

        {canScanChecklist && (
        <button
          type="button"
          data-specular="true"
          onClick={onOpenAparScanner}
          title="Scan Barcode Checklist untuk membuka Kartu Pemeriksaan"
          aria-label="Scan Checklist"
          className="min-h-[44px] sm:min-h-[40px] px-2.5 sm:px-3.5 rounded-[12px] neu-btn-emerald text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Barcode className="w-4 h-4 shrink-0" />
          <span className="hidden md:inline">Scan Checklist</span>
        </button>
        )}

        {canQuickReport && (
        <button
          type="button"
          data-specular="true"
          onClick={onQuickReportIncident}
          aria-label="Lapor Insiden"
          className="min-h-[44px] sm:min-h-[40px] px-2.5 sm:px-3.5 rounded-[12px] neu-btn-primary text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden min-[400px]:inline sm:hidden">Lapor</span>
          <span className="hidden sm:inline">Lapor Insiden</span>
        </button>
        )}

        <button
          type="button"
          onClick={onOpenProfile}
          aria-label={`Buka profil ${user.name}`}
          className="hidden sm:flex min-h-[40px] pl-1.5 pr-3 rounded-[12px] neu-btn items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserAvatar name={user.name} avatarUrl={user.avatarUrl} size="sm" />
          <span className="hidden 2xl:inline text-xs font-semibold text-slate-800 dark:text-slate-100 max-w-[120px] truncate">
            {user.name}
          </span>
        </button>

        <button
          type="button"
          onClick={onSignOut}
          title="Keluar sesi"
          aria-label="Keluar dari portal HSE"
          className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] rounded-[12px] neu-btn text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
      </div>
    </header>
  );
}
