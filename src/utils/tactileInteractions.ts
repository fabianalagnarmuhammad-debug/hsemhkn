/**
 * Lightweight global iOS-inspired tactile interaction controller:
 * 1. Pointer-origin glass specular highlight on primary action buttons.
 * 2. Spring pop feedback on checkboxes, theme switches, and segmented filter tabs.
 * 3. Non-blocking animated SVG checkmark pop-in inside triggering submit/save buttons
 *    whenever a save/checklist/incident/archive operation succeeds.
 */

let installed = false;
let lastSaveButton: WeakRef<HTMLButtonElement> | null = null;
let lastSaveButtonAt = 0;

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function isPrimarySpecularButton(btn: HTMLButtonElement): boolean {
  if (btn.disabled) return false;
  if (btn.dataset.specular === 'true') return true;
  if (btn.dataset.specular === 'false') return false;
  if (btn.type === 'submit') return true;

  const cls = btn.className || '';
  if (
    cls.includes('neu-btn-primary') ||
    cls.includes('neu-btn-emerald') ||
    cls.includes('bg-[#0054A6]') ||
    cls.includes('bg-[#00A651]') ||
    cls.includes('bg-emerald-600') ||
    cls.includes('bg-sky-600') ||
    cls.includes('bg-blue-600') ||
    cls.includes('from-[#0054A6]') ||
    cls.includes('from-[#00A651]')
  ) {
    return true;
  }

  const label = (btn.getAttribute('aria-label') || btn.textContent || '').toLowerCase();
  return /\b(login|masuk|simpan|kirim|scan|export|ekspor|unggah|cetak|unduh|verifikasi|terbitkan)\b/.test(
    label
  );
}

function isDarkTextLightSurface(btn: HTMLButtonElement): boolean {
  const cls = btn.className || '';
  return (
    !cls.includes('text-white') &&
    !cls.includes('neu-btn-primary') &&
    !cls.includes('neu-btn-emerald') &&
    !cls.includes('bg-[#0054A6]') &&
    !cls.includes('bg-[#00A651]') &&
    !cls.includes('bg-emerald-600') &&
    !cls.includes('bg-sky-600') &&
    !cls.includes('bg-blue-600') &&
    !cls.includes('from-[#0054A6]')
  );
}

function isSaveActionButton(btn: HTMLButtonElement): boolean {
  if (btn.type === 'submit') return true;
  const label = (btn.getAttribute('aria-label') || btn.textContent || '').toLowerCase();
  return /\b(simpan|kirim|catat|unggah|terbitkan|verifikasi|setujui|selesai|impor|save|submit)\b/.test(
    label
  );
}

function ensureRelativeHost(el: HTMLElement): void {
  if (!el.classList.contains('mhkn-specular-host')) {
    el.classList.add('mhkn-specular-host');
  }
  const computed = window.getComputedStyle(el).position;
  if (computed === 'static') {
    el.style.position = 'relative';
  }
}

function spawnSpecularRipple(btn: HTMLButtonElement, clientX: number, clientY: number): void {
  if (prefersReducedMotion()) return;
  const rect = btn.getBoundingClientRect();
  if (rect.width < 12 || rect.height < 12) return;

  ensureRelativeHost(btn);

  const x = clientX > 0 ? clientX - rect.left : rect.width / 2;
  const y = clientY > 0 ? clientY - rect.top : rect.height / 2;
  const size = Math.max(rect.width, rect.height) * 2.15;

  const ripple = document.createElement('span');
  ripple.className = isDarkTextLightSurface(btn)
    ? 'mhkn-specular-ripple mhkn-specular-ripple-light'
    : 'mhkn-specular-ripple';
  ripple.setAttribute('aria-hidden', 'true');
  ripple.style.setProperty('--ripple-x', `${x}px`);
  ripple.style.setProperty('--ripple-y', `${y}px`);
  ripple.style.setProperty('--ripple-size', `${size}px`);

  btn.appendChild(ripple);
  window.setTimeout(() => {
    ripple.remove();
  }, 560);
}

function triggerTransientClass(el: Element | null, className: string, durationMs = 320): void {
  if (!el || prefersReducedMotion()) return;
  el.classList.remove(className);
  // Force reflow so rapid consecutive toggles re-trigger spring pop cleanly
  void (el as HTMLElement).offsetWidth;
  el.classList.add(className);
  window.setTimeout(() => {
    el.classList.remove(className);
  }, durationMs);
}

function showButtonSaveCheckmark(btn: HTMLButtonElement): void {
  if (!btn.isConnected) return;
  const rect = btn.getBoundingClientRect();
  // Skip tiny icon-only buttons or detached/hidden elements
  if (rect.width < 48 || rect.height < 26) return;
  // Avoid stacking duplicate overlays
  if (btn.querySelector('.mhkn-btn-save-check')) return;

  ensureRelativeHost(btn);

  const overlay = document.createElement('span');
  overlay.className = 'mhkn-btn-save-check';
  overlay.setAttribute('aria-hidden', 'true');

  const compact = rect.width < 120;
  overlay.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 shrink-0 mhkn-check-svg" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="9.5" class="mhkn-check-ring" opacity="0.45"></circle>
      <path d="M7.8 12.4l2.8 2.8 5.6-6.2" class="mhkn-check-path"></path>
    </svg>
    ${compact ? '' : '<span>Tersimpan</span>'}
  `;

  btn.appendChild(overlay);

  window.setTimeout(() => {
    overlay.classList.add('mhkn-btn-save-check-exit');
    window.setTimeout(() => {
      overlay.remove();
    }, 240);
  }, 1350);
}

export function triggerSaveSuccessButtonFeedback(): void {
  if (!lastSaveButton) return;
  if (Date.now() - lastSaveButtonAt > 15_000) return;
  const btn = lastSaveButton.deref();
  if (!btn) return;
  lastSaveButton = null;
  showButtonSaveCheckmark(btn);
}

export function installTactileInteractions(): void {
  if (typeof window === 'undefined' || installed) return;
  installed = true;

  // 1. Pointer-origin glass specular highlight + remember save/submit button
  document.addEventListener(
    'pointerdown',
    (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const btn = target.closest('button') as HTMLButtonElement | null;
      if (!btn || btn.disabled) return;

      if (isPrimarySpecularButton(btn)) {
        spawnSpecularRipple(btn, e.clientX, e.clientY);
      }

      if (isSaveActionButton(btn)) {
        lastSaveButton = new WeakRef(btn);
        lastSaveButtonAt = Date.now();
      }
    },
    { passive: true, capture: true }
  );

  // 2. Spring pop for theme switches & segmented filter tabs
  document.addEventListener(
    'click',
    (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const switchBtn = target.closest('[role="switch"]') as HTMLElement | null;
      if (switchBtn) {
        const thumb = switchBtn.querySelector('.neu-switch-thumb');
        triggerTransientClass(thumb, 'mhkn-switch-pop', 340);
        return;
      }

      const tabBtn = target.closest('[role="tab"]') as HTMLElement | null;
      if (tabBtn) {
        triggerTransientClass(tabBtn, 'mhkn-tab-pop', 300);
        return;
      }

      // Also catch segmented filter pill buttons (e.g. checklist/workspace filter bars)
      const btn = target.closest('button') as HTMLButtonElement | null;
      if (
        btn &&
        !btn.disabled &&
        (btn.getAttribute('aria-pressed') !== null ||
          btn.closest('.neu-segment-track') !== null ||
          btn.closest('[role="tablist"]') !== null)
      ) {
        triggerTransientClass(btn, 'mhkn-tab-pop', 300);
      }
    },
    { passive: true }
  );

  // 3. Spring pop for inspection checklist checkboxes & radios when toggled on
  document.addEventListener(
    'change',
    (e: Event) => {
      const target = e.target as HTMLInputElement | null;
      if (!target || target.tagName !== 'INPUT') return;
      if ((target.type === 'checkbox' || target.type === 'radio') && target.checked) {
        triggerTransientClass(target, 'mhkn-spring-pop', 320);
      }
    },
    { passive: true }
  );

  // 4. Listen for data-save success events emitted by toastBus
  window.addEventListener('mhkn:save-success', () => {
    triggerSaveSuccessButtonFeedback();
  });
}
