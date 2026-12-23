import { useEffect, useState } from 'react';
import { BadgeCheck, Camera, ClipboardCheck, Loader2, PenLine, ShieldCheck, StickyNote, UserCheck } from 'lucide-react';
import type { ChecklistVerificationEntry, SessionUser } from '../types/hse';
import {
  checklistSignStage,
  getChecklistPeriodProgress,
  getChecklistVerification,
  recordChecklistVerification,
  CHECKLIST_MONTH_KEYS,
  type ChecklistFormId,
} from '../utils/checklistVerifications';
import { compressImageFileToDataUrl } from '../utils/imageCompression';
import { SignaturePadField } from './SignaturePad';
import { FlowStageCards, type FlowStageState } from './FlowStageCards';

interface ChecklistVerificationPanelProps {
  formId: ChecklistFormId;
  year: number;
  monthIndex: number;
  user: SessionUser;
  onVerified?: () => void;
}

/**
 * Alur penandatanganan ceklis (berbeda dari dokumen lain yang tanda
 * tangan saat export): setiap ceklis periode selesai langsung masuk
 * ke Unit Head untuk ditandatangani, sesudah Unit Head tanda tangan
 * lanjut ke Kadept, lalu tuntas. Status tahap selalu terlihat dan
 * tanda tangan digital tiap tahap tampil di panel + export.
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
  const [signerName, setSignerName] = useState('');
  const [signature, setSignature] = useState<string | undefined>(undefined);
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
  const stage = checklistSignStage(verification, progress.complete);
  const nextStage = stage === 'menunggu-kadept' ? 'kadept' : 'unitHead';
  const nextLabel = nextStage === 'kadept' ? 'Kadept FMSGA' : 'Unit Head HSE';
  const defaultSigner = nextStage === 'kadept' ? 'Suwari' : 'Dedi Handoko';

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

  const handleSign = async () => {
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
        signStage: nextStage,
        signerName: signerName.trim() || defaultSigner,
        signatureDataUrl: signature,
      });
      setVerification(saved);
      setShowForm(false);
      setNote('');
      setPhotoDataUrl(null);
      setPhotoName(null);
      setSignature(undefined);
      setSignerName('');
      onVerified?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tanda tangan ceklis.');
    } finally {
      setSaving(false);
    }
  };

  const stageDone = [
    progress.complete || Boolean(verification),
    Boolean(verification?.unitHead || verification?.verifiedBy),
    Boolean(verification?.kadept),
    stage === 'tuntas',
  ];
  const activeStageIndex = stageDone.findIndex((done) => !done);
  const stageState = (i: number): FlowStageState =>
    stageDone[i] ? 'done' : i === activeStageIndex ? 'active' : 'pending';
  const stageSteps = [
    {
      label: 'Ceklis Selesai',
      desc: 'Seluruh unit periode ini terisi',
      icon: ClipboardCheck,
      state: stageState(0),
    },
    {
      label: 'Unit Head Tanda Tangan',
      desc: 'Ceklis selesai langsung masuk ke Unit Head',
      icon: UserCheck,
      state: stageState(1),
    },
    {
      label: 'Kadept Tanda Tangan',
      desc: 'Sesudah Unit Head, lanjut ke Kadept',
      icon: PenLine,
      state: stageState(2),
    },
    {
      label: 'Tuntas',
      desc: 'Penandatanganan ceklis selesai',
      icon: ShieldCheck,
      state: stageState(3),
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <ClipboardCheck className="w-4 h-4 text-[#0054A6] dark:text-sky-300 shrink-0" />
        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
          Penandatanganan Ceklis Periode {monthLabel}
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {progress.filledUnits} dari {progress.totalUnits} unit terisi
          {stage === 'belum-selesai'
            ? ' — sesudah seluruh unit terisi, ceklis langsung masuk ke Unit Head.'
            : stage === 'menunggu-unit-head'
              ? ' — ceklis selesai, menunggu tanda tangan Unit Head.'
              : stage === 'menunggu-kadept'
                ? ' — Unit Head sudah tanda tangan, lanjut menunggu Kadept.'
                : ' — penandatanganan tuntas.'}
        </span>
      </div>

      {/* Tahap penandatanganan berwarna mengikuti urutan seperti Peminjaman APD */}
      <FlowStageCards
        compact
        title="Alur Penandatanganan Ceklis"
        subtitle="Ceklis Selesai → Unit Head → Kadept → Tuntas"
        ariaLabel="Alur Penandatanganan Ceklis"
        steps={stageSteps}
      />

      {verification && (
        <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
          {(verification.unitHead || verification.verifiedBy) && (
            <p className="inline-flex flex-wrap items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              Unit Head: {verification.unitHead?.name ?? verification.verifiedBy}
              <span className="text-[11px] text-slate-500">
                {new Date(verification.unitHead?.signedAt ?? verification.verifiedAt).toLocaleString('id-ID')}
              </span>
              {verification.unitHead?.signatureDataUrl && (
                <img src={verification.unitHead.signatureDataUrl} alt="Tanda tangan Unit Head" className="h-9 w-auto bg-white rounded border border-slate-200 px-1" />
              )}
            </p>
          )}
          {verification.kadept && (
            <p className="inline-flex flex-wrap items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              Kadept: {verification.kadept.name}
              <span className="text-[11px] text-slate-500">
                {new Date(verification.kadept.signedAt).toLocaleString('id-ID')}
              </span>
              {verification.kadept.signatureDataUrl && (
                <img src={verification.kadept.signatureDataUrl} alt="Tanda tangan Kadept" className="h-9 w-auto bg-white rounded border border-slate-200 px-1" />
              )}
            </p>
          )}
          {verification.note && (
            <p className="flex items-start gap-1.5">
              <StickyNote className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span><span className="font-semibold">Catatan HSE:</span> {verification.note}</span>
            </p>
          )}
          {verification.photoDataUrl && (
            <img src={verification.photoDataUrl} alt={verification.photoName || 'Foto verifikasi checklist'} className="max-h-48 w-auto rounded-lg border border-slate-200 dark:border-slate-700 object-contain" />
          )}
        </div>
      )}

      {canVerify && (stage === 'menunggu-unit-head' || stage === 'menunggu-kadept') && !showForm && (
        <button
          type="button"
          onClick={() => { setSignerName(defaultSigner); setShowForm(true); }}
          className="h-9 px-3 rounded-lg bg-[#00582B] hover:bg-[#00451F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <BadgeCheck className="w-3.5 h-3.5" />
          Tanda Tangan {nextLabel}
        </button>
      )}

      {canVerify && showForm && (
        <div className="space-y-2.5">
          <label className="block">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Nama {nextLabel}</span>
            <input
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-xs text-slate-800 dark:text-slate-100"
            />
          </label>
          <div>
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tanda Tangan Digital {nextLabel}</span>
            <SignaturePadField value={signature} onChange={setSignature} title={`Tanda Tangan ${nextLabel}`} />
          </div>
          {nextStage === 'unitHead' && (
            <>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Catatan HSE (dapat dilihat petugas)</span>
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
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => void handlePhoto(e.target.files?.[0] ?? null)} />
                </label>
                {photoDataUrl && (
                  <img src={photoDataUrl} alt="Pratinjau foto verifikasi" className="h-12 w-auto rounded-md border border-slate-200 dark:border-slate-700 object-contain" />
                )}
              </div>
            </>
          )}
          <div className="flex items-center gap-2">
            <button type="button" disabled={saving} onClick={() => void handleSign()} className="h-9 px-4 rounded-lg bg-[#00582B] hover:bg-[#00451F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Simpan Tanda Tangan {nextStage === 'kadept' ? 'Kadept' : 'Unit Head'}
            </button>
            <button type="button" disabled={saving} onClick={() => setShowForm(false)} className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
              Batal
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">{error}</p>}
    </div>
  );
}
