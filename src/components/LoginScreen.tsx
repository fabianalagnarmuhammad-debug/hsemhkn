import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  ShieldPlus,
  Sun,
  UserCheck,
} from 'lucide-react';
import type { SessionUser } from '../types/hse';
import type { ThemeMode } from '../utils/theme';
import { FLOWCHART_BRANCHES, MODULE_CATALOG } from '../data/flowchartCatalog';
import {
  buildDynamicPortalShowcase,
  type PortalShowcasePayload,
} from '../utils/portalShowcase';
import { LiveWeatherCard, useLiveWeather } from './LiveWeatherCard';
import { MayapadaLogo } from './MayapadaLogo';

interface LoginScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: (token: string, user: SessionUser) => void;
}

function formatLiveIndonesianClock(now: Date): { dayDate: string; timeStr: string } {
  const dayDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  const timeStr = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return { dayDate, timeStr };
}

export function LoginScreen({ theme, onToggleTheme, onAuthenticated }: LoginScreenProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [adminInitialized, setAdminInitialized] = useState(true);
  const [showcase, setShowcase] = useState<PortalShowcasePayload>(() =>
    buildDynamicPortalShowcase(MODULE_CATALOG, FLOWCHART_BRANCHES)
  );
  const [now, setNow] = useState(() => new Date());
  const {
    weather,
    loading: weatherLoading,
    refreshing: weatherRefreshing,
    refresh: refreshWeather,
  } = useLiveWeather();

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run Admin setup state
  const [setupName, setSetupName] = useState('Muhammad Fabian Alagnar');
  const [setupEmail, setSetupEmail] = useState('fabianalagnarmuhammad@gmail.com');
  const [setupCode, setSetupCode] = useState('MHKN-HSE-001');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    const clockTimer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(clockTimer);
  }, []);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((data: { adminInitialized?: boolean; portalShowcase?: PortalShowcasePayload }) => {
        setAdminInitialized(Boolean(data.adminInitialized));
        if (data.portalShowcase?.pillars?.length) {
          setShowcase(data.portalShowcase);
        }
      })
      .catch(() => {
        setAdminInitialized(true);
      })
      .finally(() => {
        setStatusLoading(false);
      });
  }, []);

  const { dayDate, timeStr } = formatLiveIndonesianClock(now);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Username dan kata sandi wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Email atau kata sandi tidak sesuai.');
      }
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan koneksi server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!setupName.trim() || !setupEmail.trim()) {
      setError('Nama lengkap dan email Admin wajib diisi.');
      return;
    }
    if (setupPassword.length < 8) {
      setError('Kata sandi Admin utama minimal 8 karakter.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/setup-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: setupName.trim(),
          email: setupEmail.trim(),
          employeeCode: setupCode.trim() || 'MHKN-HSE-001',
          password: setupPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengaktifkan akun Admin.');
      }
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan koneksi server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh md:h-dvh md:overflow-hidden bg-[#EDF3FA] dark:bg-[#08101C] flex flex-col md:flex-row transition-colors overflow-x-hidden">
      {/* Left Architectural Hospital Showcase in Mayapada Blue & Green */}
      <section className="relative md:w-[48%] lg:w-[50%] xl:w-[52%] md:h-full bg-[#002E5D] overflow-hidden flex flex-col justify-between p-5 sm:p-6 md:p-7 lg:p-9 xl:p-10 shrink-0">
        {/* Background Hospital Exterior Photography */}
        {!imgError ? (
          <img
            src="/src/assets/images/mayapada_hospital_exterior_1795744686229.jpg"
            alt="Gedung Mayapada Hospital Kuningan (MHKN) Jakarta Selatan"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35 scale-[1.02]"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#002850] via-[#0054A6] to-[#007B43]" />
        )}

        {/* Layered Luminous Mayapada Blue-to-Emerald Scrim */}
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#002044]/95 via-[#003F7F]/82 to-[#006B47]/78"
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
          <div className="flex flex-wrap items-center justify-between gap-3">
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

          <LiveWeatherCard
            weather={weather}
            loading={weatherLoading}
            refreshing={weatherRefreshing}
            onRefresh={refreshWeather}
            variant="login"
          />
        </div>

        {/* Center Operational Showcase */}
        <div className="relative z-10 max-w-xl my-4 md:my-0 space-y-2.5 lg:space-y-3.5">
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
                className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-3.5 space-y-1.5 shadow-lg shadow-[#00142D]/20"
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

      {/* Right Atmospheric iOS Glassmorphism Auth Panel */}
      <section className="relative flex-1 md:h-full md:overflow-hidden flex flex-col justify-between px-5 py-4 sm:px-7 sm:py-5 lg:px-10 lg:py-6 ios-mesh-bg">
        <div className="flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Portal Internal · Unit Health Safety Environment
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

        <div className="w-full max-w-md mx-auto my-auto py-3 md:py-0">
          {statusLoading ? (
            <div className="space-y-3">
              <div className="h-7 w-44 bg-white/60 dark:bg-slate-800/60 rounded-xl animate-pulse" />
              <div className="h-56 ios-glass-modal animate-pulse" />
            </div>
          ) : !adminInitialized ? (
            <form
              onSubmit={handleSetupAdmin}
              className="ios-glass-modal overflow-hidden"
            >
              <div className="h-1 w-full bg-gradient-to-r from-[#0054A6] via-[#0078C8] to-[#00A651]" />
              <div className="p-6 sm:p-7 space-y-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00A651] dark:text-emerald-400 mb-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Konfigurasi Awal Portal</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white leading-snug">
                    Aktivasi Akun Admin Health Safety Environment
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-snug">
                    Buat akun Admin utama pertama kali untuk mengelola akses portal Health Safety Environment.
                  </p>
                </div>

                {error && (
                  <p className="text-xs font-medium text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}

                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="setup-name"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Nama Lengkap Admin *
                    </label>
                    <input
                      id="setup-name"
                      type="text"
                      required
                      value={setupName}
                      onChange={(e) => setSetupName(e.target.value)}
                      className="w-full h-10 px-3.5 ios-glass-input text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="setup-email"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Email Admin *
                      </label>
                      <input
                        id="setup-email"
                        type="email"
                        required
                        value={setupEmail}
                        onChange={(e) => setSetupEmail(e.target.value)}
                        className="w-full h-10 px-3.5 ios-glass-input text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="setup-code"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Kode Staf
                      </label>
                      <input
                        id="setup-code"
                        type="text"
                        value={setupCode}
                        onChange={(e) => setSetupCode(e.target.value)}
                        className="w-full h-10 px-2.5 ios-glass-input text-sm font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="setup-pass"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Kata Sandi (min. 8) *
                      </label>
                      <input
                        id="setup-pass"
                        type="password"
                        required
                        minLength={8}
                        value={setupPassword}
                        onChange={(e) => setSetupPassword(e.target.value)}
                        placeholder="Kata sandi aman"
                        className="w-full h-10 px-3.5 ios-glass-input text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="setup-confirm"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Konfirmasi Sandi *
                      </label>
                      <input
                        id="setup-confirm"
                        type="password"
                        required
                        minLength={8}
                        value={setupConfirm}
                        onChange={(e) => setSetupConfirm(e.target.value)}
                        placeholder="Ulangi sandi"
                        className="w-full h-10 px-3.5 ios-glass-input text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  data-specular="true"
                  disabled={submitting}
                  className="w-full h-11 rounded-[12px] ios-spring bg-gradient-to-r from-[#0054A6] to-[#006BC2] hover:from-[#004489] hover:to-[#0054A6] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#0054A6]/25 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Mengaktifkan Akun Admin...'
                      : 'Aktifkan & Masuk sebagai Admin'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={handleLogin}
              className="ios-glass-modal overflow-hidden"
            >
              <div className="h-1 w-full bg-gradient-to-r from-[#0054A6] via-[#0078C8] to-[#00A651]" />
              <div className="p-6 sm:p-7 space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#00A651] dark:text-emerald-400">
                      Portal Internal HSE
                    </span>
                    <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                      MHKN
                    </span>
                  </div>
                  <h2 className="font-display text-xl sm:text-[22px] font-bold text-slate-900 dark:text-white leading-snug">
                    Masuk Akun
                  </h2>
                </div>

                {error && (
                  <p className="text-xs font-medium text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Username
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-email"
                        type="text"
                        required
                        autoComplete="username"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Muhammad Fabian Alagnar"
                        className="w-full h-11 pl-10 pr-3.5 ios-glass-input text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-11 pl-10 pr-10 ios-glass-input text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  data-specular="true"
                  disabled={submitting}
                  className="w-full h-11 rounded-[12px] neu-btn-primary disabled:opacity-60 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>
                    {submitting ? 'Memverifikasi...' : 'Masuk'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="pt-3 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  <span>Akses Aktif</span>
                  <span className="text-[#0054A6] dark:text-sky-400">
                    Admin HSE (Akun Tunggal)
                  </span>
                </div>
              </div>
            </form>
          )}
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center shrink-0">
          Mayapada Hospital Kuningan (MHKN) · Jl. H.R. Rasuna Said Kav. C-17, Jakarta Selatan
        </p>
      </section>
    </div>
  );
}
