import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Cangkang bersama untuk semua pop-up tanda tangan digital / paraf.
 *
 * Pop-up selalu dirender lewat portal ke <body> agar posisinya menempel
 * pada layar (viewport), bukan pada wadah modal/formulir yang
 * membungkusnya. Tanpa portal, modal bertipe `fixed` di dalam overlay
 * ber-`backdrop-blur` atau bertransformasi akan menempel ke atas konten
 * wadahnya, sehingga pengguna yang sedang berada di bagian bawah
 * halaman harus menggulir ke atas dulu untuk melihat pop-up.
 *
 * Selama pop-up terbuka, gulir halaman di belakang dikunci; sesudah
 * ditutup, posisi gulir dan fokus kembali seperti semula.
 */

let scrollLockCount = 0;
let savedBodyOverflow = '';
let savedScrollY = 0;

function lockBodyScroll() {
  if (scrollLockCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    savedScrollY = window.scrollY;
    document.body.style.overflow = 'hidden';
  }
  scrollLockCount += 1;
}

function unlockBodyScroll() {
  scrollLockCount = Math.max(0, scrollLockCount - 1);
  if (scrollLockCount === 0) {
    document.body.style.overflow = savedBodyOverflow;
    if (Math.abs(window.scrollY - savedScrollY) > 1) {
      window.scrollTo(0, savedScrollY);
    }
  }
}

export interface SignatureModalShellProps {
  open: boolean;
  /** Label aksesibilitas dialog. */
  ariaLabel: string;
  onClose: () => void;
  children: ReactNode;
  /** Lebar maksimum panel; bawaan setara max-w-lg. */
  panelClassName?: string;
}

export function SignatureModalShell({
  open,
  ariaLabel,
  onClose,
  children,
  panelClassName = 'max-w-lg',
}: SignatureModalShellProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedRef = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current = document.activeElement;
    lockBodyScroll();
    const raf = window.requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true });
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKeyDown);
      unlockBodyScroll();
      const prev = previouslyFocusedRef.current;
      if (prev instanceof HTMLElement) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[130] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full ${panelClassName} max-h-[92dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-700 shadow-2xl outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
