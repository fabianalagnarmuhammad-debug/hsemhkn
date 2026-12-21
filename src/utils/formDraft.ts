import { useEffect, useRef, useState } from 'react';

/**
 * Penyimpanan draf otomatis formulir (localStorage).
 *
 * Pola bersama untuk semua formulir isian utama, mengikuti pola draf
 * Ronde Fasilitas yang sudah berjalan: setiap perubahan tersimpan
 * otomatis (jeda ±500ms dan segera saat tab disembunyikan/HP terkunci/
 * ditutup), ada penanda waktu tersimpan, banner "Draf Belum Selesai"
 * saat formulir dibuka lagi, dan draf terhapus setelah data berhasil
 * disimpan. Membuka formulir tanpa mengubah apa pun tidak membuat draf.
 *
 * Draf tersimpan per perangkat/browser (mode lokal): draf di HP ini
 * tidak muncul di perangkat atau alamat web lain.
 */

export interface FormDraftEnvelope<T> {
  savedAt: string;
  data: T;
  /** True bila draf terpaksa disimpan tanpa foto (penyimpanan penuh). */
  photosDropped?: boolean;
}

export function readFormDraft<T>(key: string): FormDraftEnvelope<T> | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FormDraftEnvelope<T>;
    if (!parsed || typeof parsed !== 'object' || !parsed.savedAt || parsed.data == null) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeFormDraft<T>(
  key: string,
  data: T,
  slim?: (data: T) => T
): { ok: true; savedAt: string; photosDropped: boolean } | { ok: false } {
  const savedAt = new Date().toISOString();
  try {
    const envelope: FormDraftEnvelope<T> = { savedAt, data };
    window.localStorage.setItem(key, JSON.stringify(envelope));
    return { ok: true, savedAt, photosDropped: false };
  } catch {
    // Penyimpanan penuh (foto besar): simpan draf tanpa foto agar isian
    // teks tetap aman.
    if (slim) {
      try {
        const envelope: FormDraftEnvelope<T> = { savedAt, data: slim(data), photosDropped: true };
        window.localStorage.setItem(key, JSON.stringify(envelope));
        return { ok: true, savedAt, photosDropped: true };
      } catch {
        return { ok: false };
      }
    }
    return { ok: false };
  }
}

export function clearFormDraft(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Abaikan: draf lama akan tertimpa simpan berikutnya.
  }
}

export function formatDraftTimeId(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '-';
  const date = parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
  const time = parsed
    .toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    })
    .replace(':', '.');
  return `${date} pukul ${time} WIB`;
}

interface UseFormDraftAutosaveOptions<T> {
  /** Kunci localStorage draf formulir ini. */
  key: string;
  /** Autosave hanya berjalan saat true (mis. modal formulir terbuka). */
  enabled: boolean;
  /** Isi draf saat ini; dipanggil saat autosave berjalan. */
  buildDraft: () => T;
  /** Sidik jari isi saat ini untuk mendeteksi perubahan dari awal. */
  fingerprint: string;
  /** Sidik jari awal (saat formulir dibuka/dilanjutkan); sama = belum diubah. */
  initialFingerprint: string;
  /** Versi ramping tanpa foto bila penyimpanan penuh. */
  slim?: (data: T) => T;
  /** Dipanggil sesudah draf berhasil ditulis. */
  onSaved?: (savedAt: string, photosDropped: boolean) => void;
}

/**
 * Autosave draf: menulis setelah perubahan (jeda 500ms) dan segera saat
 * tab disembunyikan, HP terkunci, atau halaman ditutup. Tidak menulis
 * apa pun selama isi masih sama dengan keadaan awal formulir.
 */
export function useFormDraftAutosave<T>(options: UseFormDraftAutosaveOptions<T>) {
  const { key, enabled, fingerprint, initialFingerprint } = options;
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [warning, setWarning] = useState('');
  const touchedRef = useRef(false);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const dirty = fingerprint !== initialFingerprint;
  if (dirty) touchedRef.current = true;

  const persist = () => {
    const opts = optionsRef.current;
    if (!opts.enabled || !touchedRef.current) return;
    const result = writeFormDraft(opts.key, opts.buildDraft(), opts.slim);
    if (result.ok) {
      setSavedAt(result.savedAt);
      setWarning(
        result.photosDropped
          ? 'Penyimpanan browser hampir penuh: draf tersimpan tanpa foto. Foto perlu diunggah ulang bila halaman tertutup.'
          : ''
      );
      opts.onSaved?.(result.savedAt, result.photosDropped);
    } else {
      setWarning(
        'Draf tidak dapat disimpan otomatis (penyimpanan browser penuh). Jangan tutup halaman ini sebelum data disimpan.'
      );
    }
  };
  const persistRef = useRef(persist);
  persistRef.current = persist;

  useEffect(() => {
    if (!enabled || !touchedRef.current) return;
    const timer = window.setTimeout(() => persistRef.current(), 500);
    return () => window.clearTimeout(timer);
  }, [enabled, fingerprint]);

  useEffect(() => {
    if (!enabled) return;
    const flush = () => persistRef.current();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
    };
  }, [enabled]);

  /** Panggil saat formulir dibuka/dilanjutkan agar keadaan awal tidak dianggap perubahan. */
  const resetTouched = () => {
    touchedRef.current = false;
    setSavedAt(null);
    setWarning('');
  };

  return { savedAt, warning, dirty, resetTouched, setSavedAt };
}
