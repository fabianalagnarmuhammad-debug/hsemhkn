import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownAZ,
  ArrowUpZA,
  Check,
  Filter,
  FilterX,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';

type SortDirection = 'asc' | 'desc';
type TextMatchMode = 'contains' | 'starts_with' | 'exact';

interface ColumnFilterConfig {
  word: string;
  matchMode: TextMatchMode;
  selectedValues: Set<string> | null;
}

interface TableFilterState {
  sort: { colIndex: number; dir: SortDirection } | null;
  filters: Map<number, ColumnFilterConfig>;
  visibleCount: number;
  totalCount: number;
}

interface ActiveDropdownState {
  table: HTMLTableElement;
  th: HTMLTableCellElement;
  colIndex: number;
  columnLabel: string;
  anchorRect: DOMRect;
  uniqueValues: { value: string; count: number }[];
}

const EXCLUDED_HEADER_LABELS = new Set([
  '',
  'aksi',
  'action',
  'actions',
  'edit',
  'hapus',
  'delete',
  's',
  'ttd',
  'paraf',
  'pilih',
  'select',
  'b',
  'r',
  'v',
  'x',
  'qr',
  'barcode',
  'opsi',
]);

const INDONESIAN_MONTH_INDEX: Record<string, number> = {
  jan: 0,
  januari: 0,
  feb: 1,
  februari: 1,
  mar: 2,
  maret: 2,
  apr: 3,
  april: 3,
  mei: 4,
  may: 4,
  jun: 5,
  juni: 5,
  jul: 6,
  juli: 6,
  agu: 7,
  agt: 7,
  agustus: 7,
  aug: 7,
  sep: 8,
  sept: 8,
  september: 8,
  okt: 9,
  oct: 9,
  oktober: 9,
  nov: 10,
  november: 10,
  des: 11,
  dec: 11,
  desember: 11,
};

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function getCleanHeaderText(th: HTMLTableCellElement): string {
  const clone = th.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[data-excel-filter-ui="true"]').forEach((el) => el.remove());
  return normalizeWhitespace(clone.textContent || '');
}

function isLetterIndexHeader(text: string): boolean {
  return /^\(\s*[A-Z]{1,2}\s*\)$/.test(text);
}

function isSummaryOrSpecialRow(tr: HTMLTableRowElement): boolean {
  const cells = Array.from(tr.children).filter(
    (el): el is HTMLTableCellElement => el.tagName === 'TD' || el.tagName === 'TH'
  );
  if (cells.length === 0) return true;

  // Single cell spanning multiple columns -> empty state or expanded detail row
  if (cells.length === 1 && cells[0].colSpan > 1) return true;

  // Explicit summary row markers
  const rowText = normalizeWhitespace(tr.textContent || '').toLowerCase();
  if (
    cells.some((c) => c.colSpan > 1) &&
    (rowText.includes('total') ||
      rowText.includes('jumlah') ||
      rowText.includes('subtotal') ||
      rowText.includes('rata-rata'))
  ) {
    return true;
  }
  if (/^(total|jumlah|subtotal|rata-rata)\b/i.test(rowText)) {
    return true;
  }

  return false;
}

function isExpandedDetailRow(tr: HTMLTableRowElement): boolean {
  const cells = Array.from(tr.children).filter(
    (el): el is HTMLTableCellElement => el.tagName === 'TD' || el.tagName === 'TH'
  );
  return cells.length === 1 && cells[0].colSpan >= 2;
}

function getRowCellTextAtVisualCol(tr: HTMLTableRowElement, targetCol: number): string {
  const cells = Array.from(tr.children).filter(
    (el): el is HTMLTableCellElement => el.tagName === 'TD' || el.tagName === 'TH'
  );
  let colCursor = 0;
  for (const cell of cells) {
    const span = Math.max(1, cell.colSpan || 1);
    if (targetCol >= colCursor && targetCol < colCursor + span) {
      const txt = normalizeWhitespace(cell.innerText || cell.textContent || '');
      return txt || '(Kosong)';
    }
    colCursor += span;
  }
  return '(Kosong)';
}

function parseSortableDate(value: string): number | null {
  const v = value.trim();
  // YYYY-MM-DD
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v);
  if (iso) {
    const t = Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(t) ? null : t;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/.exec(v);
  if (dmy) {
    const yr = Number(dmy[3]) < 100 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
    const t = Date.UTC(yr, Number(dmy[2]) - 1, Number(dmy[1]));
    return Number.isNaN(t) ? null : t;
  }
  // DD-Des-26 or 14 Des 2026 or 01-Dec-26
  const dMonY = /^(\d{1,2})[\s/-]+([A-Za-z]+)[\s/-]+(\d{2,4})/.exec(v);
  if (dMonY) {
    const month = INDONESIAN_MONTH_INDEX[dMonY[2].toLowerCase()];
    if (month !== undefined) {
      const yr = Number(dMonY[3]) < 100 ? 2000 + Number(dMonY[3]) : Number(dMonY[3]);
      const t = Date.UTC(yr, month, Number(dMonY[1]));
      return Number.isNaN(t) ? null : t;
    }
  }
  return null;
}

function parseSortableNumber(value: string): number | null {
  const cleaned = value
    .replace(/\b(kg|gr|g|mg|ml|l|liter|m3|m³|pcs|unit|buah|set|botol|deligen|tabung|jam|hari|bulan|tahun|rp)\b/gi, '')
    .replace(/%/g, '')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '(kosong)') return null;

  // Indonesian decimal (e.g., 10,21) vs thousands (e.g., 1.418,94)
  if (/^-?\d{1,3}(\.\d{3})*(,\d+)?$/.test(cleaned)) {
    const num = Number(cleaned.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(num) ? num : null;
  }
  if (/^-?\d+(,\d+)$/.test(cleaned)) {
    const num = Number(cleaned.replace(',', '.'));
    return Number.isFinite(num) ? num : null;
  }
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

function compareExcelValues(a: string, b: string, dir: SortDirection): number {
  const mult = dir === 'asc' ? 1 : -1;
  const aEmpty = a === '(Kosong)' || a === '-' || a === '';
  const bEmpty = b === '(Kosong)' || b === '-' || b === '';
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  const dateA = parseSortableDate(a);
  const dateB = parseSortableDate(b);
  if (dateA !== null && dateB !== null) {
    return (dateA - dateB) * mult;
  }

  const numA = parseSortableNumber(a);
  const numB = parseSortableNumber(b);
  if (numA !== null && numB !== null) {
    return (numA - numB) * mult;
  }

  return a.localeCompare(b, 'id-ID', { numeric: true, sensitivity: 'base' }) * mult;
}

function matchesWordFilter(cellValue: string, word: string, mode: TextMatchMode): boolean {
  const query = normalizeWhitespace(word).toLowerCase();
  if (!query) return true;
  const target = cellValue.toLowerCase();

  if (mode === 'exact') {
    return target === query;
  }
  if (mode === 'starts_with') {
    return target.startsWith(query);
  }
  // Default 'contains': Excel-style word matching — every typed word must appear in the cell
  const tokens = query.split(' ').filter(Boolean);
  return tokens.every((token) => target.includes(token));
}

function isTableEligible(table: HTMLTableElement): boolean {
  if (table.closest('.print-only-sheet')) return false;
  if (table.dataset.noExcelFilter === 'true') return false;
  if (table.closest('[data-no-excel-filter="true"]')) return false;

  const thead = table.querySelector(':scope > thead');
  const tbody = table.querySelector(':scope > tbody');
  if (!thead || !tbody) return false;

  // Skip editable multi-input data entry forms (e.g. TPS Daily Multi-Floor Input Grid)
  if (tbody.querySelector('input:not([type="checkbox"]), select, textarea')) return false;

  const headerCells = thead.querySelectorAll('th');
  if (headerCells.length < 2) return false;

  return true;
}

/**
 * Computes the visual column index of every <th> in <thead>, handling rowSpan and colSpan accurately.
 * Returns leaf <th> elements that should receive an Excel filter button.
 */
function resolveFilterableHeaders(
  table: HTMLTableElement
): Array<{ th: HTMLTableCellElement; colIndex: number; label: string }> {
  const thead = table.querySelector(':scope > thead');
  if (!thead) return [];

  const rows = Array.from(thead.querySelectorAll(':scope > tr'));
  if (rows.length === 0) return [];

  const grid: Array<Array<HTMLTableCellElement | null>> = [];
  const placements: Array<{
    th: HTMLTableCellElement;
    row: number;
    col: number;
    rowSpan: number;
    colSpan: number;
    text: string;
  }> = [];

  rows.forEach((tr, rowIdx) => {
    if (!grid[rowIdx]) grid[rowIdx] = [];
    let colIdx = 0;
    const cells = Array.from(tr.children).filter(
      (el): el is HTMLTableCellElement => el.tagName === 'TH' || el.tagName === 'TD'
    );

    cells.forEach((cell) => {
      while (grid[rowIdx][colIdx]) colIdx += 1;
      const rSpan = Math.max(1, cell.rowSpan || 1);
      const cSpan = Math.max(1, cell.colSpan || 1);

      for (let r = rowIdx; r < rowIdx + rSpan; r += 1) {
        if (!grid[r]) grid[r] = [];
        for (let c = colIdx; c < colIdx + cSpan; c += 1) {
          grid[r][c] = cell;
        }
      }

      if (cell.tagName === 'TH') {
        placements.push({
          th: cell,
          row: rowIdx,
          col: colIdx,
          rowSpan: rSpan,
          colSpan: cSpan,
          text: getCleanHeaderText(cell),
        });
      }

      colIdx += cSpan;
    });
  });

  // Check if the final header row is purely letter-code labels like (A), (B), (C)...
  const lastRowIdx = rows.length - 1;
  const lastRowCells = placements.filter((p) => p.row === lastRowIdx);
  const lastRowIsCodeRow =
    rows.length > 1 &&
    lastRowCells.length > 0 &&
    lastRowCells.every((p) => p.text === '' || isLetterIndexHeader(p.text));

  const effectiveBottomRow = lastRowIsCodeRow ? lastRowIdx - 1 : lastRowIdx;

  // For each visual column, pick the bottom-most single-column <th> that sits at or spans across effectiveBottomRow
  const byCol = new Map<number, { th: HTMLTableCellElement; colIndex: number; label: string }>();

  for (const p of placements) {
    if (p.colSpan !== 1) continue;
    const reachesBottom = p.row + p.rowSpan - 1 >= effectiveBottomRow && p.row <= effectiveBottomRow;
    if (!reachesBottom) continue;

    const cleanLower = p.text.toLowerCase();
    if (EXCLUDED_HEADER_LABELS.has(cleanLower)) continue;
    if (p.text.length <= 1) continue;
    if (isLetterIndexHeader(p.text)) continue;

    byCol.set(p.col, {
      th: p.th,
      colIndex: p.col,
      label: p.text,
    });
  }

  return Array.from(byCol.values());
}

/**
 * Groups tbody rows into logical records (a primary row + any immediately following expanded detail row).
 */
function getLogicalRowGroups(tbody: HTMLTableSectionElement): {
  dataGroups: Array<{ primary: HTMLTableRowElement; companions: HTMLTableRowElement[] }>;
  footerRows: HTMLTableRowElement[];
} {
  const rows = Array.from(tbody.querySelectorAll(':scope > tr')) as HTMLTableRowElement[];
  const dataGroups: Array<{ primary: HTMLTableRowElement; companions: HTMLTableRowElement[] }> = [];
  const footerRows: HTMLTableRowElement[] = [];

  for (let i = 0; i < rows.length; i += 1) {
    const tr = rows[i];

    // If previous group exists and this row is an expanded detail sub-row, attach as companion
    if (dataGroups.length > 0 && isExpandedDetailRow(tr) && !isSummaryOrSpecialRow(tr)) {
      dataGroups[dataGroups.length - 1].companions.push(tr);
      continue;
    }

    if (isSummaryOrSpecialRow(tr)) {
      // Distinguish single-cell expanded detail panels (which appear right after a data row and don't say "belum ada" / "total")
      const txt = normalizeWhitespace(tr.textContent || '').toLowerCase();
      if (
        dataGroups.length > 0 &&
        isExpandedDetailRow(tr) &&
        !txt.includes('belum ada') &&
        !txt.includes('tidak ada') &&
        !txt.includes('tidak ditemukan') &&
        !txt.includes('total')
      ) {
        dataGroups[dataGroups.length - 1].companions.push(tr);
      } else {
        footerRows.push(tr);
      }
      continue;
    }

    dataGroups.push({ primary: tr, companions: [] });
  }

  return { dataGroups, footerRows };
}

export function GlobalExcelTableFilterHost() {
  const statesRef = useRef<WeakMap<HTMLTableElement, TableFilterState>>(new WeakMap());
  const trackedTablesRef = useRef<Set<HTMLTableElement>>(new Set());
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<MutationObserver | null>(null);
  const isApplyingRef = useRef(false);

  const [activeDropdown, setActiveDropdown] = useState<ActiveDropdownState | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [matchMode, setMatchMode] = useState<TextMatchMode>('contains');
  const [draftSelected, setDraftSelected] = useState<Set<string>>(new Set());
  const [draftUseValueSet, setDraftUseValueSet] = useState(false);

  // Trigger re-render of floating active-filter status bar
  const [statusSnapshot, setStatusSnapshot] = useState<{
    activeTables: number;
    activeFilterCols: number;
    activeSorts: number;
    visibleRows: number;
    totalRows: number;
  }>({
    activeTables: 0,
    activeFilterCols: 0,
    activeSorts: 0,
    visibleRows: 0,
    totalRows: 0,
  });

  const refreshStatusSnapshot = useCallback(() => {
    let activeTables = 0;
    let activeFilterCols = 0;
    let activeSorts = 0;
    let visibleRows = 0;
    let totalRows = 0;

    for (const table of Array.from(trackedTablesRef.current)) {
      if (!table.isConnected) {
        trackedTablesRef.current.delete(table);
        continue;
      }
      const st = statesRef.current.get(table);
      if (!st) continue;
      const hasFilters = st.filters.size > 0;
      const hasSort = st.sort !== null;
      if (hasFilters || hasSort) {
        activeTables += 1;
        activeFilterCols += st.filters.size;
        if (hasSort) activeSorts += 1;
        visibleRows += st.visibleCount;
        totalRows += st.totalCount;
      }
    }

    setStatusSnapshot((prev) => {
      if (
        prev.activeTables === activeTables &&
        prev.activeFilterCols === activeFilterCols &&
        prev.activeSorts === activeSorts &&
        prev.visibleRows === visibleRows &&
        prev.totalRows === totalRows
      ) {
        return prev;
      }
      return {
        activeTables,
        activeFilterCols,
        activeSorts,
        visibleRows,
        totalRows,
      };
    });
  }, []);

  const updateHeaderButtonVisuals = useCallback((table: HTMLTableElement) => {
    const state = statesRef.current.get(table);
    const buttons = table.querySelectorAll<HTMLButtonElement>(
      ':scope > thead button[data-excel-filter-btn="true"]'
    );

    buttons.forEach((btn) => {
      const colIdx = Number(btn.dataset.excelColIndex ?? '-1');
      const isFiltered = Boolean(state?.filters.has(colIdx));
      const sortDir = state?.sort?.colIndex === colIdx ? state.sort.dir : null;

      btn.dataset.excelFiltered = isFiltered ? 'true' : 'false';
      btn.dataset.excelSort = sortDir || '';

      if (isFiltered && sortDir) {
        btn.title = `Filter aktif & Urut ${sortDir === 'asc' ? 'A→Z' : 'Z→A'} (Klik untuk ubah)`;
      } else if (isFiltered) {
        btn.title = 'Filter kolom aktif (Klik untuk ubah)';
      } else if (sortDir) {
        btn.title = `Urut ${sortDir === 'asc' ? 'A→Z' : 'Z→A'} (Klik untuk ubah)`;
      } else {
        btn.title = 'Sort & Filter kolom seperti Excel';
      }

      // Render crisp tiny SVG state indicator inside the injected trigger
      if (isFiltered) {
        btn.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>`;
      } else if (sortDir === 'asc') {
        btn.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>`;
      } else if (sortDir === 'desc') {
        btn.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
      } else {
        btn.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
      }
    });
  }, []);

  const applyTableState = useCallback(
    (table: HTMLTableElement) => {
      const tbody = table.querySelector(':scope > tbody') as HTMLTableSectionElement | null;
      if (!tbody) return;

      let state = statesRef.current.get(table);
      if (!state) {
        state = { sort: null, filters: new Map(), visibleCount: 0, totalCount: 0 };
        statesRef.current.set(table, state);
      }

      const { dataGroups, footerRows } = getLogicalRowGroups(tbody);

      // Stamp original row order indices once so reset restores exact source ordering
      const hasMergedRowSpan = Array.from(tbody.querySelectorAll(':scope > tr > td[rowspan], :scope > tr > th[rowspan]')).some(
        (cell) => Number(cell.getAttribute('rowspan') || '1') > 1
      );

      dataGroups.forEach((group, idx) => {
        if (!group.primary.dataset.excelOrigIdx) {
          group.primary.dataset.excelOrigIdx = String(idx);
        }
      });

      const applyRowOrderSafely = (orderedRows: HTMLTableRowElement[]) => {
        const currentRows = Array.from(tbody.children);
        if (
          currentRows.length === orderedRows.length &&
          currentRows.every((node, i) => node === orderedRows[i])
        ) {
          return; // Already in exact target order — perform ZERO DOM writes!
        }

        const prevApplying = isApplyingRef.current;
        isApplyingRef.current = true;
        try {
          const frag = document.createDocumentFragment();
          for (const row of orderedRows) {
            frag.appendChild(row);
          }
          tbody.appendChild(frag);
        } finally {
          observerRef.current?.takeRecords();
          isApplyingRef.current = prevApplying;
        }
      };

      // 1. Apply sorting (skip DOM reordering on tables with multi-row rowspan cells)
      if (!hasMergedRowSpan) {
        if (state.sort) {
          const { colIndex, dir } = state.sort;
          const sorted = [...dataGroups].sort((a, b) => {
            const valA = getRowCellTextAtVisualCol(a.primary, colIndex);
            const valB = getRowCellTextAtVisualCol(b.primary, colIndex);
            const cmp = compareExcelValues(valA, valB, dir);
            if (cmp !== 0) return cmp;
            return Number(a.primary.dataset.excelOrigIdx || 0) - Number(b.primary.dataset.excelOrigIdx || 0);
          });

          const desiredOrder: HTMLTableRowElement[] = [];
          for (const group of sorted) {
            desiredOrder.push(group.primary);
            for (const c of group.companions) desiredOrder.push(c);
          }
          for (const fr of footerRows) desiredOrder.push(fr);

          applyRowOrderSafely(desiredOrder);
          table.dataset.excelWasSorted = 'true';
        } else if (table.dataset.excelWasSorted === 'true') {
          const restored = [...dataGroups].sort(
            (a, b) =>
              Number(a.primary.dataset.excelOrigIdx || 0) - Number(b.primary.dataset.excelOrigIdx || 0)
          );
          const desiredOrder: HTMLTableRowElement[] = [];
          for (const group of restored) {
            desiredOrder.push(group.primary);
            for (const c of group.companions) desiredOrder.push(c);
          }
          for (const fr of footerRows) desiredOrder.push(fr);

          applyRowOrderSafely(desiredOrder);
          delete table.dataset.excelWasSorted;
        }
      }

      // 2. Apply column filters safely via data attribute (never detaches React nodes)
      let visibleCount = 0;
      const totalCount = dataGroups.length;

      dataGroups.forEach((group) => {
        let matchesAll = true;
        for (const [colIdx, cfg] of state!.filters.entries()) {
          const cellVal = getRowCellTextAtVisualCol(group.primary, colIdx);
          if (cfg.word.trim() && !matchesWordFilter(cellVal, cfg.word, cfg.matchMode)) {
            matchesAll = false;
            break;
          }
          if (cfg.selectedValues !== null && !cfg.selectedValues.has(cellVal)) {
            matchesAll = false;
            break;
          }
        }

        if (matchesAll) {
          if (group.primary.hasAttribute('data-excel-hidden')) {
            group.primary.removeAttribute('data-excel-hidden');
          }
          group.companions.forEach((c) => {
            if (c.hasAttribute('data-excel-hidden')) c.removeAttribute('data-excel-hidden');
          });
          visibleCount += 1;
        } else {
          if (group.primary.getAttribute('data-excel-hidden') !== 'true') {
            group.primary.setAttribute('data-excel-hidden', 'true');
          }
          group.companions.forEach((c) => {
            if (c.getAttribute('data-excel-hidden') !== 'true') {
              c.setAttribute('data-excel-hidden', 'true');
            }
          });
        }
      });

      state.visibleCount = visibleCount;
      state.totalCount = totalCount;

      updateHeaderButtonVisuals(table);
      refreshStatusSnapshot();
    },
    [refreshStatusSnapshot, updateHeaderButtonVisuals]
  );

  const openColumnMenu = useCallback(
    (table: HTMLTableElement, th: HTMLTableCellElement, colIndex: number, columnLabel: string) => {
      const tbody = table.querySelector(':scope > tbody') as HTMLTableSectionElement | null;
      if (!tbody) return;

      const state = statesRef.current.get(table);
      const { dataGroups } = getLogicalRowGroups(tbody);

      // Compute unique values respecting OTHER active column filters (just like Excel AutoFilter!)
      const counts = new Map<string, number>();
      dataGroups.forEach((group) => {
        if (state) {
          for (const [otherCol, cfg] of state.filters.entries()) {
            if (otherCol === colIndex) continue;
            const otherVal = getRowCellTextAtVisualCol(group.primary, otherCol);
            if (cfg.word.trim() && !matchesWordFilter(otherVal, cfg.word, cfg.matchMode)) {
              return;
            }
            if (cfg.selectedValues !== null && !cfg.selectedValues.has(otherVal)) {
              return;
            }
          }
        }
        const val = getRowCellTextAtVisualCol(group.primary, colIndex);
        counts.set(val, (counts.get(val) ?? 0) + 1);
      });

      const uniqueValues = Array.from(counts.entries())
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => compareExcelValues(a.value, b.value, 'asc'));

      const existing = state?.filters.get(colIndex);
      setSearchInput(existing?.word ?? '');
      setMatchMode(existing?.matchMode ?? 'contains');

      if (existing?.selectedValues) {
        setDraftSelected(new Set(existing.selectedValues));
        setDraftUseValueSet(true);
      } else {
        setDraftSelected(new Set(uniqueValues.map((u) => u.value)));
        setDraftUseValueSet(false);
      }

      setActiveDropdown({
        table,
        th,
        colIndex,
        columnLabel,
        anchorRect: th.getBoundingClientRect(),
        uniqueValues,
      });
    },
    []
  );

  // Enhance eligible tables across the portal via debounced MutationObserver
  useEffect(() => {
    let rafId: number | null = null;

    const enhanceTables = () => {
      if (isApplyingRef.current) return;
      isApplyingRef.current = true;
      try {
        const tables = document.querySelectorAll<HTMLTableElement>(
          '.ios-glass-portal table, [data-excel-filter-scope="true"] table'
        );

        tables.forEach((table) => {
          if (!isTableEligible(table)) return;

          trackedTablesRef.current.add(table);
          const headers = resolveFilterableHeaders(table);

          headers.forEach(({ th, colIndex, label }) => {
            th.dataset.excelHasFilter = 'true';
            const existingBtn = th.querySelector<HTMLButtonElement>(
              ':scope > .excel-th-filter-wrap > button[data-excel-filter-btn="true"]'
            );
            if (existingBtn) {
              existingBtn.dataset.excelColIndex = String(colIndex);
              existingBtn.dataset.excelColLabel = label;
              return;
            }

            const wrap = document.createElement('span');
            wrap.className = 'excel-th-filter-wrap tidak-cetak';
            wrap.dataset.excelFilterUi = 'true';

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'excel-th-filter-btn';
            btn.dataset.excelFilterBtn = 'true';
            btn.dataset.excelColIndex = String(colIndex);
            btn.dataset.excelColLabel = label;
            btn.setAttribute('aria-label', `Sort dan filter kolom ${label}`);
            btn.title = 'Sort & Filter kolom';
            btn.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;

            btn.addEventListener('click', (event) => {
              event.preventDefault();
              event.stopPropagation();
              const cIdx = Number(btn.dataset.excelColIndex ?? '0');
              const cLabel = btn.dataset.excelColLabel || label;
              openColumnMenu(table, th, cIdx, cLabel);
            });

            wrap.appendChild(btn);
            th.appendChild(wrap);
          });

          // Re-apply active filters/sort if tbody rows updated from React state
          const existingState = statesRef.current.get(table);
          if (existingState && (existingState.filters.size > 0 || existingState.sort !== null)) {
            applyTableState(table);
          } else {
            updateHeaderButtonVisuals(table);
          }
        });

        refreshStatusSnapshot();
      } finally {
        observerRef.current?.takeRecords();
        isApplyingRef.current = false;
      }
    };

    const scheduleEnhance = () => {
      if (isApplyingRef.current || rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        enhanceTables();
      });
    };

    const observer = new MutationObserver((mutations) => {
      if (isApplyingRef.current) return;
      // Ignore mutations caused solely by our own filter UI or dropdown portal
      const meaningful = mutations.some((m) => {
        if (m.type === 'attributes') return false;
        const target = m.target as HTMLElement | null;
        if (target?.closest?.('[data-excel-filter-portal="true"]')) return false;
        if (target?.dataset?.excelFilterUi === 'true') return false;
        return true;
      });
      if (meaningful) scheduleEnhance();
    });

    observerRef.current = observer;
    enhanceTables();

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
      observerRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [applyTableState, openColumnMenu, refreshStatusSnapshot, updateHeaderButtonVisuals]);

  // Dismiss dropdown on outside click or Escape
  useEffect(() => {
    if (!activeDropdown) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (dropdownRef.current?.contains(target)) return;
      if (target.closest('[data-excel-filter-btn="true"]')) return;
      setActiveDropdown(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDropdown(null);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeDropdown]);

  const filteredUniqueValues = useMemo(() => {
    if (!activeDropdown) return [];
    const q = searchInput.trim();
    if (!q) return activeDropdown.uniqueValues;
    return activeDropdown.uniqueValues.filter((item) =>
      matchesWordFilter(item.value, q, matchMode)
    );
  }, [activeDropdown, searchInput, matchMode]);

  const activeTableState = activeDropdown ? statesRef.current.get(activeDropdown.table) : undefined;
  const currentSortDir =
    activeDropdown && activeTableState?.sort?.colIndex === activeDropdown.colIndex
      ? activeTableState.sort.dir
      : null;

  const handleSort = (dir: SortDirection | null) => {
    if (!activeDropdown) return;
    const { table, colIndex } = activeDropdown;
    let state = statesRef.current.get(table);
    if (!state) {
      state = { sort: null, filters: new Map(), visibleCount: 0, totalCount: 0 };
      statesRef.current.set(table, state);
    }
    state.sort = dir ? { colIndex, dir } : null;
    applyTableState(table);
    setActiveDropdown(null);
  };

  const handleApplyFilter = () => {
    if (!activeDropdown) return;
    const { table, colIndex, uniqueValues } = activeDropdown;
    let state = statesRef.current.get(table);
    if (!state) {
      state = { sort: null, filters: new Map(), visibleCount: 0, totalCount: 0 };
      statesRef.current.set(table, state);
    }

    const trimmedWord = searchInput.trim();
    const allChecked =
      !draftUseValueSet ||
      (draftSelected.size === uniqueValues.length &&
        uniqueValues.every((u) => draftSelected.has(u.value)));

    if (!trimmedWord && allChecked) {
      state.filters.delete(colIndex);
    } else {
      state.filters.set(colIndex, {
        word: trimmedWord,
        matchMode,
        selectedValues: allChecked ? null : new Set(draftSelected),
      });
    }

    applyTableState(table);
    setActiveDropdown(null);
  };

  const handleClearColumnFilter = () => {
    if (!activeDropdown) return;
    const { table, colIndex } = activeDropdown;
    const state = statesRef.current.get(table);
    if (state) {
      state.filters.delete(colIndex);
      if (state.sort?.colIndex === colIndex) {
        state.sort = null;
      }
      applyTableState(table);
    }
    setActiveDropdown(null);
  };

  const handleResetAllActiveTables = () => {
    for (const table of Array.from(trackedTablesRef.current)) {
      if (!table.isConnected) continue;
      const state = statesRef.current.get(table);
      if (!state) continue;
      state.filters.clear();
      state.sort = null;
      applyTableState(table);
    }
    setActiveDropdown(null);
  };

  const toggleValue = (val: string) => {
    setDraftUseValueSet(true);
    setDraftSelected((prev) => {
      const next = new Set(prev);
      if (next.has(val)) {
        next.delete(val);
      } else {
        next.add(val);
      }
      return next;
    });
  };

  const handleSelectAllVisible = () => {
    setDraftUseValueSet(true);
    setDraftSelected((prev) => {
      const next = new Set(prev);
      filteredUniqueValues.forEach((u) => next.add(u.value));
      return next;
    });
  };

  const handleUnselectAllVisible = () => {
    setDraftUseValueSet(true);
    setDraftSelected((prev) => {
      const next = new Set(prev);
      filteredUniqueValues.forEach((u) => next.delete(u.value));
      return next;
    });
  };

  // Compute viewport-safe popover coordinates
  const popoverStyle = useMemo(() => {
    if (!activeDropdown) return {};
    const menuWidth = 310;
    const menuMaxHeight = 450;
    const margin = 10;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

    let left = activeDropdown.anchorRect.left;
    if (left + menuWidth > vw - margin) {
      left = Math.max(margin, activeDropdown.anchorRect.right - menuWidth);
    }
    left = Math.max(margin, Math.min(left, vw - menuWidth - margin));

    let top = activeDropdown.anchorRect.bottom + 6;
    if (top + menuMaxHeight > vh - margin) {
      const aboveTop = activeDropdown.anchorRect.top - menuMaxHeight - 6;
      top = aboveTop >= margin ? aboveTop : Math.max(margin, vh - menuMaxHeight - margin);
    }

    return {
      top: `${Math.round(top)}px`,
      left: `${Math.round(left)}px`,
      width: `${menuWidth}px`,
    };
  }, [activeDropdown]);

  const allVisibleSelected =
    filteredUniqueValues.length > 0 &&
    filteredUniqueValues.every((item) => draftSelected.has(item.value));

  return createPortal(
    <div data-excel-filter-portal="true" className="no-print">
      {/* Excel-Style Floating AutoFilter Popover */}
      {activeDropdown && (
        <div
          ref={dropdownRef}
          style={popoverStyle}
          role="dialog"
          aria-label={`Sort dan filter kolom ${activeDropdown.columnLabel}`}
          className="fixed z-[95] rounded-2xl border border-[#0054A6]/25 dark:border-sky-400/25 bg-white/97 dark:bg-[#0D1E36]/97 backdrop-blur-xl shadow-2xl text-slate-800 dark:text-slate-100 overflow-hidden"
        >
          {/* Header */}
          <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#00356B] via-[#0054A6] to-[#007A48] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Filter className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-200 leading-none">
                  Sort &amp; Filter Excel
                </p>
                <p className="text-xs font-bold truncate mt-0.5">{activeDropdown.columnLabel}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveDropdown(null)}
              aria-label="Tutup menu filter kolom"
              className="p-1 rounded-lg hover:bg-white/15 text-white/90 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-3 space-y-2.5">
            {/* 1. Sort Controls */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => handleSort(currentSortDir === 'asc' ? null : 'asc')}
                className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  currentSortDir === 'asc'
                    ? 'bg-[#0054A6] border-[#0054A6] text-white'
                    : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0054A6]/50'
                }`}
              >
                <ArrowDownAZ className="w-3.5 h-3.5" />
                <span>Urut A → Z</span>
              </button>
              <button
                type="button"
                onClick={() => handleSort(currentSortDir === 'desc' ? null : 'desc')}
                className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  currentSortDir === 'desc'
                    ? 'bg-[#0054A6] border-[#0054A6] text-white'
                    : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0054A6]/50'
                }`}
              >
                <ArrowUpZA className="w-3.5 h-3.5" />
                <span>Urut Z → A</span>
              </button>
            </div>

            {/* 2. Word-Based Text Filter */}
            <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Filter Kata (Text Filter)
                </label>
                <select
                  value={matchMode}
                  onChange={(e) => setMatchMode(e.target.value as TextMatchMode)}
                  className="text-[10px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 py-0.5 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="contains">Mengandung kata</option>
                  <option value="starts_with">Diawali kata</option>
                  <option value="exact">Sama persis</option>
                </select>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleApplyFilter();
                    }
                  }}
                  placeholder="Ketik kata kunci di kolom ini..."
                  className="w-full h-8 pl-8 pr-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    aria-label="Hapus kata pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 3. Unique Values Checklist */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={allVisibleSelected ? handleUnselectAllVisible : handleSelectAllVisible}
                  className="font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  {allVisibleSelected ? 'Kosongkan Daftar' : 'Pilih Semua'}
                </button>
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredUniqueValues.length} nilai unik
                </span>
              </div>

              <div className="max-h-[176px] overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/50 divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredUniqueValues.length === 0 ? (
                  <div className="px-3 py-5 text-center text-[11px] text-slate-400">
                    Tidak ada nilai cocok dengan kata tersebut.
                  </div>
                ) : (
                  filteredUniqueValues.map((item) => {
                    const checked = draftSelected.has(item.value);
                    return (
                      <label
                        key={item.value}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 hover:bg-white dark:hover:bg-slate-800/70 cursor-pointer text-xs select-none"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleValue(item.value)}
                            className="w-3.5 h-3.5 rounded accent-[#0054A6] shrink-0 cursor-pointer"
                          />
                          <span className="truncate text-slate-700 dark:text-slate-200" title={item.value}>
                            {item.value}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                          {item.count}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* 4. Action Footer */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={handleClearColumnFilter}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <FilterX className="w-3.5 h-3.5 text-rose-500" />
                <span>Atur Ulang</span>
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveDropdown(null)}
                  className="h-8 px-2.5 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleApplyFilter}
                  className="h-8 px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Terapkan</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact Floating Active Filter Status Bar (shows only when a table has active Excel filter/sort) */}
      {statusSnapshot.activeTables > 0 && (
        <div className="fixed bottom-20 lg:bottom-5 right-4 z-[80] flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-[#0054A6]/30 dark:border-sky-400/30 bg-white/95 dark:bg-[#0D1E36]/95 backdrop-blur-xl shadow-xl text-xs">
          <Filter className="w-3.5 h-3.5 text-[#00A651] shrink-0" />
          <div className="leading-tight">
            <span className="font-semibold text-slate-900 dark:text-white">
              Filter Excel Aktif
            </span>
            <span className="text-slate-500 dark:text-slate-400 ml-1.5 font-mono tabular-nums">
              {statusSnapshot.activeFilterCols > 0
                ? `${statusSnapshot.visibleRows}/${statusSnapshot.totalRows} baris`
                : `${statusSnapshot.activeSorts} urutan`}
            </span>
          </div>
          <button
            type="button"
            onClick={handleResetAllActiveTables}
            className="h-7 px-2.5 rounded-lg bg-[#0054A6]/10 hover:bg-[#0054A6]/20 dark:bg-sky-500/20 dark:hover:bg-sky-500/30 text-[#0054A6] dark:text-sky-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Atur Ulang</span>
          </button>
        </div>
      )}
    </div>,
    document.body
  );
}
