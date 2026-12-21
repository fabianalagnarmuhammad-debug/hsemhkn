import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DataVerificationControl } from './DataVerificationControl';
import { DraftResumeBanner, DraftSavedMarker } from './DraftResumeBanner';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraftAutosave,
  type FormDraftEnvelope,
} from '../utils/formDraft';
import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  Biohazard,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Trash2,
  Truck,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  B3_DAILY_QUICK_PRESETS,
  B3_WASTE_SOURCES,
  B3_WASTE_TRANSPORTERS,
  B3_WASTE_TYPES,
  DEFAULT_B3_TRANSPORTER,
  addDaysIso,
  deriveB3PeriodLabelFromIso,
  formatB3KgId,
  formatIsoToB3ShortDate,
  formatTonId,
  inferDefaultStorageDays,
  kgToTon,
  normalizeB3JenisLimbah,
  roundB3Kg,
  roundTon,
  sortB3PeriodLabelsChronologically,
  tonToKg,
} from '../data/b3WasteLogbookSeed';
import type { B3WasteLogbookEntry, SessionUser } from '../types/hse';
import { summarizeB3WasteEntries } from '../utils/b3WasteExcelExport';
import {
  addCustomTpsOfficer,
  getCombinedTpsQuickOfficers,
  loadCustomTpsOfficers,
  removeCustomTpsOfficer,
} from '../utils/domesticWasteOfficers';
import type { ThemeMode } from '../utils/theme';
import { B3TpsQrPosterModal } from './B3TpsQrPosterModal';
import { B3WasteExportModal } from './B3WasteExportModal';
import { TpsParafField } from './TpsInlineParafPad';
import { HseParafBadge, HseParafModal } from './HseParafModal';
import { hasHseParaf, type HseParafPayload } from '../utils/hseLogbookParaf';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

export interface B3PickupPayload {
  entryIds: string[];
  tanggalKeluar: string;
  tujuanPenyerahan: string;
  nomorManifest: string;
  sisaTpsKg: number;
  keterangan?: string;
}

interface B3WasteLogbookSectionProps {
  user: SessionUser;
  theme: ThemeMode;
  entries: B3WasteLogbookEntry[];
  customLogoUrl?: string | null;
  onCreateEntry: (payload: Partial<B3WasteLogbookEntry>) => Promise<void>;
  onUpdateEntry: (id: string, payload: Partial<B3WasteLogbookEntry>) => Promise<void>;
  /** Paraf HSE pada entri logbook; payload null berarti paraf dihapus. */
  onParafEntry?: (id: string, payload: HseParafPayload | null) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onImportEntries: (entries: Partial<B3WasteLogbookEntry>[]) => Promise<number>;
  onRecordPickup: (payload: B3PickupPayload) => Promise<void>;
  onOpenB3TpsScanMode?: () => void;
}

interface B3DraftRow {
  rowKey: string;
  jenisLimbah: string;
  sumberLimbah: string;
  jumlahKg: string;
  maksSimpanHari: number;
}

interface B3EditDraftData {
  jenisLimbah: string;
  tanggalMasuk: string;
  sumberLimbah: string;
  jumlahKg: string;
  maksSimpanHari: number;
  tanggalKeluar: string;
  tujuanPenyerahan: string;
  nomorManifest: string;
  sisaTpsKg: string;
  keterangan: string;
  petugas: string;
}

// ===== Draf otomatis logbook limbah B3 (localStorage) =====
// Baris pencatatan harian petugas TPS B3 dan formulir edit entri
// disimpan setiap perubahan agar isian yang belum tersimpan dapat
// dilanjutkan persis seperti terakhir bila halaman tertutup di tengah
// pengisian. Draf input baru memakai akhiran ':baru', draf edit memakai
// akhiran id entri agar tidak tercampur antarentri.
const B3_LOGBOOK_DRAFT_KEY_BASE = 'mhkn_hse_logbook_b3_draft_v1';
const B3_INPUT_DRAFT_KEY = `${B3_LOGBOOK_DRAFT_KEY_BASE}:baru`;

function b3EditDraftKey(entryId: string): string {
  return `${B3_LOGBOOK_DRAFT_KEY_BASE}:${entryId}`;
}

interface B3InputDraftData {
  inputMode: 'sheet' | 'single';
  inputDate: string;
  inputTanggalKeluar: string;
  petugas: string;
  petugasParaf: string;
  draftRows: B3DraftRow[];
  singleJenis: string;
  singleSumber: string;
  singleCustomSumber: string;
  singleKg: string;
  singleMaksHari: number;
  singleKeterangan: string;
}

function createPristineB3InputDraft(): B3InputDraftData {
  return {
    inputMode: 'sheet',
    inputDate: getTodayIso(),
    inputTanggalKeluar: '',
    petugas: '',
    petugasParaf: '',
    draftRows: createInitialDraftRows(),
    singleJenis: 'Medis Padat',
    singleSumber: 'OT 1',
    singleCustomSumber: '',
    singleKg: '',
    singleMaksHari: 2,
    singleKeterangan: '',
  };
}

function slimB3InputDraft(data: B3InputDraftData): B3InputDraftData {
  // Paraf petugas adalah gambar goresan (data URL) dan paling besar;
  // bila penyimpanan penuh, draf disimpan tanpa paraf.
  return { ...data, petugasParaf: '' };
}

const B3_DEFAULT_OFFICERS = ['Firdaus', 'Dapa', 'Haikal', 'Arif', 'Riki'];

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseInputKg(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return roundB3Kg(num);
}

function createInitialDraftRows(): B3DraftRow[] {
  return B3_DAILY_QUICK_PRESETS.slice(0, 8).map((preset, idx) => ({
    rowKey: `b3-in-${idx}-${preset.sumberLimbah}`,
    jenisLimbah: preset.jenisLimbah,
    sumberLimbah: preset.sumberLimbah,
    jumlahKg: '',
    maksSimpanHari: inferDefaultStorageDays(preset.jenisLimbah),
  }));
}

function parseFlexibleDateToIso(raw: unknown): string {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 20000) {
    // Excel serial date
    const utcDays = Math.floor(raw - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toISOString().slice(0, 10);
    }
  }
  const str = String(raw ?? '').trim();
  if (!str) return getTodayIso();
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    const y = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    return `${y}-${m}-${d}`;
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return getTodayIso();
}

function parseNumericCell(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(',', '.');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function parsePeriodFromSheetName(sheetRaw: string, fallbackIso: string): string {
  const s = sheetRaw.trim().toUpperCase();
  const map: Record<string, string> = {
    JAN: 'JANUARI',
    FEB: 'FEBRUARI',
    MAR: 'MARET',
    APR: 'APRIL',
    APRIL: 'APRIL',
    MEI: 'MEI',
    MAY: 'MEI',
    JUN: 'JUNI',
    JUNI: 'JUNI',
    JUL: 'JULI',
    JULI: 'JULI',
    AGU: 'AGUSTUS',
    AGUSTUS: 'AGUSTUS',
    AUG: 'AGUSTUS',
    SEP: 'SEPTEMBER',
    SEPTEMBER: 'SEPTEMBER',
    OKT: 'OKTOBER',
    OKTOBER: 'OKTOBER',
    OCT: 'OKTOBER',
    NOV: 'NOVEMBER',
    NOVEMBER: 'NOVEMBER',
    DES: 'DESEMBER',
    DESEMBER: 'DESEMBER',
    DEC: 'DESEMBER',
  };
  const m = s.match(/([A-Z]+)\s*(\d{2,4})/);
  if (m) {
    const mon = map[m[1]];
    const yr = m[2].length === 2 ? `20${m[2]}` : m[2];
    if (mon) return `${mon} ${yr}`;
  }
  return deriveB3PeriodLabelFromIso(fallbackIso);
}

export function B3WasteLogbookSection({
  user,
  theme,
  entries,
  customLogoUrl,
  onCreateEntry,
  onUpdateEntry,
  onParafEntry,
  onDeleteEntry,
  onImportEntries,
  onRecordPickup,
  onOpenB3TpsScanMode,
}: B3WasteLogbookSectionProps) {
  const isDark = theme === 'dark';
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deletingEntry, setDeletingEntry] = useState(false);
  const [subTab, setSubTab] = useState<'logbook' | 'input' | 'analytics'>('logbook');

  // Filter state for Logbook table
  const [selectedPeriod, setSelectedPeriod] = useState<string>('ALL');
  const [filterJenis, setFilterJenis] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'pending' | 'hauled'>('ALL');
  const [filterParaf, setFilterParaf] = useState<'ALL' | 'signed' | 'unsigned'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [pickupModalOpen, setPickupModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<B3WasteLogbookEntry | null>(null);
  const [parafTarget, setParafTarget] = useState<B3WasteLogbookEntry | null>(null);
  const [savingParaf, setSavingParaf] = useState(false);
  const canParafHse = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';

  // Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Daily Input state
  const [inputMode, setInputMode] = useState<'sheet' | 'single'>('sheet');
  const [inputDate, setInputDate] = useState<string>(() => getTodayIso());
  const [inputTanggalKeluar, setInputTanggalKeluar] = useState<string>('');
  const [petugas, setPetugas] = useState<string>('');
  const [petugasParaf, setPetugasParaf] = useState<string>('');
  const [customOfficers, setCustomOfficers] = useState<string[]>(() => loadCustomTpsOfficers());
  const [addingOfficer, setAddingOfficer] = useState(false);
  const [newOfficerDraft, setNewOfficerDraft] = useState('');
  const [draftRows, setDraftRows] = useState<B3DraftRow[]>(() => createInitialDraftRows());
  const [singleJenis, setSingleJenis] = useState<string>('Medis Padat');
  const [singleSumber, setSingleSumber] = useState<string>('OT 1');
  const [singleCustomSumber, setSingleCustomSumber] = useState<string>('');
  const [singleKg, setSingleKg] = useState<string>('');
  const [singleMaksHari, setSingleMaksHari] = useState<number>(2);
  const [singleKeterangan, setSingleKeterangan] = useState<string>('');
  const [savingInput, setSavingInput] = useState(false);

  // Pickup modal & quick table-selection state
  const [tableSelectedPendingIds, setTableSelectedPendingIds] = useState<Set<string>>(new Set());
  const [pickupSelectedIds, setPickupSelectedIds] = useState<Set<string>>(new Set());
  const [pickupDate, setPickupDate] = useState<string>(() => getTodayIso());
  const [pickupTransporter, setPickupTransporter] = useState<string>(DEFAULT_B3_TRANSPORTER);
  const [pickupManifest, setPickupManifest] = useState<string>('');
  const [pickupSisaKg, setPickupSisaKg] = useState<string>('0');
  const [pickupKeterangan, setPickupKeterangan] = useState<string>('');
  const [savingPickup, setSavingPickup] = useState(false);

  // Edit modal state
  const [editDraft, setEditDraft] = useState<B3EditDraftData | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Draf otomatis input harian (entri baru) berjalan
  const [savedInputDraft, setSavedInputDraft] =
    useState<FormDraftEnvelope<B3InputDraftData> | null>(() =>
      readFormDraft<B3InputDraftData>(B3_INPUT_DRAFT_KEY)
    );
  const [inputDraftBannerVisible, setInputDraftBannerVisible] = useState<boolean>(
    () => readFormDraft<B3InputDraftData>(B3_INPUT_DRAFT_KEY) !== null
  );
  const [inputInitialFingerprint, setInputInitialFingerprint] = useState<string>(() =>
    JSON.stringify(createPristineB3InputDraft())
  );
  // Draf otomatis edit entri berjalan (kunci per id entri)
  const [savedEditDraft, setSavedEditDraft] =
    useState<FormDraftEnvelope<B3EditDraftData> | null>(null);
  const [editDraftBannerVisible, setEditDraftBannerVisible] = useState(false);
  const [editInitialFingerprint, setEditInitialFingerprint] = useState('');
  const [draftDiscardTarget, setDraftDiscardTarget] = useState<'input' | 'edit' | null>(null);

  const periods = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      if (e.periodLabel) set.add(e.periodLabel.trim().toUpperCase());
    });
    return sortB3PeriodLabelsChronologically(Array.from(set));
  }, [entries]);

  const jenisOptions = useMemo(() => {
    const set = new Set<string>(B3_WASTE_TYPES.map((t) => t.name));
    entries.forEach((e) => {
      if (e.jenisLimbah) set.add(e.jenisLimbah);
    });
    return Array.from(set);
  }, [entries]);

  const quickOfficers = useMemo(() => {
    const merged = new Set<string>([
      ...B3_DEFAULT_OFFICERS,
      ...getCombinedTpsQuickOfficers(customOfficers).map((o) => o.name),
    ]);
    return Array.from(merged);
  }, [customOfficers]);

  const baseFilteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries
      .filter((e) => {
        if (selectedPeriod !== 'ALL' && e.periodLabel.trim().toUpperCase() !== selectedPeriod) {
          return false;
        }
        if (filterJenis !== 'ALL' && e.jenisLimbah !== filterJenis) return false;
        if (filterStatus === 'pending' && e.tanggalKeluar) return false;
        if (filterStatus === 'hauled' && !e.tanggalKeluar) return false;
        if (q) {
          const hay = [
            e.jenisLimbah,
            e.sumberLimbah,
            e.tanggalMasuk,
            e.tanggalKeluar ?? '',
            e.nomorManifest ?? '',
            e.tujuanPenyerahan ?? '',
            e.petugas,
            e.keterangan ?? '',
            e.hseParafName ?? '',
            e.hseParafTitle ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const d = b.tanggalMasuk.localeCompare(a.tanggalMasuk);
        if (d !== 0) return d;
        return (b.no || 0) - (a.no || 0);
      });
  }, [entries, selectedPeriod, filterJenis, filterStatus, searchQuery]);

  const filteredEntries = useMemo(
    () =>
      baseFilteredEntries.filter((e) => {
        if (filterParaf === 'signed' && !hasHseParaf(e)) return false;
        if (filterParaf === 'unsigned' && hasHseParaf(e)) return false;
        return true;
      }),
    [baseFilteredEntries, filterParaf]
  );

  // Saringan Tahun+Bulan tambahan di atas tab periode dan saringan lain;
  // hanya menyaring tampilan daftar (ekspor memakai entries utuh).
  const ym = useYearMonthFilter(filteredEntries, (e) => e.tanggalMasuk || e.periodLabel);

  const parafCounts = useMemo(
    () => ({
      signed: baseFilteredEntries.filter((e) => hasHseParaf(e)).length,
      total: baseFilteredEntries.length,
    }),
    [baseFilteredEntries]
  );

  const summary = useMemo(() => summarizeB3WasteEntries(ym.filtered), [ym.filtered]);

  const pendingEntries = useMemo(
    () =>
      entries
        .filter((e) => !e.tanggalKeluar)
        .sort((a, b) => a.tanggalMasuk.localeCompare(b.tanggalMasuk)),
    [entries]
  );

  const totalPendingKg = useMemo(
    () =>
      roundB3Kg(
        pendingEntries.reduce(
          (sum, e) => sum + (e.sisaTpsKg ?? e.jumlahKg ?? tonToKg(e.jumlahTon || 0)),
          0
        )
      ),
    [pendingEntries]
  );

  const nearestDeadline = useMemo(() => {
    if (pendingEntries.length === 0) return null;
    const sorted = [...pendingEntries].sort((a, b) =>
      a.maksSimpanTanggal.localeCompare(b.maksSimpanTanggal)
    );
    return sorted[0];
  }, [pendingEntries]);

  // Analytics datasets
  const chartByJenis = useMemo(() => {
    const map = new Map<string, { jenis: string; kg: number; ton: number; count: number }>();
    ym.filtered.forEach((e) => {
      const cur = map.get(e.jenisLimbah) ?? { jenis: e.jenisLimbah, kg: 0, ton: 0, count: 0 };
      cur.kg = roundB3Kg(cur.kg + (e.jumlahKg || tonToKg(e.jumlahTon || 0)));
      cur.ton = roundTon(cur.ton + (e.jumlahTon || 0));
      cur.count += 1;
      map.set(e.jenisLimbah, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.kg - a.kg);
  }, [ym.filtered]);

  const chartBySumber = useMemo(() => {
    const map = new Map<string, { sumber: string; kg: number; count: number }>();
    ym.filtered.forEach((e) => {
      const cur = map.get(e.sumberLimbah) ?? { sumber: e.sumberLimbah, kg: 0, count: 0 };
      cur.kg = roundB3Kg(cur.kg + (e.jumlahKg || tonToKg(e.jumlahTon || 0)));
      cur.count += 1;
      map.set(e.sumberLimbah, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => b.kg - a.kg)
      .slice(0, 10);
  }, [ym.filtered]);

  const filledDraftRows = useMemo(
    () => draftRows.filter((r) => parseInputKg(r.jumlahKg) !== null && r.sumberLimbah.trim()),
    [draftRows]
  );

  const draftTotalKg = useMemo(
    () => roundB3Kg(filledDraftRows.reduce((s, r) => s + (parseInputKg(r.jumlahKg) ?? 0), 0)),
    [filledDraftRows]
  );

  // ===== Draf otomatis input harian limbah B3 =====
  const buildInputDraft = (): B3InputDraftData => ({
    inputMode,
    inputDate,
    inputTanggalKeluar,
    petugas,
    petugasParaf,
    draftRows,
    singleJenis,
    singleSumber,
    singleCustomSumber,
    singleKg,
    singleMaksHari,
    singleKeterangan,
  });
  const inputDraftFingerprint = useMemo(
    () => JSON.stringify(buildInputDraft()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      inputMode,
      inputDate,
      inputTanggalKeluar,
      petugas,
      petugasParaf,
      draftRows,
      singleJenis,
      singleSumber,
      singleCustomSumber,
      singleKg,
      singleMaksHari,
      singleKeterangan,
    ]
  );
  const {
    savedAt: inputDraftSavedAt,
    warning: inputDraftWarning,
    resetTouched: resetInputDraftTouched,
    setSavedAt: setInputDraftSavedAt,
  } = useFormDraftAutosave<B3InputDraftData>({
    key: B3_INPUT_DRAFT_KEY,
    // Selama banner draf tampil, autosave ditahan agar draf lama tidak
    // tertimpa sebelum pengguna memilih Lanjutkan atau Hapus.
    enabled: subTab === 'input' && !inputDraftBannerVisible,
    fingerprint: inputDraftFingerprint,
    initialFingerprint: inputInitialFingerprint,
    buildDraft: buildInputDraft,
    slim: slimB3InputDraft,
    onSaved: (savedAt, photosDropped) =>
      setSavedInputDraft({ savedAt, photosDropped, data: buildInputDraft() }),
  });

  const resumeInputDraft = () => {
    if (!savedInputDraft) return;
    const draft = savedInputDraft.data;
    setInputMode(draft.inputMode);
    setInputDate(draft.inputDate);
    setInputTanggalKeluar(draft.inputTanggalKeluar);
    setPetugas(draft.petugas);
    setPetugasParaf(draft.petugasParaf);
    setDraftRows(draft.draftRows);
    setSingleJenis(draft.singleJenis);
    setSingleSumber(draft.singleSumber);
    setSingleCustomSumber(draft.singleCustomSumber);
    setSingleKg(draft.singleKg);
    setSingleMaksHari(draft.singleMaksHari);
    setSingleKeterangan(draft.singleKeterangan);
    setInputInitialFingerprint(JSON.stringify(draft));
    resetInputDraftTouched();
    setInputDraftSavedAt(savedInputDraft.savedAt);
    setInputDraftBannerVisible(false);
    setBanner(null);
  };

  const discardInputDraft = () => {
    clearFormDraft(B3_INPUT_DRAFT_KEY);
    setSavedInputDraft(null);
    setInputDraftBannerVisible(false);
    setDraftDiscardTarget(null);
  };

  // Setelah simpan berhasil: draf terhapus dan keadaan sesudah simpan
  // menjadi titik awal baru agar isian tersisa tidak dianggap draf.
  const finishInputDraftAfterSave = (nextState: B3InputDraftData) => {
    clearFormDraft(B3_INPUT_DRAFT_KEY);
    setSavedInputDraft(null);
    setInputDraftBannerVisible(false);
    setInputInitialFingerprint(JSON.stringify(nextState));
    resetInputDraftTouched();
  };

  const handleResetDraftRows = () => {
    const resetRows = createInitialDraftRows();
    setDraftRows(resetRows);
    finishInputDraftAfterSave({ ...buildInputDraft(), draftRows: resetRows });
  };

  // ===== Draf otomatis edit entri limbah B3 =====
  const editDraftFingerprint = useMemo(
    () => JSON.stringify(editDraft),
    [editDraft]
  );
  const {
    savedAt: editDraftSavedAt,
    warning: editDraftWarning,
    resetTouched: resetEditDraftTouched,
    setSavedAt: setEditDraftSavedAt,
  } = useFormDraftAutosave<B3EditDraftData>({
    key: editingEntry ? b3EditDraftKey(editingEntry.id) : B3_INPUT_DRAFT_KEY,
    enabled: Boolean(editingEntry && editDraft) && !editDraftBannerVisible,
    fingerprint: editDraftFingerprint,
    initialFingerprint: editInitialFingerprint,
    buildDraft: () => editDraft as B3EditDraftData,
    onSaved: (savedAt, photosDropped) => {
      if (editDraft) setSavedEditDraft({ savedAt, photosDropped, data: editDraft });
    },
  });

  const resumeEditDraft = () => {
    if (!savedEditDraft) return;
    setEditDraft(savedEditDraft.data);
    setEditInitialFingerprint(JSON.stringify(savedEditDraft.data));
    resetEditDraftTouched();
    setEditDraftSavedAt(savedEditDraft.savedAt);
    setEditDraftBannerVisible(false);
  };

  const discardEditDraft = () => {
    if (editingEntry) clearFormDraft(b3EditDraftKey(editingEntry.id));
    setSavedEditDraft(null);
    setEditDraftBannerVisible(false);
    setDraftDiscardTarget(null);
  };

  // Handlers: Officers
  const handleAddOfficer = () => {
    const clean = newOfficerDraft.trim();
    if (!clean) return;
    const result = addCustomTpsOfficer(clean);
    setCustomOfficers(result.customOfficers);
    setPetugas(result.addedName || clean);
    setNewOfficerDraft('');
    setAddingOfficer(false);
  };

  const handleRemoveOfficer = (name: string) => {
    setCustomOfficers(removeCustomTpsOfficer(name));
  };

  // Handlers: Daily Input
  const handleUpdateDraftRow = (rowKey: string, patch: Partial<B3DraftRow>) => {
    setDraftRows((prev) =>
      prev.map((r) => {
        if (r.rowKey !== rowKey) return r;
        const next = { ...r, ...patch };
        if (patch.jenisLimbah && patch.maksSimpanHari === undefined) {
          next.maksSimpanHari = inferDefaultStorageDays(patch.jenisLimbah);
        }
        return next;
      })
    );
  };

  const handleSaveMultiRows = async () => {
    setBanner(null);
    if (!petugas.trim()) {
      setBanner({ type: 'err', text: 'Isi atau pilih Nama Petugas TPS B3 terlebih dahulu.' });
      return;
    }
    if (!petugasParaf) {
      setBanner({
        type: 'err',
        text: 'Mohon goreskan Paraf Petugas pada kotak tanda tangan sebelum menyimpan.',
      });
      return;
    }
    if (filledDraftRows.length === 0) {
      setBanner({ type: 'err', text: 'Isi minimal satu baris berat limbah B3 (Kg).' });
      return;
    }

    setSavingInput(true);
    try {
      const cleanTanggalKeluar = inputTanggalKeluar.trim();
      const batchId = cleanTanggalKeluar
        ? `pickup-${cleanTanggalKeluar}-${Date.now().toString(36)}`
        : undefined;
      const totalTonKeluar = kgToTon(draftTotalKg);
      const payload = filledDraftRows.map((r) => {
        const kg = parseInputKg(r.jumlahKg) ?? 0;
        const jenis = r.jenisLimbah.trim() || 'Medis Padat';
        const maksDays =
          r.maksSimpanHari > 0 ? r.maksSimpanHari : inferDefaultStorageDays(jenis);
        return {
          periodLabel: deriveB3PeriodLabelFromIso(inputDate),
          jenisLimbah: jenis,
          tanggalMasuk: inputDate,
          sumberLimbah: r.sumberLimbah.trim(),
          jumlahKg: kg,
          jumlahTon: kgToTon(kg),
          maksSimpanHari: maksDays,
          maksSimpanTanggal: addDaysIso(inputDate, maksDays),
          tanggalKeluar: cleanTanggalKeluar || undefined,
          pickupBatchId: batchId,
          jumlahKeluarTon: cleanTanggalKeluar ? totalTonKeluar : undefined,
          tujuanPenyerahan: cleanTanggalKeluar ? DEFAULT_B3_TRANSPORTER : undefined,
          sisaTpsKg: cleanTanggalKeluar ? 0 : kg,
          petugas: petugas.trim(),
          petugasParaf,
        };
      });
      const count = await onImportEntries(payload);
      const resetRows = createInitialDraftRows();
      setDraftRows(resetRows);
      finishInputDraftAfterSave({ ...buildInputDraft(), draftRows: resetRows });
      setBanner({
        type: 'ok',
        text: `Berhasil menyimpan ${count} baris limbah B3 (${formatB3KgId(draftTotalKg, true)} Kg = ${formatTonId(kgToTon(draftTotalKg), true)} Ton) oleh ${petugas.trim()}. Baris baru siap diparaf HSE pada kolom Paraf HSE di tab Logbook.`,
      });
      setSubTab('logbook');
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan pencatatan limbah B3.',
      });
    } finally {
      setSavingInput(false);
    }
  };

  const handleSaveSingleRow = async () => {
    setBanner(null);
    if (!petugas.trim()) {
      setBanner({ type: 'err', text: 'Isi atau pilih Nama Petugas TPS B3 terlebih dahulu.' });
      return;
    }
    if (!petugasParaf) {
      setBanner({
        type: 'err',
        text: 'Mohon goreskan Paraf Petugas pada kotak tanda tangan sebelum menyimpan.',
      });
      return;
    }
    const kg = parseInputKg(singleKg);
    if (kg === null) {
      setBanner({ type: 'err', text: 'Masukkan berat limbah B3 (Kg) lebih dari 0.' });
      return;
    }
    const sumber = singleSumber === '__custom__' ? singleCustomSumber.trim() : singleSumber;
    if (!sumber) {
      setBanner({ type: 'err', text: 'Pilih atau tulis Sumber Limbah B3.' });
      return;
    }

    const cleanJenis = singleJenis.trim();
    if (!cleanJenis) {
      setBanner({ type: 'err', text: 'Pilih atau tulis Jenis Limbah B3.' });
      return;
    }

    setSavingInput(true);
    try {
      const cleanTanggalKeluar = inputTanggalKeluar.trim();
      const maksDays = singleMaksHari > 0 ? singleMaksHari : inferDefaultStorageDays(cleanJenis);
      await onCreateEntry({
        periodLabel: deriveB3PeriodLabelFromIso(inputDate),
        jenisLimbah: cleanJenis,
        tanggalMasuk: inputDate,
        sumberLimbah: sumber,
        jumlahKg: kg,
        jumlahTon: kgToTon(kg),
        maksSimpanHari: maksDays,
        maksSimpanTanggal: addDaysIso(inputDate, maksDays),
        tanggalKeluar: cleanTanggalKeluar || undefined,
        pickupBatchId: cleanTanggalKeluar
          ? `pickup-${cleanTanggalKeluar}-${Date.now().toString(36)}`
          : undefined,
        jumlahKeluarTon: cleanTanggalKeluar ? kgToTon(kg) : undefined,
        tujuanPenyerahan: cleanTanggalKeluar ? DEFAULT_B3_TRANSPORTER : undefined,
        sisaTpsKg: cleanTanggalKeluar ? 0 : kg,
        keterangan: singleKeterangan.trim() || undefined,
        petugas: petugas.trim(),
        petugasParaf,
      });
      setSingleKg('');
      setSingleKeterangan('');
      finishInputDraftAfterSave({ ...buildInputDraft(), singleKg: '', singleKeterangan: '' });
      setBanner({
        type: 'ok',
        text: `Tersimpan: ${cleanJenis} (${sumber}) sebesar ${formatB3KgId(kg, true)} Kg (${formatTonId(kgToTon(kg), true)} Ton). Entri siap diparaf HSE pada kolom Paraf HSE di tab Logbook.`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan baris limbah B3.',
      });
    } finally {
      setSavingInput(false);
    }
  };

  // Handler: CSV / Excel Import (supports user's exact CSV: sheet,no,jenis_limbah,tanggal_masuk,sumber,jumlah_ton)
  const handleFileImport = async (file: File) => {
    setBanner(null);
    setImporting(true);
    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
      const parsedEntries: Partial<B3WasteLogbookEntry>[] = [];

      for (const sheetName of wb.SheetNames) {
        const sheet = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
        for (const rawRow of rows) {
          // Normalize keys to lowercase without spaces
          const norm: Record<string, unknown> = {};
          Object.entries(rawRow).forEach(([k, v]) => {
            norm[k.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')] = v;
          });

          const jenisRaw = String(
            norm.jenis_limbah ?? norm.jenis_limbah_b3_masuk ?? norm.jenis ?? norm.waste_type ?? norm.type_of_waste ?? ''
          ).trim();
          const sumberRaw = String(
            norm.sumber ?? norm.sumber_limbah ?? norm.sumber_limbah_b3 ?? norm.source ?? norm.waste_source ?? ''
          ).trim();
          const tglRaw = norm.tanggal_masuk ?? norm.tanggal_masuk_limbah_b3 ?? norm.tanggal ?? norm.date_in ?? norm.entry_date ?? '';
          const tonVal = parseNumericCell(
            norm.jumlah_ton ?? norm.jumlah_limbah_b3_masuk_ton ?? norm.ton ?? norm.quantity_ton ?? norm.amount_ton
          );
          const kgVal = parseNumericCell(norm.jumlah_kg ?? norm.kg ?? norm.quantity_kg ?? norm.amount_kg);

          if (!jenisRaw || (!tonVal && !kgVal)) continue;

          const tanggalMasuk = parseFlexibleDateToIso(tglRaw);
          const jenisLimbah = normalizeB3JenisLimbah(jenisRaw);
          const maksSimpanHari = inferDefaultStorageDays(jenisLimbah);
          const jumlahTon = tonVal !== null ? roundTon(tonVal) : kgToTon(kgVal ?? 0);
          const jumlahKg = kgVal !== null ? roundB3Kg(kgVal) : tonToKg(jumlahTon);
          const sheetCol = String(norm.sheet ?? sheetName ?? '');
          const periodLabel = parsePeriodFromSheetName(sheetCol, tanggalMasuk);

          const tglKeluarRaw = norm.tanggal_keluar ?? norm.tanggal_keluar_limbah ?? norm.date_out ?? norm.exit_date ?? '';
          const tanggalKeluar = tglKeluarRaw ? parseFlexibleDateToIso(tglKeluarRaw) : undefined;
          const manifest = String(norm.nomor_manifest ?? norm.manifest ?? norm.manifest_number ?? '').trim() || undefined;
          const tujuan =
            String(norm.tujuan_penyerahan ?? norm.transporter ?? norm.destination ?? '').trim() ||
            (tanggalKeluar ? DEFAULT_B3_TRANSPORTER : undefined);

          parsedEntries.push({
            periodLabel,
            jenisLimbah,
            tanggalMasuk,
            sumberLimbah: sumberRaw || 'All Area',
            jumlahKg,
            jumlahTon,
            maksSimpanHari,
            maksSimpanTanggal: addDaysIso(tanggalMasuk, maksSimpanHari),
            tanggalKeluar,
            tujuanPenyerahan: tujuan,
            nomorManifest: manifest,
            sisaTpsKg: tanggalKeluar ? 0 : jumlahKg,
            petugas: String(norm.petugas ?? norm.officer ?? norm.staff ?? user.name).trim() || user.name,
          });
        }
      }

      if (parsedEntries.length === 0) {
        setBanner({
          type: 'err',
          text: 'Tidak ada baris valid yang ditemukan. Pastikan kolom memuat jenis_limbah, tanggal_masuk, sumber, dan jumlah_ton (atau jumlah_kg).',
        });
      } else {
        const importedCount = await onImportEntries(parsedEntries);
        setBanner({
          type: 'ok',
          text: `Berhasil meng-import ${importedCount} baris data limbah B3 dari "${file.name}".`,
        });
      }
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membaca file CSV/Excel.',
      });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Handler: Open Pickup Modal (supports 1-click single row, selected rows, or all pending TPS entries)
  const openPickupModal = (presetIds?: string[]) => {
    const validPendingIds = new Set(pendingEntries.map((e) => e.id));
    const initialIds =
      presetIds && presetIds.length > 0
        ? presetIds.filter((id) => validPendingIds.has(id))
        : pendingEntries.map((e) => e.id);
    setPickupSelectedIds(new Set(initialIds));
    setPickupDate(getTodayIso());
    setPickupTransporter(DEFAULT_B3_TRANSPORTER);
    const todaySlug = getTodayIso().replace(/-/g, '');
    setPickupManifest(`HLO${todaySlug}-${Math.floor(1000 + Math.random() * 9000)}`);
    setPickupSisaKg('0');
    setPickupKeterangan('');
    setPickupModalOpen(true);
  };

  const selectedPickupTotalKg = useMemo(
    () =>
      roundB3Kg(
        pendingEntries
          .filter((e) => pickupSelectedIds.has(e.id))
          .reduce((s, e) => s + (e.jumlahKg || tonToKg(e.jumlahTon || 0)), 0)
      ),
    [pendingEntries, pickupSelectedIds]
  );

  const visiblePendingEntries = useMemo(
    () => ym.filtered.filter((e) => !e.tanggalKeluar),
    [ym.filtered]
  );

  const activeTableSelectedIds = useMemo(() => {
    const pendingSet = new Set(pendingEntries.map((e) => e.id));
    return Array.from(tableSelectedPendingIds).filter((id) => pendingSet.has(id));
  }, [pendingEntries, tableSelectedPendingIds]);

  const handleSubmitPickup = async () => {
    if (pickupSelectedIds.size === 0) return;
    setSavingPickup(true);
    setBanner(null);
    try {
      await onRecordPickup({
        entryIds: Array.from(pickupSelectedIds),
        tanggalKeluar: pickupDate,
        tujuanPenyerahan: pickupTransporter.trim() || DEFAULT_B3_TRANSPORTER,
        nomorManifest: pickupManifest.trim(),
        sisaTpsKg: parseInputKg(pickupSisaKg) ?? 0,
        keterangan: pickupKeterangan.trim() || undefined,
      });
      setPickupModalOpen(false);
      setTableSelectedPendingIds((prev) => {
        const next = new Set(prev);
        pickupSelectedIds.forEach((id) => next.delete(id));
        return next;
      });
      setBanner({
        type: 'ok',
        text: `Sudah ditandai diangkut: ${pickupSelectedIds.size} baris limbah B3 (${formatTonId(kgToTon(selectedPickupTotalKg), true)} Ton) · Tgl Keluar ${formatIsoToB3ShortDate(pickupDate)}.`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mencatat pengangkutan transporter.',
      });
    } finally {
      setSavingPickup(false);
    }
  };

  // Handler: Paraf HSE pada entri logbook (setelah petugas selesai menginput)
  const handleSaveParaf = async (payload: HseParafPayload) => {
    if (!parafTarget) return;
    setSavingParaf(true);
    try {
      if (onParafEntry) {
        await onParafEntry(parafTarget.id, payload);
      } else {
        await onUpdateEntry(parafTarget.id, payload);
      }
      setBanner({
        type: 'ok',
        text: `Paraf HSE tersimpan untuk ${parafTarget.jenisLimbah} (${parafTarget.sumberLimbah}) oleh ${payload.hseParafName} — ${payload.hseParafTitle}.`,
      });
      setParafTarget(null);
    } finally {
      setSavingParaf(false);
    }
  };

  const handleRemoveParaf = async () => {
    if (!parafTarget) return;
    setSavingParaf(true);
    try {
      if (onParafEntry) {
        await onParafEntry(parafTarget.id, null);
      } else {
        await onUpdateEntry(parafTarget.id, {
          hseParaf: '',
          hseParafName: '',
          hseParafTitle: '',
          hseParafAt: '',
        });
      }
      setBanner({
        type: 'ok',
        text: `Paraf HSE dihapus dari ${parafTarget.jenisLimbah} (${parafTarget.sumberLimbah}). Entri kembali berstatus Belum diparaf HSE.`,
      });
      setParafTarget(null);
    } finally {
      setSavingParaf(false);
    }
  };

  // Handler: Open Edit Modal
  const openEditModal = (entry: B3WasteLogbookEntry) => {
    const base: B3EditDraftData = {
      jenisLimbah: entry.jenisLimbah,
      tanggalMasuk: entry.tanggalMasuk,
      sumberLimbah: entry.sumberLimbah,
      jumlahKg: String(entry.jumlahKg ?? tonToKg(entry.jumlahTon || 0)),
      maksSimpanHari: entry.maksSimpanHari || inferDefaultStorageDays(entry.jenisLimbah),
      tanggalKeluar: entry.tanggalKeluar || '',
      tujuanPenyerahan: entry.tujuanPenyerahan || '',
      nomorManifest: entry.nomorManifest || '',
      sisaTpsKg: entry.sisaTpsKg !== null && entry.sisaTpsKg !== undefined ? String(entry.sisaTpsKg) : '0',
      keterangan: entry.keterangan || '',
      petugas: entry.petugas || '',
    };
    setEditingEntry(entry);
    setEditDraft(base);
    resetEditDraftTouched();
    setEditInitialFingerprint(JSON.stringify(base));
    const existingDraft = readFormDraft<B3EditDraftData>(b3EditDraftKey(entry.id));
    setSavedEditDraft(existingDraft);
    setEditDraftBannerVisible(Boolean(existingDraft));
  };

  const handleSaveEdit = async () => {
    if (!editingEntry || !editDraft) return;
    const kg = parseInputKg(editDraft.jumlahKg) ?? 0;
    setSavingEdit(true);
    try {
      await onUpdateEntry(editingEntry.id, {
        jenisLimbah: editDraft.jenisLimbah,
        tanggalMasuk: editDraft.tanggalMasuk,
        periodLabel: deriveB3PeriodLabelFromIso(editDraft.tanggalMasuk),
        sumberLimbah: editDraft.sumberLimbah.trim() || 'All Area',
        jumlahKg: kg,
        jumlahTon: kgToTon(kg),
        maksSimpanHari: editDraft.maksSimpanHari,
        maksSimpanTanggal: addDaysIso(editDraft.tanggalMasuk, editDraft.maksSimpanHari),
        tanggalKeluar: editDraft.tanggalKeluar.trim() || undefined,
        pickupBatchId: editDraft.tanggalKeluar.trim()
          ? editingEntry.pickupBatchId || `pickup-${editDraft.tanggalKeluar.trim()}`
          : undefined,
        tujuanPenyerahan: editDraft.tujuanPenyerahan.trim() || undefined,
        nomorManifest: editDraft.nomorManifest.trim() || undefined,
        sisaTpsKg: editDraft.tanggalKeluar.trim()
          ? parseNumericCell(editDraft.sisaTpsKg) ?? 0
          : kg,
        keterangan: editDraft.keterangan.trim() || undefined,
        petugas: editDraft.petugas.trim() || editingEntry.petugas,
      });
      clearFormDraft(b3EditDraftKey(editingEntry.id));
      setSavedEditDraft(null);
      setEditDraftBannerVisible(false);
      setEditingEntry(null);
      setEditDraft(null);
      setBanner({ type: 'ok', text: 'Perubahan baris logbook limbah B3 berhasil disimpan.' });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memperbarui data limbah B3.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const cardSurface = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';

  return (
    <div className="space-y-4">
      {/* Top Action Toolbar */}
      <div className={`rounded-2xl border p-4 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Logbook Neraca Limbah B3
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pencatatan harian petugas TPS B3, pencatatan pengangkutan transporter &amp; manifest,
              serta export Excel (.xlsx) resmi MHKN per bulan, 3 bulan, 6 bulan, atau tahunan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="h-9 px-3 rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>QR Barcode TPS B3</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileImport(file);
              }}
            />
            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className={`h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{importing ? 'Meng-import...' : 'Import CSV / Excel'}</span>
            </button>

            <button
              type="button"
              onClick={() => openPickupModal()}
              className="h-9 px-3 rounded-xl border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Tandai Sudah Diangkut ({pendingEntries.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              className="h-9 px-3.5 rounded-xl bg-[#00A651] hover:bg-[#008C45] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('input')}
              className="h-9 px-3.5 rounded-xl bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Input Harian</span>
            </button>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-start gap-2.5 ${
            banner.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
          }`}
        >
          {banner.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="flex-1">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
            <span>Total Limbah B3 Masuk</span>
            <Biohazard className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {formatB3KgId(summary.totalMasukKg, true)}{' '}
            <span className="text-sm font-bold text-slate-500">Kg</span>
          </div>
          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 mt-1">
            {formatTonId(summary.totalMasukTon, true)} Ton · {summary.rowCount} pencatatan
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
            <span>Diangkut Transporter</span>
            <Truck className="w-4 h-4 text-[#00A651]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#008C45] dark:text-emerald-400 tabular-nums">
            {formatB3KgId(summary.totalKeluarKg, true)}{' '}
            <span className="text-sm font-bold opacity-80">Kg</span>
          </div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
            {formatTonId(summary.totalKeluarTon, true)} Ton · {summary.pickupBatchCount} batch
            manifest
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
            <span>Sisa di TPS B3 (Pending)</span>
            <Clock className="w-4 h-4 text-orange-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-orange-700 dark:text-orange-300 tabular-nums">
            {formatB3KgId(summary.totalSisaTpsKg, true)}{' '}
            <span className="text-sm font-bold opacity-80">Kg</span>
          </div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
            {summary.pendingRowCount} baris menunggu pengangkutan
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
            <span>Batas Simpan Terdekat</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">
            {nearestDeadline
              ? formatIsoToB3ShortDate(nearestDeadline.maksSimpanTanggal)
              : 'TPS Kosong'}
          </div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
            {nearestDeadline
              ? `${nearestDeadline.jenisLimbah} · ${nearestDeadline.sumberLimbah} (+${nearestDeadline.maksSimpanHari} hr)`
              : 'Semua limbah B3 sudah terangkut'}
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          {
            id: 'logbook' as const,
            label: `Logbook Harian TPS B3 (${entries.length})`,
            icon: FileSpreadsheet,
          },
          {
            id: 'input' as const,
            label: 'Input Harian Petugas',
            icon: ClipboardCheck,
          },
          {
            id: 'analytics' as const,
            label: 'Analitik Jenis & Sumber B3',
            icon: BarChart3,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0054A6] text-white shadow-xs'
                  : isDark
                    ? 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: LOGBOOK TABLE */}
      {subTab === 'logbook' && (
        <div className={`rounded-2xl border p-4 space-y-3.5 ${cardSurface}`}>
          {/* Period Sheet Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setSelectedPeriod('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                selectedPeriod === 'ALL'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Semua Periode ({entries.length})
            </button>
            {periods.map((p) => {
              const count = entries.filter(
                (e) => e.periodLabel.trim().toUpperCase() === p
              ).length;
              const active = selectedPeriod === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSelectedPeriod(p)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    active
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {p} ({count})
                </button>
              );
            })}
          </div>

          {/* Saringan Tahun + Bulan */}
          <YearMonthFilter
            idPrefix="logbook-b3"
            year={ym.year}
            month={ym.month}
            onYearChange={ym.setYear}
            onMonthChange={ym.setMonth}
            years={ym.years}
            yearCounts={ym.yearCounts}
            totalCount={ym.totalCount}
            shownCount={ym.shownCount}
            countNoun="data"
          />

          {/* Search & Filter Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari sumber, jenis limbah, manifest, petugas..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="sm:col-span-3">
              <select
                value={filterJenis}
                onChange={(e) => setFilterJenis(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="ALL">Semua Jenis Limbah B3</option>
                {jenisOptions.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <select
                value={filterStatus}
                onChange={(e) =>
                  setFilterStatus(e.target.value as 'ALL' | 'pending' | 'hauled')
                }
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="ALL">Semua Status TPS</option>
                <option value="pending">Di TPS (Belum Diangkut)</option>
                <option value="hauled">Sudah Diangkut Transporter</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <select
                aria-label="Filter status paraf HSE"
                value={filterParaf}
                onChange={(e) =>
                  setFilterParaf(e.target.value as 'ALL' | 'signed' | 'unsigned')
                }
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="ALL">Semua Paraf HSE</option>
                <option value="signed">Terparaf HSE</option>
                <option value="unsigned">Belum Diparaf HSE</option>
              </select>
            </div>
          </div>

          {/* Paraf HSE progress strip */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
              <BadgeCheck className="w-3.5 h-3.5" />
              {parafCounts.signed} dari {parafCounts.total} baris terparaf HSE
            </span>
            <span>
              {parafCounts.total - parafCounts.signed} baris menunggu paraf HSE
              {canParafHse
                ? ' — klik tombol Paraf HSE pada baris setelah petugas selesai menginput.'
                : '.'}
            </span>
          </div>

          {/* Contextual Quick Pickup Bar for Pending Waste in TPS */}
          {pendingEntries.length > 0 && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/75 dark:bg-emerald-950/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs text-emerald-900 dark:text-emerald-200">
                <Truck className="w-4 h-4 text-[#00A651] shrink-0" />
                <span>
                  <strong>{pendingEntries.length} catatan limbah B3</strong> sedang tersimpan di TPS (
                  <strong>{formatB3KgId(totalPendingKg, true)} Kg</strong> /{' '}
                  <strong>{formatTonId(kgToTon(totalPendingKg), true)} Ton</strong>) menunggu pengangkutan pihak ketiga.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeTableSelectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openPickupModal(activeTableSelectedIds)}
                    className="h-8 px-3 rounded-lg bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tandai {activeTableSelectedIds.length} Terpilih Diangkut</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openPickupModal()}
                  className="h-8 px-3 rounded-lg bg-[#00A651] hover:bg-[#008C45] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>Tandai Semua di TPS Sudah Diangkut</span>
                </button>
              </div>
            </div>
          )}

          {/* Data Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[1180px] text-xs">
              <thead>
                <tr className="bg-slate-800 text-white">
                  <th className="px-2.5 py-2.5 text-center font-bold w-10 sticky left-0 z-20 bg-slate-800">
                    {visiblePendingEntries.length > 0 ? (
                      <input
                        type="checkbox"
                        aria-label="Pilih semua baris yang masih di TPS"
                        title="Pilih semua baris di TPS untuk ditandai diangkut"
                        checked={
                          visiblePendingEntries.length > 0 &&
                          visiblePendingEntries.every((e) => tableSelectedPendingIds.has(e.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setTableSelectedPendingIds(
                              new Set(visiblePendingEntries.map((item) => item.id))
                            );
                          } else {
                            setTableSelectedPendingIds(new Set());
                          }
                        }}
                        className="rounded border-slate-400 text-[#00A651] cursor-pointer"
                      />
                    ) : (
                      'No'
                    )}
                  </th>
                  <th className="px-3 py-2.5 text-left font-bold whitespace-nowrap sticky left-10 z-20 bg-slate-800 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.25)]">Tgl Masuk</th>
                  <th className="px-3 py-2.5 text-left font-bold">Jenis Limbah B3</th>
                  <th className="px-3 py-2.5 text-left font-bold">Sumber Limbah</th>
                  <th className="px-3 py-2.5 text-right font-bold whitespace-nowrap">Berat (Kg)</th>
                  <th className="px-3 py-2.5 text-right font-bold whitespace-nowrap">Berat (Ton)</th>
                  <th className="px-3 py-2.5 text-center font-bold whitespace-nowrap">Maks Simpan</th>
                  <th className="px-3 py-2.5 text-left font-bold whitespace-nowrap">
                    Keluar TPS &amp; Manifest
                  </th>
                  <th className="px-3 py-2.5 text-left font-bold">Petugas &amp; Paraf</th>
                  <th className="px-3 py-2.5 text-left font-bold whitespace-nowrap">Paraf HSE</th>
                  <th className="px-2.5 py-2.5 text-center font-bold w-24">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {ym.filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="px-4 py-8 text-center text-slate-500 dark:text-slate-400"
                    >
                      Tidak ada data logbook limbah B3 yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  ym.filtered.map((entry, idx) => {
                    const isPending = !entry.tanggalKeluar;
                    const isChecked = isPending && tableSelectedPendingIds.has(entry.id);
                    return (
                      <tr
                        key={entry.id}
                        className={`${
                          isChecked
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/25'
                            : 'bg-white dark:bg-slate-900/40'
                        } hover:bg-slate-50 dark:hover:bg-slate-800/60`}
                      >
                        <td className={`px-2.5 py-2 text-center font-bold text-slate-400 sticky left-0 z-10 ${isChecked ? 'bg-emerald-50 dark:bg-emerald-950' : 'bg-white dark:bg-slate-900'}`}>
                          {isPending ? (
                            <input
                              type="checkbox"
                              aria-label={`Pilih ${entry.jenisLimbah} ${entry.sumberLimbah}`}
                              checked={isChecked}
                              onChange={() => {
                                setTableSelectedPendingIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(entry.id)) next.delete(entry.id);
                                  else next.add(entry.id);
                                  return next;
                                });
                              }}
                              className="rounded border-slate-300 text-[#00A651] cursor-pointer"
                            />
                          ) : (
                            idx + 1
                          )}
                        </td>
                        <td className={`px-3 py-2 whitespace-nowrap font-semibold sticky left-10 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)] ${isChecked ? 'bg-emerald-50 dark:bg-emerald-950' : 'bg-white dark:bg-slate-900'}`}>
                          {formatIsoToB3ShortDate(entry.tanggalMasuk)}
                        </td>
                        <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-100">
                          {entry.jenisLimbah}
                        </td>
                        <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                          {entry.sumberLimbah}
                        </td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums">
                          {formatB3KgId(entry.jumlahKg, true)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                          {formatTonId(entry.jumlahTon, true)}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          <span className="font-semibold">
                            {formatIsoToB3ShortDate(entry.maksSimpanTanggal)}
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            +{entry.maksSimpanHari} hari
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          {entry.tanggalKeluar ? (
                            <div className="space-y-0.5">
                              <div className="font-bold text-[#008C45] dark:text-emerald-400 inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {formatIsoToB3ShortDate(entry.tanggalKeluar)} ·{' '}
                                  {entry.tujuanPenyerahan || DEFAULT_B3_TRANSPORTER}
                                </span>
                              </div>
                              {entry.nomorManifest && (
                                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                  Manifest: {entry.nomorManifest}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                                Di TPS ({formatB3KgId(entry.sisaTpsKg ?? entry.jumlahKg, true)} Kg)
                              </span>
                              <button
                                type="button"
                                onClick={() => openPickupModal([entry.id])}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#00A651] hover:bg-[#008C45] text-white text-[10.5px] font-bold transition-colors cursor-pointer shadow-2xs"
                                title="Tandai limbah B3 ini sudah diangkut transporter pihak ketiga"
                              >
                                <Truck className="w-3 h-3" />
                                <span>Tandai Diangkut</span>
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                              {entry.petugas}
                            </span>
                            {entry.petugasParaf && (
                              <img
                                src={entry.petugasParaf}
                                alt={`Paraf ${entry.petugas}`}
                                className="h-6 w-12 object-contain rounded border border-slate-200 bg-white px-0.5"
                              />
                            )}
                          </div>
                          <div className="mt-1">
                            <DataVerificationControl dataKind="b3-logbook" dataId={entry.id} user={user} compact />
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col items-start gap-1.5">
                            <HseParafBadge entry={entry} />
                            {canParafHse && (
                              <button
                                type="button"
                                onClick={() => setParafTarget(entry)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#00582B] hover:bg-[#00451F] text-white text-[10.5px] font-bold transition-colors cursor-pointer shadow-2xs"
                                title="Paraf HSE untuk entri ini (setelah petugas selesai menginput)"
                              >
                                <BadgeCheck className="w-3 h-3" />
                                <span>{hasHseParaf(entry) ? 'Ubah Paraf HSE' : 'Paraf HSE'}</span>
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-2.5 py-2 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(entry)}
                              aria-label="Edit baris"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#0054A6] hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ id: entry.id, name: `${entry.jenisLimbah || 'Limbah B3'} — ${entry.tanggalMasuk || ''}` })}
                              aria-label="Hapus baris"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: INPUT HARIAN PETUGAS */}
      {subTab === 'input' && (
        <div className={`rounded-2xl border p-4 sm:p-5 space-y-5 ${cardSurface}`}>
          {inputDraftBannerVisible && savedInputDraft && (
            <DraftResumeBanner
              title="Draf Input Harian Limbah B3 Belum Selesai"
              savedAt={savedInputDraft.savedAt}
              photosDropped={savedInputDraft.photosDropped}
              detail={`Tanggal masuk ${savedInputDraft.data.inputDate}${
                savedInputDraft.data.petugas.trim()
                  ? ` · Petugas ${savedInputDraft.data.petugas.trim()}`
                  : ''
              } · ${savedInputDraft.data.draftRows.filter((r) => r.jumlahKg.trim()).length} baris terisi.`}
              onResume={resumeInputDraft}
              onDiscard={() => setDraftDiscardTarget('input')}
            />
          )}
          <DraftSavedMarker savedAt={inputDraftSavedAt} warning={inputDraftWarning} />
          {/* Officer + Dates (Masuk & Keluar) + Paraf */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Tanggal Masuk Limbah B3
                </label>
                <input
                  type="date"
                  value={inputDate}
                  onChange={(e) => setInputDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sheet:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {deriveB3PeriodLabelFromIso(inputDate)}
                  </strong>
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Tanggal Keluar Limbah
                </label>
                <input
                  type="date"
                  value={inputTanggalKeluar}
                  onChange={(e) => setInputTanggalKeluar(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {inputTanggalKeluar ? 'Langsung tercatat keluar TPS' : 'Kosongkan jika masih di TPS'}
                </p>
              </div>
            </div>

            <div className="md:col-span-7 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Nama Petugas TPS B3 <span className="text-red-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setAddingOfficer((v) => !v)}
                  className="text-[11px] font-bold text-[#0054A6] dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Tambah Nama Sendiri</span>
                </button>
              </div>

              <input
                type="text"
                value={petugas}
                onChange={(e) => setPetugas(e.target.value)}
                placeholder="Ketik atau pilih cepat nama petugas (mis. Firdaus, Dapa)"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
              />

              {addingOfficer && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newOfficerDraft}
                    onChange={(e) => setNewOfficerDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddOfficer();
                      }
                    }}
                    placeholder="Ketik nama petugas baru untuk pilih cepat..."
                    className="flex-1 h-9 px-3 rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50/40 dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddOfficer}
                    className="h-9 px-3 rounded-lg bg-[#0054A6] text-white text-xs font-bold cursor-pointer"
                  >
                    Simpan Nama
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {quickOfficers.map((name) => {
                  const selected = petugas.trim().toLowerCase() === name.toLowerCase();
                  const isCustom = customOfficers.some(
                    (c) => c.toLowerCase() === name.toLowerCase()
                  );
                  return (
                    <span
                      key={name}
                      className={`inline-flex items-center rounded-lg border text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setPetugas(name)}
                        className="px-2.5 py-1 cursor-pointer"
                      >
                        {name}
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOfficer(name)}
                          aria-label={`Hapus ${name}`}
                          className="pr-1.5 opacity-70 hover:opacity-100 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <TpsParafField
              value={petugasParaf}
              onChange={setPetugasParaf}
              officerName={petugas}
            />
          </div>

          {/* Input Mode Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setInputMode('sheet')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  inputMode === 'sheet'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Input Multi-Baris (Sekaligus)
              </button>
              <button
                type="button"
                onClick={() => setInputMode('single')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  inputMode === 'single'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Input 1 Baris Cepat
              </button>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Petugas cukup timbang dalam <strong>Kg</strong> — sistem otomatis mengonversi ke{' '}
              <strong>Ton</strong> &amp; menghitung batas simpan (+2 / +90 hari).
            </span>
          </div>

          {inputMode === 'sheet' ? (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-800 text-white">
                      <th className="px-2.5 py-2.5 text-left font-bold w-8 sticky left-0 z-20 bg-slate-800">#</th>
                      <th className="px-2.5 py-2.5 text-left font-bold min-w-[155px] sticky left-8 z-20 bg-slate-800 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.25)]">
                        Jenis Limbah B3
                      </th>
                      <th className="px-2.5 py-2.5 text-left font-bold min-w-[175px]">
                        Sumber / Ruangan
                      </th>
                      <th className="px-2.5 py-2.5 text-right font-bold w-28">Berat (Kg)</th>
                      <th className="px-2.5 py-2.5 text-right font-bold w-28">Setara (Ton)</th>
                      <th className="px-2.5 py-2.5 text-center font-bold w-28">Masa Simpan</th>
                      <th className="px-2 py-2.5 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {draftRows.map((r, idx) => {
                      const kgVal = parseInputKg(r.jumlahKg);
                      const tonVal = kgVal !== null ? kgToTon(kgVal) : null;
                      return (
                        <tr
                          key={r.rowKey}
                          className={
                            kgVal !== null
                              ? 'bg-amber-50/50 dark:bg-amber-950/20'
                              : 'bg-white dark:bg-slate-900/40'
                          }
                        >
                          <td className={`px-2.5 py-2 font-bold text-slate-400 sticky left-0 z-10 ${kgVal !== null ? 'bg-amber-50 dark:bg-amber-950' : 'bg-white dark:bg-slate-900'}`}>{idx + 1}</td>
                          <td className={`px-2 py-1.5 sticky left-8 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)] ${kgVal !== null ? 'bg-amber-50 dark:bg-amber-950' : 'bg-white dark:bg-slate-900'}`}>
                            <input
                              type="text"
                              list="b3-portal-jenis-datalist"
                              value={r.jenisLimbah}
                              onChange={(e) =>
                                handleUpdateDraftRow(r.rowKey, { jenisLimbah: e.target.value })
                              }
                              placeholder="Pilih atau ketik jenis B3..."
                              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="text"
                              list="b3-portal-sources-datalist"
                              value={r.sumberLimbah}
                              onChange={(e) =>
                                handleUpdateDraftRow(r.rowKey, { sumberLimbah: e.target.value })
                              }
                              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={r.jumlahKg}
                              onChange={(e) =>
                                handleUpdateDraftRow(r.rowKey, { jumlahKg: e.target.value })
                              }
                              placeholder="0,00"
                              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-right font-bold tabular-nums"
                            />
                          </td>
                          <td className="px-2.5 py-2 text-right font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                            {tonVal !== null ? formatTonId(tonVal, true) : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-center">
                            <select
                              value={r.maksSimpanHari}
                              onChange={(e) =>
                                handleUpdateDraftRow(r.rowKey, {
                                  maksSimpanHari: Number(e.target.value),
                                })
                              }
                              className="h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
                            >
                              <option value={2}>+2 Hari</option>
                              <option value={90}>+90 Hari</option>
                              <option value={180}>+180 Hari</option>
                            </select>
                          </td>
                          <td className="px-2 py-1.5 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setDraftRows((prev) =>
                                  prev.length > 1
                                    ? prev.filter((item) => item.rowKey !== r.rowKey)
                                    : prev
                                )
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <datalist id="b3-portal-sources-datalist">
                {B3_WASTE_SOURCES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <datalist id="b3-portal-jenis-datalist">
                {jenisOptions.map((j) => (
                  <option key={j} value={j} />
                ))}
              </datalist>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftRows((prev) => [
                        ...prev,
                        {
                          rowKey: `b3-add-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                          jenisLimbah: 'Medis Padat',
                          sumberLimbah: 'Lantai 7',
                          jumlahKg: '',
                          maksSimpanHari: 2,
                        },
                      ])
                    }
                    className="h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Baris</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDraftRows}
                    className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    Siap simpan: <strong>{filledDraftRows.length} baris</strong> ·{' '}
                    <strong className="text-amber-700 dark:text-amber-300">
                      {formatB3KgId(draftTotalKg, true)} Kg (
                      {formatTonId(kgToTon(draftTotalKg), true)} Ton)
                    </strong>
                  </span>
                  <button
                    type="button"
                    disabled={savingInput}
                    onClick={() => void handleSaveMultiRows()}
                    className="h-10 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    <span>{savingInput ? 'Menyimpan...' : 'Simpan ke Logbook B3'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Jenis Limbah B3 (Pilih / Ketik Manual)
                </label>
                <input
                  type="text"
                  list="b3-portal-jenis-single-datalist"
                  value={singleJenis}
                  onChange={(e) => {
                    setSingleJenis(e.target.value);
                    setSingleMaksHari(inferDefaultStorageDays(e.target.value));
                  }}
                  placeholder="Pilih atau ketik jenis limbah B3..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                />
                <datalist id="b3-portal-jenis-single-datalist">
                  {jenisOptions.map((j) => (
                    <option key={j} value={j} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Sumber / Ruangan
                </label>
                <select
                  value={singleSumber}
                  onChange={(e) => setSingleSumber(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  {B3_WASTE_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  <option value="__custom__">+ Tulis Unit Lainnya...</option>
                </select>
                {singleSumber === '__custom__' && (
                  <input
                    type="text"
                    value={singleCustomSumber}
                    onChange={(e) => setSingleCustomSumber(e.target.value)}
                    placeholder="Nama unit / ruangan"
                    className="mt-2 w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Berat Limbah (Kg)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={singleKg}
                  onChange={(e) => setSingleKg(e.target.value)}
                  placeholder="Mis. 6,50"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold tabular-nums"
                />
                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 mt-1">
                  Setara:{' '}
                  {parseInputKg(singleKg) !== null
                    ? `${formatTonId(kgToTon(parseInputKg(singleKg)!), true)} Ton`
                    : '0 Ton'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Maksimal Penyimpanan
                </label>
                <select
                  value={singleMaksHari}
                  onChange={(e) => setSingleMaksHari(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value={2}>+2 Hari (Infeksius / Medis)</option>
                  <option value={90}>+90 Hari (Kimia / Lab / Farmasi)</option>
                  <option value={180}>+180 Hari</option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  s/d {formatIsoToB3ShortDate(addDaysIso(inputDate, singleMaksHari))}
                </p>
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Keterangan (Opsional)
                </label>
                <input
                  type="text"
                  value={singleKeterangan}
                  onChange={(e) => setSingleKeterangan(e.target.value)}
                  placeholder="Catatan tambahan..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={savingInput}
                  onClick={() => void handleSaveSingleRow()}
                  className="w-full h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>{savingInput ? 'Menyimpan...' : 'Simpan 1 Baris'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ANALYTICS */}
      {subTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={`rounded-2xl border p-4 ${cardSurface}`}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              Total Timbulan Limbah B3 per Jenis (Kg)
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartByJenis} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="jenis" width={120} tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value) => {
                      const num = Number(value ?? 0);
                      return [
                        `${formatB3KgId(num, true)} Kg (${formatTonId(kgToTon(num), true)} Ton)`,
                        'Total Masuk',
                      ];
                    }}
                  />
                  <Bar dataKey="kg" fill="#D97706" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className={`rounded-2xl border p-4 ${cardSurface}`}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              10 Sumber / Unit Penghasil Limbah B3 Terbesar (Kg)
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartBySumber} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="sumber" width={130} tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value) => [
                      `${formatB3KgId(Number(value ?? 0), true)} Kg`,
                      'Total Masuk',
                    ]}
                  />
                  <Bar dataKey="kg" fill="#0054A6" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: TRANSPORTER PICKUP (KELUAR TPS B3) */}
      {pickupModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Truck className="w-5 h-5 text-[#00A651]" />
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Tandai Limbah B3 Sudah Diangkut (Keluar TPS)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Centang baris limbah B3 di TPS yang sudah diangkut transporter — otomatis masuk
                    kolom Keluar &amp; Manifest dengan rapi saat ditarik ke Excel.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPickupModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Tanggal Keluar Limbah
                  </label>
                  <input
                    type="date"
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Tujuan Penyerahan / Transporter
                  </label>
                  <input
                    type="text"
                    list="b3-pickup-transporter-list"
                    value={pickupTransporter}
                    onChange={(e) => setPickupTransporter(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                  />
                  <datalist id="b3-pickup-transporter-list">
                    {B3_WASTE_TRANSPORTERS.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Nomor Manifest (Festronik · Opsional)
                  </label>
                  <input
                    type="text"
                    value={pickupManifest}
                    onChange={(e) => setPickupManifest(e.target.value)}
                    placeholder="Contoh: HLO20261214-1288 (boleh kosong)"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Sisa di TPS (Kg)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={pickupSisaKg}
                      onChange={(e) => setPickupSisaKg(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Keterangan
                    </label>
                    <input
                      type="text"
                      value={pickupKeterangan}
                      onChange={(e) => setPickupKeterangan(e.target.value)}
                      placeholder="Opsional"
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Daftar Limbah B3 di TPS ({pendingEntries.length} baris menunggu)
                  </span>
                  {pendingEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPickupSelectedIds(
                          pickupSelectedIds.size === pendingEntries.length
                            ? new Set()
                            : new Set(pendingEntries.map((e) => e.id))
                        )
                      }
                      className="text-[#0054A6] dark:text-sky-400 font-bold hover:underline cursor-pointer"
                    >
                      {pickupSelectedIds.size === pendingEntries.length
                        ? 'Batal Pilih Semua'
                        : 'Pilih Semua'}
                    </button>
                  )}
                </div>

                {pendingEntries.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                    Semua limbah B3 saat ini sudah tercatat keluar TPS.
                  </p>
                ) : (
                  <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
                    {pendingEntries.map((item) => {
                      const checked = pickupSelectedIds.has(item.id);
                      return (
                        <label
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setPickupSelectedIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(item.id)) next.delete(item.id);
                                  else next.add(item.id);
                                  return next;
                                });
                              }}
                              className="rounded border-slate-300 text-[#00A651]"
                            />
                            <div className="min-w-0">
                              <span className="font-bold">{item.jenisLimbah}</span> ·{' '}
                              <span>{item.sumberLimbah}</span>
                              <span className="block text-[10px] text-slate-400">
                                Masuk {formatIsoToB3ShortDate(item.tanggalMasuk)} · Maks{' '}
                                {formatIsoToB3ShortDate(item.maksSimpanTanggal)}
                              </span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-bold tabular-nums">
                              {formatB3KgId(item.jumlahKg, true)} Kg
                            </div>
                            <div className="text-[10px] font-mono text-amber-700 dark:text-amber-300">
                              {formatTonId(item.jumlahTon, true)} Ton
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Terpilih: {pickupSelectedIds.size} baris ·{' '}
                <span className="text-[#008C45] dark:text-emerald-400">
                  {formatB3KgId(selectedPickupTotalKg, true)} Kg (
                  {formatTonId(kgToTon(selectedPickupTotalKg), true)} Ton)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPickupModalOpen(false)}
                  className="h-9 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={savingPickup || pickupSelectedIds.size === 0}
                  onClick={() => void handleSubmitPickup()}
                  className="h-9 px-4 rounded-xl bg-[#00A651] hover:bg-[#008C45] disabled:opacity-50 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{savingPickup ? 'Menyimpan...' : 'Konfirmasi Sudah Diangkut'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDIT ENTRY */}
      {editingEntry && editDraft && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl my-auto max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Edit Baris Logbook Limbah B3
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setEditDraft(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {((editDraftBannerVisible && savedEditDraft) || editDraftSavedAt || editDraftWarning) && (
            <div className="p-5 pb-0 space-y-3">
              {editDraftBannerVisible && savedEditDraft && (
                <DraftResumeBanner
                  title="Draf Edit Entri Limbah B3 Belum Selesai"
                  savedAt={savedEditDraft.savedAt}
                  photosDropped={savedEditDraft.photosDropped}
                  detail={`${savedEditDraft.data.jenisLimbah} · ${savedEditDraft.data.sumberLimbah} · ${savedEditDraft.data.jumlahKg} Kg.`}
                  onResume={resumeEditDraft}
                  onDiscard={() => setDraftDiscardTarget('edit')}
                />
              )}
              <DraftSavedMarker savedAt={editDraftSavedAt} warning={editDraftWarning} />
            </div>
            )}
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Jenis Limbah B3 (Pilih / Manual)</label>
                <input
                  type="text"
                  list="b3-edit-jenis-datalist"
                  value={editDraft.jenisLimbah}
                  onChange={(e) =>
                    setEditDraft({
                      ...editDraft,
                      jenisLimbah: e.target.value,
                      maksSimpanHari: inferDefaultStorageDays(e.target.value),
                    })
                  }
                  placeholder="Pilih atau ketik jenis limbah B3..."
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <datalist id="b3-edit-jenis-datalist">
                  {jenisOptions.map((j) => (
                    <option key={j} value={j} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block font-bold mb-1">Tanggal Masuk</label>
                <input
                  type="date"
                  value={editDraft.tanggalMasuk}
                  onChange={(e) => setEditDraft({ ...editDraft, tanggalMasuk: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Sumber Limbah</label>
                <input
                  type="text"
                  value={editDraft.sumberLimbah}
                  onChange={(e) => setEditDraft({ ...editDraft, sumberLimbah: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">Berat (Kg)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={editDraft.jumlahKg}
                    onChange={(e) => setEditDraft({ ...editDraft, jumlahKg: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Masa Simpan</label>
                  <select
                    value={editDraft.maksSimpanHari}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, maksSimpanHari: Number(e.target.value) })
                    }
                    className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value={2}>+2 Hari</option>
                    <option value={90}>+90 Hari</option>
                    <option value={180}>+180 Hari</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Tanggal Keluar (Opsional)</label>
                <input
                  type="date"
                  value={editDraft.tanggalKeluar}
                  onChange={(e) => setEditDraft({ ...editDraft, tanggalKeluar: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Nomor Manifest</label>
                <input
                  type="text"
                  value={editDraft.nomorManifest}
                  onChange={(e) => setEditDraft({ ...editDraft, nomorManifest: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Transporter</label>
                <input
                  type="text"
                  value={editDraft.tujuanPenyerahan}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, tujuanPenyerahan: e.target.value })
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Petugas</label>
                <input
                  type="text"
                  value={editDraft.petugas}
                  onChange={(e) => setEditDraft({ ...editDraft, petugas: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Keterangan</label>
                <input
                  type="text"
                  value={editDraft.keterangan}
                  onChange={(e) => setEditDraft({ ...editDraft, keterangan: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setEditDraft(null);
                }}
                className="h-9 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void handleSaveEdit()}
                className="h-9 px-4 rounded-xl bg-[#0054A6] hover:bg-[#003F7D] text-white text-xs font-bold cursor-pointer"
              >
                {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXPORT MODAL */}
      <B3WasteExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        entries={entries}
        onExportSuccess={(msg) => setBanner({ type: 'ok', text: msg })}
      />

      {/* QR POSTER MODAL */}
      <B3TpsQrPosterModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        customLogoUrl={customLogoUrl}
        onOpenScanPage={onOpenB3TpsScanMode}
      />

      {/* PARAF HSE MODAL */}
      <HseParafModal
        open={Boolean(parafTarget)}
        entryKey={parafTarget?.id ?? ''}
        entryTitle={
          parafTarget
            ? `${parafTarget.jenisLimbah} · ${parafTarget.sumberLimbah} · ${formatIsoToB3ShortDate(parafTarget.tanggalMasuk)}`
            : ''
        }
        entrySubtitle={
          parafTarget
            ? `Petugas TPS: ${parafTarget.petugas} · ${formatB3KgId(parafTarget.jumlahKg, true)} Kg (${formatTonId(parafTarget.jumlahTon, true)} Ton) · Periode ${parafTarget.periodLabel}`
            : undefined
        }
        defaultSignerName={user.name}
        existing={parafTarget}
        saving={savingParaf}
        onClose={() => setParafTarget(null)}
        onSave={handleSaveParaf}
        onRemove={handleRemoveParaf}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        itemName={deleteTarget ? deleteTarget.name : ''}
        deleting={deletingEntry}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeletingEntry(true);
          try {
            await onDeleteEntry(deleteTarget.id);
            clearFormDraft(b3EditDraftKey(deleteTarget.id));
            setDeleteTarget(null);
          } finally {
            setDeletingEntry(false);
          }
        }}
      />

      <ConfirmDeleteModal
        open={draftDiscardTarget !== null}
        itemName={
          draftDiscardTarget === 'edit'
            ? 'Draf edit entri limbah B3 yang belum selesai'
            : 'Draf input harian limbah B3 yang belum selesai'
        }
        itemDetail={
          draftDiscardTarget === 'edit'
            ? savedEditDraft
              ? `${savedEditDraft.data.jenisLimbah} · ${savedEditDraft.data.sumberLimbah}`
              : undefined
            : savedInputDraft
              ? `Tanggal masuk ${savedInputDraft.data.inputDate}`
              : undefined
        }
        onCancel={() => setDraftDiscardTarget(null)}
        onConfirm={draftDiscardTarget === 'edit' ? discardEditDraft : discardInputDraft}
      />
    </div>
  );
}
