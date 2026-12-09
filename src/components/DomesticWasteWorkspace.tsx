import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardPlus,
  Pencil,
  Plus,
  Printer,
  Recycle,
  Search,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import * as XLSX from 'xlsx';
import {
  computeRowDaurUlangTotal,
  computeRowMasukTotal,
  computeRowOlahTotal,
  derivePeriodLabelFromIso,
  DOMESTIC_WASTE_OFFICERS,
  DOMESTIC_WASTE_SOURCES,
  formatIsoToExcelDate,
  formatKgId,
  roundKg,
  sortPeriodLabelsChronologically,
} from '../data/domesticWasteSeed';
import type { DomesticWasteEntry, SessionUser } from '../types/hse';
import {
  buildDomesticWasteLogbookReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { OFFICIAL_MAYAPADA_DARK_LOGO_URL, OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';

interface DomesticWasteWorkspaceProps {
  user: SessionUser;
  theme: ThemeMode;
  customLogoUrl?: string | null;
  entries: DomesticWasteEntry[];
  onCreateEntry: (payload: Partial<DomesticWasteEntry>) => Promise<void>;
  onUpdateEntry: (id: string, payload: Partial<DomesticWasteEntry>) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onImportEntries: (entries: Partial<DomesticWasteEntry>[]) => Promise<number>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type WasteTab = 'logbook' | 'quick_entry' | 'analytics';

interface WasteFormState {
  date: string;
  sumberSampah: string;
  customSumber: string;
  kardusKg: string;
  botolKg: string;
  kertasKg: string;
  daurUlangLainnyaKg: string;
  residuKg: string;
  mudahTeruraiKg: string;
  petugas: string;
  olahDaurUlangKg: string;
  olahResiduKg: string;
  olahMudahTeruraiKg: string;
  penanggungJawabTps: string;
}

const EXCEL_MONTH_MAP: Record<string, number> = {
  jan: 0,
  januari: 0,
  january: 0,
  feb: 1,
  februari: 1,
  february: 1,
  mar: 2,
  maret: 2,
  march: 2,
  apr: 3,
  april: 3,
  mei: 4,
  may: 4,
  jun: 5,
  juni: 5,
  june: 5,
  jul: 6,
  juli: 6,
  july: 6,
  agu: 7,
  ags: 7,
  agustus: 7,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  okt: 9,
  oktober: 9,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  des: 11,
  desember: 11,
  dec: 11,
  december: 11,
};

function parseInputKg(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return roundKg(num);
}

function parseExcelDateCell(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 25000) {
    // Excel serial date (days since 1899-12-30)
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const dt = new Date(utcMs);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const str = String(raw ?? '').trim();
  if (!str) return new Date().toISOString().slice(0, 10);

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  const dmyText = str.match(/^(\d{1,2})[\s/-]+([A-Za-z]+)[\s/-]+(\d{2,4})$/);
  if (dmyText) {
    const d = Number(dmyText[1]);
    const mon = EXCEL_MONTH_MAP[dmyText[2].toLowerCase()];
    let y = Number(dmyText[3]);
    if (y < 100) y += 2000;
    if (mon !== undefined) {
      return `${y}-${String(mon + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  const dmyNum = str.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (dmyNum) {
    const d = Number(dmyNum[1]);
    const m = Number(dmyNum[2]);
    let y = Number(dmyNum[3]);
    if (y < 100) y += 2000;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  return new Date().toISOString().slice(0, 10);
}

function parseExcelToDomesticWaste(
  rows: unknown[][],
  sheetName: string
): Partial<DomesticWasteEntry>[] {
  // Detect period label from sheet name like "DOMESTIK NOVEMBER 2026" or header rows ("Bulan dan Tahun")
  let sheetPeriod = sheetName.replace(/^DOMESTIK\s*/i, '').trim().toUpperCase();
  let penanggungJawab = 'Unit Lingkungan (HSE)';

  let dataStartIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const joined = row.map((c) => String(c ?? '').trim()).join(' ');
    const upperCells = row.map((c) => String(c ?? '').trim().toUpperCase());

    if (joined.toUpperCase().includes('BULAN DAN TAHUN')) {
      const candidate = row
        .slice(1)
        .map((c) => String(c ?? '').replace(/^:\s*/, '').trim())
        .find((c) => c && !c.toUpperCase().includes('BULAN'));
      if (candidate && !sheetPeriod) {
        sheetPeriod = candidate.toUpperCase();
      }
    }
    if (joined.toUpperCase().includes('PENANGGUNG JAWAB')) {
      const candidate = row
        .slice(1)
        .map((c) => String(c ?? '').replace(/^:\s*/, '').trim())
        .find((c) => c && !c.toUpperCase().includes('PENANGGUNG'));
      if (candidate) penanggungJawab = candidate;
    }

    // Detect the (A) (B) (C) marker row OR "Kardus" / "Sumber Sampah" header row
    if (
      (upperCells[0] === '(A)' && upperCells[1] === '(B)') ||
      (upperCells.includes('KARDUS') && upperCells.includes('BOTOL'))
    ) {
      dataStartIdx = i + 1;
    }
  }

  if (dataStartIdx === -1) {
    // Fallback: look for row with "SUMBER SAMPAH"
    for (let i = 0; i < Math.min(rows.length, 20); i++) {
      const row = rows[i];
      if (!Array.isArray(row)) continue;
      if (row.some((c) => String(c ?? '').toUpperCase().includes('SUMBER SAMPAH'))) {
        dataStartIdx = i + 3;
        break;
      }
    }
  }

  if (dataStartIdx === -1) return [];

  const parsed: Partial<DomesticWasteEntry>[] = [];
  for (let r = dataStartIdx; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const colA = String(row[0] ?? '').trim().toUpperCase();
    if (colA === '(A)' || colA === 'NO' || colA.includes('TOTAL') || colA.includes('JUMLAH')) {
      continue;
    }

    const rawDate = row[1];
    const sumber = String(row[2] ?? '').trim();
    if (!sumber) continue;

    const kardusKg = parseInputKg(String(row[3] ?? ''));
    const botolKg = parseInputKg(String(row[4] ?? ''));
    const kertasKg = parseInputKg(String(row[5] ?? ''));
    const daurUlangLainnyaKg = parseInputKg(String(row[6] ?? ''));
    const residuKg = parseInputKg(String(row[7] ?? ''));
    const mudahTeruraiKg = parseInputKg(String(row[8] ?? ''));
    const petugas = String(row[9] ?? '').trim() || 'Firdaus';
    const olahDaurUlangKg = parseInputKg(String(row[10] ?? ''));
    const olahResiduKg = parseInputKg(String(row[11] ?? ''));
    const olahMudahTeruraiKg = parseInputKg(String(row[12] ?? ''));

    const hasWeight = [
      kardusKg,
      botolKg,
      kertasKg,
      daurUlangLainnyaKg,
      residuKg,
      mudahTeruraiKg,
      olahDaurUlangKg,
      olahResiduKg,
      olahMudahTeruraiKg,
    ].some((v) => v !== null);
    if (!hasWeight) continue;

    const isoDate = parseExcelDateCell(rawDate);
    const derivedPeriod = derivePeriodLabelFromIso(isoDate);
    const periodLabel =
      sheetPeriod && /[A-Z]+\s+\d{4}/.test(sheetPeriod) ? sheetPeriod : derivedPeriod;

    parsed.push({
      date: isoDate,
      dateLabel: formatIsoToExcelDate(isoDate),
      periodLabel,
      sumberSampah: sumber,
      kardusKg,
      botolKg,
      kertasKg,
      daurUlangLainnyaKg,
      residuKg,
      mudahTeruraiKg,
      petugas,
      olahDaurUlangKg,
      olahResiduKg,
      olahMudahTeruraiKg,
      penanggungJawabTps: penanggungJawab,
    });
  }

  return parsed;
}

function createEmptyWasteForm(defaultPetugas: string, defaultDate?: string): WasteFormState {
  return {
    date: defaultDate || new Date().toISOString().slice(0, 10),
    sumberSampah: 'Basement',
    customSumber: '',
    kardusKg: '',
    botolKg: '',
    kertasKg: '',
    daurUlangLainnyaKg: '',
    residuKg: '',
    mudahTeruraiKg: '',
    petugas: defaultPetugas,
    olahDaurUlangKg: '',
    olahResiduKg: '',
    olahMudahTeruraiKg: '',
    penanggungJawabTps: 'Unit Lingkungan (HSE)',
  };
}

export function DomesticWasteWorkspace({
  user,
  theme,
  customLogoUrl,
  entries,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
  onImportEntries,
  onOpenPrintReport,
}: DomesticWasteWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WasteTab>('logbook');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('LATEST');
  const [selectedSource, setSelectedSource] = useState<string>('ALL');
  const [selectedOfficer, setSelectedOfficer] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [penanggungJawabTps, setPenanggungJawabTps] = useState('Unit Lingkungan (HSE)');

  // Quick Entry form state
  const defaultOfficer = user.name.split(' ')[0] || 'Firdaus';
  const [quickForm, setQuickForm] = useState<WasteFormState>(() =>
    createEmptyWasteForm(defaultOfficer, '2026-11-28')
  );
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickFeedback, setQuickFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add / Edit modal state
  const [modalMode, setModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingEntry, setEditingEntry] = useState<DomesticWasteEntry | null>(null);
  const [modalForm, setModalForm] = useState<WasteFormState>(() =>
    createEmptyWasteForm(defaultOfficer, '2026-11-28')
  );
  const [modalSaving, setModalSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Excel import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isDark = theme === 'dark';
  const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
  const chartTickColor = isDark ? '#94A3B8' : '#475569';
  const logoSrc = customLogoUrl || (isDark ? OFFICIAL_MAYAPADA_DARK_LOGO_URL : OFFICIAL_MAYAPADA_LOGO_URL);

  const availablePeriods = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) {
      if (e.periodLabel) set.add(e.periodLabel);
    }
    return sortPeriodLabelsChronologically(Array.from(set));
  }, [entries]);

  const effectivePeriod =
    selectedPeriod === 'LATEST'
      ? availablePeriods[availablePeriods.length - 1] ?? 'NOVEMBER 2026'
      : selectedPeriod === 'ALL'
        ? availablePeriods.length === 1
          ? availablePeriods[0]
          : 'ALL'
        : selectedPeriod;

  const availableSources = useMemo(() => {
    const set = new Set<string>(DOMESTIC_WASTE_SOURCES);
    for (const e of entries) set.add(e.sumberSampah);
    return Array.from(set);
  }, [entries]);

  const availableOfficers = useMemo(() => {
    const set = new Set<string>(DOMESTIC_WASTE_OFFICERS);
    for (const e of entries) {
      if (e.petugas) set.add(e.petugas);
    }
    return Array.from(set);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...entries]
      .filter((e) => {
        if (effectivePeriod !== 'ALL' && e.periodLabel !== effectivePeriod) return false;
        if (selectedSource !== 'ALL' && e.sumberSampah !== selectedSource) return false;
        if (selectedOfficer !== 'ALL' && e.petugas !== selectedOfficer) return false;
        if (q) {
          const hay = `${e.dateLabel} ${e.date} ${e.sumberSampah} ${e.petugas} ${e.periodLabel}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.no - b.no;
      });
  }, [entries, effectivePeriod, selectedSource, selectedOfficer, searchQuery]);

  const totals = useMemo(() => {
    let kardus = 0;
    let botol = 0;
    let kertas = 0;
    let lainnya = 0;
    let residu = 0;
    let mudahTerurai = 0;
    let olahDaurUlang = 0;
    let olahResidu = 0;
    let olahMudahTerurai = 0;

    for (const e of filteredEntries) {
      kardus += e.kardusKg ?? 0;
      botol += e.botolKg ?? 0;
      kertas += e.kertasKg ?? 0;
      lainnya += e.daurUlangLainnyaKg ?? 0;
      residu += e.residuKg ?? 0;
      mudahTerurai += e.mudahTeruraiKg ?? 0;
      olahDaurUlang += e.olahDaurUlangKg ?? 0;
      olahResidu += e.olahResiduKg ?? 0;
      olahMudahTerurai += e.olahMudahTeruraiKg ?? 0;
    }

    const daurUlang = roundKg(kardus + botol + kertas + lainnya);
    const totalMasuk = roundKg(daurUlang + residu + mudahTerurai);
    const totalOlah = roundKg(olahDaurUlang + olahResidu + olahMudahTerurai);
    const recyclePct = totalMasuk > 0 ? Math.round((daurUlang / totalMasuk) * 1000) / 10 : 0;

    return {
      kardus: roundKg(kardus),
      botol: roundKg(botol),
      kertas: roundKg(kertas),
      lainnya: roundKg(lainnya),
      daurUlang,
      residu: roundKg(residu),
      mudahTerurai: roundKg(mudahTerurai),
      totalMasuk,
      olahDaurUlang: roundKg(olahDaurUlang),
      olahResidu: roundKg(olahResidu),
      olahMudahTerurai: roundKg(olahMudahTerurai),
      totalOlah,
      recyclePct,
    };
  }, [filteredEntries]);

  const sourceRecapRows = useMemo(() => {
    const map = new Map<
      string,
      {
        sumber: string;
        count: number;
        daurUlang: number;
        residu: number;
        mudahTerurai: number;
        totalMasuk: number;
        totalOlah: number;
      }
    >();

    for (const e of filteredEntries) {
      const du = computeRowDaurUlangTotal(e);
      const res = e.residuKg ?? 0;
      const mt = e.mudahTeruraiKg ?? 0;
      const tm = computeRowMasukTotal(e);
      const to = computeRowOlahTotal(e);
      const cur = map.get(e.sumberSampah);
      if (cur) {
        cur.count += 1;
        cur.daurUlang = roundKg(cur.daurUlang + du);
        cur.residu = roundKg(cur.residu + res);
        cur.mudahTerurai = roundKg(cur.mudahTerurai + mt);
        cur.totalMasuk = roundKg(cur.totalMasuk + tm);
        cur.totalOlah = roundKg(cur.totalOlah + to);
      } else {
        map.set(e.sumberSampah, {
          sumber: e.sumberSampah,
          count: 1,
          daurUlang: du,
          residu: roundKg(res),
          mudahTerurai: roundKg(mt),
          totalMasuk: tm,
          totalOlah: to,
        });
      }
    }

    const orderRank = new Map(DOMESTIC_WASTE_SOURCES.map((s, i) => [s, i]));
    return Array.from(map.values()).sort((a, b) => {
      const ra = orderRank.get(a.sumber) ?? 99;
      const rb = orderRank.get(b.sumber) ?? 99;
      if (ra !== rb) return ra - rb;
      return b.totalMasuk - a.totalMasuk;
    });
  }, [filteredEntries]);

  const compositionChartData = useMemo(
    () => [
      { label: 'Kardus', kg: totals.kardus, color: '#00A651' },
      { label: 'Botol', kg: totals.botol, color: '#10B981' },
      { label: 'Kertas', kg: totals.kertas, color: '#0284C7' },
      { label: 'Daur Ulang Lain', kg: totals.lainnya, color: '#0EA5E9' },
      { label: 'Residu', kg: totals.residu, color: '#0054A6' },
      { label: 'Mudah Terurai', kg: totals.mudahTerurai, color: '#003B73' },
    ],
    [totals]
  );

  const officerRecap = useMemo(() => {
    const map = new Map<string, { petugas: string; entries: number; totalKg: number }>();
    for (const e of filteredEntries) {
      const name = e.petugas || 'Tanpa Nama';
      const kg = computeRowMasukTotal(e);
      const cur = map.get(name);
      if (cur) {
        cur.entries += 1;
        cur.totalKg = roundKg(cur.totalKg + kg);
      } else {
        map.set(name, { petugas: name, entries: 1, totalKg: kg });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.entries - a.entries);
  }, [filteredEntries]);

  const openCreateModal = () => {
    setEditingEntry(null);
    setModalForm(createEmptyWasteForm(defaultOfficer));
    setModalError(null);
    setModalMode('create');
  };

  const openEditModal = (entry: DomesticWasteEntry) => {
    const isPreset = DOMESTIC_WASTE_SOURCES.includes(entry.sumberSampah);
    setEditingEntry(entry);
    setModalForm({
      date: entry.date,
      sumberSampah: isPreset ? entry.sumberSampah : '__CUSTOM__',
      customSumber: isPreset ? '' : entry.sumberSampah,
      kardusKg: formatKgId(entry.kardusKg),
      botolKg: formatKgId(entry.botolKg),
      kertasKg: formatKgId(entry.kertasKg),
      daurUlangLainnyaKg: formatKgId(entry.daurUlangLainnyaKg),
      residuKg: formatKgId(entry.residuKg),
      mudahTeruraiKg: formatKgId(entry.mudahTeruraiKg),
      petugas: entry.petugas,
      olahDaurUlangKg: formatKgId(entry.olahDaurUlangKg),
      olahResiduKg: formatKgId(entry.olahResiduKg),
      olahMudahTeruraiKg: formatKgId(entry.olahMudahTeruraiKg),
      penanggungJawabTps: entry.penanggungJawabTps || penanggungJawabTps,
    });
    setModalError(null);
    setModalMode('edit');
  };

  const buildPayloadFromForm = (form: WasteFormState): Partial<DomesticWasteEntry> => {
    const sumber =
      form.sumberSampah === '__CUSTOM__' ? form.customSumber.trim() : form.sumberSampah.trim();
    return {
      date: form.date,
      dateLabel: formatIsoToExcelDate(form.date),
      periodLabel: derivePeriodLabelFromIso(form.date),
      sumberSampah: sumber,
      kardusKg: parseInputKg(form.kardusKg),
      botolKg: parseInputKg(form.botolKg),
      kertasKg: parseInputKg(form.kertasKg),
      daurUlangLainnyaKg: parseInputKg(form.daurUlangLainnyaKg),
      residuKg: parseInputKg(form.residuKg),
      mudahTeruraiKg: parseInputKg(form.mudahTeruraiKg),
      petugas: form.petugas.trim() || defaultOfficer,
      olahDaurUlangKg: parseInputKg(form.olahDaurUlangKg),
      olahResiduKg: parseInputKg(form.olahResiduKg),
      olahMudahTeruraiKg: parseInputKg(form.olahMudahTeruraiKg),
      penanggungJawabTps: form.penanggungJawabTps.trim() || penanggungJawabTps,
    };
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const payload = buildPayloadFromForm(modalForm);
    if (!payload.sumberSampah) {
      setModalError('Sumber Sampah wajib diisi.');
      return;
    }
    const hasAnyWeight = [
      payload.kardusKg,
      payload.botolKg,
      payload.kertasKg,
      payload.daurUlangLainnyaKg,
      payload.residuKg,
      payload.mudahTeruraiKg,
      payload.olahDaurUlangKg,
      payload.olahResiduKg,
      payload.olahMudahTeruraiKg,
    ].some((v) => v !== null && v !== undefined);
    if (!hasAnyWeight) {
      setModalError('Isi minimal satu kolom berat sampah (Kg) lebih dari 0.');
      return;
    }

    setModalSaving(true);
    try {
      if (modalMode === 'create') {
        await onCreateEntry(payload);
      } else if (editingEntry) {
        await onUpdateEntry(editingEntry.id, payload);
      }
      setModalMode('closed');
      setEditingEntry(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Gagal menyimpan pencatatan sampah.');
    } finally {
      setModalSaving(false);
    }
  };

  const handleDeleteCurrent = async () => {
    if (!editingEntry) return;
    setModalSaving(true);
    setModalError(null);
    try {
      await onDeleteEntry(editingEntry.id);
      setModalMode('closed');
      setEditingEntry(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Gagal menghapus data pencatatan.');
    } finally {
      setModalSaving(false);
    }
  };

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickFeedback(null);
    const payload = buildPayloadFromForm(quickForm);
    if (!payload.sumberSampah) {
      setQuickFeedback({ type: 'err', text: 'Pilih atau isi Sumber Sampah terlebih dahulu.' });
      return;
    }
    const hasAnyWeight = [
      payload.kardusKg,
      payload.botolKg,
      payload.kertasKg,
      payload.daurUlangLainnyaKg,
      payload.residuKg,
      payload.mudahTeruraiKg,
      payload.olahDaurUlangKg,
      payload.olahResiduKg,
      payload.olahMudahTeruraiKg,
    ].some((v) => v !== null && v !== undefined);
    if (!hasAnyWeight) {
      setQuickFeedback({ type: 'err', text: 'Isi minimal satu kolom berat sampah (Kg) lebih dari 0.' });
      return;
    }

    setQuickSaving(true);
    try {
      await onCreateEntry(payload);
      setQuickFeedback({
        type: 'ok',
        text: `Tersimpan: ${payload.dateLabel} · ${payload.sumberSampah} (${payload.petugas}). Siap input baris berikutnya.`,
      });
      // Keep date, petugas, and penanggungJawabTps sticky for fast consecutive floor logging!
      setQuickForm((prev) => ({
        ...prev,
        kardusKg: '',
        botolKg: '',
        kertasKg: '',
        daurUlangLainnyaKg: '',
        residuKg: '',
        mudahTeruraiKg: '',
        olahDaurUlangKg: '',
        olahResiduKg: '',
        olahMudahTeruraiKg: '',
      }));
    } catch (err) {
      setQuickFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data harian TPS.',
      });
    } finally {
      setQuickSaving(false);
    }
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    setImportFeedback(null);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const allParsed: Partial<DomesticWasteEntry>[] = [];
      for (const sheetName of wb.SheetNames) {
        const sheet = wb.Sheets[sheetName];
        if (!sheet) continue;
        const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
        allParsed.push(...parseExcelToDomesticWaste(rows, sheetName));
      }
      if (allParsed.length === 0) {
        throw new Error(
          'Tidak ditemukan baris valid pada file Excel. Pastikan format mengikuti Log Book Sampah Domestik TPS (kolom A–M).'
        );
      }
      const importedCount = await onImportEntries(allParsed);
      setImportFeedback({
        type: 'ok',
        text: `Berhasil mengimpor ${importedCount} baris log book sampah domestik dari ${file.name}.`,
      });
    } catch (err) {
      setImportFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengimpor file Excel sampah domestik.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleExportLogbook = () => {
    const periodLabel =
      effectivePeriod === 'ALL'
        ? availablePeriods.join(' · ') || 'NOVEMBER 2026'
        : effectivePeriod;
    onOpenPrintReport(
      buildDomesticWasteLogbookReport(filteredEntries, {
        periodLabel,
        penanggungJawabTps,
        preparedBy: user.name,
      })
    );
  };

  return (
    <div className="space-y-5 pb-20 md:pb-8">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#00A651] dark:text-emerald-400">
            Lingkungan · Log Book TPS
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-0.5 text-balance">
            Sampah Domestik (Log Book TPS)
          </h2>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelImport}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111C2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5 text-[#00A651]" />
            <span>{importing ? 'Mengimpor...' : 'Impor Excel (.XLSX)'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportLogbook}
            className="min-h-[40px] px-3.5 rounded-lg border border-[#0054A6]/30 dark:border-sky-500/40 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100/80 dark:hover:bg-sky-900/50 text-[#0054A6] dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Pratinjau &amp; Export</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Sampah Harian</span>
          </button>
        </div>
      </div>

      {/* Import Feedback Banner */}
      {importFeedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 border ${
            importFeedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-[#EFF6FC] dark:bg-sky-950/40 border-[#B8D4EE] dark:border-sky-800 text-[#003B73] dark:text-sky-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {importFeedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0" />
            )}
            <span>{importFeedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            aria-label="Tutup pesan"
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Sampah Masuk TPS</p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
              {formatKgId(totals.totalMasuk, false)}
              <span className="text-sm font-sans font-medium text-slate-400 ml-1">kg</span>
            </p>
            <span className="text-xs font-mono font-semibold text-[#0054A6] dark:text-sky-400 tabular-nums">
              {filteredEntries.length} entri
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {sourceRecapRows.length} sumber/lantai tercatat
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Sampah Daur Ulang (D–G)</p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-[#00A651] dark:text-emerald-400 tabular-nums">
              {formatKgId(totals.daurUlang, false)}
              <span className="text-sm font-sans font-medium text-slate-400 ml-1">kg</span>
            </p>
            <span className="text-xs font-mono font-semibold text-[#00A651] dark:text-emerald-400 tabular-nums">
              {String(totals.recyclePct).replace('.', ',')}%
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
            Kardus {formatKgId(totals.kardus, false)} · Botol {formatKgId(totals.botol, false)} · Kertas{' '}
            {formatKgId(totals.kertas, false)} kg
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Residu &amp; Mudah Terurai (H–I)</p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0054A6] dark:text-sky-400 tabular-nums">
              {formatKgId(totals.residu, false)}
              <span className="text-sm font-sans font-medium text-slate-400 ml-1">kg</span>
            </p>
            <span className="text-xs font-mono font-semibold text-[#0054A6] dark:text-sky-300 tabular-nums">
              +{formatKgId(totals.mudahTerurai, false)} kg
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Residu (H) · Mudah Terurai / Organik (I)
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pengolahan Sampah (K–M)</p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
              {formatKgId(totals.totalOlah, false)}
              <span className="text-sm font-sans font-medium text-slate-400 ml-1">kg</span>
            </p>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Tercatat TPS</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
            Daur Ulang {formatKgId(totals.olahDaurUlang, false)} · Residu {formatKgId(totals.olahResidu, false)} kg
          </p>
        </div>
      </div>

      {/* Sub-Tab & Period/Filter Toolbar */}
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="inline-flex bg-slate-100 dark:bg-slate-900 p-1 rounded-lg self-start flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('logbook')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'logbook'
                  ? 'bg-white dark:bg-[#16243A] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Log Book Harian TPS ({filteredEntries.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quick_entry')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'quick_entry'
                  ? 'bg-white dark:bg-[#16243A] text-[#00A651] dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ClipboardPlus className="w-3.5 h-3.5" />
              <span>Input Cepat Harian</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'analytics'
                  ? 'bg-white dark:bg-[#16243A] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Analitik &amp; Rekap per Sumber</span>
            </button>
          </div>

          {/* Month Sheet Switcher matching Excel Workbook Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#0054A6] dark:text-sky-400 shrink-0" />
            {availablePeriods.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedPeriod('ALL')}
                className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                  effectivePeriod === 'ALL'
                    ? 'bg-[#0054A6] text-white border-[#0054A6]'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
                }`}
              >
                Semua Bulan
              </button>
            )}
            {availablePeriods.map((period) => {
              const active = effectivePeriod === period;
              return (
                <button
                  key={period}
                  type="button"
                  onClick={() => setSelectedPeriod(period)}
                  className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#00A651] text-white border-[#00A651]'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#00A651]/50'
                  }`}
                >
                  DOMESTIK {period}
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === 'logbook' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari tanggal (01-Nov-26), sumber (Basement, Lantai 8), atau petugas..."
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#0054A6]"
              />
            </div>
            <div className="md:col-span-4">
              <select
                aria-label="Filter sumber sampah"
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
                className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
              >
                <option value="ALL">Semua Sumber Sampah</option>
                {availableSources.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                aria-label="Filter petugas pencatat"
                value={selectedOfficer}
                onChange={(e) => setSelectedOfficer(e.target.value)}
                className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
              >
                <option value="ALL">Semua Petugas Pencatat</option>
                {availableOfficers.map((off) => (
                  <option key={off} value={off}>
                    {off}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: EXACT DIGITAL REPLICA OF FORMULIR PENCATATAN HARIAN PENGELOLAAN SAMPAH DI TPS */}
      {activeTab === 'logbook' && (
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {/* Official Form Header Matching Uploaded Excel Sheet */}
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={logoSrc}
                  alt="Logo Resmi Mayapada Hospital Kuningan (MHKN)"
                  className={`h-9 w-auto max-w-[150px] object-contain shrink-0 bg-transparent ${
                    customLogoUrl && isDark ? 'brightness-0 invert' : ''
                  }`}
                />
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    Formulir Pencatatan Harian Pengelolaan Sampah di TPS
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Nama Perusahaan:{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Mayapada Hospital Kuningan (MHKN)
                    </span>
                    <span className="mx-1.5">·</span>
                    Bulan &amp; Tahun:{' '}
                    <span className="font-mono font-semibold text-[#0054A6] dark:text-sky-300">
                      {effectivePeriod === 'ALL' ? availablePeriods.join(' / ') || 'NOVEMBER 2026' : effectivePeriod}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label
                  htmlFor="pj-tps-input"
                  className="text-slate-500 dark:text-slate-400 whitespace-nowrap"
                >
                  Penanggung Jawab TPS:
                </label>
                <input
                  id="pj-tps-input"
                  type="text"
                  value={penanggungJawabTps}
                  onChange={(e) => setPenanggungJawabTps(e.target.value)}
                  className="h-8 px-2.5 w-52 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#0054A6]"
                />
              </div>
            </div>
          </div>

          {/* Exact Multi-Tier Table Matching Columns (A) through (M) */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[1160px] text-xs">
              <thead>
                {/* Tier 1 Group Headers */}
                <tr className="bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                  <th
                    rowSpan={3}
                    className="py-2 px-2 text-center border-r border-slate-200 dark:border-slate-700 w-10"
                  >
                    No
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2 px-2.5 text-center border-r border-slate-200 dark:border-slate-700 w-28"
                  >
                    Hari dan Tanggal Masuk Sampah ke TPS
                  </th>
                  <th
                    rowSpan={3}
                    className="py-2 px-2.5 text-center border-r border-slate-200 dark:border-slate-700 w-28"
                  >
                    Sumber Sampah
                  </th>
                  <th
                    colSpan={7}
                    className="py-2 px-2 text-center border-r border-slate-200 dark:border-slate-700 bg-sky-50/90 dark:bg-sky-950/40 text-[#003B73] dark:text-sky-200"
                  >
                    Sampah Masuk / di-angkut ke TPS
                  </th>
                  <th
                    colSpan={3}
                    className="py-2 px-2 text-center border-r border-slate-200 dark:border-slate-700 bg-emerald-50/90 dark:bg-emerald-950/40 text-[#006B34] dark:text-emerald-200"
                  >
                    Pengolahan Sampah
                  </th>
                  <th rowSpan={3} className="py-2 px-2 text-center w-14">
                    Aksi
                  </th>
                </tr>

                {/* Tier 2 Sub-Group Headers */}
                <tr className="bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                  <th
                    colSpan={4}
                    className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-slate-700 bg-emerald-50/50 dark:bg-emerald-950/25 text-emerald-900 dark:text-emerald-200"
                  >
                    Sampah Daur Ulang / Dapat digunakan Kembali (Kg)
                  </th>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-slate-700 w-20"
                  >
                    Residu (Kg)
                  </th>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-slate-700 w-20"
                  >
                    Mudah Terurai (Kg)
                  </th>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-slate-700 w-28"
                  >
                    Nama &amp; Paraf Petugas Pencatat Sampah
                  </th>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-slate-700 w-24"
                  >
                    Sampah Daur Ulang / Dapat digunakan Kembali (Kg)
                  </th>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-slate-700 w-20"
                  >
                    Residu (Kg)
                  </th>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-slate-700 w-20"
                  >
                    Mudah Terurai (Kg)
                  </th>
                </tr>

                {/* Tier 3 Leaf Columns for Daur Ulang */}
                <tr className="bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                  <th className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-slate-700 w-18">
                    Kardus
                  </th>
                  <th className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-slate-700 w-18">
                    Botol
                  </th>
                  <th className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-slate-700 w-18">
                    Kertas
                  </th>
                  <th className="py-1.5 px-2 text-center border-r border-slate-200 dark:border-slate-700 w-24">
                    Daur Ulang Lainnya
                  </th>
                </tr>

                {/* Column Reference Letters Row (A) - (M) matching official Excel form */}
                <tr className="bg-slate-100/70 dark:bg-slate-950/60 text-[10px] font-mono text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                  {['(A)', '(B)', '(C)', '(D)', '(E)', '(F)', '(G)', '(H)', '(I)', '(J)', '(K)', '(L)', '(M)', ''].map(
                    (col, i) => (
                      <th
                        key={i}
                        className="py-1 px-1 text-center font-medium border-r border-slate-200 dark:border-slate-800 last:border-r-0"
                      >
                        {col}
                      </th>
                    )
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="py-12 px-4 text-center text-slate-500 dark:text-slate-400">
                      Belum ada data sampah domestik.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry, idx) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-sky-50/40 dark:hover:bg-slate-800/45 transition-colors"
                    >
                      <td className="py-2 px-2 text-center font-mono text-slate-500 dark:text-slate-400 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-2.5 text-center font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {entry.dateLabel}
                      </td>
                      <td className="py-2 px-2.5 text-center font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                        {entry.sumberSampah}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.kardusKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.botolKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.kertasKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.daurUlangLainnyaKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.residuKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.mudahTeruraiKg)}
                      </td>
                      <td className="py-2 px-2.5 text-center font-bold text-slate-900 dark:text-white whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                        {entry.petugas}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-emerald-700 dark:text-emerald-300 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.olahDaurUlangKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.olahResiduKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-100 dark:border-slate-800">
                        {formatKgId(entry.olahMudahTeruraiKg)}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => openEditModal(entry)}
                          aria-label={`Edit entri ${entry.dateLabel} ${entry.sumberSampah}`}
                          className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#0054A6] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}

                {/* Live Summary TOTAL Footer Row */}
                {filteredEntries.length > 0 && (
                  <tr className="bg-sky-50/80 dark:bg-slate-900 font-bold border-t-2 border-[#0054A6]/30 text-xs">
                    <td
                      colSpan={3}
                      className="py-2.5 px-3 text-right text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700"
                    >
                      TOTAL ({filteredEntries.length} entri)
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.kardus, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.botol, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.kertas, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.lainnya, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.residu, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.mudahTerurai, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.totalMasuk, false)} kg
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.olahDaurUlang, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.olahResidu, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums border-r border-slate-200 dark:border-slate-700">
                      {formatKgId(totals.olahMudahTerurai, false)}
                    </td>
                    <td className="py-2.5 px-2 text-center text-[10px] font-mono text-slate-500">
                      kg
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: INPUT CEPAT HARIAN (ERGONOMIC FLOOR-BY-FLOOR ENTRY FOR TPS OFFICERS) */}
      {activeTab === 'quick_entry' && (
        <form
          onSubmit={handleQuickSubmit}
          className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Input Cepat Harian Pengelolaan Sampah di TPS
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tanggal dan nama petugas tetap tersimpan otomatis agar pencatatan beruntun dari Basement hingga
                Lantai 9 selesai lebih cepat. Gunakan koma atau titik (contoh: 3,45).
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-[#00A651] dark:text-emerald-400 whitespace-nowrap">
              {formatIsoToExcelDate(quickForm.date)} · {derivePeriodLabelFromIso(quickForm.date)}
            </span>
          </div>

          {quickFeedback && (
            <div
              className={`rounded-lg px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 border ${
                quickFeedback.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-[#EFF6FC] dark:bg-sky-950/40 border-[#B8D4EE] dark:border-sky-800 text-[#003B73] dark:text-sky-200'
              }`}
            >
              {quickFeedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#0054A6] shrink-0" />
              )}
              <span>{quickFeedback.text}</span>
            </div>
          )}

          {/* Row 1: Date, Sumber Sampah, Petugas */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                (B) Hari &amp; Tanggal Masuk TPS *
              </label>
              <input
                type="date"
                required
                value={quickForm.date}
                onChange={(e) => setQuickForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                (C) Sumber Sampah *
              </label>
              <select
                value={quickForm.sumberSampah}
                onChange={(e) => setQuickForm((f) => ({ ...f, sumberSampah: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              >
                {DOMESTIC_WASTE_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
                <option value="__CUSTOM__">Sumber Lainnya (Ketik Manual)...</option>
              </select>
              {quickForm.sumberSampah === '__CUSTOM__' && (
                <input
                  type="text"
                  value={quickForm.customSumber}
                  onChange={(e) => setQuickForm((f) => ({ ...f, customSumber: e.target.value }))}
                  placeholder="Contoh: Area Parkir / Gudang Farmasi"
                  className="mt-2 w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                (J) Nama &amp; Paraf Petugas Pencatat *
              </label>
              <input
                type="text"
                list="tps-officer-presets"
                required
                value={quickForm.petugas}
                onChange={(e) => setQuickForm((f) => ({ ...f, petugas: e.target.value }))}
                placeholder="Firdaus / Iqbal / Arif"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
              <datalist id="tps-officer-presets">
                {availableOfficers.map((off) => (
                  <option key={off} value={off} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Section: Sampah Masuk / di-angkut ke TPS (D - I) */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <p className="text-xs font-bold text-[#0054A6] dark:text-sky-300">
              Sampah Masuk / di-angkut ke TPS (Kg)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { key: 'kardusKg', label: '(D) Kardus' },
                { key: 'botolKg', label: '(E) Botol' },
                { key: 'kertasKg', label: '(F) Kertas' },
                { key: 'daurUlangLainnyaKg', label: '(G) Daur Ulang Lain' },
                { key: 'residuKg', label: '(H) Residu' },
                { key: 'mudahTeruraiKg', label: '(I) Mudah Terurai' },
              ].map((field) => (
                <div key={field.key}>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {field.label}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={quickForm[field.key as keyof WasteFormState]}
                    onChange={(e) =>
                      setQuickForm((f) => ({ ...f, [field.key]: e.target.value }))
                    }
                    placeholder="0,00"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Section: Pengolahan Sampah (K - M) */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <p className="text-xs font-bold text-[#00A651] dark:text-emerald-400">
              Pengolahan Sampah di TPS (Opsional — Kg)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { key: 'olahDaurUlangKg', label: '(K) Sampah Daur Ulang / Digunakan Kembali (Kg)' },
                { key: 'olahResiduKg', label: '(L) Residu (Kg)' },
                { key: 'olahMudahTeruraiKg', label: '(M) Mudah Terurai (Kg)' },
              ].map((field) => (
                <div key={field.key}>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {field.label}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={quickForm[field.key as keyof WasteFormState]}
                    onChange={(e) =>
                      setQuickForm((f) => ({ ...f, [field.key]: e.target.value }))
                    }
                    placeholder="0,00"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00A651]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('logbook')}
              className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
            >
              ← Kembali ke Tabel Log Book TPS
            </button>
            <button
              type="submit"
              disabled={quickSaving}
              className="min-h-[42px] px-5 rounded-lg bg-[#00A651] hover:bg-[#008A43] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Recycle className="w-4 h-4" />
              <span>{quickSaving ? 'Menyimpan...' : 'Simpan ke Log Book TPS'}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: ANALITIK & REKAP PER SUMBER SAMPAH */}
      {activeTab === 'analytics' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Stacked Bar Chart per Sumber Sampah */}
            <div className="lg:col-span-7 min-w-0 overflow-hidden bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-4">
                Sebaran Timbulan Sampah Domestik per Sumber / Lantai (Kg)
              </h3>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sourceRecapRows} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                    <XAxis
                      dataKey="sumber"
                      interval={0}
                      tick={{ fontSize: 10, fill: chartTickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chartTickColor }}
                      axisLine={false}
                      tickLine={false}
                      unit=" kg"
                    />
                    <Tooltip
                      formatter={(val: unknown) => [`${formatKgId(Number(val), false)} kg`, '']}
                      contentStyle={{
                        borderRadius: 8,
                        borderColor: isDark ? '#334155' : '#CBD5E1',
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        color: isDark ? '#F8FAFC' : '#0F172A',
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="daurUlang" name="Daur Ulang (Kg)" stackId="w" fill="#00A651" maxBarSize={32} isAnimationActive={false} />
                    <Bar dataKey="residu" name="Residu (Kg)" stackId="w" fill="#0054A6" maxBarSize={32} isAnimationActive={false} />
                    <Bar
                      dataKey="mudahTerurai"
                      name="Mudah Terurai (Kg)"
                      stackId="w"
                      fill="#003B73"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Composition Bar Chart */}
            <div className="lg:col-span-5 min-w-0 overflow-hidden bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-4">
                Komposisi Jenis Sampah Masuk (Kg)
              </h3>
              <div className="h-[195px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={compositionChartData}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 6, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: chartTickColor }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={106}
                      tick={{ fontSize: 11, fill: chartTickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: unknown) => [`${formatKgId(Number(val), false)} kg`, 'Berat']}
                      contentStyle={{
                        borderRadius: 8,
                        borderColor: isDark ? '#334155' : '#CBD5E1',
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        color: isDark ? '#F8FAFC' : '#0F172A',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="kg" radius={[0, 5, 5, 0]} maxBarSize={20} isAnimationActive={false}>
                      {compositionChartData.map((entry) => (
                        <Cell key={entry.label} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Aktivitas Petugas Pencatat TPS
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  {officerRecap.map((off) => (
                    <span key={off.petugas} className="text-slate-600 dark:text-slate-300">
                      <strong className="text-slate-900 dark:text-white">{off.petugas}</strong>:{' '}
                      <span className="font-mono tabular-nums">
                        {off.entries} entri ({formatKgId(off.totalKg, false)} kg)
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Recapitulation Table per Sumber Sampah */}
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                  Rekapitulasi Timbulan Sampah Domestik per Sumber / Lantai
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Klik baris sumber mana pun untuk memfilter Log Book Harian TPS berdasarkan sumber tersebut.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportLogbook}
                className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Export Log Book</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px] text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-4">Sumber Sampah</th>
                    <th className="py-3 px-3 text-center">Jumlah Entri</th>
                    <th className="py-3 px-3 text-right">Daur Ulang (Kg)</th>
                    <th className="py-3 px-3 text-right">Residu (Kg)</th>
                    <th className="py-3 px-3 text-right">Mudah Terurai (Kg)</th>
                    <th className="py-3 px-3 text-right">Total Masuk (Kg)</th>
                    <th className="py-3 px-4 text-right">Pengolahan (Kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sourceRecapRows.map((row) => (
                    <tr
                      key={row.sumber}
                      onClick={() => {
                        setSelectedSource(row.sumber);
                        setActiveTab('logbook');
                      }}
                      className="hover:bg-sky-50/50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        {row.sumber}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        {row.count}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                        {formatKgId(row.daurUlang, false)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                        {formatKgId(row.residu, false)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                        {formatKgId(row.mudahTerurai, false)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatKgId(row.totalMasuk, false)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatKgId(row.totalOlah, false)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-sky-50/70 dark:bg-slate-900 font-bold border-t-2 border-[#0054A6]/30">
                    <td className="py-3 px-4 text-slate-900 dark:text-white">TOTAL</td>
                    <td className="py-3 px-3 text-center font-mono text-slate-900 dark:text-white tabular-nums">
                      {filteredEntries.length}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                      {formatKgId(totals.daurUlang, false)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                      {formatKgId(totals.residu, false)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                      {formatKgId(totals.mudahTerurai, false)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-900 dark:text-white tabular-nums">
                      {formatKgId(totals.totalMasuk, false)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-white tabular-nums">
                      {formatKgId(totals.totalOlah, false)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      {modalMode !== 'closed' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={modalMode === 'create' ? 'Catat Sampah Harian TPS' : 'Edit Pencatatan Sampah TPS'}
        >
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl my-auto overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#00A651] dark:text-emerald-400">
                  Formulir Pencatatan Harian Pengelolaan Sampah di TPS
                </p>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {modalMode === 'create'
                    ? 'Catat Sampah Domestik Baru'
                    : `Edit Pencatatan · ${editingEntry?.dateLabel} (${editingEntry?.sumberSampah})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalMode('closed')}
                aria-label="Tutup modal"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-5 space-y-4">
              {modalError && (
                <p className="text-xs font-medium text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 rounded-lg px-3.5 py-2.5">
                  {modalError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    (B) Tanggal Masuk TPS *
                  </label>
                  <input
                    type="date"
                    required
                    value={modalForm.date}
                    onChange={(e) => setModalForm((f) => ({ ...f, date: e.target.value }))}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    (C) Sumber Sampah *
                  </label>
                  <select
                    value={modalForm.sumberSampah}
                    onChange={(e) => setModalForm((f) => ({ ...f, sumberSampah: e.target.value }))}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    {DOMESTIC_WASTE_SOURCES.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                    <option value="__CUSTOM__">Sumber Lainnya...</option>
                  </select>
                  {modalForm.sumberSampah === '__CUSTOM__' && (
                    <input
                      type="text"
                      value={modalForm.customSumber}
                      onChange={(e) => setModalForm((f) => ({ ...f, customSumber: e.target.value }))}
                      placeholder="Nama sumber / area"
                      className="mt-1.5 w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    (J) Petugas Pencatat *
                  </label>
                  <input
                    type="text"
                    required
                    value={modalForm.petugas}
                    onChange={(e) => setModalForm((f) => ({ ...f, petugas: e.target.value }))}
                    placeholder="Firdaus / Iqbal / Arif"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-bold text-[#0054A6] dark:text-sky-300">
                  Sampah Masuk / di-angkut ke TPS (Kg)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'kardusKg', label: '(D) Kardus (Kg)' },
                    { key: 'botolKg', label: '(E) Botol (Kg)' },
                    { key: 'kertasKg', label: '(F) Kertas (Kg)' },
                    { key: 'daurUlangLainnyaKg', label: '(G) Daur Ulang Lain (Kg)' },
                    { key: 'residuKg', label: '(H) Residu (Kg)' },
                    { key: 'mudahTeruraiKg', label: '(I) Mudah Terurai (Kg)' },
                  ].map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {field.label}
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={modalForm[field.key as keyof WasteFormState]}
                        onChange={(e) =>
                          setModalForm((f) => ({ ...f, [field.key]: e.target.value }))
                        }
                        placeholder="0,00"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-bold text-[#00A651] dark:text-emerald-400">
                  Pengolahan Sampah (Kg)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'olahDaurUlangKg', label: '(K) Daur Ulang (Kg)' },
                    { key: 'olahResiduKg', label: '(L) Residu (Kg)' },
                    { key: 'olahMudahTeruraiKg', label: '(M) Mudah Terurai (Kg)' },
                  ].map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {field.label}
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={modalForm[field.key as keyof WasteFormState]}
                        onChange={(e) =>
                          setModalForm((f) => ({ ...f, [field.key]: e.target.value }))
                        }
                        placeholder="0,00"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00A651]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  {modalMode === 'edit' && user.role === 'ADMIN' && (
                    <button
                      type="button"
                      disabled={modalSaving}
                      onClick={handleDeleteCurrent}
                      className="min-h-[38px] px-3 rounded-lg border border-[#B8D4EE] dark:border-sky-800 text-[#0054A6] dark:text-sky-300 hover:bg-[#EFF6FC] dark:hover:bg-sky-950/50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Baris</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalMode('closed')}
                    className="min-h-[38px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={modalSaving}
                    className="min-h-[38px] px-5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                  >
                    {modalSaving ? 'Menyimpan...' : modalMode === 'create' ? 'Simpan Pencatatan' : 'Perbarui Data'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
