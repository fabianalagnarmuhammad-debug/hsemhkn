import { DataVerificationControl } from './DataVerificationControl';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Flame,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  SUMATO_DEFAULT_CAPACITY_KG,
  SUMATO_DEFAULT_EXP_DATE,
  SUMATO_DEFAULT_MODEL,
  SUMATO_DEFAULT_TYPE,
  SUMATO_FLOORS_ORDER,
} from '../data/sumatoSeed';
import type { SessionUser, SumatoFloorGroup, SumatoUnit } from '../types/hse';
import { formatDaysCountdown, formatIndoDateShort, parseAparExpDate } from '../utils/aparExpiry';
import {
  buildSumatoInventoryReport,
  buildSumatoRekapReport,
  type PrintableReportData,
} from '../utils/exportHelpers';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface SumatoSectionHandle {
  openCreateModal: () => void;
  triggerExcelImport: () => void;
  exportCurrent: () => void;
}

interface SumatoSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  sumatoUnits: SumatoUnit[];
  onCreateSumato: (payload: Partial<SumatoUnit>) => Promise<void>;
  onUpdateSumato: (id: string, payload: Partial<SumatoUnit>) => Promise<void>;
  onDeleteSumato: (id: string) => Promise<void>;
  onImportSumato: (units: Partial<SumatoUnit>[]) => Promise<number>;
  onOpenPrintReport: (report: PrintableReportData) => void;
}

type SumatoTab = 'inventory' | 'rekap';
type SumatoExpiryFilter = 'ALL' | 'ATTENTION' | 'SAFE';

interface SumatoFormState {
  nomor: string;
  lantai: SumatoFloorGroup;
  posisi: string;
  namaApar: string;
  jenis: string;
  kapasitasKg: string;
  expDate: string;
  pic: string;
  keterangan: string;
}

function createEmptySumatoForm(defaultFloor: SumatoFloorGroup): SumatoFormState {
  return {
    nomor: '',
    lantai: defaultFloor,
    posisi: '',
    namaApar: SUMATO_DEFAULT_MODEL,
    jenis: SUMATO_DEFAULT_TYPE,
    kapasitasKg: String(SUMATO_DEFAULT_CAPACITY_KG),
    expDate: SUMATO_DEFAULT_EXP_DATE,
    pic: 'Dedi Handoko',
    keterangan: '',
  };
}

interface SumatoExpiryMeta {
  daysRemaining: number | null;
  isExpired: boolean;
  isWithin90Days: boolean;
  label: string;
  formattedDate: string;
}

function evaluateSumatoExpiry(expDate: string, now: Date = new Date()): SumatoExpiryMeta {
  const parsed = parseAparExpDate(expDate);
  if (!parsed) {
    return {
      daysRemaining: null,
      isExpired: false,
      isWithin90Days: false,
      label: expDate || '-',
      formattedDate: expDate || '-',
    };
  }
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const expUtc = Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  const days = Math.round((expUtc - todayUtc) / 86_400_000);
  return {
    daysRemaining: days,
    isExpired: days < 0,
    isWithin90Days: days <= 90,
    label: formatDaysCountdown(days),
    formattedDate: formatIndoDateShort(parsed),
  };
}

function normalizeParsedFloor(raw: string, fallback: SumatoFloorGroup): SumatoFloorGroup {
  const up = raw.trim().toUpperCase();
  const exact = SUMATO_FLOORS_ORDER.find((f) => f === up);
  if (exact) return exact;
  if (up.includes('BASEMENT')) return 'BASEMENT';
  if (up.includes('LANTAI 10') || up.includes('LT 10') || up.includes('LT. 10')) return 'LANTAI 10';
  if (up.includes('ROOF')) return 'ROOFTOP';
  for (const num of ['9', '8', '7', '6', '5', '3', '2', '1']) {
    if (up.includes(`LANTAI ${num}`) || up.includes(`LT ${num}`) || up.includes(`LT.${num}`)) {
      return `LANTAI ${num}` as SumatoFloorGroup;
    }
  }
  return fallback;
}

function parseExcelToSumatoUnits(
  rows: unknown[][],
  fallbackFloor: SumatoFloorGroup
): Partial<SumatoUnit>[] {
  let headerRowIdx = -1;
  let colPosisi = -1;
  let colJenis = -1;
  let colKap = -1;
  let colExp = -1;
  let colNomor = -1;
  let colKet = -1;
  let colLantai = -1;

  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const cells = rows[i].map((c) => String(c ?? '').trim().toUpperCase());
    const idxPos = cells.findIndex((c) => c === 'POSISI' || c.includes('POSISI') || c.includes('LOKASI'));
    const idxNom = cells.findIndex((c) => c === 'NOMOR' || c.includes('NOMOR') || c.includes('NO. UNIT'));
    if (idxPos >= 0 && idxNom >= 0) {
      headerRowIdx = i;
      colPosisi = idxPos;
      colNomor = idxNom;
      colJenis = cells.findIndex((c) => c === 'JENIS' || c.includes('JENIS'));
      colKap = cells.findIndex((c) => c.includes('KAP'));
      colExp = cells.findIndex((c) => c.includes('EXP') || c.includes('BERLAKU') || c.includes('KEDALUWARSA') || c.includes('KADALUARSA'));
      colKet = cells.findIndex((c) => c.includes('KET'));
      colLantai = cells.findIndex((c) => c === 'LANTAI' || c.includes('LANTAI'));
      break;
    }
  }

  if (headerRowIdx === -1) return [];

  const parsed: Partial<SumatoUnit>[] = [];
  let currentFloor: SumatoFloorGroup = fallbackFloor;

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row) || row.every((c) => String(c ?? '').trim() === '')) continue;

    const firstCell = String(row[0] ?? '').trim().toUpperCase();
    const posCell = colPosisi >= 0 ? String(row[colPosisi] ?? '').trim() : '';
    const nomorCell = colNomor >= 0 ? String(row[colNomor] ?? '').trim() : '';

    if (firstCell.includes('REKAPITULASI') || firstCell === 'TOTAL') break;

    // Detect floor banner row e.g. "BASEMENT — Jumlah: 34 SUMATO" or "LANTAI 10 — Jumlah: 14 SUMATO"
    if (!nomorCell) {
      const joined = `${firstCell} ${posCell.toUpperCase()}`;
      if (joined.includes('BASEMENT') || joined.includes('LANTAI') || joined.includes('ROOFTOP')) {
        currentFloor = normalizeParsedFloor(joined, currentFloor);
      }
      continue;
    }

    if (!posCell) continue;

    const floorCell = colLantai >= 0 ? String(row[colLantai] ?? '').trim() : '';
    const kapRaw = colKap >= 0 ? String(row[colKap] ?? '').trim().replace(',', '.') : '';
    const kapVal = Number(kapRaw);

    const rawJenis =
      colJenis >= 0 ? String(row[colJenis] ?? '').trim().toUpperCase() : '';
    const normalizedJenis = !rawJenis || rawJenis === 'SUMATO' ? SUMATO_DEFAULT_TYPE : rawJenis;

    parsed.push({
      lantai: floorCell ? normalizeParsedFloor(floorCell, currentFloor) : currentFloor,
      posisi: posCell.toUpperCase(),
      namaApar: SUMATO_DEFAULT_MODEL,
      jenis: normalizedJenis,
      kapasitasKg: Number.isFinite(kapVal) && kapVal > 0 ? kapVal : SUMATO_DEFAULT_CAPACITY_KG,
      expDate: colExp >= 0 ? String(row[colExp] ?? SUMATO_DEFAULT_EXP_DATE).trim() || SUMATO_DEFAULT_EXP_DATE : SUMATO_DEFAULT_EXP_DATE,
      nomor: nomorCell.toUpperCase(),
      keterangan: colKet >= 0 ? String(row[colKet] ?? '').trim() : '',
    });
  }

  return parsed;
}

export const SumatoSection = forwardRef<SumatoSectionHandle, SumatoSectionProps>(
  function SumatoSection(
    {
      user,
      theme,
      sumatoUnits,
      onCreateSumato,
      onUpdateSumato,
      onDeleteSumato,
      onImportSumato,
      onOpenPrintReport,
    },
    ref
  ) {
    const [activeTab, setActiveTab] = useState<SumatoTab>('inventory');
    const [selectedFloor, setSelectedFloor] = useState<'ALL' | SumatoFloorGroup>('ALL');
    const [expiryFilter, setExpiryFilter] = useState<SumatoExpiryFilter>('ALL');
    const [searchQuery, setSearchQuery] = useState('');

    // Create / Edit modal state
    const [modalMode, setModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
    const [editingUnit, setEditingUnit] = useState<SumatoUnit | null>(null);
    const [formState, setFormState] = useState<SumatoFormState>(() => createEmptySumatoForm('BASEMENT'));
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    // Draf otomatis formulir unit Sumato (per mode + unit)
    const [savedDraft, setSavedDraft] = useState<FormDraftEnvelope<SumatoFormState> | null>(null);
    const [draftBannerVisible, setDraftBannerVisible] = useState(false);
    const [draftDiscardOpen, setDraftDiscardOpen] = useState(false);
    const [initialFingerprint, setInitialFingerprint] = useState('');
    const draftKey =
      modalMode === 'edit' && editingUnit
        ? `mhkn_hse_sumato_draft_v1:edit:${editingUnit.id}`
        : 'mhkn_hse_sumato_draft_v1:baru';
    const draftFingerprint = useMemo(() => JSON.stringify(formState), [formState]);
    const {
      savedAt: draftSavedAt,
      warning: draftWarning,
      resetTouched: resetDraftTouched,
      setSavedAt: setDraftSavedAt,
    } = useFormDraftAutosave<SumatoFormState>({
      key: draftKey,
      enabled: modalMode !== 'closed' && !draftBannerVisible,
      fingerprint: draftFingerprint,
      initialFingerprint,
      buildDraft: () => formState,
      onSaved: (savedAt, photosDropped) =>
        setSavedDraft({ savedAt, photosDropped, data: formState }),
    });

    const openDraftFor = (key: string, initial: SumatoFormState) => {
      resetDraftTouched();
      setInitialFingerprint(JSON.stringify(initial));
      const existing = readFormDraft<SumatoFormState>(key);
      setSavedDraft(existing);
      setDraftBannerVisible(Boolean(existing));
    };

    const resumeDraft = () => {
      if (!savedDraft) return;
      setFormState(savedDraft.data);
      setInitialFingerprint(JSON.stringify(savedDraft.data));
      resetDraftTouched();
      setDraftSavedAt(savedDraft.savedAt);
      setDraftBannerVisible(false);
      setFormError(null);
    };

    const discardDraft = () => {
      clearFormDraft(draftKey);
      setSavedDraft(null);
      setDraftBannerVisible(false);
      setDraftDiscardOpen(false);
    };

    // Import feedback state
    const excelInputRef = useRef<HTMLInputElement | null>(null);
    const [importing, setImporting] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    const isDark = theme === 'dark';
    const chartGridColor = isDark ? '#1E293B' : '#E2E8F0';
    const chartTickColor = isDark ? '#94A3B8' : '#475569';
    const chartTooltipStyle = {
      borderRadius: 8,
      borderColor: isDark ? '#334155' : '#CBD5E1',
      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
      color: isDark ? '#F8FAFC' : '#0F172A',
      fontSize: 12,
    };

    const sortedUnits = useMemo(() => {
      const floorIndex = (fl: SumatoFloorGroup) => {
        const idx = SUMATO_FLOORS_ORDER.indexOf(fl);
        return idx === -1 ? 999 : idx;
      };
      return [...sumatoUnits].sort((a, b) => {
        const fa = floorIndex(a.lantai);
        const fb = floorIndex(b.lantai);
        if (fa !== fb) return fa - fb;
        return a.no - b.no || a.nomor.localeCompare(b.nomor);
      });
    }, [sumatoUnits]);

    const ym = useYearMonthFilter(sortedUnits, (u) => u.expDate);

    const expiryMap = useMemo(() => {
      const now = new Date();
      const map = new Map<string, SumatoExpiryMeta>();
      for (const u of sortedUnits) {
        map.set(u.id, evaluateSumatoExpiry(u.expDate, now));
      }
      return map;
    }, [sortedUnits]);

    const activeFloors = useMemo(() => {
      const present = new Set(sortedUnits.map((u) => u.lantai));
      const ordered = SUMATO_FLOORS_ORDER.filter((fl) => present.has(fl));
      const extra = Array.from(present).filter((fl) => !ordered.includes(fl));
      return [...ordered, ...extra];
    }, [sortedUnits]);

    const stats = useMemo(() => {
      const total = sortedUnits.length;
      const basementCount = sortedUnits.filter((u) => u.lantai === 'BASEMENT').length;
      const lt10Count = sortedUnits.filter((u) => u.lantai === 'LANTAI 10').length;
      const otherFloorCount = total - basementCount - lt10Count;
      const totalKg =
        Math.round(sortedUnits.reduce((acc, u) => acc + (u.kapasitasKg || 0), 0) * 100) / 100;

      let attentionCount = 0;
      let expiredCount = 0;
      let nearestDays: number | null = null;
      let nearestFormatted = '-';

      for (const u of sortedUnits) {
        const meta = expiryMap.get(u.id);
        if (!meta) continue;
        if (meta.isExpired) expiredCount++;
        if (meta.isWithin90Days) attentionCount++;
        if (meta.daysRemaining !== null && (nearestDays === null || meta.daysRemaining < nearestDays)) {
          nearestDays = meta.daysRemaining;
          nearestFormatted = meta.formattedDate;
        }
      }

      return {
        total,
        floorCount: activeFloors.length,
        basementCount,
        lt10Count,
        otherFloorCount,
        totalKg,
        attentionCount,
        expiredCount,
        safeCount: total - attentionCount,
        nearestDays,
        nearestFormatted,
      };
    }, [sortedUnits, activeFloors.length, expiryMap]);

    const filteredUnits = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return ym.filtered.filter((u) => {
        if (selectedFloor !== 'ALL' && u.lantai !== selectedFloor) return false;
        const meta = expiryMap.get(u.id);
        if (expiryFilter === 'ATTENTION' && !meta?.isWithin90Days) return false;
        if (expiryFilter === 'SAFE' && meta?.isWithin90Days) return false;
        if (q) {
          const hay = `${u.nomor} ${u.posisi} ${u.lantai} ${u.namaApar ?? SUMATO_DEFAULT_MODEL} ${u.jenis} ${u.expDate} ${u.keterangan ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }, [ym.filtered, selectedFloor, expiryFilter, searchQuery, expiryMap]);

    const groupedFiltered = useMemo(() => {
      const map = new Map<SumatoFloorGroup, SumatoUnit[]>();
      for (const u of filteredUnits) {
        const arr = map.get(u.lantai) ?? [];
        arr.push(u);
        map.set(u.lantai, arr);
      }
      const floors = Array.from(map.keys()).sort((a, b) => {
        const ia = SUMATO_FLOORS_ORDER.indexOf(a);
        const ib = SUMATO_FLOORS_ORDER.indexOf(b);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      });
      return floors.map((floor) => ({
        floor,
        units: map.get(floor) ?? [],
      }));
    }, [filteredUnits]);

    const rekapRows = useMemo(() => {
      return activeFloors.map((floor) => {
        const floorUnits = sortedUnits.filter((u) => u.lantai === floor);
        const totalKg =
          Math.round(floorUnits.reduce((acc, u) => acc + (u.kapasitasKg || 0), 0) * 100) / 100;
        const pct = sortedUnits.length > 0 ? Math.round((floorUnits.length / sortedUnits.length) * 100) : 0;
        const expSet = Array.from(new Set(floorUnits.map((u) => u.expDate).filter(Boolean)));
        return {
          floor,
          count: floorUnits.length,
          totalKg,
          pct,
          expLabel: expSet.join(', ') || '-',
        };
      });
    }, [activeFloors, sortedUnits]);

    const openCreateModal = () => {
      const defaultFloor: SumatoFloorGroup = selectedFloor === 'ALL' ? 'BASEMENT' : selectedFloor;
      setEditingUnit(null);
      const initial = createEmptySumatoForm(defaultFloor);
      setFormState(initial);
      openDraftFor('mhkn_hse_sumato_draft_v1:baru', initial);
      setFormError(null);
      setConfirmDelete(false);
      setModalMode('create');
    };

    const openEditModal = (unit: SumatoUnit) => {
      setEditingUnit(unit);
      const initial: SumatoFormState = {
        nomor: unit.nomor,
        lantai: unit.lantai,
        posisi: unit.posisi,
        namaApar: unit.namaApar?.trim() || SUMATO_DEFAULT_MODEL,
        jenis: unit.jenis && unit.jenis !== 'SUMATO' ? unit.jenis : SUMATO_DEFAULT_TYPE,
        kapasitasKg: String(unit.kapasitasKg ?? SUMATO_DEFAULT_CAPACITY_KG),
        expDate: unit.expDate || SUMATO_DEFAULT_EXP_DATE,
        pic: unit.pic || 'Dedi Handoko',
        keterangan: unit.keterangan ?? '',
      };
      setFormState(initial);
      openDraftFor(`mhkn_hse_sumato_draft_v1:edit:${unit.id}`, initial);
      setFormError(null);
      setConfirmDelete(false);
      setModalMode('edit');
    };

    const handleExportCurrent = () => {
      if (activeTab === 'rekap') {
        onOpenPrintReport(buildSumatoRekapReport(sortedUnits, user.name));
        return;
      }
      onOpenPrintReport(
        buildSumatoInventoryReport(filteredUnits, {
          floorLabel: selectedFloor === 'ALL' ? 'Semua Lantai' : selectedFloor,
          preparedBy: user.name,
        })
      );
    };

    useImperativeHandle(ref, () => ({
      openCreateModal,
      triggerExcelImport: () => excelInputRef.current?.click(),
      exportCurrent: handleExportCurrent,
    }));

    const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setImporting(true);
      setFeedback(null);
      try {
        const XLSX = await import('xlsx');
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const fallbackFloor: SumatoFloorGroup = selectedFloor === 'ALL' ? 'BASEMENT' : selectedFloor;
        const parsedUnits: Partial<SumatoUnit>[] = [];
        for (const sheetName of wb.SheetNames) {
          const sheet = wb.Sheets[sheetName];
          if (!sheet) continue;
          const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
          parsedUnits.push(...parseExcelToSumatoUnits(rows, fallbackFloor));
        }
        if (parsedUnits.length === 0) {
          throw new Error(
            'Tidak ditemukan kolom inventaris APAR Sumato yang sesuai (POSISI, JENIS, KAP, EXP, NOMOR) pada file Excel.'
          );
        }
        const importedCount = await onImportSumato(parsedUnits);
        setFeedback({
          type: 'ok',
          text: `Berhasil meng-import ${importedCount} unit APAR Sumato baru dari "${file.name}".`,
        });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Gagal meng-import file inventaris APAR Sumato.',
        });
      } finally {
        setImporting(false);
      }
    };

    const handleSaveForm = async (e: React.FormEvent) => {
      e.preventDefault();
      setFormError(null);
      const nomor = formState.nomor.trim().toUpperCase();
      const posisi = formState.posisi.trim().toUpperCase();
      if (!nomor || !posisi) {
        setFormError('Nomor dan Posisi APAR Sumato wajib diisi.');
        return;
      }
      const kap = Number(formState.kapasitasKg.replace(',', '.'));
      if (!Number.isFinite(kap) || kap <= 0) {
        setFormError('Kapasitas (kg) harus berupa angka lebih dari 0 (contoh: 0.5).');
        return;
      }

      const payload: Partial<SumatoUnit> = {
        nomor,
        lantai: formState.lantai,
        posisi,
        namaApar: formState.namaApar.trim().toUpperCase() || SUMATO_DEFAULT_MODEL,
        jenis: formState.jenis.trim().toUpperCase() || SUMATO_DEFAULT_TYPE,
        kapasitasKg: kap,
        expDate: formState.expDate.trim() || SUMATO_DEFAULT_EXP_DATE,
        pic: formState.pic.trim() || 'Dedi Handoko',
        keterangan: formState.keterangan.trim(),
      };

      setSaving(true);
      try {
        if (modalMode === 'create') {
          await onCreateSumato(payload);
          setFeedback({ type: 'ok', text: `Unit APAR Sumato ${nomor} berhasil ditambahkan.` });
        } else if (editingUnit) {
          await onUpdateSumato(editingUnit.id, payload);
          setFeedback({ type: 'ok', text: `Data APAR Sumato ${nomor} berhasil diperbarui.` });
        }
        clearFormDraft(draftKey);
        setSavedDraft(null);
        setDraftBannerVisible(false);
        setModalMode('closed');
        setEditingUnit(null);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data APAR Sumato.');
      } finally {
        setSaving(false);
      }
    };

    const handleDeleteUnit = async () => {
      if (!editingUnit) return;
      setSaving(true);
      setFormError(null);
      try {
        const deletedNomor = editingUnit.nomor;
        await onDeleteSumato(editingUnit.id);
        clearFormDraft(draftKey);
        setSavedDraft(null);
        setModalMode('closed');
        setEditingUnit(null);
        setConfirmDelete(false);
        setFeedback({ type: 'ok', text: `Unit APAR Sumato ${deletedNomor} berhasil dihapus.` });
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menghapus unit APAR Sumato.');
      } finally {
        setSaving(false);
      }
    };

    return (
      <div className="space-y-5">
        {/* Hidden Excel Import Input controlled by top toolbar */}
        <input
          ref={excelInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleExcelImport}
          className="hidden"
          disabled={importing}
        />

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-[#EFF6FC] dark:bg-sky-950/40 border-[#B8D4EE] dark:border-sky-800 text-[#003B73] dark:text-sky-200'
            }`}
          >
            <span className="flex items-center gap-2">
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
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
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Unit APAR Sumato</p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {stats.total}
              </p>
              <span className="text-xs font-medium text-[#0054A6] dark:text-sky-400">
                {stats.floorCount} Area / Lantai
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Data Inventaris Panel &amp; Pompa MHKN
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Distribusi Per Lantai</p>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono tabular-nums">
              <span className="text-xl sm:text-2xl font-bold text-[#0054A6] dark:text-sky-400">
                {stats.basementCount}
                <span className="font-sans text-[11px] font-medium text-slate-500 ml-1">Basement</span>
              </span>
              <span className="text-xl sm:text-2xl font-bold text-[#00A651] dark:text-emerald-400">
                {stats.lt10Count}
                <span className="font-sans text-[11px] font-medium text-slate-500 ml-1">Lantai 10</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {stats.otherFloorCount > 0
                ? `+${stats.otherFloorCount} unit di lantai lainnya`
                : 'LVMDP, GWT, Hydrant Pump, Chiller & RO'}
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Kapasitas Media</p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {stats.totalKg.toLocaleString('id-ID', {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 2,
                })}{' '}
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">kg</span>
              </p>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                0,5 kg/unit
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Nama APAR: <strong className="text-slate-700 dark:text-slate-200">SM-05</strong> · Isi:{' '}
              <strong className="text-slate-700 dark:text-slate-200">POWDER</strong>
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Status Masa Berlaku (Exp)</p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p
                className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${
                  stats.attentionCount > 0
                    ? 'text-[#0054A6] dark:text-sky-300'
                    : 'text-[#00A651] dark:text-emerald-400'
                }`}
              >
                {stats.attentionCount > 0 ? stats.attentionCount : stats.safeCount}
              </p>
              <span
                className={`text-xs font-semibold inline-flex items-center gap-1 ${
                  stats.attentionCount > 0
                    ? 'text-[#0054A6] dark:text-sky-300'
                    : 'text-[#008742] dark:text-emerald-400'
                }`}
              >
                {stats.attentionCount > 0 ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Perlu Perhatian</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Semua Aktif</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
              Exp terdekat: {stats.nearestFormatted}
            </p>
          </div>
        </div>

        {/* Sub-Tabs: Data Inventaris & Rekapitulasi (No Inspection Card / Checklist per user request) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'inventory'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Data Inventaris ({sortedUnits.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rekap')}
              className={`min-h-[36px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'rekap'
                  ? 'bg-white dark:bg-[#111C2E] text-[#0054A6] dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Rekapitulasi Per Lantai</span>
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mode Inventaris Aset · Tanpa Kartu Pemeriksaan / Ceklis Bulanan
          </p>
        </div>

        {activeTab === 'inventory' ? (
          <div className="space-y-4">
            {/* Search & Filter Toolbar */}
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-6 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nomor (SB-01, SL10-35), posisi panel/pompa, lantai, atau keterangan..."
                    aria-label="Cari inventaris APAR Sumato"
                    className="w-full h-10 pl-9 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Bersihkan pencarian"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="md:col-span-3">
                  <select
                    value={selectedFloor}
                    onChange={(e) => setSelectedFloor(e.target.value as 'ALL' | SumatoFloorGroup)}
                    aria-label="Filter lantai APAR Sumato"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    <option value="ALL">Semua Lantai ({sortedUnits.length})</option>
                    {activeFloors.map((fl) => {
                      const cnt = sortedUnits.filter((u) => u.lantai === fl).length;
                      return (
                        <option key={fl} value={fl}>
                          {fl} ({cnt})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <select
                    value={expiryFilter}
                    onChange={(e) => setExpiryFilter(e.target.value as SumatoExpiryFilter)}
                    aria-label="Filter masa berlaku APAR Sumato"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  >
                    <option value="ALL">Semua Masa Berlaku</option>
                    <option value="ATTENTION">Perlu Perhatian (≤ 90 Hari / Expired)</option>
                    <option value="SAFE">Aktif &amp; Aman (&gt; 90 Hari)</option>
                  </select>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <YearMonthFilter
                  idPrefix="sumato"
                  year={ym.year}
                  month={ym.month}
                  onYearChange={ym.setYear}
                  onMonthChange={ym.setMonth}
                  years={ym.years}
                  yearCounts={ym.yearCounts}
                  totalCount={ym.totalCount}
                  countNoun="unit"
                />
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Berdasarkan tanggal EXP (masa berlaku)
                </span>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Menampilkan{' '}
                  <strong className="font-mono text-slate-900 dark:text-white tabular-nums">
                    {filteredUnits.length}
                  </strong>{' '}
                  dari{' '}
                  <strong className="font-mono text-slate-900 dark:text-white tabular-nums">
                    {sortedUnits.length}
                  </strong>{' '}
                  unit APAR Sumato
                </span>
                {(selectedFloor !== 'ALL' ||
                  expiryFilter !== 'ALL' ||
                  ym.year !== 'SEMUA' ||
                  ym.month !== 'SEMUA' ||
                  searchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFloor('ALL');
                      setExpiryFilter('ALL');
                      ym.setYear('SEMUA');
                      ym.setMonth('SEMUA');
                      setSearchQuery('');
                    }}
                    className="text-xs font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}
              </div>
            </div>

            {/* Grouped Inventory Table matching Data_Inventaris_APAR_Sumato_MHKN.pdf */}
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[900px] text-xs">
                  <thead>
                    <tr className="bg-[#0F2C59] text-white text-[11px] font-semibold uppercase tracking-wide">
                      <th className="py-3 px-3 w-12 text-center">NO</th>
                      <th className="py-3 px-3">POSISI</th>
                      <th className="py-3 px-3 w-28 text-center">NAMA APAR</th>
                      <th className="py-3 px-3 w-28 text-center">ISI / MEDIA</th>
                      <th className="py-3 px-3 w-24 text-center">KAP (KG)</th>
                      <th className="py-3 px-3 w-36 text-center">EXP</th>
                      <th className="py-3 px-3 w-28 text-center">NOMOR</th>
                      <th className="py-3 px-3 w-40">KETERANGAN</th>
                      <th className="py-3 px-3 w-20 text-right">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {groupedFiltered.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-12 px-4 text-center">
                          <div className="max-w-sm mx-auto space-y-2">
                            <Flame className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                              Tidak ada unit APAR Sumato ditemukan
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Sesuaikan kata kunci pencarian atau tambahkan unit inventaris APAR Sumato baru.
                            </p>
                            <button
                              type="button"
                              onClick={openCreateModal}
                              className="mt-2 min-h-[38px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Tambah APAR Sumato</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      groupedFiltered.map((group) => (
                        <FragmentGroup
                          key={group.floor}
                          floor={group.floor}
                          units={group.units}
                          expiryMap={expiryMap}
                          onEdit={openEditModal}
                          user={user}
                        />
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* REKAPITULASI TAB */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 min-w-0 overflow-hidden bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="mb-4">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Distribusi APAR Sumato Per Lantai
                </h3>
              </div>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rekapRows} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                    <XAxis
                      dataKey="floor"
                      tick={{ fill: chartTickColor, fontSize: 12 }}
                      axisLine={{ stroke: chartGridColor }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: chartTickColor, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      formatter={(val: unknown) => [`${val} unit`, 'Jumlah Sumato']}
                    />
                    <Bar dataKey="count" name="Jumlah Sumato" radius={[6, 6, 0, 0]} maxBarSize={64}>
                      {rekapRows.map((entry, idx) => (
                        <Cell
                          key={entry.floor}
                          fill={idx % 2 === 0 ? '#0054A6' : '#00A651'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 min-w-0 bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Tabel Rekapitulasi APAR Sumato
                </h3>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0F2C59] text-white text-[11px] font-semibold uppercase tracking-wide">
                      <th className="py-3 px-4">LANTAI</th>
                      <th className="py-3 px-3 text-center">JUMLAH SUMATO</th>
                      <th className="py-3 px-3 text-right">TOTAL KAPASITAS</th>
                      <th className="py-3 px-4 text-right">PORSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rekapRows.map((row) => (
                      <tr
                        key={row.floor}
                        onClick={() => {
                          setSelectedFloor(row.floor);
                          setActiveTab('inventory');
                        }}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                      >
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {row.floor}
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-[#0054A6] dark:text-sky-300 tabular-nums">
                          {row.count}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                          {row.totalKg.toLocaleString('id-ID', {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 2,
                          })}{' '}
                          kg
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                          {row.pct}%
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-sky-50/70 dark:bg-slate-900 font-bold border-t-2 border-[#0054A6]/30">
                      <td className="py-3.5 px-4 text-slate-900 dark:text-white">TOTAL</td>
                      <td className="py-3.5 px-3 text-center font-mono text-slate-900 dark:text-white tabular-nums">
                        {stats.total}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                        {stats.totalKg.toLocaleString('id-ID', {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 2,
                        })}{' '}
                        kg
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-700 dark:text-slate-200 tabular-nums">
                        100%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* CREATE / EDIT APAR SUMATO MODAL */}
              <ConfirmDeleteModal
        open={draftDiscardOpen}
        itemName="Draf unit APAR Sumato yang belum selesai"
        itemDetail={
          savedDraft?.data.nomor.trim() ? `No. APAR Sumato: ${savedDraft.data.nomor.trim()}` : undefined
        }
        onCancel={() => setDraftDiscardOpen(false)}
        onConfirm={discardDraft}
      />

      {modalMode !== 'closed' && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={modalMode === 'create' ? 'Tambah Unit APAR Sumato Baru' : 'Edit Data APAR Sumato'}
          >
            <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl my-auto overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0054A6] dark:text-sky-400">
                    Inventaris APAR Sumato · Mayapada Hospital Kuningan (MHKN)
                  </p>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    {modalMode === 'create'
                      ? 'Tambah Unit APAR Sumato Baru'
                      : `Edit Unit ${editingUnit?.nomor}`}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModalMode('closed');
                    setConfirmDelete(false);
                  }}
                  aria-label="Tutup modal"
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveForm} className="p-5 space-y-4">
                {draftBannerVisible && savedDraft && (
                  <DraftResumeBanner
                    title="Draf Unit Sumato Belum Selesai"
                    savedAt={savedDraft.savedAt}
                    photosDropped={savedDraft.photosDropped}
                    detail={
                      savedDraft.data.nomor.trim()
                        ? `No. APAR Sumato: ${savedDraft.data.nomor.trim()}.`
                        : undefined
                    }
                    onResume={resumeDraft}
                    onDiscard={() => setDraftDiscardOpen(true)}
                  />
                )}
                <DraftSavedMarker savedAt={draftSavedAt} warning={draftWarning} />
                {formError && (
                  <p className="text-xs font-medium text-[#003B73] dark:text-sky-200 bg-[#EFF6FC] dark:bg-sky-950/50 border border-[#B8D4EE] dark:border-sky-800 rounded-lg px-3.5 py-2.5">
                    {formError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Nomor Sumato *
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.nomor}
                      onChange={(e) => setFormState((f) => ({ ...f, nomor: e.target.value }))}
                      placeholder="Contoh: SB-35 atau SL10-49"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Lantai / Area *
                    </label>
                    <select
                      value={formState.lantai}
                      onChange={(e) =>
                        setFormState((f) => ({ ...f, lantai: e.target.value as SumatoFloorGroup }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    >
                      {SUMATO_FLOORS_ORDER.map((fl) => (
                        <option key={fl} value={fl}>
                          {fl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Posisi / Panel / Ruangan *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.posisi}
                    onChange={(e) => setFormState((f) => ({ ...f, posisi: e.target.value }))}
                    placeholder="Contoh: R. LVMDP — CAPACITOR BANK-1 (1/5)"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Nama APAR
                    </label>
                    <input
                      type="text"
                      value={formState.namaApar}
                      onChange={(e) => setFormState((f) => ({ ...f, namaApar: e.target.value }))}
                      placeholder="SM-05"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Isi / Media
                    </label>
                    <input
                      type="text"
                      value={formState.jenis}
                      onChange={(e) => setFormState((f) => ({ ...f, jenis: e.target.value }))}
                      placeholder="POWDER"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Kapasitas (kg)
                    </label>
                    <input
                      type="text"
                      value={formState.kapasitasKg}
                      onChange={(e) => setFormState((f) => ({ ...f, kapasitasKg: e.target.value }))}
                      placeholder="0.5"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Exp Date
                    </label>
                    <input
                      type="text"
                      value={formState.expDate}
                      onChange={(e) => setFormState((f) => ({ ...f, expDate: e.target.value }))}
                      placeholder="2/12/2029"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Keterangan
                  </label>
                  <input
                    type="text"
                    value={formState.keterangan}
                    onChange={(e) => setFormState((f) => ({ ...f, keterangan: e.target.value }))}
                    placeholder="Catatan tambahan kondisi atau penempatan (opsional)"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    {modalMode === 'edit' && user.role === 'ADMIN' && (
                      confirmDelete ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={handleDeleteUnit}
                            className="min-h-[38px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            Ya, Hapus Permanen
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(true)}
                          className="min-h-[38px] px-3 rounded-lg border border-[#B8D4EE] dark:border-sky-800 text-[#0054A6] dark:text-sky-300 hover:bg-[#EFF6FC] dark:hover:bg-sky-950/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus Unit</span>
                        </button>
                      )
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setModalMode('closed');
                        setConfirmDelete(false);
                      }}
                      className="min-h-[40px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="min-h-[40px] px-4 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {saving ? 'Menyimpan...' : modalMode === 'create' ? 'Simpan Unit Baru' : 'Simpan Perubahan'}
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
);

function FragmentGroup({
  floor,
  units,
  expiryMap,
  onEdit,
  user,
}: {
  floor: SumatoFloorGroup;
  units: SumatoUnit[];
  expiryMap: Map<string, SumatoExpiryMeta>;
  onEdit: (unit: SumatoUnit) => void;
  user: SessionUser;
}) {
  return (
    <>
      <tr className="bg-[#DCE6F2] dark:bg-sky-950/50 border-y border-slate-200 dark:border-slate-800">
        <td
          colSpan={9}
          className="py-2 px-3 font-display font-bold text-xs text-[#0F2C59] dark:text-sky-200"
        >
          {floor} — Jumlah: {units.length} Unit SM-05 (POWDER)
        </td>
      </tr>
      {units.map((unit) => {
        const expMeta = expiryMap.get(unit.id);
        const mediaLabel = unit.jenis && unit.jenis !== 'SUMATO' ? unit.jenis : SUMATO_DEFAULT_TYPE;
        return (
          <tr
            key={unit.id}
            className="hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
          >
            <td className="py-2.5 px-3 text-center font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {unit.no}
            </td>
            <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
              {unit.posisi}
            </td>
            <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
              {unit.namaApar?.trim() || SUMATO_DEFAULT_MODEL}
            </td>
            <td className="py-2.5 px-3 text-center">
              <span className="inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold bg-sky-50 text-[#0054A6] border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80">
                {mediaLabel}
              </span>
            </td>
            <td className="py-2.5 px-3 text-center font-mono text-slate-700 dark:text-slate-200 tabular-nums">
              {unit.kapasitasKg}
            </td>
            <td className="py-2.5 px-3 text-center">
              <div className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                {unit.expDate}
              </div>
              {expMeta && expMeta.isWithin90Days && (
                <div className="text-[10px] font-semibold text-[#0054A6] dark:text-sky-300">
                  {expMeta.isExpired ? 'Kadaluarsa' : expMeta.label}
                </div>
              )}
            </td>
            <td className="py-2.5 px-3 text-center font-mono font-semibold text-[#0054A6] dark:text-sky-300 whitespace-nowrap">
              {unit.nomor}
            </td>
            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
              {unit.keterangan?.trim() || <span className="text-slate-300 dark:text-slate-600">-</span>}
              <div className="mt-1">
                <DataVerificationControl dataKind="sumato-unit" dataId={unit.id} user={user} compact />
              </div>
            </td>
            <td className="py-2.5 px-3 text-right">
              <button
                type="button"
                onClick={() => onEdit(unit)}
                className="min-h-[32px] px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0054A6] text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                <span>Edit</span>
              </button>
            </td>
          </tr>
        );
      })}
    </>
  );
}
