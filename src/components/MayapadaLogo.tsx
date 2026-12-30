import { EMBEDDED_MAYAPADA_LOGO_DARK, EMBEDDED_MAYAPADA_LOGO_LIGHT } from '../utils/embeddedAssets';

export const OFFICIAL_MAYAPADA_LOGO_URL = EMBEDDED_MAYAPADA_LOGO_LIGHT;
export const OFFICIAL_MAYAPADA_DARK_LOGO_URL = EMBEDDED_MAYAPADA_LOGO_DARK;

interface MayapadaLogoProps {
  customLogoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  hospitalTitle?: string;
  subtitle?: string;
  inverted?: boolean;
  forceWhite?: boolean;
  className?: string;
}

export function MayapadaLogo({
  customLogoUrl,
  size = 'md',
  showWordmark = true,
  hospitalTitle,
  subtitle = 'Health, Safety, and Environment',
  inverted = false,
  forceWhite = false,
  className = '',
}: MayapadaLogoProps) {
  const imgHeight =
    size === 'sm'
      ? 'h-8 max-w-[148px]'
      : size === 'lg'
        ? 'h-12 max-w-[min(210px,100%)]'
        : 'h-9 max-w-[172px]';

  const useWhiteLogo = forceWhite || inverted;

  return (
    <div className={`inline-flex flex-col items-start gap-0.5 min-w-0 max-w-full ${className}`}>
      <div className="inline-flex items-center bg-transparent shrink-0">
        {useWhiteLogo ? (
          <img
            src={customLogoUrl || OFFICIAL_MAYAPADA_DARK_LOGO_URL}
            alt="Logo Mayapada Hospital Kuningan (MHKN)"
            referrerPolicy="no-referrer"
            className={`${imgHeight} w-auto object-contain block ${
              customLogoUrl ? 'brightness-0 invert' : ''
            }`}
          />
        ) : customLogoUrl ? (
          <img
            src={customLogoUrl}
            alt="Logo Mayapada Hospital Kuningan (MHKN)"
            referrerPolicy="no-referrer"
            className={`${imgHeight} w-auto object-contain block dark:brightness-0 dark:invert`}
          />
        ) : (
          <>
            <img
              src={OFFICIAL_MAYAPADA_LOGO_URL}
              alt="Logo Mayapada Hospital Kuningan (MHKN)"
              referrerPolicy="no-referrer"
              className={`${imgHeight} w-auto object-contain block dark:hidden`}
            />
            <img
              src={OFFICIAL_MAYAPADA_DARK_LOGO_URL}
              alt="Logo Mayapada Hospital Kuningan (MHKN)"
              referrerPolicy="no-referrer"
              className={`${imgHeight} w-auto object-contain hidden dark:block`}
            />
          </>
        )}
      </div>

      {showWordmark && hospitalTitle && (
        <p
          className={`mt-1 text-[11.5px] font-bold tracking-tight leading-snug pl-0.5 ${
            inverted ? 'text-white' : 'text-[#003F7D] dark:text-sky-100'
          }`}
        >
          {hospitalTitle}
        </p>
      )}

      {showWordmark && subtitle && (
        <p
          className={`text-[10.5px] font-semibold tracking-tight leading-snug pl-0.5 break-words ${
            inverted ? 'text-sky-100/90' : 'text-[#0054A6] dark:text-sky-300'
          }`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
