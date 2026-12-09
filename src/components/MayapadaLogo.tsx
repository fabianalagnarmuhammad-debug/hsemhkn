import { EMBEDDED_MAYAPADA_LOGO_DARK, EMBEDDED_MAYAPADA_LOGO_LIGHT } from '../utils/embeddedAssets';

export const OFFICIAL_MAYAPADA_LOGO_URL = EMBEDDED_MAYAPADA_LOGO_LIGHT;
export const OFFICIAL_MAYAPADA_DARK_LOGO_URL = EMBEDDED_MAYAPADA_LOGO_DARK;

interface MayapadaLogoProps {
  customLogoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  inverted?: boolean;
  forceWhite?: boolean;
  className?: string;
}

export function MayapadaLogo({
  customLogoUrl,
  size = 'md',
  showWordmark = true,
  subtitle = 'HSE',
  inverted = false,
  forceWhite = false,
  className = '',
}: MayapadaLogoProps) {
  const imgHeight =
    size === 'sm'
      ? 'h-8 max-w-[148px]'
      : size === 'lg'
        ? 'h-12 max-w-[210px]'
        : 'h-9 max-w-[172px]';

  const useWhiteLogo = forceWhite || inverted;

  return (
    <div className={`inline-flex flex-col items-start gap-1 min-w-0 ${className}`}>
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

      {showWordmark && subtitle && (
        <p
          className={`text-[11px] font-medium tracking-wide truncate pl-0.5 ${
            inverted ? 'text-sky-100/90' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
