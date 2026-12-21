import { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock3,
  Download,
  FileSignature,
  Mail,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { SignaturePad } from './SignaturePad';
import { SignatureModalShell } from './SignatureModalShell';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  EXPORT_QUEUE_CHANGED_EVENT,
  checkEmailNotificationConfigured,
  formatSignatureDateTime,
  loadExportQueue,
  loadExportRecipients,
  notifyVerifierByEmail,
  removeExportQueueEntry,
  saveExportRecipients,
  updateExportQueueEntry,
  type EmailNotificationResult,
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

const EMAIL_STATUS_LABELS: Record<EmailNotificationResult['status'], string> = {
  terkirim: 'Email pemberitahuan terkirim',
  'belum-terkonfigurasi': 'Notifikasi email belum aktif',
  gagal: 'Email pemberitahuan gagal terkirim',
  'tidak-ada-email': 'Penerima belum punya alamat email',
};

function emailStatusOf(entry: ExportQueueEntry): EmailNotificationResult {
  if (entry.emailNotification) return entry.emailNotification;
  return { status: entry.recipientEmail ? 'gagal' : 'tidak-ada-email' };
}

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
  const [recipientDraft, setRecipientDraft] = useState<{
    id?: string;
    name: string;
    title: string;
    email: string;
  }>({ name: '', title: '', email: '' });
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null);
  const [showNotifyGuide, setShowNotifyGuide] = useState(false);
  const [notifyBusyId, setNotifyBusyId] = useState<string | null>(null);

  const refresh = () => {
    setEntries(loadExportQueue());
    setRecipients(loadExportRecipients());
  };

  useEffect(() => {
    refresh();
    window.addEventListener(EXPORT_QUEUE_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(EXPORT_QUEUE_CHANGED_EVENT, refresh);
  }, []);

  useEffect(() => {
    let active = true;
    void checkEmailNotificationConfigured().then((configured) => {
      if (active) setEmailConfigured(configured);
    });
    return () => {
      active = false;
    };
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
    const email = recipientDraft.email.trim();
    if (!name || !title) return;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Alamat email penerima tidak valid.');
      return;
    }
    setError(null);
    const next = recipientDraft.id
      ? recipients.map((r) =>
          r.id === recipientDraft.id ? { ...r, name, title, email: email || undefined } : r
        )
      : [
          ...recipients,
          {
            id: `penerima-${Date.now().toString(36)}`,
            name,
            title,
            email: email || undefined,
          },
        ];
    saveExportRecipients(next);
    setRecipients(next);
    setRecipientDraft({ name: '', title: '', email: '' });
  };

  const handleResendNotification = async (entry: ExportQueueEntry) => {
    setNotifyBusyId(entry.id);
    try {
      const result = await notifyVerifierByEmail(entry);
      updateExportQueueEntry(entry.id, { emailNotification: result });
      refresh();
    } finally {
      setNotifyBusyId(null);
    }
  };

  const pendingCount = entries.filter((e) => e.status === 'menunggu').length;
  const pendingByRecipient = (() => {
    const groups = new Map<
      string,
      { recipientName: string; recipientTitle: string; docs: ExportQueueEntry[] }
    >();
    for (const entry of entries) {
      if (entry.status !== 'menunggu') continue;
      const key = entry.recipientId || entry.recipientName;
      const group = groups.get(key) ?? {
        recipientName: entry.recipientName,
        recipientTitle: entry.recipientTitle,
        docs: [],
      };
      group.docs.push(entry);
      groups.set(key, group);
    }
    return [...groups.values()];
  })();
  const isAdmin = user.role === 'ADMIN';

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileSignature className="w-5 h-5 text-emerald-600 shrink-0" />
            Antrean Verifikasi Dokumen Export
            {pendingCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold">
                {pendingCount}
              </span>
            )}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dokumen export yang dikirim untuk ditandatangani penerima tujuan. Antrean tersimpan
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
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    {r.email ? r.email : 'Belum ada alamat email'}
                  </span>
                </span>
                <span className="flex gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Ubah ${r.name}`}
                    onClick={() => setRecipientDraft({ id: r.id, name: r.name, title: r.title, email: r.email ?? '' })}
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
            <input
              type="email"
              value={recipientDraft.email}
              onChange={(e) => setRecipientDraft((d) => ({ ...d, email: e.target.value }))}
              placeholder="Alamat email (untuk notifikasi)"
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

      <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-amber-600 shrink-0" />
          Dokumen Menunggu Tanda Tangan
          {pendingCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold">
              {pendingCount}
            </span>
          )}
        </h3>
        {pendingByRecipient.length === 0 ? (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Tidak ada dokumen yang menunggu tanda tangan saat ini.
          </p>
        ) : (
          pendingByRecipient.map((group) => (
            <div
              key={`${group.recipientName}-${group.recipientTitle}`}
              className="rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 p-3"
            >
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                {group.recipientName} — {group.recipientTitle}
                <span className="ml-2 font-semibold text-amber-700 dark:text-amber-300">
                  {group.docs.length} dokumen harus ditandatangani
                </span>
              </p>
              <ul className="mt-2 space-y-2">
                {group.docs.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  >
                    <span className="min-w-0 text-xs text-slate-800 dark:text-slate-100">
                      <span className="font-semibold break-words">{entry.title}</span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Di-export oleh {entry.exporter.name} · Masuk antrean{' '}
                        {formatSignatureDateTime(entry.exportedAt)} WIB
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {EMAIL_STATUS_LABELS[emailStatusOf(entry).status]}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpen(entry)}
                      className="min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <FileSignature className="w-3.5 h-3.5" />
                      Buka & Tanda Tangani
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <BellRing className="w-4 h-4 text-[#0054A6] shrink-0" />
            Pengaturan Notifikasi Email
          </p>
          <button
            type="button"
            onClick={() => setShowNotifyGuide((v) => !v)}
            className="min-h-[32px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {showNotifyGuide ? 'Tutup Panduan' : 'Lihat Panduan Pemasangan'}
          </button>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          {emailConfigured === true
            ? 'Notifikasi email aktif: penerima yang punya alamat email menerima pemberitahuan saat dokumen masuk antrean.'
            : emailConfigured === false
              ? 'Notifikasi email belum aktif: kunci layanan email belum terpasang di server. Dokumen tetap masuk antrean seperti biasa; penerima melihatnya di halaman ini.'
              : 'Status notifikasi email belum dapat diperiksa dari perangkat ini.'}
        </p>
        {showNotifyGuide && (
          <ol className="list-decimal pl-5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            <li>Buat akun di layanan email Resend (resend.com), lalu verifikasi domain pengirim (mis. hsemhkn.my.id) mengikuti petunjuk DNS di Resend.</li>
            <li>Buat API key di Resend (menu API Keys). Jangan kirim kunci ini lewat chat.</li>
            <li>Buka Vercel → proyek hsemhkn → Settings → Environment Variables.</li>
            <li>Tambahkan variabel <strong>RESEND_API_KEY</strong> berisi API key Resend (lingkungan Production).</li>
            <li>Tambahkan variabel <strong>NOTIFY_FROM_EMAIL</strong> berisi alamat pengirim terverifikasi, mis. "MHKN HSE &lt;noreply@hsemhkn.my.id&gt;".</li>
            <li>Redeploy produksi, lalu isi alamat email tiap penerima pada Kelola Penerima di halaman ini.</li>
            <li>Uji dengan mengirim satu dokumen ke antrean: statusnya berubah menjadi "Email pemberitahuan terkirim".</li>
          </ol>
        )}
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
          Belum ada dokumen di antrean. Dokumen masuk antrean bila pihak yang melakukan export memilih "Kirim ke
          Antrean Verifikator" saat meng-export.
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
                    {entry.formatLabel} · Di-export oleh {entry.exporter.name} ·{' '}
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
              {entry.status === 'menunggu' && (
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  {EMAIL_STATUS_LABELS[emailStatusOf(entry).status]}
                  {entry.recipientEmail ? ` (${entry.recipientEmail})` : ''}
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
                {entry.status === 'menunggu' &&
                  entry.recipientEmail &&
                  emailStatusOf(entry).status !== 'terkirim' && (
                    <button
                      type="button"
                      disabled={notifyBusyId === entry.id}
                      onClick={() => void handleResendNotification(entry)}
                      className="min-h-[38px] px-3 rounded-lg border border-[#0054A6] text-[#0054A6] dark:text-sky-300 dark:border-sky-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      {notifyBusyId === entry.id ? 'Mengirim…' : 'Kirim Ulang Notifikasi Email'}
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

            </li>
          ))}
        </ul>
      )}

      {error && !openEntry && (
        <p className="text-xs text-rose-700 dark:text-rose-300">{error}</p>
      )}

            {openEntry && openEntry.status === 'menunggu' && (
              <SignatureModalShell
                open
                ariaLabel="Tanda tangani dokumen antrean verifikator"
                onClose={() => setOpenId(null)}
              >
                <div className="px-5 py-4 space-y-3">
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Tanda Tangani Dokumen
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 -mt-2">{openEntry.title}</p>
                <div className="flex items-start gap-3">
                  {openEntry.exporter.signatureDataUrl && (
                    <img
                      src={openEntry.exporter.signatureDataUrl}
                      alt={`Tanda tangan ${openEntry.exporter.name}`}
                      className="h-12 w-auto max-w-[160px] object-contain rounded bg-white border border-slate-200"
                    />
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Tanda tangan export: <strong>{openEntry.exporter.name}</strong> ·{' '}
                    {formatSignatureDateTime(openEntry.exporter.signedAt)} WIB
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
