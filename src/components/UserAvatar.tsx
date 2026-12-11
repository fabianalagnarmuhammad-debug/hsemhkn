import { useState } from 'react';

interface UserAvatarProps {
  name: string;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function getInitials(name: string): string {
  const cleaned = name
    .replace(/\b(dr\.|Ns\.|Ir\.|H\.|Hj\.)\s*/gi, '')
    .split(',')[0]
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function UserAvatar({ name, avatarUrl, size = 'md', className = '' }: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-16 h-16 text-lg'
        : 'w-9 h-9 text-xs';

  const effectiveAvatarUrl =
    avatarUrl && avatarUrl !== '/assets/logo-k3-transparent.png' ? avatarUrl : undefined;

  if (effectiveAvatarUrl && !imgFailed) {
    return (
      <img
        src={effectiveAvatarUrl}
        alt={`Foto profil ${name}`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dims} rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={`Avatar profil ${name}`}
      title={name}
      className={`${dims} rounded-full bg-gradient-to-br from-[#0054A6] via-[#0078C8] to-[#00A651] text-white flex items-center justify-center shrink-0 select-none overflow-hidden ring-2 ring-white/80 dark:ring-slate-800 shadow-xs ${className}`}
    >
      <svg
        viewBox="0 0 40 40"
        className="w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="20" cy="14.5" r="6.5" fill="white" fillOpacity="0.95" />
        <path
          d="M7.5 35.5C8.6 28.6 13.7 24.5 20 24.5C26.3 24.5 31.4 28.6 32.5 35.5"
          fill="white"
          fillOpacity="0.92"
        />
      </svg>
    </div>
  );
}
