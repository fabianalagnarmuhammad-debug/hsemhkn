import { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  MapPin,
  Moon,
  RefreshCw,
  Sun,
  Thermometer,
  Umbrella,
  Wind,
} from 'lucide-react';

export type WeatherIconKey =
  | 'clear_day'
  | 'clear_night'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'thunderstorm';

export interface LiveWeatherInfo {
  available: boolean;
  location?: string;
  source?: string;
  temperatureC?: number;
  feelsLikeC?: number | null;
  humidity?: number | null;
  windKmh?: number | null;
  tempMaxC?: number | null;
  tempMinC?: number | null;
  rainChancePct?: number | null;
  weatherCode?: number;
  condition?: string;
  icon?: WeatherIconKey;
  isDay?: boolean;
  updatedAt?: string;
}

let cachedClientWeather: { fetchedAt: number; data: LiveWeatherInfo } | null = null;
const CLIENT_CACHE_TTL_MS = 2 * 60 * 1000;

const OPEN_METEO_MHKN_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=-6.2244&longitude=106.8327&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FJakarta&forecast_days=1';

function mapWmoWeatherCode(code: number, isDay: boolean): { condition: string; icon: WeatherIconKey } {
  if (code === 0) return { condition: isDay ? 'Cerah' : 'Cerah Malam', icon: isDay ? 'clear_day' : 'clear_night' };
  if (code === 1) return { condition: 'Cerah Berawan', icon: isDay ? 'partly_cloudy' : 'clear_night' };
  if (code === 2) return { condition: 'Berawan Sebagian', icon: 'partly_cloudy' };
  if (code === 3) return { condition: 'Berawan', icon: 'cloudy' };
  if (code === 45 || code === 48) return { condition: 'Berkabut', icon: 'fog' };
  if (code >= 51 && code <= 57) return { condition: 'Gerimis', icon: 'drizzle' };
  if (code >= 61 && code <= 67) return { condition: code >= 65 ? 'Hujan Lebat' : 'Hujan', icon: 'rain' };
  if (code >= 80 && code <= 82) return { condition: code === 82 ? 'Hujan Deras' : 'Hujan Ringan', icon: 'rain' };
  if (code >= 95 && code <= 99) return { condition: 'Badai Petir', icon: 'thunderstorm' };
  return { condition: 'Berawan', icon: 'cloudy' };
}

export function useLiveWeather(): {
  weather: LiveWeatherInfo | null;
  loading: boolean;
  refreshing: boolean;
  refresh: () => void;
} {
  const [weather, setWeather] = useState<LiveWeatherInfo | null>(() =>
    cachedClientWeather?.data?.available ? cachedClientWeather.data : null
  );
  const [loading, setLoading] = useState<boolean>(() => !cachedClientWeather);
  const [refreshing, setRefreshing] = useState(false);

  const fetchWeather = useCallback(async (force = false) => {
    if (
      !force &&
      cachedClientWeather &&
      Date.now() - cachedClientWeather.fetchedAt < CLIENT_CACHE_TTL_MS
    ) {
      setWeather(cachedClientWeather.data.available ? cachedClientWeather.data : null);
      setLoading(false);
      return;
    }

    if (force) setRefreshing(true);
    try {
      const res = await fetch(OPEN_METEO_MHKN_URL, { cache: 'no-store' });
      if (!res.ok) return;
      const raw = (await res.json()) as {
        current?: {
          temperature_2m?: number;
          apparent_temperature?: number;
          relative_humidity_2m?: number;
          weather_code?: number;
          wind_speed_10m?: number;
          is_day?: number;
        };
        daily?: {
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          precipitation_probability_max?: number[];
        };
      };
      const cur = raw.current;
      if (cur && typeof cur.temperature_2m === 'number') {
        const isDay = cur.is_day !== 0;
        const code = typeof cur.weather_code === 'number' ? cur.weather_code : 2;
        const mapped = mapWmoWeatherCode(code, isDay);
        const data: LiveWeatherInfo = {
          available: true,
          location: 'Kuningan, Jakarta Selatan',
          source: 'Open-Meteo',
          temperatureC: Math.round(cur.temperature_2m),
          feelsLikeC:
            typeof cur.apparent_temperature === 'number'
              ? Math.round(cur.apparent_temperature)
              : null,
          humidity:
            typeof cur.relative_humidity_2m === 'number'
              ? Math.round(cur.relative_humidity_2m)
              : null,
          windKmh:
            typeof cur.wind_speed_10m === 'number' ? Math.round(cur.wind_speed_10m) : null,
          tempMaxC:
            typeof raw.daily?.temperature_2m_max?.[0] === 'number'
              ? Math.round(raw.daily.temperature_2m_max[0])
              : null,
          tempMinC:
            typeof raw.daily?.temperature_2m_min?.[0] === 'number'
              ? Math.round(raw.daily.temperature_2m_min[0])
              : null,
          rainChancePct:
            typeof raw.daily?.precipitation_probability_max?.[0] === 'number'
              ? Math.round(raw.daily.precipitation_probability_max[0])
              : null,
          weatherCode: code,
          condition: mapped.condition,
          icon: mapped.icon,
          isDay,
          updatedAt: new Date().toISOString(),
        };
        cachedClientWeather = { fetchedAt: Date.now(), data };
        setWeather(data);
      }
    } catch {
      // Keep previous cached reading if temporarily unreachable
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchWeather(false);
    const timer = window.setInterval(() => {
      void fetchWeather(true);
    }, 3 * 60_000);
    return () => {
      window.clearInterval(timer);
    };
  }, [fetchWeather]);

  const refresh = useCallback(() => {
    void fetchWeather(true);
  }, [fetchWeather]);

  return { weather, loading, refreshing, refresh };
}

function getWeatherAtmosphere(icon?: WeatherIconKey): {
  medallionBg: string;
  iconColor: string;
  stripTint: string;
} {
  switch (icon) {
    case 'clear_day':
      return {
        medallionBg: 'bg-gradient-to-br from-amber-400/30 to-orange-400/20 border-amber-300/35',
        iconColor: 'text-amber-300',
        stripTint: 'from-amber-400/12 via-white/8 to-sky-400/8',
      };
    case 'clear_night':
      return {
        medallionBg: 'bg-gradient-to-br from-indigo-400/30 to-sky-400/20 border-indigo-300/35',
        iconColor: 'text-sky-200',
        stripTint: 'from-indigo-400/14 via-white/8 to-sky-400/8',
      };
    case 'partly_cloudy':
      return {
        medallionBg: 'bg-gradient-to-br from-amber-300/25 to-sky-400/25 border-sky-200/35',
        iconColor: 'text-amber-200',
        stripTint: 'from-sky-300/12 via-white/8 to-emerald-400/8',
      };
    case 'rain':
    case 'drizzle':
      return {
        medallionBg: 'bg-gradient-to-br from-sky-400/30 to-cyan-500/20 border-sky-300/35',
        iconColor: 'text-sky-300',
        stripTint: 'from-sky-500/16 via-white/8 to-cyan-400/10',
      };
    case 'thunderstorm':
      return {
        medallionBg: 'bg-gradient-to-br from-amber-400/30 to-indigo-500/25 border-amber-300/40',
        iconColor: 'text-amber-300',
        stripTint: 'from-amber-500/16 via-indigo-500/12 to-white/6',
      };
    case 'fog':
      return {
        medallionBg: 'bg-gradient-to-br from-slate-300/25 to-sky-300/20 border-white/30',
        iconColor: 'text-sky-100',
        stripTint: 'from-slate-300/12 via-white/8 to-sky-300/8',
      };
    default:
      return {
        medallionBg: 'bg-gradient-to-br from-sky-300/25 to-white/15 border-white/25',
        iconColor: 'text-sky-200',
        stripTint: 'from-sky-300/12 via-white/8 to-emerald-300/8',
      };
  }
}

function WeatherGlyph({ icon, className }: { icon?: WeatherIconKey; className: string }) {
  switch (icon) {
    case 'clear_day':
      return <Sun className={className} />;
    case 'clear_night':
      return <Moon className={className} />;
    case 'partly_cloudy':
      return <CloudSun className={className} />;
    case 'fog':
      return <CloudFog className={className} />;
    case 'drizzle':
      return <CloudDrizzle className={className} />;
    case 'rain':
      return <CloudRain className={className} />;
    case 'thunderstorm':
      return <CloudLightning className={className} />;
    default:
      return <Cloud className={className} />;
  }
}

function formatUpdatedWib(iso?: string): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  const hhmm = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(parsed);
  return `${hhmm} WIB`;
}

interface LiveWeatherCardProps {
  weather: LiveWeatherInfo | null;
  loading?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  variant: 'login' | 'dashboard';
}

export function LiveWeatherCard({
  weather,
  loading = false,
  refreshing = false,
  onRefresh,
  variant,
}: LiveWeatherCardProps) {
  if (loading && !weather) {
    if (variant === 'login') {
      return (
        <div
          aria-hidden="true"
          className="mhkn-skeleton h-[68px] w-full sm:w-[310px] rounded-2xl border border-white/15 opacity-45"
        />
      );
    }
    return (
      <div
        aria-hidden="true"
        className="mt-5 pt-4 border-t border-white/15 flex items-center justify-between gap-4"
      >
        <div className="mhkn-skeleton h-11 w-64 rounded-xl opacity-35" />
        <div className="hidden md:block mhkn-skeleton h-8 w-80 rounded-xl opacity-35" />
      </div>
    );
  }

  if (!weather?.available || typeof weather.temperatureC !== 'number') {
    return null;
  }

  const atmosphere = getWeatherAtmosphere(weather.icon);
  const locationLabel = weather.location || 'Karet Kuningan, Jakarta Selatan';
  const sourceLabel = weather.source || 'BMKG';
  const updatedWib = formatUpdatedWib(weather.updatedAt);

  if (variant === 'login') {
    return (
      <div
        aria-label={`Cuaca saat ini di ${locationLabel}: ${weather.temperatureC} derajat Celsius, ${weather.condition}`}
        className={`rounded-2xl bg-gradient-to-r ${atmosphere.stripTint} backdrop-blur-md border border-white/20 px-3.5 py-2.5 shadow-lg shadow-[#00142D]/20 text-white`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl border ${atmosphere.medallionBg} flex items-center justify-center shrink-0`}
            >
              <WeatherGlyph icon={weather.icon} className={`w-5 h-5 ${atmosphere.iconColor}`} />
            </div>

            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xl font-bold tabular-nums leading-none text-white">
                  {weather.temperatureC}°C
                </span>
                <span className="text-xs font-semibold text-sky-50 truncate">
                  {weather.condition}
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1 text-[11px] text-sky-100/80 truncate">
                <MapPin className="w-3 h-3 text-emerald-300 shrink-0" />
                <span className="truncate">{locationLabel}</span>
                <span aria-hidden="true" className="text-white/35">
                  ·
                </span>
                <span className="shrink-0 font-medium text-emerald-200/90">{sourceLabel}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex flex-col items-end text-[11px] text-sky-100/85 font-mono tabular-nums leading-snug">
              <div className="flex items-center gap-2">
                {weather.feelsLikeC != null && <span>Terasa {weather.feelsLikeC}°</span>}
                {weather.feelsLikeC != null && weather.humidity != null && (
                  <span aria-hidden="true" className="text-white/35">
                    ·
                  </span>
                )}
                {weather.humidity != null && (
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-sky-300" />
                    {weather.humidity}%
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-sky-200/80 mt-0.5">
                {weather.windKmh != null && (
                  <span className="inline-flex items-center gap-1">
                    <Wind className="w-3 h-3 text-emerald-300" />
                    {weather.windKmh} km/j
                  </span>
                )}
                {weather.windKmh != null && weather.rainChancePct != null && (
                  <span aria-hidden="true" className="text-white/35">
                    ·
                  </span>
                )}
                {weather.rainChancePct != null && (
                  <span className="inline-flex items-center gap-1">
                    <Umbrella className="w-3 h-3 text-sky-300" />
                    {weather.rainChancePct}%
                  </span>
                )}
              </div>
            </div>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                title={
                  updatedWib
                    ? `Perbarui cuaca waktu nyata (terakhir ${updatedWib})`
                    : 'Perbarui cuaca waktu nyata'
                }
                aria-label="Perbarui cuaca waktu nyata"
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-sky-100 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Compact telemetry line on narrow mobile screens */}
        <div className="mt-2 pt-2 border-t border-white/15 flex sm:hidden flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-sky-100/85 font-mono tabular-nums">
          {weather.feelsLikeC != null && <span>Terasa {weather.feelsLikeC}°C</span>}
          {weather.humidity != null && <span>· Lembap {weather.humidity}%</span>}
          {weather.windKmh != null && <span>· Angin {weather.windKmh} km/j</span>}
        </div>
      </div>
    );
  }

  // Dashboard variant: sleek full-width atmospheric bar integrated inside the Executive Hero Banner
  return (
    <div
      aria-label={`Cuaca terkini ${locationLabel}: ${weather.temperatureC} derajat Celsius, ${weather.condition}`}
      className="relative mt-5 pt-4 border-t border-white/15"
    >
      <div
        className={`rounded-xl bg-gradient-to-r ${atmosphere.stripTint} backdrop-blur-sm border border-white/15 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5`}
      >
        {/* Primary Current Condition & Temperature */}
        <div className="flex items-center gap-3.5 shrink-0">
          <div
            className={`w-11 h-11 rounded-xl border ${atmosphere.medallionBg} flex items-center justify-center shrink-0`}
          >
            <WeatherGlyph icon={weather.icon} className={`w-6 h-6 ${atmosphere.iconColor}`} />
          </div>

          <div>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="font-mono text-2xl font-bold tabular-nums leading-none text-white">
                {weather.temperatureC}°C
              </span>
              <span className="text-sm font-semibold text-white">{weather.condition}</span>
              {weather.tempMinC != null && weather.tempMaxC != null && (
                <span className="font-mono text-xs text-sky-100/80 tabular-nums">
                  ({weather.tempMinC}° / {weather.tempMaxC}°)
                </span>
              )}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-sky-100/85">
              <MapPin className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>{locationLabel}</span>
              <span aria-hidden="true" className="text-white/35">
                ·
              </span>
              <span className="font-medium text-emerald-200/95">{sourceLabel}</span>
              {updatedWib && (
                <>
                  <span aria-hidden="true" className="text-white/35">
                    ·
                  </span>
                  <span className="font-mono text-[11px] text-sky-100/75 tabular-nums">
                    {updatedWib}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Clean Unboxed Atmospheric Metrics + Live Refresh Button */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-x-5 gap-y-1.5 text-xs text-sky-50/90 lg:border-l lg:border-white/15 lg:pl-5">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            {weather.feelsLikeC != null && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Thermometer className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="text-sky-100/75">Terasa</span>
                <span className="font-mono font-semibold tabular-nums">{weather.feelsLikeC}°C</span>
              </span>
            )}
            {weather.humidity != null && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Droplets className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="text-sky-100/75">Kelembapan</span>
                <span className="font-mono font-semibold tabular-nums">{weather.humidity}%</span>
              </span>
            )}
            {weather.windKmh != null && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Wind className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span className="text-sky-100/75">Angin</span>
                <span className="font-mono font-semibold tabular-nums">{weather.windKmh} km/j</span>
              </span>
            )}
            {weather.rainChancePct != null && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Umbrella className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                <span className="text-sky-100/75">Peluang Hujan</span>
                <span className="font-mono font-semibold tabular-nums">
                  {weather.rainChancePct}%
                </span>
              </span>
            )}
          </div>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              title="Perbarui cuaca waktu nyata sekarang"
              aria-label="Perbarui cuaca waktu nyata sekarang"
              className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-sky-100 hover:text-white transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
