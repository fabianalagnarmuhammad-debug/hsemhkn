import type { ModuleId } from '../types/hse';
import { handleLocalApiRequest } from './localHseApi';

export type ToastTone = 'success' | 'warning' | 'error' | 'info';

export interface AppToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  message?: string;
  durationMs: number;
  actionLabel?: string;
  moduleId?: ModuleId;
  onAction?: () => void;
  createdAt: number;
}

export interface ToastInput {
  tone: ToastTone;
  title: string;
  message?: string;
  durationMs?: number;
  actionLabel?: string;
  moduleId?: ModuleId;
  onAction?: () => void;
}

type ToastListener = (toasts: AppToastItem[]) => void;

let currentToasts: AppToastItem[] = [];
const listeners = new Set<ToastListener>();
let lastExplicitToastAt = 0;
let interceptorsInstalled = false;

function emit() {
  const snapshot = [...currentToasts];
  listeners.forEach((fn) => fn(snapshot));
}

export function subscribeToasts(listener: ToastListener): () => void {
  listeners.add(listener);
  listener([...currentToasts]);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissAppToast(id: string): void {
  const next = currentToasts.filter((t) => t.id !== id);
  if (next.length !== currentToasts.length) {
    currentToasts = next;
    emit();
  }
}

export function pushAppToast(input: ToastInput, markExplicit = true): string {
  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const durationMs = input.durationMs ?? 3500;
  if (markExplicit) {
    lastExplicitToastAt = Date.now();
  }

  const nextItem: AppToastItem = {
    id,
    tone: input.tone,
    title: input.title,
    message: input.message,
    durationMs,
    actionLabel: input.actionLabel,
    moduleId: input.moduleId,
    onAction: input.onAction,
    createdAt: Date.now(),
  };

  // Deduplicate identical consecutive toast within 900ms
  const duplicate = currentToasts.find(
    (t) =>
      t.title === nextItem.title &&
      t.message === nextItem.message &&
      nextItem.createdAt - t.createdAt < 900
  );
  if (duplicate) return duplicate.id;

  // Keep max 4 visible toasts in the top-right stack
  currentToasts = [nextItem, ...currentToasts].slice(0, 4);
  emit();

  if (nextItem.tone === 'success' && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mhkn:save-success', { detail: { id } }));
  }

  return id;
}

export const toast = {
  success: (title: string, message?: string, durationMs = 3500) =>
    pushAppToast({ tone: 'success', title, message, durationMs }),
  warning: (title: string, message?: string, durationMs = 3500) =>
    pushAppToast({ tone: 'warning', title, message, durationMs }),
  error: (title: string, message?: string, durationMs = 4200) =>
    pushAppToast({ tone: 'error', title, message, durationMs }),
  info: (title: string, message?: string, durationMs = 3500) =>
    pushAppToast({ tone: 'info', title, message, durationMs }),
};

function describeApiMutation(
  url: string,
  method: string
): { title: string; message: string; tone?: ToastTone } | null {
  const cleanUrl = url.split('?')[0];
  if (
    !cleanUrl.includes('/api/') ||
    cleanUrl.includes('/api/auth/') ||
    cleanUrl.includes('/api/bootstrap') ||
    cleanUrl.includes('/api/weather') ||
    cleanUrl.includes('/api/ai/') ||
    cleanUrl.includes('/api/notifications/read')
  ) {
    return null;
  }

  const m = method.toUpperCase();

  if (m === 'DELETE') {
    return {
      title: 'Data Berhasil Dihapus',
      message: 'Perubahan telah disinkronkan pada sistem Portal HSE.',
      tone: 'warning',
    };
  }

  if (cleanUrl.includes('/inspections') || cleanUrl.includes('/inspection')) {
    return {
      title: 'Daftar Periksa Inspeksi Tersimpan',
      message: 'Hasil pemeriksaan berkala berhasil dicatat dan diperbarui.',
    };
  }
  if (cleanUrl.includes('/verify') || cleanUrl.includes('/hc-verify')) {
    return {
      title: 'Verifikasi Berhasil Disimpan',
      message: 'Status verifikasi dokumen telah diperbarui secara waktu nyata.',
    };
  }
  if (cleanUrl.includes('/investigation-report')) {
    return {
      title: 'Laporan Investigasi Diterbitkan',
      message: 'Analisis PDCA & tanda tangan digital berhasil disimpan.',
    };
  }
  if (cleanUrl.includes('/signatures')) {
    return {
      title: 'Tanda Tangan Digital Tersimpan',
      message: 'Pengesahan elektronik telah dilampirkan ke dokumen.',
    };
  }
  if (cleanUrl.includes('/incidents')) {
    return {
      title: m === 'POST' ? 'Laporan Insiden Terkirim' : 'Data Insiden Diperbarui',
      message:
        m === 'POST'
          ? 'Laporan kecelakaan kerja berhasil dicatat dan diteruskan ke Unit HSE.'
          : 'Pembaruan alur penanganan insiden berhasil disimpan.',
    };
  }
  if (cleanUrl.includes('/import')) {
    return {
      title: 'Impor Data Berhasil',
      message: 'Seluruh baris inventaris berhasil dimuat ke basis data.',
    };
  }
  if (cleanUrl.includes('/archive')) {
    return {
      title: 'Arsip Dokumen Diperbarui',
      message: 'Perubahan perpustakaan dokumen HSE berhasil disimpan.',
    };
  }
  if (cleanUrl.includes('/apar')) {
    return {
      title: 'Data APAR Tersimpan',
      message: 'Inventaris proteksi kebakaran berhasil diperbarui.',
    };
  }
  if (cleanUrl.includes('/hydrant')) {
    return {
      title: 'Data Hidran Tersimpan',
      message: 'Inventaris & pemeriksaan hidran berhasil diperbarui.',
    };
  }
  if (cleanUrl.includes('/kotak-k3') || cleanUrl.includes('/kotak-p3k') || cleanUrl.includes('/eye-wash')) {
    return {
      title: 'Inventaris K3 Tersimpan',
      message: 'Pembaruan unit peralatan keselamatan berhasil dicatat.',
    };
  }
  if (cleanUrl.includes('/domestic-waste')) {
    return {
      title: 'Data Sampah Domestik Tersimpan',
      message: 'Pencatatan volume limbah berhasil diperbarui.',
    };
  }
  if (cleanUrl.includes('/profile') || cleanUrl.includes('/users')) {
    return {
      title: 'Perubahan Akun Tersimpan',
      message: 'Pengaturan profil pengguna berhasil diperbarui.',
    };
  }
  if (cleanUrl.includes('/records')) {
    return {
      title: m === 'POST' ? 'Data & Daftar Periksa Tersimpan' : 'Data HSE Diperbarui',
      message: 'Pencatatan operasional HSE telah berhasil disimpan.',
    };
  }

  return {
    title: 'Aksi Berhasil Disimpan',
    message: 'Perubahan data telah tersimpan di Portal HSE MHKN.',
  };
}

/**
 * Clean fetch wrapper that automatically displays Success / Warning / Error
 * glassmorphism toasts for data-saving API calls without mutating window.fetch.
 */
export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
  const method = (
    init?.method ||
    (typeof input !== 'string' && !(input instanceof URL) ? input.method : 'GET') ||
    'GET'
  ).toUpperCase();

  const isMutation =
    method === 'POST' || method === 'PATCH' || method === 'PUT' || method === 'DELETE';
  const meta = isMutation ? describeApiMutation(url, method) : null;

  try {
    const isLocalApiPath =
      url.startsWith('/api/') ||
      (typeof window !== 'undefined' && url.startsWith(`${window.location.origin}/api/`));
    const response = isLocalApiPath
      ? await handleLocalApiRequest(url, init)
      : await window.fetch(input, init);
    if (meta) {
      if (response.ok) {
        window.setTimeout(() => {
          if (Date.now() - lastExplicitToastAt > 420) {
            pushAppToast(
              {
                tone: meta.tone ?? 'success',
                title: meta.title,
                message: meta.message,
                durationMs: 3500,
              },
              false
            );
          }
        }, 90);
      } else {
        let errMsg = `Permintaan gagal (Kode ${response.status}).`;
        try {
          const cloned = response.clone();
          const body = await cloned.json();
          if (body && typeof body.error === 'string' && body.error.trim()) {
            errMsg = body.error;
          }
        } catch {
          // keep fallback message
        }
        pushAppToast(
          {
            tone: 'error',
            title: 'Gagal Memproses Data',
            message: errMsg,
            durationMs: 4200,
          },
          false
        );
      }
    }
    return response;
  } catch (err) {
    if (meta) {
      pushAppToast(
        {
          tone: 'error',
          title: 'Koneksi Terputus',
          message:
            err instanceof Error && err.message
              ? err.message
              : 'Tidak dapat terhubung ke server Portal HSE.',
          durationMs: 4200,
        },
        false
      );
    }
    throw err;
  }
}

/**
 * Safely installs non-intrusive glassmorphism toast fallback for window.alert
 * without touching read-only browser globals like window.fetch.
 */
export function installGlobalToastInterceptors(): void {
  if (typeof window === 'undefined' || interceptorsInstalled) return;
  interceptorsInstalled = true;

  try {
    const desc = Object.getOwnPropertyDescriptor(window, 'alert');
    if (!desc || desc.writable || desc.configurable) {
      window.alert = (msg?: unknown) => {
        const text = typeof msg === 'string' ? msg : String(msg ?? '');
        pushAppToast({
          tone: 'warning',
          title: 'Pemberitahuan Sistem',
          message: text || 'Mohon periksa kembali input Anda.',
        });
      };
    }
  } catch {
    // Ignore if environment marks window.alert non-writable
  }
}
