/**
 * Lightweight vanilla-JS coordinated entrance animation engine for MHKN HSE Portal.
 * Works identically on desktop AND mobile viewports:
 * - Auto-discovers visual card elements across every page, module, and sub-tab
 *   (in addition to explicitly marked .mhkn-stagger-card widgets).
 * - Sorts visible cards in natural reading order (top-to-bottom, left-to-right)
 *   and reveals them sequentially with a smooth staggered fade-up (75ms rhythm).
 * - Cards below the fold stay primed and glide in sequentially via IntersectionObserver
 *   as the user scrolls.
 * - Coordinates KPI count-ups, circular gauge spin-fills, and Recharts bar/pie entrances.
 * - Honors prefers-reduced-motion and avoids modals, print sheets, tables, and tiny controls.
 */

interface ParsedMetric {
  prefix: string;
  target: number;
  suffix: string;
  decimals: number;
  decimalSep: '.' | ',';
  thousandSep: '.' | ',' | '';
}

const SKIP_ANCESTOR_SELECTOR =
  'table, thead, tbody, tr, td, th, input, textarea, select, code, pre, .print-only-sheet, .barcode-print-portal, [data-no-kpi-anim="true"]';

const SKIP_CARD_ANCESTOR_SELECTOR =
  'table, thead, tbody, tr, td, th, .print-only-sheet, .barcode-print-portal, [role="dialog"], [role="menu"], [role="listbox"], .mhkn-glass-tooltip, .recharts-tooltip-wrapper, .mhkn-view-spinner-overlay, .mhkn-toast-card, [data-no-stagger="true"]';

const AUTO_CARD_SELECTOR = [
  '.mhkn-stagger-card',
  '.ios-glass-card',
  '.ios-glass-modal',
  '.neu-tile',
  'section.rounded-xl',
  'section.rounded-2xl',
  'artikel.rounded-xl',
  'artikel.rounded-2xl',
  'div.rounded-xl.border',
  'div.rounded-2xl.border',
  'div.rounded-\\[20px\\]',
  'div.rounded-2xl.shadow-sm',
  'div.rounded-2xl.shadow-md',
  'div.rounded-2xl.shadow-lg',
  'div.rounded-2xl.bg-gradient-untuk-r',
  'div.rounded-2xl.bg-gradient-untuk-br',
  'div.rounded-xl.bg-gradient-untuk-r',
  'div.rounded-xl.bg-gradient-untuk-br',
  'tombol.rounded-xl.border',
  'tombol.rounded-2xl.border',
  'a.rounded-xl.border',
  'a.rounded-2xl.border',
].join(', ');

export function parseKpiMetricText(raw: string): ParsedMetric | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 28) return null;

  // Skip dates, times, document codes, or ratios with multiple numbers
  if (/[/:]|^\d{4}$|^(INC|INV|APAR|HYD|KK3|P3K|EW|MH)-/i.test(trimmed)) {
    return null;
  }

  const match = trimmed.match(/^([^\d\-+]*)([-+]?\d[\d.,]*)([^\d]*)$/);
  if (!match) return null;

  const [, prefix, numToken, suffix] = match;
  if (/\d/.test(suffix)) return null;

  const dotMatches = numToken.match(/\./g) || [];
  const commaMatches = numToken.match(/,/g) || [];

  let decimalSep: '.' | ',' = '.';
  let thousandSep: '.' | ',' | '' = '';
  let normalized = numToken;

  if (dotMatches.length > 0 && commaMatches.length > 0) {
    const lastDot = numToken.lastIndexOf('.');
    const lastComma = numToken.lastIndexOf(',');
    if (lastComma > lastDot) {
      decimalSep = ',';
      thousandSep = '.';
      normalized = numToken.replace(/\./g, '').replace(',', '.');
    } else {
      decimalSep = '.';
      thousandSep = ',';
      normalized = numToken.replace(/,/g, '');
    }
  } else if (commaMatches.length === 1) {
    const parts = numToken.split(',');
    if (parts[1].length === 3 && parts[0].length <= 3 && !suffix.includes('%')) {
      thousandSep = ',';
      normalized = numToken.replace(/,/g, '');
    } else {
      decimalSep = ',';
      normalized = numToken.replace(',', '.');
    }
  } else if (commaMatches.length > 1) {
    thousandSep = ',';
    normalized = numToken.replace(/,/g, '');
  } else if (dotMatches.length === 1) {
    const parts = numToken.split('.');
    if (parts[1].length === 3 && parts[0].length >= 1 && parts[0].length <= 3 && !suffix.includes('%')) {
      thousandSep = '.';
      normalized = numToken.replace(/\./g, '');
    } else {
      decimalSep = '.';
      normalized = numToken;
    }
  } else if (dotMatches.length > 1) {
    thousandSep = '.';
    normalized = numToken.replace(/\./g, '');
  }

  const target = Number.parseFloat(normalized);
  if (!Number.isFinite(target) || target === 0) return null;

  const decIdx = normalized.indexOf('.');
  const decimals = decIdx >= 0 ? normalized.length - decIdx - 1 : 0;

  return {
    prefix,
    target,
    suffix,
    decimals,
    decimalSep,
    thousandSep,
  };
}

function formatMetricValue(current: number, meta: ParsedMetric): string {
  const fixed = current.toFixed(meta.decimals);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = meta.thousandSep
    ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, meta.thousandSep)
    : intPart;
  const numberStr = decPart !== undefined ? `${formattedInt}${meta.decimalSep}${decPart}` : formattedInt;
  return `${meta.prefix}${numberStr}${meta.suffix}`;
}

/**
 * Finds the numeric text node inside an element, supporting React JSX expressions
 * like `{value}%` where React creates separate text nodes `["92", "%"]`.
 */
function findNumericTextTarget(el: Element): { textNode: Text; parsed: ParsedMetric; finalText: string } | null {
  const directTextNodes: Text[] = [];
  for (let i = 0; i < el.childNodes.length; i++) {
    const node = el.childNodes[i];
    if (node.nodeType === Node.TEXT_NODE && node.nodeValue && node.nodeValue.trim().length > 0) {
      directTextNodes.push(node as Text);
    }
  }
  if (directTextNodes.length === 0) return null;

  for (const node of directTextNodes) {
    const raw = node.nodeValue || '';
    const parsed = parseKpiMetricText(raw);
    if (parsed) {
      return { textNode: node, parsed, finalText: raw };
    }
  }
  return null;
}

function sortByVisualReadingOrder(elements: HTMLElement[]): HTMLElement[] {
  const rects = new Map<HTMLElement, DOMRect>();
  for (const el of elements) {
    rects.set(el, el.getBoundingClientRect());
  }
  return [...elements].sort((a, b) => {
    const ra = rects.get(a)!;
    const rb = rects.get(b)!;
    const rowA = Math.round(ra.top / 28);
    const rowB = Math.round(rb.top / 28);
    if (rowA !== rowB) return rowA - rowB;
    return ra.left - rb.left;
  });
}

function hasCardSurfaceAncestor(el: HTMLElement, root: HTMLElement): { count: number; nearest: HTMLElement | null } {
  let count = 0;
  let nearest: HTMLElement | null = null;
  let curr = el.parentElement;
  while (curr && curr !== root) {
    if (curr.classList.contains('mhkn-stagger-card') || curr.classList.contains('mhkn-fade-up-card')) {
      count += 1;
      if (!nearest) nearest = curr;
    }
    curr = curr.parentElement;
  }
  return { count, nearest };
}

function isEligibleAutoCard(el: HTMLElement, root: HTMLElement): boolean {
  if (el === root) return false;
  if (el.closest(SKIP_CARD_ANCESTOR_SELECTOR)) return false;

  // Never transform fixed/sticky overlays or containers that currently host a fixed modal
  if (
    el.classList.contains('fixed') ||
    el.classList.contains('sticky') ||
    el.closest('.fixed.inset-0') ||
    el.querySelector('.fixed.inset-0')
  ) {
    return false;
  }

  const isExplicit = el.classList.contains('mhkn-stagger-card');
  const rect = el.getBoundingClientRect();

  // Skip detached / display:none elements
  if (rect.width <= 0 || rect.height <= 0) return false;

  if (isExplicit) {
    return true;
  }

  // Filter out tiny pills, filter buttons, badges, and single-line inputs/bars
  if (rect.width < 110 || rect.height < 54) return false;

  // Buttons/links should only auto-animate if they are card-sized tiles (e.g. inside a grid or tall card)
  const tag = el.tagName;
  if ((tag === 'BUTTON' || tag === 'A') && rect.height < 68 && !el.parentElement?.classList.contains('grid')) {
    return false;
  }

  // Prevent over-animating deeply nested boxes inside an already-animated card
  const { count: cardAncestorCount } = hasCardSurfaceAncestor(el, root);
  if (cardAncestorCount >= 2) return false;
  if (cardAncestorCount === 1) {
    // Allow 1 level of nested cards ONLY when they form a sibling grid of sub-cards (e.g. KPI grid inside a section)
    const parent = el.parentElement;
    const isGridTile = Boolean(parent && parent.classList.contains('grid'));
    if (!isGridTile) return false;
  }

  return true;
}

/**
 * Orchestrates synchronized entrance animations inside the active view:
 * 1. Sequential staggered fade-up (75ms rhythm, visual top-to-bottom / left-to-right order)
 *    for ALL cards across dashboards, modules, sub-tabs, and login screen
 * 2. Rotational 360-degree spin + fill (1.05s–1.15s) for circular progress rings & pie/donut charts
 * 3. Vertical bar chart grow-up from bottom (scaleY 0 -> 1, 0.9s, 85ms bar stagger)
 * 4. Smooth KPI number count-up (1.1s ease-out) preserving all formatting & suffixes
 *
 * Mobile-friendly: uses IntersectionObserver so cards/charts below the fold on phone screens
 * fade up sequentially as soon as the user scrolls them into view.
 */
export function runViewEntranceAnimations(root: HTMLElement): () => void {
  if (typeof window === 'undefined') return () => {};

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const rafIds: number[] = [];
  const timeoutIds: number[] = [];
  const activeCountUps: Array<{ textNode: Text; finalText: string }> = [];
  const triggeredElements = new WeakSet<Element>();
  const observedElements = new WeakSet<Element>();

  const DURATION_MS = 1100;
  const STAGGER_STEP_MS = 75;
  const MAX_STAGGER_INDEX = 12;

  const settleCard = (block: HTMLElement) => {
    if (!block.isConnected) return;
    block.classList.remove('mhkn-anim-primed');
    block.classList.add('mhkn-entered');
  };

  const triggerKpiCountUp = (el: Element, delayMs: number) => {
    if (prefersReducedMotion || triggeredElements.has(el)) return;
    const targetInfo = findNumericTextTarget(el);
    if (!targetInfo) return;
    triggeredElements.add(el);

    const { textNode, parsed, finalText } = targetInfo;
    activeCountUps.push({ textNode, finalText });
    textNode.nodeValue = formatMetricValue(0, parsed);

    const timerId = window.setTimeout(() => {
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / DURATION_MS);
        const eased = 1 - Math.pow(1 - progress, 3);
        const currentVal = parsed.target * eased;

        if (progress < 1) {
          textNode.nodeValue = formatMetricValue(currentVal, parsed);
          const id = window.requestAnimationFrame(step);
          rafIds.push(id);
        } else {
          textNode.nodeValue = finalText;
        }
      };

      const id = window.requestAnimationFrame(step);
      rafIds.push(id);
    }, delayMs);

    timeoutIds.push(timerId);
  };

  const activateBlock = (block: HTMLElement, batchIndex: number) => {
    if (block.dataset.mhknEntered === '1') return;
    block.dataset.mhknEntered = '1';

    const isCard =
      block.classList.contains('mhkn-stagger-card') || block.classList.contains('mhkn-fade-up-card');

    if (prefersReducedMotion) {
      if (isCard) {
        settleCard(block);
      }
      return;
    }

    const staggerMs = Math.min(batchIndex, MAX_STAGGER_INDEX) * STAGGER_STEP_MS;
    block.style.setProperty('--mhkn-delay', `${staggerMs}ms`);
    block.classList.remove('mhkn-anim-primed');
    block.classList.add('mhkn-anim-active');

    // Release card fill-mode after entrance settles so hover elevation & fixed child modals work smoothly
    if (isCard) {
      const onAnimEnd = (evt: AnimationEvent) => {
        if (evt.target !== block || evt.animationName !== 'mhknCardStaggerReveal') return;
        block.removeEventListener('animationend', onAnimEnd);
        settleCard(block);
      };
      block.addEventListener('animationend', onAnimEnd);

      const releaseTimer = window.setTimeout(() => {
        block.removeEventListener('animationend', onAnimEnd);
        settleCard(block);
      }, staggerMs + 720);
      timeoutIds.push(releaseTimer);
    }

    // Trigger any KPI count-up inside this block (or the block itself)
    if (block.matches('[data-kpi-count="true"]')) {
      triggerKpiCountUp(block, staggerMs);
    }
    const innerKpis = block.querySelectorAll(
      '[data-kpi-count="true"], .font-mono.font-bold.text-xl, .font-mono.font-bold.text-2xl, .font-mono.font-bold.text-3xl, .font-mono.font-bold.text-lg, .tabular-nums.font-bold.text-xl, .tabular-nums.font-bold.text-2xl, .tabular-nums.font-bold.text-3xl'
    );
    let innerIdx = 0;
    innerKpis.forEach((kpiEl) => {
      if (kpiEl.closest(SKIP_ANCESTOR_SELECTOR)) return;
      triggerKpiCountUp(kpiEl, staggerMs + innerIdx * 65);
      innerIdx += 1;
    });

    // Tag & animate any Recharts bar rectangles inside this block with 80ms stagger
    const barGroups = block.querySelectorAll<SVGElement>('.recharts-bar');
    barGroups.forEach((group, groupIdx) => {
      const bars = group.querySelectorAll<SVGElement>('.recharts-bar-rectangle');
      bars.forEach((bar, barIdx) => {
        const barDelay = staggerMs + Math.min(barIdx, 14) * 80 + groupIdx * 60;
        bar.style.setProperty('--mhkn-bar-delay', `${barDelay}ms`);
        bar.classList.add('mhkn-bar-grow', 'mhkn-anim-active');
      });
    });

    // Tag & animate any Recharts pie charts inside this block (skip if wrapper already spins)
    const pies = block.querySelectorAll<SVGElement>('.recharts-pie');
    pies.forEach((pie, idx) => {
      if (pie.closest('.mhkn-donut-spin')) return;
      pie.style.setProperty('--mhkn-pie-delay', `${staggerMs + idx * 80}ms`);
      pie.classList.add('mhkn-pie-spin', 'mhkn-anim-active');
    });
  };

  // IntersectionObserver so both above-the-fold AND scrolled-into-view cards stagger in reading order
  let io: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        const entering: HTMLElement[] = [];
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const el = entry.target as HTMLElement;
            entering.push(el);
            io?.unobserve(el);
          }
        }
        if (entering.length === 0) return;

        const ordered = sortByVisualReadingOrder(entering);
        ordered.forEach((el, idx) => {
          activateBlock(el, idx);
        });
      },
      { threshold: 0.02, rootMargin: '0px 0px 36px 0px' }
    );
  }

  const registerTargets = () => {
    // 0. If a modal opened inside any currently animating card, settle it immediately so fixed positioning isn't affected
    const animatingWithModal = root.querySelectorAll<HTMLElement>(
      '.mhkn-anim-active:not(.mhkn-entered)'
    );
    animatingWithModal.forEach((el) => {
      if (el.querySelector('.fixed.inset-0')) {
        settleCard(el);
      }
    });

    // 1. Discover all explicit + automatic card elements across the active view
    const rawCardCandidates = root.querySelectorAll<HTMLElement>(AUTO_CARD_SELECTOR);
    const newlyDiscoveredCards: HTMLElement[] = [];

    rawCardCandidates.forEach((el) => {
      if (observedElements.has(el)) return;
      if (!isEligibleAutoCard(el, root)) return;

      if (!el.classList.contains('mhkn-stagger-card')) {
        el.classList.add('mhkn-fade-up-card');
        el.dataset.mhknAutoCard = '1';
      }
      observedElements.add(el);
      newlyDiscoveredCards.push(el);
    });

    // 2. Also include circular gauges, donut wrappers, and chart containers
    const widgetBlocks = root.querySelectorAll<HTMLElement>(
      '[data-circular-ring="true"], .mhkn-donut-spin, .recharts-responsive-container'
    );
    const newlyDiscoveredWidgets: HTMLElement[] = [];
    widgetBlocks.forEach((el) => {
      if (observedElements.has(el) || el.closest(SKIP_ANCESTOR_SELECTOR)) return;
      observedElements.add(el);
      newlyDiscoveredWidgets.push(el);
    });

    const vh = window.innerHeight || 800;
    const immediateCards: HTMLElement[] = [];
    const deferredCards: HTMLElement[] = [];

    for (const el of newlyDiscoveredCards) {
      const rect = el.getBoundingClientRect();
      const inInitialViewport = rect.top < vh * 0.96 && rect.bottom > 0;
      if (inInitialViewport || !io || prefersReducedMotion) {
        immediateCards.push(el);
      } else {
        deferredCards.push(el);
      }
    }

    // Sort immediate cards in natural visual reading order (top-to-bottom, left-to-right)
    const orderedImmediateCards = sortByVisualReadingOrder(immediateCards);
    orderedImmediateCards.forEach((el, idx) => {
      activateBlock(el, idx);
    });

    // Prime below-the-fold cards so they smoothly fade up sequentially when scrolled into view
    deferredCards.forEach((el) => {
      el.classList.add('mhkn-anim-primed');
      io?.observe(el);
    });

    // Activate standalone chart/ring widgets (inheriting parent card delay if nested inside a card)
    let widgetIdx = 0;
    newlyDiscoveredWidgets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      const inInitialViewport = rect.top < vh * 0.98 && rect.bottom > 0;
      if (inInitialViewport || !io || prefersReducedMotion) {
        activateBlock(el, widgetIdx);
        widgetIdx += 1;
      } else {
        el.classList.add('mhkn-anim-primed');
        io.observe(el);
      }
    });

    // 3. Catch any standalone KPI numbers not wrapped inside an animated card or ring
    const standaloneKpis = root.querySelectorAll<HTMLElement>(
      '[data-kpi-count="true"], .font-mono.font-bold.text-xl, .font-mono.font-bold.text-2xl, .font-mono.font-bold.text-3xl, .tabular-nums.font-bold.text-xl, .tabular-nums.font-bold.text-2xl, .tabular-nums.font-bold.text-3xl'
    );
    let standaloneIdx = 0;
    standaloneKpis.forEach((kpiEl) => {
      if (
        triggeredElements.has(kpiEl) ||
        kpiEl.closest(SKIP_ANCESTOR_SELECTOR) ||
        kpiEl.closest('.mhkn-stagger-card, .mhkn-fade-up-card, [data-circular-ring="true"]')
      ) {
        return;
      }
      const rect = kpiEl.getBoundingClientRect();
      if (rect.top < vh * 0.98 && rect.bottom > 0) {
        triggerKpiCountUp(kpiEl, Math.min(standaloneIdx, 10) * STAGGER_STEP_MS);
        standaloneIdx += 1;
      } else if (io && !observedElements.has(kpiEl)) {
        observedElements.add(kpiEl);
        io.observe(kpiEl);
      }
    });

    // 4. Tag any freshly rendered Recharts bars/pies inside already-entered containers
    const enteredBarGroups = root.querySelectorAll<SVGElement>(
      '.mhkn-anim-active .recharts-bar, .recharts-responsive-container.mhkn-anim-active .recharts-bar'
    );
    enteredBarGroups.forEach((group, groupIdx) => {
      const bars = group.querySelectorAll<SVGElement>('.recharts-bar-rectangle');
      bars.forEach((bar, barIdx) => {
        if (bar.classList.contains('mhkn-bar-grow')) return;
        const barDelay = Math.min(barIdx, 14) * 80 + groupIdx * 60;
        bar.style.setProperty('--mhkn-bar-delay', `${barDelay}ms`);
        bar.classList.add('mhkn-bar-grow', 'mhkn-anim-active');
      });
    });

    const enteredPies = root.querySelectorAll<SVGElement>(
      '.mhkn-anim-active .recharts-pie, .recharts-responsive-container.mhkn-anim-active .recharts-pie'
    );
    enteredPies.forEach((pie, idx) => {
      if (pie.classList.contains('mhkn-pie-spin') || pie.closest('.mhkn-donut-spin')) return;
      pie.style.setProperty('--mhkn-pie-delay', `${idx * 80}ms`);
      pie.classList.add('mhkn-pie-spin', 'mhkn-anim-active');
    });
  };

  // Run synchronously on call so newly revealed cards start hidden before first paint (zero flash)
  registerTargets();

  // Keep a lightweight rAF-debounced observer active so sub-tab switches & async charts also fade up sequentially
  let pendingRaf: number | null = null;
  const scheduleRegister = () => {
    if (pendingRaf !== null) return;
    pendingRaf = window.requestAnimationFrame(() => {
      pendingRaf = null;
      registerTargets();
    });
    rafIds.push(pendingRaf);
  };

  const mutationObserver = new MutationObserver((mutations) => {
    // Only re-scan if new element nodes were actually added
    for (const m of mutations) {
      if (m.addedNodes.length > 0) {
        for (let i = 0; i < m.addedNodes.length; i++) {
          if (m.addedNodes[i].nodeType === Node.ELEMENT_NODE) {
            scheduleRegister();
            return;
          }
        }
      }
    }
  });
  mutationObserver.observe(root, { childList: true, subtree: true });

  // Secondary passes for async Recharts ResponsiveContainer SVG renders
  timeoutIds.push(window.setTimeout(registerTargets, 160));
  timeoutIds.push(window.setTimeout(registerTargets, 400));

  return () => {
    mutationObserver.disconnect();
    io?.disconnect();
    timeoutIds.forEach((t) => window.clearTimeout(t));
    rafIds.forEach((id) => window.cancelAnimationFrame(id));
    activeCountUps.forEach(({ textNode, finalText }) => {
      if (textNode.isConnected) {
        textNode.nodeValue = finalText;
      }
    });
  };
}
