import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock3,
  Download,
  FileSignature,
  Inbox,
  Mail,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { SignaturePad } from './SignaturePad';
import { FlowStageCards } from './FlowStageCards';
import { SignatureModalShell } from './SignatureModalShell';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  EXPORT_QUEUE_CHANGED_EVENT,
  checkEmailNotificationConfigured,
  formatSignatureDateTime,
  loadExportQueue,
  notifyVerifierByEmail,
  removeExportQueueEntry,
  updateExportQueueEntry,
  type EmailNotificationResult,
  type ExportQueueEntry,
  type ExportSignature,
} from '../utils/exportSignature';
import type { SessionUser } from '../types/hse';
import {
  recordChecklistQueueSignature,
  syncChecklistQueue,
} from '../utils/checklistQueue';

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
  // Ruang lingkup tanda tangan antrean (temuan uji interaksi
  // 2026-12-29): Fabian/HSE menandatangani semua; Kadept FMSGA
  // (fmsga) wajib bisa membuka isi + menandatangani/menyetujui/
  // menolak dokumen yang ditujukan kepadanya (termasuk checklist
  // tahap Kadept) walau selebihnya lihat-saja; HC hanya dokumen
  // Komite K3; QR/PPI hanya Tertusuk Jarum. Peran lain hanya
  // melihat isi dokumen.
  const accessRole = user.accessRole;
  const canSignEntry = (entry: ExportQueueEntry): boolean => {
    if (accessRole === 'fabian' || accessRole === 'hse') return true;
    if (accessRole === 'fmsga') {
      if (entry.payload.kind === 'checklist') return entry.payload.stage === 'kadept';
      return /kadept fms|fmsga|fms-ga/i.test(entry.recipientTitle) ||
        /suwari/i.test(entry.recipientName);
    }
    if (accessRole === 'hc') return /komite k3|p2k3/i.test(entry.title);
    if (accessRole === 'qr' || accessRole === 'ppi') return /tertusuk jarum/i.test(entry.title);
    return false;
  };
  const [entries, setEntries] = useState<ExportQueueEntry[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [signerName, setSignerName] = useState('');
  const [signature, setSignature] = useState<string | undefined>(undefined);
  const [rejectNote, setRejectNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExportQueueEntry | null>(null);
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null);
  const [notifyBusyId, setNotifyBusyId] = useState<string | null>(null);
  // Keadaan buka-tutup bagian antrean, diingat selama sesi browser
  // supaya pengguna tidak perlu scroll terlalu jauh.
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>(() => {
    try {
      const raw = sessionStorage.getItem('mhkn_antrean_collapsed_v1');
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  const isSectionOpen = (key: string, defaultOpen = true) =>
    collapsedSections[key] === undefined ? defaultOpen : !collapsedSections[key];
  const toggleSection = (key: string, defaultOpen = true) => {
    setCollapsedSections((prev) => {
      const next = { ...prev, [key]: isSectionOpen(key, defaultOpen) };
      try {
        sessionStorage.setItem('mhkn_antrean_collapsed_v1', JSON.stringify(next));
      } catch {
        // sesi tanpa sessionStorage: keadaan tetap di memori komponen
      }
      return next;
    });
  };
  const collapseChevron = (open: boolean) => (
    <span className="ml-auto inline-flex items-center gap-1 shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
      {open ? 'Tutup' : 'Buka'}
      <ChevronDown
        className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`}
      />
    </span>
  );

  const refresh = () => {
    setEntries(loadExportQueue());
  };

  useEffect(() => {
    // Ceklis periode selesai otomatis masuk antrean (Unit Head,
    // lalu Kadept) — umum untuk semua checklist.
    syncChecklistQueue();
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

  const handleSign = async () => {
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
    try {
      // Entri ceklis: tanda tangan dicatat ke verifikasi periode
      // (tampil di export) dan tahap berikutnya masuk antrean.
      await recordChecklistQueueSignature(openEntry, verifierSignature);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal mencatat tanda tangan ceklis.'
      );
      return;
    }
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
      } else if (entry.payload.kind === 'ronde') {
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
  const signedCount = entries.filter((e) => e.status === 'ditandatangani').length;
  const rejectedCount = entries.filter((e) => e.status === 'ditolak').length;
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
  const statusGroups: Array<{
    key: ExportQueueEntry['status'];
    label: string;
    docs: ExportQueueEntry[];
    defaultOpen: boolean;
    headerClasses: string;
  }> = [
    {
      key: 'menunggu',
      label: 'Menunggu Tanda Tangan',
      docs: entries.filter((e) => e.status === 'menunggu'),
      defaultOpen: true,
      headerClasses: 'bg-amber-50 dark:bg-amber-950/30',
    },
    {
      key: 'ditandatangani',
      label: 'Selesai — Sudah Ditandatangani',
      docs: entries.filter((e) => e.status === 'ditandatangani'),
      defaultOpen: false,
      headerClasses: 'bg-emerald-50 dark:bg-emerald-950/30',
    },
    {
      key: 'ditolak',
      label: 'Ditolak',
      docs: entries.filter((e) => e.status === 'ditolak'),
      defaultOpen: false,
      headerClasses: 'bg-rose-50 dark:bg-rose-950/30',
    },
  ];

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
            Dokumen export dan ceklis periode selesai yang menunggu tanda tangan penerima tujuan (ceklis: Unit Head lalu Kadept). Antrean tersimpan
            di perangkat/browser ini (mode lokal).
          </p>
        </div>
      </div>

      {/* Alur antrean verifikator — style dan warna mengikuti alur pelaporan insiden */}
      <FlowStageCards
        title="Alur Antrean Verifikator"
        subtitle="Dokumen export masuk antrean, menunggu tanda tangan penerima, lalu selesai terverifikasi atau ditolak"
        ariaLabel="Alur Antrean Verifikator"
        steps={[
          {
            label: 'Dokumen Masuk',
            desc: 'Dokumen export dikirim pengekspor ke antrean verifikator',
            icon: Inbox,
            badge: `${entries.length} Dok.`,
          },
          {
            label: 'Menunggu Verifikasi',
            desc: 'Menunggu tanda tangan penerima tujuan',
            icon: Clock3,
            badge: `${pendingCount} Dok.`,
            state: pendingCount > 0 ? 'active' : undefined,
          },
          {
            label: 'Selesai',
            desc: 'Terverifikasi tuntas, sudah ditandatangani penerima tujuan',
            icon: CheckCircle2,
            badge: `${signedCount} Dok.`,
            stageLabel: '3A',
            branch: true,
          },
          {
            label: 'Ditolak',
            desc: 'Ditolak penerima, perlu diperbaiki pengekspor',
            icon: XCircle,
            badge: `${rejectedCount} Dok.`,
            danger: true,
            stageLabel: '3B',
            branch: true,
          },
        ]}
      />

      <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-3">
        <button
          type="button"
          onClick={() => toggleSection('panel-menunggu')}
          aria-expanded={isSectionOpen('panel-menunggu')}
          className="w-full min-h-[40px] text-left text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 cursor-pointer"
        >
          <UserCheck className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="min-w-0">Dokumen Menunggu Tanda Tangan</span>
          <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold shrink-0">
            {pendingCount} Dok.
          </span>
          {collapseChevron(isSectionOpen('panel-menunggu'))}
        </button>
        {isSectionOpen('panel-menunggu') && (
          <>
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
              <button
                type="button"
                onClick={() =>
                  toggleSection(`penerima:${group.recipientName}-${group.recipientTitle}`)
                }
                aria-expanded={isSectionOpen(
                  `penerima:${group.recipientName}-${group.recipientTitle}`
                )}
                className="w-full min-h-[36px] text-left text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2 cursor-pointer"
              >
                <span className="min-w-0 break-words">
                  {group.recipientName} — {group.recipientTitle}
                  <span className="ml-2 font-semibold text-amber-700 dark:text-amber-300">
                    {group.docs.length} dokumen harus ditandatangani
                  </span>
                </span>
                {collapseChevron(
                  isSectionOpen(`penerima:${group.recipientName}-${group.recipientTitle}`)
                )}
              </button>
              {isSectionOpen(`penerima:${group.recipientName}-${group.recipientTitle}`) && (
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
                      {canSignEntry(entry) ? 'Buka & Tanda Tangani' : 'Lihat Isi Dokumen'}
                    </button>
                  </li>
                ))}
              </ul>
              )}
            </div>
          ))
        )}
          </>
        )}
      </div>

      {emailConfigured === false && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Notifikasi email belum aktif — dokumen tetap masuk antrean seperti biasa dan penerima melihatnya di halaman ini.
        </p>
      )}

      {entries.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
          Belum ada dokumen di antrean. Dokumen masuk antrean bila pihak yang melakukan export memilih "Kirim ke
          Antrean Verifikator" saat meng-export.
        </p>
      ) : (
        <div className="space-y-3">
          {statusGroups
            .filter((group) => group.docs.length > 0)
            .map((group) => (
              <div
                key={group.key}
                className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(`status:${group.key}`, group.defaultOpen)}
                  aria-expanded={isSectionOpen(`status:${group.key}`, group.defaultOpen)}
                  className={`w-full min-h-[44px] px-3 py-2 text-left flex items-center gap-2 cursor-pointer ${group.headerClasses}`}
                >
                  <span className="min-w-0 text-sm font-bold text-slate-900 dark:text-white break-words">
                    {group.label}
                  </span>
                  <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-slate-900/80 dark:bg-white/15 text-white text-[11px] font-bold shrink-0">
                    {group.docs.length} Dok.
                  </span>
                  {collapseChevron(isSectionOpen(`status:${group.key}`, group.defaultOpen))}
                </button>
                {isSectionOpen(`status:${group.key}`, group.defaultOpen) && (
                  <ul className="space-y-2 p-2 sm:p-3">
                    {group.docs.map((entry) => (
            <li
              key={entry.id}
              className="rounded-xl border border-slate-200 dark:border-slate-700 p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <button
                    type="button"
                    data-keep-for-role="true"
                    onClick={() => handleOpen(entry)}
                    className="text-left text-sm font-semibold text-[#0054A6] dark:text-sky-300 hover:underline break-words cursor-pointer"
                  >
                    {entry.title}
                  </button>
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
                    {canSignEntry(entry) ? 'Buka & Tanda Tangani' : 'Lihat Isi Dokumen'}
                  </button>
                )}
                {entry.status !== 'menunggu' && (
                  <button
                    type="button"
                    onClick={() => handleOpen(entry)}
                    className="min-h-[38px] px-3 rounded-lg border border-[#0054A6] text-[#0054A6] dark:text-sky-300 dark:border-sky-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    Lihat Isi Dokumen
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
                {entry.status === 'ditandatangani' && entry.payload.kind !== 'checklist' && (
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
                {(accessRole === 'fabian' || accessRole === 'hse') && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(entry)}
                  className="min-h-[38px] px-3 rounded-lg border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
                )}
              </div>

            </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
        </div>
      )}

      {error && !openEntry && (
        <p className="text-xs text-rose-700 dark:text-rose-300">{error}</p>
      )}

            {openEntry && (
              <SignatureModalShell
                open
                ariaLabel="Isi dokumen antrean verifikator"
                onClose={() => setOpenId(null)}
              >
                <div className="px-5 py-4 space-y-3">
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    {openEntry.status === 'menunggu' && canSignEntry(openEntry)
                      ? 'Tanda Tangani Dokumen'
                      : 'Isi Dokumen Antrean'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 -mt-2">{openEntry.title}</p>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                    <p>
                      Status: <strong>{STATUS_LABELS[openEntry.status]}</strong> · {openEntry.formatLabel}
                    </p>
                    <p>
                      Ditujukan kepada: {openEntry.recipientName} — {openEntry.recipientTitle}
                    </p>
                    <p>
                      Masuk antrean {formatSignatureDateTime(openEntry.exportedAt)} WIB
                      {openEntry.payload.kind === 'checklist'
                        ? ` · Checklist periode ${openEntry.payload.monthIndex + 1}/${openEntry.payload.year} tahap ${openEntry.payload.stage === 'kadept' ? 'Kadept' : 'Unit Head'}`
                        : ''}
                    </p>
                    {openEntry.verifierSignature && (
                      <p>
                        Ditandatangani {openEntry.verifierSignature.name}
                        {openEntry.verifierSignature.title ? ` — ${openEntry.verifierSignature.title}` : ''} ·{' '}
                        {formatSignatureDateTime(openEntry.verifierSignature.signedAt)} WIB
                      </p>
                    )}
                    {openEntry.status === 'ditolak' && openEntry.verifierNote && (
                      <p>Catatan penolakan: {openEntry.verifierNote}</p>
                    )}
                    {openEntry.payload.kind !== 'checklist' && (
                      <button
                        type="button"
                        disabled={busyId === openEntry.id}
                        onClick={() => void handleDownloadFinal(openEntry)}
                        className="min-h-[36px] px-3 rounded-lg bg-[#0054A6] hover:bg-[#00457f] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {busyId === openEntry.id ? 'Menyiapkan…' : 'Unduh / Lihat Isi Dokumen'}
                      </button>
                    )}
                  </div>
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
                {openEntry.status === 'menunggu' && canSignEntry(openEntry) ? (
                <>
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
                    Setujui &amp; Tandatangani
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
                </>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenId(null)}
                      className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                )}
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
