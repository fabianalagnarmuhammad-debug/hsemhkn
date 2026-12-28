/**
 * Login + ruang lingkup pengguna Portal HSE MHKN (keputusan pengguna
 * 2026-12-28).
 *
 * Akun tetap sembilan: fabian, hse, fmsga, hc, qr, ppi, security,
 * pestcontrol, cleaning. Kata sandi awal semua akun sama (keputusan
 * pengguna) dan hanya Fabian & Unit HSE yang dapat mengganti kata
 * sandi pengguna lain (lewat Kontrol Pengguna). Kata sandi tidak
 * pernah ditampilkan di aplikasi dan tidak disimpan sebagai teks
 * biasa: yang disimpan hanya hash SHA-256 bergaram per akun.
 * Perubahan kata sandi tersimpan di perangkat ini dan ikut
 * tersinkron ke spreadsheet lewat kelompok Pengaturan bila saklarnya
 * Sheets (lihat pengaturanSheets, jenis 'akun-kata-sandi').
 *
 * Batas jujur arsitektur saat ini: aplikasi berjalan di browser dan
 * pintu spreadsheet memakai kunci bersama, jadi pembatasan ini
 * menegakkan sesi, menu, tombol, dan jalur data aplikasi, tetapi
 * bukan pengganti server autentikasi sungguhan. Sesi disimpan di
 * sessionStorage (hilang saat tab ditutup).
 */
import type {
  AccessRole,
  BootstrapPayload,
  HseRecord,
  ModuleId,
  SessionUser,
  UserRole,
  VerifikatorUnit,
  WorkspaceView,
} from '../types/hse';

export type { AccessRole };

export type GuestTarget = 'insiden' | 'peminjaman' | 'izin_kerja' | 'barcode';

export interface AccountDef {
  username: string;
  accessRole: Exclude<AccessRole, 'tamu'>;
  name: string;
  department: string;
  employeeCode: string;
  role: UserRole;
  unit?: VerifikatorUnit;
  scopeLabel: string;
}

export const ACCOUNTS: AccountDef[] = [
  {
    username: 'fabian',
    accessRole: 'fabian',
    name: 'Fabian',
    department: 'Unit Health Safety Environment (HSE) Mayapada Hospital Kuningan (MHKN)',
    employeeCode: 'MHKN-HSE-001',
    role: 'ADMIN',
    scopeLabel: 'Admin — akses semua, input/edit semua, kelola akun & kata sandi',
  },
  {
    username: 'hse',
    accessRole: 'hse',
    name: 'Unit HSE',
    department: 'Unit Health Safety Environment (HSE) Mayapada Hospital Kuningan (MHKN)',
    employeeCode: 'MHKN-HSE-002',
    role: 'ADMIN',
    scopeLabel: 'Akses semua, input/edit semua, kelola akun & kata sandi',
  },
  {
    username: 'fmsga',
    accessRole: 'fmsga',
    name: 'FMSGA (Kadept)',
    department: 'Facility Management Services & General Affairs',
    employeeCode: 'MHKN-FMSGA-001',
    role: 'VERIFIKATOR',
    unit: 'FMSGA',
    scopeLabel: 'Lihat semua, tidak input/edit',
  },
  {
    username: 'hc',
    accessRole: 'hc',
    name: 'HC (Human Capital)',
    department: 'Human Capital Mayapada Hospital Kuningan',
    employeeCode: 'MHKN-HC-001',
    role: 'VERIFIKATOR',
    unit: 'Human Capital',
    scopeLabel:
      'Lihat semua + ekspor; catatan Komite K3, pelatihan & simulasi bencana; verifikasi Komite K3 tahap HC',
  },
  {
    username: 'qr',
    accessRole: 'qr',
    name: 'QR',
    department: 'Quality & Risk (QR) Mayapada Hospital Kuningan',
    employeeCode: 'MHKN-QR-001',
    role: 'VERIFIKATOR',
    unit: 'QR',
    scopeLabel: 'Lihat semua; input/edit hanya Insiden Tertusuk Jarum + catatan',
  },
  {
    username: 'ppi',
    accessRole: 'ppi',
    name: 'PPI',
    department: 'Pencegahan & Pengendalian Infeksi (PPI) Mayapada Hospital Kuningan',
    employeeCode: 'MHKN-PPI-001',
    role: 'VERIFIKATOR',
    unit: 'PPI',
    scopeLabel: 'Lihat semua; input/edit hanya Insiden Tertusuk Jarum + catatan',
  },
  {
    username: 'security',
    accessRole: 'security',
    name: 'Security',
    department: 'Security Mayapada Hospital Kuningan',
    employeeCode: 'MHKN-SEC-001',
    role: 'USER',
    scopeLabel: 'Hanya semua checklist: lihat hasil + mengisi',
  },
  {
    username: 'pestcontrol',
    accessRole: 'pestcontrol',
    name: 'Pest Control',
    department: 'Pest Control Mayapada Hospital Kuningan',
    employeeCode: 'MHKN-PEST-001',
    role: 'USER',
    scopeLabel: 'Hanya input/edit Pest Control',
  },
  {
    username: 'cleaning',
    accessRole: 'cleaning',
    name: 'Cleaning',
    department: 'Cleaning Service Mayapada Hospital Kuningan',
    employeeCode: 'MHKN-CLEAN-001',
    role: 'USER',
    scopeLabel: 'Hanya input Limbah Domestik & B3, edit input sendiri',
  },
];

export const ALL_MODULE_IDS: ModuleId[] = [
  'sustainability_report',
  'pelatihan',
  'k3_keselamatan_kerja',
  'k3_kesehatan_kerja',
  'k3_proteksi_kebakaran',
  'k3_kedaruratan_bencana',
  'k3_konstruksi_renovasi',
  'k3_pelaporan_insiden',
  'k3_laporan_p2k3',
  'ling_sla',
  'ling_inventaris',
  'ling_pest_control',
  'ling_air_limbah',
  'ling_pengukuran_kerja',
  'ling_kdm',
  'ling_limbah_b3',
  'ling_sampah_domestik',
  'ling_laporan_lingkungan',
];

const CHECKLIST_MODULES: ModuleId[] = [
  'k3_keselamatan_kerja',
  'k3_proteksi_kebakaran',
  'ling_inventaris',
  'ling_kdm',
];

export function accountByUsername(username: string): AccountDef | null {
  const key = username.trim().toLowerCase();
  return ACCOUNTS.find((a) => a.username === key) ?? null;
}

export function isFullAccess(role: AccessRole | null | undefined): boolean {
  return role === 'fabian' || role === 'hse';
}

export function canManageAccounts(role: AccessRole | null | undefined): boolean {
  return isFullAccess(role);
}

/** Modul yang boleh dibuka (dilihat) peran ini. */
export function visibleModuleIds(
  role: AccessRole,
  guestModuleId?: ModuleId | null
): ModuleId[] {
  if (isFullAccess(role)) return ALL_MODULE_IDS;
  switch (role) {
    case 'fmsga':
    case 'hc':
    case 'qr':
    case 'ppi':
      return ALL_MODULE_IDS;
    case 'security':
      return CHECKLIST_MODULES;
    case 'pestcontrol':
      return ['ling_pest_control'];
    case 'cleaning':
      return ['ling_sampah_domestik', 'ling_limbah_b3'];
    case 'tamu':
      return guestModuleId ? [guestModuleId] : [];
    default:
      return [];
  }
}

export function canViewModule(
  role: AccessRole,
  moduleId: ModuleId,
  guestModuleId?: ModuleId | null
): boolean {
  return visibleModuleIds(role, guestModuleId).includes(moduleId);
}

export function canViewWorkspaceView(
  role: AccessRole,
  view: WorkspaceView,
  guestModuleId?: ModuleId | null
): boolean {
  if (isFullAccess(role)) return true;
  switch (view.kind) {
    case 'admin_users':
      return false;
    case 'dashboard':
    case 'documents':
      return role === 'fmsga' || role === 'hc' || role === 'qr' || role === 'ppi';
    case 'verifikator':
      return role === 'fmsga' || role === 'hc' || role === 'qr' || role === 'ppi';
    case 'mobile_ops':
      // Lapangan (insiden + scan + checklist) hanya untuk pengisi checklist.
      return role === 'security';
    case 'module':
      return canViewModule(role, view.moduleId, guestModuleId);
    default:
      return false;
  }
}

/** Tampilan awal sesudah masuk, sesuai ruang lingkup akun. */
export function landingViewForRole(
  role: AccessRole,
  guestModuleId?: ModuleId | null
): WorkspaceView {
  if (isFullAccess(role) || role === 'fmsga' || role === 'hc' || role === 'qr' || role === 'ppi') {
    return { kind: 'dashboard' };
  }
  if (role === 'security') return { kind: 'mobile_ops' };
  if (role === 'pestcontrol') return { kind: 'module', moduleId: 'ling_pest_control' };
  if (role === 'cleaning') return { kind: 'module', moduleId: 'ling_sampah_domestik' };
  return guestModuleId
    ? { kind: 'module', moduleId: guestModuleId }
    : { kind: 'module', moduleId: 'k3_pelaporan_insiden' };
}

/* ------------------------------------------------------------------ */
/* Kata sandi: hash SHA-256 bergaram, tidak pernah teks biasa          */
/* ------------------------------------------------------------------ */

export const PASSWORD_HASHES_STORAGE_KEY = 'mhkn_hse_password_hashes_v1';

export interface StoredPasswordHash {
  username: string;
  hash: string;
  updatedAt: string;
  updatedBy: string;
}

async function sha256Hex(text: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const bytes = new TextEncoder().encode(text);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // lanjut ke cadangan di bawah
  }
  // Cadangan bila WebCrypto tidak tersedia (konteks tidak aman):
  // hash sederhana agar kata sandi tetap tidak tersimpan apa adanya.
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i += 1) {
    h1 = Math.imul(h1 ^ text.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 + text.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return `fb-${h1.toString(16)}-${h2.toString(16)}-${text.length}`;
}

export function hashPassword(username: string, password: string): Promise<string> {
  return sha256Hex(`mhkn-hse::${username.trim().toLowerCase()}::${password}`);
}

/** Hash kata sandi awal semua akun (keputusan pengguna, sama di awal). */
const INITIAL_PASSWORD = '12345';

export function loadStoredPasswordHashes(): StoredPasswordHash[] {
  try {
    const raw = window.localStorage.getItem(PASSWORD_HASHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredPasswordHash =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as StoredPasswordHash).username === 'string' &&
        typeof (item as StoredPasswordHash).hash === 'string'
    );
  } catch {
    return [];
  }
}

export function saveStoredPasswordHashes(list: StoredPasswordHash[]): void {
  try {
    window.localStorage.setItem(PASSWORD_HASHES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Penyimpanan penuh: perubahan hanya berlaku sesi ini.
  }
}

/** Gabung hash dari spreadsheet: yang updatedAt-nya lebih baru menang. */
export function mergeStoredPasswordHashes(
  incoming: StoredPasswordHash[]
): StoredPasswordHash[] {
  const byUsername = new Map<string, StoredPasswordHash>();
  for (const item of [...loadStoredPasswordHashes(), ...incoming]) {
    if (!accountByUsername(item.username)) continue;
    const prev = byUsername.get(item.username);
    if (!prev || String(item.updatedAt || '') >= String(prev.updatedAt || '')) {
      byUsername.set(item.username, item);
    }
  }
  const merged = Array.from(byUsername.values());
  saveStoredPasswordHashes(merged);
  return merged;
}

async function expectedHashFor(username: string): Promise<string> {
  const stored = loadStoredPasswordHashes().find((h) => h.username === username);
  if (stored) return stored.hash;
  return hashPassword(username, INITIAL_PASSWORD);
}

export async function verifyAccountPassword(
  username: string,
  password: string
): Promise<AccountDef | null> {
  const account = accountByUsername(username);
  if (!account || !password) return null;
  const [candidate, expected] = await Promise.all([
    hashPassword(account.username, password),
    expectedHashFor(account.username),
  ]);
  return candidate === expected ? account : null;
}

/**
 * Ganti kata sandi satu akun. Hanya Fabian & Unit HSE; pemanggil
 * wajib memeriksa canManageAccounts lebih dulu (diperiksa lagi di
 * sini dari sesi aktif).
 */
export async function changeAccountPassword(
  targetUsername: string,
  newPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = getCurrentSession();
  if (!session || !canManageAccounts(session.accessRole)) {
    return { ok: false, error: 'Hanya Fabian & Unit HSE yang dapat mengganti kata sandi pengguna.' };
  }
  const account = accountByUsername(targetUsername);
  if (!account) return { ok: false, error: 'Akun tidak dikenal.' };
  if (!newPassword || newPassword.length < 5) {
    return { ok: false, error: 'Kata sandi baru minimal 5 karakter.' };
  }
  const hash = await hashPassword(account.username, newPassword);
  const entry: StoredPasswordHash = {
    username: account.username,
    hash,
    updatedAt: new Date().toISOString(),
    updatedBy: session.username,
  };
  const next = [
    ...loadStoredPasswordHashes().filter((h) => h.username !== account.username),
    entry,
  ];
  saveStoredPasswordHashes(next);
  return { ok: true };
}

/** Kembalikan kata sandi akun ke kata sandi awal. */
export async function resetAccountPassword(
  targetUsername: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  return changeAccountPassword(targetUsername, INITIAL_PASSWORD);
}

export function passwordWasChanged(username: string): boolean {
  return loadStoredPasswordHashes().some((h) => h.username === username);
}

/* ------------------------------------------------------------------ */
/* Sesi                                                                */
/* ------------------------------------------------------------------ */

const SESSION_STORAGE_KEY = 'mhkn_hse_session_v1';

export interface AuthSession {
  username: string;
  accessRole: AccessRole;
  name: string;
  guestTarget?: GuestTarget;
  guestModuleId?: ModuleId;
  loginAt: string;
}

let currentSession: AuthSession | null = null;

export function sessionUserForAccount(account: AccountDef): SessionUser {
  return {
    id: account.username === 'fabian' ? 'admin-01' : `acct-${account.username}`,
    name: account.name,
    email: `${account.username}@mhkn.local`,
    role: account.role,
    unit: account.unit,
    department: account.department,
    employeeCode: account.employeeCode,
    username: account.username,
    accessRole: account.accessRole,
    active: true,
    createdAt: '2026-12-28T00:00:00.000Z',
    lastLoginAt: new Date().toISOString(),
  };
}

export function guestSessionUser(target: GuestTarget): SessionUser {
  return {
    id: 'tamu',
    name: 'Tamu',
    email: 'tamu@mhkn.local',
    role: 'USER',
    department: 'Tamu (tanpa login)',
    employeeCode: 'TAMU',
    username: 'tamu',
    accessRole: 'tamu',
    guestTarget: target,
    active: true,
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
  };
}

export function startSession(session: AuthSession): void {
  currentSession = session;
  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // abaikan
  }
}

export function endSession(): void {
  currentSession = null;
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // abaikan
  }
}

export function restoreSession(): AuthSession | null {
  if (currentSession) return currentSession;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed || typeof parsed.username !== 'string' || !parsed.accessRole) return null;
    if (parsed.accessRole !== 'tamu' && !accountByUsername(parsed.username)) return null;
    currentSession = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export function getCurrentSession(): AuthSession | null {
  return currentSession ?? restoreSession();
}

export function getCurrentAccessRole(): AccessRole | null {
  return getCurrentSession()?.accessRole ?? null;
}

export function userForSession(session: AuthSession): SessionUser {
  if (session.accessRole === 'tamu') {
    return guestSessionUser(session.guestTarget ?? 'insiden');
  }
  const account = accountByUsername(session.username);
  if (account) return sessionUserForAccount(account);
  return guestSessionUser('insiden');
}

/* ------------------------------------------------------------------ */
/* Predikat data                                                       */
/* ------------------------------------------------------------------ */

export function isChecklistRecord(rec: Pick<HseRecord, 'moduleId' | 'subCategory'> & Partial<HseRecord>): boolean {
  if (rec.tanggaDaruratData || rec.emergencyCallLiftData) return true;
  if (rec.moduleId === 'ling_kdm') return true;
  const sub = (rec.subCategory || '').toLowerCase();
  return /checklist|ceklis|inspeksi|kartu ceklis|tangga darurat|emergency call|mcfa|ronde|audit tenant|spill kit|eye wash|kotak|monitoring kdm|patroli/.test(
    sub
  );
}

export function isWorkPermitRecord(rec: Partial<HseRecord>): boolean {
  return Boolean(rec.workPermitFormData) || /izin kerja/.test((rec.subCategory || '').toLowerCase());
}

export function isPeminjamanRecord(rec: Partial<HseRecord>): boolean {
  return Boolean(rec.peminjamanApdData) || /peminjaman/.test((rec.subCategory || '').toLowerCase());
}

export function isSimulasiBencanaRecord(rec: Partial<HseRecord>): boolean {
  return (
    Boolean(rec.disasterDrillReportData) ||
    /simulasi|disaster drill|drill/.test((rec.subCategory || '').toLowerCase())
  );
}

/** Area catatan HC: Komite K3, pelatihan, simulasi bencana. */
export function isHcNoteRecord(rec: Partial<HseRecord>): boolean {
  if (rec.moduleId === 'k3_laporan_p2k3') return true;
  if (rec.moduleId === 'pelatihan') return true;
  if (rec.moduleId === 'k3_kedaruratan_bencana' && isSimulasiBencanaRecord(rec)) return true;
  if (rec.moduleId === 'k3_proteksi_kebakaran' && isSimulasiBencanaRecord(rec)) return true;
  return false;
}

/* ------------------------------------------------------------------ */
/* Saring data awal (bootstrap) per peran                              */
/* ------------------------------------------------------------------ */

/**
 * Batasi data yang dikirim ke perangkat peran terbatas. Peran lihat
 * semua (Fabian/HSE/FMSGA/HC/QR/PPI) menerima data penuh.
 */
export function filterBootstrapForRole(
  data: BootstrapPayload,
  role: AccessRole | null,
  guestTarget?: GuestTarget
): BootstrapPayload {
  if (!role || isFullAccess(role) || role === 'fmsga' || role === 'hc' || role === 'qr' || role === 'ppi') {
    return data;
  }
  const empty = {
    records: [] as BootstrapPayload['records'],
    incidents: [] as BootstrapPayload['incidents'],
    notifications: [] as BootstrapPayload['notifications'],
    aparUnits: [] as BootstrapPayload['aparUnits'],
    aparSpareUnits: [] as BootstrapPayload['aparSpareUnits'],
    hydrantUnits: [] as BootstrapPayload['hydrantUnits'],
    sumatoUnits: [] as BootstrapPayload['sumatoUnits'],
    kotakK3Units: [] as BootstrapPayload['kotakK3Units'],
    kotakP3kUnits: [] as BootstrapPayload['kotakP3kUnits'],
    eyeWashUnits: [] as BootstrapPayload['eyeWashUnits'],
    fireDrillReports: [] as BootstrapPayload['fireDrillReports'],
    evacuationEquipment: [] as BootstrapPayload['evacuationEquipment'],
    apdInventory: [] as BootstrapPayload['apdInventory'],
    apdUsages: [] as BootstrapPayload['apdUsages'],
    domesticWaste: [] as BootstrapPayload['domesticWaste'],
    b3WasteLogbook: [] as BootstrapPayload['b3WasteLogbook'],
    tenants: [] as BootstrapPayload['tenants'],
    archiveFolders: [] as BootstrapPayload['archiveFolders'],
    archiveDocuments: [] as BootstrapPayload['archiveDocuments'],
    archiveFolderAssignments: {} as BootstrapPayload['archiveFolderAssignments'],
  };
  if (role === 'security') {
    return {
      ...data,
      ...empty,
      records: data.records.filter((r) => isChecklistRecord(r)),
      aparUnits: data.aparUnits,
      aparSpareUnits: data.aparSpareUnits,
      hydrantUnits: data.hydrantUnits,
      sumatoUnits: data.sumatoUnits,
      kotakK3Units: data.kotakK3Units,
      kotakP3kUnits: data.kotakP3kUnits,
      eyeWashUnits: data.eyeWashUnits,
      evacuationEquipment: data.evacuationEquipment,
      tenants: data.tenants,
      customLogoUrl: data.customLogoUrl,
    };
  }
  if (role === 'pestcontrol') {
    return {
      ...data,
      ...empty,
      records: data.records.filter((r) => r.moduleId === 'ling_pest_control'),
      customLogoUrl: data.customLogoUrl,
    };
  }
  if (role === 'cleaning') {
    return {
      ...data,
      ...empty,
      records: data.records.filter(
        (r) => r.moduleId === 'ling_sampah_domestik' || r.moduleId === 'ling_limbah_b3'
      ),
      domesticWaste: (data.domesticWaste ?? []).filter(
        (e) => e.createdByUsername === 'cleaning'
      ),
      b3WasteLogbook: (data.b3WasteLogbook ?? []).filter(
        (e) => e.createdByUsername === 'cleaning'
      ),
      customLogoUrl: data.customLogoUrl,
    };
  }
  // Tamu
  if (guestTarget === 'barcode') {
    return {
      ...data,
      ...empty,
      records: data.records.filter((r) => isChecklistRecord(r)),
      aparUnits: data.aparUnits,
      hydrantUnits: data.hydrantUnits,
      kotakK3Units: data.kotakK3Units,
      kotakP3kUnits: data.kotakP3kUnits,
      eyeWashUnits: data.eyeWashUnits,
      customLogoUrl: data.customLogoUrl,
    };
  }
  if (guestTarget === 'peminjaman') {
    return {
      ...data,
      ...empty,
      apdInventory: data.apdInventory,
      customLogoUrl: data.customLogoUrl,
    };
  }
  return { ...data, ...empty, customLogoUrl: data.customLogoUrl };
}

/* ------------------------------------------------------------------ */
/* Penyaring tombol per peran (lapisan tampilan)                        */
/* ------------------------------------------------------------------ */

export interface ButtonFilter {
  /** Pola teks tombol yang disembunyikan (huruf kecil). */
  hide: RegExp[];
  /** Pola yang selalu ditampilkan walau cocok pola hide. */
  allow: RegExp[];
}

const MUTATION_BUTTON =
  /^(tambah|input|buat|edit|ubah|hapus|unggah|upload|import|impor|koreksi|verifikasi|setujui|tolak|paraf|tanda tangan|tandatangani|simpan|kirim|ajukan|tambah data|catat|rekam|mulai|lanjut|perpanjang|selesai|diambil|dikembalikan|persetujuan|approve|reject|delete|save|submit|create|add|new)\b/;
const MUTATION_CONTAINS =
  /(tambah|input data|buat baru|edit data|hapus|unggah|import|impor|koreksi|verifikasi|setujui|tolak|paraf|tanda tangan|simpan|ajukan|persetujuan)/;
const ALWAYS_ALLOW =
  /(export|ekspor|unduh|download|cetak|print|pratinjau|preview|lihat|detail|kembali|tutup|batal|filter|cari|search|periode|tahun|bulan|minggu|semua|scan|barcode|qr|pilih|buka|tampilkan|sembunyikan|ringkasan|grafik|dashboard)/;

/**
 * Tombol yang disembunyikan untuk peran ini pada tampilan ini.
 * Lapisan tampilan saja; penegakan data ada di jalur API
 * (localHseApi) sehingga tombol yang lolos pun ditolak saat menyimpan.
 */
export function buttonFilterForRole(
  role: AccessRole,
  view: WorkspaceView,
  guestTarget?: GuestTarget
): ButtonFilter | null {
  if (isFullAccess(role)) return null;
  const moduleId = view.kind === 'module' ? view.moduleId : null;

  if (role === 'fmsga') {
    return { hide: [MUTATION_BUTTON, MUTATION_CONTAINS], allow: [ALWAYS_ALLOW] };
  }
  if (role === 'hc') {
    // Catatan + verifikasi Komite K3 tetap tampil pada area HC.
    const hcArea =
      moduleId === 'k3_laporan_p2k3' ||
      moduleId === 'pelatihan' ||
      moduleId === 'k3_kedaruratan_bencana' ||
      moduleId === 'k3_proteksi_kebakaran';
    return {
      hide: [MUTATION_BUTTON, MUTATION_CONTAINS],
      allow: hcArea ? [ALWAYS_ALLOW, /catatan|verifikasi/] : [ALWAYS_ALLOW],
    };
  }
  if (role === 'qr' || role === 'ppi') {
    if (moduleId === 'k3_pelaporan_insiden') {
      // Tertusuk jarum + catatan boleh; hapus/verifikasi umum tidak.
      return {
        hide: [/^(hapus|tolak|setujui|persetujuan)\b/, /(hapus|persetujuan)/],
        allow: [ALWAYS_ALLOW, /tertusuk|jarum|catatan|darah|monitoring|simpan|tambah|input|edit|verifikasi/],
      };
    }
    return {
      hide: [MUTATION_BUTTON, MUTATION_CONTAINS],
      allow: [ALWAYS_ALLOW, /catatan/],
    };
  }
  if (role === 'security') {
    // Bagian bukan checklist tidak terlihat; ekspor hasil checklist boleh.
    return {
      hide: [
        /izin kerja|peminjaman|inventaris apd|fsra|pelatihan|simulasi|mkkg|risk register|pemeriksaan uji|pengujian|berita acara|inventaris b3|pemantauan terpusat|data inventaris|export semua|ekspor semua/,
      ],
      allow: [/checklist|ceklis|kotak|apar|hydrant|tangga|emergency|spill|eye|kdm|ronde|tenant|scan/],
    };
  }
  if (role === 'pestcontrol') {
    return { hide: [/export semua|ekspor semua/], allow: [] };
  }
  if (role === 'cleaning') {
    return {
      hide: [
        /kiriman tps|daftar kiriman|export|ekspor|unduh|download|cetak|print|hapus|import|impor|pickup|pengangkutan|manifest|paraf hse|verifikasi/,
      ],
      allow: [/tambah|input|simpan|edit|ubah/],
    };
  }
  if (role === 'tamu') {
    if (guestTarget === 'barcode') {
      return { hide: [MUTATION_BUTTON, MUTATION_CONTAINS, /export|ekspor|unduh|cetak/], allow: [/lihat|detail|kembali|tutup|batal/] };
    }
    if (guestTarget === 'insiden') {
      return {
        hide: [/hapus|verifikasi|setujui|tolak|export|ekspor|unduh|cetak|investigasi|tanda tangan/],
        allow: [/tambah|input|lapor|simpan|kirim|ajukan/],
      };
    }
    // Peminjaman APD / Izin Kerja: hanya mengajukan.
    return {
      hide: [
        /izin kerja \(work permit\)|ronde fasilitas|inspeksi tenant|kotak p3k|inventaris apd|setujui|tolak|persetujuan|hapus|export|ekspor|unduh|cetak|verifikasi|diambil|dikembalikan|selesai|perpanjang/,
      ],
      allow: [
        guestTarget === 'peminjaman' ? /peminjaman|ajukan|tambah|simpan|kirim/ : /izin kerja|ajukan|tambah|simpan|kirim/,
      ],
    };
  }
  return null;
}
