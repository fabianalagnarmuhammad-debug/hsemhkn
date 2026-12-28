import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Moon,
  ShieldPlus,
  Sun,
} from 'lucide-react';
import type { SessionUser } from '../types/hse';
import type { ThemeMode } from '../utils/theme';
import { FLOWCHART_BRANCHES, MODULE_CATALOG } from '../data/flowchartCatalog';
import {
  buildDynamicPortalShowcase,
  type PortalShowcasePayload,
} from '../utils/portalShowcase';
import { getLocalStoreSnapshot } from '../utils/localHseApi';
import {
  guestSessionUser,
  sessionUserForAccount,
  startSession,
  verifyAccountPassword,
  type GuestTarget,
} from '../utils/authAccess';
import { runViewEntranceAnimations } from '../utils/viewAnimations';
import { LiveWeatherCard, useLiveWeather } from './LiveWeatherCard';
import { MayapadaLogo } from './MayapadaLogo';

interface LoginScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: (user: SessionUser) => void;
}

function formatLiveIndonesianClock(now: Date): { dayDate: string; timeStr: string } {
  const dayDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(now);
  const timeStr = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(now);
  return { dayDate, timeStr };
}

export function LoginScreen({ theme, onToggleTheme, onAuthenticated }: LoginScreenProps) {
  const [showcase] = useState<PortalShowcasePayload>(() =>
    buildDynamicPortalShowcase(MODULE_CATALOG, FLOWCHART_BRANCHES, getLocalStoreSnapshot())
  );
  const [now, setNow] = useState(() => new Date());
  const {
    weather,
    loading: weatherLoading,
    refreshing: weatherRefreshing,
    refresh: refreshWeather,
  } = useLiveWeather();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [imgError, setImgError] = useState(false);
  const loginRootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const clockTimer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(clockTimer);
  }, []);

  useLayoutEffect(() => {
    const el = loginRootRef.current;
    if (!el) return;
    const cleanup = runViewEntranceAnimations(el);
    return () => cleanup();
  }, []);

  const { dayDate, timeStr } = formatLiveIndonesianClock(now);

  const handleLogin = async () => {
    if (submitting) return;
    setError(null);
    if (!username.trim() || !password) {
      setError('Isi username dan kata sandi terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    try {
      const account = await verifyAccountPassword(username, password);
      if (!account) {
        setError('Username atau kata sandi salah. Periksa kembali, atau hubungi Unit HSE.');
        return;
      }
      startSession({
        username: account.username,
        accessRole: account.accessRole,
        name: account.name,
        loginAt: new Date().toISOString(),
      });
      onAuthenticated(sessionUserForAccount(account));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka ruang kerja HSE.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestEnter = (target: GuestTarget) => {
    if (submitting) return;
    setError(null);
    startSession({
      username: 'tamu',
      accessRole: 'tamu',
      name: 'Tamu',
      guestTarget: target,
      guestModuleId:
        target === 'insiden' ? 'k3_pelaporan_insiden' : 'k3_keselamatan_kerja',
      loginAt: new Date().toISOString(),
    });
    onAuthenticated(guestSessionUser(target));
  };

  return (
    <div
      ref={loginRootRef}
      className="min-h-dvh bg-[#EDF3FA] dark:bg-[#08101C] flex flex-col md:flex-row transition-colors overflow-x-hidden"
    >
      {/* Left Architectural Hospital Showcase in Mayapada Blue & Green */}
      <section className="relative md:w-[48%] lg:w-[50%] xl:w-[52%] md:min-h-dvh bg-[#002E5D] overflow-hidden flex flex-col justify-between gap-5 p-5 pb-8 sm:p-6 sm:pb-9 md:p-7 md:pb-10 lg:p-9 lg:pb-12 xl:p-10 xl:pb-14 shrink-0">
        {/* Background Mayapada Hospital Exterior Photography */}
        {!imgError ? (
          <img
            src="/assets/aistudio/Copy_of_Program_Sustainabiity_Healthcare_6c5993f1.png"
            alt="Gedung Mayapada Hospital Kuningan (MHKN) Jakarta Selatan"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover object-[72%_65%] opacity-48 scale-[1.02]"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#002850] via-[#0054A6] to-[#007B43]" />
        )}

        {/* Layered Luminous Mayapada Blue-to-Emerald Scrim */}
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#002044]/88 via-[#00448A]/76 to-[#00784C]/72"
          aria-hidden="true"
        />

        {/* Subtle Architectural Precision Grid Overlay */}
        <svg
          aria-hidden="true"
          className="absolute inset-0 w-full h-full opacity-[0.09] pointer-events-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="mhkn-arch-grid" width="44" height="44" patternUnits="userSpaceOnUse">
              <path d="M 44 0 L 0 0 0 44" fill="none" stroke="white" strokeWidth="0.75" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#mhkn-arch-grid)" />
        </svg>

        {/* Solid Brand Divider Into Login Panel (desktop: vertical; mobile: horizontal) */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-[#0054A6] via-[#0078C8] to-[#00A651] shadow-[0_2px_10px_rgba(0,120,200,0.35)] pointer-events-none md:inset-x-auto md:inset-y-0 md:right-0 md:h-auto md:w-[3px] md:bg-gradient-to-b md:shadow-[-2px_0_12px_rgba(0,120,200,0.35)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-[3px] h-px bg-white/30 pointer-events-none md:inset-x-auto md:inset-y-0 md:right-[3px] md:h-auto md:w-px"
        />

        {/* Soft Ambient Light Orbs (Brand Green & Sky Blue) */}
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#00A651]/25 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-28 -left-20 w-96 h-96 rounded-full bg-[#0078D4]/30 blur-3xl pointer-events-none"
        />

        {/* Top Bar: Official Logo + Live Indonesian Day/Date/WIB & Upgraded Live Weather Card */}
        <div className="relative z-10 space-y-3">
          <div className="mhkn-stagger-card flex flex-wrap items-center justify-between gap-3">
            <MayapadaLogo
              size="md"
              subtitle="MHKN · Health Safety Environment"
              inverted
              forceWhite
            />
            <div className="text-right text-xs text-sky-100/90 space-y-0.5">
              <p className="inline-flex items-center gap-1.5 font-medium capitalize">
                <Calendar className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>{dayDate}</span>
              </p>
              <p className="font-mono text-[11px] text-emerald-300 tabular-nums">
                {timeStr} WIB
              </p>
            </div>
          </div>

          <div className="mhkn-stagger-card">
            <LiveWeatherCard
              weather={weather}
              loading={weatherLoading}
              refreshing={weatherRefreshing}
              onRefresh={refreshWeather}
              variant="login"
            />
          </div>
        </div>

        {/* Center Operational Showcase */}
        <div className="mhkn-stagger-card relative z-10 max-w-xl my-4 md:my-0 space-y-2.5 lg:space-y-3.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300 tracking-wide">
            <ShieldPlus className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{showcase.eyebrow}</span>
          </div>

          <h1 className="font-display text-xl sm:text-2xl lg:text-3xl xl:text-[2.35rem] font-bold text-white leading-[1.15] text-balance">
            {showcase.headline}
          </h1>
        </div>

        {/* Bottom Operational Scope Pillars — Dynamic Frosted Dark Glass Cards */}
        <div className="relative z-10 pt-3.5 lg:pt-4 border-t border-white/20 text-white">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 lg:gap-4">
            {showcase.pillars.map((pillar) => (
              <div
                key={pillar.id}
                className="mhkn-stagger-card rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-3.5 space-y-1.5 shadow-lg shadow-[#00142D]/20"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-white/95 backdrop-blur-sm p-1.5 flex items-center justify-center shrink-0 shadow-md shadow-[#00142D]/25 ring-1 ring-white/70">
                    <img
                      src={pillar.logoSrc}
                      alt={pillar.logoAlt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain bg-transparent"
                    />
                  </div>
                  <h2 className="text-xs lg:text-[13px] font-semibold text-white leading-snug">
                    {pillar.title}
                  </h2>
                </div>
                <p className="text-[11px] text-sky-100/85 leading-snug">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Right Atmospheric iOS Glassmorphism Direct Entry Panel */}
      <section className="relative flex-1 md:sticky md:top-0 md:h-dvh md:overflow-y-auto flex flex-col justify-between px-5 py-4 sm:px-7 sm:py-5 lg:px-10 lg:py-6 ios-mesh-bg shadow-[0_-18px_40px_-24px_rgba(0,32,68,0.35)] md:shadow-[-24px_0_48px_-28px_rgba(0,32,68,0.35)]">
        <div className="flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Unit Health Safety Environment · MHKN
          </span>
          <div className="inline-flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
              {theme === 'dark' ? 'Gelap' : 'Terang'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="neu-switch cursor-pointer shrink-0"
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
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-6 md:py-0">
          <div className="mhkn-stagger-card ios-glass-modal overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#0054A6] via-[#0078C8] to-[#00A651]" />
            <div className="p-6 sm:p-8 space-y-5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#00A651] dark:text-emerald-400">
                    Health Safety Environment
                  </span>
                  <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                    MHKN
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white leading-snug">
                  Selamat Datang
                </h2>
                <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Masuk dengan akun unit Anda untuk dashboard, pemantauan K3, dan pengelolaan lingkungan Mayapada Hospital Kuningan.
                </p>
              </div>

              {error && (
                <p className="text-xs font-medium text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}

              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleLogin();
                }}
              >
                <div className="space-y-1.5">
                  <label htmlFor="mhkn-username" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Username
                  </label>
                  <input
                    id="mhkn-username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: hse"
                    className="w-full h-12 rounded-[12px] border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#0054A6] focus:ring-2 focus:ring-[#0054A6]/25"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="mhkn-password" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Kata Sandi
                  </label>
                  <input
                    id="mhkn-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Kata sandi akun"
                    className="w-full h-12 rounded-[12px] border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#0054A6] focus:ring-2 focus:ring-[#0054A6]/25"
                  />
                </div>
                <button
                  type="submit"
                  data-specular="true"
                  disabled={submitting}
                  className="w-full h-12 rounded-[12px] neu-btn-primary disabled:opacity-60 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{submitting ? 'Memeriksa...' : 'Masuk'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-700/60 space-y-2.5">
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Tanpa login (Tamu) — hanya mengajukan:
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => handleGuestEnter('insiden')}
                    className="w-full h-11 rounded-[12px] border border-[#0054A6]/40 text-[#0054A6] dark:text-sky-300 font-semibold text-sm cursor-pointer hover:bg-[#EFF6FC] dark:hover:bg-sky-950/40"
                  >
                    Lapor Insiden
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGuestEnter('peminjaman')}
                    className="w-full h-11 rounded-[12px] border border-[#0054A6]/40 text-[#0054A6] dark:text-sky-300 font-semibold text-sm cursor-pointer hover:bg-[#EFF6FC] dark:hover:bg-sky-950/40"
                  >
                    Ajukan Peminjaman APD
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGuestEnter('izin_kerja')}
                    className="w-full h-11 rounded-[12px] border border-[#0054A6]/40 text-[#0054A6] dark:text-sky-300 font-semibold text-sm cursor-pointer hover:bg-[#EFF6FC] dark:hover:bg-sky-950/40"
                  >
                    Ajukan Izin Kerja (Kontraktor)
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Checklist dari barcode di luar aplikasi hanya bisa dilihat. Mengisi checklist
                  dilakukan sesudah login, dengan memindai barcode dari dalam aplikasi.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center shrink-0">
          Mayapada Hospital Kuningan (MHKN) · Jl. H.R. Rasuna Said Kav. C-17, Jakarta Selatan
        </p>
      </section>
    </div>
  );
}
