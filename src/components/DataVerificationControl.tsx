import { useEffect, useState } from 'react';
import { BadgeCheck, Loader2, StickyNote } from 'lucide-react';
import type { DataVerificationEntry, SessionUser } from '../types/hse';
import {
  getDataVerification,
  recordDataVerification,
  revokeDataVerification,
  type DataVerificationKind,
} from '../utils/dataVerifications';

interface DataVerificationControlProps {
  dataKind: DataVerificationKind;
  dataId: string;
  user: SessionUser;
  /** Varian ringkas untuk sel tabel. */
  compact?: boolean;
  /** Dipanggil setelah verifikasi disimpan/dibatalkan. */
  onChanged?: () => void;
}

/**
 * Kontrol verifikasi Unit Head HSE bersama untuk satu data.
 *
 * Data terverifikasi menampilkan lencana "Terverifikasi" beserta nama
 * verifikator, tanggal, dan catatan. Unit Head HSE (sesi Admin HSE lokal,
 * atau role VERIFIKATOR) dapat menandai data terverifikasi dengan catatan
 * opsional, atau membatalkan verifikasi. Data tanpa verifikasi tampil
 * normal dengan tombol verifikasi bagi yang berwenang.
 */
export function DataVerificationControl({
  dataKind,
  dataId,
  user,
  compact = false,
  onChanged,
}: DataVerificationControlProps) {
  const [verification, setVerification] = useState<DataVerificationEntry | null>(null);
  const [note, setNote] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setVerification(getDataVerification(dataKind, dataId));
    setShowForm(false);
    setNote('');
    setError(null);
  }, [dataKind, dataId]);

  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';
  const textSize = compact ? 'text-[10.5px]' : 'text-[11px]';

  const handleVerify = async () => {
    setSaving(true);
    setError(null);
    try {
      const saved = await recordDataVerification({
        dataKind,
        dataId,
        note: note.trim() || undefined,
      });
      setVerification(saved);
      setShowForm(false);
      setNote('');
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan verifikasi.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    setSaving(true);
    setError(null);
    try {
      await revokeDataVerification({ dataKind, dataId });
      setVerification(null);
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membatalkan verifikasi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="space-y-1"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {verification ? (
        <div className="space-y-0.5">
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-bold ${textSize}`}
          >
            <BadgeCheck className="w-3 h-3 shrink-0" />
            Terverifikasi Unit Head HSE
          </span>
          <p className={`${textSize} text-slate-500 dark:text-slate-400 leading-tight`}>
            {verification.verifiedBy} · {new Date(verification.verifiedAt).toLocaleString('id-ID')}
          </p>
          {verification.note && (
            <p className={`${textSize} text-slate-600 dark:text-slate-300 leading-tight flex items-start gap-1`}>
              <StickyNote className="w-3 h-3 mt-0.5 shrink-0" />
              <span>{verification.note}</span>
            </p>
          )}
          {canVerify && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleRevoke()}
              className={`${textSize} font-semibold text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:underline cursor-pointer disabled:opacity-60`}
            >
              Batalkan Verifikasi
            </button>
          )}
        </div>
      ) : canVerify && !showForm ? (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-semibold ${textSize} cursor-pointer whitespace-nowrap`}
        >
          <BadgeCheck className="w-3 h-3 shrink-0" />
          Verifikasi Unit Head
        </button>
      ) : null}

      {canVerify && showForm && !verification && (
        <div className="space-y-1.5 min-w-[180px]">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Catatan verifikasi (opsional)..."
            aria-label="Catatan verifikasi Unit Head HSE"
            className={`w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1.5 ${textSize} text-slate-800 dark:text-slate-100`}
          />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleVerify()}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#00582B] hover:bg-[#00451F] text-white font-semibold ${textSize} cursor-pointer disabled:opacity-60`}
            >
              {saving && <Loader2 className="w-3 h-3 animate-spin" />}
              Tandai Terverifikasi
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowForm(false)}
              className={`px-2 py-1 rounded-md border border-slate-300 dark:border-slate-600 font-semibold text-slate-600 dark:text-slate-300 ${textSize} cursor-pointer`}
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className={`${textSize} font-medium text-rose-600 dark:text-rose-400`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
