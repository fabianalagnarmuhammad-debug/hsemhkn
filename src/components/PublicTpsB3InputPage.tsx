import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Biohazard,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  QrCode,
  RotateCcw,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  B3_DAILY_QUICK_PRESETS,
  B3_WASTE_SOURCES,
  B3_WASTE_TYPES,
  DEFAULT_B3_TRANSPORTER,
  addDaysIso,
  deriveB3PeriodLabelFromIso,
  formatB3KgId,
  formatIsoToB3ShortDate,
  formatTonId,
  inferDefaultStorageDays,
  kgToTon,
  roundB3Kg,
} from '../data/b3WasteLogbookSeed';
import type { B3WasteLogbookEntry } from '../types/hse';
import {
  addCustomTpsOfficer,
  getCombinedTpsQuickOfficers,
  loadCustomTpsOfficers,
  removeCustomTpsOfficer,
} from '../utils/domesticWasteOfficers';
import { apiFetch } from '../utils/toastBus';
import { OFFICIAL_MAYAPADA_DARK_LOGO_URL, OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';
import { TpsInlineParafPad } from './TpsInlineParafPad';
import type { ThemeMode } from '../utils/theme';

interface PublicTpsB3InputPageProps {
  theme: ThemeMode;
  customLogoUrl?: string | null;
  onExitToPortal: () => void;
  onDataSaved?: () => void;
}

interface B3SheetRow {
  rowKey: string;
  jenisLimbah: string;
  sumberLimbah: string;
  jumlahKg: string;
  maksSimpanHari: number;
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

function createInitialB3Rows(): B3SheetRow[] {
  return B3_DAILY_QUICK_PRESETS.slice(0, 8).map((preset, idx) => ({
    rowKey: `b3-tps-${idx}-${preset.sumberLimbah}`,
    jenisLimbah: preset.jenisLimbah,
    sumberLimbah: preset.sumberLimbah,
    jumlahKg: '',
    maksSimpanHari: inferDefaultStorageDays(preset.jenisLimbah),
  }));
}

export function PublicTpsB3InputPage({
  theme,
  customLogoUrl,
  onExitToPortal,
  onDataSaved,
}: PublicTpsB3InputPageProps) {
  const [entries, setEntries] = useState<B3WasteLogbookEntry[]>([]);
  const [inputMode, setInputMode] = useState<'sheet' | 'single'>('sheet');
  const [tanggalMasuk, setTanggalMasuk] = useState<string>(() => getTodayIso());
  const [tanggalKeluar, setTanggalKeluar] = useState<string>('');
  const [petugas, setPetugas] = useState<string>('');
  const [petugasParaf, setPetugasParaf] = useState<string>('');
  const [customOfficers, setCustomOfficers] = useState<string[]>(() => loadCustomTpsOfficers());
  const [addingOfficer, setAddingOfficer] = useState(false);
  const [newOfficerDraft, setNewOfficerDraft] = useState('');

  // Multi-row state
  const [rows, setRows] = useState<B3SheetRow[]>(() => createInitialB3Rows());

  // Single-row state
  const [singleJenis, setSingleJenis] = useState<string>('Medis Padat');
  const [singleSumber, setSingleSumber] = useState<string>('OT 1');
  const [singleCustomSumber, setSingleCustomSumber] = useState<string>('');
  const [singleKg, setSingleKg] = useState<string>('');
  const [singleMaksHari, setSingleMaksHari] = useState<number>(2);
  const [singleKeterangan, setSingleKeterangan] = useState<string>('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [lastReceipt, setLastReceipt] = useState<Record<string, unknown> | null>(null);

  const isDark = theme === 'dark';
  const logoSrc =
    customLogoUrl ||
    (isDark ? OFFICIAL_MAYAPADA_DARK_LOGO_URL : OFFICIAL_MAYAPADA_LOGO_URL);

  const downloadLastReceipt = () => {
    if (!lastReceipt) return;
    const blob = new Blob([JSON.stringify(lastReceipt, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bukti-tps-b3-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const loadEntries = useCallback(async () => {
    try {
      const res = await apiFetch('/api/b3-waste');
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

  const quickOfficers = useMemo(() => {
    const merged = new Set<string>([
      ...B3_DEFAULT_OFFICERS,
      ...getCombinedTpsQuickOfficers(customOfficers).map((o) => o.name),
    ]);
    return Array.from(merged);
  }, [customOfficers]);

  const jenisOptions = useMemo(() => {
    const set = new Set<string>(B3_WASTE_TYPES.map((t) => t.name));
    entries.forEach((e) => {
      if (e.jenisLimbah) set.add(e.jenisLimbah);
    });
    return Array.from(set);
  }, [entries]);

  const entriesForDate = useMemo(
    () =>
      entries
        .filter((e) => e.tanggalMasuk === tanggalMasuk)
        .sort((a, b) => (a.no || 0) - (b.no || 0)),
    [entries, tanggalMasuk]
  );

  const totalDateKg = useMemo(
    () => roundB3Kg(entriesForDate.reduce((s, e) => s + (e.jumlahKg || 0), 0)),
    [entriesForDate]
  );

  const filledSheetRows = useMemo(
    () => rows.filter((r) => parseInputKg(r.jumlahKg) !== null && r.sumberLimbah.trim()),
    [rows]
  );

  const sheetDraftTotalKg = useMemo(
    () => roundB3Kg(filledSheetRows.reduce((s, r) => s + (parseInputKg(r.jumlahKg) ?? 0), 0)),
    [filledSheetRows]
  );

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
    const updated = removeCustomTpsOfficer(name);
    setCustomOfficers(updated);
  };

  const handleAddSheetRow = () => {
    setRows((prev) => [
      ...prev,
      {
        rowKey: `b3-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        jenisLimbah: 'Medis Padat',
        sumberLimbah: 'Lantai 7',
        jumlahKg: '',
        maksSimpanHari: 2,
      },
    ]);
  };

  const handleUpdateRow = (rowKey: string, patch: Partial<B3SheetRow>) => {
    setRows((prev) =>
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

  const handleRemoveRow = (rowKey: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.rowKey !== rowKey) : prev));
  };

  const handleSubmitSheet = async () => {
    setFeedback(null);
    if (!petugas.trim()) {
      setFeedback({ type: 'err', text: 'Isi atau pilih Nama Petugas TPS B3 terlebih dahulu.' });
      return;
    }
    if (!petugasParaf) {
      setFeedback({
        type: 'err',
        text: 'Mohon goreskan Paraf Petugas pada kotak tanda tangan sebelum menyimpan.',
      });
      return;
    }
    if (filledSheetRows.length === 0) {
      setFeedback({
        type: 'err',
        text: 'Isi minimal satu baris berat limbah B3 (Kg) sebelum menyimpan.',
      });
      return;
    }

    setSaving(true);
    try {
      const cleanTanggalKeluar = tanggalKeluar.trim();
      const batchId = cleanTanggalKeluar
        ? `pickup-${cleanTanggalKeluar}-${Date.now().toString(36)}`
        : undefined;
      const totalTonKeluar = kgToTon(sheetDraftTotalKg);
      const payloadEntries = filledSheetRows.map((r) => {
        const kg = parseInputKg(r.jumlahKg) ?? 0;
        const jenis = r.jenisLimbah.trim() || 'Medis Padat';
        const maksDays = r.maksSimpanHari > 0 ? r.maksSimpanHari : inferDefaultStorageDays(jenis);
        return {
          periodLabel: deriveB3PeriodLabelFromIso(tanggalMasuk),
          jenisLimbah: jenis,
          tanggalMasuk,
          sumberLimbah: r.sumberLimbah.trim(),
          jumlahKg: kg,
          jumlahTon: kgToTon(kg),
          maksSimpanHari: maksDays,
          maksSimpanTanggal: addDaysIso(tanggalMasuk, maksDays),
          tanggalKeluar: cleanTanggalKeluar || undefined,
          pickupBatchId: batchId,
          jumlahKeluarTon: cleanTanggalKeluar ? totalTonKeluar : undefined,
          tujuanPenyerahan: cleanTanggalKeluar ? DEFAULT_B3_TRANSPORTER : undefined,
          sisaTpsKg: cleanTanggalKeluar ? 0 : kg,
          petugas: petugas.trim(),
          petugasParaf,
        };
      });

      const res = await apiFetch('/api/b3-waste/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: payloadEntries }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan catatan limbah B3.');
      }

      await loadEntries();
      onDataSaved?.();
      setLastReceipt({
        jenisKiriman: 'TPS Limbah B3 - banyak baris',
        entries: payloadEntries,
        savedAt: new Date().toISOString(),
        mode: 'local',
      });
      setRows(createInitialB3Rows());
      setFeedback({
        type: 'ok',
        text: `Tersimpan di perangkat ini (mode lokal): ${payloadEntries.length} baris limbah B3 (${formatB3KgId(sheetDraftTotalKg, true)} Kg = ${formatTonId(kgToTon(sheetDraftTotalKg), true)} Ton) oleh ${petugas.trim()}. Kiriman ini belum terkirim ke tim HSE; unduh bukti kiriman untuk diteruskan.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data limbah B3.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitSingle = async () => {
    setFeedback(null);
    if (!petugas.trim()) {
      setFeedback({ type: 'err', text: 'Isi atau pilih Nama Petugas TPS B3 terlebih dahulu.' });
      return;
    }
    if (!petugasParaf) {
      setFeedback({
        type: 'err',
        text: 'Mohon goreskan Paraf Petugas pada kotak tanda tangan sebelum menyimpan.',
      });
      return;
    }
    const kg = parseInputKg(singleKg);
    if (kg === null) {
      setFeedback({ type: 'err', text: 'Masukkan berat limbah B3 (Kg) lebih dari 0.' });
      return;
    }
    const sumber = singleSumber === '__custom__' ? singleCustomSumber.trim() : singleSumber;
    if (!sumber) {
      setFeedback({ type: 'err', text: 'Pilih atau tulis Sumber / Unit penghasil limbah B3.' });
      return;
    }

    const cleanJenis = singleJenis.trim();
    if (!cleanJenis) {
      setFeedback({ type: 'err', text: 'Pilih atau tulis Jenis Limbah B3.' });
      return;
    }

    setSaving(true);
    try {
      const cleanTanggalKeluar = tanggalKeluar.trim();
      const maksDays = singleMaksHari > 0 ? singleMaksHari : inferDefaultStorageDays(cleanJenis);
      const payload = {
        periodLabel: deriveB3PeriodLabelFromIso(tanggalMasuk),
        jenisLimbah: cleanJenis,
        tanggalMasuk,
        sumberLimbah: sumber,
        jumlahKg: kg,
        jumlahTon: kgToTon(kg),
        maksSimpanHari: maksDays,
        maksSimpanTanggal: addDaysIso(tanggalMasuk, maksDays),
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
      };
      const res = await apiFetch('/api/b3-waste', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan catatan limbah B3.');
      }

      await loadEntries();
      onDataSaved?.();
      setLastReceipt({
        jenisKiriman: 'TPS Limbah B3 - satu baris',
        entry: payload,
        savedAt: new Date().toISOString(),
        mode: 'local',
      });
      setSingleKg('');
      setSingleKeterangan('');
      setFeedback({
        type: 'ok',
        text: `Tersimpan di perangkat ini (mode lokal): ${cleanJenis} dari ${sumber} (${formatB3KgId(kg, true)} Kg = ${formatTonId(kgToTon(kg), true)} Ton). Kiriman ini belum terkirim ke tim HSE; unduh bukti kiriman untuk diteruskan.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data limbah B3.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src={logoSrc} alt="Mayapada Hospital Kuningan" className="h-8 w-auto object-contain shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                <QrCode className="w-3.5 h-3.5" />
                <span>Mode Scan QR · TPS Limbah B3</span>
              </div>
              <h1 className="text-sm sm:text-base font-extrabold truncate">
                Input Harian Petugas Limbah B3
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onExitToPortal}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Buka Portal HSE</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5 space-y-5">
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
              className="h-9 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
            >
              Unduh bukti kiriman (JSON)
            </button>
          </div>
        )}

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-start gap-2.5 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="flex-1">{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Officer Identity + Date + Mandatory Paraf Card */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-4 sm:p-5 shadow-xs space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Tanggal Masuk Limbah B3
                </label>
                <input
                  type="date"
                  value={tanggalMasuk}
                  onChange={(e) => setTanggalMasuk(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Periode: <strong className="text-slate-700 dark:text-slate-200">{deriveB3PeriodLabelFromIso(tanggalMasuk)}</strong>
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Tanggal Keluar Limbah
                </label>
                <input
                  type="date"
                  value={tanggalKeluar}
                  onChange={(e) => setTanggalKeluar(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {tanggalKeluar ? 'Tercatat keluar TPS' : 'Opsional (kosongkan jika di TPS)'}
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
                    placeholder="Masukkan nama petugas baru..."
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

          {/* Mandatory Paraf Pad */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <TpsInlineParafPad
              value={petugasParaf}
              onChange={setPetugasParaf}
              officerName={petugas}
            />
          </div>
        </section>

        {/* Input Mode Tabs & Form */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setInputMode('sheet')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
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
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  inputMode === 'single'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Input 1 Baris Cepat
              </button>
            </div>

            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Input dalam <strong className="text-slate-800 dark:text-white">Kg</strong> · otomatis
              dikonversi ke <strong className="text-amber-700 dark:text-amber-400">Ton</strong> di
              logbook Excel
            </div>
          </div>

          {inputMode === 'sheet' ? (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-800 text-white">
                      <th className="px-2.5 py-2.5 text-left font-bold w-8 sticky left-0 z-20 bg-slate-800">#</th>
                      <th className="px-2.5 py-2.5 text-left font-bold min-w-[150px] sticky left-8 z-20 bg-slate-800 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.25)]">
                        Jenis Limbah B3
                      </th>
                      <th className="px-2.5 py-2.5 text-left font-bold min-w-[160px]">
                        Sumber / Ruangan
                      </th>
                      <th className="px-2.5 py-2.5 text-right font-bold w-28">Berat (Kg)</th>
                      <th className="px-2.5 py-2.5 text-right font-bold w-24">Otomatis (Ton)</th>
                      <th className="px-2.5 py-2.5 text-center font-bold w-28">Masa Simpan</th>
                      <th className="px-2 py-2.5 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {rows.map((r, idx) => {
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
                              list="b3-tps-jenis-datalist"
                              value={r.jenisLimbah}
                              onChange={(e) =>
                                handleUpdateRow(r.rowKey, { jenisLimbah: e.target.value })
                              }
                              placeholder="Pilih atau ketik jenis B3..."
                              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="text"
                              list="b3-tps-sources-datalist"
                              value={r.sumberLimbah}
                              onChange={(e) =>
                                handleUpdateRow(r.rowKey, { sumberLimbah: e.target.value })
                              }
                              placeholder="Mis. OT 1, IGD, Lantai 7"
                              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={r.jumlahKg}
                              onChange={(e) =>
                                handleUpdateRow(r.rowKey, { jumlahKg: e.target.value })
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
                                handleUpdateRow(r.rowKey, {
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
                              onClick={() => handleRemoveRow(r.rowKey)}
                              aria-label="Hapus baris"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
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

              <datalist id="b3-tps-sources-datalist">
                {B3_WASTE_SOURCES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <datalist id="b3-tps-jenis-datalist">
                {jenisOptions.map((j) => (
                  <option key={j} value={j} />
                ))}
              </datalist>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddSheetRow}
                    className="h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Baris</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRows(createInitialB3Rows())}
                    className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    Siap simpan: <strong>{filledSheetRows.length} baris</strong> ·{' '}
                    <strong className="text-amber-700 dark:text-amber-400">
                      {formatB3KgId(sheetDraftTotalKg, true)} Kg (
                      {formatTonId(kgToTon(sheetDraftTotalKg), true)} Ton)
                    </strong>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSubmitSheet}
                    className="h-10 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    <span>{saving ? 'Menyimpan...' : 'Simpan Logbook B3'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Jenis Limbah B3 (Pilih / Manual)
                </label>
                <input
                  type="text"
                  list="b3-tps-jenis-single-datalist"
                  value={singleJenis}
                  onChange={(e) => {
                    setSingleJenis(e.target.value);
                    setSingleMaksHari(inferDefaultStorageDays(e.target.value));
                  }}
                  placeholder="Pilih atau ketik jenis limbah B3..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                />
                <datalist id="b3-tps-jenis-single-datalist">
                  {jenisOptions.map((j) => (
                    <option key={j} value={j} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Sumber / Unit Penghasil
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
                  placeholder="Contoh: 6,50"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold tabular-nums"
                />
                <p className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold mt-1">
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
                  s/d {formatIsoToB3ShortDate(addDaysIso(tanggalMasuk, singleMaksHari))}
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
                  placeholder="Catatan kondisi wadah / kantong kuning / safety box..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSubmitSingle}
                  className="w-full h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan 1 Baris'}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Live Recorded Entries for Selected Date */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Biohazard className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-bold">
                Tercatat pada {formatIsoToB3ShortDate(tanggalMasuk)} ({entriesForDate.length}{' '}
                baris)
              </h2>
            </div>
            <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
              Total: {formatB3KgId(totalDateKg, true)} Kg ({formatTonId(kgToTon(totalDateKg), true)}{' '}
              Ton)
            </span>
          </div>

          {entriesForDate.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Belum ada pencatatan limbah B3 pada tanggal ini.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-[620px] text-xs">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="px-3 py-2 text-left font-bold">Jenis Limbah</th>
                    <th className="px-3 py-2 text-left font-bold">Sumber</th>
                    <th className="px-3 py-2 text-right font-bold">Berat (Kg)</th>
                    <th className="px-3 py-2 text-right font-bold">Berat (Ton)</th>
                    <th className="px-3 py-2 text-center font-bold">Batas Simpan</th>
                    <th className="px-3 py-2 text-left font-bold">Petugas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {entriesForDate.map((e) => (
                    <tr key={e.id} className="bg-white dark:bg-slate-900/40">
                      <td className="px-3 py-2 font-semibold">{e.jenisLimbah}</td>
                      <td className="px-3 py-2">{e.sumberLimbah}</td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums">
                        {formatB3KgId(e.jumlahKg, true)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300">
                        {formatTonId(e.jumlahTon, true)}
                      </td>
                      <td className="px-3 py-2 text-center">
                        {formatIsoToB3ShortDate(e.maksSimpanTanggal)}
                      </td>
                      <td className="px-3 py-2">{e.petugas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
