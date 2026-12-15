import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const PRINT_ACTIVE_CLASS = 'barcode-print-portal-active';
const PRINT_PAGE_STYLE_ID = 'barcode-print-page-rules';

let activePortalCount = 0;

function ensureBarcodePageStyle() {
  if (typeof document === 'undefined') return;
  if (!document.getElementById(PRINT_PAGE_STYLE_ID)) {
    const style = document.createElement('style');
    style.id = PRINT_PAGE_STYLE_ID;
    style.textContent = `@media print { @page { size: A4 portrait; margin: 0 !important; } }`;
    document.head.appendChild(style);
  }
  document.documentElement.classList.add(PRINT_ACTIVE_CLASS);
  document.body.classList.add(PRINT_ACTIVE_CLASS);
}

function releaseBarcodePageStyle() {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.remove(PRINT_ACTIVE_CLASS);
  document.body.classList.remove(PRINT_ACTIVE_CLASS);
  const existing = document.getElementById(PRINT_PAGE_STYLE_ID);
  if (existing) {
    existing.remove();
  }
}

interface BarcodePrintPortalProps {
  active: boolean;
  children: ReactNode;
}

/**
 * Mounts printable barcode pages directly under document.body (outside #root and modal
 * backdrop-blur/overflow wrappers) so both the Print button and Ctrl+P produce an exact,
 * edge-aligned A4 portrait sheet with zero clipping and zero blank continuation pages.
 */
export function BarcodePrintPortal({ active, children }: BarcodePrintPortalProps) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!active || typeof document === 'undefined') {
      setHost(null);
      return;
    }

    const container = document.createElement('div');
    container.className = 'barcode-print-portal';
    container.setAttribute('aria-hidden', 'true');
    document.body.appendChild(container);

    activePortalCount += 1;
    ensureBarcodePageStyle();
    setHost(container);

    return () => {
      container.remove();
      setHost(null);
      activePortalCount = Math.max(0, activePortalCount - 1);
      if (activePortalCount === 0) {
        releaseBarcodePageStyle();
      }
    };
  }, [active]);

  if (!active || !host) return null;
  return createPortal(children, host);
}
