/**
 * Lightweight vanilla-JS coordinated entrance animation engine for MHKN HSE Portal.
 * Works identically on desktop AND mobile viewports:
 * - Elements currently visible in viewport animate immediately right after the 450ms spinner.
 * - Elements below the fold (common on mobile phones) stay primed and trigger smoothly
 *   the moment they scroll into view via IntersectionObserver, with 85ms staggered timing.
 * - Handles React's split JSX text nodes (e.g. `{value}%` -> ["92", "%"]) cleanly.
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
  'table, thead, tbody, tr, td, th, input, textarea, select, code, pre, .print-only-sheet, [data-no-kpi-anim="true"]';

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

  // Prefer the direct text node that contains the numeric token
  for (const node of directTextNodes) {
    const raw = node.nodeValue || '';
    const parsed = parseKpiMetricText(raw);
    if (parsed) {
      return { textNode: node, parsed, finalText: raw };
    }
  }
  return null;
}

/**
 * Orchestrates synchronized post-spinner entrance animations inside the active view:
 * 1. Staggered reveal (85ms) for KPI cards & chart widgets
 * 2. Rotational 360-degree spin + fill (1.05s–1.15s) for circular progress rings & pie/donut charts
 * 3. Vertical bar chart grow-up from bottom (scaleY 0 -> 1, 0.9s, 85ms bar stagger)
 * 4. Smooth KPI number count-up (1.1s ease-out) preserving all formatting & suffixes
 *
 * Mobile-friendly: uses IntersectionObserver so charts/KPIs below the fold on phone screens
 * animate smoothly as soon as the user scrolls them into view!
 */
export function runViewEntranceAnimations(root: HTMLElement): () => void {
  if (typeof window === 'undefined') return () => {};

  const rafIds: number[] = [];
  const timeoutIds: number[] = [];
  const activeCountUps: Array<{ textNode: Text; finalText: string }> = [];
  const triggeredElements = new WeakSet<Element>();
  const observedElements = new WeakSet<Element>();

  const DURATION_MS = 1100;

  const triggerKpiCountUp = (el: Element, delayMs: number) => {
    if (triggeredElements.has(el)) return;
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
        // Smooth cubic ease-out curve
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

    const staggerMs = Math.min(batchIndex, 10) * 85;
    block.style.setProperty('--mhkn-delay', `${staggerMs}ms`);
    block.classList.remove('mhkn-anim-primed');
    block.classList.add('mhkn-anim-active');

    // Release stagger card fill-mode after entrance settles so 3px hover elevation works smoothly
    if (block.classList.contains('mhkn-stagger-card')) {
      const releaseTimer = window.setTimeout(() => {
        if (block.isConnected) {
          block.classList.add('mhkn-entered');
        }
      }, staggerMs + 600);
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
      triggerKpiCountUp(kpiEl, staggerMs + innerIdx * 70);
      innerIdx += 1;
    });

    // Tag & animate any Recharts bar rectangles inside this block with 85ms stagger
    const barGroups = block.querySelectorAll<SVGElement>('.recharts-bar');
    barGroups.forEach((group, groupIdx) => {
      const bars = group.querySelectorAll<SVGElement>('.recharts-bar-rectangle');
      bars.forEach((bar, barIdx) => {
        const barDelay = staggerMs + Math.min(barIdx, 14) * 85 + groupIdx * 60;
        bar.style.setProperty('--mhkn-bar-delay', `${barDelay}ms`);
        bar.classList.add('mhkn-bar-grow', 'mhkn-anim-active');
      });
    });

    // Tag & animate any Recharts pie charts inside this block (skip if wrapper already spins)
    const pies = block.querySelectorAll<SVGElement>('.recharts-pie');
    pies.forEach((pie, idx) => {
      if (pie.closest('.mhkn-donut-spin')) return;
      pie.style.setProperty('--mhkn-pie-delay', `${staggerMs + idx * 85}ms`);
      pie.classList.add('mhkn-pie-spin', 'mhkn-anim-active');
    });
  };

  // IntersectionObserver so both above-the-fold AND mobile scrolled-into-view widgets animate
  let io: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        let visibleIdx = 0;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const el = entry.target as HTMLElement;
            activateBlock(el, visibleIdx);
            visibleIdx += 1;
            io?.unobserve(el);
          }
        }
      },
      { threshold: 0.01, rootMargin: '0px 0px 40px 0px' }
    );
  }

  const registerTargets = () => {
    // 1. Register animatable cards, circular gauges, donut wrappers, and chart containers
    const blocks = root.querySelectorAll<HTMLElement>(
      '.mhkn-stagger-card, [data-circular-ring="true"], .mhkn-donut-spin, .recharts-responsive-container'
    );

    let immediateIdx = 0;
    const vh = window.innerHeight || 800;

    blocks.forEach((el) => {
      if (observedElements.has(el) || el.closest(SKIP_ANCESTOR_SELECTOR)) return;
      observedElements.add(el);

      const rect = el.getBoundingClientRect();
      const inInitialViewport = rect.top < vh * 0.98 && rect.bottom > 0;

      if (inInitialViewport || !io) {
        activateBlock(el, immediateIdx);
        immediateIdx += 1;
      } else {
        el.classList.add('mhkn-anim-primed');
        io.observe(el);
      }
    });

    // 2. Catch any standalone KPI numbers in other modules not wrapped inside .mhkn-stagger-card
    const standaloneKpis = root.querySelectorAll<HTMLElement>(
      '[data-kpi-count="true"], .font-mono.font-bold.text-xl, .font-mono.font-bold.text-2xl, .font-mono.font-bold.text-3xl, .tabular-nums.font-bold.text-xl, .tabular-nums.font-bold.text-2xl, .tabular-nums.font-bold.text-3xl'
    );
    let standaloneIdx = 0;
    standaloneKpis.forEach((kpiEl) => {
      if (
        triggeredElements.has(kpiEl) ||
        kpiEl.closest(SKIP_ANCESTOR_SELECTOR) ||
        kpiEl.closest('.mhkn-stagger-card, [data-circular-ring="true"]')
      ) {
        return;
      }
      const rect = kpiEl.getBoundingClientRect();
      if (rect.top < vh * 0.98 && rect.bottom > 0) {
        triggerKpiCountUp(kpiEl, Math.min(standaloneIdx, 10) * 85);
        standaloneIdx += 1;
      } else if (io && !observedElements.has(kpiEl)) {
        observedElements.add(kpiEl);
        io.observe(kpiEl);
      }
    });

    // 3. Also tag any freshly rendered Recharts bars inside already-entered containers
    const enteredBarGroups = root.querySelectorAll<SVGElement>(
      '.mhkn-anim-active .recharts-bar, .recharts-responsive-container.mhkn-anim-active .recharts-bar'
    );
    enteredBarGroups.forEach((group, groupIdx) => {
      const bars = group.querySelectorAll<SVGElement>('.recharts-bar-rectangle');
      bars.forEach((bar, barIdx) => {
        if (bar.classList.contains('mhkn-bar-grow')) return;
        const barDelay = Math.min(barIdx, 14) * 85 + groupIdx * 60;
        bar.style.setProperty('--mhkn-bar-delay', `${barDelay}ms`);
        bar.classList.add('mhkn-bar-grow', 'mhkn-anim-active');
      });
    });

    const enteredPies = root.querySelectorAll<SVGElement>(
      '.mhkn-anim-active .recharts-pie, .recharts-responsive-container.mhkn-anim-active .recharts-pie'
    );
    enteredPies.forEach((pie, idx) => {
      if (pie.classList.contains('mhkn-pie-spin') || pie.closest('.mhkn-donut-spin')) return;
      pie.style.setProperty('--mhkn-pie-delay', `${idx * 85}ms`);
      pie.classList.add('mhkn-pie-spin', 'mhkn-anim-active');
    });
  };

  // Run immediately + watch briefly for async Recharts ResponsiveContainer SVG renders
  registerTargets();

  const mutationObserver = new MutationObserver(() => {
    registerTargets();
  });
  mutationObserver.observe(root, { childList: true, subtree: true });

  // Second pass at 160ms & 380ms to guarantee Recharts SVG paths mounted after layout measurement
  timeoutIds.push(window.setTimeout(registerTargets, 160));
  timeoutIds.push(window.setTimeout(registerTargets, 380));
  timeoutIds.push(window.setTimeout(() => mutationObserver.disconnect(), 1600));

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
