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
 * Batas mode lokal: antrean tersimpan per perangkat/browser ini.
 * Pengiriman antarperangkat menunggu backend bersama.
 */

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
}

export type ExportQueueStatus = 'menunggu' | 'ditandatangani' | 'ditolak';

export type ExportQueuePayload =
  | { kind: 'workbook'; options: unknown; format: 'xlsx' | 'pdf' | 'docx' }
  | { kind: 'printable'; report: unknown; format: 'xlsx' | 'pdf' | 'docx' }
  | { kind: 'ronde'; roundId?: string; roundCode?: string; floor?: string; dataSnapshot?: unknown; preparedBy?: string; status?: string };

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
  status: ExportQueueStatus;
  verifierSignature?: ExportSignature;
  verifierNote?: string;
  decidedAt?: string;
  payload: ExportQueuePayload;
}

const RECIPIENTS_KEY = 'mhkn_hse_export_recipients_v1';
const QUEUE_KEY = 'mhkn_hse_export_verification_queue_v1';
export const EXPORT_QUEUE_CHANGED_EVENT = 'mhkn:export-queue-changed';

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
  writeJson(RECIPIENTS_KEY, recipients);
}

export function loadExportQueue(): ExportQueueEntry[] {
  const stored = readJson<ExportQueueEntry[]>(QUEUE_KEY, []);
  return Array.isArray(stored) ? stored : [];
}

export function saveExportQueue(entries: ExportQueueEntry[]): void {
  writeJson(QUEUE_KEY, entries);
  window.dispatchEvent(new CustomEvent(EXPORT_QUEUE_CHANGED_EVENT));
}

export function pendingExportQueueCount(): number {
  return loadExportQueue().filter((e) => e.status === 'menunggu').length;
}

export function enqueueExport(entry: Omit<ExportQueueEntry, 'id' | 'status'>): ExportQueueEntry {
  const full: ExportQueueEntry = {
    ...entry,
    id: `expq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    status: 'menunggu',
  };
  saveExportQueue([full, ...loadExportQueue()]);
  return full;
}

export function updateExportQueueEntry(
  id: string,
  patch: Partial<ExportQueueEntry>
): ExportQueueEntry | null {
  const entries = loadExportQueue();
  const index = entries.findIndex((e) => e.id === id);
  if (index < 0) return null;
  entries[index] = { ...entries[index], ...patch };
  saveExportQueue(entries);
  return entries[index];
}

export function removeExportQueueEntry(id: string): void {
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
}

export interface ExportSignatureStepResult {
  /** null bila pengguna melewati langkah tanda tangan. */
  exporterSignature: ExportSignature | null;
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
