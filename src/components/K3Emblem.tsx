interface K3EmblemProps {
  className?: string;
  white?: boolean;
}

/**
 * Official K3 (Keselamatan & Kesehatan Kerja) logo using the transparent PNG asset
 * so all previews, forms, and printed reports match the portal branding consistently.
 */
export function K3Emblem({ className = 'w-11 h-11', white = false }: K3EmblemProps) {
  return (
    <img
      src="/assets/logo-k3-transparent.png"
      alt="Logo K3 (Keselamatan dan Kesehatan Kerja)"
      referrerPolicy="no-referrer"
      className={`${className} object-contain bg-transparent ${white ? 'brightness-0 invert' : ''}`}
    />
  );
}
