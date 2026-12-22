import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Inbox, RefreshCw, XCircle } from 'lucide-react';
import { isSheetsSource } from '../utils/dataSource';
import { isSheetsConfigured, sheetsReadRows, sheetsUpsertRow } from '../utils/sheetsClient';
import {
  TPS_TAB,
  decodeTpsDetail,
  type TpsSubmissionRow,
  type TpsSubmissionStatus,
} from '../utils/tpsSubmissions';
import { apiFetch } from '../utils/toastBus';
import { formatKgId } from '../data/domesticWasteSeed';

/**
 * Daftar kiriman TPS publik dari Google Sheets (Tahap 1 migrasi
 * spreadsheet + Drive). Tampil saat saklar modul logbook = Sheets.
 *
 * Panel membaca daftar dan memperbarui status lewat pintu server
 * `/api/tps-admin` (kunci Apps Script hanya di server), jadi Admin
 * tidak perlu mengisi kunci per perangkat. Bila pintu server belum
 * terkonfigurasi, panel memakai sambungan per perangkat dari
 * Kontrol Pengguna sebagai cadangan.
 *
 * Kiriman berstatus "menunggu" ditinjau Admin:
 * - Terima: baris dibuat menjadi entri Log Book Sampah Domestik
 *   (lewat jalur simpan yang sama dengan entri manual) lalu status
 *   baris Sheets menjadi "diterima".
 * - Tolak: status menjadi "ditolak" dengan catatan Admin; kiriman
 *   tidak masuk Log Book.
 * Rollback: alihkan saklar modul kembali ke Lokal — panel ini
 * hilang dan Log Book kembali sepenuhnya lokal; baris Sheets yang
 * sudah diterima tetap tercatat di Log Book perangkat ini.
 */

interface PanelRow extends TpsSubmissionRow {
  catatan_penolakan?: string;
}

function toPanelRow(raw: Record<string, string>): PanelRow {
  return {
    id: raw.id ?? '',
    dibuat_pada: raw.dibuat_pada ?? '',
    diubah_pada: raw.diubah_pada ?? '',
    dibuat_oleh: raw.dibuat_oleh ?? '',
    status: (raw.status as TpsSubmissionStatus) || 'menunggu',
    tanggal: raw.tanggal ?? '',
    pengirim: raw.pengirim ?? '',
    unit: raw.unit ?? '',
    jenis: raw.jenis ?? 'Sampah Domestik',
    jumlah_kg: Number(raw.jumlah_kg) || 0,
    keterangan: raw.keterangan ?? '',
    foto_drive_id: raw.foto_drive_id ?? '',
    catatan_penolakan: raw.catatan_penolakan ?? '',
  };
}

const STATUS_LABEL: Record<TpsSubmissionStatus, string> = {
  menunggu: 'Menunggu tinjauan',
  diterima: 'Diterima',
  ditolak: 'Ditolak',
};

export function TpsSubmissionsPanel() {
  const [rows, setRows] = useState<PanelRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});
  const [viaServer, setViaServer] = useState<boolean | null>(null);

  const active = isSheetsSource('logbook');

  const load = useCallback(async () => {
    if (!active) return;
    setLoading(true);
    setError(null);
    try {
      let data: Record<string, string>[] | null = null;
      const serverRes = await fetch('/api/tps-admin?action=list').catch(() => null);
      const serverBody = serverRes
        ? ((await serverRes.json().catch(() => null)) as {
            ok?: boolean;
            configured?: boolean;
            error?: string;
            data?: Record<string, string>[];
          } | null)
        : null;
      if (serverBody?.configured) {
        if (!serverBody.ok) {
          throw new Error(serverBody.error || 'Gagal membaca kiriman TPS lewat pintu server.');
        }
        data = serverBody.data ?? [];
        setViaServer(true);
      } else if (isSheetsConfigured()) {
        data = await sheetsReadRows('logbook', TPS_TAB);
        setViaServer(false);
      } else {
        setViaServer(null);
        throw new Error(
          'Pintu panel kiriman TPS di server belum terpasang dan sambungan Sheets perangkat ini belum diisi di Kontrol Pengguna.'
        );
      }
      const mapped = data.map(toPanelRow).filter((row) => row.id);
      mapped.sort((a, b) => {
        const rank = (s: TpsSubmissionStatus) => (s === 'menunggu' ? 0 : 1);
        return rank(a.status) - rank(b.status) || b.dibuat_pada.localeCompare(a.dibuat_pada);
      });
      setRows(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca kiriman TPS dari Sheets.');
    } finally {
      setLoading(false);
    }
  }, [active]);

  useEffect(() => {
    void load();
  }, [load]);

  const pending = useMemo(() => rows.filter((row) => row.status === 'menunggu'), [rows]);

  if (!active) return null;

  const updateStatus = async (
    row: PanelRow,
    status: TpsSubmissionStatus,
    note: string
  ): Promise<void> => {
    if (viaServer) {
      const res = await fetch('/api/tps-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          id: row.id,
          status,
          catatan_penolakan: note,
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !body?.ok) {
        throw new Error(body?.error || 'Gagal memperbarui status kiriman TPS lewat pintu server.');
      }
      return;
    }
    await sheetsUpsertRow('logbook', TPS_TAB, {
      id: row.id,
      dibuat_pada: row.dibuat_pada,
      diubah_pada: new Date().toISOString(),
      dibuat_oleh: row.dibuat_oleh,
      status,
      tanggal: row.tanggal,
      pengirim: row.pengirim,
      unit: row.unit,
      jenis: row.jenis,
      jumlah_kg: row.jumlah_kg,
      keterangan: row.keterangan,
      foto_drive_id: row.foto_drive_id,
      catatan_penolakan: note,
    });
  };

  const accept = async (row: PanelRow) => {
    setBusyId(row.id);
    setError(null);
    setFeedback(null);
    try {
      const detail = decodeTpsDetail(row.keterangan);
      const res = await apiFetch('/api/domestic-waste', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: row.tanggal,
          dateLabel: detail.dateLabel ?? '',
          periodLabel: detail.periodLabel ?? '',
          sumberSampah: row.unit,
          kardusKg: detail.kardusKg ?? null,
          botolKg: detail.botolKg ?? null,
          kertasKg: detail.kertasKg ?? null,
          daurUlangLainnyaKg: detail.daurUlangLainnyaKg ?? null,
          residuKg: detail.residuKg ?? null,
          mudahTeruraiKg: detail.mudahTeruraiKg ?? null,
          petugas: row.pengirim,
          petugasParaf: '',
          olahDaurUlangKg: detail.olahDaurUlangKg ?? null,
          olahResiduKg: detail.olahResiduKg ?? null,
          olahMudahTeruraiKg: detail.olahMudahTeruraiKg ?? null,
          penanggungJawabTps: detail.penanggungJawabTps ?? 'Unit Lingkungan (HSE)',
        }),
      });
      if (!res.ok) throw new Error('Gagal menyimpan kiriman ke Log Book.');
      await updateStatus(row, 'diterima', '');
      setFeedback(
        `Kiriman ${row.unit} (${formatKgId(row.jumlah_kg, false)} kg, ${row.pengirim}) diterima dan masuk Log Book. Paraf pengirim tersimpan di Drive.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menerima kiriman.');
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (row: PanelRow) => {
    setBusyId(row.id);
    setError(null);
    setFeedback(null);
    try {
      await updateStatus(row, 'ditolak', (rejectNotes[row.id] ?? '').trim());
      setFeedback(`Kiriman ${row.unit} dari ${row.pengirim} ditolak dan tidak masuk Log Book.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menolak kiriman.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Inbox className="w-4 h-4 text-emerald-600 shrink-0" />
          Kiriman TPS dari Formulir Publik
          <span className="inline-flex items-center rounded-full border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-200">
            Sheets · {pending.length} menunggu
          </span>
        </h3>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="min-h-[34px] px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {loading ? 'Memuat...' : 'Muat Ulang'}
        </button>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Kiriman dari formulir publik TPS tersimpan di Google Sheets (tab kiriman_tps) dan parafnya
        di Drive. Panel ini membaca dan memperbarui status lewat pintu server, tanpa kunci per
        perangkat. Terima untuk memasukkannya ke Log Book, atau tolak dengan catatan. Mengalihkan
        saklar modul logbook kembali ke Lokal di Kontrol Pengguna menyembunyikan panel ini dan
        menghentikan kiriman Sheets baru.
      </p>
      {feedback && (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">{feedback}</p>
      )}
      {error && <p className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {rows.length === 0 && !loading ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Belum ada kiriman TPS di Sheets. Kiriman publik pertama akan tampil di sini.
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-800 dark:text-slate-100">
                  <span className="font-semibold">{row.unit}</span> ·{' '}
                  {formatKgId(row.jumlah_kg, false)} kg · {row.tanggal} · {row.pengirim}
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    row.status === 'menunggu'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                      : row.status === 'diterima'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                  }`}
                >
                  {STATUS_LABEL[row.status]}
                </span>
              </div>
              {row.foto_drive_id && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Paraf pengirim di Drive:{' '}
                  {row.foto_drive_id.startsWith('http') ? (
                    <a
                      href={row.foto_drive_id}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-700 dark:text-emerald-300 underline"
                    >
                      buka paraf
                    </a>
                  ) : (
                    <span className="font-mono">{row.foto_drive_id}</span>
                  )}
                </p>
              )}
              {row.status === 'ditolak' && row.catatan_penolakan && (
                <p className="text-[11px] text-rose-700 dark:text-rose-300">
                  Catatan penolakan: {row.catatan_penolakan}
                </p>
              )}
              {row.status === 'menunggu' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void accept(row)}
                    disabled={busyId === row.id}
                    className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Terima ke Log Book
                  </button>
                  <input
                    value={rejectNotes[row.id] ?? ''}
                    onChange={(e) =>
                      setRejectNotes((prev) => ({ ...prev, [row.id]: e.target.value }))
                    }
                    placeholder="Catatan penolakan (opsional)"
                    aria-label={`Catatan penolakan kiriman ${row.unit}`}
                    className="flex-1 min-w-[160px] min-h-[34px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void reject(row)}
                    disabled={busyId === row.id}
                    className="min-h-[34px] px-3 rounded-lg border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Tolak
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
