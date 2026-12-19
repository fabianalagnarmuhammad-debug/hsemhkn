import { useEffect, useState } from 'react';
import { BadgeCheck, Camera, ClipboardCheck, Loader2, StickyNote } from 'lucide-react';
import type { ChecklistVerificationEntry, SessionUser } from '../types/hse';
import {
  getChecklistPeriodProgress,
  getChecklistVerification,
  recordChecklistVerification,
  CHECKLIST_MONTH_KEYS,
  type ChecklistFormId,
} from '../utils/checklistVerifications';
import { compressImageFileToDataUrl } from '../utils/imageCompression';

interface ChecklistVerificationPanelProps {
  formId: ChecklistFormId;
  year: number;
  monthIndex: number;
  user: SessionUser;
  /** Dipanggil setelah verifikasi tersimpan agar induk dapat menyegarkan tampilan. */
  onVerified?: () => void;
}

/**
 * Panel verifikasi periode checklist: setelah satu periode selesai diisi,
 * HSE dapat memverifikasi, memberi catatan, dan mengunggah foto verifikasi
 * yang dapat dilihat petugas pada periode tersebut.
 */
export function ChecklistVerificationPanel({
  formId,
  year,
  monthIndex,
  user,
  onVerified,
}: ChecklistVerificationPanelProps) {
  const [verification, setVerification] = useState<ChecklistVerificationEntry | null>(null);
  const [progress, setProgress] = useState({ totalUnits: 0, filledUnits: 0, complete: false });
  const [note, setNote] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const refresh = () => {
    setVerification(getChecklistVerification(formId, year, monthIndex));
    setProgress(getChecklistPeriodProgress(formId, year, monthIndex));
  };

  useEffect(refresh, [formId, year, monthIndex]);

  const canVerify = user.role === 'ADMIN' || user.role === 'VERIFIKATOR';
  const monthLabel = `${CHECKLIST_MONTH_KEYS[monthIndex]} ${year}`;

  const handlePhoto = async (file: File | null) => {
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setPhotoDataUrl(dataUrl);
      setPhotoName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca foto verifikasi.');
    }
  };

  const handleVerify = async () => {
    setSaving(true);
    setError(null);
    try {
      const saved = await recordChecklistVerification({
        formId,
        year,
        monthIndex,
        note: note.trim() || undefined,
        photoDataUrl: photoDataUrl ?? undefined,
        photoName: photoName ?? undefined,
      });
      setVerification(saved);
      setShowForm(false);
      setNote('');
      setPhotoDataUrl(null);
      setPhotoName(null);
      onVerified?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan verifikasi.');
    } finally {
      setSaving(false);
    }
  };

  if (verification) {
    return (
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-emerald-800 dark:text-emerald-200">
          <BadgeCheck className="w-4 h-4 shrink-0" />
          <span className="text-xs font-bold">
            Periode {monthLabel} terverifikasi oleh {verification.verifiedBy}
          </span>
          <span className="text-[11px] shrink-0 text-emerald-700/80 dark:text-emerald-300/80">
            {new Date(verification.verifiedAt).toLocaleString('id-ID')}
          </span>
        </div>
        {verification.note && (
          <p className="text-xs text-emerald-900 dark:text-emerald-100 flex items-start gap-1.5">
            <StickyNote className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>
              <span className="font-semibold">Catatan HSE:</span> {verification.note}
            </span>
          </p>
        )}
        {verification.photoDataUrl && (
          <img
            src={verification.photoDataUrl}
            alt={verification.photoName || 'Foto verifikasi checklist'}
            className="max-h-48 w-auto rounded-lg border border-emerald-200 dark:border-emerald-800 object-contain"
          />
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 p-3.5 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <ClipboardCheck className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0" />
        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
          Verifikasi Periode {monthLabel}
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {progress.filledUnits} dari {progress.totalUnits} unit terisi
          {progress.complete
            ? ' — periode selesai, siap diverifikasi HSE.'
            : ' — verifikasi tersedia setelah seluruh unit periode ini terisi.'}
        </span>
      </div>

      {canVerify && progress.complete && !showForm && (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="h-9 px-3 rounded-lg bg-[#00582B] hover:bg-[#00451F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <BadgeCheck className="w-3.5 h-3.5" />
          Verifikasi Periode Ini
        </button>
      )}

      {canVerify && showForm && (
        <div className="space-y-2">
          <label className="block">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Catatan HSE (note) — dapat dilihat petugas
            </span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Tulis catatan hasil verifikasi periode ini..."
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <label className="min-h-9 max-w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
              <Camera className="w-3.5 h-3.5" />
              <span className="truncate">{photoName ? `Foto: ${photoName}` : 'Unggah Foto Verifikasi'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handlePhoto(e.target.files?.[0] ?? null)}
              />
            </label>
            {photoDataUrl && (
              <img
                src={photoDataUrl}
                alt="Pratinjau foto verifikasi"
                className="h-12 w-auto rounded-md border border-slate-200 dark:border-slate-700 object-contain"
              />
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleVerify()}
              className="h-9 px-4 rounded-lg bg-[#00582B] hover:bg-[#00451F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Simpan Verifikasi
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowForm(false)}
              className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
