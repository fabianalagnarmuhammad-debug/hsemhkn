/**
 * Tanda tangan digital pengekspor + antrean verifikator dokumen ekspor.
 *
 * Setiap ekspor (Export Semua Data, Pratinjau & Export, PDF Gabungan
 * Ronde Fasilitas) dapat ditandatangani digital oleh pengekspor dan,
 * bila dipilih, dikirim ke antrean verifikator untuk ditandatangani
 * penerima tujuan. Penerima membuka antrean, menandatangani (atau
 * menolak dengan catatan), lalu dokumen final dapat diunduh ulang
 * dengan kedua tanda tangan.
 *
 * Saat saklar Antrean Verifikator = Sheets (Kontrol Pengguna),
 * antrean tersinkron ke Google Sheets + Drive lewat
 * antreanSheets.ts: tarikan saat bootstrap menulis isi Sheets ke
 * localStorage antrean dan setiap saveExportQueue menjadwalkan
 * dorongan selisihnya. Saat saklar = Lokal, antrean tetap per
 * perangkat/browser ini seperti sebelumnya. Daftar penerima
 * (Kelola Penerima, khusus Admin) ikut modul pengaturan:
 * tersinkron ke Sheets saat saklar Pengaturan & Data Induk =
 * Sheets, tetap lokal per perangkat saat saklar = Lokal.
 */

import type {
  ChosenExportSignatory,
  ExportSignatorySlot,
} from './exportSignatories';
import {
  ANTREAN_QUEUE_CHANGED_EVENT,
  ANTREAN_QUEUE_STORAGE_KEY,
  queueAntreanSync,
} from './antreanSheets';
import { queuePengaturanSync } from './pengaturanSheets';
import { getCurrentAccessRole, isFullAccess } from './authAccess';

export type { ChosenExportSignatory, ExportSignatorySlot };

export interface ExportSignature {
  /** Nama penandatangan (terketik, dapat diubah). */
  name: string;
  /** Jabatan penandatangan (opsional). */
  title?: string;
  /** Gambar tanda tangan digital (data URL PNG). */
  signatureDataUrl?: string;
  /** Waktu tanda tangan (ISO). */
  signedAt: string;
}

export interface ExportRecipient {
  id: string;
  name: string;
  title: string;
  /** Alamat email untuk notifikasi antrean (opsional, diisi Admin HSE). */
  email?: string;
}

export type EmailNotificationStatus =
  | 'terkirim'
  | 'belum-terkonfigurasi'
  | 'gagal'
  | 'tidak-ada-email';

export interface EmailNotificationResult {
  status: EmailNotificationStatus;
  message?: string;
  attemptedAt?: string;
}

export type ExportQueueStatus = 'menunggu' | 'ditandatangani' | 'ditolak';


export type ExportQueuePayload =
  | { kind: 'workbook'; options: unknown; format: 'xlsx' | 'pdf' | 'docx' }
  | { kind: 'printable'; report: unknown; format: 'xlsx' | 'pdf' | 'docx' }
  | { kind: 'ronde'; roundId?: string; roundCode?: string; floor?: string; dataSnapshot?: unknown; preparedBy?: string; status?: string }
  | { kind: 'checklist'; formId: string; year: number; monthIndex: number; stage: 'unitHead' | 'kadept' };

export interface ExportQueueEntry {
  id: string;
  /** Judul dokumen ekspor. */
  title: string;
  /** Label format berkas (Excel/PDF/Word). */
  formatLabel: string;
  exportedAt: string;
  exporter: ExportSignature;
  recipientId: string;
  recipientName: string;
  recipientTitle: string;
  /** Alamat email penerima saat dokumen masuk antrean (bila ada). */
  recipientEmail?: string;
  /** Hasil percobaan notifikasi email ke penerima. */
  emailNotification?: EmailNotificationResult;
  status: ExportQueueStatus;
  verifierSignature?: ExportSignature;
  verifierNote?: string;
  decidedAt?: string;
  payload: ExportQueuePayload;
}

const RECIPIENTS_KEY = 'mhkn_hse_export_recipients_v1';
const QUEUE_KEY = ANTREAN_QUEUE_STORAGE_KEY;
export const EXPORT_QUEUE_CHANGED_EVENT = ANTREAN_QUEUE_CHANGED_EVENT;

/** Penerima awal: penandatangan yang sudah dikenal aplikasi. */
export const DEFAULT_EXPORT_RECIPIENTS: ExportRecipient[] = [
  { id: 'dedi-handoko', name: 'Dedi Handoko', title: 'Unit Head HSE' },
  { id: 'selamet-efendi', name: 'Selamet Efendi', title: 'Unit Head FMS' },
  { id: 'uly-puspita-sari', name: 'Uly Puspita Sari', title: 'Unit Head GA' },
  { id: 'suwari', name: 'Suwari', title: 'Kadept FMS-GA' },
  { id: 'dwi-novrita-maulidia', name: 'Dwi Novrita Maulidia', title: 'Kadept PSQRM' },
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* penyimpanan penuh: antrean tetap berjalan dalam sesi ini */
  }
}

export function loadExportRecipients(): ExportRecipient[] {
  const stored = readJson<ExportRecipient[] | null>(RECIPIENTS_KEY, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  return DEFAULT_EXPORT_RECIPIENTS;
}

export function saveExportRecipients(recipients: ExportRecipient[]): void {
  if (!isFullAccess(getCurrentAccessRole())) return;
  writeJson(RECIPIENTS_KEY, recipients);
  // Saklar pengaturan = Sheets: dorong selisihnya ke Sheets
  // (dijadwalkan pengaturanSheets). Saklar Lokal: tidak
  // melakukan apa pun.
  queuePengaturanSync();
}

export function loadExportQueue(): ExportQueueEntry[] {
  const stored = readJson<ExportQueueEntry[]>(QUEUE_KEY, []);
  return Array.isArray(stored) ? stored : [];
}

export function saveExportQueue(entries: ExportQueueEntry[]): void {
  writeJson(QUEUE_KEY, entries);
  window.dispatchEvent(new CustomEvent(EXPORT_QUEUE_CHANGED_EVENT));
  // Saklar antrean = Sheets: dorong selisihnya ke Sheets
  // (dijadwalkan antreanSheets; gagal dicatat dan dicoba lagi
  // pada simpan/bootstrap berikutnya). Saklar Lokal: tidak
  // melakukan apa pun.
  queueAntreanSync();
}

export function pendingExportQueueCount(): number {
  return loadExportQueue().filter((e) => e.status === 'menunggu').length;
}

/* ------------------------------------------------------------------ */
/* Notifikasi email ke penerima antrean                                */
/* ------------------------------------------------------------------ */

/**
 * Periksa apakah notifikasi email sudah terkonfigurasi di server
 * (kunci layanan email terpasang di Vercel). Mengembalikan null bila
 * pemeriksaan gagal (mis. jaringan), agar antarmuka dapat menyatakan
 * status belum diketahui secara jujur.
 */
export async function checkEmailNotificationConfigured(): Promise<boolean | null> {
  try {
    const response = await fetch('/api/notify-verifier', { method: 'GET' });
    if (!response.ok) return null;
    const data = (await response.json()) as { configured?: boolean };
    return data.configured === true;
  } catch {
    return null;
  }
}

/**
 * Minta server mengirim email pemberitahuan ke penerima antrean.
 * Dokumen tetap masuk antrean apa pun hasil notifikasinya; hasil
 * percobaan dicatat pada entri antrean.
 */
export async function notifyVerifierByEmail(
  entry: Pick<ExportQueueEntry, 'title' | 'exportedAt' | 'exporter' | 'recipientName' | 'recipientEmail'>
): Promise<EmailNotificationResult> {
  const attemptedAt = new Date().toISOString();
  if (!entry.recipientEmail) {
    return { status: 'tidak-ada-email', attemptedAt };
  }
  try {
    const response = await fetch('/api/notify-verifier', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: entry.recipientEmail,
        recipientName: entry.recipientName,
        title: entry.title,
        exporterName: entry.exporter.name,
        exportedAt: entry.exportedAt,
      }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      status?: string;
      message?: string;
    };
    if (data.status === 'terkirim') return { status: 'terkirim', attemptedAt };
    if (data.status === 'belum-terkonfigurasi') {
      return {
        status: 'belum-terkonfigurasi',
        message: 'Notifikasi email belum aktif: kunci layanan email belum terpasang di server.',
        attemptedAt,
      };
    }
    return {
      status: 'gagal',
      message: data.message ?? 'Server gagal mengirim email pemberitahuan.',
      attemptedAt,
    };
  } catch {
    return {
      status: 'gagal',
      message: 'Tidak dapat menghubungi server notifikasi email.',
      attemptedAt,
    };
  }
}

export function enqueueExport(entry: Omit<ExportQueueEntry, 'id' | 'status'> & { id?: string }): ExportQueueEntry {
  const role = getCurrentAccessRole();
  if (role === 'cleaning' || role === 'tamu' || !role) {
    throw new Error('Akun ini tidak berhak mengirim dokumen ke antrean verifikator.');
  }
  const full: ExportQueueEntry = {
    ...entry,
    id: entry.id ?? `expq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    status: 'menunggu',
  };
  saveExportQueue([full, ...loadExportQueue()]);
  // Notifikasi email berjalan di latar; hasilnya dicatat pada entri.
  void notifyVerifierByEmail(full).then((result) => {
    updateExportQueueEntry(full.id, { emailNotification: result });
  });
  return full;
}

/**
 * Siapa yang boleh memutuskan (menandatangani/menolak) satu entri
 * antrean. Harus sama persis dengan ruang lingkup tombol tanda
 * tangan di ExportVerificationQueue: Fabian/HSE semua dokumen;
 * Kadept FMSGA dokumen yang ditujukan kepadanya (termasuk checklist
 * tahap Kadept); HC hanya Komite K3; QR/PPI hanya Tertusuk Jarum.
 * Uji antarperangkat 2026-12-31 menemukan lapisan data menolak
 * keputusan Kadept tanpa pesan apa pun walau tombolnya tampil.
 */
function canDecideQueueEntry(
  role: ReturnType<typeof getCurrentAccessRole>,
  entry: ExportQueueEntry
): boolean {
  if (isFullAccess(role)) return true;
  if (role === 'fmsga') {
    if (entry.payload.kind === 'checklist') return entry.payload.stage === 'kadept';
    return (
      /kadept fms|fmsga|fms-ga/i.test(entry.recipientTitle) ||
      /suwari/i.test(entry.recipientName)
    );
  }
  if (role === 'hc') return /komite k3|p2k3/i.test(entry.title);
  if (role === 'qr' || role === 'ppi') return /tertusuk jarum/i.test(entry.title);
  return false;
}

export function updateExportQueueEntry(
  id: string,
  patch: Partial<ExportQueueEntry>
): ExportQueueEntry | null {
  const role = getCurrentAccessRole();
  const isDecision =
    patch.status !== undefined ||
    patch.verifierSignature !== undefined ||
    patch.verifierNote !== undefined ||
    patch.decidedAt !== undefined;
  const entries = loadExportQueue();
  const index = entries.findIndex((e) => e.id === id);
  if (index < 0) return null;
  if (isDecision && !canDecideQueueEntry(role, entries[index])) return null;
  entries[index] = { ...entries[index], ...patch };
  saveExportQueue(entries);
  return entries[index];
}

export function removeExportQueueEntry(id: string): void {
  if (!isFullAccess(getCurrentAccessRole())) return;
  saveExportQueue(loadExportQueue().filter((e) => e.id !== id));
}

/* ------------------------------------------------------------------ */
/* Langkah tanda tangan pengekspor (modal bersama)                     */
/* ------------------------------------------------------------------ */

export interface ExportSignatureStepRequest {
  /** Judul dokumen yang akan diekspor. */
  title: string;
  /** Label format (Excel/PDF/Word). */
  formatLabel: string;
  /**
   * Peran penandatangan dokumen yang dapat dipilih saat ekspor.
   * Bila tidak diisi, langkah ekspor tidak menampilkan pilihan
   * penandatangan dan dokumen memakai susunan bawaannya.
   */
  signatorySlots?: ExportSignatorySlot[];
}

export interface ExportSignatureStepResult {
  /** null bila pengguna melewati langkah tanda tangan. */
  exporterSignature: ExportSignature | null;
  /**
   * Penandatangan terpilih per peran. null bila langkah dilewati
   * atau dokumen tidak punya peran yang dapat dipilih — dokumen
   * memakai susunan penandatangan bawaannya.
   */
  signatories?: ChosenExportSignatory[] | null;
  /** Penerima antrean bila opsi antrean dipilih. */
  recipient: ExportRecipient | null;
  /** true bila pengguna membatalkan ekspor. */
  cancelled: boolean;
}

type ExportSignatureStepHandler = (
  request: ExportSignatureStepRequest
) => Promise<ExportSignatureStepResult>;

let stepHandler: ExportSignatureStepHandler | null = null;

/** Modal bersama mendaftarkan dirinya di sini (dipasang sekali di App). */
export function registerExportSignatureStepHandler(
  handler: ExportSignatureStepHandler | null
): void {
  stepHandler = handler;
}

/**
 * Minta langkah tanda tangan pengekspor. Bila modal belum terpasang
 * (mis. render uji), ekspor berjalan seperti biasa tanpa tanda tangan.
 */
export async function requestExportSignatureStep(
  request: ExportSignatureStepRequest
): Promise<ExportSignatureStepResult> {
  if (!stepHandler) {
    return { exporterSignature: null, recipient: null, cancelled: false };
  }
  return stepHandler(request);
}

export function formatSignatureDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });
}
