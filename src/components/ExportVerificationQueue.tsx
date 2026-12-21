import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock3,
  Download,
  FileSignature,
  Pencil,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { SignaturePad } from './SignaturePad';
import { SignatureModalShell } from './SignatureModalShell';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  EXPORT_QUEUE_CHANGED_EVENT,
  formatSignatureDateTime,
  loadExportQueue,
  loadExportRecipients,
  removeExportQueueEntry,
  saveExportRecipients,
  updateExportQueueEntry,
  type ExportQueueEntry,
  type ExportRecipient,
  type ExportSignature,
} from '../utils/exportSignature';
import type { SessionUser } from '../types/hse';

interface ExportVerificationQueueProps {
  user: SessionUser;
}

const STATUS_LABELS: Record<ExportQueueEntry['status'], string> = {
  menunggu: 'Menunggu Tanda Tangan',
  ditandatangani: 'Sudah Ditandatangani',
  ditolak: 'Ditolak',
};

const STATUS_STYLES: Record<ExportQueueEntry['status'], string> = {
  menunggu:
    'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200 border-amber-300 dark:border-amber-700',
  ditandatangani:
    'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700',
  ditolak:
    'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200 border-rose-300 dark:border-rose-700',
};

/**
 * Antrean verifikator dokumen ekspor: dokumen yang dikirim pengekspor
 * untuk ditandatangani penerima tujuan. Penerima menandatangani
 * digital (atau menolak dengan catatan), lalu dokumen final dapat
 * diunduh ulang dengan kedua tanda tangan.
 *
 * Batas mode lokal: antrean tersimpan per perangkat/browser ini.
 */
export function ExportVerificationQueue({ user }: ExportVerificationQueueProps) {
  const [entries, setEntries] = useState<ExportQueueEntry[]>([]);
  const [recipients, setRecipients] = useState<ExportRecipient[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [signerName, setSignerName] = useState('');
  const [signature, setSignature] = useState<string | undefined>(undefined);
  const [rejectNote, setRejectNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExportQueueEntry | null>(null);
  const [showRecipients, setShowRecipients] = useState(false);
  const [recipientDraft, setRecipientDraft] = useState<{ id?: string; name: string; title: string }>({
    name: '',
    title: '',
  });

  const refresh = () => {
    setEntries(loadExportQueue());
    setRecipients(loadExportRecipients());
  };

  useEffect(() => {
    refresh();
    window.addEventListener(EXPORT_QUEUE_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(EXPORT_QUEUE_CHANGED_EVENT, refresh);
  }, []);

  const openEntry = entries.find((e) => e.id === openId) ?? null;

  const handleOpen = (entry: ExportQueueEntry) => {
    setOpenId(entry.id);
    setSignerName(entry.recipientName);
    setSignature(undefined);
    setRejectNote('');
    setError(null);
  };

  const handleSign = () => {
    if (!openEntry) return;
    if (!signerName.trim() || !signature) {
      setError('Isi nama dan gambar tanda tangan terlebih dahulu.');
      return;
    }
    const verifierSignature: ExportSignature = {
      name: signerName.trim(),
      title: openEntry.recipientTitle,
      signatureDataUrl: signature,
      signedAt: new Date().toISOString(),
    };
    updateExportQueueEntry(openEntry.id, {
      status: 'ditandatangani',
      verifierSignature,
      decidedAt: new Date().toISOString(),
      verifierNote: undefined,
    });
    refresh();
  };

  const handleReject = () => {
    if (!openEntry) return;
    if (!rejectNote.trim()) {
      setError('Tuliskan catatan penolakan terlebih dahulu.');
      return;
    }
    updateExportQueueEntry(openEntry.id, {
      status: 'ditolak',
      verifierNote: rejectNote.trim(),
      decidedAt: new Date().toISOString(),
    });
    refresh();
  };

  const handleDownloadFinal = async (entry: ExportQueueEntry) => {
    setBusyId(entry.id);
    setError(null);
    try {
      const verifierSignature = entry.verifierSignature ?? null;
      if (entry.payload.kind === 'workbook') {
        const { downloadExportWorkbook } = await import('../utils/exportAllData');
        const options = entry.payload.options as Parameters<typeof downloadExportWorkbook>[0];
        await downloadExportWorkbook(
          { ...options, exporterSignature: entry.exporter, verifierSignature, skipSignatureStep: true },
          entry.payload.format
        );
      } else if (entry.payload.kind === 'printable') {
        const report = entry.payload.report as Parameters<
          typeof import('../utils/exportHelpers').downloadExcelReport
        >[0];
        const signedReport = { ...report, exporterSignature: entry.exporter, verifierSignature };
        const helpers = await import('../utils/exportHelpers');
        if (entry.payload.format === 'xlsx') {
          await helpers.downloadExcelReport(signedReport, {});
        } else if (entry.payload.format === 'docx') {
          await helpers.downloadWordReport(signedReport, null, signedReport.title, {});
        } else {
          await helpers.downloadHtmlReport(signedReport, null, signedReport.title, {});
        }
      } else {
        const { getLocalStoreSnapshot } = await import('../utils/localHseApi');
        const snapshot = getLocalStoreSnapshot();
        const record = snapshot.records.find(
          (rec) => rec.code === entry.payload.roundCode && rec.facilityTourData
        );
        const data = record?.facilityTourData ?? (entry.payload.dataSnapshot as never);
        if (!data) {
          setError('Data ronde tidak ditemukan di perangkat ini, dokumen final tidak dapat dibuat ulang.');
          return;
        }
        const { downloadFacilityRoundPdf } = await import('../utils/facilityRoundPdf');
        await downloadFacilityRoundPdf(data, {
          code: entry.payload.roundCode,
          preparedBy: entry.payload.preparedBy ?? entry.exporter.name,
          status: entry.payload.status,
          exporterSignature: entry.exporter,
          verifierSignature,
          skipSignatureStep: true,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat dokumen final.');
    } finally {
      setBusyId(null);
    }
  };

  const saveRecipient = () => {
    const name = recipientDraft.name.trim();
    const title = recipientDraft.title.trim();
    if (!name || !title) return;
    const next = recipientDraft.id
      ? recipients.map((r) => (r.id === recipientDraft.id ? { ...r, name, title } : r))
      : [
          ...recipients,
          {
            id: `penerima-${Date.now().toString(36)}`,
            name,
            title,
          },
        ];
    saveExportRecipients(next);
    setRecipients(next);
    setRecipientDraft({ name: '', title: '' });
  };

  const pendingCount = entries.filter((e) => e.status === 'menunggu').length;
  const isAdmin = user.role === 'ADMIN';

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileSignature className="w-5 h-5 text-emerald-600 shrink-0" />
            Antrean Verifikasi Dokumen Ekspor
            {pendingCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold">
                {pendingCount}
              </span>
            )}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dokumen ekspor yang dikirim untuk ditandatangani penerima tujuan. Antrean tersimpan
            di perangkat/browser ini (mode lokal).
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowRecipients((v) => !v)}
            className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Kelola Penerima
          </button>
        )}
      </div>

      {showRecipients && isAdmin && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-3">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Daftar penerima tujuan antrean
          </p>
          <ul className="space-y-1.5">
            {recipients.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2"
              >
                <span className="min-w-0 text-xs text-slate-800 dark:text-slate-100">
                  <span className="font-semibold">{r.name}</span> — {r.title}
                </span>
                <span className="flex gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Ubah ${r.name}`}
                    onClick={() => setRecipientDraft({ id: r.id, name: r.name, title: r.title })}
                    className="p-1.5 rounded-md text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus ${r.name}`}
                    onClick={() => {
                      const next = recipients.filter((x) => x.id !== r.id);
                      saveExportRecipients(next);
                      setRecipients(next);
                    }}
                    className="p-1.5 rounded-md text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={recipientDraft.name}
              onChange={(e) => setRecipientDraft((d) => ({ ...d, name: e.target.value }))}
              placeholder="Nama penerima"
              className="flex-1 min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-xs"
            />
            <input
              value={recipientDraft.title}
              onChange={(e) => setRecipientDraft((d) => ({ ...d, title: e.target.value }))}
              placeholder="Jabatan"
              className="flex-1 min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-xs"
            />
            <button
              type="button"
              onClick={saveRecipient}
              className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {recipientDraft.id ? 'Simpan Perubahan' : 'Tambah Penerima'}
            </button>
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
          Belum ada dokumen di antrean. Dokumen masuk antrean bila pengekspor memilih "Kirim ke
          Antrean Verifikator" saat mengekspor.
        </p>
      ) : (
        <ul className="space-y-2">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="rounded-xl border border-slate-200 dark:border-slate-700 p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white break-words">
                    {entry.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {entry.formatLabel} · Diekspor {entry.exporter.name} ·{' '}
                    {formatSignatureDateTime(entry.exportedAt)} WIB
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Ditujukan kepada: {entry.recipientName} — {entry.recipientTitle}
                  </p>
                </div>
                <span
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[entry.status]}`}
                >
                  {entry.status === 'menunggu' ? (
                    <Clock3 className="w-3 h-3" />
                  ) : entry.status === 'ditandatangani' ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <XCircle className="w-3 h-3" />
                  )}
                  {STATUS_LABELS[entry.status]}
                </span>
              </div>

              {entry.status === 'ditolak' && entry.verifierNote && (
                <p className="mt-2 text-xs text-rose-700 dark:text-rose-300">
                  Catatan penolakan: {entry.verifierNote}
                </p>
              )}
              {entry.status === 'ditandatangani' && entry.verifierSignature && (
                <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300">
                  Ditandatangani {entry.verifierSignature.name} ·{' '}
                  {formatSignatureDateTime(entry.verifierSignature.signedAt)} WIB
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                {entry.status === 'menunggu' && (
                  <button
                    type="button"
                    onClick={() => handleOpen(entry)}
                    className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSignature className="w-3.5 h-3.5" />
                    Buka & Tanda Tangani
                  </button>
                )}
                {entry.status === 'ditandatangani' && (
                  <button
                    type="button"
                    disabled={busyId === entry.id}
                    onClick={() => void handleDownloadFinal(entry)}
                    className="min-h-[38px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#00457f] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {busyId === entry.id ? 'Menyiapkan…' : 'Unduh Dokumen Final'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDeleteTarget(entry)}
                  className="min-h-[38px] px-3 rounded-lg border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>

              {openEntry?.id === entry.id && entry.status === 'menunggu' && (
                <SignatureModalShell
                  open
                  ariaLabel="Tanda tangani dokumen antrean verifikator"
                  onClose={() => setOpenId(null)}
                >
                  <div className="px-5 py-4 space-y-3">
                    <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      Tanda Tangani Dokumen
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 -mt-2">{entry.title}</p>
                  <div className="flex items-start gap-3">
                    {entry.exporter.signatureDataUrl && (
                      <img
                        src={entry.exporter.signatureDataUrl}
                        alt={`Tanda tangan ${entry.exporter.name}`}
                        className="h-12 w-auto max-w-[160px] object-contain rounded bg-white border border-slate-200"
                      />
                    )}
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Ditandatangani pengekspor: <strong>{entry.exporter.name}</strong> ·{' '}
                      {formatSignatureDateTime(entry.exporter.signedAt)} WIB
                    </p>
                  </div>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Nama penandatangan
                    </span>
                    <input
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-sm"
                    />
                  </label>
                  <div>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Tanda tangan digital
                    </span>
                    <div className="mt-1">
                      <SignaturePad value={signature} onChange={setSignature} />
                    </div>
                  </div>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Catatan penolakan (bila menolak)
                    </span>
                    <textarea
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                      rows={2}
                      className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                    />
                  </label>
                  {error && <p className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleSign}
                      className="min-h-[40px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Tandatangani Dokumen
                    </button>
                    <button
                      type="button"
                      onClick={handleReject}
                      className="min-h-[40px] px-4 rounded-lg border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                      Tolak dengan Catatan
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenId(null)}
                      className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                  </div>
                </SignatureModalShell>
              )}
            </li>
          ))}
        </ul>
      )}

      {error && !openEntry && (
        <p className="text-xs text-rose-700 dark:text-rose-300">{error}</p>
      )}

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        itemName={deleteTarget ? deleteTarget.title : ''}
        itemDetail="Dokumen antrean verifikasi beserta tanda tangannya ikut terhapus."
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            removeExportQueueEntry(deleteTarget.id);
            if (openId === deleteTarget.id) setOpenId(null);
          }
          setDeleteTarget(null);
          refresh();
        }}
      />
    </section>
  );
}
