import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  QrCode,
  Recycle,
  RotateCcw,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';
import {
  DAILY_LOGBOOK_FLOOR_PRESETS,
  derivePeriodLabelFromIso,
  DOMESTIC_WASTE_SOURCES,
  formatIsoToExcelDate,
  formatKgId,
  roundKg,
} from '../data/domesticWasteSeed';
import type { DomesticWasteEntry } from '../types/hse';
import {
  addCustomTpsOfficer,
  getCombinedTpsQuickOfficers,
  loadCustomTpsOfficers,
  removeCustomTpsOfficer,
} from '../utils/domesticWasteOfficers';
import { apiFetch } from '../utils/toastBus';
import {
  TPS_OUTBOX_CHANGED_EVENT,
  buildTpsSubmission,
  enqueueTpsSubmission,
  flushTpsOutbox,
  isTpsSheetsActive,
  loadTpsOutbox,
  sendTpsOutboxItem,
} from '../utils/tpsSubmissions';
import { OFFICIAL_MAYAPADA_DARK_LOGO_URL, OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';
import { TpsParafField } from './TpsInlineParafPad';
import type { ThemeMode } from '../utils/theme';

interface PublicTpsInputPageProps {
  theme: ThemeMode;
  customLogoUrl?: string | null;
  onExitToPortal: () => void;
  onDataSaved?: () => void;
}

interface SheetRow {
  rowKey: string;
  sumberSampah: string;
  kardusKg: string;
  botolKg: string;
  kertasKg: string;
  daurUlangLainnyaKg: string;
  residuKg: string;
  mudahTeruraiKg: string;
  olahDaurUlangKg: string;
  olahResiduKg: string;
  olahMudahTeruraiKg: string;
}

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
  return roundKg(num);
}

function createInitialRows(): SheetRow[] {
  return DAILY_LOGBOOK_FLOOR_PRESETS.map((sumber, idx) => ({
    rowKey: `tps-${idx}-${sumber}`,
    sumberSampah: sumber,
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
}

function rowHasWeight(row: SheetRow): boolean {
  return [
    row.kardusKg,
    row.botolKg,
    row.kertasKg,
    row.daurUlangLainnyaKg,
    row.residuKg,
    row.mudahTeruraiKg,
    row.olahDaurUlangKg,
    row.olahResiduKg,
    row.olahMudahTeruraiKg,
  ].some((v) => parseInputKg(v) !== null);
}

function rowMasukTotal(row: SheetRow): number {
  return roundKg(
    (parseInputKg(row.kardusKg) ?? 0) +
      (parseInputKg(row.botolKg) ?? 0) +
      (parseInputKg(row.kertasKg) ?? 0) +
      (parseInputKg(row.daurUlangLainnyaKg) ?? 0) +
      (parseInputKg(row.residuKg) ?? 0) +
      (parseInputKg(row.mudahTeruraiKg) ?? 0)
  );
}

export function PublicTpsInputPage({
  theme,
  customLogoUrl,
  onExitToPortal,
  onDataSaved,
}: PublicTpsInputPageProps) {
  const [entries, setEntries] = useState<DomesticWasteEntry[]>([]);
  const [inputMode, setInputMode] = useState<'sheet' | 'single'>('sheet');
  const [date, setDate] = useState<string>(() => getTodayIso());
  const [petugas, setPetugas] = useState<string>('');
  const [petugasParaf, setPetugasParaf] = useState<string>('');
  const [customOfficers, setCustomOfficers] = useState<string[]>(() => loadCustomTpsOfficers());
  const [addingOfficer, setAddingOfficer] = useState(false);
  const [newOfficerDraft, setNewOfficerDraft] = useState('');

  // Multi-floor sheet state
  const [rows, setRows] = useState<SheetRow[]>(() => createInitialRows());
  const [showProcessingCols, setShowProcessingCols] = useState(false);

  // Single-row state
  const [singleSumber, setSingleSumber] = useState<string>('Lantai 9');
  const [singleCustomSumber, setSingleCustomSumber] = useState<string>('');
  const [singleWeights, setSingleWeights] = useState({
    kardusKg: '',
    botolKg: '',
    kertasKg: '',
    daurUlangLainnyaKg: '',
    residuKg: '',
    mudahTeruraiKg: '',
    olahDaurUlangKg: '',
    olahResiduKg: '',
    olahMudahTeruraiKg: '',
  });

  const [saving, setSaving] = useState(false);
  const [outboxCount, setOutboxCount] = useState<number>(() => loadTpsOutbox().length);
  const [retryingOutbox, setRetryingOutbox] = useState(false);
  const sheetsActive = isTpsSheetsActive();
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [lastReceipt, setLastReceipt] = useState<Record<string, unknown> | null>(null);

  const isDark = theme === 'dark';
  const logoSrc =
    customLogoUrl ||
    (isDark ? OFFICIAL_MAYAPADA_DARK_LOGO_URL : OFFICIAL_MAYAPADA_LOGO_URL);

  const loadEntries = useCallback(async () => {
    try {
      const res = await apiFetch('/api/domestic-waste');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.entries)) {
        setEntries(data.entries);
      }
    } catch {
      // Ignore load error
    }
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  // Antrean kiriman Sheets: coba kirim saat halaman dibuka, saat
  // jaringan kembali, dan perbarui hitungan antrean saat berubah.
  useEffect(() => {
    if (!sheetsActive) return;
    const refresh = () => setOutboxCount(loadTpsOutbox().length);
    const retry = () => {
      void flushTpsOutbox().then(refresh);
    };
    retry();
    window.addEventListener('online', retry);
    window.addEventListener(TPS_OUTBOX_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener('online', retry);
      window.removeEventListener(TPS_OUTBOX_CHANGED_EVENT, refresh);
    };
  }, [sheetsActive]);

  const handleRetryOutbox = async () => {
    setRetryingOutbox(true);
    try {
      const result = await flushTpsOutbox();
      setOutboxCount(result.remaining);
      setFeedback(
        result.remaining === 0
          ? { type: 'ok', text: 'Semua kiriman antrean berhasil terkirim ke tim HSE.' }
          : {
              type: 'err',
              text: `${result.sent} kiriman terkirim; ${result.remaining} kiriman masih antre di perangkat ini dan akan dicoba lagi.`,
            }
      );
    } finally {
      setRetryingOutbox(false);
    }
  };

  const quickOfficers = useMemo(
    () => getCombinedTpsQuickOfficers(customOfficers),
    [customOfficers]
  );

  const entriesForDate = useMemo(
    () => entries.filter((e) => e.date === date).sort((a, b) => a.no - b.no),
    [entries, date]
  );

  const sheetTotals = useMemo(() => {
    let filledCount = 0;
    let totalMasuk = 0;
    for (const r of rows) {
      if (rowHasWeight(r) && r.sumberSampah.trim()) filledCount += 1;
      totalMasuk += rowMasukTotal(r);
    }
    return { filledCount, totalMasuk: roundKg(totalMasuk) };
  }, [rows]);

  const handleAddOfficerName = () => {
    const { customOfficers: nextList, addedName } = addCustomTpsOfficer(newOfficerDraft);
    if (!addedName) return;
    setCustomOfficers(nextList);
    setPetugas(addedName);
    setNewOfficerDraft('');
    setAddingOfficer(false);
  };

  const handleRemoveOfficerName = (name: string) => {
    const nextList = removeCustomTpsOfficer(name);
    setCustomOfficers(nextList);
  };

  const updateRowField = (rowKey: string, field: keyof SheetRow, value: string) => {
    setRows((prev) => prev.map((r) => (r.rowKey === rowKey ? { ...r, [field]: value } : r)));
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        rowKey: `tps-extra-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        sumberSampah: 'Lantai 2',
        kardusKg: '',
        botolKg: '',
        kertasKg: '',
        daurUlangLainnyaKg: '',
        residuKg: '',
        mudahTeruraiKg: '',
        olahDaurUlangKg: '',
        olahResiduKg: '',
        olahMudahTeruraiKg: '',
      },
    ]);
  };

  const handleRemoveRow = (rowKey: string) => {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.rowKey !== rowKey)));
  };

  const downloadLastReceipt = () => {
    if (!lastReceipt) return;
    const blob = new Blob([JSON.stringify(lastReceipt, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bukti-tps-domestik-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const officerName = petugas.trim();
    if (!officerName) {
      setFeedback({
        type: 'err',
        text: 'Nama Petugas Pencatat wajib diisi sebelum disimpan.',
      });
      return;
    }

    if (!petugasParaf.trim()) {
      setFeedback({
        type: 'err',
        text: 'Paraf Petugas wajib digoreskan terlebih dahulu sebelum disimpan.',
      });
      return;
    }

    const periodLabel = derivePeriodLabelFromIso(date);
    const dateLabel = formatIsoToExcelDate(date);

    let batch: Partial<DomesticWasteEntry>[] = [];

    if (inputMode === 'sheet') {
      for (const row of rows) {
        const sumber = row.sumberSampah.trim();
        if (!sumber || !rowHasWeight(row)) continue;
        batch.push({
          date,
          dateLabel,
          periodLabel,
          sumberSampah: sumber,
          kardusKg: parseInputKg(row.kardusKg),
          botolKg: parseInputKg(row.botolKg),
          kertasKg: parseInputKg(row.kertasKg),
          daurUlangLainnyaKg: parseInputKg(row.daurUlangLainnyaKg),
          residuKg: parseInputKg(row.residuKg),
          mudahTeruraiKg: parseInputKg(row.mudahTeruraiKg),
          petugas: officerName,
          petugasParaf,
          olahDaurUlangKg: parseInputKg(row.olahDaurUlangKg),
          olahResiduKg: parseInputKg(row.olahResiduKg),
          olahMudahTeruraiKg: parseInputKg(row.olahMudahTeruraiKg),
          penanggungJawabTps: 'Unit Lingkungan (HSE)',
        });
      }
      if (batch.length === 0) {
        setFeedback({
          type: 'err',
          text: 'Isi minimal satu kolom berat sampah (Kg) pada lantai/sumber terlebih dahulu.',
        });
        return;
      }
    } else {
      const sumber =
        singleSumber === '__CUSTOM__' ? singleCustomSumber.trim() : singleSumber.trim();
      if (!sumber) {
        setFeedback({ type: 'err', text: 'Sumber Sampah wajib dipilih atau diisi.' });
        return;
      }
      const payload: Partial<DomesticWasteEntry> = {
        date,
        dateLabel,
        periodLabel,
        sumberSampah: sumber,
        kardusKg: parseInputKg(singleWeights.kardusKg),
        botolKg: parseInputKg(singleWeights.botolKg),
        kertasKg: parseInputKg(singleWeights.kertasKg),
        daurUlangLainnyaKg: parseInputKg(singleWeights.daurUlangLainnyaKg),
        residuKg: parseInputKg(singleWeights.residuKg),
        mudahTeruraiKg: parseInputKg(singleWeights.mudahTeruraiKg),
        petugas: officerName,
        petugasParaf,
        olahDaurUlangKg: parseInputKg(singleWeights.olahDaurUlangKg),
        olahResiduKg: parseInputKg(singleWeights.olahResiduKg),
        olahMudahTeruraiKg: parseInputKg(singleWeights.olahMudahTeruraiKg),
        penanggungJawabTps: 'Unit Lingkungan (HSE)',
      };
      const hasAny = [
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
      if (!hasAny) {
        setFeedback({
          type: 'err',
          text: 'Isi minimal satu kolom berat sampah (Kg) lebih dari 0.',
        });
        return;
      }
      batch = [payload];
    }

    setSaving(true);
    try {
      if (sheetsActive) {
        // Tahap 1: kiriman masuk antrean lokal dulu, lalu dicoba
        // kirim ke Sheets. Kegagalan jaringan tidak menghilangkan
        // kiriman; Admin HSE meninjau kiriman berstatus menunggu.
        const submission = buildTpsSubmission(batch, petugasParaf);
        enqueueTpsSubmission(submission);
        setOutboxCount(loadTpsOutbox().length);
        let sent = true;
        try {
          await sendTpsOutboxItem(submission);
        } catch {
          sent = false;
        }
        setOutboxCount(loadTpsOutbox().length);
        const { customOfficers: syncedList } = addCustomTpsOfficer(officerName);
        setCustomOfficers(syncedList);
        const totalKg = roundKg(
          batch.reduce(
            (sum, item) =>
              sum +
              (item.kardusKg ?? 0) +
              (item.botolKg ?? 0) +
              (item.kertasKg ?? 0) +
              (item.daurUlangLainnyaKg ?? 0) +
              (item.residuKg ?? 0) +
              (item.mudahTeruraiKg ?? 0),
            0
          )
        );
        setLastReceipt({
          jenisKiriman: 'TPS Sampah Domestik',
          entries: batch,
          savedAt: new Date().toISOString(),
          mode: sent ? 'sheets' : 'antre-sheets',
          batchId: submission.batchId,
        });
        setFeedback({
          type: 'ok',
          text: sent
            ? `Kiriman terkirim ke tim HSE: ${batch.length} baris (${formatKgId(totalKg, false)} kg) tanggal ${dateLabel} atas nama ${officerName}. Kiriman menunggu tinjauan Admin HSE sebelum masuk Log Book.`
            : `Kiriman tersimpan aman di antrean perangkat ini: ${batch.length} baris (${formatKgId(totalKg, false)} kg) tanggal ${dateLabel} atas nama ${officerName}. Jaringan/pintu server belum terjangkau; kiriman akan terkirim otomatis saat sambungan kembali, atau tekan "Kirim ulang antrean".`,
        });
        setRows(createInitialRows());
        setSingleWeights({
          kardusKg: '',
          botolKg: '',
          kertasKg: '',
          daurUlangLainnyaKg: '',
          residuKg: '',
          mudahTeruraiKg: '',
          olahDaurUlangKg: '',
          olahResiduKg: '',
          olahMudahTeruraiKg: '',
        });
        setPetugasParaf('');
        return;
      }

      const res =
        batch.length === 1
          ? await apiFetch('/api/domestic-waste', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(batch[0]),
            })
          : await apiFetch('/api/domestic-waste/import', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ entries: batch }),
            });

      if (!res.ok) {
        throw new Error('Gagal menyimpan data ke Log Book TPS.');
      }

      // Automatically remember the officer's name in custom quick-pick list if not yet there
      const { customOfficers: syncedList } = addCustomTpsOfficer(officerName);
      setCustomOfficers(syncedList);

      await loadEntries();
      onDataSaved?.();
      setLastReceipt({
        jenisKiriman: 'TPS Sampah Domestik',
        entries: batch,
        savedAt: new Date().toISOString(),
        mode: 'local',
      });

      const totalSavedKg = roundKg(
        batch.reduce(
          (sum, item) =>
            sum +
            (item.kardusKg ?? 0) +
            (item.botolKg ?? 0) +
            (item.kertasKg ?? 0) +
            (item.daurUlangLainnyaKg ?? 0) +
            (item.residuKg ?? 0) +
            (item.mudahTeruraiKg ?? 0),
          0
        )
      );

      setFeedback({
        type: 'ok',
        text: `Tersimpan di perangkat ini (mode lokal): ${batch.length} baris (${formatKgId(totalSavedKg, false)} kg) tanggal ${dateLabel} atas nama ${officerName} dengan paraf tersimpan. Kiriman ini belum terkirim ke tim HSE; unduh bukti kiriman untuk diteruskan.`,
      });

      if (inputMode === 'sheet') {
        setRows(createInitialRows());
      } else {
        setSingleWeights({
          kardusKg: '',
          botolKg: '',
          kertasKg: '',
          daurUlangLainnyaKg: '',
          residuKg: '',
          mudahTeruraiKg: '',
          olahDaurUlangKg: '',
          olahResiduKg: '',
          olahMudahTeruraiKg: '',
        });
      }
      setPetugasParaf('');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data sampah domestik.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#091322] text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0D1A2E]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={logoSrc}
              alt="Mayapada Hospital Kuningan"
              className="h-8 w-auto object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#00A651] dark:text-emerald-400 flex items-center gap-1">
                <QrCode className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Mode Scan QR TPS</span>
              </p>
              <h1 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                Input Harian Sampah Domestik
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onExitToPortal}
            className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Portal HSE</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5 space-y-5 pb-14">
        <div className="px-4 py-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            <strong>Mode lokal:</strong> kiriman pada halaman ini tersimpan di perangkat ini dan belum terkirim ke tim HSE. Setelah menyimpan, unduh bukti kiriman (JSON) dan teruskan ke tim HSE melalui kanal yang disepakati.
          </p>
        </div>

        {lastReceipt && (
          <div className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] text-xs flex flex-wrap items-center justify-between gap-3">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Bukti kiriman terakhir siap diunduh untuk diteruskan ke tim HSE.</span>
            <button
              type="button"
              onClick={downloadLastReceipt}
              className="h-9 px-3 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-bold cursor-pointer"
            >
              Unduh bukti kiriman (JSON)
            </button>
          </div>
        )}

        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-5 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Formulir Pencatatan Harian TPS (Tanpa Kertas)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Isi berat sampah (Kg), pilih atau tambahkan nama petugas, lalu bubuhkan paraf
                sebelum klik Simpan.
              </p>
            </div>

            <div className="inline-flex bg-slate-100 dark:bg-slate-900 p-1 rounded-lg self-start shrink-0">
              <button
                type="button"
                onClick={() => setInputMode('sheet')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  inputMode === 'sheet'
                    ? 'bg-white dark:bg-[#16243A] text-[#00A651] dark:text-emerald-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Multi-Lantai
              </button>
              <button
                type="button"
                onClick={() => setInputMode('single')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  inputMode === 'single'
                    ? 'bg-white dark:bg-[#16243A] text-[#0054A6] dark:text-sky-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                1 Baris Cepat
              </button>
            </div>
          </div>

          {sheetsActive && outboxCount > 0 && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-amber-900 dark:text-amber-100">
                {outboxCount} kiriman TPS masih antre di perangkat ini dan belum terkirim ke tim
                HSE. Kiriman aman tersimpan dan dicoba lagi otomatis saat jaringan kembali.
              </p>
              <button
                type="button"
                onClick={() => void handleRetryOutbox()}
                disabled={retryingOutbox}
                className="min-h-[34px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {retryingOutbox ? 'Mengirim...' : 'Kirim ulang antrean'}
              </button>
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-2 border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
              }`}
            >
              <span className="flex items-center gap-2">
                {feedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#00A651] shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Tutup pesan"
                className="p-1 rounded hover:bg-black/5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Date + Officer Name */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="qr-tps-date"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Tanggal Penimbangan *
                </label>
                <button
                  type="button"
                  onClick={() => setDate(getTodayIso())}
                  className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Hari Ini
                </button>
              </div>
              <input
                id="qr-tps-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="qr-tps-officer"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Nama Petugas Pencatat (Wajib) *
              </label>
              <input
                id="qr-tps-officer"
                type="text"
                required
                value={petugas}
                onChange={(e) => setPetugas(e.target.value)}
                placeholder="Pilih tombol di bawah atau ketik nama Anda"
                className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
              />
            </div>

            {inputMode === 'sheet' && (
              <div className="sm:col-span-3">
                <button
                  type="button"
                  onClick={() => setShowProcessingCols((v) => !v)}
                  className={`w-full h-11 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    showProcessingCols
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-[#00A651] text-[#006B34] dark:text-emerald-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{showProcessingCols ? 'Sembunyi K–M' : 'Kolom Olah K–M'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Self-Add Quick Officer Picker */}
          <div className="rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 p-3 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-600 dark:text-slate-300 font-semibold mr-1">
                Pilih cepat petugas:
              </span>
              {quickOfficers.map(({ name, isCustom }) => {
                const active = petugas.trim().toLowerCase() === name.toLowerCase();
                return (
                  <span
                    key={name}
                    className={`inline-flex items-center rounded-md border overflow-hidden transition-colors ${
                      active
                        ? 'bg-[#0054A6] text-white border-[#0054A6]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPetugas(name)}
                      className="px-2.5 py-1.5 font-semibold cursor-pointer"
                    >
                      {name}
                    </button>
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => handleRemoveOfficerName(name)}
                        title={`Hapus ${name} dari pilih cepat`}
                        aria-label={`Hapus ${name}`}
                        className={`pr-1.5 pl-0.5 py-1.5 cursor-pointer ${
                          active ? 'text-sky-100 hover:text-white' : 'text-slate-400 hover:text-red-500'
                        }`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                );
              })}

              {!addingOfficer ? (
                <button
                  type="button"
                  onClick={() => setAddingOfficer(true)}
                  className="px-2.5 py-1.5 rounded-md border border-dashed border-[#00A651] bg-emerald-50/70 dark:bg-emerald-950/30 text-[#007A3D] dark:text-emerald-300 font-semibold inline-flex items-center gap-1 hover:bg-emerald-100/70 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Tambah Nama Sendiri</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newOfficerDraft}
                    onChange={(e) => setNewOfficerDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddOfficerName();
                      }
                    }}
                    placeholder="Ketik nama petugas..."
                    autoFocus
                    className="h-8 px-2.5 w-40 rounded-md border border-[#00A651] bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddOfficerName}
                    className="h-8 px-2.5 rounded-md bg-[#00A651] hover:bg-[#008A43] text-white text-xs font-semibold cursor-pointer"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingOfficer(false);
                      setNewOfficerDraft('');
                    }}
                    className="h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Input Section */}
          {inputMode === 'sheet' ? (
            <div className="space-y-3">
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs min-w-[780px]">
                    <thead>
                      <tr className="bg-[#00356B] text-white text-[11px] font-bold">
                        <th className="py-2.5 px-2 text-center w-9 border-r border-white/15 bg-[#00356B] sticky left-0 z-20">No</th>
                        <th className="py-2.5 px-2.5 text-left w-36 border-r border-white/15 bg-[#00356B] sticky left-9 z-20 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.25)]">
                          Sumber / Lantai (C)
                        </th>
                        <th className="py-2.5 px-2 text-center bg-[#006B34] border-r border-white/15">
                          Kardus (D)
                        </th>
                        <th className="py-2.5 px-2 text-center bg-[#006B34] border-r border-white/15">
                          Botol (E)
                        </th>
                        <th className="py-2.5 px-2 text-center bg-[#006B34] border-r border-white/15">
                          Kertas (F)
                        </th>
                        <th className="py-2.5 px-2 text-center bg-[#006B34] border-r border-white/15">
                          Daur Lain (G)
                        </th>
                        <th className="py-2.5 px-2 text-center bg-[#004B91] border-r border-white/15">
                          Residu (H)
                        </th>
                        <th className="py-2.5 px-2 text-center bg-[#004B91] border-r border-white/15">
                          Organik (I)
                        </th>
                        {showProcessingCols && (
                          <>
                            <th className="py-2.5 px-2 text-center bg-[#005B39] border-r border-white/15">
                              Olah DU (K)
                            </th>
                            <th className="py-2.5 px-2 text-center bg-[#005B39] border-r border-white/15">
                              Olah Res (L)
                            </th>
                            <th className="py-2.5 px-2 text-center bg-[#005B39] border-r border-white/15">
                              Olah Org (M)
                            </th>
                          </>
                        )}
                        <th className="py-2.5 px-2 text-right w-20 border-r border-white/15">
                          Total (Kg)
                        </th>
                        <th className="py-2.5 px-1 text-center w-9" aria-label="Hapus" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {rows.map((row, idx) => {
                        const rowTotal = rowMasukTotal(row);
                        const filled = rowHasWeight(row);
                        return (
                          <tr
                            key={row.rowKey}
                            className={
                              filled
                                ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                                : 'bg-white dark:bg-[#111C2E]'
                            }
                          >
                            <td className={`py-1.5 px-2 text-center font-mono text-slate-400 tabular-nums border-r border-slate-100 dark:border-slate-800 sticky left-0 z-10 ${filled ? 'bg-emerald-50 dark:bg-emerald-950' : 'bg-white dark:bg-[#111C2E]'}`}>
                              {idx + 1}
                            </td>
                            <td className={`py-1.5 px-2 border-r border-slate-100 dark:border-slate-800 sticky left-9 z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)] ${filled ? 'bg-emerald-50 dark:bg-emerald-950' : 'bg-white dark:bg-[#111C2E]'}`}>
                              <input
                                type="text"
                                list="qr-tps-sources"
                                value={row.sumberSampah}
                                onChange={(e) =>
                                  updateRowField(row.rowKey, 'sumberSampah', e.target.value)
                                }
                                className="w-full h-9 px-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#0054A6]"
                              />
                            </td>
                            {(
                              [
                                'kardusKg',
                                'botolKg',
                                'kertasKg',
                                'daurUlangLainnyaKg',
                                'residuKg',
                                'mudahTeruraiKg',
                              ] as const
                            ).map((field) => (
                              <td
                                key={field}
                                className="py-1.5 px-1.5 border-r border-slate-100 dark:border-slate-800"
                              >
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={row[field]}
                                  onChange={(e) =>
                                    updateRowField(row.rowKey, field, e.target.value)
                                  }
                                  placeholder="-"
                                  className="w-full h-9 px-2 text-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                                />
                              </td>
                            ))}
                            {showProcessingCols &&
                              (
                                ['olahDaurUlangKg', 'olahResiduKg', 'olahMudahTeruraiKg'] as const
                              ).map((field) => (
                                <td
                                  key={field}
                                  className="py-1.5 px-1.5 border-r border-slate-100 dark:border-slate-800"
                                >
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={row[field]}
                                    onChange={(e) =>
                                      updateRowField(row.rowKey, field, e.target.value)
                                    }
                                    placeholder="-"
                                    className="w-full h-9 px-2 text-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00A651]"
                                  />
                                </td>
                              ))}
                            <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums border-r border-slate-100 dark:border-slate-800">
                              {rowTotal > 0 ? formatKgId(rowTotal, false) : '–'}
                            </td>
                            <td className="py-1.5 px-1 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(row.rowKey)}
                                disabled={rows.length <= 1}
                                aria-label={`Hapus baris ${row.sumberSampah}`}
                                className="h-7 w-7 rounded text-slate-400 hover:text-red-600 inline-flex items-center justify-center disabled:opacity-30 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <datalist id="qr-tps-sources">
                  {DOMESTIC_WASTE_SOURCES.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#0054A6]" />
                  <span>Tambah Baris Area</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRows(createInitialRows())}
                  className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Isian</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Pilih Sumber / Lantai *
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {DAILY_LOGBOOK_FLOOR_PRESETS.map((floor) => {
                    const active = singleSumber === floor;
                    return (
                      <button
                        key={floor}
                        type="button"
                        onClick={() => setSingleSumber(floor)}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-[#0054A6] text-white border-[#0054A6]'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {floor}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setSingleSumber('__CUSTOM__')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer ${
                      singleSumber === '__CUSTOM__'
                        ? 'bg-[#0054A6] text-white border-[#0054A6]'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Area Lainnya...
                  </button>
                </div>
                {singleSumber === '__CUSTOM__' && (
                  <input
                    type="text"
                    value={singleCustomSumber}
                    onChange={(e) => setSingleCustomSumber(e.target.value)}
                    placeholder="Ketik nama sumber/area..."
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0054A6]"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { key: 'kardusKg', label: '(D) Kardus (Kg)' },
                  { key: 'botolKg', label: '(E) Botol (Kg)' },
                  { key: 'kertasKg', label: '(F) Kertas (Kg)' },
                  { key: 'daurUlangLainnyaKg', label: '(G) Daur Ulang Lain (Kg)' },
                  { key: 'residuKg', label: '(H) Residu (Kg)' },
                  { key: 'mudahTeruraiKg', label: '(I) Mudah Terurai (Kg)' },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {f.label}
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={singleWeights[f.key as keyof typeof singleWeights]}
                      onChange={(e) =>
                        setSingleWeights((w) => ({ ...w, [f.key]: e.target.value }))
                      }
                      placeholder="0,00"
                      className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-[#0054A6]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mandatory Paraf Pad */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <TpsParafField
              value={petugasParaf}
              onChange={setPetugasParaf}
              officerName={petugas}
              height={136}
            />
          </div>

          {/* Submit CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {!petugas.trim()
                ? 'Lengkapi Nama Petugas & Paraf sebelum klik Simpan.'
                : !petugasParaf
                  ? `Petugas: ${petugas.trim()} — silakan goreskan paraf terlebih dahulu.`
                  : `Siap disimpan atas nama ${petugas.trim()} (paraf terverifikasi).`}
            </p>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] px-5 rounded-xl bg-[#00A651] hover:bg-[#008A43] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {inputMode === 'sheet' ? (
                <>
                  <ClipboardCheck className="w-4 h-4" />
                  <span>
                    {saving
                      ? 'Menyimpan...'
                      : `Simpan Catatan TPS (${sheetTotals.filledCount} Baris · ${formatKgId(sheetTotals.totalMasuk, false)} kg)`}
                  </span>
                </>
              ) : (
                <>
                  <Recycle className="w-4 h-4" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan ke Log Book TPS'}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Live Today Entries */}
        <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                Tercatat pada {formatIsoToExcelDate(date)} ({entriesForDate.length} entri)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Daftar pencatatan yang sudah masuk hari ini di TPS.
              </p>
            </div>
          </div>

          {entriesForDate.length === 0 ? (
            <div className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada pencatatan sampah domestik pada tanggal {formatIsoToExcelDate(date)}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs min-w-[640px]">
                <thead>
                  <tr className="bg-[#00356B] text-white text-[11px] font-bold">
                    <th className="py-2.5 px-2.5 text-center w-10 border-r border-white/15">No</th>
                    <th className="py-2.5 px-3 text-left border-r border-white/15">Sumber</th>
                    <th className="py-2.5 px-2 text-center border-r border-white/15">Kardus</th>
                    <th className="py-2.5 px-2 text-center border-r border-white/15">Botol</th>
                    <th className="py-2.5 px-2 text-center border-r border-white/15">Kertas</th>
                    <th className="py-2.5 px-2 text-center border-r border-white/15">Daur Lain</th>
                    <th className="py-2.5 px-2 text-center border-r border-white/15">Residu</th>
                    <th className="py-2.5 px-2 text-center border-r border-white/15">Organik</th>
                    <th className="py-2.5 px-3 text-center">Petugas &amp; Paraf</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {entriesForDate.map((entry, idx) => (
                    <tr key={entry.id}>
                      <td className="py-2 px-2.5 text-center font-mono text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                        {entry.sumberSampah}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                        {formatKgId(entry.kardusKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                        {formatKgId(entry.botolKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                        {formatKgId(entry.kertasKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-[#00A651] dark:text-emerald-400 tabular-nums">
                        {formatKgId(entry.daurUlangLainnyaKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                        {formatKgId(entry.residuKg)}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-[#0054A6] dark:text-sky-300 tabular-nums">
                        {formatKgId(entry.mudahTeruraiKg)}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <div className="inline-flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {entry.petugas}
                          </span>
                          {entry.petugasParaf && entry.petugasParaf.startsWith('data:image/') && (
                            <img
                              src={entry.petugasParaf}
                              alt={`Paraf ${entry.petugas}`}
                              className="h-6 w-12 object-contain bg-white rounded border border-slate-200 px-0.5"
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

