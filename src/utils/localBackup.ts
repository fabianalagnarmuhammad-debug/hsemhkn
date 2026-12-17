const STORE_STORAGE_KEY = 'mhkn_hse_portal_store_v1';
const FILES_STORAGE_KEY = 'mhkn_hse_portal_files_v1';

function parseStoredValue(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

function backupFileStamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

export function exportLocalBackup(): void {
  const payload = {
    app: 'mhkn-hse-portal',
    version: 1,
    exportedAt: new Date().toISOString(),
    store: parseStoredValue(window.localStorage.getItem(STORE_STORAGE_KEY)),
    files: parseStoredValue(window.localStorage.getItem(FILES_STORAGE_KEY)),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `mhkn-cadangan-lokal-${backupFileStamp()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function importLocalBackup(file: File): Promise<void> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    throw new Error('Berkas cadangan tidak valid karena bukan JSON yang dapat dibaca.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Berkas cadangan tidak dikenali.');
  }
  const data = parsed as Record<string, unknown>;
  if (data.app !== 'mhkn-hse-portal' || data.version !== 1) {
    throw new Error('Berkas cadangan tidak dikenali sebagai cadangan Portal HSE MHKN.');
  }
  if (!('store' in data) || data.store == null) {
    throw new Error('Berkas cadangan tidak memuat data utama Portal HSE.');
  }
  const confirmed = window.confirm(
    'Pulihkan cadangan ini? Data lokal yang tersimpan di perangkat ini akan ditimpa.'
  );
  if (!confirmed) return;
  window.localStorage.setItem(
    STORE_STORAGE_KEY,
    typeof data.store === 'string' ? data.store : JSON.stringify(data.store)
  );
  if ('files' in data && data.files != null) {
    window.localStorage.setItem(
      FILES_STORAGE_KEY,
      typeof data.files === 'string' ? data.files : JSON.stringify(data.files)
    );
  }
  window.location.reload();
}
