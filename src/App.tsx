import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { runViewEntranceAnimations } from './utils/viewAnimations';
import { installTactileInteractions } from './utils/tactileInteractions';
import { apiFetch, installGlobalToastInterceptors, pushAppToast } from './utils/toastBus';
import type {
  CreateArchiveFolderPayload,
  UpdateArchiveFolderPayload,
  UploadArchiveDocumentPayload,
} from './components/DocumentsArchiveWorkspace';
import type { FireDrillSubmitPayload } from './components/FireDrillSection';
import { GlassToastStack } from './components/GlassToastStack';
import { GlobalExcelTableFilterHost } from './components/GlobalExcelTableFilterHost';
import { LoginScreen } from './components/LoginScreen';
import { MobileBottomNav } from './components/MobileBottomNav';
import type { MobileOpsTab } from './components/MobileFieldOps';
import { NotificationCenter } from './components/NotificationCenter';
import { JadwalPelatihanReminderBanner } from './components/JadwalPelatihanSection';
import type { B3PickupPayload } from './components/B3WasteLogbookSection';
import { Sidebar } from './components/Sidebar';
import { DashboardShimmerSkeleton } from './components/SkeletonLoader';
import { TopBar } from './components/TopBar';
import type { WorkSafetyPillar } from './components/WorkSafetyWorkspace';
import type { KotakK3InspectionSavePayload } from './components/KotakK3InspectionCardModal';
import type { KotakP3kInspectionSavePayload } from './components/KotakP3kSection';
import type { EyeWashInspectionSavePayload } from './components/EyeWashSection';
import type {
  AparMonthKey,
  AparMonthlyInspection,
  AparUnit,
  AparSpareEntry,
  ApdInventoryItem,
  ApdUsageRecord,
  ArchiveDocument,
  ArchiveFolder,
  B3SpillFormData,
  B3WasteLogbookEntry,
  BootstrapPayload,
  DomesticWasteEntry,
  EvacuationEquipmentItem,
  EyeWashUnit,
  FireDrillReport,
  HseRecord,
  HydrantMonthlyInspection,
  HydrantUnit,
  IncidentCategory,
  IncidentRecipientUnit,
  IncidentReport,
  IncidentReportType,
  InvestigationEvidenceAttachment,
  InvestigationUnitName,
  KomiteK3Stage,
  KotakK3Unit,
  KotakP3kUnit,
  ModuleId,
  NeedlestickBloodCheckData,
  RealtimeNotification,
  RecordStatus,
  ReportAttachment,
  RiskLevel,
  SessionUser,
  SumatoUnit,
  TenantProfile,
  WorkAccidentFormData,
  WorkspaceView,
} from './types/hse';
import { isSpillKitInventoryRecord } from './data/inventoryConfig';
import { isRiskAreaRecord } from './data/workSafetyConfig';
import { resolveAparFromBarcode } from './utils/aparBarcode';
import { resolveEyeWashFromBarcode } from './utils/eyeWashBarcode';
import { resolveHydrantFromBarcode } from './utils/hydrantBarcode';
import { resolveTanggaDaruratFromBarcode } from './utils/tanggaDaruratBarcode';
import { resolveEmergencyCallLiftFromBarcode } from './utils/emergencyCallLiftBarcode';
import { resolveKotakK3FromBarcode } from './utils/kotakK3Barcode';
import { resolveKotakP3kFromBarcode } from './utils/kotakP3kBarcode';
import { resolveSpillKitFromBarcode } from './utils/spillKitBarcode';
import {
  hasEquipmentDeepLinkParam,
  parseChecklistUnitDeepLink,
} from './utils/equipmentQrUrl';
import {
  canViewWorkspaceView,
  shouldDisableControlForRole,
  shouldHideButtonForRole,
  endSession,
  getCurrentSession,
  landingViewForRole,
  restoreSession,
  startSession,
  userForSession,
  type AccessRole,
} from './utils/authAccess';
import type { PrintableReportData } from './utils/exportHelpers';
import { computeEnvReportAlertCount } from './data/envReportConfig';
import { computeExecutiveSummary } from './utils/hseAnalytics';
import { useTheme } from './utils/theme';

// Workspace dan modal dimuat malas (code-splitting) agar JS awal hanya berisi
// kerangka aplikasi dan layar masuk; chunk workspace diunduh saat dibuka.
const AdminUserManagement = lazy(() => import('./components/AdminUserManagement').then((m) => ({ default: m.AdminUserManagement })));
const AnalyticsDashboard = lazy(() => import('./components/AnalyticsDashboard').then((m) => ({ default: m.AnalyticsDashboard })));
const AparBarcodeScannerModal = lazy(() => import('./components/AparBarcodeScannerModal').then((m) => ({ default: m.AparBarcodeScannerModal })));
const ConstructionRenovationWorkspace = lazy(() => import('./components/ConstructionRenovationWorkspace').then((m) => ({ default: m.ConstructionRenovationWorkspace })));
const DocumentsArchiveWorkspace = lazy(() => import('./components/DocumentsArchiveWorkspace').then((m) => ({ default: m.DocumentsArchiveWorkspace })));
const DomesticWasteWorkspace = lazy(() => import('./components/DomesticWasteWorkspace').then((m) => ({ default: m.DomesticWasteWorkspace })));
const EmergencyDisasterWorkspace = lazy(() => import('./components/EmergencyDisasterWorkspace').then((m) => ({ default: m.EmergencyDisasterWorkspace })));
const EnvReportWorkspace = lazy(() => import('./components/EnvReportWorkspace').then((m) => ({ default: m.EnvReportWorkspace })));
const FireProtectionWorkspace = lazy(() => import('./components/FireProtectionWorkspace').then((m) => ({ default: m.FireProtectionWorkspace })));
const IncidentFormModal = lazy(() => import('./components/IncidentFormModal').then((m) => ({ default: m.IncidentFormModal })));
const IncidentPortal = lazy(() => import('./components/IncidentPortal').then((m) => ({ default: m.IncidentPortal })));
const InventoryDataWorkspace = lazy(() => import('./components/InventoryDataWorkspace').then((m) => ({ default: m.InventoryDataWorkspace })));
const KdmWorkspace = lazy(() => import('./components/KdmWorkspace').then((m) => ({ default: m.KdmWorkspace })));
const KotakK3BarcodeLabelModal = lazy(() => import('./components/KotakK3BarcodeLabelModal').then((m) => ({ default: m.KotakK3BarcodeLabelModal })));
const KotakK3InspectionCardModal = lazy(() => import('./components/KotakK3InspectionCardModal').then((m) => ({ default: m.KotakK3InspectionCardModal })));
const LimbahB3Workspace = lazy(() => import('./components/LimbahB3Workspace').then((m) => ({ default: m.LimbahB3Workspace })));
const MobileFieldOps = lazy(() => import('./components/MobileFieldOps').then((m) => ({ default: m.MobileFieldOps })));
const ModuleWorkspace = lazy(() => import('./components/ModuleWorkspace').then((m) => ({ default: m.ModuleWorkspace })));
const OccupationalHealthWorkspace = lazy(() => import('./components/OccupationalHealthWorkspace').then((m) => ({ default: m.OccupationalHealthWorkspace })));
const PestControlWorkspace = lazy(() => import('./components/PestControlWorkspace').then((m) => ({ default: m.PestControlWorkspace })));
const ProfileModal = lazy(() => import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal })));
const PublicTpsB3InputPage = lazy(() => import('./components/PublicTpsB3InputPage').then((m) => ({ default: m.PublicTpsB3InputPage })));
const PublicTpsInputPage = lazy(() => import('./components/PublicTpsInputPage').then((m) => ({ default: m.PublicTpsInputPage })));
const RecordFormModal = lazy(() => import('./components/RecordFormModal').then((m) => ({ default: m.RecordFormModal })));
const ReportExportModal = lazy(() => import('./components/ReportExportModal').then((m) => ({ default: m.ReportExportModal })));
const ExportSignatureModal = lazy(() => import('./components/ExportSignatureModal').then((m) => ({ default: m.ExportSignatureModal })));
const VerifierWorkspace = lazy(() => import('./components/VerifierWorkspace').then((m) => ({ default: m.VerifierWorkspace })));
const WaterManagementWorkspace = lazy(() => import('./components/WaterManagementWorkspace').then((m) => ({ default: m.WaterManagementWorkspace })));
const WorkEnvironmentWorkspace = lazy(() => import('./components/WorkEnvironmentWorkspace').then((m) => ({ default: m.WorkEnvironmentWorkspace })));
const WorkSafetyWorkspace = lazy(() => import('./components/WorkSafetyWorkspace').then((m) => ({ default: m.WorkSafetyWorkspace })));

function playAlertChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Browser autoplay policy may block audio before user gesture
  }
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [tpsScanMode, setTpsScanMode] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('mode') === 'tps-input';
    } catch {
      return false;
    }
  });
  const [tpsB3ScanMode, setTpsB3ScanMode] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('mode') === 'tps-b3-input';
    } catch {
      return false;
    }
  });

  // Sesi login: pulihkan sesi tab ini; tautan barcode dari luar
  // aplikasi (belum login) masuk sebagai Tamu hanya-lihat formulir
  // checklist unit itu. Mengisi checklist hanya sesudah login dan
  // memindai barcode dari dalam aplikasi.
  const initialSession = useMemo(() => {
    try {
      const restored = restoreSession();
      if (restored && restored.accessRole !== 'tamu') return restored;
      if (hasEquipmentDeepLinkParam(window.location.search)) {
        const params = new URLSearchParams(window.location.search);
        const guestModuleId =
          params.has('kotakp3k') || params.has('p3k')
            ? ('k3_keselamatan_kerja' as const)
            : params.has('eyewash') || params.has('bw') || params.has('spillkit')
              ? ('ling_inventaris' as const)
              : ('k3_proteksi_kebakaran' as const);
        const guest = {
          username: 'tamu',
          accessRole: 'tamu' as const,
          name: 'Tamu',
          guestTarget: 'barcode' as const,
          guestModuleId,
          loginAt: new Date().toISOString(),
        };
        startSession(guest);
        return guest;
      }
      return restored;
    } catch {
      return null;
    }
  }, []);

  const [token, setToken] = useState<string | null>(() =>
    initialSession ? 'session' : null
  );
  const [user, setUser] = useState<SessionUser | null>(() =>
    initialSession ? userForSession(initialSession) : null
  );
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(null);

  const [records, setRecords] = useState<HseRecord[]>([]);
  const [incidents, setIncidents] = useState<IncidentReport[]>([]);
  const [notifications, setNotifications] = useState<RealtimeNotification[]>([]);
  const [aparUnits, setAparUnits] = useState<AparUnit[]>([]);
  const [aparSpareUnits, setAparSpareUnits] = useState<AparSpareEntry[]>([]);
  const [hydrantUnits, setHydrantUnits] = useState<HydrantUnit[]>([]);
  const [sumatoUnits, setSumatoUnits] = useState<SumatoUnit[]>([]);
  const [kotakK3Units, setKotakK3Units] = useState<KotakK3Unit[]>([]);
  const [kotakP3kUnits, setKotakP3kUnits] = useState<KotakP3kUnit[]>([]);
  const [eyeWashUnits, setEyeWashUnits] = useState<EyeWashUnit[]>([]);
  const [fireDrillReports, setFireDrillReports] = useState<FireDrillReport[]>([]);
  const [evacuationEquipment, setEvacuationEquipment] = useState<EvacuationEquipmentItem[]>([]);
  const [apdInventory, setApdInventory] = useState<ApdInventoryItem[]>([]);
  const [apdUsages, setApdUsages] = useState<ApdUsageRecord[]>([]);
  const [domesticWaste, setDomesticWaste] = useState<DomesticWasteEntry[]>([]);
  const [b3WasteLogbook, setB3WasteLogbook] = useState<B3WasteLogbookEntry[]>([]);
  const [tenants, setTenants] = useState<TenantProfile[]>([]);
  const [archiveFolders, setArchiveFolders] = useState<ArchiveFolder[]>([]);
  const [archiveDocuments, setArchiveDocuments] = useState<ArchiveDocument[]>([]);
  const [archiveFolderAssignments, setArchiveFolderAssignments] = useState<
    Record<string, string | null>
  >({});
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<WorkspaceView>(() =>
    initialSession
      ? landingViewForRole(initialSession.accessRole, initialSession.guestModuleId)
      : { kind: 'dashboard' }
  );
  const [mobileOpsTab, setMobileOpsTab] = useState<MobileOpsTab>('checklist');
  const [viewTransitioning, setViewTransitioning] = useState(true);
  const [viewAnimCycle, setViewAnimCycle] = useState(0);
  const viewStageRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const activeViewKey =
    activeView.kind === 'module'
      ? `module:${activeView.moduleId}`
      : activeView.kind === 'mobile_ops'
        ? `mobile_ops:${mobileOpsTab}`
        : activeView.kind;

  // Trigger 450ms fixed glassmorphism loading spinner on dashboard open & every module/mobile tab switch
  useEffect(() => {
    if (!user || (loadingData && records.length === 0)) return;
    setViewTransitioning(true);
    try {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch {
      // ignore scroll errors in restricted environments
    }
    const timer = window.setTimeout(() => {
      setViewTransitioning(false);
      setViewAnimCycle((c) => c + 1);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [activeViewKey, user?.id, loadingData && records.length === 0]);

  useEffect(() => {
    const handleStorageWarning = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail;
      pushAppToast({
        tone: 'warning',
        title: 'Penyimpanan Lokal Terbatas',
        message:
          detail?.message ||
          'Sebagian foto atau berkas hanya tersimpan pada sesi ini. Unduh cadangan data lokal agar tidak hilang setelah halaman dimuat ulang.',
        durationMs: 7000,
      });
    };
    window.addEventListener('mhkn:storage-warning', handleStorageWarning);
    const handleSyncPending = () => {
      pushAppToast({
        tone: 'warning',
        title: 'Tersimpan di Perangkat',
        message:
          'Jaringan sedang terkendala. Data sudah ter-backup otomatis di perangkat ini dan akan tersinkron sendiri ke spreadsheet saat jaringan kembali, tanpa perlu menekan apa pun.',
        durationMs: 7000,
      });
    };
    const handleSyncDone = () => {
      pushAppToast({
        tone: 'success',
        title: 'Sinkronisasi Selesai',
        message: 'Data yang menunggu sudah tersinkron ke spreadsheet.',
        durationMs: 4000,
      });
    };
    window.addEventListener('mhkn:sync-pending', handleSyncPending);
    window.addEventListener('mhkn:sync-done', handleSyncDone);
    return () => {
      window.removeEventListener('mhkn:storage-warning', handleStorageWarning);
      window.removeEventListener('mhkn:sync-pending', handleSyncPending);
      window.removeEventListener('mhkn:sync-done', handleSyncDone);
    };
  }, []);

  // Run coordinated staggered card fade-up, KPI count-ups, circular spin-fills, and bar grow-up synchronously before paint
  useLayoutEffect(() => {
    if (viewTransitioning || !user || (loadingData && records.length === 0)) return;
    const stageEl = viewStageRef.current;
    if (!stageEl) return;

    const cleanup = runViewEntranceAnimations(stageEl);
    return () => {
      cleanup();
    };
  }, [viewTransitioning, viewAnimCycle, user?.id]);

  // Lapisan tampilan ruang lingkup: sembunyikan tombol input/edit/
  // bagian lain yang bukan hak akun ini dan nonaktifkan isian
  // formulir peran lihat-saja pada tampilan aktif. Kartu tahap alur
  // (data-keep-for-role) tidak pernah disaring agar alurnya tidak
  // terpotong. Penegakan datanya ada di jalur API
  // (localHseApi.authorizeMutation).
  useEffect(() => {
    const role = user?.accessRole as AccessRole | undefined;
    const root = mainRef.current;
    if (!role || !root || role === 'fabian' || role === 'hse') return;
    const session = getCurrentSession();
    const ctx = { role, view: activeView, guestTarget: session?.guestTarget };
    const norm = (v: string | null | undefined) =>
      (v || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const contextOf = (el: HTMLElement) => {
      const host =
        el.closest('[role="dialog"]') ||
        el.closest('tr') ||
        el.closest('li') ||
        el.closest('article') ||
        el.closest('section');
      const markers = `${el.closest('[role="dialog"]') ? '[dialog] ' : ''}${
        el.closest('td') ? '[sel-tabel] ' : ''
      }`;
      return markers + norm(host?.textContent).slice(0, 1200);
    };
    const apply = () => {
      root
        .querySelectorAll<HTMLElement>('button, [role="button"]')
        .forEach((el) => {
          if (el.closest('[data-keep-for-role]')) return;
          const text = norm(
            `${el.textContent || ''} ${el.getAttribute('aria-label') || ''} ${
              el.getAttribute('title') || ''
            }`
          );
          if (!text) return;
          const hidden = shouldHideButtonForRole(ctx, text, contextOf(el));
          if (hidden) {
            el.style.display = 'none';
            el.dataset.mhknRoleHidden = '1';
          } else if (el.dataset.mhknRoleHidden === '1') {
            el.style.display = '';
            delete el.dataset.mhknRoleHidden;
          }
        });
      root
        .querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
          'input, select, textarea'
        )
        .forEach((el) => {
          if (el.closest('[data-keep-for-role]')) return;
          const label =
            (el.id &&
              root.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent) ||
            el.closest('label')?.textContent ||
            '';
          const labelText = norm(
            `${el.getAttribute('placeholder') || ''} ${
              el.getAttribute('aria-label') || ''
            } ${el.getAttribute('name') || ''} ${label}`
          );
          const disable = shouldDisableControlForRole(ctx, labelText, contextOf(el));
          if (disable) {
            if (!el.disabled) {
              el.disabled = true;
              el.dataset.mhknRoleDisabled = '1';
              el.title = 'Akun Anda hanya dapat melihat bagian ini.';
            }
          } else if (el.dataset.mhknRoleDisabled === '1') {
            el.disabled = false;
            delete el.dataset.mhknRoleDisabled;
            el.removeAttribute('title');
          }
        });
    };
    apply();
    const observer = new MutationObserver(() => apply());
    observer.observe(root, { childList: true, subtree: true });
    const timer = window.setTimeout(apply, 600);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      root
        .querySelectorAll<HTMLElement>('[data-mhkn-role-hidden="1"]')
        .forEach((el) => {
          el.style.display = '';
          delete el.dataset.mhknRoleHidden;
        });
      root
        .querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
          '[data-mhkn-role-disabled="1"]'
        )
        .forEach((el) => {
          el.disabled = false;
          delete el.dataset.mhknRoleDisabled;
        });
    };
  }, [user?.accessRole, activeView, viewTransitioning]);

  const [inspectRecordId, setInspectRecordId] = useState<string | null>(null);
  const [inspectRiskAreaId, setInspectRiskAreaId] = useState<string | null>(null);
  const [inspectIncidentId, setInspectIncidentId] = useState<string | null>(null);
  const [editAparUnitId, setEditAparUnitId] = useState<string | null>(null);
  const [openCardAparId, setOpenCardAparId] = useState<string | null>(null);
  const [openCardHydrantId, setOpenCardHydrantId] = useState<string | null>(null);
  const [openCardSpillKitId, setOpenCardSpillKitId] = useState<string | null>(null);
  const [openCardKotakK3Id, setOpenCardKotakK3Id] = useState<string | null>(null);
  const [openInspectEyeWashId, setOpenInspectEyeWashId] = useState<string | null>(null);
  const [openTanggaDaruratUnitId, setOpenTanggaDaruratUnitId] = useState<string | null>(null);
  const [openEmergencyCallLiftUnitId, setOpenEmergencyCallLiftUnitId] = useState<string | null>(null);
  const [scannedKotakK3Id, setScannedKotakK3Id] = useState<string | null>(null);
  const [scannedKotakK3QrId, setScannedKotakK3QrId] = useState<string | null>(null);
  const [initialSafetyTarget, setInitialSafetyTarget] = useState<{
    pillar: WorkSafetyPillar;
    unitId?: string;
  } | null>(null);
  const [aparScannerOpen, setAparScannerOpen] = useState(false);
  // Tab awal Pengukuran Lingkungan Kerja (dari Kesehatan Kerja
  // no. 4 Pengukuran Ergonomi Kerja).
  const [workEnvInitialTab, setWorkEnvInitialTab] = useState<
    'plan' | 'realization' | 'ergonomics' | null
  >(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mhkn_sidebar_open') !== '0';
    } catch {
      return true;
    }
  });
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [incidentModalOpen, setIncidentModalOpen] = useState(false);
  const [recordModalState, setRecordModalState] = useState<{
    open: boolean;
    moduleId: ModuleId | null;
    defaultSubCategory?: string;
    defaultLocation?: string;
    defaultTitle?: string;
  }>({ open: false, moduleId: null });
  const [printReport, setPrintReport] = useState<PrintableReportData | null>(null);
  const handledUrlAparRef = useRef(false);
  const handledUrlHydrantRef = useRef(false);
  const handledUrlSpillKitRef = useRef(false);
  const handledUrlKotakK3Ref = useRef(false);
  const handledUrlKotakP3kRef = useRef(false);
  const handledUrlEyeWashRef = useRef(false);
  const handledUrlTanggaDaruratRef = useRef(false);
  const handledUrlEmergencyCallLiftRef = useRef(false);

  const spillKitRecords = useMemo(() => records.filter(isSpillKitInventoryRecord), [records]);
  const scannedKotakK3Unit = useMemo(
    () => (scannedKotakK3Id ? kotakK3Units.find((u) => u.id === scannedKotakK3Id) ?? null : null),
    [scannedKotakK3Id, kotakK3Units]
  );

  const [wsConnected, setWsConnected] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Install global window.alert replacement, API mutation toast feedback & iOS tactile micro-interactions once
  useEffect(() => {
    installGlobalToastInterceptors();
    installTactileInteractions();
  }, []);

  const showToast = useCallback((notif: RealtimeNotification) => {
    const tone =
      notif.severity === 'Kritis' || notif.severity === 'Tinggi'
        ? 'error'
        : notif.severity === 'Sedang'
          ? 'warning'
          : 'success';
    pushAppToast({
      tone,
      title: notif.title,
      message: notif.message,
      durationMs: 3500,
      actionLabel: 'Buka Laporan Sekarang',
      moduleId: notif.moduleId,
      onAction: () => {
        setActiveView({ kind: 'module', moduleId: notif.moduleId ?? 'k3_pelaporan_insiden' });
      },
    });
  }, []);

  const handleAuthenticated = useCallback((newUser: SessionUser) => {
    setToken('session');
    setUser(newUser);
    const session = getCurrentSession();
    const role = (newUser.accessRole ?? 'tamu') as AccessRole;
    pushAppToast({
      tone: 'success',
      title: `Selamat datang, ${newUser.name}`,
      message:
        role === 'tamu'
          ? 'Mode Tamu: hanya mengajukan. Persetujuan dilakukan Unit HSE.'
          : 'Sesi Portal HSE MHKN aktif sesuai ruang lingkup akun Anda.',
      durationMs: 3500,
    });
    setActiveView(landingViewForRole(role, session?.guestModuleId));
    setMobileOpsTab(role === 'security' ? 'checklist' : 'incident');
    if (role === 'tamu' && session?.guestTarget === 'peminjaman') {
      setInitialSafetyTarget({ pillar: 'peminjaman_apd' });
    }
    if (role === 'tamu' && session?.guestTarget === 'izin_kerja') {
      setInitialSafetyTarget({ pillar: 'work_permit' });
    }
    if (role === 'tamu' && session?.guestTarget === 'insiden') {
      setIncidentModalOpen(true);
    }
  }, []);

  const handleSignOut = useCallback(() => {
    endSession();
    setToken(null);
    setUser(null);
    setProfileModalOpen(false);
    setRecords([]);
    setIncidents([]);
    setNotifications([]);
    setActiveView({ kind: 'dashboard' });
  }, []);

  // Penjaga navigasi: tampilan di luar ruang lingkup akun tidak dibuka.
  const navigateView = useCallback(
    (view: WorkspaceView) => {
      const session = getCurrentSession();
      const role = (user?.accessRole ?? session?.accessRole ?? 'tamu') as AccessRole;
      if (!canViewWorkspaceView(role, view, session?.guestModuleId)) {
        pushAppToast({
          tone: 'warning',
          title: 'Di luar ruang lingkup akun',
          message: `Akun ${user?.name || 'Tamu'} tidak dapat membuka bagian itu.`,
          durationMs: 3500,
        });
        return;
      }
      setActiveView(view);
    },
    [user]
  );

  const toggleDesktopSidebar = useCallback(() => {
    // Below xl the sidebar is an overlay drawer, so toggling opens/closes
    // the drawer instead of resizing the content area.
    if (typeof window !== 'undefined' && window.innerWidth < 1280) {
      setMobileMenuOpen((prev) => !prev);
      return;
    }
    setDesktopSidebarOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('mhkn_sidebar_open', next ? '1' : '0');
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        e.preventDefault();
        toggleDesktopSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleDesktopSidebar]);

  // Fetch authoritative HSE state from backend
  const fetchBootstrap = useCallback(async (authToken: string) => {
    setLoadingData(true);
    setLoadError(null);
    try {
      const res = await apiFetch('/api/bootstrap', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        throw new Error('Gagal memuat data portal HSE lokal.');
      }
      const data = (await res.json()) as BootstrapPayload;
      setRecords(data.records);
      setIncidents(data.incidents);
      setNotifications(data.notifications);
      setAparUnits(data.aparUnits ?? []);
      setAparSpareUnits(data.aparSpareUnits ?? []);
      setHydrantUnits(data.hydrantUnits ?? []);
      setSumatoUnits(data.sumatoUnits ?? []);
      setKotakK3Units(data.kotakK3Units ?? []);
      setKotakP3kUnits(data.kotakP3kUnits ?? []);
      setEyeWashUnits(data.eyeWashUnits ?? []);
      setFireDrillReports(data.fireDrillReports ?? []);
      setEvacuationEquipment(data.evacuationEquipment ?? []);
      setApdInventory(data.apdInventory ?? []);
      setApdUsages(data.apdUsages ?? []);
      setDomesticWaste(data.domesticWaste ?? []);
      setB3WasteLogbook(data.b3WasteLogbook ?? []);
      setTenants(data.tenants ?? []);
      setArchiveFolders(data.archiveFolders ?? []);
      setArchiveDocuments(data.archiveDocuments ?? []);
      setArchiveFolderAssignments(data.archiveFolderAssignments ?? {});
      setCustomLogoUrl(data.customLogoUrl ?? null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Terjadi gangguan jaringan.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      fetchBootstrap(token);
    }
  }, [token, fetchBootstrap]);

  // Deep-link support: ?apar=<NOMOR> (e.g. from scanning QR sticker with phone camera)
  useEffect(() => {
    if (!token || aparUnits.length === 0 || handledUrlAparRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const aparParam = params.get('apar');
    if (!aparParam) return;
    handledUrlAparRef.current = true;
    const matched = resolveAparFromBarcode(aparParam, aparUnits);
    if (matched) {
      setOpenCardAparId(matched.id);
      setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
      params.delete('apar');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [token, aparUnits]);

  // Deep-link support: ?hydrant=<NOMOR>
  useEffect(() => {
    if (!token || hydrantUnits.length === 0 || handledUrlHydrantRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const hydrantParam = params.get('hydrant');
    if (!hydrantParam) return;
    handledUrlHydrantRef.current = true;
    const matched = resolveHydrantFromBarcode(hydrantParam, hydrantUnits);
    if (matched) {
      setOpenCardHydrantId(matched.id);
      setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
      params.delete('hydrant');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [token, hydrantUnits]);

  // Deep-link support: ?spillkit=<CODE>
  useEffect(() => {
    if (!token || spillKitRecords.length === 0 || handledUrlSpillKitRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const spillKitParam = params.get('spillkit');
    if (!spillKitParam) return;
    handledUrlSpillKitRef.current = true;
    const matched = resolveSpillKitFromBarcode(spillKitParam, spillKitRecords);
    if (matched) {
      setOpenCardSpillKitId(matched.id);
      setActiveView({ kind: 'module', moduleId: 'ling_inventaris' });
      params.delete('spillkit');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [token, spillKitRecords]);

  // Deep-link support: ?kotakk3=<CODE> or ?emergencybox=<CODE>
  useEffect(() => {
    if (!token || kotakK3Units.length === 0 || handledUrlKotakK3Ref.current) return;
    const params = new URLSearchParams(window.location.search);
    const param = params.get('emergencybox') ?? params.get('kotakk3');
    if (!param) return;
    handledUrlKotakK3Ref.current = true;
    const matched = resolveKotakK3FromBarcode(param, kotakK3Units);
    if (matched) {
      setOpenCardKotakK3Id(matched.id);
      setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
      params.delete('kotakk3');
      params.delete('emergencybox');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
      );
    }
  }, [token, kotakK3Units]);

  // Deep-link support: ?kotakp3k=<CODE> or ?p3k=<CODE>
  useEffect(() => {
    if (!token || kotakP3kUnits.length === 0 || handledUrlKotakP3kRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const param = params.get('kotakp3k') ?? params.get('p3k');
    if (!param) return;
    handledUrlKotakP3kRef.current = true;
    const matched = resolveKotakP3kFromBarcode(param, kotakP3kUnits);
    if (matched) {
      setInitialSafetyTarget({ pillar: 'kotak_p3k', unitId: matched.id });
      setActiveView({ kind: 'module', moduleId: 'k3_keselamatan_kerja' });
      params.delete('kotakp3k');
      params.delete('p3k');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
      );
    }
  }, [token, kotakP3kUnits]);

  // Deep-link support: ?eyewash=<CODE> or ?bw=<CODE>
  useEffect(() => {
    if (!token || eyeWashUnits.length === 0 || handledUrlEyeWashRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const param = params.get('eyewash') ?? params.get('bw');
    if (!param) return;
    handledUrlEyeWashRef.current = true;
    const matched = resolveEyeWashFromBarcode(param, eyeWashUnits);
    if (matched) {
      setOpenInspectEyeWashId(matched.id);
      setActiveView({ kind: 'module', moduleId: 'ling_inventaris' });
      params.delete('eyewash');
      params.delete('bw');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
      );
    }
  }, [token, eyeWashUnits]);

  // Deep-link support: ?tanggadarurat=<KODE> (label barcode/QR unit
  // Tangga Darurat Timur/Barat) dan format label lama yang sudah
  // beredar ?checklist=tangga-darurat&unit=<KODE> beserta varian
  // wajarnya (lihat parseChecklistUnitDeepLink).
  useEffect(() => {
    if (!token || handledUrlTanggaDaruratRef.current) return;
    const deepLink = parseChecklistUnitDeepLink(window.location.search);
    if (!deepLink || deepLink.kind !== 'tangga_darurat') return;
    handledUrlTanggaDaruratRef.current = true;
    const matched = deepLink.unitCode
      ? resolveTanggaDaruratFromBarcode(deepLink.unitCode)
      : null;
    if (matched) {
      setOpenTanggaDaruratUnitId(matched.id);
    }
    setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
    const params = new URLSearchParams(window.location.search);
    for (const paramName of deepLink.paramNames) params.delete(paramName);
    const nextSearch = params.toString();
    window.history.replaceState(
      {},
      '',
      `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
    );
  }, [token]);

  // Deep-link support: ?emergencycalllift=<KODE> (label barcode/QR unit
  // Emergency Call Lift) dan format label lama
  // ?checklist=emergency-call-lift&unit=<KODE> beserta varian wajarnya.
  useEffect(() => {
    if (!token || handledUrlEmergencyCallLiftRef.current) return;
    const deepLink = parseChecklistUnitDeepLink(window.location.search);
    if (!deepLink || deepLink.kind !== 'emergency_call_lift') return;
    handledUrlEmergencyCallLiftRef.current = true;
    const matched = deepLink.unitCode
      ? resolveEmergencyCallLiftFromBarcode(deepLink.unitCode)
      : null;
    if (matched) {
      setOpenEmergencyCallLiftUnitId(matched.id);
    }
    setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
    const params = new URLSearchParams(window.location.search);
    for (const paramName of deepLink.paramNames) params.delete(paramName);
    const nextSearch = params.toString();
    window.history.replaceState(
      {},
      '',
      `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
    );
  }, [token]);

  // Unified QR resolver for MobileFieldOps "Scan QR" tab so scanning any equipment QR opens its exact checklist
  const handleResolveEquipmentQr = useCallback(
    (rawValue: string): boolean => {
      const cleaned = rawValue.trim();
      if (!cleaned) return false;

      // Format label lama Tangga Darurat / Emergency Call Lift
      // (?checklist=tangga-darurat&unit=<KODE> dan variannya) juga
      // dikenali pemindai di dalam aplikasi, bukan hanya URL dibuka.
      const queryStart = cleaned.indexOf('?');
      if (queryStart >= 0) {
        const deepLink = parseChecklistUnitDeepLink(cleaned.slice(queryStart));
        if (deepLink?.unitCode) {
          if (deepLink.kind === 'tangga_darurat') {
            const matched = resolveTanggaDaruratFromBarcode(deepLink.unitCode);
            if (matched) {
              setOpenTanggaDaruratUnitId(matched.id);
              setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
              return true;
            }
          } else {
            const matched = resolveEmergencyCallLiftFromBarcode(deepLink.unitCode);
            if (matched) {
              setOpenEmergencyCallLiftUnitId(matched.id);
              setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
              return true;
            }
          }
        }
      }

      if (
        /^MHKN-(KK3|KOTAK-?K3|EB|EMERGENCY-?BOX)/i.test(cleaned) ||
        /^K?K3[\s-]+/i.test(cleaned) ||
        /(kotakk3|emergencybox)=/i.test(cleaned)
      ) {
        const matched = resolveKotakK3FromBarcode(cleaned, kotakK3Units);
        if (matched) {
          setOpenCardKotakK3Id(matched.id);
          setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
          return true;
        }
      }

      if (/^MHKN-P3K/i.test(cleaned) || /^P3K-/i.test(cleaned) || /(kotakp3k|p3k)=/i.test(cleaned)) {
        const matched = resolveKotakP3kFromBarcode(cleaned, kotakP3kUnits);
        if (matched) {
          setInitialSafetyTarget({ pillar: 'kotak_p3k', unitId: matched.id });
          setActiveView({ kind: 'module', moduleId: 'k3_keselamatan_kerja' });
          return true;
        }
      }

      if (/^MHKN-(EW|BW)/i.test(cleaned) || /^(EW|BW)-/i.test(cleaned) || /(eyewash|bw)=/i.test(cleaned)) {
        const matched = resolveEyeWashFromBarcode(cleaned, eyeWashUnits);
        if (matched) {
          setOpenInspectEyeWashId(matched.id);
          setActiveView({ kind: 'module', moduleId: 'ling_inventaris' });
          return true;
        }
      }

      if (/^MHKN-(SPK|SPILLKIT|SPILL-KIT)/i.test(cleaned) || /spillkit=/i.test(cleaned)) {
        const matched = resolveSpillKitFromBarcode(cleaned, spillKitRecords);
        if (matched) {
          setOpenCardSpillKitId(matched.id);
          setActiveView({ kind: 'module', moduleId: 'ling_inventaris' });
          return true;
        }
      }

      if (/^MHKN-HYDRANT/i.test(cleaned) || /^HYDRANT-/i.test(cleaned) || /hydrant=/i.test(cleaned)) {
        const matched = resolveHydrantFromBarcode(cleaned, hydrantUnits);
        if (matched) {
          setOpenCardHydrantId(matched.id);
          setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
          return true;
        }
      }

      if (/^MHKN-ECL/i.test(cleaned) || /emergencycalllift=/i.test(cleaned)) {
        const matched = resolveEmergencyCallLiftFromBarcode(cleaned);
        if (matched) {
          setOpenEmergencyCallLiftUnitId(matched.id);
          setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
          return true;
        }
      }

      if (/^MHKN-TD/i.test(cleaned) || /tanggadarurat=/i.test(cleaned)) {
        const matched = resolveTanggaDaruratFromBarcode(cleaned);
        if (matched) {
          setOpenTanggaDaruratUnitId(matched.id);
          setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
          return true;
        }
      }

      const aparMatch = resolveAparFromBarcode(cleaned, aparUnits);
      if (aparMatch) {
        setOpenCardAparId(aparMatch.id);
        setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
        return true;
      }

      const hydrantFallback = resolveHydrantFromBarcode(cleaned, hydrantUnits);
      if (hydrantFallback) {
        setOpenCardHydrantId(hydrantFallback.id);
        setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
        return true;
      }

      const kotakK3Fallback = resolveKotakK3FromBarcode(cleaned, kotakK3Units);
      if (kotakK3Fallback) {
        setOpenCardKotakK3Id(kotakK3Fallback.id);
        setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
        return true;
      }

      const p3kFallback = resolveKotakP3kFromBarcode(cleaned, kotakP3kUnits);
      if (p3kFallback) {
        setInitialSafetyTarget({ pillar: 'kotak_p3k', unitId: p3kFallback.id });
        setActiveView({ kind: 'module', moduleId: 'k3_keselamatan_kerja' });
        return true;
      }

      const eyeWashFallback = resolveEyeWashFromBarcode(cleaned, eyeWashUnits);
      if (eyeWashFallback) {
        setOpenInspectEyeWashId(eyeWashFallback.id);
        setActiveView({ kind: 'module', moduleId: 'ling_inventaris' });
        return true;
      }

      const spillKitFallback = resolveSpillKitFromBarcode(cleaned, spillKitRecords);
      if (spillKitFallback) {
        setOpenCardSpillKitId(spillKitFallback.id);
        setActiveView({ kind: 'module', moduleId: 'ling_inventaris' });
        return true;
      }

      return false;
    },
    [aparUnits, eyeWashUnits, hydrantUnits, kotakK3Units, kotakP3kUnits, spillKitRecords]
  );

  // Client-side local state mode (no backend WebSocket needed for static Vercel deployment)
  useEffect(() => {
    setWsConnected(Boolean(token));
    return () => {
      setWsConnected(false);
    };
  }, [token]);

  const handleSubmitIncident = async (payload: {
    incidentType?: IncidentReportType;
    reportTitle?: string;
    title: string;
    category: IncidentCategory;
    severity: RiskLevel;
    location: string;
    unitPelapor: string;
    reporterName?: string;
    occurredAt?: string;
    description: string;
    immediateAction: string;
    affectedPerson: string;
    formData?: WorkAccidentFormData;
    b3FormData?: B3SpillFormData;
    bloodCheck?: NeedlestickBloodCheckData;
    sourceChannel: 'Web Portal' | 'Mobile Lapangan';
    attachment?: ReportAttachment;
    checklist: { id: string; label: string; checked: boolean }[];
  }) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/incidents', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mengirim laporan insiden.');
    }
    if (data.incident) {
      setIncidents((prev) =>
        prev.some((i) => i.id === data.incident.id) ? prev : [data.incident, ...prev]
      );
    }
    if (data.notification) {
      setNotifications((prev) =>
        prev.some((n) => n.id === data.notification.id) ? prev : [data.notification, ...prev]
      );
      showToast(data.notification);
    }
  };

  const handleVerifyIncident = async (
    incidentId: string,
    unit: IncidentRecipientUnit,
    status: 'Terverifikasi' | 'Perlu Revisi',
    note: string
  ) => {
    if (!token) return;
    const res = await apiFetch(`/api/incidents/${encodeURIComponent(incidentId)}/verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ unit, status, note }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memverifikasi insiden.');
    }
    if (data.incident) {
      setIncidents((prev) => prev.map((i) => (i.id === data.incident.id ? data.incident : i)));
    }
  };

  const handleK3StartInvestigation = async (
    incidentId: string,
    note: string,
    investigationDeadline?: string
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(
      `/api/incidents/${encodeURIComponent(incidentId)}/k3-start-investigation`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ note, investigationDeadline }),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memverifikasi insiden oleh HSE.');
    if (data.incident) {
      setIncidents((prev) => prev.map((i) => (i.id === data.incident.id ? data.incident : i)));
    }
    if (data.notification) {
      setNotifications((prev) =>
        prev.some((n) => n.id === data.notification.id) ? prev : [data.notification, ...prev]
      );
    }
  };

  const handleUpdateInvestigationDeadline = async (
    incidentId: string,
    investigationDeadline: string | null
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(
      `/api/incidents/${encodeURIComponent(incidentId)}/investigation-deadline`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ investigationDeadline }),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memperbarui tenggat investigasi.');
    if (data.incident) {
      setIncidents((prev) => prev.map((i) => (i.id === data.incident.id ? data.incident : i)));
    }
  };

  const handleSaveInvestigationFinding = async (
    incidentId: string,
    payload: { unit: InvestigationUnitName; findings: string; recommendation: string }
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(
      `/api/incidents/${encodeURIComponent(incidentId)}/investigation-finding`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan temuan investigasi.');
    if (data.incident) {
      setIncidents((prev) => prev.map((i) => (i.id === data.incident.id ? data.incident : i)));
    }
  };

  const handleUpdateBloodCheck = async (
    incidentId: string,
    payload: NeedlestickBloodCheckData
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/incidents/${encodeURIComponent(incidentId)}/blood-check`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memperbarui pemantauan cek darah.');
    if (data.incident) {
      setIncidents((prev) => prev.map((i) => (i.id === data.incident.id ? data.incident : i)));
    }
    if (Array.isArray(data.notifications)) {
      setNotifications(data.notifications);
    }
  };

  const handleCreateInvestigationReport = async (
    incidentId: string,
    payload: {
      plan: string;
      doAction: string;
      checkEvaluation: string;
      actionFollowUp: string;
      rootCause?: string;
      correctiveAction?: string;
      conclusion?: string;
      evidenceAttachments?: InvestigationEvidenceAttachment[];
      k3SignatureDataUrl?: string;
      ppiSignatureDataUrl?: string;
      ppiSignedBy?: string;
      qrmSignatureDataUrl?: string;
      qrmSignedBy?: string;
      k3Findings?: string;
      k3Recommendation?: string;
    }
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(
      `/api/incidents/${encodeURIComponent(incidentId)}/investigation-report`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menerbitkan laporan investigasi.');
    if (data.incident) {
      setIncidents((prev) => prev.map((i) => (i.id === data.incident.id ? data.incident : i)));
    }
    if (data.notification) {
      setNotifications((prev) =>
        prev.some((n) => n.id === data.notification.id) ? prev : [data.notification, ...prev]
      );
      showToast(data.notification);
    }
  };

  const handleHcVerifyInvestigation = async (
    incidentId: string,
    status: 'Terverifikasi' | 'Perlu Revisi',
    note: string,
    hcSignatureDataUrl?: string
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/incidents/${encodeURIComponent(incidentId)}/hc-verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status, note, hcSignatureDataUrl }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memverifikasi laporan investigasi oleh HC.');
    if (data.incident) {
      setIncidents((prev) => prev.map((i) => (i.id === data.incident.id ? data.incident : i)));
    }
    if (data.notification) {
      setNotifications((prev) =>
        prev.some((n) => n.id === data.notification.id) ? prev : [data.notification, ...prev]
      );
    }
  };

  const handleUpdateIncidentSignature = async (
    incidentId: string,
    target: string,
    signatureDataUrl: string
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/incidents/${encodeURIComponent(incidentId)}/signatures`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ target, signatureDataUrl }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan tanda tangan digital.');
    if (data.incident) {
      setIncidents((prev) => prev.map((i) => (i.id === data.incident.id ? data.incident : i)));
    }
  };

  const handleCreateRecord = async (payload: Record<string, unknown>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/records', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan data HSE.');
    }
    if (data.record) {
      setRecords((prev) =>
        prev.some((r) => r.id === data.record.id) ? prev : [data.record, ...prev]
      );
    }
    if (data.notification) {
      setNotifications((prev) =>
        prev.some((n) => n.id === data.notification.id) ? prev : [data.notification, ...prev]
      );
      if (data.record?.moduleId === 'ling_laporan_lingkungan') {
        showToast(data.notification);
      }
    }
  };

  const handleSendEnvReportReminder = async (recordId: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/env-reports/remind', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ recordId }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mengirim notifikasi pengingat pelaporan lingkungan.');
    }
    if (data.notification) {
      setNotifications((prev) =>
        prev.some((n) => n.id === data.notification.id) ? prev : [data.notification, ...prev]
      );
      showToast(data.notification);
    }
  };

  const handleVerifyRecord = async (
    recordId: string,
    status: RecordStatus,
    verificationNote: string,
    komiteK3Stage?: KomiteK3Stage
  ) => {
    if (!token) return;
    const res = await apiFetch(`/api/records/${encodeURIComponent(recordId)}/verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status,
        verificationNote,
        ...(komiteK3Stage ? { komiteK3Stage } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui status.');
    }
    if (data.record) {
      setRecords((prev) => prev.map((r) => (r.id === data.record.id ? data.record : r)));
    }
  };

  const handleDeleteIncident = async (incidentId: string) => {
    if (!token) return;
    const res = await apiFetch(`/api/incidents/${encodeURIComponent(incidentId)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus laporan insiden.');
    }
    setIncidents((prev) => prev.filter((i) => i.id !== incidentId));
    if (data.notification) showToast(data.notification);
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (!token) return;
    const res = await apiFetch(`/api/records/${encodeURIComponent(recordId)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus data.');
    }
    setRecords((prev) => prev.filter((r) => r.id !== recordId));
    // Bersihkan draf formulir yang terikat pada data yang dihapus
    // (kunci draf per data mengandung id data), agar draf yatim tidak
    // muncul lagi untuk data yang sudah tidak ada.
    try {
      const orphanKeys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.includes(recordId)) orphanKeys.push(key);
      }
      orphanKeys.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      // Penyimpanan tidak tersedia; penghapusan data tetap berhasil.
    }
    if (data.notification) showToast(data.notification);
  };

  const handleUpdateRecord = async (recordId: string, payload: Record<string, unknown>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/records/${encodeURIComponent(recordId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui data.');
    }
    if (data.record) {
      setRecords((prev) => prev.map((r) => (r.id === recordId ? data.record : r)));
    }
  };

  const handleMarkAllRead = async () => {
    if (!token || !user) return;
    setNotifications((prev) =>
      prev.map((n) => (n.readBy.includes(user.id) ? n : { ...n, readBy: [...n.readBy, user.id] }))
    );
    await apiFetch('/api/notifications/read', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({}),
    }).catch(() => {});
  };

  const handleCreateApar = async (payload: Partial<AparUnit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/apar', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menambahkan unit APAR.');
    }
    if (data.unit) {
      setAparUnits((prev) =>
        prev.some((u) => u.id === data.unit.id) ? prev : [...prev, data.unit]
      );
    }
    if (Array.isArray(data.notifications)) {
      setNotifications(data.notifications);
    }
  };

  const handleUpdateApar = async (id: string, payload: Partial<AparUnit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/apar/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui data unit APAR.');
    }
    if (data.unit) {
      setAparUnits((prev) => (prev.some((u) => u.id === data.unit.id) ? prev.map((u) => (u.id === data.unit.id ? data.unit : u)) : [...prev, data.unit]));
    }
    if (Array.isArray(data.notifications)) {
      setNotifications(data.notifications);
    }
  };

  const handleSaveAparInspection = async (
    id: string,
    month: AparMonthKey,
    inspection: Omit<AparMonthlyInspection, 'updatedAt'>
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/apar/${encodeURIComponent(id)}/inspection`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ month, ...inspection }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan hasil inspeksi APAR.');
    }
    if (data.unit) {
      setAparUnits((prev) => (prev.some((u) => u.id === data.unit.id) ? prev.map((u) => (u.id === data.unit.id ? data.unit : u)) : [...prev, data.unit]));
    }
  };

  const handleDeleteApar = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/apar/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus unit APAR.');
    }
    setAparUnits((prev) => prev.filter((u) => u.id !== id));
    if (Array.isArray(data.notifications)) {
      setNotifications(data.notifications);
    }
  };

  const handleImportApar = async (units: Partial<AparUnit>[]): Promise<number> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/apar/import', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ units }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal meng-import file inventaris APAR.');
    }
    if (Array.isArray(data.units)) {
      setAparUnits((prev) => {
        const existingIds = new Set(prev.map((u) => u.id));
        const fresh = (data.units as AparUnit[]).filter((u) => !existingIds.has(u.id));
        return [...prev, ...fresh];
      });
    }
    if (Array.isArray(data.notifications)) {
      setNotifications(data.notifications);
    }
    return Number(data.importedCount) || 0;
  };

  const handleCreateHydrant = async (payload: Partial<HydrantUnit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/hydrant', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menambahkan unit Hydrant.');
    }
    if (data.unit) {
      setHydrantUnits((prev) =>
        prev.some((u) => u.id === data.unit.id) ? prev : [...prev, data.unit]
      );
    }
  };

  const handleCreateAparSpare = async (payload: Partial<AparSpareEntry>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/apar-spare', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menambahkan data APAR cadangan.');
    }
    if (data.entry) {
      setAparSpareUnits((prev) =>
        prev.some((e) => e.id === data.entry.id) ? prev : [...prev, data.entry]
      );
    }
  };

  const handleUpdateAparSpare = async (id: string, payload: Partial<AparSpareEntry>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/apar-spare/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui data APAR cadangan.');
    }
    if (data.entry) {
      setAparSpareUnits((prev) => prev.map((e) => (e.id === data.entry.id ? data.entry : e)));
    }
  };

  const handleDeleteAparSpare = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/apar-spare/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus data APAR cadangan.');
    }
    setAparSpareUnits((prev) => prev.filter((e) => e.id !== id));
  };

  const handleUpdateHydrant = async (id: string, payload: Partial<HydrantUnit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/hydrant/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui data unit Hydrant.');
    }
    if (data.unit) {
      setHydrantUnits((prev) => (prev.some((u) => u.id === data.unit.id) ? prev.map((u) => (u.id === data.unit.id ? data.unit : u)) : [...prev, data.unit]));
    }
  };

  const handleSaveHydrantInspection = async (
    id: string,
    month: AparMonthKey,
    inspection: Omit<HydrantMonthlyInspection, 'updatedAt'>
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/hydrant/${encodeURIComponent(id)}/inspection`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ month, ...inspection }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan hasil checklist Hydrant.');
    }
    if (data.unit) {
      setHydrantUnits((prev) => (prev.some((u) => u.id === data.unit.id) ? prev.map((u) => (u.id === data.unit.id ? data.unit : u)) : [...prev, data.unit]));
    }
  };

  const handleDeleteHydrant = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/hydrant/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus unit Hydrant.');
    }
    setHydrantUnits((prev) => prev.filter((u) => u.id !== id));
  };

  const handleImportHydrant = async (units: Partial<HydrantUnit>[]): Promise<number> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/hydrant/import', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ units }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal meng-import file inventaris Hydrant.');
    }
    if (Array.isArray(data.units)) {
      setHydrantUnits((prev) => {
        const existingIds = new Set(prev.map((u) => u.id));
        const fresh = (data.units as HydrantUnit[]).filter((u) => !existingIds.has(u.id));
        return [...prev, ...fresh];
      });
    }
    return Number(data.importedCount) || 0;
  };

  const handleCreateSumato = async (payload: Partial<SumatoUnit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/sumato', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menambahkan unit APAR Sumato.');
    }
    if (data.unit) {
      setSumatoUnits((prev) => (prev.some((u) => u.id === data.unit.id) ? prev : [...prev, data.unit]));
    }
  };

  const handleUpdateSumato = async (id: string, payload: Partial<SumatoUnit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/sumato/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui data APAR Sumato.');
    }
    if (data.unit) {
      setSumatoUnits((prev) => prev.map((u) => (u.id === data.unit.id ? data.unit : u)));
    }
  };

  const handleDeleteSumato = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/sumato/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus unit APAR Sumato.');
    }
    setSumatoUnits((prev) => prev.filter((u) => u.id !== id));
  };

  const handleCreateKotakK3 = async (payload: Partial<KotakK3Unit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/kotak-k3', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menambahkan unit Kotak K3.');
    }
    if (data.unit) {
      setKotakK3Units((prev) => (prev.some((u) => u.id === data.unit.id) ? prev : [...prev, data.unit]));
    }
  };

  const handleUpdateKotakK3 = async (id: string, payload: Partial<KotakK3Unit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/kotak-k3/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui data Kotak K3.');
    }
    if (data.unit) {
      setKotakK3Units((prev) => (prev.some((u) => u.id === data.unit.id) ? prev.map((u) => (u.id === data.unit.id ? data.unit : u)) : [...prev, data.unit]));
    }
  };

  const handleDeleteKotakK3 = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/kotak-k3/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus unit Kotak K3.');
    }
    setKotakK3Units((prev) => prev.filter((u) => u.id !== id));
  };

  const handleSaveKotakK3Inspection = async (
    id: string,
    payload: KotakK3InspectionSavePayload
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/kotak-k3/${encodeURIComponent(id)}/inspection`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan hasil ceklis Kotak K3.');
    }
    if (data.unit) {
      setKotakK3Units((prev) => (prev.some((u) => u.id === data.unit.id) ? prev.map((u) => (u.id === data.unit.id ? data.unit : u)) : [...prev, data.unit]));
    }
  };

  const handleCreateKotakP3k = async (payload: Partial<KotakP3kUnit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/kotak-p3k', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menambahkan unit Kotak P3K.');
    }
    if (data.unit) {
      setKotakP3kUnits((prev) =>
        prev.some((u) => u.id === data.unit.id) ? prev : [...prev, data.unit]
      );
    }
  };

  const handleUpdateKotakP3k = async (id: string, payload: Partial<KotakP3kUnit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/kotak-p3k/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui data Kotak P3K.');
    }
    if (data.unit) {
      setKotakP3kUnits((prev) => (prev.some((u) => u.id === data.unit.id) ? prev.map((u) => (u.id === data.unit.id ? data.unit : u)) : [...prev, data.unit]));
    }
  };

  const handleSaveKotakP3kInspection = async (
    id: string,
    payload: KotakP3kInspectionSavePayload
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/kotak-p3k/${encodeURIComponent(id)}/inspection`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan hasil ceklis Kotak P3K.');
    }
    if (data.unit) {
      setKotakP3kUnits((prev) => (prev.some((u) => u.id === data.unit.id) ? prev.map((u) => (u.id === data.unit.id ? data.unit : u)) : [...prev, data.unit]));
    }
  };

  const handleDeleteKotakP3k = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/kotak-p3k/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus unit Kotak P3K.');
    }
    setKotakP3kUnits((prev) => prev.filter((u) => u.id !== id));
  };

  const handleCreateEyeWash = async (payload: Partial<EyeWashUnit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/eye-wash', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menambahkan unit Eye Wash / Body Washer.');
    }
    if (data.unit) {
      setEyeWashUnits((prev) =>
        prev.some((u) => u.id === data.unit.id) ? prev : [...prev, data.unit]
      );
    }
  };

  const handleUpdateEyeWash = async (id: string, payload: Partial<EyeWashUnit>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/eye-wash/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui unit Eye Wash / Body Washer.');
    }
    if (data.unit) {
      setEyeWashUnits((prev) => (prev.some((u) => u.id === data.unit.id) ? prev.map((u) => (u.id === data.unit.id ? data.unit : u)) : [...prev, data.unit]));
    }
  };

  const handleSaveEyeWashInspection = async (
    id: string,
    payload: EyeWashInspectionSavePayload
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/eye-wash/${encodeURIComponent(id)}/inspection`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan hasil inspeksi Eye Wash / Body Washer.');
    }
    if (data.unit) {
      setEyeWashUnits((prev) => (prev.some((u) => u.id === data.unit.id) ? prev.map((u) => (u.id === data.unit.id ? data.unit : u)) : [...prev, data.unit]));
    }
  };

  const handleDeleteEyeWash = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/eye-wash/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus unit Eye Wash / Body Washer.');
    }
    setEyeWashUnits((prev) => prev.filter((u) => u.id !== id));
  };

  const handleCreateEvacuationItem = async (payload: Partial<EvacuationEquipmentItem>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/evacuation-equipment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menambahkan data inventaris alat evakuasi.');
    }
    if (data.item) {
      setEvacuationEquipment((prev) =>
        prev.some((i) => i.id === data.item.id) ? prev : [...prev, data.item]
      );
    }
  };

  const handleUpdateEvacuationItem = async (
    id: string,
    payload: Partial<EvacuationEquipmentItem>
  ) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/evacuation-equipment/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui data inventaris alat evakuasi.');
    }
    if (data.item) {
      setEvacuationEquipment((prev) => prev.map((i) => (i.id === data.item.id ? data.item : i)));
    }
  };

  const handleDeleteEvacuationItem = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/evacuation-equipment/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus data inventaris alat evakuasi.');
    }
    setEvacuationEquipment((prev) => prev.filter((i) => i.id !== id));
  };

  const handleCreateFireDrill = async (payload: FireDrillSubmitPayload) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/fire-drill', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan dokumen laporan Fire Drill.');
    }
    if (data.report) {
      setFireDrillReports((prev) =>
        prev.some((r) => r.id === data.report.id) ? prev : [data.report, ...prev]
      );
    }
  };

  const handleUpdateFireDrill = async (id: string, payload: Partial<FireDrillSubmitPayload>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/fire-drill/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui dokumen laporan Fire Drill.');
    }
    if (data.report) {
      setFireDrillReports((prev) => prev.map((r) => (r.id === data.report.id ? data.report : r)));
    }
  };

  const handleDeleteFireDrill = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/fire-drill/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus dokumen laporan Fire Drill.');
    }
    setFireDrillReports((prev) => prev.filter((r) => r.id !== id));
  };

  const handleCreateApdItem = async (payload: Partial<ApdInventoryItem>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/apd-inventory', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menambahkan item Inventaris Kotak Emergency.');
    }
    if (data.item) {
      setApdInventory((prev) =>
        prev.some((i) => i.id === data.item.id) ? prev : [...prev, data.item]
      );
    }
  };

  const handleUpdateApdItem = async (id: string, payload: Partial<ApdInventoryItem>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/apd-inventory/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui item Inventaris Kotak Emergency.');
    }
    if (data.item) {
      setApdInventory((prev) => prev.map((i) => (i.id === data.item.id ? data.item : i)));
    }
  };

  const handleDeleteApdItem = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/apd-inventory/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus item Inventaris Kotak Emergency.');
    }
    setApdInventory((prev) => prev.filter((i) => i.id !== id));
  };

  const handleCreateTenant = async (payload: Partial<TenantProfile>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/tenants', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menambahkan data tenant.');
    }
    if (data.tenant) {
      setTenants((prev) =>
        prev.some((t) => t.id === data.tenant.id) ? prev : [...prev, data.tenant]
      );
    }
  };

  const handleUpdateTenant = async (id: string, payload: Partial<TenantProfile>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/tenants/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui data tenant.');
    }
    if (data.tenant) {
      setTenants((prev) => prev.map((t) => (t.id === data.tenant.id ? data.tenant : t)));
    }
  };

  const handleDeleteTenant = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/tenants/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus data tenant.');
    }
    setTenants((prev) => prev.filter((t) => t.id !== id));
  };

  const handleCreateApdUsage = async (payload: Partial<ApdUsageRecord>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/apd-usage', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mencatat pemakaian APD.');
    }
    if (data.usage) {
      setApdUsages((prev) =>
        prev.some((u) => u.id === data.usage.id) ? prev : [data.usage, ...prev]
      );
    }
  };

  const handleUpdateApdUsage = async (id: string, payload: Partial<ApdUsageRecord>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/apd-usage/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui data pemakaian APD.');
    }
    if (data.usage) {
      setApdUsages((prev) => prev.map((u) => (u.id === data.usage.id ? data.usage : u)));
    }
  };

  const handleDeleteApdUsage = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/apd-usage/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus data pemakaian APD.');
    }
    setApdUsages((prev) => prev.filter((u) => u.id !== id));
  };

  const handleImportSumato = async (units: Partial<SumatoUnit>[]): Promise<number> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/sumato/import', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ units }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal meng-import file inventaris APAR Sumato.');
    }
    if (Array.isArray(data.units)) {
      setSumatoUnits((prev) => {
        const existingIds = new Set(prev.map((u) => u.id));
        const fresh = (data.units as SumatoUnit[]).filter((u) => !existingIds.has(u.id));
        return [...prev, ...fresh];
      });
    }
    return Number(data.importedCount) || 0;
  };

  const handleCreateDomesticWaste = async (payload: Partial<DomesticWasteEntry>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/domestic-waste', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan catatan sampah domestik.');
    }
    if (data.entry) {
      setDomesticWaste((prev) =>
        prev.some((w) => w.id === data.entry.id) ? prev : [...prev, data.entry]
      );
    }
  };

  const handleUpdateDomesticWaste = async (id: string, payload: Partial<DomesticWasteEntry>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/domestic-waste/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui catatan sampah domestik.');
    }
    if (data.entry) {
      setDomesticWaste((prev) => prev.map((w) => (w.id === data.entry.id ? data.entry : w)));
    }
  };

  const handleDeleteDomesticWaste = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/domestic-waste/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus catatan sampah domestik.');
    }
    setDomesticWaste((prev) => prev.filter((w) => w.id !== id));
  };

  const handleImportDomesticWaste = async (entries: Partial<DomesticWasteEntry>[]): Promise<number> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/domestic-waste/import', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ entries }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal meng-import file log book sampah domestik.');
    }
    if (Array.isArray(data.entries)) {
      setDomesticWaste((prev) => {
        const existingIds = new Set(prev.map((w) => w.id));
        const fresh = (data.entries as DomesticWasteEntry[]).filter((w) => !existingIds.has(w.id));
        return [...prev, ...fresh];
      });
    }
    return Number(data.importedCount) || 0;
  };

  const handleCreateB3Waste = async (payload: Partial<B3WasteLogbookEntry>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/b3-waste', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan catatan limbah B3.');
    }
    if (data.entry) {
      setB3WasteLogbook((prev) =>
        prev.some((w) => w.id === data.entry.id) ? prev : [...prev, data.entry]
      );
    }
  };

  const handleUpdateB3Waste = async (id: string, payload: Partial<B3WasteLogbookEntry>) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/b3-waste/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui catatan limbah B3.');
    }
    if (data.entry) {
      setB3WasteLogbook((prev) => prev.map((w) => (w.id === data.entry.id ? data.entry : w)));
    }
  };

  const handleDeleteB3Waste = async (id: string) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/b3-waste/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus catatan limbah B3.');
    }
    setB3WasteLogbook((prev) => prev.filter((w) => w.id !== id));
  };

  const handleImportB3Waste = async (entries: Partial<B3WasteLogbookEntry>[]): Promise<number> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/b3-waste/import', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ entries }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal meng-import data logbook limbah B3.');
    }
    if (Array.isArray(data.entries)) {
      setB3WasteLogbook((prev) => {
        const existingIds = new Set(prev.map((w) => w.id));
        const fresh = (data.entries as B3WasteLogbookEntry[]).filter((w) => !existingIds.has(w.id));
        return [...prev, ...fresh];
      });
    }
    return Number(data.importedCount) || 0;
  };

  const handlePickupB3Waste = async (payload: B3PickupPayload) => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/b3-waste/pickup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mencatat pengangkutan transporter limbah B3.');
    }
    if (Array.isArray(data.entries)) {
      setB3WasteLogbook(data.entries);
    }
  };

  const handleCreateArchiveFolder = async (
    payload: CreateArchiveFolderPayload
  ): Promise<ArchiveFolder> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/archive/folders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.folder) {
      throw new Error(data.error || 'Gagal membuat folder.');
    }
    const created = data.folder as ArchiveFolder;
    setArchiveFolders((prev) => (prev.some((f) => f.id === created.id) ? prev : [...prev, created]));
    return created;
  };

  const handleUpdateArchiveFolder = async (
    id: string,
    payload: UpdateArchiveFolderPayload
  ): Promise<ArchiveFolder> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/archive/folders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.folder) {
      throw new Error(data.error || 'Gagal mengubah folder.');
    }
    const updated = data.folder as ArchiveFolder;
    setArchiveFolders((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
    return updated;
  };

  const handleDeleteArchiveFolder = async (id: string): Promise<void> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/archive/folders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus folder.');
    }
    const fallbackParentId = (data.fallbackParentId as string | null) ?? null;
    setArchiveFolders((prev) =>
      prev
        .filter((f) => f.id !== id)
        .map((f) => (f.parentId === id ? { ...f, parentId: fallbackParentId } : f))
    );
    setArchiveDocuments((prev) =>
      prev.map((d) => (d.folderId === id ? { ...d, folderId: fallbackParentId } : d))
    );
    setArchiveFolderAssignments((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        if (next[key] === id) {
          if (fallbackParentId) next[key] = fallbackParentId;
          else delete next[key];
        }
      }
      return next;
    });
  };

  const handleUploadArchiveDocument = async (
    payload: UploadArchiveDocumentPayload
  ): Promise<ArchiveDocument> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/archive/documents', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.document) {
      throw new Error(data.error || 'Gagal mengunggah dokumen.');
    }
    const created = data.document as ArchiveDocument;
    setArchiveDocuments((prev) =>
      prev.some((d) => d.id === created.id) ? prev : [created, ...prev]
    );
    return created;
  };

  const handleUpdateArchiveDocument = async (
    id: string,
    payload: { folderId?: string | null; title?: string; description?: string; category?: string }
  ): Promise<ArchiveDocument> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/archive/documents/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.document) {
      throw new Error(data.error || 'Gagal memperbarui dokumen.');
    }
    const updated = data.document as ArchiveDocument;
    setArchiveDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    return updated;
  };

  const handleDeleteArchiveDocument = async (id: string): Promise<void> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch(`/api/archive/documents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus dokumen.');
    }
    setArchiveDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const handleAssignArchiveDocumentFolder = async (
    docKey: string,
    folderId: string | null
  ): Promise<void> => {
    if (!token) throw new Error('Sesi berakhir.');
    const res = await apiFetch('/api/archive/assignments', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ docKey, folderId }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memindahkan dokumen ke folder.');
    }
    setArchiveFolderAssignments((prev) => {
      const next = { ...prev };
      if (folderId) next[docKey] = folderId;
      else delete next[docKey];
      return next;
    });
  };

  const summary = useMemo(() => computeExecutiveSummary(records, incidents), [records, incidents]);
  const envReportAlertCount = useMemo(() => computeEnvReportAlertCount(records), [records]);
  const portalDataSnapshot = useMemo(
    () => ({
      records,
      incidents,
      aparUnits,
      aparSpareUnits,
      hydrantUnits,
      sumatoUnits,
      kotakK3Units,
      kotakP3kUnits,
      eyeWashUnits,
      fireDrillReports,
      evacuationEquipment,
      apdInventory,
      apdUsages,
      domesticWaste,
    }),
    [
      records,
      incidents,
      aparUnits,
      aparSpareUnits,
      hydrantUnits,
      sumatoUnits,
      kotakK3Units,
      kotakP3kUnits,
      eyeWashUnits,
      fireDrillReports,
      evacuationEquipment,
      apdInventory,
      apdUsages,
      domesticWaste,
    ]
  );
  const [storedDocumentCount, setStoredDocumentCount] = useState(0);
  useEffect(() => {
    if (!token || !user) {
      return;
    }
    let active = true;
    const preparedBy = user.name || 'Unit Head HSE';
    import('./components/DocumentsArchiveWorkspace')
      .then((m) => {
        if (!active) {
          return;
        }
        setStoredDocumentCount(
          m.collectAllStoredDocuments(
            records,
            incidents,
            fireDrillReports,
            archiveDocuments,
            archiveFolderAssignments,
            portalDataSnapshot,
            preparedBy
          ).length
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [
    token,
    user,
    records,
    incidents,
    fireDrillReports,
    archiveDocuments,
    archiveFolderAssignments,
    portalDataSnapshot,
  ]);
  const unreadCount = useMemo(
    () => (user ? notifications.filter((n) => !n.readBy.includes(user.id)).length : 0),
    [notifications, user]
  );

  const refreshDomesticWasteFromLocal = useCallback(async () => {
    try {
      const res = await apiFetch('/api/domestic-waste');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.entries)) {
        setDomesticWaste(data.entries);
      }
    } catch {
      // Ignore refresh error
    }
  }, []);

  const enterTpsScanMode = useCallback(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      params.set('mode', 'tps-input');
      const nextUrl = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    } catch {
      // Ignore history error
    }
    setTpsScanMode(true);
  }, []);

  const exitTpsScanMode = useCallback(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      params.delete('mode');
      const qs = params.toString();
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    } catch {
      // Ignore history error
    }
    setTpsScanMode(false);
    void refreshDomesticWasteFromLocal();
  }, [refreshDomesticWasteFromLocal]);

  const refreshB3WasteFromLocal = useCallback(async () => {
    try {
      const res = await apiFetch('/api/b3-waste');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.entries)) {
        setB3WasteLogbook(data.entries);
      }
    } catch {
      // Ignore refresh error
    }
  }, []);

  const enterB3TpsScanMode = useCallback(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      params.set('mode', 'tps-b3-input');
      const nextUrl = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    } catch {
      // Ignore history error
    }
    setTpsB3ScanMode(true);
  }, []);

  const exitB3TpsScanMode = useCallback(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      params.delete('mode');
      const qs = params.toString();
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    } catch {
      // Ignore history error
    }
    setTpsB3ScanMode(false);
    void refreshB3WasteFromLocal();
  }, [refreshB3WasteFromLocal]);

  if (tpsB3ScanMode) {
    return (
      <>
        <Suspense fallback={<DashboardShimmerSkeleton />}>
          <PublicTpsB3InputPage
            theme={theme}
            customLogoUrl={customLogoUrl}
            onExitToPortal={exitB3TpsScanMode}
            onDataSaved={refreshB3WasteFromLocal}
          />
        </Suspense>
        <GlassToastStack />
      </>
    );
  }

  if (tpsScanMode) {
    return (
      <>
        <Suspense fallback={<DashboardShimmerSkeleton />}>
          <PublicTpsInputPage
            theme={theme}
            customLogoUrl={customLogoUrl}
            onExitToPortal={exitTpsScanMode}
            onDataSaved={refreshDomesticWasteFromLocal}
          />
        </Suspense>
        <GlassToastStack />
      </>
    );
  }

  if (!token || !user) {
    return (
      <>
        <LoginScreen
          theme={theme}
          onToggleTheme={toggleTheme}
          onAuthenticated={handleAuthenticated}
        />
        <GlassToastStack />
      </>
    );
  }

  return (
    <div className="ios-glass-portal min-h-screen bg-transparent text-slate-900 dark:text-slate-100 flex transition-colors">
      <Sidebar
        user={user}
        customLogoUrl={customLogoUrl}
        activeView={activeView}
        onNavigate={navigateView}
        onOpenProfile={() => setProfileModalOpen(true)}
        openIncidentCount={summary.openIncidents}
        pendingVerifyCount={summary.pendingVerifications}
        p2k3AlertCount={summary.p2k3OverdueCount + summary.p2k3UpcomingCount}
        envReportAlertCount={envReportAlertCount}
        storedDocumentCount={storedDocumentCount}
        desktopOpen={desktopSidebarOpen}
        onToggleDesktop={toggleDesktopSidebar}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          user={user}
          theme={theme}
          activeView={activeView}
          records={records}
          incidents={incidents}
          unreadNotifications={unreadCount}
          wsConnected={wsConnected}
          desktopSidebarOpen={desktopSidebarOpen}
          onToggleDesktopSidebar={toggleDesktopSidebar}
          onToggleTheme={toggleTheme}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenNotifications={() => setNotifDrawerOpen(true)}
          onOpenProfile={() => setProfileModalOpen(true)}
          onOpenAparScanner={() => setAparScannerOpen(true)}
          onQuickReportIncident={() => setIncidentModalOpen(true)}
          onSignOut={handleSignOut}
          onSearchSelectModule={(moduleId) => {
            setInspectRecordId(null);
            setInspectIncidentId(null);
            setActiveView({ kind: 'module', moduleId });
          }}
          onSearchSelectIncident={(incidentId) => {
            setInspectIncidentId(incidentId);
            setActiveView({ kind: 'module', moduleId: 'k3_pelaporan_insiden' });
          }}
          onSearchSelectRecord={(moduleId, recordId) => {
            const target = records.find((r) => r.id === recordId);
            if (target && isRiskAreaRecord(target)) {
              // Daftar Area Berisiko tampil di Perpustakaan Dokumen.
              setInspectRiskAreaId(recordId);
              setActiveView({ kind: 'documents' });
              return;
            }
            setInspectRecordId(recordId);
            setActiveView({ kind: 'module', moduleId });
          }}
        />

        {/* Konten memakai lebar penuh area di samping sidebar pada
            semua bagian: tanpa batas lebar maksimum yang ditengahkan,
            ruang kosong kiri-kanan tidak menumpuk saat sidebar
            ditutup, dan saat sidebar dibuka konten menyusut rapi
            mengikuti sisa lebar (drawer melayang di bawah xl tetap). */}
        <main ref={mainRef} className="@container relative flex-1 p-4 pb-24 sm:p-6 sm:pb-24 md:pb-6 lg:p-7 xl:p-8 w-full min-w-0">
          {/* Pengingat Jadwal Pelatihan H-7 s.d. H-1: tampil di
              seluruh web app hanya untuk HSE & HC (komponen
              sendiri menolak peran lain). Di bagian Pelatihan
              banner disembunyikan karena pengingat yang sama
              tampil di dalam Jadwal Pelatihan Setahun. */}
          <JadwalPelatihanReminderBanner
            user={user}
            records={records}
            hideVisual={
              activeView.kind === 'module' && activeView.moduleId === 'pelatihan'
            }
            onOpenJadwal={() =>
              navigateView({ kind: 'module', moduleId: 'pelatihan' })
            }
            onUpdateRecord={handleUpdateRecord}
          />
          {viewTransitioning && !(loadingData && records.length === 0) && !loadError && (
            <div
              className="mhkn-view-spinner-overlay no-print"
              role="status"
              aria-live="polite"
              aria-label="Memuat tampilan modul"
            >
              <div className="mhkn-spinner-card">
                <div className="mhkn-ring-spinner" aria-hidden="true" />
                <span className="text-xs font-semibold tracking-wide text-[#0054A6] dark:text-sky-300">
                  Memuat tampilan...
                </span>
              </div>
            </div>
          )}

          <div
            ref={viewStageRef}
            key={activeViewKey}
            className={`mhkn-view-stage ${
              viewTransitioning && !(loadingData && records.length === 0) && !loadError
                ? 'mhkn-view-stage-loading'
                : 'mhkn-view-stage-ready'
            }`}
          >
          <Suspense fallback={<DashboardShimmerSkeleton />}>
          {loadingData && records.length === 0 ? (
            <DashboardShimmerSkeleton />
          ) : loadError ? (
            <div className="ios-glass-card p-6 text-center max-w-md mx-auto mt-10">
              <p className="text-sm font-semibold text-[#003B73] dark:text-sky-200">{loadError}</p>
              <button
                type="button"
                onClick={() => fetchBootstrap(token)}
                className="mt-4 px-4 py-2 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer"
              >
                Muat Ulang Data
              </button>
            </div>
          ) : activeView.kind === 'admin_users' && user.role === 'ADMIN' ? (
            <AdminUserManagement
              token={token}
              currentUser={user}
              customLogoUrl={customLogoUrl}
              onLogoUpdated={setCustomLogoUrl}
            />
          ) : activeView.kind === 'documents' ? (
            <DocumentsArchiveWorkspace
              token={token}
              user={user}
              customLogoUrl={customLogoUrl}
              records={records}
              incidents={incidents}
              fireDrillReports={fireDrillReports}
              portalData={portalDataSnapshot}
              archiveFolders={archiveFolders}
              archiveDocuments={archiveDocuments}
              archiveFolderAssignments={archiveFolderAssignments}
              onCreateFolder={handleCreateArchiveFolder}
              onUpdateFolder={handleUpdateArchiveFolder}
              onDeleteFolder={handleDeleteArchiveFolder}
              onUploadDocument={handleUploadArchiveDocument}
              onUpdateDocument={handleUpdateArchiveDocument}
              onDeleteDocument={handleDeleteArchiveDocument}
              onAssignDocumentFolder={handleAssignArchiveDocumentFolder}
              onOpenRecord={(moduleId, recordId) => {
                const target = records.find((r) => r.id === recordId);
                if (target && isRiskAreaRecord(target)) {
                  // Tetap di Perpustakaan Dokumen: buka detail Daftar Area Berisiko.
                  setInspectRiskAreaId(recordId);
                  return;
                }
                setInspectRecordId(recordId);
                setActiveView({ kind: 'module', moduleId });
              }}
              onOpenIncident={(incidentId) => {
                setInspectIncidentId(incidentId);
                setActiveView({ kind: 'module', moduleId: 'k3_pelaporan_insiden' });
              }}
              onOpenModule={(moduleId) => {
                setInspectRecordId(null);
                setActiveView({ kind: 'module', moduleId });
              }}
              onOpenPrintReport={setPrintReport}
              theme={theme}
              onCreateRecord={handleCreateRecord}
              onDeleteRecord={handleDeleteRecord}
              onVerifyRecord={handleVerifyRecord}
              initialInspectRiskAreaId={inspectRiskAreaId}
              onClearInitialInspectRiskArea={() => setInspectRiskAreaId(null)}
            />
          ) : activeView.kind === 'dashboard' || activeView.kind === 'admin_users' ? (
            <AnalyticsDashboard
              user={user}
              theme={theme}
              records={records}
              incidents={incidents}
              aparUnits={aparUnits}
              hydrantUnits={hydrantUnits}
              kotakK3Units={kotakK3Units}
              kotakP3kUnits={kotakP3kUnits}
              eyeWashUnits={eyeWashUnits}
              domesticWaste={domesticWaste}
              onNavigate={navigateView}
              onOpenPrintReport={setPrintReport}
              onQuickReportIncident={() => setIncidentModalOpen(true)}
            />
          ) : activeView.kind === 'verifikator' ? (
            <VerifierWorkspace
              user={user}
              incidents={incidents}
              records={records}
              onVerifyIncident={handleVerifyIncident}
              onVerifyRecord={handleVerifyRecord}
            />
          ) : activeView.kind === 'mobile_ops' ? (
            <MobileFieldOps
              user={user}
              customLogoUrl={customLogoUrl}
              records={records}
              aparUnits={aparUnits}
              hydrantUnits={hydrantUnits}
              kotakK3Units={kotakK3Units}
              kotakP3kUnits={kotakP3kUnits}
              eyeWashUnits={eyeWashUnits}
              spillKitRecords={spillKitRecords}
              initialTab={mobileOpsTab}
              onSubmitIncident={handleSubmitIncident}
              onOpenQuickChecklist={(moduleId, defaultSubCategory, defaultLocation, defaultTitle) =>
                setRecordModalState({
                  open: true,
                  moduleId,
                  defaultSubCategory,
                  defaultLocation,
                  defaultTitle,
                })
              }
              onOpenModule={(moduleId, recordId) => {
                setInspectRecordId(recordId ?? null);
                setActiveView({ kind: 'module', moduleId });
              }}
              onResolveEquipmentQr={handleResolveEquipmentQr}
              onResolvedApar={(unit) => {
                setOpenCardAparId(unit.id);
                setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
              }}
              onResolvedHydrant={(unit) => {
                setOpenCardHydrantId(unit.id);
                setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
              }}
              onResolvedKotakK3={(unit) => {
                setOpenCardKotakK3Id(unit.id);
                setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
              }}
              onResolvedKotakP3k={(unit) => {
                setInitialSafetyTarget({ pillar: 'kotak_p3k', unitId: unit.id });
                setActiveView({ kind: 'module', moduleId: 'k3_keselamatan_kerja' });
              }}
              onResolvedEyeWash={(unit) => {
                setOpenInspectEyeWashId(unit.id);
                setActiveView({ kind: 'module', moduleId: 'ling_inventaris' });
              }}
              onResolvedSpillKit={(rec) => {
                setOpenCardSpillKitId(rec.id);
                setActiveView({ kind: 'module', moduleId: 'ling_inventaris' });
              }}
            />
          ) : activeView.moduleId === 'k3_pelaporan_insiden' ? (
            <IncidentPortal
              user={user}
              token={token}
              theme={theme}
              customLogoUrl={customLogoUrl}
              incidents={incidents}
              initialInspectIncidentId={inspectIncidentId}
              onClearInitialInspect={() => setInspectIncidentId(null)}
              onOpenNewIncident={() => setIncidentModalOpen(true)}
              onDeleteIncident={handleDeleteIncident}
              onVerifyIncident={handleVerifyIncident}
              onK3StartInvestigation={handleK3StartInvestigation}
              onUpdateInvestigationDeadline={handleUpdateInvestigationDeadline}
              onSaveInvestigationFinding={handleSaveInvestigationFinding}
              onUpdateBloodCheck={handleUpdateBloodCheck}
              onCreateInvestigationReport={handleCreateInvestigationReport}
              onHcVerifyInvestigation={handleHcVerifyInvestigation}
              onUpdateIncidentSignature={handleUpdateIncidentSignature}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'k3_keselamatan_kerja' ? (
            <WorkSafetyWorkspace
              user={user}
              theme={theme}
              customLogoUrl={customLogoUrl}
              tenants={tenants}
              kotakP3kUnits={kotakP3kUnits}
              apdInventory={apdInventory}
              records={records}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              initialPillar={initialSafetyTarget?.pillar ?? null}
              initialInspectP3kId={
                initialSafetyTarget?.pillar === 'kotak_p3k'
                  ? initialSafetyTarget.unitId ?? null
                  : null
              }
              onClearInitialSafetyTarget={() => setInitialSafetyTarget(null)}
              onOpenBarcodeScanner={() => setAparScannerOpen(true)}
              onCreateTenant={handleCreateTenant}
              onUpdateTenant={handleUpdateTenant}
              onDeleteTenant={handleDeleteTenant}
              onCreateKotakP3k={handleCreateKotakP3k}
              onUpdateKotakP3k={handleUpdateKotakP3k}
              onSaveKotakP3kInspection={handleSaveKotakP3kInspection}
              onDeleteKotakP3k={handleDeleteKotakP3k}
              onCreateApdItem={handleCreateApdItem}
              onUpdateApdItem={handleUpdateApdItem}
              onDeleteApdItem={handleDeleteApdItem}
              onCreateRecord={handleCreateRecord}
              onDeleteRecord={handleDeleteRecord}
              onUpdateRecord={handleUpdateRecord}
              onAddRecord={(moduleId, defaultSubCategory) =>
                setRecordModalState({ open: true, moduleId, defaultSubCategory })
              }
              onRedirectRiskAreaRecord={(recordId) => {
                setInspectRiskAreaId(recordId);
                setActiveView({ kind: 'documents' });
              }}
              onVerifyRecord={handleVerifyRecord}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'k3_kesehatan_kerja' ? (
            <OccupationalHealthWorkspace
              user={user}
              theme={theme}
              records={records}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              onCreateRecord={handleCreateRecord}
              onUpdateRecord={handleUpdateRecord}
              onDeleteRecord={handleDeleteRecord}
              onNavigateErgonomi={() => {
                setWorkEnvInitialTab('ergonomics');
                navigateView({ kind: 'module', moduleId: 'ling_pengukuran_kerja' });
              }}
              onVerifyRecord={handleVerifyRecord}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'k3_proteksi_kebakaran' ? (
            <FireProtectionWorkspace
              token={token}
              user={user}
              theme={theme}
              customLogoUrl={customLogoUrl}
              aparUnits={aparUnits}
              aparSpareUnits={aparSpareUnits}
              hydrantUnits={hydrantUnits}
              sumatoUnits={sumatoUnits}
              kotakK3Units={kotakK3Units}
              apdInventory={apdInventory}
              fireDrillReports={fireDrillReports}
              records={records}
              initialEditAparId={editAparUnitId}
              onClearInitialEditApar={() => setEditAparUnitId(null)}
              initialCardAparId={openCardAparId}
              onClearInitialCardApar={() => setOpenCardAparId(null)}
              initialCardHydrantId={openCardHydrantId}
              onClearInitialCardHydrant={() => setOpenCardHydrantId(null)}
              initialCardKotakK3Id={openCardKotakK3Id}
              onClearInitialCardKotakK3={() => setOpenCardKotakK3Id(null)}
              initialTanggaDaruratUnitId={openTanggaDaruratUnitId}
              onClearInitialTanggaDarurat={() => setOpenTanggaDaruratUnitId(null)}
              initialEmergencyCallLiftUnitId={openEmergencyCallLiftUnitId}
              onClearInitialEmergencyCallLift={() => setOpenEmergencyCallLiftUnitId(null)}
              onOpenBarcodeScanner={() => setAparScannerOpen(true)}
              onCreateApar={handleCreateApar}
              onUpdateApar={handleUpdateApar}
              onSaveAparInspection={handleSaveAparInspection}
              onDeleteApar={handleDeleteApar}
              onImportApar={handleImportApar}
              onCreateAparSpare={handleCreateAparSpare}
              onUpdateAparSpare={handleUpdateAparSpare}
              onDeleteAparSpare={handleDeleteAparSpare}
              onCreateHydrant={handleCreateHydrant}
              onUpdateHydrant={handleUpdateHydrant}
              onSaveHydrantInspection={handleSaveHydrantInspection}
              onDeleteHydrant={handleDeleteHydrant}
              onImportHydrant={handleImportHydrant}
              onCreateSumato={handleCreateSumato}
              onUpdateSumato={handleUpdateSumato}
              onDeleteSumato={handleDeleteSumato}
              onImportSumato={handleImportSumato}
              onCreateKotakK3={handleCreateKotakK3}
              onUpdateKotakK3={handleUpdateKotakK3}
              onSaveKotakK3Inspection={handleSaveKotakK3Inspection}
              onDeleteKotakK3={handleDeleteKotakK3}
              onCreateApdItem={handleCreateApdItem}
              onUpdateApdItem={handleUpdateApdItem}
              onDeleteApdItem={handleDeleteApdItem}
              onCreateFireDrill={handleCreateFireDrill}
              onUpdateFireDrill={handleUpdateFireDrill}
              onDeleteFireDrill={handleDeleteFireDrill}
              onCreateRecord={handleCreateRecord}
              onUpdateRecord={handleUpdateRecord}
              onDeleteRecord={handleDeleteRecord}
              onAddFireRecord={(moduleId, defaultSubCategory) =>
                setRecordModalState({ open: true, moduleId, defaultSubCategory })
              }
              onVerifyRecord={handleVerifyRecord}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'k3_kedaruratan_bencana' ? (
            <EmergencyDisasterWorkspace
              user={user}
              theme={theme}
              customLogoUrl={customLogoUrl}
              items={evacuationEquipment}
              records={records}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              onCreateItem={handleCreateEvacuationItem}
              onUpdateItem={handleUpdateEvacuationItem}
              onDeleteItem={handleDeleteEvacuationItem}
              onCreateRecord={handleCreateRecord}
              onUpdateRecord={handleUpdateRecord}
              onDeleteRecord={handleDeleteRecord}
              onAddRecord={(moduleId, defaultSubCategory) =>
                setRecordModalState({ open: true, moduleId, defaultSubCategory })
              }
              onVerifyRecord={handleVerifyRecord}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'k3_konstruksi_renovasi' ? (
            <ConstructionRenovationWorkspace
              user={user}
              theme={theme}
              records={records}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              onCreateRecord={handleCreateRecord}
              onUpdateRecord={handleUpdateRecord}
              onDeleteRecord={handleDeleteRecord}
              onVerifyRecord={handleVerifyRecord}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'ling_kdm' ? (
            <KdmWorkspace
              user={user}
              theme={theme}
              records={records}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              onCreateRecord={handleCreateRecord}
              onDeleteRecord={handleDeleteRecord}
              onVerifyRecord={handleVerifyRecord}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'ling_inventaris' ? (
            <InventoryDataWorkspace
              user={user}
              theme={theme}
              records={records}
              eyeWashUnits={eyeWashUnits}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              initialCardSpillKitId={openCardSpillKitId}
              onClearInitialCardSpillKit={() => setOpenCardSpillKitId(null)}
              initialInspectEyeWashId={openInspectEyeWashId}
              onClearInitialEyeWash={() => setOpenInspectEyeWashId(null)}
              onOpenBarcodeScanner={() => setAparScannerOpen(true)}
              onCreateEyeWash={handleCreateEyeWash}
              onUpdateEyeWash={handleUpdateEyeWash}
              onSaveEyeWashInspection={handleSaveEyeWashInspection}
              onDeleteEyeWash={handleDeleteEyeWash}
              onCreateRecord={handleCreateRecord}
              onDeleteRecord={handleDeleteRecord}
              onVerifyRecord={handleVerifyRecord}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'ling_pest_control' ? (
            <PestControlWorkspace
              user={user}
              theme={theme}
              records={records}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              onCreateRecord={handleCreateRecord}
              onDeleteRecord={handleDeleteRecord}
              onVerifyRecord={handleVerifyRecord}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'ling_air_limbah' ? (
            <WaterManagementWorkspace
              user={user}
              theme={theme}
              records={records}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              onCreateRecord={handleCreateRecord}
              onDeleteRecord={handleDeleteRecord}
              onVerifyRecord={handleVerifyRecord}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'ling_pengukuran_kerja' ? (
            <WorkEnvironmentWorkspace
              initialTab={workEnvInitialTab}
              onClearInitialTab={() => setWorkEnvInitialTab(null)}
              user={user}
              theme={theme}
              records={records}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              onCreateRecord={handleCreateRecord}
              onDeleteRecord={handleDeleteRecord}
              onVerifyRecord={handleVerifyRecord}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'ling_limbah_b3' ? (
            <LimbahB3Workspace
              user={user}
              theme={theme}
              customLogoUrl={customLogoUrl}
              records={records}
              b3WasteEntries={b3WasteLogbook}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              onCreateB3Waste={handleCreateB3Waste}
              onUpdateB3Waste={handleUpdateB3Waste}
              onDeleteB3Waste={handleDeleteB3Waste}
              onImportB3Waste={handleImportB3Waste}
              onPickupB3Waste={handlePickupB3Waste}
              onOpenB3TpsScanMode={enterB3TpsScanMode}
              onCreateRecord={handleCreateRecord}
              onDeleteRecord={handleDeleteRecord}
              onVerifyRecord={handleVerifyRecord}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'ling_laporan_lingkungan' ? (
            <EnvReportWorkspace
              user={user}
              theme={theme}
              records={records}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              onCreateRecord={handleCreateRecord}
              onDeleteRecord={handleDeleteRecord}
              onVerifyRecord={handleVerifyRecord}
              onSendReminder={handleSendEnvReportReminder}
              onOpenPrintReport={setPrintReport}
            />
          ) : activeView.moduleId === 'ling_sampah_domestik' ? (
            <DomesticWasteWorkspace
              user={user}
              theme={theme}
              customLogoUrl={customLogoUrl}
              entries={domesticWaste}
              onCreateEntry={handleCreateDomesticWaste}
              onUpdateEntry={handleUpdateDomesticWaste}
              onDeleteEntry={handleDeleteDomesticWaste}
              onImportEntries={handleImportDomesticWaste}
              onOpenPrintReport={setPrintReport}
              onOpenTpsScanMode={enterTpsScanMode}
            />
          ) : (
            <ModuleWorkspace
              key={activeView.moduleId}
              moduleId={activeView.moduleId}
              user={user}
              theme={theme}
              customLogoUrl={customLogoUrl}
              records={records}
              initialInspectRecordId={inspectRecordId}
              onClearInitialInspect={() => setInspectRecordId(null)}
              onAddRecord={(moduleId, defaultSubCategory) =>
                setRecordModalState({ open: true, moduleId, defaultSubCategory })
              }
              onVerifyRecord={handleVerifyRecord}
              onDeleteRecord={handleDeleteRecord}
              onCreateRecord={handleCreateRecord}
              onUpdateRecord={handleUpdateRecord}
              onOpenPrintReport={setPrintReport}
            />
          )}
          </Suspense>
          </div>
        </main>
      </div>

      {/* Mobile Bottom Ergonomic Navigation */}
      <MobileBottomNav
        accessRole={user.accessRole}
        activeView={activeView}
        mobileOpsTab={mobileOpsTab}
        unreadCount={unreadCount}
        onNavigate={navigateView}
        onOpenMobileOpsTab={(tab) => {
          setMobileOpsTab(tab);
          navigateView({ kind: 'mobile_ops' });
        }}
        onOpenNotifications={() => setNotifDrawerOpen(true)}
      />

      {/* Real-Time Notification Drawer */}
      <NotificationCenter
        open={notifDrawerOpen}
        user={user}
        notifications={notifications}
        wsConnected={wsConnected}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        onClose={() => setNotifDrawerOpen(false)}
        onMarkAllRead={handleMarkAllRead}
        onOpenTarget={(moduleId) => {
          if (moduleId) {
            setActiveView({ kind: 'module', moduleId });
          } else {
            setActiveView({ kind: 'module', moduleId: 'k3_pelaporan_insiden' });
          }
        }}
        onUpdateApar={(aparUnitId) => {
          setEditAparUnitId(aparUnitId);
          setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
        }}
      />

      {/* Unified Top-Right Glassmorphism Toast Notification Stack */}
      <GlassToastStack />

      {/* Universal Excel-Style Column Sort & Word Filter Engine for All Data Tables */}
      <GlobalExcelTableFilterHost />

      {/* Modals (dimuat malas saat dibuka) */}
      {incidentModalOpen && (
        <Suspense fallback={null}>
      <IncidentFormModal
        open={incidentModalOpen}
        user={user}
        customLogoUrl={customLogoUrl}
        onClose={() => setIncidentModalOpen(false)}
        onSubmit={handleSubmitIncident}
      />
        </Suspense>
      )}

      {recordModalState.open && (
        <Suspense fallback={null}>
      <RecordFormModal
        open={recordModalState.open}
        moduleId={recordModalState.moduleId}
        defaultSubCategory={recordModalState.defaultSubCategory}
        defaultLocation={recordModalState.defaultLocation}
        defaultTitle={recordModalState.defaultTitle}
        customLogoUrl={customLogoUrl}
        user={user}
        onClose={() => setRecordModalState({ open: false, moduleId: null })}
        onSubmit={handleCreateRecord}
      />
        </Suspense>
      )}

      {profileModalOpen && (
        <Suspense fallback={null}>
      <ProfileModal
        open={profileModalOpen}
        token={token}
        user={user}
        onClose={() => setProfileModalOpen(false)}
        onUpdated={(updatedUser) => setUser(updatedUser)}
      />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <ExportSignatureModal defaultExporterName={user?.name ?? ''} />
      </Suspense>

      {printReport && (
        <Suspense fallback={null}>
      <ReportExportModal
        report={printReport}
        customLogoUrl={customLogoUrl}
        onClose={() => setPrintReport(null)}
      />
        </Suspense>
      )}

      {aparScannerOpen && (
        <Suspense fallback={null}>
      <AparBarcodeScannerModal
        open={aparScannerOpen}
        aparUnits={aparUnits}
        hydrantUnits={hydrantUnits}
        kotakK3Units={kotakK3Units}
        kotakP3kUnits={kotakP3kUnits}
        eyeWashUnits={eyeWashUnits}
        spillKitRecords={spillKitRecords}
        onClose={() => setAparScannerOpen(false)}
        onResolvedUnit={(unit) => {
          setAparScannerOpen(false);
          setOpenCardAparId(unit.id);
          setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
        }}
        onResolvedHydrant={(unit) => {
          setAparScannerOpen(false);
          setOpenCardHydrantId(unit.id);
          setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
        }}
        onResolvedKotakK3={(unit) => {
          setAparScannerOpen(false);
          setOpenCardKotakK3Id(unit.id);
          setActiveView({ kind: 'module', moduleId: 'k3_proteksi_kebakaran' });
        }}
        onResolvedKotakP3k={(unit) => {
          setAparScannerOpen(false);
          setInitialSafetyTarget({ pillar: 'kotak_p3k', unitId: unit.id });
          setActiveView({ kind: 'module', moduleId: 'k3_keselamatan_kerja' });
        }}
        onResolvedEyeWash={(unit) => {
          setAparScannerOpen(false);
          setOpenInspectEyeWashId(unit.id);
          setActiveView({ kind: 'module', moduleId: 'ling_inventaris' });
        }}
        onResolvedSpillKit={(rec) => {
          setAparScannerOpen(false);
          setOpenCardSpillKitId(rec.id);
          setActiveView({ kind: 'module', moduleId: 'ling_inventaris' });
        }}
      />
        </Suspense>
      )}

      {scannedKotakK3Unit && (
        <Suspense fallback={null}>
      <KotakK3InspectionCardModal
        unit={scannedKotakK3Unit}
        user={user}
        onClose={() => setScannedKotakK3Id(null)}
        onSaveInspection={handleSaveKotakK3Inspection}
        onOpenBarcodeLabel={(u) => {
          setScannedKotakK3Id(null);
          setScannedKotakK3QrId(u.id);
        }}
        onExportCard={async (u) => {
          const { buildKotakK3InspectionCardReport } = await import('./utils/exportHelpers');
          setPrintReport(buildKotakK3InspectionCardReport(u, user.name));
        }}
      />
        </Suspense>
      )}

      {scannedKotakK3QrId && (
        <Suspense fallback={null}>
      <KotakK3BarcodeLabelModal
        unit={scannedKotakK3QrId ? kotakK3Units.find((u) => u.id === scannedKotakK3QrId) ?? null : null}
        onClose={() => setScannedKotakK3QrId(null)}
        onOpenInspectionCard={(u) => setScannedKotakK3Id(u.id)}
      />
        </Suspense>
      )}

    </div>
  );
}
